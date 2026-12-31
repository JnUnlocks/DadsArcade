/**
 * BRICK BLAST's memory: the game in progress, and how many worlds have been
 * seen.
 *
 * Runs of this game go on for a long time -- the best on the scoreboard took
 * two hours -- and until v0.74.0 a phone call that closed the app threw the
 * whole thing away. The run is written down after every piece, never before,
 * so there is no going back to undo a bad one.
 *
 * What comes out of storage is checked square by square. A half-written or
 * hand-edited save is dropped rather than half-believed: a board that lies
 * about what is on it is worse than starting again.
 */

import { PIECE_KINDS, type PieceKind } from "./pieces.ts";
import {
  anyMoves,
  emptyPowers,
  fullLines,
  levelForLines,
  rotate,
  SHAPES,
  SIZE,
  type Board,
  type Power,
  type Powers,
  type Shape,
} from "./puzzle.ts";

const RUN_KEY = "hyperdrive.brickblast.run";
const WORLDS_KEY = "hyperdrive.brickblast.worlds";
const VERSION = 1;

export interface SavedRun {
  board: Board;
  powers: Powers;
  tray: Array<Shape | null>;
  lines: number;
  combo: number;
  sinceClear: number;
  giftNext: boolean;
  score: number;
  /** Time played so far, in milliseconds. */
  ms: number;
  bestCombo: number;
  bestLines: number;
}

const POWER_KINDS: readonly Power[] = ["bomb", "bolt", "star"];
const POWER_MARK: Readonly<Record<Power, string>> = { bomb: "b", bolt: "z", star: "s" };

/** A piece as its id, how many quarter turns it has had, and its power brick. */
type PackedPiece = [id: string, turns: number, at?: number, kind?: Power] | null;

function packPiece(shape: Shape | null): PackedPiece {
  if (!shape) return null;
  let base = SHAPES.find((s) => s.id === shape.id);
  if (!base) return null;
  let turns = 0;
  // Matched square for square and in order, not by outline: a shape that looks
  // the same two ways up still has its power brick at one end.
  const matches = (other: Shape) =>
    other.cells.every(([c, r], i) => c === shape.cells[i]![0] && r === shape.cells[i]![1]);
  while (turns < 4 && !matches(base)) {
    base = rotate(base);
    turns += 1;
  }
  return shape.power ? [shape.id, turns % 4, shape.power.at, shape.power.kind] : [shape.id, turns % 4];
}

function unpackPiece(packed: unknown): Shape | null | undefined {
  if (packed === null) return null;
  if (!Array.isArray(packed)) return undefined;
  const [id, turns, at, kind] = packed as unknown[];
  let shape = SHAPES.find((s) => s.id === id);
  if (!shape || !whole(turns, 3)) return undefined;
  for (let i = 0; i < turns; i += 1) shape = rotate(shape);
  if (kind === undefined) return shape;
  if (!whole(at, shape.cells.length - 1) || !POWER_KINDS.includes(kind as Power)) return undefined;
  return { ...shape, power: { at, kind: kind as Power } };
}

function whole(value: unknown, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}

export function packRun(run: SavedRun): string {
  return JSON.stringify({
    v: VERSION,
    board: run.board.map((line) => line.map((tile) => tile ?? ".").join("")).join("/"),
    powers: run.powers.map((line) => line.map((p) => (p ? POWER_MARK[p] : ".")).join("")).join("/"),
    tray: run.tray.map(packPiece),
    lines: run.lines,
    combo: run.combo,
    since: run.sinceClear,
    gift: run.giftNext,
    score: run.score,
    ms: Math.round(run.ms),
    bestCombo: run.bestCombo,
    bestLines: run.bestLines,
  });
}

/** The run in `text`, or null if any part of it doesn't add up. */
export function unpackRun(text: string | null): SavedRun | null {
  if (!text) return null;
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!raw || raw.v !== VERSION || typeof raw.board !== "string" || typeof raw.powers !== "string") return null;

  const rows = raw.board.split("/");
  const marks = raw.powers.split("/");
  if (rows.length !== SIZE || marks.length !== SIZE) return null;
  const board: Board = [];
  const powers = emptyPowers();
  for (let row = 0; row < SIZE; row += 1) {
    const line = [...rows[row]!];
    const mark = [...marks[row]!];
    if (line.length !== SIZE || mark.length !== SIZE) return null;
    board.push(
      line.map((c) => (c === "." ? null : (c as PieceKind))),
    );
    if (line.some((c) => c !== "." && !PIECE_KINDS.includes(c as PieceKind))) return null;
    for (let col = 0; col < SIZE; col += 1) {
      if (mark[col] === ".") continue;
      const kind = POWER_KINDS.find((k) => POWER_MARK[k] === mark[col]);
      // A power brick is part of a brick; one floating on nothing is damage.
      if (!kind || line[col] === ".") return null;
      powers[row]![col] = kind;
    }
  }

  if (!Array.isArray(raw.tray) || raw.tray.length !== 3) return null;
  const tray = raw.tray.map(unpackPiece);
  if (tray.some((piece) => piece === undefined)) return null;

  const { lines, combo, since, score, ms, bestCombo, bestLines } = raw;
  if (!whole(lines) || !whole(combo) || !whole(since) || !whole(score) || !whole(ms)) return null;
  if (!whole(bestCombo) || !whole(bestLines)) return null;

  const full = fullLines(board);
  if (full.rows.length + full.cols.length > 0) return null;
  if (!anyMoves(board, tray as Array<Shape | null>)) return null;
  return {
    board,
    powers,
    tray: tray as Array<Shape | null>,
    lines,
    combo,
    sinceClear: since,
    giftNext: raw.gift === true,
    score,
    ms,
    bestCombo,
    bestLines,
  };
}

export function loadRun(): SavedRun | null {
  try {
    return unpackRun(localStorage.getItem(RUN_KEY));
  } catch {
    return null;
  }
}

export function saveRun(run: SavedRun): void {
  try {
    localStorage.setItem(RUN_KEY, packRun(run));
  } catch {
    // Storage full or switched off: the game plays on, it just can't be kept.
  }
}

export function clearRun(): void {
  try {
    localStorage.removeItem(RUN_KEY);
  } catch {
    // Nothing was kept, so there is nothing to clear.
  }
}

/** "LEVEL 7 · 12,340", for the button that carries on with it. */
export function runLabel(run: SavedRun): string {
  return `LEVEL ${levelForLines(run.lines)} · ${run.score.toLocaleString("en-US")}`;
}

/** How many of the worlds this device has reached. The first is free. */
export function loadWorldsSeen(max: number): number {
  try {
    const seen = Number(localStorage.getItem(WORLDS_KEY));
    return Number.isInteger(seen) ? Math.max(1, Math.min(max, seen)) : 1;
  } catch {
    return 1;
  }
}

/** Record reaching world number `count` (1-based). True if it's a first. */
export function reachWorld(count: number, max: number): boolean {
  if (count <= loadWorldsSeen(max)) return false;
  try {
    localStorage.setItem(WORLDS_KEY, String(count));
  } catch {
    return false;
  }
  return true;
}
