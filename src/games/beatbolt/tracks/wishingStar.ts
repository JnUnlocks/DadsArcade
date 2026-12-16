/**
 * WISHING STAR -- a Beat Bolt original in the spirit of a storybook musical:
 * a music-box opening, a flute that sings the tune over rolling piano, a
 * soaring chorus with a celesta sparkling on top, a hush on two magic chords
 * (A-flat, B-flat), and the last chorus lifted a whole step, the way a big
 * finale does it.
 *
 * Written for Beat Bolt from scratch; no other song's melody is in it.
 *
 * 120 BPM, C major, then D major from bar 24.
 */

import { drums, NO_DRUMS, sectionsFrom, shift, timing, type Chord, type GridNote, type SongScore } from "../score.ts";
import type { Arrangement, Band } from "../synth.ts";

const C: Chord = { notes: [60, 64, 67], root: 48 };
const Am: Chord = { notes: [57, 60, 64], root: 45 };
const F: Chord = { notes: [57, 60, 65], root: 41 };
const G: Chord = { notes: [55, 59, 62], root: 43 };
const Dm: Chord = { notes: [57, 62, 65], root: 50 };
const Em: Chord = { notes: [55, 59, 64], root: 52 };
const Ab: Chord = { notes: [56, 60, 63], root: 44 };
const Bb: Chord = { notes: [58, 62, 65], root: 46 };
const up2 = (c: Chord): Chord => ({ notes: c.notes.map((n) => n + 2), root: c.root + 2 });

const CHORDS: readonly Chord[] = [
  C, G, // intro
  C, Am, F, G, C, Am, Dm, G, // verse
  C, C, // echo
  F, G, Em, Am, F, G, C, C, // chorus
  G, G, // echo
  Ab, Bb, // the hush, and the lift
  ...[F, G, Em, Am, F, G, C, C].map(up2), // the last chorus, in D
];

const INTRO: readonly (readonly GridNote[])[] = [
  [[0, 79, 2], [2, 76, 2], [4, 72, 2], [6, 76, 2]],
  [[0, 74, 4], [4, 71, 2], [6, 74, 2]],
];

const VERSE: readonly (readonly GridNote[])[] = [
  [[0, 64, 2], [2, 67, 1], [3, 72, 3], [6, 71, 1], [7, 72, 1]],
  [[0, 69, 4], [4, 64, 2], [6, 67, 2]],
  [[0, 65, 1], [1, 69, 1], [2, 72, 2], [4, 74, 2], [6, 72, 2]],
  [[0, 71, 4], [4, 67, 4]],
  [[0, 64, 2], [2, 67, 1], [3, 72, 3], [6, 74, 1], [7, 76, 1]],
  [[0, 76, 4], [4, 72, 2], [6, 69, 2]],
  [[0, 69, 2], [2, 74, 2], [4, 77, 2], [6, 76, 1], [7, 74, 1]],
  [[0, 74, 6], [6, 71, 2]],
];

const CHORUS: readonly (readonly GridNote[])[] = [
  [[0, 81, 3], [3, 79, 1], [4, 77, 2], [6, 81, 2]],
  [[0, 79, 4], [4, 74, 2], [6, 76, 2]],
  [[0, 76, 2], [2, 79, 2], [4, 83, 3], [7, 81, 1]],
  [[0, 81, 6], [6, 76, 2]],
  [[0, 77, 2], [2, 81, 2], [4, 84, 2], [6, 81, 2]],
  [[0, 83, 3], [3, 81, 1], [4, 79, 4]],
  [[0, 84, 8]],
  [[0, 79, 2], [2, 76, 2], [4, 74, 4]],
];

/** The wish, rising: the first Crowd Echo. */
const CALL_1: readonly GridNote[] = [[0, 72, 2], [2, 76, 2], [4, 79, 2], [6, 84, 2]];
/** The answer from the stars: the second. */
const CALL_2: readonly GridNote[] = [[0, 79, 2], [2, 83, 2], [4, 86, 2], [6, 83, 2]];

const FINALE_LAST: readonly GridNote[] = [[0, 81, 2], [2, 78, 2], [4, 81, 4]];

function melody(bar: number): readonly GridNote[] {
  if (bar < 2) return INTRO[bar]!;
  if (bar < 10) return VERSE[bar - 2]!;
  if (bar < 12) return CALL_1;
  if (bar < 20) return CHORUS[bar - 12]!;
  if (bar < 22) return CALL_2;
  if (bar === 22) return [[0, 75, 4], [4, 72, 4]];
  if (bar === 23) return [70, 74, 77, 82, 74, 77, 82, 86].map((m, i) => [i, m, 1] as const);
  if (bar === 31) return FINALE_LAST;
  return shift(CHORUS[bar - 24]!, 2);
}

const section = sectionsFrom([
  [0, "intro"],
  [2, "verse"],
  [10, "call"],
  [11, "response"],
  [12, "chorus"],
  [20, "call"],
  [21, "response"],
  [22, "breakdown"],
  [23, "build"],
  [24, "chorus"],
]);

export const WISHING_STAR: SongScore = {
  id: "wishing-star",
  title: "Wishing Star",
  style: "Storybook ballad",
  credit: "Beat Bolt original",
  bpm: 120,
  bars: 32,
  melody,
  section,
  chord: (bar) => CHORDS[bar] ?? up2(C),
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
      case "chorus":
        return drums({ kick: [0, 3, 4], snare: [2, 6], hat: [0, 1, 2, 3, 4, 5, 6, 7] });
      case "breakdown":
        return NO_DRUMS;
      case "build":
        return drums({ kick: [0, 2, 4, 6], roll: [0, 2, 4, 6, 8, 9, 10, 11, 12, 13, 14, 15] });
    }
  },
  echoBars: [10, 20],
  finalMidi: 86,
  heads: { easy: 64, normal: 96, expert: 150 },
};

/** Piano rolling up and down the chord in eighths. */
function arpeggio(band: Band, t0: number, e: number, chord: Chord, peak: number): void {
  const [a, b, c] = chord.notes as [number, number, number];
  const run = [chord.root + 12, a, b, c, a + 12, c, b, a];
  run.forEach((midi, k) => band.piano(t0 + k * e, midi, e * 1.6, peak, 0, 0.2));
}

export const WISHING_STAR_ARRANGEMENT: Arrangement = {
  echo: (score) => ({ delayMs: timing(score).beatMs * 0.75, feedback: 0.34 }),
  jobs(band, score) {
    const T = timing(score);
    const e = T.eighthMs / 1000;
    const jobs: (() => void)[] = [];
    for (let bar = 0; bar < score.bars; bar++) {
      jobs.push(() => {
        const t0 = (T.musicStartMs + bar * T.barMs) / 1000;
        const barLen = e * 8;
        const part = score.section(bar);
        const chord = score.chord(bar);
        const d = score.drums(bar);
        for (const k of d.kick) band.kick(t0 + k * e);
        for (const k of d.snare) band.brush(t0 + k * e, 1.4);
        for (const k of d.clap) band.clap(t0 + k * e);
        for (const k of d.hat) band.brush(t0 + k * e, 0.5);
        for (const s of d.roll) band.timpani(t0 + (s * e) / 2, chord.root - 12, 0.12 + s / 80);
        if (bar === 12 || bar === 24) band.crash(t0);

        const tune = score.melody(bar);
        switch (part) {
          case "intro":
            for (const [k, midi] of tune) band.bell(t0 + k * e, midi + 12, 0.07);
            band.pad(t0, chord.notes, barLen, 0.02, 0.6, 1400);
            break;
          case "verse":
            arpeggio(band, t0, e, chord, 0.05);
            band.softBass(t0, chord.root - 12, e * 3.8);
            band.softBass(t0 + 4 * e, chord.root - 12, e * 3.8);
            band.pad(t0, chord.notes, barLen, 0.018, 0.5, 1600);
            for (const [k, midi, len] of tune) band.flute(t0 + k * e, midi, len * e - 0.02);
            break;
          case "call":
          case "response":
            for (const k of [0, 2, 4, 6]) band.piano(t0 + k * e, chord.root + 12, e * 1.8, 0.07);
            band.softBass(t0, chord.root - 12, barLen * 0.95);
            for (const [k, midi, len] of tune) {
              band.flute(t0 + k * e, midi, len * e - 0.02);
              band.bell(t0 + k * e, midi + 12, 0.05);
            }
            break;
          case "chorus":
            arpeggio(band, t0, e, chord, 0.055);
            for (const k of [0, 3, 4, 6]) band.softBass(t0 + k * e, chord.root - 12, e * (k === 0 ? 2.8 : 1.8));
            band.pad(t0, chord.notes.map((n) => n + 12), barLen, 0.03, 0.3, 2200);
            for (const [k, midi, len] of tune) {
              band.flute(t0 + k * e, midi, len * e - 0.02, 0.12);
              if (k % 2 === 0) band.bell(t0 + k * e, midi + 12, 0.035);
            }
            break;
          case "breakdown":
            band.pad(t0, chord.notes.map((n) => n + 12), barLen, 0.05, 0.8, 1800);
            band.timpani(t0, chord.root - 12, 0.3);
            for (let k = 0; k < 8; k++) band.bell(t0 + k * e, chord.notes[k % 3]! + 24, 0.03);
            for (const [k, midi, len] of tune) band.flute(t0 + k * e, midi, len * e - 0.02, 0.1);
            break;
          case "build":
            band.pad(t0, chord.notes.map((n) => n + 12), barLen, 0.05, 0.2, 2600);
            for (const [k, midi] of tune) {
              band.piano(t0 + k * e, midi, e * 1.2, 0.09);
              band.bell(t0 + k * e, midi + 12, 0.04);
            }
            break;
        }
      });
    }
    // The last chord, in D, with the celesta running up to the top.
    jobs.push(() => {
      const t = T.finalChordMs / 1000;
      band.kick(t);
      band.crash(t);
      band.timpani(t, 38, 0.35);
      band.softBass(t, 38, 1.7);
      band.pad(t, [62, 66, 69, 74], 1.7, 0.05, 0.05, 2400);
      for (const midi of [62, 66, 69, 74]) band.piano(t, midi, 1.8, 0.07);
      band.flute(t, 86, 1.6, 0.1);
      [74, 78, 81, 86, 90, 93].forEach((midi, k) => band.bell(t + k * 0.07, midi, 0.035));
    });
    return jobs;
  },
};
