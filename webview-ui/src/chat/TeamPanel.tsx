import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';

import type { TeamEntry } from '../../../core/src/messages.js';
import { LEAD_PALETTE, TEAM } from '../../../core/src/team.js';
import type { AgentAppearance } from '../components/AgentCard.js';
import { CharacterMugShot } from '../components/CharacterMugShot.js';
import { Button } from '../components/ui/Button.js';
import { PixelIcon } from '../components/ui/PixelIcon.js';
import { Markdown } from './Markdown.js';
import { useTeamLog } from './teamStore.js';

/** A message longer than this is folded until pressed. */
const FOLD_CHARS = 320;

interface TeamPanelProps {
  open: boolean;
  onToggle: () => void;
  getAppearance: (agentId: number) => AgentAppearance;
}

const paletteOf = (member: string): number =>
  Math.max(
    TEAM.findIndex((m) => m.id === member),
    LEAD_PALETTE,
  );

function timeOf(at: string): string {
  const date = new Date(at);
  return Number.isNaN(date.getTime())
    ? ''
    : `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** The left-hand team chat: what the agents wrote to each other. */
export function TeamPanel({ open, onToggle, getAppearance }: TeamPanelProps) {
  const { entries, working } = useTeamLog(true);
  // What came in while the panel was shut.
  const [seen, setSeen] = useState(0);
  const lastKey = entries[entries.length - 1]?.key;
  const [seenKey, setSeenKey] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (!open) return;
    setSeen(entries.length);
    setSeenKey(lastKey);
  }, [open, entries.length, lastKey]);
  const fresh = lastKey !== seenKey ? Math.max(entries.length - seen, 1) : 0;

  const listRef = useRef<HTMLDivElement>(null);
  const atEnd = useRef(true);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && atEnd.current) list.scrollTop = list.scrollHeight;
  }, [entries, working, open]);

  if (!open) {
    return (
      <button
        type="button"
        data-testid="team-panel-open"
        onClick={onToggle}
        title="Jamoa suhbatini ochish"
        aria-label={fresh ? `Jamoa suhbatini ochish, ${fresh} ta yangi` : 'Jamoa suhbatini ochish'}
        className="absolute left-0 top-1/2 -translate-y-1/2 z-40 pixel-panel py-10 px-6 cursor-pointer text-text hover:bg-btn-hover"
      >
        <PixelIcon name="next" />
        {fresh > 0 && (
          <span className="absolute -top-8 -right-8 min-w-20 px-4 bg-accent text-white text-2xs text-center">
            {fresh}
          </span>
        )}
      </button>
    );
  }

  /** The agent of the office that called the specialist. */
  const caller = (agentId: number) => {
    const { palette, nickname } = getAppearance(agentId);
    return { palette, name: nickname ?? TEAM[palette % TEAM.length].name };
  };

  return (
    <aside
      data-testid="team-panel"
      aria-label="Jamoa suhbati"
      className="team-panel bg-bg border-r-2 border-border"
    >
      <header className="flex items-center justify-between gap-8 px-8 py-4 border-b-2 border-border">
        <span className="text-lg truncate">Jamoa suhbati</span>
        <Button variant="ghost" size="sm" onClick={onToggle} title="Jamoa suhbatini yopish">
          <PixelIcon name="prev" />
        </Button>
      </header>
      <div
        ref={listRef}
        data-testid="team-log"
        className="control-panel-log"
        onScroll={(e) => {
          const el = e.currentTarget;
          atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        }}
      >
        {entries.length === 0 && (
          <p className="chat-entry chat-entry-tool m-0">
            Bosh agent mutaxassisga ish berganda, ularning yozishmasi shu yerda chiqadi.
          </p>
        )}
        {entries.map((entry) => {
          const lead = caller(entry.agentId);
          const member = { palette: paletteOf(entry.member), name: '' };
          member.name = TEAM[member.palette].name;
          const [from, to] = entry.byMember ? [member, lead] : [lead, member];
          return (
            <Message
              key={entry.key}
              entry={entry}
              fromPalette={from.palette}
              from={from.name}
              to={to.name}
            />
          );
        })}
        {working.map(({ agentId, member }, i) => (
          <div
            key={`${agentId}:${member}:${i}`}
            className="chat-entry chat-entry-tool"
            role="status"
          >
            {TEAM[paletteOf(member)].name} ishlayapti…
          </div>
        ))}
      </div>
    </aside>
  );
}

interface MessageProps {
  entry: TeamEntry;
  fromPalette: number;
  from: string;
  to: string;
}

const Message = memo(function Message({ entry, fromPalette, from, to }: MessageProps) {
  const long = entry.text.length > FOLD_CHARS;
  const [unfolded, setUnfolded] = useState(false);
  return (
    <article className={`team-message team-message-${entry.byMember ? 'member' : 'lead'}`}>
      <CharacterMugShot palette={fromPalette} repeat={0} />
      <div className="team-bubble">
        <div className="team-who">
          <b>{from}</b> → {to}
          <time dateTime={entry.at}>{timeOf(entry.at)}</time>
        </div>
        {entry.title && <div className="team-title">{entry.title}</div>}
        {entry.kind === 'report' && <div className="team-title">Hisobot</div>}
        <div className={`chat-entry ${long && !unfolded ? 'team-folded' : ''}`}>
          <Markdown text={entry.text} />
        </div>
        {long && (
          <button
            type="button"
            className="team-more"
            aria-expanded={unfolded}
            onClick={() => setUnfolded((v) => !v)}
          >
            {unfolded ? "Yig'ish" : "To'liq o'qish"}
          </button>
        )}
      </div>
    </article>
  );
});
