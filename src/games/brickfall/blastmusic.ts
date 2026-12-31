/**
 * BRICK BLAST's tune, as notes on paper: what plays when, and nothing about
 * how it sounds (blastsound.ts).
 *
 * An original melody, sixteen bars long, written in steps of the scale rather
 * than in pitches. That is what lets each world play the same tune as its own:
 * a different key, speed and instrument, and for two of them a different
 * scale. Four passes through it are arranged four ways -- quiet, tune, tune
 * with an answer, nearly nothing -- so it is over two and a half minutes
 * before anything repeats. Games here last a long time, and the thirteen
 * second loop it replaces (Classic's, made for falling pieces) did not.
 *
 * The game's own sounds ask this file which chord is playing and take their
 * notes from it, so a brick going down is always in tune.
 */

export type Voice = "mallet" | "bell" | "flute" | "pluck";

export interface Arrangement {
  /** MIDI note of the bottom of the scale. */
  root: number;
  bpm: number;
  scale: readonly number[];
  lead: Voice;
  answer: Voice;
  /** Which of ARPS the accompaniment picks out. */
  arp: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11] as const;
/** Major with a raised fourth: floating. */
const LYDIAN = [0, 2, 4, 6, 7, 9, 11] as const;
/** Minor with a bright sixth: a little dangerous, never sad. */
const DORIAN = [0, 2, 3, 5, 7, 9, 10] as const;

/** Major with a flat seventh: windows down, a long road. */
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10] as const;

/**
 * One for each world, in the order of WORLDS. No two neighbors share a key, a
 * speed or a lead, so arriving somewhere new can be heard as well as seen.
 */
export const ARRANGEMENTS: readonly Arrangement[] = [
  /* Neon City */ { root: 60, bpm: 98, scale: MAJOR, lead: "pluck", answer: "bell", arp: 0 },
  /* Sweet Shop */ { root: 65, bpm: 106, scale: MAJOR, lead: "mallet", answer: "flute", arp: 1 },
  /* Dino Valley */ { root: 55, bpm: 96, scale: MIXOLYDIAN, lead: "flute", answer: "mallet", arp: 3 },
  /* Coral Bay */ { root: 58, bpm: 88, scale: LYDIAN, lead: "bell", answer: "mallet", arp: 2 },
  /* Night Speedway */ { root: 64, bpm: 120, scale: MIXOLYDIAN, lead: "pluck", answer: "mallet", arp: 0 },
  /* Firefly Woods */ { root: 57, bpm: 90, scale: DORIAN, lead: "mallet", answer: "flute", arp: 3 },
  /* Ice Cave */ { root: 64, bpm: 82, scale: LYDIAN, lead: "bell", answer: "pluck", arp: 2 },
  /* Robot Works */ { root: 59, bpm: 110, scale: DORIAN, lead: "pluck", answer: "bell", arp: 1 },
  /* Sunset Cove */ { root: 56, bpm: 76, scale: MAJOR, lead: "flute", answer: "bell", arp: 2 },
  /* Lava Peak */ { root: 62, bpm: 112, scale: DORIAN, lead: "pluck", answer: "mallet", arp: 0 },
  /* Star Harbor */ { root: 61, bpm: 86, scale: LYDIAN, lead: "bell", answer: "flute", arp: 3 },
  /* Rainbow Sky */ { root: 63, bpm: 104, scale: MAJOR, lead: "flute", answer: "bell", arp: 1 },
];

export const STEPS_PER_BAR = 16;
export const BARS = 16;
export const PASSES = 4;
export const LOOP_STEPS = STEPS_PER_BAR * BARS * PASSES;

/** The chord under each bar, by the step of the scale it is built on. */
export const CHORDS: readonly number[] = [0, 5, 3, 4, 2, 5, 1, 4, 3, 4, 2, 5, 3, 4, 0, 4];

/** [when in the bar, step of the scale, length], in sixteenths. 7 is an octave up. */
type MelodyNote = readonly [at: number, degree: number, length: number];

export const MELODY: ReadonlyArray<readonly MelodyNote[]> = [
  [[0, 4, 4], [6, 2, 2], [8, 4, 4], [12, 7, 4]],
  [[0, 5, 6], [8, 4, 2], [10, 5, 2], [12, 2, 4]],
  [[0, 3, 4], [4, 4, 2], [6, 5, 4], [12, 7, 4]],
  [[0, 6, 6], [8, 4, 6]],
  [[0, 4, 4], [6, 6, 2], [8, 8, 4], [12, 6, 4]],
  [[0, 7, 6], [8, 5, 2], [10, 4, 2], [12, 5, 4]],
  [[0, 3, 4], [4, 5, 4], [8, 8, 6]],
  [[0, 6, 8], [12, 4, 4]],
  [[0, 5, 3], [3, 7, 3], [6, 9, 6], [12, 7, 4]],
  [[0, 8, 6], [8, 6, 4], [12, 4, 4]],
  [[0, 6, 3], [3, 8, 3], [6, 6, 6], [12, 4, 4]],
  [[0, 7, 8], [10, 5, 2], [12, 4, 4]],
  [[0, 5, 4], [4, 3, 4], [8, 5, 4], [12, 7, 4]],
  [[0, 8, 4], [4, 9, 2], [6, 8, 4], [12, 6, 4]],
  [[0, 7, 10]],
  [[8, 4, 2], [10, 5, 2], [12, 6, 4]],
];

/** Which note of the chord to pick on each eighth of the bar. -1 is a rest. */
const ARPS: ReadonlyArray<readonly number[]> = [
  [0, 2, 1, 2, 3, 2, 1, 2],
  [0, -1, 2, 1, -1, 2, 3, 1],
  [0, 1, 2, 3, 2, 1, 2, -1],
  [0, 2, 3, -1, 2, 1, -1, 2],
];

export function hz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** The MIDI note `degree` steps up an arrangement's scale, over any octave. */
export function scaleNote(a: Arrangement, degree: number): number {
  const n = a.scale.length;
  const octave = Math.floor(degree / n);
  return a.root + octave * 12 + a.scale[degree - octave * n]!;
}

export function barAt(step: number): number {
  return Math.floor((((step % LOOP_STEPS) + LOOP_STEPS) % LOOP_STEPS) / STEPS_PER_BAR) % BARS;
}

/** The `index`th note of the chord sounding at `step`: root, third, fifth, then the octave above. */
export function chordNote(a: Arrangement, step: number, index: number): number {
  const chord = CHORDS[barAt(step)]!;
  const octave = Math.floor(index / 3);
  return scaleNote(a, chord + (index - octave * 3) * 2) + octave * 12;
}

/** Steps of the scale that sound good over any of the chords, going up. */
const LADDER = [0, 1, 2, 4, 5] as const;

/**
 * The note for a combo: each clear in a row starts one step higher than the
 * last, so a long run can be heard climbing. It tops out rather than turning
 * into something only dogs can hear.
 */
export function comboNote(a: Arrangement, combo: number, index: number): number {
  const rung = Math.min(13, Math.max(0, combo - 1)) + index;
  const octave = Math.floor(rung / LADDER.length);
  return scaleNote(a, LADDER[rung - octave * LADDER.length]! + octave * 7);
}

export type Part = "lead" | "answer" | "arp" | "bass" | "pad" | "run" | "kick" | "snap" | "shaker";

export interface Cue {
  part: Part;
  /** MIDI notes; empty for the drums. */
  notes: readonly number[];
  /** In sixteenths. */
  length: number;
  /** 0 to 1, against the part's own loudness. */
  level: number;
}

/**
 * Everything that starts on one sixteenth.
 *
 * `heat` is the combo. The band joins in as it grows -- a shaker at two, a
 * beat at three, a run of quick notes at five -- and drops out when it's lost.
 * Nothing else about the music depends on how the player is doing.
 */
export function cuesAt(a: Arrangement, step: number, heat: number): Cue[] {
  const at = ((step % LOOP_STEPS) + LOOP_STEPS) % LOOP_STEPS;
  const pass = Math.floor(at / (STEPS_PER_BAR * BARS));
  const bar = barAt(at);
  const beat = at % STEPS_PER_BAR;
  const out: Cue[] = [];
  const bare = pass === 3 && bar < 8;

  if (beat === 0) {
    out.push({ part: "pad", notes: [0, 1, 2].map((i) => chordNote(a, at, i)), length: 16, level: 1 });
  }
  if (!bare && (beat === 0 || beat === 10)) {
    out.push({ part: "bass", notes: [chordNote(a, at, 0) - 24], length: beat === 0 ? 8 : 5, level: beat === 0 ? 1 : 0.7 });
  }

  if (beat % 2 === 0) {
    const pick = ARPS[a.arp]![beat / 2]!;
    // Half as busy on the bare pass, so the ear gets a rest.
    if (pick >= 0 && (!bare || beat % 4 === 0)) {
      out.push({ part: "arp", notes: [chordNote(a, at, pick)], length: 2, level: beat % 8 === 0 ? 1 : 0.72 });
    }
  }

  // The tune sits out the first pass, except for its last four bars, which
  // lead into the second.
  const tune = pass === 1 || pass === 2 || (pass === 0 && bar >= 12) || (pass === 3 && bar >= 8);
  if (tune) {
    for (const [when, degree, length] of MELODY[bar]!) {
      if (when === beat) out.push({ part: "lead", notes: [scaleNote(a, degree)], length, level: when === 0 ? 1 : 0.85 });
    }
  }
  // The answer: a chord note or two in the gap at the end of every other bar.
  if (pass === 2 && bar % 2 === 1 && (beat === 10 || beat === 14)) {
    out.push({ part: "answer", notes: [chordNote(a, at, beat === 10 ? 4 : 5)], length: 3, level: 0.8 });
  }

  if (heat >= 2 && beat % 2 === 0) {
    out.push({ part: "shaker", notes: [], length: 1, level: beat % 4 === 2 ? 1 : 0.5 });
  }
  if (heat >= 3) {
    if (beat === 0 || beat === 8) out.push({ part: "kick", notes: [], length: 2, level: 1 });
    if (beat === 4 || beat === 12) out.push({ part: "snap", notes: [], length: 1, level: 1 });
  }
  if (heat >= 5) {
    const climb = [0, 1, 2, 3, 4, 3, 2, 1][beat % 8]!;
    out.push({ part: "run", notes: [chordNote(a, at, climb) + 12], length: 1, level: beat % 4 === 0 ? 1 : 0.6 });
  }
  return out;
}

export function secondsPerStep(a: Arrangement): number {
  return 60 / a.bpm / 4;
}
