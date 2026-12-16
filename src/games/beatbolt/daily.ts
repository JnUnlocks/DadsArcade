/**
 * The Daily Challenge: one song, on Normal, with one twist, the same for
 * everyone today, filed on today's own board.
 *
 * Every song comes round once every few days -- the order is shuffled block
 * by block, and a block never starts with the song the last one ended on --
 * and the twist changes every day, so no two days in a row play alike.
 *
 * The twists move lanes or speed only. The notes, their times and their
 * holds are the song's Normal chart exactly, so a twist changes how a day
 * feels without making one day's score unfair against another's.
 */

import { dailyKey, dailySeed, Rng } from "../../core/rng.ts";
import type { ChartNote, Difficulty } from "./chart.ts";

export type Twist = "mirror" | "turbo" | "swap";

export const TWISTS: Readonly<Record<Twist, { label: string; what: string }>> = {
  mirror: { label: "MIRROR", what: "Every lane flipped left to right." },
  turbo: { label: "TURBO", what: "The notes fall faster." },
  swap: { label: "LANE SWAP", what: "Today's lanes are mixed up." },
};

const TWIST_ORDER: readonly Twist[] = ["mirror", "turbo", "swap"];

/** How much faster TURBO's notes fall: travel time is multiplied by this. */
export const TURBO_TRAVEL = 0.7;

export interface DailyChallenge {
  /** Local YYYY-MM-DD. */
  key: string;
  /** The day's own scoreboard. */
  boardId: string;
  songId: string;
  difficulty: Difficulty;
  twist: Twist;
  /** Where each lane's notes go today: lanes[from] = to. */
  lanes: readonly number[];
}

/** The song order for a block of days: a shuffle, seeded by the block. */
function blockOrder(block: number, songIds: readonly string[]): string[] {
  const rng = new Rng(block * 2654435761 + 97);
  const order = [...songIds];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}

/** Day number `day`'s song: shuffled in blocks, never the same two days running. */
export function songForDay(day: number, songIds: readonly string[]): string {
  const n = songIds.length;
  if (n === 1) return songIds[0]!;
  const block = Math.floor(day / n);
  const order = blockOrder(block, songIds);
  const prevLast = blockOrder(block - 1, songIds)[n - 1];
  // A block may not open on the song the block before ended with.
  if (order[0] === prevLast) [order[0], order[1]] = [order[1]!, order[0]!];
  return order[((day % n) + n) % n]!;
}

/** LANE SWAP's lanes for a day: mixed up, never as they were, never just mirrored. */
function swapFor(day: number): number[] {
  const rng = new Rng(day * 40503 + 11);
  for (;;) {
    const lanes = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j]!, lanes[i]!];
    }
    const same = lanes.every((l, i) => l === i);
    const mirrored = lanes.every((l, i) => l === 3 - i);
    if (!same && !mirrored) return lanes;
  }
}

export function dailyFor(date: Date, songIds: readonly string[]): DailyChallenge {
  const day = dailySeed(date);
  const key = dailyKey(date);
  const twist = TWIST_ORDER[day % TWIST_ORDER.length]!;
  return {
    key,
    boardId: `daily-${key}`,
    songId: songForDay(day, songIds),
    difficulty: "normal",
    twist,
    lanes: twist === "mirror" ? [3, 2, 1, 0] : twist === "swap" ? swapFor(day) : [0, 1, 2, 3],
  };
}

/** A chart with its lanes moved, still in the order the judge and validator expect. */
export function moveLanes(chart: readonly ChartNote[], lanes: readonly number[]): ChartNote[] {
  return chart
    .map(([ms, lane, hold]) => [ms, lanes[lane] ?? lane, hold] as const)
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
