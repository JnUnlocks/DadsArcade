/**
 * THE ENTERTAINER -- Scott Joplin's 1902 rag, the most famous piece of
 * American ragtime, long in the public domain. Beat Bolt plays its opening
 * run and first strain on an old upright piano, oom-pah left hand and all,
 * then the strain again an octave up with the drums in.
 *
 * Written in sixteenths, so one grid slot here is a sixteenth note: 150
 * "BPM" on the grid is a quarter note of 75, Joplin's "not fast".
 *
 * C major.
 */

import { drums, NO_DRUMS, sectionsFrom, shift, timing, type Chord, type GridNote, type SongScore } from "../score.ts";
import type { Arrangement, Band } from "../synth.ts";

const C: Chord = { notes: [60, 64, 67], root: 36 };
const C7: Chord = { notes: [58, 64, 67], root: 36 };
const G7: Chord = { notes: [53, 59, 62], root: 43 };
const D7: Chord = { notes: [54, 57, 60], root: 38 };
const F: Chord = { notes: [57, 60, 65], root: 41 };

/** The opening run, tumbling down in octaves. */
const INTRO: readonly (readonly GridNote[])[] = [
  [[0, 86, 1], [1, 88, 1], [2, 84, 1], [3, 81, 2], [5, 83, 1], [6, 79, 2]],
  [[0, 74, 1], [1, 76, 1], [2, 72, 1], [3, 69, 2], [5, 71, 1], [6, 67, 2]],
  [[0, 62, 1], [1, 64, 1], [2, 60, 1], [3, 57, 2], [5, 59, 1], [6, 57, 1], [7, 56, 1]],
  [[0, 55, 4], [6, 62, 1], [7, 63, 1]],
];

/** The hook: E-C, E-C, E-C... */
const HOOK: readonly GridNote[] = [[0, 64, 1], [1, 72, 2], [3, 64, 1], [4, 72, 2], [6, 64, 1], [7, 72, 5]];
const RUN_UP: readonly GridNote[] = [[4, 72, 1], [5, 74, 1], [6, 75, 1], [7, 76, 1]];
const TURN: readonly GridNote[] = [[0, 72, 1], [1, 74, 1], [2, 76, 2], [4, 71, 1], [5, 74, 2]];

/** The first strain, sixteen bars. */
const STRAIN: readonly (readonly GridNote[])[] = [
  HOOK,
  RUN_UP,
  TURN,
  [[0, 72, 4], [6, 62, 1], [7, 63, 1]],
  HOOK,
  [[6, 69, 1], [7, 67, 1]],
  [[0, 66, 1], [1, 69, 1], [2, 72, 1], [3, 76, 2], [5, 74, 1], [6, 72, 1], [7, 69, 1]],
  [[0, 74, 4], [6, 62, 1], [7, 63, 1]],
  HOOK,
  RUN_UP,
  TURN,
  [[0, 72, 4], [6, 72, 1], [7, 74, 1]],
  [[0, 76, 1], [1, 72, 1], [2, 74, 1], [3, 76, 2], [5, 72, 1], [6, 74, 1], [7, 76, 1]],
  [[0, 72, 1], [1, 74, 1], [2, 72, 1], [3, 76, 2], [5, 72, 1], [6, 74, 1], [7, 76, 1]],
  [[0, 72, 1], [1, 74, 1], [2, 72, 1], [3, 76, 2], [5, 71, 1], [6, 74, 2]],
  [[0, 72, 6]],
];
const STRAIN_CHORDS: readonly Chord[] = [C, C, G7, C, C, D7, D7, G7, C, C7, G7, C, C, F, G7, C];

const CALL_1: readonly GridNote[] = [[0, 72, 2], [2, 76, 2], [4, 79, 2], [6, 84, 2]];
const CALL_2: readonly GridNote[] = [[0, 84, 2], [2, 79, 2], [4, 76, 2], [6, 72, 2]];

const section = sectionsFrom([
  [0, "intro"],
  [4, "verse"],
  [20, "call"],
  [21, "response"],
  [22, "breakdown"],
  [24, "chorus"],
  [40, "call"],
  [41, "response"],
]);

function melody(bar: number): readonly GridNote[] {
  if (bar < 4) return INTRO[bar]!;
  if (bar < 20) return STRAIN[bar - 4]!;
  if (bar < 22) return CALL_1;
  if (bar === 22) return [[0, 77, 4], [4, 81, 4]];
  // Stop time, then the pick-up into the strain an octave up.
  if (bar === 23) return [[0, 79, 4], [6, 74, 1], [7, 75, 1]];
  if (bar < 40) return shift(STRAIN[bar - 24]!, 12);
  return CALL_2;
}

function chord(bar: number): Chord {
  if (bar >= 4 && bar < 20) return STRAIN_CHORDS[bar - 4]!;
  if (bar >= 24 && bar < 40) return STRAIN_CHORDS[bar - 24]!;
  if (bar === 3 || bar === 23) return G7;
  if (bar === 22) return F;
  return C;
}

export const ENTERTAINER: SongScore = {
  id: "the-entertainer",
  title: "The Entertainer",
  style: "Ragtime piano",
  credit: "Scott Joplin, 1902",
  bpm: 150,
  bars: 42,
  melody,
  section,
  chord,
  drums(bar) {
    switch (section(bar)) {
      case "intro":
        return NO_DRUMS;
      case "verse":
        return drums({ kick: [0, 4], hat: [2, 6] });
      case "call":
        return drums({ kick: [0, 4], clap: [0, 2, 4, 6] });
      case "response":
        return drums({ kick: [0, 2, 4, 6] });
      case "breakdown":
        return drums({ kick: [0] });
      case "chorus":
      case "build":
        return drums({ kick: [0, 4], snare: [2, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7] });
    }
  },
  echoBars: [20, 40],
  finalMidi: 84,
  heads: { easy: 52, normal: 104, expert: 148 },
};

/** The left hand: bass note on the beat, chord off it. */
function stride(band: Band, t0: number, e: number, c: Chord, peak: number): void {
  band.piano(t0, c.root, e * 1.8, peak * 1.3, 3);
  band.piano(t0 + 4 * e, c.root + 7 > 45 ? c.root - 5 : c.root + 7, e * 1.8, peak * 1.3, 3);
  for (const k of [2, 6]) for (const n of c.notes) band.piano(t0 + k * e, n, e * 1.4, peak, 3, 0.05);
}

export const ENTERTAINER_ARRANGEMENT: Arrangement = {
  echo: (score) => ({ delayMs: timing(score).beatMs * 0.75, feedback: 0.15 }),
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
        for (const k of d.snare) band.brush(t0 + k * e, 1.3);
        for (const k of d.clap) band.clap(t0 + k * e);
        for (const k of d.hat) band.brush(t0 + k * e, 0.45);
        if (bar === 24) band.crash(t0);

        const tune = score.melody(bar);
        if (part === "intro") {
          // Both hands on the run, an octave apart.
          for (const [k, midi, len] of tune) {
            band.piano(t0 + k * e, midi, len * e, 0.11, 4);
            band.piano(t0 + k * e, midi - 12, len * e, 0.08, 4);
          }
          return;
        }
        if (part === "breakdown") {
          for (const n of [c.root, ...c.notes]) band.piano(t0, n, e * 2, 0.07, 3);
        } else {
          stride(band, t0, e, c, part === "chorus" ? 0.05 : 0.045);
        }
        const loud = part === "chorus" ? 0.13 : 0.12;
        for (const [k, midi, len] of tune) {
          band.piano(t0 + k * e, midi, len * e, loud, 5, 0.15);
          // The right hand plays the hook in octaves the second time round.
          if (part === "chorus" && len >= 2) band.piano(t0 + k * e, midi - 12, len * e, 0.06, 5);
        }
      });
    }
    jobs.push(() => {
      const t = T.finalChordMs / 1000;
      band.kick(t);
      band.crash(t);
      for (const midi of [36, 48, 60, 64, 67, 72, 76, 84]) band.piano(t, midi, 1.8, 0.07, 4);
    });
    return jobs;
  },
};
