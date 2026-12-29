/**
 * What the team (core/src/team.ts) wears, drawn over Clawd's body in each
 * direction. A character's palette index picks its profession.
 */

import { TEAM } from '../../../core/src/team.js';
import { CLAWD_DRESS_COLORS as C } from '../constants.js';

export type Facing = 'down' | 'up' | 'right';

export interface DressContext {
  fill: (x: number, y: number, w: number, h: number, color: string) => void;
  /** The body's first row (rows above it are free for a hat). */
  top: number;
  /** The right hand's first row, for what it holds. */
  armY: number;
  facing: Facing;
}

export type Dress = (at: DressContext) => void;

/** A white coat over the body's lower rows, open down the front. */
const coat: Dress = ({ fill, top, facing }) => {
  const [x, w] = facing === 'right' ? [3, 10] : [2, 12];
  fill(x, top + 6, w, 3, C.white);
  fill(x, top + 8, w, 1, C.whiteShade);
  if (facing === 'down') fill(7, top + 6, 2, 3, C.whiteShade);
};

const programmer: Dress = ({ fill, top, facing }) => {
  // Headphones: the band over the head, a cup on each side.
  if (facing === 'right') {
    fill(6, top - 1, 2, 2, C.dark);
    fill(5, top + 1, 4, 4, C.dark);
    fill(6, top + 2, 2, 2, C.green);
    return;
  }
  fill(3, top - 2, 10, 1, C.dark);
  fill(2, top - 1, 2, 2, C.dark);
  fill(12, top - 1, 2, 2, C.dark);
  fill(1, top + 1, 2, 4, C.dark);
  fill(13, top + 1, 2, 4, C.dark);
  fill(1, top + 2, 1, 2, C.green);
  fill(14, top + 2, 1, 2, C.green);
};

const chef: Dress = ({ fill, top, facing }) => {
  // A tall puffed hat, and an apron.
  fill(4, top - 6, 8, 1, C.white);
  fill(3, top - 5, 10, 2, C.white);
  fill(4, top - 3, 8, 3, C.white);
  fill(6, top - 4, 1, 2, C.whiteShade);
  fill(9, top - 4, 1, 2, C.whiteShade);
  fill(4, top - 1, 8, 1, C.whiteShade);
  if (facing === 'down') {
    fill(4, top + 6, 8, 3, C.white);
    fill(6, top + 7, 4, 1, C.red);
  } else if (facing === 'right') {
    fill(9, top + 6, 4, 3, C.white);
  }
};

const researcher: Dress = (at) => {
  const { fill, top, armY, facing } = at;
  coat(at);
  if (facing === 'up') return;
  // Glasses, and a magnifying glass in hand.
  if (facing === 'right') {
    fill(9, top + 2, 3, 1, C.dark);
    fill(9, top + 5, 3, 1, C.dark);
    fill(8, top + 3, 1, 2, C.dark);
    fill(12, top + 3, 1, 2, C.dark);
  } else {
    for (const x of [3, 10]) {
      fill(x, top + 3, 1, 2, C.glass);
      fill(x + 2, top + 3, 1, 2, C.glass);
      fill(x, top + 2, 3, 1, C.dark);
      fill(x, top + 5, 3, 1, C.dark);
      fill(x - 1, top + 3, 1, 2, C.dark);
      fill(x + 3, top + 3, 1, 2, C.dark);
    }
    fill(7, top + 3, 2, 1, C.dark);
  }
  fill(13, armY - 4, 3, 3, C.yellow);
  fill(14, armY - 3, 1, 1, C.glass);
  fill(14, armY - 1, 1, 2, C.wood);
};

const artist: Dress = ({ fill, top, armY, facing }) => {
  // A beret, paint on the body, and a brush in hand.
  fill(7, top - 4, 1, 1, C.redShade);
  fill(4, top - 3, 8, 1, C.red);
  fill(2, top - 2, 11, 1, C.red);
  fill(3, top - 1, 10, 1, C.redShade);
  if (facing === 'up') return;
  fill(5, top + 6, 2, 1, C.blue);
  fill(8, top + 7, 2, 1, C.yellow);
  fill(6, top + 8, 1, 1, C.green);
  fill(15, armY - 2, 1, 4, C.wood);
  fill(15, armY - 4, 1, 2, C.blue);
};

const security: Dress = ({ fill, top, facing }) => {
  // A dark hood, shades, and a shield on the chest.
  const side = facing === 'right';
  const [x, w] = side ? [3, 10] : [2, 12];
  fill(x + 2, top - 2, w - 4, 1, C.dark);
  fill(x + 1, top - 1, w - 2, 1, C.dark);
  fill(x, top, w, 2, C.dark);
  if (facing === 'up') {
    fill(x, top + 2, w, 5, C.dark);
    fill(x + 2, top + 1, 1, 5, C.darkLight);
    return;
  }
  fill(x, top + 2, side ? 4 : 1, 5, C.dark);
  if (!side) fill(13, top + 2, 1, 5, C.dark);
  if (side) {
    fill(8, top + 3, 5, 2, C.dark);
    fill(10, top + 3, 1, 1, C.glass);
    return;
  }
  fill(3, top + 3, 4, 2, C.dark);
  fill(9, top + 3, 4, 2, C.dark);
  fill(7, top + 3, 2, 1, C.dark);
  fill(4, top + 3, 1, 1, C.glass);
  fill(10, top + 3, 1, 1, C.glass);
  fill(6, top + 6, 4, 2, C.blue);
  fill(7, top + 8, 2, 1, C.blue);
  fill(7, top + 6, 2, 2, C.white);
};

const doctor: Dress = (at) => {
  const { fill, top, facing } = at;
  coat(at);
  fill(4, top - 3, 8, 3, C.white);
  fill(4, top - 1, 8, 1, C.whiteShade);
  if (facing === 'up') return;
  const x = facing === 'right' ? 9 : 7;
  fill(x, top - 4, 2, 4, C.red);
  fill(x - 1, top - 3, 4, 2, C.red);
};

const astronaut: Dress = ({ fill, top, facing }) => {
  // A helmet around the face, an antenna, and a chest panel.
  const side = facing === 'right';
  const [x, w] = side ? [3, 10] : [2, 12];
  fill(x + 2, top - 2, w - 4, 1, C.white);
  fill(x + 1, top - 1, w - 2, 1, C.white);
  fill(x, top, w, 1, C.white);
  fill(x, top + 6, w, 3, C.white);
  fill(x, top + 8, w, 1, C.whiteShade);
  fill(x + 2, top - 4, 1, 2, C.whiteShade);
  fill(x + 2, top - 5, 1, 1, C.red);
  if (facing === 'up') {
    fill(x, top + 1, w, 5, C.white);
    fill(x + 3, top + 3, w - 6, 5, C.whiteShade);
    return;
  }
  fill(x, top + 1, side ? 4 : 1, 5, C.white);
  if (side) return;
  fill(13, top + 1, 1, 5, C.white);
  fill(5, top + 7, 1, 1, C.red);
  fill(7, top + 7, 2, 1, C.blue);
  fill(10, top + 7, 1, 1, C.green);
};

const lead: Dress = ({ fill, top, facing }) => {
  // A gold crown, and a tie.
  fill(4, top - 2, 8, 2, C.yellow);
  for (const x of [4, 7, 11]) fill(x, top - 3, 1, 1, C.yellow);
  fill(8, top - 3, 1, 1, C.yellow);
  fill(4, top - 4, 1, 1, C.yellow);
  fill(11, top - 4, 1, 1, C.yellow);
  if (facing === 'up') return;
  fill(7, top - 2, 2, 1, C.red);
  if (facing === 'right') return;
  fill(6, top + 5, 4, 1, C.white);
  fill(7, top + 5, 2, 4, C.red);
};

/** What each member of the team wears, by palette (core/src/team.ts' order). */
export const DRESSES: readonly Dress[] = [
  lead,
  programmer,
  chef,
  researcher,
  artist,
  security,
  doctor,
  astronaut,
];

/** What the character of palette `palette` does. */
export const professionName = (palette: number): string => TEAM[palette % TEAM.length].name;
