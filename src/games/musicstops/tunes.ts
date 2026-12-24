/**
 * Music Stops' tunes. Jingle Bells (1857) and Deck the Halls (its tune is far
 * older) are in the public domain; the groove was written for the arcade.
 */

import { KOROBEINIKI, type Note, type Track } from "../../core/music.ts";

const STEPS: Record<string, number> = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };

/** "E5:1 E5:1 E5:2 -:1" -- a name and octave, then its length in beats. */
export function tune(text: string): Note[] {
  return text.trim().split(/\s+/).map((part) => {
    const [name = "", beats = "1"] = part.split(":");
    if (name === "-") return [0, Number(beats)] as const;
    const step = STEPS[name.slice(0, -1)];
    if (step === undefined) throw new Error(`Not a note: ${part}`);
    return [440 * 2 ** ((step - 9) / 12 + Number(name.slice(-1)) - 4), Number(beats)] as const;
  });
}

export const JINGLE: Track = {
  bpm: 210,
  lead: tune(`E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:0.5 E5:4
    F5:1 F5:1 F5:1.5 F5:0.5 F5:1 E5:1 E5:1 E5:0.5 E5:0.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2
    E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:0.5 E5:4
    F5:1 F5:1 F5:1.5 F5:0.5 F5:1 E5:1 E5:1 E5:0.5 E5:0.5 G5:1 G5:1 F5:1 D5:1 C5:4`),
  bass: tune(`C3:2 G3:2 C3:2 G3:2 C3:2 G3:2 C3:2 G3:2 F3:2 C3:2 C3:2 G3:2 D3:2 A3:2 G3:2 D3:2
    C3:2 G3:2 C3:2 G3:2 C3:2 G3:2 C3:2 G3:2 F3:2 C3:2 C3:2 G3:2 G3:2 D3:2 C3:4`),
};

export const DECK: Track = {
  bpm: 190,
  lead: tune(`G5:1.5 F5:0.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 C5:1 B4:1 C5:2
    G5:1.5 F5:0.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:0.5 E5:0.5 F5:0.5 D5:0.5 E5:1.5 D5:0.5 C5:1 B4:1 C5:2
    D5:1.5 E5:0.5 F5:1 D5:1 E5:1.5 F5:0.5 G5:1 D5:1 E5:0.5 F#5:0.5 G5:1 A5:0.5 B5:0.5 C6:1 B5:1 A5:1 G5:2
    G5:1.5 F5:0.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 A5:0.5 A5:0.5 A5:0.5 A5:0.5 G5:1.5 F5:0.5 E5:1 D5:1 C5:2`),
  bass: tune(`C3:2 G3:2 C3:2 G3:2 G3:2 C3:2 G3:2 C3:2 C3:2 G3:2 C3:2 G3:2 G3:2 C3:2 G3:2 C3:2
    G3:2 D3:2 C3:2 G3:2 C3:2 A3:2 D3:2 G3:2 C3:2 G3:2 C3:2 G3:2 F3:2 C3:2 G3:2 C3:2`),
};

export const GROOVE: Track = {
  bpm: 260,
  lead: tune(`A4:1 -:1 C5:1 E5:1 -:1 E5:1 D5:1 C5:1 G4:1 -:1 B4:1 D5:1 -:1 D5:1 C5:1 B4:1
    F4:1 -:1 A4:1 C5:1 -:1 C5:1 D5:1 E5:1 E5:1 -:1 D5:1 -:1 C5:1 B4:1 A4:2`),
  bass: tune(`A2:1 A3:1 A2:1 A3:1 A2:1 A3:1 A2:1 A3:1 G2:1 G3:1 G2:1 G3:1 G2:1 G3:1 G2:1 G3:1
    F2:1 F3:1 F2:1 F3:1 F2:1 F3:1 F2:1 F3:1 E2:1 E3:1 E2:1 E3:1 A2:1 A3:1 A2:2`),
};

export const tunesFor = (holiday: boolean): readonly Track[] =>
  holiday ? [JINGLE, DECK, GROOVE] : [GROOVE, KOROBEINIKI];
