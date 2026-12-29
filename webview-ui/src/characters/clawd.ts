/**
 * Clawd: every character of this office, each dressed for a profession
 * (professions.ts). A wide block of a body with two eyes,
 * stub arms and four legs, drawn in code as the office's 16x32 frames (the same
 * eight per direction a character sheet has: walk1-3, type1-2, read1-2, seated).
 */

import type { CharacterDirectionSprites } from '../../../core/src/assets/types.js';
import {
  CLAWD_COLORS,
  CLAWD_EYE_COLOR as EYE,
  CLAWD_PAPER_COLOR as PAPER,
  CLAWD_PAPER_INK_COLOR as PAPER_INK,
} from '../constants.js';
import { type Dress, DRESSES, type Facing } from './professions.js';

const W = 16;
const H = 32;
/** The row the feet stand on. */
const FEET = 30;
const BODY_H = 9;
const LEG_H = 3;
/** How far a seated Clawd sits up, to show over its desk. */
const SEAT_LIFT = 7;

type Frame = string[][];

interface Pose {
  lift?: number;
  /** Rows each leg is raised by, left to right. */
  legs?: readonly [number, number, number, number];
  /** Rows the left and right arm are raised by. */
  arms?: readonly [number, number];
  paper?: boolean;
  /** Eyes looking down (reading). */
  lookDown?: boolean;
}

function draw(facing: Facing, dress: Dress, blink: boolean, pose: Pose): Frame {
  const colors = CLAWD_COLORS;
  const frame: Frame = Array.from({ length: H }, () => new Array<string>(W).fill(''));
  const fill = (x: number, y: number, w: number, h: number, color: string) => {
    for (let r = y; r < y + h; r++) {
      for (let c = x; c < x + w; c++) if (frame[r]?.[c] !== undefined) frame[r][c] = color;
    }
  };
  const { lift = 0, legs = [0, 0, 0, 0], arms = [0, 0], paper = false, lookDown = false } = pose;
  const top = FEET - lift - LEG_H - BODY_H + 1;
  const side = facing === 'right';
  const left = side ? 3 : 2;
  const width = side ? 10 : 12;

  const legColumns = side ? [4, 6, 9, 11] : [3, 5, 10, 12];
  legColumns.forEach((x, i) => fill(x, top + BODY_H, 1, LEG_H - legs[i], colors.leg));

  fill(left, top, width, BODY_H, colors.body);
  fill(left, top, width, 1, colors.light);
  fill(left, top + BODY_H - 1, width, 1, colors.shade);

  const armY = top + 4;
  if (side) {
    fill(left + width, armY - arms[1], 2, 2, colors.leg);
  } else {
    fill(0, armY - arms[0], 2, 2, colors.leg);
    fill(14, armY - arms[1], 2, 2, colors.leg);
  }

  if (facing !== 'up') {
    const eyeY = top + (lookDown ? 4 : 3);
    for (const x of side ? [10] : [4, 11]) {
      if (blink) fill(x, eyeY + 1, 1, 1, EYE);
      else fill(x, eyeY, 1, 2, EYE);
    }
  }

  dress({ fill, top, armY: armY - arms[1], facing });

  if (paper) {
    if (side) {
      fill(14, armY - 3, 1, 5, PAPER);
    } else if (facing === 'down') {
      fill(5, top + 6, 6, 4, PAPER);
      fill(6, top + 7, 4, 1, PAPER_INK);
      fill(6, top + 9, 3, 1, PAPER_INK);
    }
  }
  return frame;
}

function framesOf(facing: Facing, dress: Dress, blink: boolean): Frame[] {
  const pose = (p: Pose) => draw(facing, dress, blink, p);
  const lift = SEAT_LIFT;
  return [
    pose({ legs: [1, 0, 1, 0], lift: 1, arms: [1, 0] }),
    pose({}),
    pose({ legs: [0, 1, 0, 1], lift: 1, arms: [0, 1] }),
    pose({ lift, arms: [1, -1] }),
    pose({ lift, arms: [-1, 1] }),
    pose({ lift, paper: true, lookDown: true }),
    pose({ lift, paper: true, lookDown: true, arms: [1, 1] }),
    pose({ lift, arms: [-1, -1] }),
  ];
}

const cache = new Map<string, CharacterDirectionSprites>();

/** Clawd dressed for a palette's profession, with its eyes shut when `blink`. */
export function clawdSprites(palette: number, blink = false): CharacterDirectionSprites {
  const profession = palette % DRESSES.length;
  const key = `${profession}:${blink ? 1 : 0}`;
  let sprites = cache.get(key);
  if (!sprites) {
    const dress = DRESSES[profession];
    sprites = {
      down: framesOf('down', dress, blink),
      up: framesOf('up', dress, blink),
      right: framesOf('right', dress, blink),
    };
    cache.set(key, sprites);
  }
  return sprites;
}
