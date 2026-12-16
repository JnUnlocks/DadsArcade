/**
 * WHEN THE SAINTS GO MARCHING IN -- the American spiritual that became the
 * New Orleans brass-band anthem. Traditional, and long in the public domain;
 * this arrangement is Beat Bolt's own.
 *
 * A street band: trumpet on the tune, trombone under it, tuba oom-pah, and a
 * marching snare. The first time through is played straight, and its long
 * held notes ("saaaints") make the holds; the second time the trumpet fills
 * the gaps and the whole band joins in.
 *
 * 150 BPM, C major.
 */

import { drums, sectionsFrom, timing, type Chord, type GridNote, type SongScore } from "../score.ts";
import type { Arrangement, Band } from "../synth.ts";

const C: Chord = { notes: [60, 64, 67], root: 36 };
const C7: Chord = { notes: [58, 64, 67], root: 36 };
const F: Chord = { notes: [60, 65, 69], root: 41 };
const G7: Chord = { notes: [59, 62, 65], root: 43 };

/** The tune, once through: sixteen bars, pick-ups and all. */
const TUNE: readonly (readonly GridNote[])[] = [
  [[2, 72, 2], [4, 76, 2], [6, 77, 2]], // Oh when the
  [[0, 79, 8]], // saints
  [[2, 72, 2], [4, 76, 2], [6, 77, 2]], // go march-ing
  [[0, 79, 8]], // in
  [[2, 72, 2], [4, 76, 2], [6, 77, 2]], // Oh when the
  [[0, 79, 4], [4, 76, 4]], // saints go
  [[0, 72, 4], [4, 76, 4]], // march-ing
  [[0, 74, 8]], // in
  [[2, 76, 2], [4, 76, 2], [6, 74, 2]], // Oh Lord I
  [[0, 72, 6], [6, 72, 2]], // want to
  [[0, 76, 4], [4, 79, 4]], // be in
  [[0, 79, 2], [2, 77, 6]], // that num-ber
  [[4, 76, 2], [6, 77, 2]], // when the
  [[0, 79, 4], [4, 76, 4]], // saints go
  [[0, 72, 4], [4, 74, 4]], // march-ing
  [[0, 72, 8]], // in
];
const TUNE_CHORDS: readonly Chord[] = [C, C, C, C, C, C, C, G7, C, C7, F, F, C, C, G7, C];

/** Second time round, the trumpet fills where it held. */
const HOT: Readonly<Record<number, readonly GridNote[]>> = {
  1: [[0, 79, 4], [4, 81, 1], [5, 79, 1], [6, 76, 1], [7, 79, 1]],
  3: [[0, 79, 4], [4, 84, 2], [6, 79, 2]],
  9: [[0, 72, 4], [4, 72, 2], [6, 76, 2]],
};

const CALL_1: readonly GridNote[] = [[0, 72, 2], [2, 76, 2], [4, 77, 2], [6, 79, 2]];
const CALL_2: readonly GridNote[] = [[0, 84, 2], [2, 79, 2], [4, 76, 2], [6, 72, 2]];

const section = sectionsFrom([
  [0, "intro"],
  [2, "verse"],
  [18, "call"],
  [19, "response"],
  [20, "breakdown"],
  [22, "chorus"],
  [38, "call"],
  [39, "response"],
]);

function melody(bar: number): readonly GridNote[] {
  if (bar < 2) return bar === 1 ? [[4, 67, 2], [6, 67, 2]] : [[0, 72, 2], [2, 67, 2], [4, 72, 4]];
  if (bar < 18) return TUNE[bar - 2]!;
  if (bar < 20) return CALL_1;
  if (bar === 20) return [[0, 81, 4], [4, 77, 4]];
  if (bar === 21) return [[0, 79, 4], [4, 74, 4]];
  if (bar < 38) return HOT[bar - 22] ?? TUNE[bar - 22]!;
  return CALL_2;
}

function chord(bar: number): Chord {
  if (bar >= 2 && bar < 18) return TUNE_CHORDS[bar - 2]!;
  if (bar >= 22 && bar < 38) return TUNE_CHORDS[bar - 22]!;
  if (bar === 20) return F;
  if (bar === 21) return G7;
  return C;
}

export const SAINTS: SongScore = {
  id: "saints",
  title: "When the Saints",
  style: "New Orleans brass",
  credit: "Traditional",
  bpm: 150,
  bars: 40,
  melody,
  section,
  chord,
  drums(bar) {
    switch (section(bar)) {
      case "intro":
        return drums({ kick: [0, 3, 4], snare: [2, 5, 6], hat: [0, 2, 4, 6] });
      case "verse":
        return drums({ kick: [0, 4], snare: [2, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7] });
      case "call":
        return drums({ kick: [0, 4], clap: [0, 2, 4, 6] });
      case "response":
        return drums({ kick: [0, 2, 4, 6] });
      case "breakdown":
        return bar === 21
          ? drums({ kick: [0], roll: [8, 9, 10, 11, 12, 13, 14, 15] })
          : drums({ kick: [0] });
      case "chorus":
      case "build":
        return drums({ kick: [0, 2, 4, 6], snare: [2, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7], openHat: [7] });
    }
  },
  echoBars: [18, 38],
  finalMidi: 84,
  heads: { easy: 52, normal: 86, expert: 140 },
};

/** The trombone's note: the nearest chord tone a little under the tune. */
function under(midi: number, c: Chord): number {
  let best = midi - 12;
  for (const n of c.notes) {
    for (let o = -24; o <= 12; o += 12) {
      const m = n + o;
      if (m <= midi - 3 && m > best) best = m;
    }
  }
  return best;
}

/** Oom on the beat (tuba), pah off it (piano and banjo-bright chord). */
function oomPah(band: Band, t0: number, e: number, c: Chord, full: boolean): void {
  band.tuba(t0, c.root, e * 1.7);
  band.tuba(t0 + 4 * e, c.root + 7, e * 1.7);
  for (const k of [2, 6]) {
    for (const n of c.notes) band.piano(t0 + k * e, n, e * 0.9, full ? 0.05 : 0.04, 4, 0.05);
  }
}

export const SAINTS_ARRANGEMENT: Arrangement = {
  echo: (score) => ({ delayMs: timing(score).beatMs * 0.5, feedback: 0.18 }),
  jobs(band, score) {
    const T = timing(score);
    const e = T.eighthMs / 1000;
    const jobs: (() => void)[] = [];
    for (let bar = 0; bar < score.bars; bar++) {
      jobs.push(() => {
        const t0 = (T.musicStartMs + bar * T.barMs) / 1000;
        const part = score.section(bar);
        const c = score.chord(bar);
        const d = score.drums(bar);
        for (const k of d.kick) band.kick(t0 + k * e);
        for (const k of d.snare) band.snare(t0 + k * e, 0.8);
        for (const k of d.clap) band.clap(t0 + k * e);
        for (const k of d.hat) band.hat(t0 + k * e, false);
        for (const k of d.openHat) band.hat(t0 + k * e, true);
        for (const s of d.roll) band.snare(t0 + (s * e) / 2, 0.4 + s / 40);
        if (bar === 22 || bar === 38) band.crash(t0);

        const tune = score.melody(bar);
        const hot = part === "chorus";
        switch (part) {
          case "breakdown":
            // Stop time: the band hits the downbeat and leaves the trumpet alone.
            band.tuba(t0, c.root, e * 1.5);
            for (const n of c.notes) band.brass(t0, n, e * 1.5, 0.04);
            break;
          case "intro":
            band.tuba(t0, c.root, e * 1.7);
            band.tuba(t0 + 4 * e, c.root + 7, e * 1.7);
            break;
          default:
            oomPah(band, t0, e, c, hot);
        }
        for (const [k, midi, len] of tune) {
          const dur = len * e - 0.03;
          band.brass(t0 + k * e, midi, dur, hot ? 0.11 : 0.1);
          if (hot || part === "call" || part === "response") band.brass(t0 + k * e, under(midi, c), dur, 0.06, 0.1);
        }
        // The trombone holds the chord under the straight first chorus.
        if (part === "verse") band.brass(t0, c.notes[0]! - 12, e * 7.6, 0.035, 0.05);
      });
    }
    jobs.push(() => {
      const t = T.finalChordMs / 1000;
      band.kick(t);
      band.crash(t);
      band.tuba(t, 36, 1.6);
      for (const midi of [60, 64, 67, 72]) band.brass(t, midi, 1.5, 0.05);
      band.brass(t, 84, 1.6, 0.09);
      band.snare(t, 1);
    });
    return jobs;
  },
};
