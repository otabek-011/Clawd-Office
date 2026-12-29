import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { TeamLog } from '../../core/src/messages.js';
import { AgentStateStore } from '../src/agentStateStore.js';
import { TeamChat } from '../src/teamChat.js';
import type { AgentState } from '../src/types.js';
import { removeTempDir } from './helpers/removeTempDir.js';

let dir: string;
let team: TeamChat;
const sub = (name: string) => path.join(dir, 's', 'subagents', name);
const line = (type: string, content: unknown, second: number, extra: object = {}) =>
  `${JSON.stringify({ type, uuid: `${type}${second}`, timestamp: `2026-12-29T10:00:0${second}.000Z`, isSidechain: true, message: { content }, ...extra })}\n`;
const meta = (name: string, agentType: string, finished: boolean) =>
  fs.writeFileSync(
    sub(`${name}.meta.json`),
    JSON.stringify({ agentType, description: 'Sinov', finished }),
  );

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clawd-teamchat-'));
  fs.mkdirSync(path.join(dir, 's', 'subagents'), { recursive: true });
  const store = new AgentStateStore();
  store.set(4, { id: 4, jsonlFile: path.join(dir, 's.jsonl') } as unknown as AgentState);
  team = new TeamChat(store);
});
afterEach(() => {
  team.dispose();
  removeTempDir(dir);
});

it('tells the brief, what was said, and the report once it is finished', async () => {
  const file = sub('agent-a.jsonl');
  meta('agent-a', 'clawd:kiberxavfsizlik', false);
  fs.writeFileSync(
    file,
    line('user', 'Dasturni sina', 1) +
      line('user', 'ichki eslatma', 1, { isMeta: true }) +
      line('assistant', [{ type: 'text', text: 'Kodni oqiyapman' }, { type: 'tool_use' }], 2) +
      line('user', [{ type: 'tool_result', content: 'maxfiy natija' }], 3),
  );
  const first = await team.read();
  expect(first.entries.map((e) => [e.kind, e.byMember, e.text])).toEqual([
    ['brief', false, 'Dasturni sina'],
    ['say', true, 'Kodni oqiyapman'],
  ]);
  expect(first.entries[0]).toMatchObject({ agentId: 4, title: 'Sinov', member: 'kiberxavfsizlik' });
  expect(first.working).toEqual([{ agentId: 4, member: 'kiberxavfsizlik' }]);

  // A record cut mid-line (and mid-character) is read whole on the next look.
  const report = Buffer.from(line('assistant', [{ type: 'text', text: 'Oʻzbekcha hisobot' }], 4));
  const cut = report.indexOf(0xca) + 1;
  fs.appendFileSync(file, report.subarray(0, cut));
  expect((await team.read()).entries).toHaveLength(2);
  fs.appendFileSync(file, report.subarray(cut));
  meta('agent-a', 'clawd:kiberxavfsizlik', true);
  const done = await team.read();
  expect(done.entries[2]).toMatchObject({ kind: 'report', text: 'Oʻzbekcha hisobot' });
  expect(done.working).toEqual([]);
});

it('takes what was handed back for the report, not the last words before it', async () => {
  meta('agent-d', 'clawd:rassom', true);
  fs.writeFileSync(
    sub('agent-d.jsonl'),
    line('user', 'chiz', 1) +
      line('assistant', [{ type: 'text', text: 'Boshladim' }], 2) +
      line(
        'assistant',
        [{ type: 'tool_use', name: 'SubagentHandback', input: { message: '3 ta taklif' } }],
        3,
      ),
  );
  expect((await team.read()).entries.map((e) => [e.kind, e.text])).toEqual([
    ['brief', 'chiz'],
    ['say', 'Boshladim'],
    ['report', '3 ta taklif'],
  ]);
});

it("leaves out sub-agents that are not the team's", async () => {
  meta('agent-b', 'Explore', false);
  fs.writeFileSync(sub('agent-b.jsonl'), line('user', 'qidir', 1));
  expect((await team.read()).entries).toEqual([]);
});

it('sends only what changed, until the client leaves', async () => {
  const logs: TeamLog[] = [];
  const client = {};
  team.watch(client, true, (log) => logs.push(log));
  await vi.waitFor(() => expect(logs).toHaveLength(1));
  meta('agent-c', 'clawd:rassom', false);
  fs.writeFileSync(sub('agent-c.jsonl'), line('user', 'chiz', 1));
  await vi.waitFor(() => expect(logs).toHaveLength(2), { timeout: 4000 });
  team.clientGone(client);
  fs.appendFileSync(sub('agent-c.jsonl'), line('assistant', 'chizdim', 2));
  await new Promise((r) => setTimeout(r, 1800));
  expect(logs).toHaveLength(2);
});
