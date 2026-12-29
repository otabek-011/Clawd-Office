import { useCallback, useEffect, useRef, useState } from 'react';

import type { ChatEntry } from '../../../core/src/messages.js';
import { transport } from '../transport/index.js';
import { onReconnect } from '../transport/onReconnect.js';

export interface OfficeChatState {
  /** The watched agent's conversation; null until its first answer. */
  entries: ChatEntry[] | null;
  canSend: boolean;
  sending: boolean;
  error: string | null;
  /** Send to the watched agent, or to `to` (one just launched). */
  send: (text: string, to?: number) => void;
  stop: () => void;
}

interface Log {
  id: number;
  entries: ChatEntry[];
  canSend: boolean;
}

interface Pending {
  id: number;
  requestId: number;
  text: string;
}

let nextRequestId = 1;

/**
 * An agent's conversation, followed while `agentId` is given, and sending to
 * it. `onRefused` gets a text back that wasn't delivered, so it isn't lost.
 */
export function useOfficeChat(
  agentId: number | null,
  onRefused: (agentId: number, text: string) => void,
): OfficeChatState {
  const [log, setLog] = useState<Log | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<{ id: number; reason: string } | null>(null);
  const pendingRef = useRef<Pending | null>(null);
  const refusedRef = useRef(onRefused);
  refusedRef.current = onRefused;

  const settle = useCallback((next: Pending | null) => {
    pendingRef.current = next;
    setPending(next);
  }, []);

  useEffect(
    () =>
      transport.onMessage((msg) => {
        if (msg.type === 'chatLog') {
          setLog({ id: msg.id, entries: msg.entries, canSend: msg.canSend });
        } else if (msg.type === 'chatSendResult') {
          const sent = pendingRef.current;
          if (!sent || sent.requestId !== msg.requestId) return;
          settle(null);
          if (msg.ok) return;
          setError({ id: msg.id, reason: msg.reason ?? '' });
          refusedRef.current(sent.id, sent.text);
        }
      }),
    [settle],
  );

  useEffect(() => {
    if (agentId === null) return;
    const watch = () => transport.send({ type: 'chatWatch', id: agentId });
    watch();
    const off = onReconnect(transport, () => {
      const sent = pendingRef.current;
      if (sent) {
        // Its answer went with the connection: give the words back.
        settle(null);
        refusedRef.current(sent.id, sent.text);
      }
      watch();
    });
    return () => {
      off();
      transport.send({ type: 'chatWatch' });
    };
  }, [agentId, settle]);

  const send = useCallback(
    (text: string, to?: number) => {
      const id = to ?? agentId;
      if (id === null || pendingRef.current) return;
      const next = { id, requestId: nextRequestId++, text };
      setError(null);
      settle(next);
      transport.send({ type: 'chatSend', ...next });
    },
    [agentId, settle],
  );

  const stop = useCallback(() => {
    if (agentId !== null) transport.send({ type: 'chatStop', id: agentId });
  }, [agentId]);

  const shown = log !== null && log.id === agentId ? log : null;
  return {
    entries: shown?.entries ?? null,
    canSend: shown?.canSend ?? false,
    sending: pending !== null,
    error: error !== null && error.id === agentId ? error.reason : null,
    send,
    stop,
  };
}
