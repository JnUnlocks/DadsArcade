/**
 * Word Rumble's rules: the cubes, a good shake, and every word in the tray.
 *
 * Words run through touching cubes, corners included, and never use a cube
 * twice. No DOM in here.
 */

import { Rng } from "../../core/rng.ts";
import { DENIED } from "./denied.ts";

export type Size = 4 | 5;
export const MIN_LETTERS = 3;

/** This arcade's own cubes. The first 16 fill the small tray; all 25 the big one. */
const CUBES = [
  "aeiotr", "eeansl", "aaoinc", "eiourd", "eatshm", "oeluwy", "iaedgt", "rstlnd",
  "tsrnch", "lnrsbg", "tdmpkr", "sthwfl", "bcdpmv", "eansrt", "iolrfy", "qzxjkn",
  "aeious", "eatrsn", "oilndc", "rhtmpe", "gluyab", "stnrwe", "ieafkv", "dlcops", "eiarth",
] as const;

/** One string per cube, row by row. Q always comes with its U. */
export type Board = readonly string[];

export function shake(rng: Rng, size: Size): string[] {
  const faces: string[] = CUBES.slice(0, size * size).map((cube) => cube[rng.int(0, 5)]!);
  for (let i = faces.length - 1; i > 0; i -= 1) {
    const j = rng.int(0, i);
    [faces[i], faces[j]] = [faces[j]!, faces[i]!];
  }
  return faces.map((face) => (face === "q" ? "qu" : face));
}

export function sizeOf(board: Board): Size {
  return board.length === 25 ? 5 : 4;
}

export function touching(a: number, b: number, size: number): boolean {
  if (a === b) return false;
  return Math.abs((a % size) - (b % size)) <= 1 && Math.abs(Math.floor(a / size) - Math.floor(b / size)) <= 1;
}

/** 32-bit FNV-1a: how denied.ts names words without spelling them. */
export function hash(word: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < word.length; i += 1) value = Math.imul(value ^ word.charCodeAt(i), 0x01000193);
  return value >>> 0;
}
const denied: ReadonlySet<number> = new Set(DENIED);

/**
 * Every word on the board, with the cubes that spell it. `words` has to be in
 * alphabetical order: each step narrows the slice of it that starts with the
 * letters so far, so nothing is built first and a phone does it in a blink.
 */
export function solve(board: Board, words: readonly string[]): Map<string, number[]> {
  const size = sizeOf(board);
  const found = new Map<string, number[]>();
  const near = board.map((_, i) => board.flatMap((_, j) => (touching(i, j, size) ? [j] : [])));
  const path: number[] = [];
  const used = new Set<number>();

  /** First index in [lo, hi) whose letter at `at` is `code` or later. A word that has run out sorts first. */
  const seek = (lo: number, hi: number, at: number, code: number): number => {
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((words[mid]!.charCodeAt(at) || 0) < code) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  const visit = (cube: number, lo: number, hi: number, length: number): void => {
    for (const letter of board[cube]!) {
      const code = letter.charCodeAt(0);
      lo = seek(lo, hi, length, code);
      hi = seek(lo, hi, length, code + 1);
      length += 1;
      if (lo >= hi) return;
    }
    path.push(cube);
    used.add(cube);
    const word = words[lo]!;
    if (length >= MIN_LETTERS && word.length === length && !found.has(word) && !denied.has(hash(word))) {
      found.set(word, [...path]);
    }
    for (const next of near[cube]!) if (!used.has(next)) visit(next, lo, hi, length);
    used.delete(cube);
    path.pop();
  };
  for (let cube = 0; cube < board.length; cube += 1) visit(cube, 0, words.length, 0);
  return found;
}

/** The points people have always played by. */
export function points(word: string): number {
  const n = word.length;
  return n < MIN_LETTERS ? 0 : n <= 4 ? 1 : n === 5 ? 2 : n === 6 ? 3 : n === 7 ? 5 : 11;
}
export const total = (words: Iterable<string>): number => [...words].reduce((sum, word) => sum + points(word), 0);

export interface Tray {
  board: string[];
  answers: Map<string, number[]>;
}

/** Shakes until the tray is worth playing: plenty of words, and a long one to hunt for. */
export function goodShake(seed: number, size: Size, words: readonly string[]): Tray {
  const rng = new Rng(seed);
  const enough = size === 4 ? 90 : 160;
  let best: Tray | null = null;
  for (let go = 0; go < 40; go += 1) {
    const board = shake(rng, size);
    const answers = solve(board, words);
    if (answers.size >= enough && [...answers.keys()].some((word) => word.length >= 7)) return { board, answers };
    if (!best || answers.size > best.answers.size) best = { board, answers };
  }
  return best!;
}

/** Everyone's tray for a day. Spread out, so one day's isn't a near copy of the next. */
export const seedForDay = (day: number): number => (Math.imul(day ^ 0x5bd1e995, 0x9e3779b1) ^ 0x57524d42) >>> 0;
