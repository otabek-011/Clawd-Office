/**
 * The office's characters are Clawds: profile N is a Clawd in profession N's dress
 * (clawd.ts), followed by any char_N.png sprites from external assets. Follows the cast
 * store for how many there are. A repeat is the same Clawd; an
 * external sprite is hue-turned whole.
 */

import { sheetToDirectionSprites } from '../../../core/src/assets/characterSheet.js';
import type { CharacterDirectionSprites } from '../../../core/src/assets/types.js';
import { repeatHueTurn } from '../../../core/src/characters/repeatClothes.js';
import { SHEET_W } from '../../../core/src/characters/sheet.js';
import { TEAM } from '../../../core/src/team.js';
import { CAST_OFFICE_SYNC_MS } from '../constants.js';
import { adjustSprite } from '../office/colorize.js';
import { setCharacterTemplates } from '../office/sprites/spriteData.js';
import type { CastState } from './cast.js';
import { clawdSprites } from './clawd.js';

/** A composed 128x96 character sheet as the office's per-direction frame sprites. */
export function sheetToOfficeSprites(sheet: Uint8ClampedArray): CharacterDirectionSprites {
  return sheetToDirectionSprites(sheet, SHEET_W);
}

interface CastSource {
  subscribe: (listener: () => void) => () => void;
  getState: () => CastState;
}

let external: CharacterDirectionSprites[] = [];
let source: CastSource | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
/** Whether the office has had the cast yet (until then, sync at once). */
let synced = false;

/** An external sprite hue-turned whole for its repeat (repeatHueTurn). */
function hueTurned(sprites: CharacterDirectionSprites, repeat: number): CharacterDirectionSprites {
  const shift = { h: repeatHueTurn(repeat), s: 0, b: 0, c: 0 };
  const turn = (frames: string[][][]) => frames.map((frame) => adjustSprite(frame, shift));
  return { down: turn(sprites.down), up: turn(sprites.up), right: turn(sprites.right) };
}

function sync(): void {
  timer = null;
  if (!source) return;
  const { profiles } = source.getState();
  if (!profiles.length) return;
  // One per team member at least, as the server counts them (getPaletteCount).
  const count = Math.max(profiles.length, TEAM.length);
  const clawds = Array.from({ length: count }, (_, palette) => clawdSprites(palette));
  setCharacterTemplates([...clawds, ...external], (palette, repeat, blink) => {
    if (palette < count) return clawdSprites(palette, blink);
    // External char_N.png sprites have no eyes to shut.
    const sprite = blink ? null : external[palette - count];
    return sprite ? hueTurned(sprite, repeat) : null;
  });
  synced = true;
}

/** Sync after `delay` ms, coalescing with one already scheduled. */
function schedule(delay: number): void {
  if (!timer) timer = setTimeout(sync, delay);
}

/**
 * Keep the office's character sprites in step with the cast: at once for the first cast,
 * then at most every CAST_OFFICE_SYNC_MS while it changes (a drag re-renders often).
 * Returns the unsubscribe.
 */
export function startOfficeSync(cast: CastSource): () => void {
  source = cast;
  let { profiles } = cast.getState();
  sync();
  const unsubscribe = cast.subscribe(() => {
    const state = cast.getState();
    if (state.profiles === profiles) return;
    ({ profiles } = state);
    schedule(synced ? CAST_OFFICE_SYNC_MS : 0);
  });
  return () => {
    unsubscribe();
    if (timer) clearTimeout(timer);
    timer = null;
    if (source === cast) source = null;
  };
}

/** External assets' char_N.png, worn after the profiles. */
export function setExternalCharacterSprites(sprites: CharacterDirectionSprites[]): void {
  external = sprites;
  schedule(0);
}
