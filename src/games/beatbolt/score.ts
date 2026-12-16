/**
 * What a Beat Bolt song is, written as data.
 *
 * The arcade has no audio files (see README), so every song is a score
 * rather than a recording: synth.ts plays it into an AudioBuffer once, and
 * chart.ts cuts the note charts from the same score. That shared source is
 * what keeps every note on the screen on a note you can hear.
 *
 * A bar is eight slots on a grid. For most songs a slot is an eighth note;
 * for The Entertainer, written in sixteenths, it is a sixteenth, and the
 * song's `bpm` is set so a slot lasts as long as it should. Each song's tempo
 * is chosen so a slot is a whole number of milliseconds, which keeps every
 * note time exact and lets the Crowd Echo find its beats with `%`.
 *
 * The audio opens with four beats of silence for the count-in clicks, the
 * music starts on the fifth, runs `bars` bars, and a final chord lands after
 * the last bar and rings for two seconds.
 *
 * Nothing in here touches Web Audio, so the tests can read it.
 */

/** A note on the bar's grid: [slot 0-7, MIDI pitch, length in slots]. */
export type GridNote = readonly [number, number, number];

/** A melody note in absolute time. */
export interface MelodyNote {
  ms: number;
  midi: number;
  lenMs: number;
  bar: number;
  /** Position in the bar, 0-7. */
  eighth: number;
}

export type Section = "intro" | "verse" | "call" | "response" | "chorus" | "breakdown" | "build";

/** Drum hits in a bar, as slot positions. */
export interface DrumBar {
  kick: readonly number[];
  snare: readonly number[];
  clap: readonly number[];
  hat: readonly number[];
  openHat: readonly number[];
  /** Half-slot snare roll positions (0-15), for the bar before a drop. */
  roll: readonly number[];
}

/** A bar's harmony: the chord's notes, and the bass's root. */
export interface Chord {
  notes: readonly number[];
  root: number;
}

/** The Crowd Echo moments: a bar to watch, then the bar to play back. */
export interface EchoWindow {
  previewMs: number;
  responseMs: number;
  lengthMs: number;
}

export interface SongScore {
  /** Stable: part of every personal-best key. Never rename one that's live. */
  id: string;
  title: string;
  /** A few words for the song picker: "Synth-pop", "Ragtime piano". */
  style: string;
  /** Who wrote it, for the picker. */
  credit: string;
  /** Beats a minute, four beats (eight slots) to the bar. */
  bpm: number;
  bars: number;
  melody(bar: number): readonly GridNote[];
  section(bar: number): Section;
  drums(bar: number): DrumBar;
  chord(bar: number): Chord;
  /** Bars whose melody is a Crowd Echo call; the bar after each is the answer. */
  echoBars: readonly number[];
  /** The final chord's top note, which is the chart's last note. */
  finalMidi: number;
  /** Note heads in each chart: an exact count, checked by the tests. */
  heads: Readonly<Record<"easy" | "normal" | "expert", number>>;
}

/** Everything about a song's clock, worked out once. */
export interface Timing {
  beatMs: number;
  /** One grid slot. */
  eighthMs: number;
  barMs: number;
  /** Where bar 0 starts: after four beats left for the count-in. */
  musicStartMs: number;
  /** The last chord's downbeat. */
  finalChordMs: number;
  /** The end of the audio. */
  songMs: number;
}

const timings = new WeakMap<SongScore, Timing>();

export function timing(score: SongScore): Timing {
  let t = timings.get(score);
  if (!t) {
    const beatMs = 60_000 / score.bpm;
    const barMs = beatMs * 4;
    const musicStartMs = beatMs * 4;
    const finalChordMs = musicStartMs + score.bars * barMs;
    t = { beatMs, eighthMs: beatMs / 2, barMs, musicStartMs, finalChordMs, songMs: finalChordMs + 2000 };
    timings.set(score, t);
  }
  return t;
}

export function barStart(score: SongScore, bar: number): number {
  const t = timing(score);
  return t.musicStartMs + bar * t.barMs;
}

/** Every melody note of the song, in time order, ending on the final chord's top note. */
export function melodyOf(score: SongScore): MelodyNote[] {
  const { eighthMs, finalChordMs } = timing(score);
  const out: MelodyNote[] = [];
  for (let bar = 0; bar < score.bars; bar++) {
    for (const [eighth, midi, len] of score.melody(bar)) {
      out.push({ ms: barStart(score, bar) + eighth * eighthMs, midi, lenMs: len * eighthMs, bar, eighth });
    }
  }
  out.push({ ms: finalChordMs, midi: score.finalMidi, lenMs: 2000, bar: score.bars, eighth: 0 });
  return out;
}

export function echoesOf(score: SongScore): EchoWindow[] {
  const { barMs } = timing(score);
  return score.echoBars.map((bar) => ({
    previewMs: barStart(score, bar),
    responseMs: barStart(score, bar + 1),
    lengthMs: barMs,
  }));
}

/** "1:08" */
export function lengthLabel(score: SongScore): string {
  const s = Math.round(timing(score).songMs / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Sections by bar, from a list of [first bar, section] runs. */
export function sectionsFrom(runs: readonly (readonly [number, Section])[]): (bar: number) => Section {
  return (bar) => {
    let found: Section = runs[0]![1];
    for (const [from, section] of runs) if (bar >= from) found = section;
    return found;
  };
}

/** A melody moved by `semitones`. */
export function shift(notes: readonly GridNote[], semitones: number): GridNote[] {
  return notes.map(([e, midi, len]) => [e, midi + semitones, len] as const);
}

export const NO_DRUMS: DrumBar = { kick: [], snare: [], clap: [], hat: [], openHat: [], roll: [] };

export function drums(parts: Partial<DrumBar>): DrumBar {
  return { ...NO_DRUMS, ...parts };
}
