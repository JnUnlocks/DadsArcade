/**
 * Note charts, cut from the song's own score.
 *
 * A chart is a list of [ms from the start of the song, lane 0-3, hold ms],
 * the shape the kit's JSON charts use, so a chart from a file and one built
 * here are the same thing. Equal times are a chord: each lane is judged on
 * its own.
 *
 * Every note comes from something you can hear -- a melody note, or a drum
 * hit where Expert wants more -- and its lane follows the tune: higher notes
 * sit further right within the bar. Each difficulty ranks the candidates and
 * keeps the most musical ones that fit its rules, to an exact count.
 */

import { barStart, melodyOf, timing, type EchoWindow, type SongScore } from "./score.ts";
import { ROOFTOP_RUSH } from "./song.ts";

export type Difficulty = "easy" | "normal" | "expert";
export const DIFFICULTIES: readonly Difficulty[] = ["easy", "normal", "expert"];

/** [ms from the start of the audio, lane 0-3, hold length in ms (0 for a tap)]. */
export type ChartNote = readonly [number, number, number];

/** How many note heads ROOFTOP RUSH's charts have. A pair is two heads. Every song sets its own. */
export const HEAD_COUNTS: Readonly<Record<Difficulty, number>> = ROOFTOP_RUSH.heads;

/** How long a note takes to fall from the top of the stage to the line. */
export const TRAVEL_MS: Readonly<Record<Difficulty, number>> = { easy: 1800, normal: 1450, expert: 1150 };

export const LANES = 4;
export const MAX_FINGERS = 2;

interface Rules {
  holds: boolean;
  /** Shortest melody note (in eighths) that becomes a hold. */
  holdFrom: number;
  /** Fingers down at once: Easy keeps to one thumb. */
  fingers: number;
  pairs: boolean;
  /** Nearest two different times may be, across all lanes. */
  minGap: number;
  /** Clear space needed after a note (or its tail) before the next in its lane. */
  laneGap: number;
}

const RULES: Readonly<Record<Difficulty, Rules>> = {
  easy: { holds: true, holdFrom: 4, fingers: 1, pairs: false, minGap: 500, laneGap: 250 },
  normal: { holds: true, holdFrom: 3, fingers: 2, pairs: false, minGap: 250, laneGap: 250 },
  expert: { holds: true, holdFrom: 3, fingers: 2, pairs: true, minGap: 250, laneGap: 125 },
};

interface Candidate {
  ms: number;
  lane: number;
  hold: number;
  prio: number;
  /** A deterministic shuffle among equals, so picks spread over the song. */
  spread: number;
  /** In a Crowd Echo bar, where every beat of the phrase is wanted. */
  echo?: boolean;
}

/** The melody's lane in its bar: higher pitches further right. */
function laneInBar(score: SongScore, bar: number, midi: number): number {
  const notes = bar >= score.bars || bar < 0 ? [] : score.melody(bar);
  const pitches = [...new Set(notes.map((n) => n[1]))].sort((a, b) => a - b);
  const i = pitches.indexOf(midi);
  const n = pitches.length;
  if (i < 0 || n === 0) return 1;
  if (n >= LANES) return Math.min(LANES - 1, Math.floor((i * LANES) / n));
  // Fewer pitches than lanes: keep them side by side in pitch order, and
  // slide the group along from bar to bar so every lane gets its turn.
  const start = [1, 0, 2, 1, 0, 2][bar % 6]! % (LANES - n + 1);
  return start + i;
}

function basePriority(eighth: number): number {
  if (eighth === 0) return 10;
  if (eighth === 4) return 8;
  if (eighth % 2 === 0) return 6;
  return 3;
}

function candidates(score: SongScore, difficulty: Difficulty): Candidate[] {
  const rules = RULES[difficulty];
  const { eighthMs, finalChordMs } = timing(score);
  const out: Candidate[] = [];
  const melodyAt = new Set<number>();

  for (const note of melodyOf(score)) {
    melodyAt.add(note.ms);
    const isFinal = note.ms === finalChordMs;
    if (difficulty === "easy" && note.eighth % 2 === 1) continue;
    const lane = isFinal ? (difficulty === "expert" ? 0 : 1) : laneInBar(score, note.bar, note.midi);
    const section = isFinal ? "chorus" : score.section(note.bar);
    let prio = isFinal ? 100 : basePriority(note.eighth);
    if (section === "call" || section === "response") prio += 5;
    if (section === "chorus") prio += 1;
    const long = note.lenMs >= rules.holdFrom * eighthMs;
    const hold = rules.holds && long ? (isFinal ? 1500 : note.lenMs - eighthMs) : 0;
    // Long notes are the fun part: rank them up so they make the cut.
    if (hold > 0 && !isFinal) prio += 2;
    const spread = (note.bar * 37 + note.eighth * 11) % 17;
    const echo = section === "call" || section === "response";
    out.push({ ms: note.ms, lane, hold, prio, spread, echo });

    // Expert's chords: a second note on the strong beats of the big sections,
    // opposite the melody's lane.
    if (rules.pairs && (isFinal || ((section === "chorus" || section === "build") && note.eighth % 4 === 0))) {
      out.push({
        ms: note.ms,
        lane: isFinal ? 3 : (lane + 2) % LANES,
        hold: isFinal ? 1500 : 0,
        prio: isFinal ? 99 : 4,
        spread,
      });
    }
  }

  // HOLD & TAP: through the breakdown, one thumb holds the chord underneath
  // for most of the bar while the other plays the tune on the other side.
  if (rules.fingers >= 2) {
    for (let bar = 0; bar < score.bars; bar++) {
      if (score.section(bar) !== "breakdown") continue;
      const lanesAt4 = (b: number) =>
        b < 0 ? [] : score.melody(b).filter(([e]) => e === 4).map(([, midi]) => laneInBar(score, b, midi));
      // Clear of this bar's tune, and of the last bar's, which may still be ringing.
      const busy = new Set([...lanesAt4(bar), ...lanesAt4(bar - 1)]);
      const lane = [3, 0, 2, 1].find((l) => !busy.has(l)) ?? 3;
      out.push({
        ms: barStart(score, bar),
        lane,
        hold: 6 * eighthMs,
        prio: 13,
        spread: bar % 17,
      });
    }
  }

  // Expert also plays the kick where the tune rests.
  if (difficulty === "expert") {
    for (let bar = 0; bar < score.bars; bar++) {
      for (const eighth of score.drums(bar).kick) {
        const ms = barStart(score, bar) + eighth * eighthMs;
        if (melodyAt.has(ms)) continue;
        out.push({ ms, lane: bar % 2 === 0 ? 0 : 3, hold: 0, prio: 2, spread: (bar * 13 + eighth) % 17 });
      }
    }
  }
  return out;
}

/**
 * True when `c` can join the chart without breaking a rule. `beatMs` is the
 * song's beat: an echo's four notes are a beat apart, and on a quick song
 * that's closer than Easy's usual spacing, so inside an echo the spacing
 * gives way to the beat -- the phrase is four lights, and all four play.
 */
function fits(chosen: readonly Candidate[], c: Candidate, rules: Rules, beatMs: number): boolean {
  for (const o of chosen) {
    const dt = Math.abs(o.ms - c.ms);
    if (dt === 0 && (o.lane === c.lane || !rules.pairs)) return false;
    const minGap = c.echo || o.echo ? Math.min(rules.minGap, beatMs) : rules.minGap;
    if (dt !== 0 && dt < minGap) return false;
    if (o.lane === c.lane) {
      const clear = o.ms < c.ms ? c.ms > o.ms + o.hold + rules.laneGap : o.ms > c.ms + c.hold + rules.laneGap;
      if (!clear) return false;
    }
  }
  const all = [...chosen, c];
  const lo = c.ms;
  const hi = c.ms + c.hold;
  const times = new Set<number>([c.ms]);
  for (const o of all) if (o.ms >= lo && o.ms <= hi) times.add(o.ms);
  // A hold that starts later could cover c's head too: check from c's side.
  for (const o of chosen) if (o.hold > 0 && o.ms < lo && o.ms + o.hold >= lo) times.add(lo);
  for (const t of times) if (fingersAt(all, t) > rules.fingers) return false;
  return true;
}

/** Fingers needed at time t: heads landing then, plus holds already down. */
function fingersAt(notes: readonly { ms: number; hold: number }[], t: number): number {
  let n = 0;
  for (const o of notes) {
    if (o.ms === t) n += 1;
    else if (o.hold > 0 && o.ms < t && t <= o.ms + o.hold) n += 1;
  }
  return n;
}

/** As many notes as the rules allow, up to `target`, most musical first. */
function build(score: SongScore, difficulty: Difficulty, target: number): ChartNote[] {
  const rules = RULES[difficulty];
  const ranked = candidates(score, difficulty).sort(
    (a, b) => b.prio - a.prio || a.spread - b.spread || a.ms - b.ms || a.lane - b.lane,
  );
  const chosen: Candidate[] = [];
  for (const c of ranked) {
    if (chosen.length === target) break;
    if (fits(chosen, c, rules, timing(score).beatMs)) chosen.push(c);
  }
  return chosen
    .sort((a, b) => a.ms - b.ms || a.lane - b.lane)
    .map((c) => [c.ms, c.lane, c.hold] as const);
}

const cache = new Map<string, ChartNote[]>();

/** A song's chart for a difficulty. Built once; the same every time. */
export function chartFor(score: SongScore, difficulty: Difficulty): readonly ChartNote[] {
  const key = `${score.id}/${difficulty}`;
  let chart = cache.get(key);
  if (!chart) {
    chart = build(score, difficulty, score.heads[difficulty]);
    cache.set(key, chart);
  }
  return chart;
}

/** The most notes a song could carry at each difficulty: for choosing its counts. */
export function headroom(score: SongScore): Record<Difficulty, number> {
  return {
    easy: build(score, "easy", Infinity).length,
    normal: build(score, "normal", Infinity).length,
    expert: build(score, "expert", Infinity).length,
  };
}

/**
 * Everything wrong with a chart, or an empty list. Used by the tests on the
 * built charts and by the loader on any chart read from a file.
 */
export function validateChart(chart: readonly ChartNote[], songMs: number): string[] {
  const errors: string[] = [];
  let prev: ChartNote | null = null;
  const lastInLane: (ChartNote | null)[] = [null, null, null, null];
  for (const note of chart) {
    const [ms, lane, hold] = note;
    if (!Number.isFinite(ms) || ms < 0) errors.push(`bad time ${ms}`);
    if (!Number.isInteger(lane) || lane < 0 || lane >= LANES) errors.push(`bad lane ${lane} at ${ms}`);
    if (!Number.isFinite(hold) || hold < 0) errors.push(`bad hold ${hold} at ${ms}`);
    if (ms + hold > songMs) errors.push(`note at ${ms} runs past the end`);
    if (prev && (ms < prev[0] || (ms === prev[0] && lane <= prev[1]))) {
      errors.push(`out of order or doubled at ${ms} lane ${lane}`);
    }
    const before = lastInLane[lane];
    if (before && ms <= before[0] + before[2]) errors.push(`lane ${lane} overlaps at ${ms}`);
    if (lane >= 0 && lane < LANES) lastInLane[lane] = note;
    prev = note;
  }
  const notes = chart.map(([ms, , hold]) => ({ ms, hold }));
  for (const { ms } of notes) {
    if (fingersAt(notes, ms) > MAX_FINGERS) errors.push(`needs more than ${MAX_FINGERS} fingers at ${ms}`);
  }
  return [...new Set(errors)];
}

/** The chart's notes inside an echo's answer bar, by index. */
export function echoResponseNotes(chart: readonly ChartNote[], echo: EchoWindow): number[] {
  const out: number[] = [];
  chart.forEach(([ms], i) => {
    if (ms >= echo.responseMs && ms < echo.responseMs + echo.lengthMs) out.push(i);
  });
  return out;
}

/**
 * What the rooftop lights show for an echo: for each of the answer bar's four
 * beats, the lanes played on it. Notes off the beat (Expert's extras) are
 * left out, so the preview is always four simple lights.
 */
export function echoPreview(chart: readonly ChartNote[], echo: EchoWindow): number[][] {
  const beat = echo.lengthMs / 4;
  const beats: number[][] = [[], [], [], []];
  for (const [ms, lane] of chart) {
    const at = ms - echo.responseMs;
    if (at < 0 || at >= echo.lengthMs) continue;
    if (at % beat !== 0) continue;
    beats[at / beat]!.push(lane);
  }
  return beats;
}

/**
 * The practice run: eight beats of taps (two shown, two guided, four on your
 * own), then a hold on Normal and Expert, and two pairs on Expert.
 */
export interface PracticeChart {
  notes: ChartNote[];
  /** Index of the first note the player plays (the ones before are shown). */
  firstPlayed: number;
  /** Index of the first note played without a guide. */
  firstSolo: number;
  endMs: number;
  /** Captions over time, ms from the start. */
  captions: { fromMs: number; text: string }[];
}

export function practiceChart(difficulty: Difficulty): PracticeChart {
  const beat = 500;
  const start = 2000;
  const notes: ChartNote[] = [];
  const lanes = [1, 2, 0, 3, 1, 2, 3, 0];
  lanes.forEach((lane, i) => notes.push([start + i * beat, lane, 0]));
  const captions = [
    { fromMs: 0, text: "Tap anywhere in the lane when the shapes meet." },
    { fromMs: start - 200, text: "Watch: tap, tap." },
    { fromMs: start + 2 * beat - 200, text: "Your turn: tap, tap." },
    { fromMs: start + 4 * beat - 200, text: "Now four on your own!" },
  ];
  let t = start + 10 * beat;
  {
    captions.push({ fromMs: t - 1500, text: "Long notes: hold until the tail ends." });
    notes.push([t, 1, 1000]);
    t += 4 * beat;
    notes.push([t, 2, 0]);
    t += 4 * beat;
  }
  if (difficulty === "expert") {
    captions.push({ fromMs: t - 1500, text: "Two at once: one thumb each." });
    notes.push([t, 0, 0], [t, 3, 0]);
    t += 2 * beat;
    notes.push([t, 1, 0], [t, 2, 0]);
    t += 2 * beat;
  }
  return { notes, firstPlayed: 2, firstSolo: 4, endMs: t + 1000, captions };
}

/** Bumped whenever a chart changes, so old personal bests don't compare. */
export const CHART_VERSION = 1;
