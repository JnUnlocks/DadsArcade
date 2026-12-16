/**
 * Beat Bolt's scoring, with no screen and no clock of its own.
 *
 * Every call takes a time in chart milliseconds -- the song's clock, already
 * corrected for latency -- so the same rules run in the game and in the
 * tests, and a skipped frame can't change a grade: a note is judged by when
 * the tap happened, never by when a frame got round to it.
 *
 * The contract:
 *   - A tap takes the nearest unjudged head in its lane inside the outer
 *     window, the earlier on a tie. It never reaches further for a later note.
 *   - Windows are inclusive: |offset| <= 55 Perfect, 105 Good, 150 Close
 *     (Easy: 80 / 140 / 190). Points 1000 / 700 / 350, Miss 0.
 *   - Close keeps the combo. A Miss or an empty tap breaks it.
 *   - An empty tap costs 100 points off the final total, and never takes a
 *     note.
 *   - A hold is graded by its head and scores once, at its tail. Letting go
 *     more than 100 ms early makes it a single Miss. Still held at the tail,
 *     it completes by itself.
 *   - Score = round(1,000,000 x max(0, points - 100 x empty taps) / (1000 x heads)).
 */

import type { ChartNote, Difficulty } from "./chart.ts";

export type Grade = "perfect" | "good" | "close" | "miss";

export interface Windows {
  perfect: number;
  good: number;
  close: number;
}

export const WINDOWS: Readonly<Record<Difficulty, Windows>> = {
  easy: { perfect: 80, good: 140, close: 190 },
  normal: { perfect: 55, good: 105, close: 150 },
  expert: { perfect: 55, good: 105, close: 150 },
};

export const POINTS: Readonly<Record<Grade, number>> = { perfect: 1000, good: 700, close: 350, miss: 0 };
export const EMPTY_TAP_COST = 100;
/** How early a hold may be let go and still count. */
export const RELEASE_GRACE_MS = 100;
export const MAX_SCORE = 1_000_000;

const PENDING = 0;
const HOLDING = 1;
const DONE = 2;

interface NoteState {
  readonly ms: number;
  readonly lane: number;
  readonly tail: number;
  readonly isHold: boolean;
  state: number;
  grade: Grade | null;
  /** Tap time minus note time, for a head that was hit. */
  offset: number | null;
}

export type JudgeEvent =
  | { kind: "hit"; note: number; lane: number; grade: Grade; offset: number }
  | { kind: "holdStart"; note: number; lane: number; grade: Grade; offset: number }
  | { kind: "holdDone"; note: number; lane: number; grade: Grade }
  | { kind: "miss"; note: number; lane: number; dropped: boolean }
  | { kind: "empty"; lane: number };

export interface Counts {
  perfect: number;
  good: number;
  close: number;
  miss: number;
}

export interface RunResult {
  score: number;
  /** Percent, two decimals: score / 10,000. */
  accuracy: number;
  stars: number;
  fullCombo: boolean;
  bestCombo: number;
  counts: Counts;
  emptyTaps: number;
  heads: number;
  /** Mean offset of the heads that were hit, in ms; negative is early. Null with none. */
  meanOffset: number | null;
}

export function gradeFor(offset: number, w: Windows): Grade | null {
  const a = Math.abs(offset);
  if (a <= w.perfect) return "perfect";
  if (a <= w.good) return "good";
  if (a <= w.close) return "close";
  return null;
}

export function scoreFrom(points: number, emptyTaps: number, heads: number): number {
  if (heads <= 0) return 0;
  return Math.round((MAX_SCORE * Math.max(0, points - EMPTY_TAP_COST * emptyTaps)) / (1000 * heads));
}

export function starsFor(accuracy: number): number {
  if (accuracy >= 95) return 3;
  if (accuracy >= 80) return 2;
  if (accuracy >= 60) return 1;
  return 0;
}

export class Judge {
  readonly windows: Windows;
  private readonly notes: NoteState[];
  /** Note indices per lane, in time order. */
  private readonly lanes: number[][];
  /** First index in each lane's list that may still be pending. */
  private readonly cursor: number[];
  private readonly holding = new Set<number>();
  private readonly firstMs: number;
  private readonly lastMs: number;

  combo = 0;
  bestCombo = 0;
  points = 0;
  emptyTaps = 0;
  readonly counts: Counts = { perfect: 0, good: 0, close: 0, miss: 0 };
  private offsetSum = 0;
  private offsetCount = 0;
  private events: JudgeEvent[] = [];

  constructor(chart: readonly ChartNote[], windows: Windows) {
    this.windows = windows;
    this.notes = chart.map(([ms, lane, hold]) => ({
      ms,
      lane,
      tail: ms + hold,
      isHold: hold > 0,
      state: PENDING,
      grade: null,
      offset: null,
    }));
    this.lanes = [[], [], [], []];
    this.notes.forEach((n, i) => this.lanes[n.lane]?.push(i));
    for (const list of this.lanes) list.sort((a, b) => this.notes[a]!.ms - this.notes[b]!.ms || a - b);
    this.cursor = this.lanes.map(() => 0);
    this.firstMs = this.notes.length ? Math.min(...this.notes.map((n) => n.ms)) : 0;
    this.lastMs = this.notes.length ? Math.max(...this.notes.map((n) => n.ms)) : 0;
  }

  get heads(): number {
    return this.notes.length;
  }

  /** Points as a score so far, against every head in the chart. */
  get score(): number {
    return scoreFrom(this.points, this.emptyTaps, this.notes.length);
  }

  /** True once every note has its final grade. */
  get finished(): boolean {
    return this.notes.every((n) => n.state === DONE);
  }

  note(i: number): { ms: number; lane: number; tail: number; state: "pending" | "holding" | "done"; grade: Grade | null } {
    const n = this.notes[i]!;
    return {
      ms: n.ms,
      lane: n.lane,
      tail: n.tail,
      state: n.state === PENDING ? "pending" : n.state === HOLDING ? "holding" : "done",
      grade: n.grade,
    };
  }

  /** Hand over what has happened since the last call. */
  drain(): JudgeEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  /**
   * True when a tap at this time would be judged at all: not in the count-in
   * before the first note's window, and not after the chart is over.
   */
  accepts(t: number): boolean {
    if (this.notes.length === 0) return false;
    if (t < this.firstMs - this.windows.close) return false;
    if (t > this.lastMs + this.windows.close) return false;
    return true;
  }

  /**
   * A finger or key went down in a lane. Returns the note index when it
   * started a hold (the caller ties it to that finger), otherwise null.
   */
  press(lane: number, t: number): number | null {
    if (lane < 0 || lane >= this.lanes.length) return null;
    if (!this.accepts(t)) return null;
    this.advance(t);

    const list = this.lanes[lane]!;
    let best = -1;
    let bestGap = Infinity;
    for (let k = this.cursor[lane]!; k < list.length; k++) {
      const i = list[k]!;
      const n = this.notes[i]!;
      if (n.ms > t + this.windows.close) break;
      if (n.state !== PENDING) continue;
      const gap = Math.abs(n.ms - t);
      if (gap > this.windows.close) continue;
      // Strictly nearer only: on a tie the earlier note, already held, wins.
      if (gap < bestGap) {
        best = i;
        bestGap = gap;
      }
    }

    if (best < 0) {
      this.emptyTaps += 1;
      this.combo = 0;
      this.events.push({ kind: "empty", lane });
      return null;
    }

    const n = this.notes[best]!;
    const offset = t - n.ms;
    const grade = gradeFor(offset, this.windows)!;
    n.grade = grade;
    n.offset = offset;
    this.offsetSum += offset;
    this.offsetCount += 1;
    if (n.isHold) {
      n.state = HOLDING;
      this.holding.add(best);
      this.events.push({ kind: "holdStart", note: best, lane, grade, offset });
      return best;
    }
    this.complete(best);
    this.events.push({ kind: "hit", note: best, lane, grade, offset });
    return null;
  }

  /** The finger on a hold came up. Unknown or finished notes are ignored. */
  release(note: number, t: number): void {
    const n = this.notes[note];
    if (!n || n.state !== HOLDING) return;
    if (t < n.tail - RELEASE_GRACE_MS) {
      this.holding.delete(note);
      this.miss(note, true);
      return;
    }
    this.holding.delete(note);
    this.complete(note);
    this.events.push({ kind: "holdDone", note, lane: n.lane, grade: n.grade! });
  }

  /** Bring the chart up to time t: miss what has gone by, finish held tails. */
  advance(t: number): void {
    for (const i of [...this.holding]) {
      const n = this.notes[i]!;
      if (t >= n.tail) {
        this.holding.delete(i);
        this.complete(i);
        this.events.push({ kind: "holdDone", note: i, lane: n.lane, grade: n.grade! });
      }
    }
    for (let lane = 0; lane < this.lanes.length; lane++) {
      const list = this.lanes[lane]!;
      let k = this.cursor[lane]!;
      while (k < list.length) {
        const i = list[k]!;
        const n = this.notes[i]!;
        if (n.state === PENDING) {
          if (t > n.ms + this.windows.close) this.miss(i, false);
          else break;
        }
        k += 1;
      }
      // Only step past notes that are finished, so a hold still down stays reachable.
      let c = this.cursor[lane]!;
      while (c < list.length && this.notes[list[c]!]!.state === DONE) c += 1;
      this.cursor[lane] = c;
    }
  }

  /** Every note still held, by index. */
  held(): number[] {
    return [...this.holding];
  }

  result(): RunResult {
    const score = this.score;
    const accuracy = score / 10_000;
    return {
      score,
      accuracy,
      stars: starsFor(accuracy),
      fullCombo: this.counts.miss === 0 && this.emptyTaps === 0 && this.finished,
      bestCombo: this.bestCombo,
      counts: { ...this.counts },
      emptyTaps: this.emptyTaps,
      heads: this.notes.length,
      meanOffset: this.offsetCount ? this.offsetSum / this.offsetCount : null,
    };
  }

  private complete(i: number): void {
    const n = this.notes[i]!;
    n.state = DONE;
    const grade = n.grade!;
    this.points += POINTS[grade];
    this.counts[grade] += 1;
    this.combo += 1;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;
  }

  private miss(i: number, dropped: boolean): void {
    const n = this.notes[i]!;
    n.state = DONE;
    n.grade = "miss";
    this.counts.miss += 1;
    this.combo = 0;
    this.events.push({ kind: "miss", note: i, lane: n.lane, dropped });
  }
}

/**
 * Crowd Echo: the answer bar counts when at least three in four of its notes
 * were Good or better. Notes still held count by their head.
 */
export function echoPassed(judge: Judge, notes: readonly number[]): boolean {
  if (notes.length === 0) return false;
  let good = 0;
  for (const i of notes) {
    const g = judge.note(i).grade;
    if (g === "perfect" || g === "good") good += 1;
  }
  return good >= 0.75 * notes.length;
}
