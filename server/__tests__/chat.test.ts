import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ChatLog, ChatSendResult } from '../../core/src/messages.js';
import { AgentStateStore } from '../src/agentStateStore.js';
import { chatEntriesOf, isTrustedFolder, OfficeChat, readChat } from '../src/chat.js';
import type { AgentState } from '../src/types.js';
import { removeTempDir } from './helpers/removeTempDir.js';

let dir: string;
let file: string;
let store: AgentStateStore;
let typed: string[];
let chat: OfficeChat;
let trusted: boolean;

const line = (type: string, content: unknown, extra: object = {}) =>
  `${JSON.stringify({ type, uuid: Math.random().toString(36), message: { content }, ...extra })}\n`;

function addAgent(over: Partial<AgentState> = {}): AgentState {
  const agent = {
    id: 1,
    jsonlFile: file,
    cwd: dir,
    turnStatus: 'done',
    permissionSent: false,
    hookDelivered: false,
    ...over,
  } as unknown as AgentState;
  store.set(1, agent);
  return agent;
}

function send(text: string): Promise<ChatSendResult> {
  return new Promise((resolve) => {
    chat.handleMessage({ type: 'chatSend', id: 1, requestId: 7, text }, {}, (m) => {
      if (m.type === 'chatSendResult') resolve(m);
    });
  });
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clawd-chat-'));
  file = path.join(dir, 's.jsonl');
  store = new AgentStateStore();
  typed = [];
  trusted = true;
  chat = new OfficeChat(
    store,
    { has: (id) => id === 1, screen: async () => null, write: (_id, bytes) => typed.push(bytes) },
    { terminalInputModes: { bracketedPaste: true, applicationCursorKeys: false } },
    () => trusted,
  );
});

afterEach(() => {
  chat.dispose();
  vi.useRealTimers();
  removeTempDir(dir);
});

describe('sending', () => {
  it('pastes the text whole, then presses Enter on its own', async () => {
    fs.writeFileSync(file, line('user', 'salom'));
    addAgent();
    expect(await send('bir\nikki')).toMatchObject({ ok: true, requestId: 7 });
    expect(typed).toEqual(['\x1b[200~bir\rikki\x1b[201~', '\r']);
  });

  it('types nothing into a permission prompt or an open question', async () => {
    fs.writeFileSync(file, '');
    const agent = addAgent({ permissionSent: true });
    expect((await send('1')).ok).toBe(false);
    agent.permissionSent = false;
    agent.awaitingAnswer = true;
    expect((await send('1')).ok).toBe(false);
    expect(typed).toEqual([]);
  });

  it('types into an agent just launched, nothing reported of it yet', async () => {
    fs.writeFileSync(file, '');
    addAgent({ turnStatus: 'waiting for input' });
    expect((await send('salom')).ok).toBe(true);
  });

  it('presses Enter again when a session that still starts missed the first one', async () => {
    addAgent({ hookDelivered: true, turnStatus: 'waiting for input' });
    const answer = send('salom');
    await vi.waitFor(() => expect(typed).toHaveLength(3), { timeout: 7000 });
    expect(typed.slice(1)).toEqual(['\r', '\r']);
    fs.writeFileSync(file, line('user', 'salom'));
    expect((await answer).ok).toBe(true);
    expect(typed).toHaveLength(3);
  });

  it('types nothing into a restored agent whose last tool call is still open', async () => {
    const call = line('assistant', [{ type: 'tool_use', id: 't1', name: 'Bash', input: {} }]);
    fs.writeFileSync(file, line('user', 'salom') + call);
    addAgent({ turnStatus: 'waiting for input' });
    expect((await send('1')).ok).toBe(false);
    expect(typed).toEqual([]);
    fs.appendFileSync(file, line('user', [{ type: 'tool_result', tool_use_id: 't1' }]));
    expect((await send('davom et')).ok).toBe(true);
  });

  it('types nothing where the folder may still be asking for trust', async () => {
    trusted = false;
    addAgent();
    expect((await send('salom')).ok).toBe(false);
    expect(typed).toEqual([]);
  });

  it('holds the Enter back when a prompt opens while the text lands', async () => {
    fs.writeFileSync(file, '');
    const agent = addAgent();
    const answer = send('salom');
    await vi.waitFor(() => expect(typed).toHaveLength(1));
    agent.permissionSent = true;
    expect((await answer).ok).toBe(false);
    expect(typed).toHaveLength(1);
  });

  it('refuses an agent that is gone and an empty text', async () => {
    expect((await send('salom')).ok).toBe(false);
    addAgent();
    expect((await send('   ')).ok).toBe(false);
    expect(typed).toEqual([]);
  });
});

describe('stopping', () => {
  it('presses Esc only while a turn runs', () => {
    const agent = addAgent();
    chat.handleMessage({ type: 'chatStop', id: 1 }, {}, () => {});
    expect(typed).toEqual([]);
    agent.turnStatus = 'active';
    chat.handleMessage({ type: 'chatStop', id: 1 }, {}, () => {});
    expect(typed).toEqual(['\x1b']);
  });
});

describe('reading', () => {
  it('keeps the conversation and leaves out what the CLI wrote for itself', async () => {
    fs.writeFileSync(
      file,
      line('user', 'salom') +
        line('assistant', [
          { type: 'thinking', thinking: 'x' },
          { type: 'text', text: 'Salom!' },
        ]) +
        line('user', [{ type: 'tool_result', content: 'natija' }]) +
        line('user', '<command-name>/clear</command-name>') +
        line('user', 'yashirin', { isMeta: true }) +
        line('assistant', 'yordamchi', { isSidechain: true }) +
        '{"type":"assistant","mess',
    );
    expect((await readChat(file)).map((e) => [e.role, e.text])).toEqual([
      ['user', 'salom'],
      ['assistant', 'Salom!'],
    ]);
    expect(await readChat(path.join(dir, 'none.jsonl'))).toEqual([]);
    expect(chatEntriesOf(null)).toEqual([]);
  });

  it('sends the log at once, and stops when the client leaves', async () => {
    fs.writeFileSync(file, line('user', 'salom'));
    addAgent();
    const logs: ChatLog[] = [];
    const client = {};
    chat.handleMessage({ type: 'chatWatch', id: 1 }, client, (m) => {
      if (m.type === 'chatLog') logs.push(m);
    });
    await vi.waitFor(() => expect(logs).toHaveLength(1));
    expect(logs[0]).toMatchObject({ id: 1, canSend: true });
    fs.appendFileSync(file, line('assistant', 'Salom!'));
    await vi.waitFor(() => expect(logs).toHaveLength(2), { timeout: 3000 });
    chat.clientGone(client);
    fs.appendFileSync(file, line('user', 'yana'));
    await new Promise((r) => setTimeout(r, 1300));
    expect(logs).toHaveLength(2);
  });
});

describe('isTrustedFolder', () => {
  it('follows Claude Code: the folder or one above it, accepted', () => {
    const config = path.join(dir, 'c.json');
    const root = path.join(dir, 'loyiha');
    fs.writeFileSync(
      config,
      JSON.stringify({
        projects: { [root.replace(/\\/g, '/')]: { hasTrustDialogAccepted: true } },
      }),
    );
    expect(isTrustedFolder(path.join(root, 'ichki'), config)).toBe(true);
    expect(isTrustedFolder(dir, config)).toBe(false);
    expect(isTrustedFolder(root, path.join(dir, 'none.json'))).toBe(false);
  });
});
