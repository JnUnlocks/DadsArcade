/**
 * Plasma Sort's two longer games: the LEVELS ladder and the WEEKLY TRIPLE.
 *
 * Both are dealt from fixed seeds, so level 37 and this week's middle rack are
 * the same puzzle on every phone. Pure, like puzzle.ts, and tested beside it.
 */

import { dailyKey } from "../../core/rng.ts";
import { generatePuzzle, topRun, type Board, type Puzzle } from "./puzzle.ts";

// ----- Levels -----

export const LEVEL_COUNT = 100;

const LEVEL_SALT = 0x1e7e1;

/** Colors on each stretch of the ladder, by the last level it covers. */
const LADDER: ReadonlyArray<{ upTo: number; colours: number }> = [
  { upTo: 3, colours: 3 },
  { upTo: 12, colours: 4 },
  { upTo: 28, colours: 5 },
  { upTo: 50, colours: 6 },
  { upTo: 75, colours: 7 },
  { upTo: LEVEL_COUNT, colours: 8 },
];

export function levelColours(level: number): number {
  return LADDER.find((step) => level <= step.upTo)?.colours ?? 8;
}

/** Every fifth level from the tenth hides the colors under the top one. */
export function isMystery(level: number): boolean {
  return level >= 10 && level % 5 === 0;
}

export function levelPuzzle(level: number): Puzzle {
  return generatePuzzle((LEVEL_SALT + level * 7919) >>> 0, levelColours(level));
}

/** How far past the solved ones a player may go, so one hard level can't end the game. */
export const LEVELS_AHEAD = 3;

export function isUnlocked(level: number, solved: number): boolean {
  return level <= solved + LEVELS_AHEAD;
}

/** How many cells at the bottom of each tube a mystery level starts with covered. */
export function coverBoard(board: Board): number[] {
  return board.map((tube) => tube.length - topRun(tube));
}

/**
 * Cells still covered after a change. A cover only ever comes off: a color
 * that has been seen stays seen, whatever is undone or reset afterwards.
 */
export function uncover(board: Board, covered: readonly number[]): number[] {
  return board.map((tube, i) => Math.min(covered[i] ?? 0, Math.max(0, tube.length - topRun(tube))));
}

// ----- The weekly triple -----

/** Three racks, each a color bigger than the one before. */
export const WEEKLY_COLOURS: readonly number[] = [6, 7, 8];

const WEEKLY_SALT = 0x3c0de5;

/** The Monday a date's week began, YYYY-MM-DD, by the player's own calendar. */
export function mondayKey(date = new Date()): string {
  const back = (date.getDay() + 6) % 7; // Sunday is 6 days after its Monday
  return dailyKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - back, 12));
}

/** Where a week's scores are filed. */
export function weeklyBoardId(week: string): string {
  return `weekly-${week}`;
}

export function weeklyPuzzle(week: string, rack: number): Puzzle {
  const days = Math.round(Date.parse(`${week}T00:00:00Z`) / 86_400_000);
  return generatePuzzle((days * 31 + rack * 1_000_003) ^ WEEKLY_SALT, WEEKLY_COLOURS[rack] ?? 8);
}
