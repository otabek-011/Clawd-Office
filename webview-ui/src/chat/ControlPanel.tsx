import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { ChatEntry, Directory } from '../../../core/src/messages.js';
import { LEAD_PALETTE, TEAM } from '../../../core/src/team.js';
import { professionName } from '../characters/professions.js';
import type { AgentAppearance, TabStatus } from '../components/AgentCard.js';
import type { Card } from '../components/cardBar.js';
import { CharacterMugShot } from '../components/CharacterMugShot.js';
import { STATUS_DOT } from '../components/statusDot.js';
import { Button } from '../components/ui/Button.js';
import { PixelIcon } from '../components/ui/PixelIcon.js';
import { Markdown } from './Markdown.js';
import { useOfficeChat } from './useOfficeChat.js';

const STATUS_TEXT: Record<TabStatus, string> = {
  idle: "Bo'sh",
  working: 'Ishlayapti',
  attention: 'Javob kutmoqda',
  disconnected: 'Uzilgan',
};

interface ControlPanelProps {
  open: boolean;
  onToggle: () => void;
  cards: Card[];
  focusedAgentId: number | null;
  getAppearance: (agentId: number) => AgentAppearance;
  statusFor: (agentId: number) => TabStatus | null;
  /** An agent whose terminal isn't the office's: it can be read, not written to. */
  isReadOnly: (agentId: number) => boolean;
  directories: Directory[];
  /** Select an agent's character without raising its terminal. */
  onFollow: (agentId: number) => void;
  onOpenTerminal: (card: Card) => void;
  onClose: (card: Card) => void;
  /** Launch into a Directory, or where the host starts agents by default. */
  onLaunch: (directory?: Directory, palette?: number) => void;
  onAddDirectory: () => void;
}

/** The office's right-hand control panel: its agents, and a chat with one. */
export function ControlPanel(props: ControlPanelProps) {
  const { open, onToggle } = props;
  if (!open) {
    return (
      <button
        type="button"
        data-testid="control-panel-open"
        onClick={onToggle}
        title="Boshqaruv panelini ochish"
        className="absolute right-0 top-1/2 -translate-y-1/2 z-40 pixel-panel py-10 px-6 cursor-pointer text-text hover:bg-btn-hover"
      >
        <PixelIcon name="prev" />
      </button>
    );
  }
  return <OpenPanel {...props} />;
}

function OpenPanel({
  onToggle,
  cards,
  focusedAgentId,
  getAppearance,
  statusFor,
  isReadOnly,
  directories,
  onFollow,
  onOpenTerminal,
  onClose,
  onLaunch,
  onAddDirectory,
}: ControlPanelProps) {
  const agentIds = cards.flatMap((card) => (card.kind === 'agent' ? [card.id] : []));
  const [picked, setPicked] = useState<number | null>(null);
  const [launching, setLaunching] = useState(false);
  const [picking, setPicking] = useState(false);
  // A character picked in the office is the one talked to.
  useEffect(() => {
    if (focusedAgentId !== null) setPicked(focusedAgentId);
  }, [focusedAgentId]);
  const ownIds = agentIds.filter((id) => !isReadOnly(id));
  // One opened outside is read only when picked: the chat starts where it can write.
  const chatId =
    picked !== null && agentIds.includes(picked) ? picked : (ownIds[ownIds.length - 1] ?? null);

  const nameOf = (id: number) => {
    const { nickname, palette } = getAppearance(id);
    return nickname ?? `${professionName(palette)} ${id}`;
  };
  const launch = (directory?: Directory, palette?: number) => {
    setLaunching(false);
    setPicking(false);
    // The new agent is the one talked to next.
    setPicked(null);
    onLaunch(directory, palette);
  };

  return (
    <aside data-testid="control-panel" className="control-panel bg-bg border-l-2 border-border">
      <section className="control-panel-agents">
        <header className="flex items-center justify-between gap-8 px-8 py-4 border-b-2 border-border">
          <span className="text-lg">Boshqaruv</span>
          <Button variant="ghost" size="sm" onClick={onToggle} title="Panelni yopish">
            <PixelIcon name="next" />
          </Button>
        </header>
        <div className="p-6 border-b-2 border-border">
          <Button
            variant="accent"
            size="sm"
            icon="plus"
            className="w-full"
            onClick={() => (directories.length > 0 ? setLaunching((v) => !v) : launch())}
          >
            Yangi Clawd
          </Button>
          {launching && (
            <div className="mt-4 flex flex-col gap-2">
              {directories.map((d) => (
                <Button key={d.path} size="sm" title={d.path} onClick={() => launch(d)}>
                  <span className="block truncate text-left">{d.name}</span>
                </Button>
              ))}
            </div>
          )}
          <div className="mt-2 flex">
            <Button
              variant="ghost"
              size="sm"
              className="flex-1 px-0!"
              aria-expanded={picking}
              onClick={() => {
                setLaunching(false);
                setPicking((v) => !v);
              }}
            >
              Kasb tanlash
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="flex-1 px-0!"
              onClick={() => {
                setLaunching(false);
                setPicking(false);
                onAddDirectory();
              }}
            >
              Papka +
            </Button>
          </div>
        </div>
        {picking && (
          <div data-testid="profession-picker" className="control-panel-list">
            {TEAM.map((member, palette) => (
              <button
                key={palette}
                type="button"
                className="flex w-full items-center gap-6 px-6 py-2 bg-transparent border-0 text-left text-text text-sm cursor-pointer hover:bg-btn-bg"
                onClick={() => launch(undefined, palette)}
              >
                <CharacterMugShot palette={palette} repeat={0} />
                <span className="truncate">{member.name}</span>
              </button>
            ))}
          </div>
        )}
        <ul className={`control-panel-list m-0 p-0 list-none ${picking ? 'hidden' : ''}`}>
          {cards.map((card) => {
            if (card.kind !== 'agent') return null;
            const { id } = card;
            const status = statusFor(id);
            const look = getAppearance(id);
            return (
              <li
                key={id}
                className={`flex items-center gap-6 px-6 py-2 ${id === chatId ? 'bg-active-bg' : 'hover:bg-btn-bg'}`}
              >
                <button
                  type="button"
                  aria-pressed={id === chatId}
                  className="flex flex-1 min-w-0 items-center gap-6 bg-transparent border-0 p-0 text-left text-text cursor-pointer"
                  onClick={() => {
                    setPicked(id);
                    onFollow(id);
                  }}
                >
                  <CharacterMugShot palette={look.palette} repeat={look.repeat} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm">{nameOf(id)}</span>
                    <span className="flex items-center gap-4 text-2xs text-text-muted">
                      {status && (
                        <span className={`flex ${STATUS_DOT[status]}`}>
                          <PixelIcon name="dot" scale={1} />
                        </span>
                      )}
                      {isReadOnly(id)
                        ? "Tashqi, faqat o'qish"
                        : status
                          ? STATUS_TEXT[status]
                          : 'Tayyor'}
                    </span>
                  </span>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  title="Terminalni ochish"
                  aria-label="Terminalni ochish"
                  onClick={() => onOpenTerminal(card)}
                >
                  <PixelIcon name="terminal" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  title="Clawd'ni yopish"
                  aria-label="Clawd'ni yopish"
                  onClick={() => onClose(card)}
                >
                  <PixelIcon name="close" />
                </Button>
              </li>
            );
          })}
        </ul>
      </section>
      <Chat
        agentId={chatId}
        readOnly={chatId !== null && isReadOnly(chatId)}
        ownIds={ownIds}
        name={chatId === null ? TEAM[LEAD_PALETTE].name : nameOf(chatId)}
        status={chatId === null ? null : statusFor(chatId)}
        onOpenTerminal={(id) => onOpenTerminal({ kind: 'agent', id })}
        onLaunch={() => onLaunch()}
        onPick={(id) => {
          setPicked(id);
          onFollow(id);
        }}
      />
    </aside>
  );
}

interface ChatProps {
  /** Who is talked to; null = nobody yet, and the first words open a new Clawd. */
  agentId: number | null;
  readOnly: boolean;
  /** The agents the office can write to. */
  ownIds: number[];
  name: string;
  status: TabStatus | null;
  onOpenTerminal: (agentId: number) => void;
  onLaunch: () => void;
  onPick: (agentId: number) => void;
}

/** Words waiting for the Clawd launched to take them. */
interface Queued {
  text: string;
  /** The agents there were before it. */
  before: ReadonlySet<number>;
}

/** The draft key of the chat that opens a new Clawd. */
const NEW_CHAT = 0;
/** A launch with no agent by then failed. */
const LAUNCH_WAIT_MS = 20_000;

/** Consecutive tool entries as one group, the rest as they are. */
function grouped(entries: ChatEntry[]): Array<ChatEntry | ChatEntry[]> {
  const out: Array<ChatEntry | ChatEntry[]> = [];
  for (const entry of entries) {
    const last = out[out.length - 1];
    if (entry.role !== 'tool') out.push(entry);
    else if (Array.isArray(last)) last.push(entry);
    else out.push([entry]);
  }
  return out;
}

const Entries = memo(function Entries({ entries }: { entries: ChatEntry[] }) {
  return grouped(entries).map((item) => {
    if (Array.isArray(item)) {
      const last = item[item.length - 1];
      if (item.length === 1) {
        return (
          <div key={last.key} className="chat-entry chat-entry-tool">
            {last.text}
          </div>
        );
      }
      return (
        <details key={item[0].key} className="chat-entry chat-entry-tool">
          <summary>
            {item.length} ta amal · {last.text}
          </summary>
          {item.map((tool) => (
            <div key={tool.key}>{tool.text}</div>
          ))}
        </details>
      );
    }
    return (
      <div key={item.key} className={`chat-entry chat-entry-${item.role}`}>
        {item.role === 'assistant' ? <Markdown text={item.text} /> : item.text}
      </div>
    );
  });
});

function Chat({
  agentId,
  readOnly,
  ownIds,
  name,
  status,
  onOpenTerminal,
  onLaunch,
  onPick,
}: ChatProps) {
  // Where the words go: this agent, or a new Clawd.
  const draftKey = agentId === null || readOnly ? NEW_CHAT : agentId;
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const draft = drafts[draftKey] ?? '';
  const setDraft = (text: string) => setDrafts((prev) => ({ ...prev, [draftKey]: text }));
  const giveBack = useCallback(
    (id: number, text: string) =>
      setDrafts((prev) => ({ ...prev, [id]: prev[id] ? `${text}\n${prev[id]}` : text })),
    [],
  );
  const chat = useOfficeChat(agentId, giveBack);
  const { entries, send } = chat;

  const [queued, setQueued] = useState<Queued | null>(null);
  const [launchFailed, setLaunchFailed] = useState(false);
  const joined = queued ? ownIds.find((id) => !queued.before.has(id)) : undefined;
  useEffect(() => {
    if (!queued || joined === undefined) return;
    setQueued(null);
    onPick(joined);
    send(queued.text, joined);
  }, [queued, joined, onPick, send]);
  useEffect(() => {
    if (!queued) return;
    const timer = setTimeout(() => {
      setQueued(null);
      setLaunchFailed(true);
      giveBack(NEW_CHAT, queued.text);
    }, LAUNCH_WAIT_MS);
    return () => clearTimeout(timer);
  }, [queued, giveBack]);

  const busy = chat.sending || queued !== null;
  const listRef = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  useLayoutEffect(() => {
    atEnd.current = true;
  }, [agentId]);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && atEnd.current) list.scrollTop = list.scrollHeight;
  }, [entries, agentId, busy]);

  const canSubmit = !busy && draft.trim() !== '';
  const submit = () => {
    if (!canSubmit) return;
    atEnd.current = true;
    const text = draft.trim();
    setDraft('');
    if (draftKey !== NEW_CHAT) {
      send(text);
      return;
    }
    setLaunchFailed(false);
    setQueued({ text, before: new Set(ownIds) });
    onLaunch();
  };
  const alert =
    chat.error ??
    (launchFailed ? "Yangi Clawd ochilmadi. Yana bir bor urinib ko'ring." : null) ??
    (status === 'attention' && !readOnly
      ? 'Clawd javobingizni kutmoqda. Savoliga terminalda javob bering.'
      : null);

  return (
    <section className="control-panel-chat" aria-label={`${name} bilan suhbat`}>
      <header className="flex items-center justify-between gap-8 px-8 py-4 border-b-2 border-border">
        <span className="truncate">{name}</span>
        {status === 'working' && chat.canSend && (
          <Button size="sm" onClick={chat.stop} title="Ishni to'xtatish (Esc)">
            To'xtatish
          </Button>
        )}
      </header>
      <div
        ref={listRef}
        data-testid="chat-log"
        className="control-panel-log"
        onScroll={(e) => {
          const el = e.currentTarget;
          atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
      >
        {!busy && (agentId === null || entries?.length === 0) && (
          <p className="chat-entry chat-entry-tool m-0">
            {draftKey === NEW_CHAT
              ? 'Buyruqni pastga yozing: yangi Clawd ochilib, darrov ishga tushadi.'
              : 'Buyruqni pastga yozing.'}
          </p>
        )}
        {entries && <Entries entries={entries} />}
        {busy && (
          <div className="chat-entry chat-entry-tool" role="status">
            {queued ? 'Yangi Clawd ochilmoqda…' : 'Yuborilmoqda…'}
          </div>
        )}
        {status === 'working' && !busy && (
          <div className="chat-entry chat-entry-tool" role="status">
            Ishlayapti…
          </div>
        )}
      </div>
      {alert !== null && (
        <div role="alert" className="chat-alert flex items-center gap-8 px-8 py-4 bg-btn-bg">
          <span className="flex-1">{alert}</span>
          {agentId !== null && !readOnly && (
            <Button size="sm" onClick={() => onOpenTerminal(agentId)}>
              Terminal
            </Button>
          )}
        </div>
      )}
      {readOnly && (
        <p className="chat-alert m-0 px-8 py-4 text-text-muted border-t-2 border-border">
          Bu suhbat ofisdan tashqarida ochilgan. Yozsangiz, xabaringiz yangi Clawd'ga boradi.
        </p>
      )}
      <form
        className="flex items-end gap-4 p-6 border-t-2 border-border"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <textarea
          aria-label="Buyruq"
          data-testid="chat-input"
          rows={2}
          value={draft}
          placeholder={draftKey === NEW_CHAT ? "Yangi Clawd'ga buyruq yozing…" : 'Buyruq yozing…'}
          className="chat-input flex-1 min-w-0 bg-bg-dark text-text border-2 border-border p-6 resize-none"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            // The office's own shortcuts never see what is typed here.
            e.stopPropagation();
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <Button type="submit" size="sm" variant={canSubmit ? 'accent' : 'disabled'}>
          Yuborish
        </Button>
      </form>
    </section>
  );
}
