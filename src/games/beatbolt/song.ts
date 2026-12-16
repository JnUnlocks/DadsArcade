/**
 * ROOFTOP RUSH -- Beat Bolt's first song, written as data (see score.ts for
 * how a song is written down, and tracks/ for the others).
 *
 * 120 BPM, so a beat is 500 ms and a bar 2000 ms. The file opens with two
 * seconds of silence for the count-in clicks, the music starts at 2.000 s,
 * runs 32 bars, and a final chord lands at 66 s and rings to the end at 68 s.
 *
 * Nothing in here touches Web Audio, so the tests can read it.
 */

import type { DrumBar, EchoWindow, GridNote, MelodyNote, Section, SongScore } from "./score.ts";

export type { DrumBar, EchoWindow, GridNote, MelodyNote, Section };

export const BPM = 120;
export const BEAT_MS = 60_000 / BPM;
export const EIGHTH_MS = BEAT_MS / 2;
export const BAR_MS = BEAT_MS * 4;
/** Where bar 0 starts: after the two seconds left for the count-in. */
export const MUSIC_START_MS = 2000;
export const BARS = 32;
/** The last chord's downbeat. */
export const FINAL_CHORD_MS = MUSIC_START_MS + BARS * BAR_MS;
export const SONG_MS = FINAL_CHORD_MS + 2000;

/** The four chords, one a bar, round and round: Am F C G. */
export const CHORDS: readonly (readonly number[])[] = [
  [57, 60, 64], // A minor
  [53, 57, 60], // F
  [48, 52, 55], // C
  [55, 59, 62], // G
];
export const CHORD_ROOTS: readonly number[] = [45, 41, 48, 43];

export function chordOf(bar: number): number {
  return ((bar % 4) + 4) % 4;
}

export function sectionOf(bar: number): Section {
  if (bar < 4) return "intro";
  if (bar < 8) return "verse";
  if (bar === 8 || bar === 24) return "call";
  if (bar === 9 || bar === 25) return "response";
  if (bar < 16) return "chorus";
  if (bar < 20) return "breakdown";
  if (bar < 24) return "build";
  return "chorus";
}

const INTRO: Record<number, readonly GridNote[]> = {
  0: [[0, 69, 2], [4, 76, 2]],
  1: [[0, 69, 2], [4, 77, 2]],
  2: [[0, 67, 2], [4, 76, 2]],
  3: [[0, 67, 2], [4, 74, 2], [6, 71, 1], [7, 74, 1]],
};

const VERSE: Record<number, readonly GridNote[]> = {
  0: [[0, 76, 1], [1, 76, 1], [2, 72, 1], [3, 76, 2], [6, 74, 1], [7, 72, 1]],
  1: [[0, 69, 2], [2, 72, 1], [3, 77, 2], [6, 76, 1], [7, 74, 1]],
  2: [[0, 72, 1], [1, 72, 1], [2, 67, 1], [3, 72, 2], [6, 74, 1], [7, 76, 1]],
  3: [[0, 74, 4], [4, 71, 2], [6, 67, 2]],
};

/**
 * The Crowd Echo phrase: four plain quarter notes, played as a call and then
 * again as the answer, so the bar the player echoes is one they just heard.
 */
const CALL: readonly GridNote[] = [[0, 81, 2], [2, 79, 2], [4, 76, 2], [6, 79, 2]];

const CHORUS: Record<number, readonly GridNote[]> = {
  2: [[0, 84, 2], [2, 79, 1], [3, 81, 1], [4, 84, 2], [6, 86, 2]],
  3: [[0, 86, 3], [3, 83, 1], [4, 79, 2], [6, 81, 2]],
  0: [[0, 81, 1], [1, 84, 1], [2, 88, 2], [4, 86, 1], [5, 84, 1], [6, 81, 2]],
  1: [[0, 77, 2], [2, 81, 2], [4, 84, 4]],
};

const BREAKDOWN: Record<number, readonly GridNote[]> = {
  0: [[0, 76, 4], [4, 72, 4]],
  1: [[0, 77, 4], [4, 81, 4]],
  2: [[0, 79, 4], [4, 76, 4]],
  3: [[0, 74, 4], [4, 79, 4]],
};

/** The build climbs the chord in eighths. */
function buildBar(chord: number): readonly GridNote[] {
  const [a, b, c] = CHORDS[chord]!.map((m) => m + 12) as [number, number, number];
  const up = [a, b, c, a + 12, c, b, c, a + 12];
  return up.map((midi, i) => [i, midi, 1] as const);
}

/** The bar's melody on the grid. */
export function barMelody(bar: number): readonly GridNote[] {
  const chord = chordOf(bar);
  switch (sectionOf(bar)) {
    case "intro":
      return INTRO[chord]!;
    case "verse":
      return VERSE[chord]!;
    case "call":
    case "response":
      return CALL;
    case "chorus":
      return CHORUS[chord]!;
    case "breakdown":
      return BREAKDOWN[chord]!;
    case "build":
      return buildBar(chord);
  }
}

export function barStart(bar: number): number {
  return MUSIC_START_MS + bar * BAR_MS;
}

/** Every melody note of the song, in time order, ending on the final chord's top note. */
export function melody(): MelodyNote[] {
  const out: MelodyNote[] = [];
  for (let bar = 0; bar < BARS; bar++) {
    for (const [eighth, midi, len] of barMelody(bar)) {
      out.push({ ms: barStart(bar) + eighth * EIGHTH_MS, midi, lenMs: len * EIGHTH_MS, bar, eighth });
    }
  }
  out.push({ ms: FINAL_CHORD_MS, midi: 84, lenMs: 2000, bar: BARS, eighth: 0 });
  return out;
}

export function drumBar(bar: number): DrumBar {
  const none: number[] = [];
  const eighths = [0, 1, 2, 3, 4, 5, 6, 7];
  switch (sectionOf(bar)) {
    case "intro":
      return { kick: [0, 4], snare: none, clap: bar === 3 ? [6] : none, hat: [0, 2, 4, 6], openHat: none, roll: none };
    case "verse":
      return { kick: [0, 3, 4], snare: [2, 6], clap: none, hat: eighths, openHat: none, roll: none };
    case "call":
      return { kick: [0, 4], snare: none, clap: [0, 2, 4, 6], hat: eighths, openHat: none, roll: none };
    case "response":
      return { kick: [0, 2, 4, 6], snare: none, clap: none, hat: none, openHat: none, roll: none };
    case "chorus":
      return { kick: [0, 2, 4, 6], snare: [2, 6], clap: [2, 6], hat: [0, 2, 4, 6], openHat: [1, 3, 5, 7], roll: none };
    case "breakdown":
      return { kick: none, snare: none, clap: [6], hat: [0, 2, 4, 6], openHat: none, roll: none };
    case "build":
      return {
        kick: [0, 2, 4, 6],
        snare: bar === 23 ? none : [2, 6],
        clap: none,
        hat: eighths,
        openHat: none,
        roll: bar === 23 ? [0, 2, 4, 6, 8, 9, 10, 11, 12, 13, 14, 15] : none,
      };
  }
}

export const ECHOES: readonly EchoWindow[] = [
  { previewMs: barStart(8), responseMs: barStart(9), lengthMs: BAR_MS },
  { previewMs: barStart(24), responseMs: barStart(25), lengthMs: BAR_MS },
];

export const ROOFTOP_RUSH: SongScore = {
  id: "rooftop-rush",
  title: "Rooftop Rush",
  style: "Synth-pop",
  credit: "Beat Bolt original",
  bpm: BPM,
  bars: BARS,
  melody: barMelody,
  section: sectionOf,
  drums: drumBar,
  chord: (bar) => ({ notes: CHORDS[chordOf(bar)]!, root: CHORD_ROOTS[chordOf(bar)]! }),
  echoBars: [8, 24],
  finalMidi: 84,
  heads: { easy: 64, normal: 120, expert: 170 },
};
