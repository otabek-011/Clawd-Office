/**
 * The team chat (Clawd Office): what the office's agents and the specialists
 * they called wrote to each other. Nothing here is made up for show: it is read
 * off the transcripts Claude Code keeps of every sub-agent, under
 * `<session>/subagents/` (the brief it was given, what it said while it
 * worked, and the report it handed back).
 */

import * as fs from 'fs';
import * as path from 'path';

import { isRecord } from '../../core/src/isRecord.js';
import type { TeamEntry, TeamLog } from '../../core/src/messages.js';
import { memberOfType } from '../../core/src/team.js';
import type { AgentStateStore } from './agentStateStore.js';

const POLL_MS = 1500;
const MAX_ENTRIES = 120;
const MAX_CHARS = 8000;
/** Read at most this much of one transcript per look. */
const READ_BYTES = 4 * 1024 * 1024;
const META_SUFFIX = '.meta.json';
/** The tool a sub-agent hands its report back with; an older CLI has none, and its last
 *  words are the report. */
const HANDBACK_TOOL = 'SubagentHandback';

/** What the CLI adds to a sub-agent's transcript itself. */
const NOT_A_MESSAGE = /^\s*<(system-reminder|task-notification|local-command-|command-)/;

interface Said {
  key: string;
  at: string;
  byMember: boolean;
  text: string;
  /** Handed back as its report. */
  report: boolean;
}

/** One sub-agent's transcript, read on from where the last look ended. */
class Transcript {
  readonly said: Said[] = [];
  private offset = 0;
  private rest: Buffer = Buffer.alloc(0);

  async readOn(file: string): Promise<void> {
    const { size } = await fs.promises.stat(file);
    if (size <= this.offset) return;
    const handle = await fs.promises.open(file, 'r');
    try {
      const chunk = Buffer.alloc(Math.min(size - this.offset, READ_BYTES));
      const { bytesRead } = await handle.read(chunk, 0, chunk.length, this.offset);
      this.offset += bytesRead;
      const data = Buffer.concat([this.rest, chunk.subarray(0, bytesRead)]);
      const end = data.lastIndexOf(0x0a) + 1;
      this.rest = data.subarray(end);
      for (const line of data.subarray(0, end).toString('utf-8').split('\n')) {
        if (!line.trim()) continue;
        try {
          this.take(JSON.parse(line));
        } catch {
          // Not a record: skipped.
        }
      }
    } finally {
      await handle.close();
    }
  }

  private take(record: unknown): void {
    if (!isRecord(record) || record.isMeta === true || !isRecord(record.message)) return;
    const { type } = record;
    if (type !== 'user' && type !== 'assistant') return;
    const { content } = record.message;
    const texts =
      typeof content === 'string'
        ? [content]
        : Array.isArray(content)
          ? content.flatMap((b: unknown) =>
              isRecord(b) && b.type === 'text' && typeof b.text === 'string' ? [b.text] : [],
            )
          : [];
    const reports =
      type === 'assistant' && Array.isArray(content)
        ? content.flatMap((b: unknown) =>
            isRecord(b) &&
            b.type === 'tool_use' &&
            b.name === HANDBACK_TOOL &&
            isRecord(b.input) &&
            typeof b.input.message === 'string'
              ? [b.input.message]
              : [],
          )
        : [];
    [...texts, ...reports].forEach((raw, i) => {
      const text = raw.trim();
      if (!text || (type === 'user' && NOT_A_MESSAGE.test(text))) return;
      this.said.push({
        key: `${String(record.uuid ?? this.said.length)}:${i}`,
        at: typeof record.timestamp === 'string' ? record.timestamp : '',
        byMember: type === 'assistant',
        report: i >= texts.length,
        text: text.length > MAX_CHARS ? `${text.slice(0, MAX_CHARS)}…` : text,
      });
    });
  }
}

export class TeamChat {
  private readonly transcripts = new Map<string, Transcript>();
  private readonly watches = new Map<object, ReturnType<typeof setInterval>>();

  constructor(private readonly store: AgentStateStore) {}

  /** Follow the team's conversation for `client`, or stop. */
  watch(client: object, on: boolean, send: (log: TeamLog) => void): void {
    this.clientGone(client);
    if (!on) return;
    let last = '';
    let reading = false;
    const tick = async (): Promise<void> => {
      if (reading) return;
      reading = true;
      try {
        const log = await this.read();
        const now = JSON.stringify(log);
        if (now === last || this.watches.get(client) !== timer) return;
        last = now;
        send(log);
      } catch (err) {
        console.error('[Clawd Office] Team chat: reading failed:', err);
      } finally {
        reading = false;
      }
    };
    const timer = setInterval(() => void tick(), POLL_MS);
    this.watches.set(client, timer);
    void tick();
  }

  clientGone(client: object): void {
    clearInterval(this.watches.get(client));
    this.watches.delete(client);
  }

  dispose(): void {
    for (const client of [...this.watches.keys()]) this.clientGone(client);
  }

  /** The conversation as it stands, oldest first. */
  async read(): Promise<TeamLog> {
    const entries: TeamEntry[] = [];
    const working: TeamLog['working'] = [];
    const seen = new Set<string>();
    for (const [agentId, agent] of this.store) {
      const dir = path.join(agent.jsonlFile.replace(/\.jsonl$/, ''), 'subagents');
      if (seen.has(dir)) continue;
      seen.add(dir);
      const names = await fs.promises.readdir(dir).catch(() => [] as string[]);
      for (const name of names.filter((n) => n.endsWith(META_SUFFIX))) {
        const one = await this.readMember(path.join(dir, name.slice(0, -META_SUFFIX.length)));
        if (!one) continue;
        const { member, title, finished, said } = one;
        if (!finished) working.push({ agentId, member });
        const handedBack = said.some((s) => s.report);
        said.forEach((s, i) => {
          const isLast = finished && s.byMember && i === said.length - 1;
          const isReport = handedBack ? s.report : isLast;
          entries.push({
            key: s.key,
            agentId,
            member,
            byMember: s.byMember,
            kind: s.byMember ? (isReport ? 'report' : 'say') : 'brief',
            at: s.at,
            text: s.text,
            ...(i === 0 && title ? { title } : {}),
          });
        });
      }
    }
    entries.sort((a, b) => a.at.localeCompare(b.at));
    return { type: 'teamLog', entries: entries.slice(-MAX_ENTRIES), working };
  }

  private async readMember(base: string) {
    try {
      const meta: unknown = JSON.parse(await fs.promises.readFile(base + META_SUFFIX, 'utf-8'));
      if (!isRecord(meta)) return null;
      const member = memberOfType(meta.agentType);
      if (!member) return null;
      let transcript = this.transcripts.get(base);
      if (!transcript) this.transcripts.set(base, (transcript = new Transcript()));
      await transcript.readOn(`${base}.jsonl`);
      return {
        member: member.id,
        title: typeof meta.description === 'string' ? meta.description : '',
        finished: meta.finished === true,
        said: transcript.said,
      };
    } catch {
      // Its files are still being made: the next look reads them.
      return null;
    }
  }
}
