/**
 * The office chat (Clawd Office): what the user types in the office's control
 * panel goes to an agent's own Claude Code session, and the session's
 * transcript comes back as a conversation.
 *
 * - **Sending** types the text into the agent's terminal as the user would
 *   (`typeInto`), then presses Enter on its own. Never into a permission prompt
 *   or an open question: blind text there could answer it. Never into a session
 *   that may still be asking whether its folder is trusted.
 * - **Reading** follows the transcript's tail while an office watches it.
 *
 * Shared by both surfaces; each brings its terminals (AgentTerminals).
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { isRecord } from '../../core/src/isRecord.js';
import type { ChatEntry, ChatLog, ChatSendResult, TeamLog } from '../../core/src/messages.js';
import type { HookProvider } from '../../core/src/provider.js';
import type { AgentStateStore } from './agentStateStore.js';
import { MESSAGE_SUBMIT_DELAY_MS } from './constants.js';
import { pause } from './pause.js';
import { TeamChat } from './teamChat.js';
import { type AgentTerminals, PLAIN_INPUT_MODES, typeInto } from './terminal/agentTerminals.js';
import { formatToolStatus } from './transcriptParser.js';
import type { AgentState } from './types.js';

const CHAT_POLL_MS = 1000;
/** How much of a transcript's end is read, and how many entries are sent. */
const CHAT_TAIL_BYTES = 768 * 1024;
const CHAT_MAX_ENTRIES = 80;
const CHAT_ENTRY_MAX_CHARS = 12_000;
const CHAT_SEND_MAX_CHARS = 20_000;
/** A CLI just launched drops what is typed before its input box is up. */
const CHAT_STARTUP_MS = 5000;
/** After a session's first Enter: how long its transcript is waited for, and how many Enters
 *  are tried (one arriving while the CLI still starts is taken as part of the paste). */
const CHAT_FIRST_TURN_WAIT_MS = 5000;
const CHAT_FIRST_TURN_TRIES = 4;

const REASONS = {
  gone: 'Bu Clawd ofisdan chiqib ketgan.',
  empty: "Xabar bo'sh yoki juda uzun.",
  external:
    "Bu suhbat ofisdan tashqarida ochilgan, shuning uchun unga bu yerdan yozib bo'lmaydi. Ofisda yangi Clawd oching.",
  permission:
    'Clawd ruxsat kutmoqda. Avval "Terminal" tugmasini bosib, savolga javob bering, keyin yozing.',
  question:
    'Clawd sizga savol bergan. "Terminal" tugmasini bosib javob bering, keyin shu yerdan davom eting.',
  trust:
    'Claude Code bu papkaga ishonishingizni so\'rayapti. "Terminal" tugmasini bosib javob bering, keyin xabarni qayta yuboring.',
  failed: "Terminalga yozib bo'lmadi: u yopilgan bo'lishi mumkin.",
  notStarted:
    'Matn terminalga yozildi, lekin Claude hali boshlamadi. "Terminal" tugmasini bosib tekshiring.',
  heldBack:
    'Matn terminalga yozildi, lekin yuborilmadi: shu payt savol ochildi. "Terminal" tugmasini bosib tekshiring.',
} as const;

type Send = (message: ChatLog | ChatSendResult | TeamLog) => void;

/** Text records the CLI writes for itself, not words of the user. */
const NOT_THE_USER = /^\s*<(local-command-|command-|system-reminder|task-notification|bash-)/;

function clip(text: string): string {
  return text.length > CHAT_ENTRY_MAX_CHARS ? `${text.slice(0, CHAT_ENTRY_MAX_CHARS)}…` : text;
}

/** One transcript record's chat entries (none for what isn't conversation). */
export function chatEntriesOf(record: unknown): ChatEntry[] {
  if (!isRecord(record) || !isRecord(record.message)) return [];
  if (
    record.isSidechain === true ||
    record.isMeta === true ||
    record.isCompactSummary === true ||
    record.isVisibleInTranscriptOnly === true
  ) {
    return [];
  }
  const role = record.type;
  if (role !== 'user' && role !== 'assistant') return [];
  const content = record.message.content;
  const blocks: unknown[] =
    typeof content === 'string'
      ? [{ type: 'text', text: content }]
      : Array.isArray(content)
        ? content
        : [];
  const base = typeof record.uuid === 'string' ? record.uuid : String(record.timestamp ?? '');
  return blocks.flatMap((block, i): ChatEntry[] => {
    if (!isRecord(block)) return [];
    const key = `${base}:${i}`;
    if (block.type === 'text' && typeof block.text === 'string') {
      const text = block.text.trim();
      if (!text || (role === 'user' && NOT_THE_USER.test(text))) return [];
      return [{ key, role, text: clip(text) }];
    }
    if (role === 'assistant' && block.type === 'tool_use' && typeof block.name === 'string') {
      const input = isRecord(block.input) ? block.input : {};
      return [
        {
          key,
          role: 'tool',
          text: clip(formatToolStatus(block.name, input).replace(/^Subtask: /, 'Ish berildi → ')),
        },
      ];
    }
    return [];
  });
}

/** The records at the end of a transcript; none before the file exists. */
async function readTail(file: string): Promise<unknown[]> {
  let handle: fs.promises.FileHandle;
  try {
    handle = await fs.promises.open(file, 'r');
  } catch {
    return [];
  }
  try {
    const { size } = await handle.stat();
    const start = Math.max(0, size - CHAT_TAIL_BYTES);
    const buffer = Buffer.alloc(size - start);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, start);
    const lines = buffer.subarray(0, bytesRead).toString('utf-8').split('\n');
    if (start > 0) lines.shift(); // cut mid-line
    const records: unknown[] = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        records.push(JSON.parse(line));
      } catch {
        // A line still being written: read whole on the next change.
      }
    }
    return records;
  } finally {
    await handle.close();
  }
}

/** The chat at the end of a transcript; empty before the file exists. */
export async function readChat(file: string): Promise<ChatEntry[]> {
  return (await readTail(file)).flatMap(chatEntriesOf).slice(-CHAT_MAX_ENTRIES);
}

/** Whether the transcript ends on a tool call with no result: it runs, or waits for permission. */
export async function hasOpenToolCall(file: string): Promise<boolean> {
  const open = new Set<unknown>();
  for (const record of await readTail(file)) {
    if (!isRecord(record) || record.isSidechain === true || !isRecord(record.message)) continue;
    const { content } = record.message;
    if (typeof content === 'string') {
      open.clear(); // words of a new turn: no earlier call is still open
      continue;
    }
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (!isRecord(block)) continue;
      if (block.type === 'tool_use') open.add(block.id);
      else if (block.type === 'tool_result') open.delete(block.tool_use_id);
    }
  }
  return open.size > 0;
}

/** Whether Claude Code has recorded `cwd` (or a folder above it) as trusted. */
export function isTrustedFolder(
  cwd: string,
  configFile = path.join(os.homedir(), '.claude.json'),
): boolean {
  try {
    const config: unknown = JSON.parse(fs.readFileSync(configFile, 'utf-8'));
    if (!isRecord(config) || !isRecord(config.projects)) return false;
    const keyOf = (p: string) => {
      const slashed = p.replace(/\\/g, '/').replace(/(.)\/+$/, '$1');
      return process.platform === 'win32' ? slashed.toLowerCase() : slashed;
    };
    const trusted = new Set(
      Object.entries(config.projects)
        .filter(([, p]) => isRecord(p) && p.hasTrustDialogAccepted === true)
        .map(([p]) => keyOf(p)),
    );
    for (let dir = path.resolve(cwd); ; dir = path.dirname(dir)) {
      if (trusted.has(keyOf(dir))) return true;
      if (path.dirname(dir) === dir) return false;
    }
  } catch {
    return false;
  }
}

interface Watch {
  id: number;
  timer: ReturnType<typeof setInterval>;
}

export class OfficeChat {
  private readonly watches = new Map<object, Watch>();
  private readonly typing = new Map<number, Promise<unknown>>();
  private readonly joinedAt = new Map<number, number>();
  private readonly team: TeamChat;

  constructor(
    private readonly store: AgentStateStore,
    private readonly terminals: AgentTerminals,
    private readonly provider: Pick<HookProvider, 'terminalInputModes'>,
    private readonly trusted: (cwd: string) => boolean = isTrustedFolder,
  ) {
    this.team = new TeamChat(store);
    store.on('agentAdded', (id: number) => this.joinedAt.set(id, Date.now()));
    store.on('agentRemoved', (id: number) => this.joinedAt.delete(id));
  }

  /** Handle a chat message from `client`; false when it isn't one. */
  handleMessage(msg: Record<string, unknown>, client: object, send: Send): boolean {
    switch (msg.type) {
      case 'chatWatch':
        this.watch(client, typeof msg.id === 'number' ? msg.id : null, send);
        return true;
      case 'chatSend': {
        const { id, requestId, text } = msg;
        if (typeof id !== 'number' || typeof requestId !== 'number') return true;
        void this.queued(id, () => this.deliver(id, text))
          .catch(() => REASONS.failed)
          .then((reason) =>
            send({
              type: 'chatSendResult',
              id,
              requestId,
              ok: reason === null,
              ...(reason === null ? {} : { reason }),
            }),
          );
        return true;
      }
      case 'chatStop':
        if (typeof msg.id === 'number') void this.interrupt(msg.id).catch(() => undefined);
        return true;
      case 'teamWatch':
        this.team.watch(client, msg.on === true, send);
        return true;
      default:
        return false;
    }
  }

  /** The client left: stop following for it. */
  clientGone(client: object): void {
    this.team.clientGone(client);
    this.stopWatching(client);
  }

  private stopWatching(client: object): void {
    const watch = this.watches.get(client);
    if (watch) clearInterval(watch.timer);
    this.watches.delete(client);
  }

  dispose(): void {
    this.team.dispose();
    for (const client of [...this.watches.keys()]) this.stopWatching(client);
  }

  private watch(client: object, id: number | null, send: Send): void {
    this.stopWatching(client);
    if (id === null) return;
    let last = '';
    let reading = false;
    const tick = async (): Promise<void> => {
      if (reading) return;
      reading = true;
      try {
        const agent = this.store.get(id);
        if (!agent) return;
        const stat = await fs.promises.stat(agent.jsonlFile).catch(() => null);
        const canSend = this.terminals.has(id);
        const now = `${agent.jsonlFile}|${stat?.size}|${stat?.mtimeMs}|${canSend}`;
        if (now === last) return;
        const entries = await readChat(agent.jsonlFile);
        if (this.watches.get(client) !== watch) return;
        last = now;
        send({ type: 'chatLog', id, entries, canSend });
      } catch (err) {
        console.error('[Clawd Office] Chat: reading failed:', err);
      } finally {
        reading = false;
      }
    };
    const watch: Watch = { id, timer: setInterval(() => void tick(), CHAT_POLL_MS) };
    this.watches.set(client, watch);
    void tick();
  }

  /** One message at a time per agent: a paste and its Enter never interleave. */
  private queued<T>(id: number, work: () => Promise<T>): Promise<T> {
    const run = (this.typing.get(id) ?? Promise.resolve()).then(work, work);
    const settled = run.catch(() => undefined);
    this.typing.set(id, settled);
    void settled.then(() => {
      if (this.typing.get(id) === settled) this.typing.delete(id);
    });
    return run;
  }

  /** Why text can't be typed blind into the agent now, or null. */
  private blocked(agent: AgentState | undefined): string | null {
    if (!agent) return REASONS.gone;
    if (!this.terminals.has(agent.id)) return REASONS.external;
    if (agent.permissionSent) return REASONS.permission;
    // Not `turnStatus`: an agent nothing was reported of yet starts as 'waiting for input'.
    return agent.awaitingAnswer ? REASONS.question : null;
  }

  /** Type and submit; the reason it wasn't, or null. */
  private async deliver(id: number, raw: unknown): Promise<string | null> {
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (!text || text.length > CHAT_SEND_MAX_CHARS) return REASONS.empty;
    const agent = this.store.get(id);
    const no = this.blocked(agent);
    if (no || !agent) return no ?? REASONS.gone;
    // Until its first turn (or a hook) a session may still show the trust question,
    // which the Enter below would answer.
    const firstTurn = !fs.existsSync(agent.jsonlFile);
    if (firstTurn && !agent.hookDelivered) {
      if (!agent.cwd || !this.trusted(agent.cwd)) return REASONS.trust;
      const upFor = Date.now() - (this.joinedAt.get(id) ?? 0);
      if (upFor < CHAT_STARTUP_MS) await pause(CHAT_STARTUP_MS - upFor);
      const since = this.blocked(this.store.get(id));
      if (since) return since;
    }
    // Restored with its terminal, nothing reported since: a prompt may be open unseen.
    if (agent.turnStatus === 'waiting for input' && (await hasOpenToolCall(agent.jsonlFile))) {
      return REASONS.permission;
    }
    const modes = this.provider.terminalInputModes ?? PLAIN_INPUT_MODES;
    const write = (bytes: string) => this.terminals.write(id, bytes);
    await typeInto(write, { text }, modes);
    await pause(MESSAGE_SUBMIT_DELAY_MS);
    for (let tries = 0; tries < CHAT_FIRST_TURN_TRIES; tries++) {
      const now = this.store.get(id);
      if (this.blocked(now)) return tries === 0 ? REASONS.heldBack : null;
      await typeInto(write, { keys: ['enter'] }, modes);
      if (!firstTurn) return null;
      const until = Date.now() + CHAT_FIRST_TURN_WAIT_MS;
      while (Date.now() < until) {
        if (fs.existsSync(agent.jsonlFile) || agent.turnStatus === 'active') return null;
        await pause(200);
      }
    }
    return REASONS.notStarted;
  }

  /** Esc, as the user presses it to stop a running turn. */
  private async interrupt(id: number): Promise<void> {
    const agent = this.store.get(id);
    if (!agent || !this.terminals.has(id) || agent.permissionSent || agent.turnStatus !== 'active')
      return;
    await typeInto(
      (bytes) => this.terminals.write(id, bytes),
      { keys: ['escape'] },
      this.provider.terminalInputModes ?? PLAIN_INPUT_MODES,
    );
  }
}
