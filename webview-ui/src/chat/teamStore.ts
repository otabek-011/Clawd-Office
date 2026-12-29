/** The team chat as the server last told it, held outside React. */

import { useEffect, useSyncExternalStore } from 'react';

import type { TeamLog } from '../../../core/src/messages.js';
import { transport } from '../transport/index.js';
import { onReconnect } from '../transport/onReconnect.js';

const EMPTY: TeamLog = { type: 'teamLog', entries: [], working: [] };
let log = EMPTY;
const listeners = new Set<() => void>();

transport.onMessage((msg) => {
  if (msg.type !== 'teamLog') return;
  log = msg;
  for (const listener of listeners) listener();
});

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The team's conversation, followed while `on`. */
export function useTeamLog(on: boolean): TeamLog {
  useEffect(() => {
    if (!on) return;
    const watch = () => transport.send({ type: 'teamWatch', on: true });
    watch();
    const off = onReconnect(transport, watch);
    return () => {
      off();
      transport.send({ type: 'teamWatch', on: false });
    };
  }, [on]);
  return useSyncExternalStore(subscribe, () => log);
}
