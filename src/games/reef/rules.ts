/**
 * The Reef's tuning and the fiddly bits of its movement, kept pure so a test
 * can hold them: how each level plays, who is touching whom, and what a
 * turn-around does to someone halfway between two tiles.
 */

import { COLS, DEN_TILE, MAZES, TUNNEL_ROW } from "./maze.ts";
import { DIR_VECTORS, OPPOSITE, type Dir } from "./types.ts";

export const PLAYER_SPEED = 5.6; // tiles per second

/** Which of the reefs a level is played in. They come round again. */
export function mazeFor(level: number): number {
  return (Math.max(1, level) - 1) % MAZES.length;
}

/** What drifts through each level, and what it's worth. */
export const TREASURES = [
  { kind: "shell", points: 300 },
  { kind: "starfish", points: 500 },
  { kind: "key", points: 700 },
  { kind: "crown", points: 1000 },
] as const;

export type TreasureKind = (typeof TREASURES)[number]["kind"];

export function treasureFor(level: number): (typeof TREASURES)[number] {
  return TREASURES[Math.min(Math.max(1, level), TREASURES.length) - 1]!;
}

/** At most this many treasures a level, so waiting around for them doesn't pay. */
export const TREASURES_PER_LEVEL = 2;

/**
 * How a level plays. Everything levels off: the jellyfish used to gain speed
 * for ever, and from level 6 every one of them was faster than Riley, so no
 * amount of skill could shake one off. Now they never quite catch her up.
 */
export function difficulty(level: number) {
  const n = Math.max(1, level) - 1;
  return {
    jellySpeed: Math.min(PLAYER_SPEED - 0.15, 3.9 + n * 0.2),
    /** Seconds a pearl keeps them scared. */
    frightened: Math.max(3, 8.5 - n * 0.6),
    /** Multiplies how long each one waits before leaving the den. */
    denWait: Math.max(0.4, 2 - n * 0.25),
  };
}

export const START_LIVES = 3;
export const MAX_LIVES = 5;
/** Another life every this many points. */
export const EXTRA_LIFE_EVERY = 10_000;
/** For clearing a reef without being bumped once. */
export const PERFECT_SWIM_POINTS = 1000;

/** Someone on their way from one tile to the next. */
export interface Mover {
  col: number;
  row: number;
  /** 0..1 of the way to the next tile in `dir`. */
  offset: number;
  dir: Dir;
}

/** The side channels, where jellyfish slow down and Riley doesn't. */
export function inTunnel(m: { col: number; row: number }): boolean {
  return m.row === TUNNEL_ROW && Math.abs(m.col - DEN_TILE.col) > 5;
}

/**
 * How far apart two movers really are, in tiles, going by where they're drawn
 * and allowing for the tunnel joining the two edges.
 */
export function gap(a: Mover, b: Mover): number {
  const at = (m: Mover) => {
    const v = DIR_VECTORS[m.dir];
    return { x: m.col + v.dc * m.offset, y: m.row + v.dr * m.offset };
  };
  const p = at(a);
  const q = at(b);
  let dx = Math.abs(p.x - q.x) % COLS;
  if (dx > COLS / 2) dx = COLS - dx;
  return Math.hypot(dx, p.y - q.y);
}

/**
 * Close enough to bump. Collisions used to go by tile number, so a jellyfish
 * following her could bump Riley from most of a tile behind, and one meeting
 * her head-on could be drawn halfway through her first.
 */
export const TOUCH = 0.6;

/** Turn someone around on the spot, without moving where they're drawn. */
export function turnAround(m: Mover, wrapCol: (col: number) => number): void {
  if (m.offset > 0) {
    const v = DIR_VECTORS[m.dir];
    m.col = wrapCol(m.col + v.dc);
    m.row += v.dr;
    m.offset = 1 - m.offset;
  }
  m.dir = OPPOSITE[m.dir];
}
