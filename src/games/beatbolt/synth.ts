/**
 * The band. Plays a song's score into an array of samples once, so it
 * becomes an ordinary AudioBuffer that the game plays back like a recording
 * -- sample-accurate, and never retriggered by a tap. ROOFTOP RUSH's
 * arrangement is here; the other songs bring theirs (tracks/).
 *
 * It is written as plain arithmetic rather than a Web Audio graph. The first
 * version scheduled ~2,000 oscillator and filter nodes on an
 * OfflineAudioContext and took fourteen seconds to render on a desktop; this
 * does the same instruments in a fraction of a second, gives the browser a
 * breath between bars so the title card keeps moving, and runs under Node,
 * so the tests can check that the first note sounds at exactly 2.000 s.
 *
 * Also the small live sounds played on the real context: the count-in
 * click, the soft tick a tap makes, and the crowd's cheer after an echo.
 */

import { timing, type SongScore } from "./score.ts";
import {
  barMelody,
  barStart,
  BARS,
  chordOf,
  CHORD_ROOTS,
  CHORDS,
  drumBar,
  EIGHTH_MS,
  FINAL_CHORD_MS,
  sectionOf,
} from "./song.ts";

/** Low enough to keep a 68 s buffer small, high enough for the hats. */
export const RATE = 32000;
const TAU = Math.PI * 2;

/**
 * Single-cycle waveforms, built once from their harmonics and read with
 * linear interpolation: a piano note is two table reads a sample rather than
 * a dozen sines. Harmonics stop low enough that the top of any tune here
 * stays under the 16 kHz the render rate allows.
 */
const TABLE_SIZE = 2048;

function waveTable(amps: readonly number[]): Float32Array {
  const t = new Float32Array(TABLE_SIZE + 1);
  let peak = 0;
  for (let i = 0; i <= TABLE_SIZE; i++) {
    let v = 0;
    amps.forEach((a, k) => {
      v += a * Math.sin((TAU * (k + 1) * i) / TABLE_SIZE);
    });
    t[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  for (let i = 0; i <= TABLE_SIZE; i++) t[i]! /= peak;
  return t;
}

const SINE = waveTable([1]);
const PIANO_BRIGHT = waveTable([1, 0.55, 0.32, 0.22, 0.14, 0.1, 0.07, 0.05, 0.035, 0.025]);
const PIANO_SOFT = waveTable([1, 0.25, 0.06, 0.02]);
const FLUTE = waveTable([1, 0.18, 0.08, 0.03]);
const TUBA = waveTable([1, 0.6, 0.35, 0.2, 0.1, 0.05]);

/** Read a table at phase p (0-1). */
function look(tab: Float32Array, p: number): number {
  const x = p * TABLE_SIZE;
  const i = x | 0;
  const a = tab[i]!;
  return a + (tab[i + 1]! - a) * (x - i);
}

function midiHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Envelope: linear attack, hold, then an exponential fall to silence over `release`. */
function env(t: number, attack: number, hold: number, release: number): number {
  if (t < 0) return 0;
  if (t < attack) return t / attack;
  const fall = t - attack - hold;
  if (fall <= 0) return 1;
  if (fall >= release) return 0;
  return Math.exp((-6.9 * fall) / release);
}

/** Smooths the jump in a naive saw or square, so high notes don't fizz. */
function blep(p: number, dt: number): number {
  if (p < dt) {
    const x = p / dt;
    return x + x - x * x - 1;
  }
  if (p > 1 - dt) {
    const x = (p - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

function saw(p: number, dt: number): number {
  return 2 * p - 1 - blep(p, dt);
}

function square(p: number, dt: number): number {
  return (p < 0.5 ? 1 : -1) + blep(p, dt) - blep((p + 0.5) % 1, dt);
}

class Biquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;

  constructor(type: "lowpass" | "highpass" | "bandpass", freq: number, q: number, rate: number) {
    this.set(type, freq, q, rate);
  }

  set(type: "lowpass" | "highpass" | "bandpass", freq: number, q: number, rate: number): void {
    const w0 = (TAU * Math.min(freq, rate * 0.45)) / rate;
    const cos = Math.cos(w0);
    const alpha = Math.sin(w0) / (2 * q);
    const a0 = 1 + alpha;
    let b0: number;
    let b1: number;
    let b2: number;
    if (type === "lowpass") {
      b0 = (1 - cos) / 2;
      b1 = 1 - cos;
      b2 = b0;
    } else if (type === "highpass") {
      b0 = (1 + cos) / 2;
      b1 = -(1 + cos);
      b2 = b0;
    } else {
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
    }
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/** The instruments, each writing straight into the mix. Times in seconds. */
export class Band {
  readonly dry: Float32Array;
  /** What goes to the echo. */
  readonly send: Float32Array;
  private readonly rate: number;
  private seed = 12345;

  constructor(length: number, rate: number) {
    this.dry = new Float32Array(length);
    this.send = new Float32Array(length);
    this.rate = rate;
  }

  noise(): number {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return (this.seed / 0x7fffffff) * 2 - 1;
  }

  /** Sample range of a sound starting at t lasting len seconds, clipped to the song. */
  private span(t: number, len: number): [number, number] {
    const from = Math.max(0, Math.round(t * this.rate));
    return [from, Math.min(this.dry.length, from + Math.ceil(len * this.rate))];
  }

  kick(t: number): void {
    const [a, b] = this.span(t, 0.4);
    let phase = 0;
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      const f = 140 * (42 / 140) ** (Math.min(tt, 0.13) / 0.13);
      phase += f / this.rate;
      this.dry[i]! += Math.sin(TAU * phase) * 0.95 * env(tt, 0.004, 0, 0.32);
    }
  }

  noiseHit(t: number, filter: Biquad, peak: number, decay: number, shape?: (tt: number) => number): void {
    const [a, b] = this.span(t, decay + 0.02);
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      const e = shape ? shape(tt) : env(tt, 0.002, 0, decay);
      this.dry[i]! += filter.run(this.noise()) * peak * e;
    }
  }

  snare(t: number, amount = 1): void {
    this.noiseHit(t, new Biquad("bandpass", 1900, 0.8, this.rate), 0.42 * amount * 1.6, 0.16);
    const [a, b] = this.span(t, 0.1);
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      const p = (tt * 185) % 1;
      this.dry[i]! += (4 * Math.abs(p - 0.5) - 1) * 0.25 * amount * env(tt, 0.002, 0, 0.08);
    }
  }

  clap(t: number): void {
    const shape = (tt: number): number => {
      if (tt < 0.033) {
        const k = (tt % 0.011) / 0.009;
        return k < 1 ? 1 - 0.85 * k : 0.15;
      }
      return 0.8 * env(tt - 0.033, 0.0001, 0, 0.15);
    };
    this.noiseHit(t, new Biquad("bandpass", 1300, 1.2, this.rate), 0.34 * 1.8, 0.19, shape);
  }

  hat(t: number, open: boolean): void {
    this.noiseHit(t, new Biquad("highpass", 7500, 0.7, this.rate), open ? 0.09 : 0.11, open ? 0.2 : 0.035);
  }

  crash(t: number): void {
    this.noiseHit(t, new Biquad("highpass", 4200, 0.5, this.rate), 0.2, 1.8);
  }

  bass(t: number, midi: number, dur: number): void {
    const [a, b] = this.span(t, dur + 0.06);
    const f = midiHz(midi);
    const dt = f / this.rate;
    const lp = new Biquad("lowpass", 1400, 3, this.rate);
    let phase = 0;
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      if ((i - a) % 32 === 0 && tt < 0.14) lp.set("lowpass", 1400 * (520 / 1400) ** (Math.min(tt, 0.12) / 0.12), 3, this.rate);
      phase = (phase + dt) % 1;
      this.dry[i]! += lp.run(saw(phase, dt)) * 0.3 * env(tt, 0.006, Math.max(0, dur - 0.05), 0.05);
    }
  }

  lead(t: number, midi: number, dur: number, peak = 0.12): void {
    const [a, b] = this.span(t, dur + 0.1);
    const f = midiHz(midi);
    const lp = new Biquad("lowpass", 3200, 0.707, this.rate);
    let p1 = 0;
    let p2 = 0;
    const vibrato = dur > 0.3;
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      const depth = vibrato ? 7 * Math.min(1, tt / Math.min(0.35, dur)) : 0;
      const bend = 2 ** ((depth * Math.sin(TAU * 5.5 * tt)) / 1200);
      const dt1 = (f * bend * 2 ** (-4 / 1200)) / this.rate;
      const dt2 = (f * bend * 2 ** (6 / 1200)) / this.rate;
      p1 = (p1 + dt1) % 1;
      p2 = (p2 + dt2) % 1;
      const s = lp.run(square(p1, dt1) + saw(p2, dt2)) * peak * env(tt, 0.008, Math.max(0, dur - 0.06), 0.09);
      this.dry[i]! += s;
      this.send[i]! += s * 0.3;
    }
  }

  pad(t: number, chord: readonly number[], dur: number, peak = 0.03, attack = 0.22, cutoff = 1100): void {
    const [a, b] = this.span(t, dur + 0.3);
    const lp = new Biquad("lowpass", cutoff, 0.707, this.rate);
    const dts: number[] = [];
    for (const midi of chord) for (const cents of [-8, 8]) dts.push((midiHz(midi) * 2 ** (cents / 1200)) / this.rate);
    const phases = dts.map((_, k) => (k * 0.37) % 1);
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      let s = 0;
      for (let k = 0; k < dts.length; k++) {
        const dt = dts[k]!;
        const p = (phases[k]! + dt) % 1;
        phases[k] = p;
        s += saw(p, dt);
      }
      this.dry[i]! += lp.run(s) * peak * env(tt, attack, Math.max(0, dur - attack - 0.28), 0.3);
    }
  }

  stab(t: number, chord: readonly number[]): void {
    const [a, b] = this.span(t, 0.13);
    const lp = new Biquad("lowpass", 2400, 0.707, this.rate);
    const dts = chord.map((m) => midiHz(m + 12) / this.rate);
    const phases = dts.map(() => 0);
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      let s = 0;
      for (let k = 0; k < dts.length; k++) {
        const dt = dts[k]!;
        phases[k] = (phases[k]! + dt) % 1;
        s += square(phases[k]!, dt);
      }
      this.dry[i]! += lp.run(s) * 0.045 * env(tt, 0.004, 0.05, 0.06);
    }
  }

  sparkle(t: number, midi: number): void {
    const [a, b] = this.span(t, 0.2);
    const dt = midiHz(midi) / this.rate;
    let p = 0;
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      p = (p + dt) % 1;
      const s = (4 * Math.abs(p - 0.5) - 1) * 0.035 * env(tt, 0.004, 0, 0.18);
      this.dry[i]! += s;
      this.send[i]! += s;
    }
  }

  /**
   * A piano: bright for the first moment of the strike, mellowing as it
   * rings, lower notes ringing longer. `honky` detunes two strings apart by
   * that many cents, for the old upright of a ragtime parlour.
   */
  piano(t: number, midi: number, dur: number, peak = 0.12, honky = 0, send = 0.12): void {
    const ring = Math.min(1.8, Math.max(0.35, 1.3 - (midi - 60) * 0.025));
    const [a, b] = this.span(t, Math.min(dur, ring * 2.5) + 0.12);
    const f = midiHz(midi);
    const dts = honky > 0 ? [-honky, honky].map((c) => (f * 2 ** (c / 1200)) / this.rate) : [f / this.rate];
    const phases = dts.map((_, k) => k * 0.25);
    const gain = peak / dts.length;
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      const bright = Math.exp(-tt / (ring * 0.22));
      let s = 0;
      for (let k = 0; k < dts.length; k++) {
        const p = (phases[k]! + dts[k]!) % 1;
        phases[k] = p;
        const soft = look(PIANO_SOFT, p);
        s += soft + bright * (look(PIANO_BRIGHT, p) - soft);
      }
      const e = (tt < 0.003 ? tt / 0.003 : 1) * Math.exp(-tt / ring) * (tt > dur ? Math.exp(-(tt - dur) / 0.06) : 1);
      const v = s * gain * e;
      this.dry[i]! += v;
      this.send[i]! += v * send;
    }
  }

  /** A celesta: a pure bell with a quick shimmer two octaves up. */
  bell(t: number, midi: number, peak = 0.05): void {
    const [a, b] = this.span(t, 1.3);
    const dt = midiHz(midi) / this.rate;
    let p1 = 0;
    let p2 = 0;
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      p1 = (p1 + dt) % 1;
      p2 = (p2 + dt * 4) % 1;
      const v = (look(SINE, p1) * Math.exp(-tt / 0.45) + 0.3 * look(SINE, p2) * Math.exp(-tt / 0.06)) * peak * (tt < 0.002 ? tt / 0.002 : 1);
      this.dry[i]! += v;
      this.send[i]! += v * 0.5;
    }
  }

  /** A flute: breathy at the start, then a voice that sings with a slow vibrato. */
  flute(t: number, midi: number, dur: number, peak = 0.11): void {
    const [a, b] = this.span(t, dur + 0.12);
    const f = midiHz(midi);
    const lp = new Biquad("bandpass", f * 2, 1.2, this.rate);
    let p = 0;
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      const depth = dur > 0.4 ? 14 * Math.min(1, Math.max(0, tt - 0.15) / 0.3) : 0;
      const dt = (f * 2 ** ((depth * Math.sin(TAU * 5 * tt)) / 1200)) / this.rate;
      p = (p + dt) % 1;
      const breath = lp.run(this.noise()) * 0.5 * Math.exp(-tt / 0.05);
      const v = (look(FLUTE, p) + breath) * peak * env(tt, 0.045, Math.max(0, dur - 0.06), 0.1);
      this.dry[i]! += v;
      this.send[i]! += v * 0.35;
    }
  }

  /** A brass voice: two saws, the filter opening as the note speaks. */
  brass(t: number, midi: number, dur: number, peak = 0.1, send = 0.18): void {
    const [a, b] = this.span(t, dur + 0.1);
    const f = midiHz(midi);
    const lp = new Biquad("lowpass", f * 2, 0.9, this.rate);
    let p1 = 0;
    let p2 = 0.4;
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      if ((i - a) % 32 === 0) {
        const open = tt < 0.05 ? tt / 0.05 : 0.6 + 0.4 * Math.exp(-(tt - 0.05) / 0.15);
        lp.set("lowpass", f * (1.4 + 5 * open), 0.9, this.rate);
      }
      const depth = dur > 0.35 ? 9 * Math.min(1, Math.max(0, tt - 0.2) / 0.25) : 0;
      const bend = 2 ** ((depth * Math.sin(TAU * 5.5 * tt)) / 1200);
      const dt1 = (f * bend * 2 ** (-5 / 1200)) / this.rate;
      const dt2 = (f * bend * 2 ** (5 / 1200)) / this.rate;
      p1 = (p1 + dt1) % 1;
      p2 = (p2 + dt2) % 1;
      const v = lp.run(saw(p1, dt1) + saw(p2, dt2)) * peak * env(tt, 0.025, Math.max(0, dur - 0.05), 0.07);
      this.dry[i]! += v;
      this.send[i]! += v * send;
    }
  }

  /** A tuba: round and low, for the oom of an oom-pah. */
  tuba(t: number, midi: number, dur: number, peak = 0.3): void {
    const [a, b] = this.span(t, dur + 0.08);
    const dt = midiHz(midi) / this.rate;
    const lp = new Biquad("lowpass", 650, 0.8, this.rate);
    let p = 0;
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      p = (p + dt) % 1;
      const swell = tt < 0.02 ? tt / 0.02 : 0.75 + 0.25 * Math.exp(-(tt - 0.02) / 0.08);
      this.dry[i]! += lp.run(look(TUBA, p)) * peak * swell * env(tt, 0.001, Math.max(0, dur - 0.04), 0.06);
    }
  }

  /** A soft round bass for the ballad: almost a sine. */
  softBass(t: number, midi: number, dur: number, peak = 0.32): void {
    const [a, b] = this.span(t, dur + 0.1);
    const dt = midiHz(midi) / this.rate;
    let p = 0;
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      p = (p + dt) % 1;
      this.dry[i]! += look(FLUTE, p) * peak * env(tt, 0.01, Math.max(0, dur - 0.08), 0.1);
    }
  }

  /** A timpani stroke: a drum that has a note. */
  timpani(t: number, midi: number, peak = 0.35): void {
    const [a, b] = this.span(t, 1.1);
    const f = midiHz(midi);
    const lp = new Biquad("lowpass", 900, 0.7, this.rate);
    let p = 0;
    for (let i = a; i < b; i++) {
      const tt = (i - a) / this.rate;
      p = (p + (f * (1 + 0.06 * Math.exp(-tt / 0.04))) / this.rate) % 1;
      const thud = lp.run(this.noise()) * Math.exp(-tt / 0.03) * 0.8;
      this.dry[i]! += (look(SINE, p) + 0.3 * look(SINE, (p * 1.5) % 1) + thud) * peak * env(tt, 0.002, 0, 0.9);
    }
  }

  /** A brush swept across a snare: the shuffle under a ballad or a rag. */
  brush(t: number, amount = 1): void {
    this.noiseHit(t, new Biquad("bandpass", 3800, 0.6, this.rate), 0.16 * amount, 0.09);
  }

  /** The echo, darkening each time round, then a soft limiter. */
  finish(delayMs = EIGHTH_MS * 1.5, feedback = 0.28): Float32Array {
    const out = this.dry;
    const d = Math.round((delayMs / 1000) * this.rate);
    const wet = new Float32Array(out.length);
    const k = 1 - Math.exp((-TAU * 2400) / this.rate);
    let lp = 0;
    for (let i = 0; i < out.length; i++) {
      const v = i >= d ? this.send[i - d]! + feedback * wet[i - d]! : 0;
      lp += k * (v - lp);
      wet[i] = lp;
      out[i]! += lp;
    }
    let peak = 0;
    for (let i = 0; i < out.length; i++) {
      const v = Math.tanh(out[i]! * 1.5);
      out[i] = v;
      if (Math.abs(v) > peak) peak = Math.abs(v);
    }
    if (peak > 0) {
      const gain = 0.78 / peak;
      for (let i = 0; i < out.length; i++) out[i]! *= gain;
    }
    return out;
  }
}

/**
 * How a song is played: a list of jobs, one or more per bar, in time order,
 * each writing its bar into the band. Rendering runs them a few at a time so
 * the page keeps drawing.
 */
export interface Arrangement {
  jobs(band: Band, score: SongScore): (() => void)[];
  /** The echo's delay and feedback; ROOFTOP RUSH's dotted eighth by default. */
  echo?: (score: SongScore) => { delayMs: number; feedback: number };
}

/** ROOFTOP RUSH's arrangement. */
function arrangeRooftop(band: Band): (() => void)[] {
  const jobs: (() => void)[] = [];
  const eighth = EIGHTH_MS / 1000;
  for (let bar = 0; bar < BARS; bar++) {
    jobs.push(() => {
      const t0 = barStart(bar) / 1000;
      const section = sectionOf(bar);
      const chord = CHORDS[chordOf(bar)]!;
      const root = CHORD_ROOTS[chordOf(bar)]!;
      const drums = drumBar(bar);

      for (const e of drums.kick) band.kick(t0 + e * eighth);
      for (const e of drums.snare) band.snare(t0 + e * eighth);
      for (const e of drums.clap) band.clap(t0 + e * eighth);
      for (const e of drums.hat) band.hat(t0 + e * eighth, false);
      for (const e of drums.openHat) band.hat(t0 + e * eighth, true);
      for (const s of drums.roll) band.snare(t0 + (s * eighth) / 2, 0.45 + s / 30);
      if (bar === 10 || bar === 20 || bar === 26) band.crash(t0);

      const barLen = eighth * 8;
      switch (section) {
        case "intro":
          if (bar >= 2) for (const e of [0, 2, 4, 6]) band.bass(t0 + e * eighth, root, eighth * 1.8);
          for (let e = 0; e < 8; e++) band.sparkle(t0 + e * eighth, chord[e % 3]! + 24);
          break;
        case "verse":
          [0, 0, 12, 0, 0, 0, 12, 0].forEach((up, e) => band.bass(t0 + e * eighth, root + up, eighth * 0.85));
          break;
        case "call":
          for (const e of [0, 2, 4, 6]) band.bass(t0 + e * eighth, root, eighth * 1.6);
          break;
        case "response":
          for (const e of [0, 4]) band.bass(t0 + e * eighth, root, eighth * 3.6);
          break;
        case "chorus":
          for (let e = 0; e < 8; e++) band.bass(t0 + e * eighth, root + (e % 2 ? 12 : 0), eighth * 0.85);
          for (const e of [1, 3, 5, 7]) band.stab(t0 + e * eighth, chord);
          break;
        case "breakdown":
          band.bass(t0, root, barLen * 0.95);
          for (let e = 0; e < 8; e += 2) band.sparkle(t0 + e * eighth, chord[(e / 2) % 3]! + 24);
          break;
        case "build":
          for (let e = 0; e < 8; e++) band.bass(t0 + e * eighth, root, eighth * 0.8);
          break;
      }
      band.pad(t0, chord, barLen, section === "breakdown" ? 0.04 : 0.028);
      for (const [e, midi, len] of barMelody(bar)) {
        band.lead(t0 + e * eighth, midi, len * eighth - 0.02, section === "breakdown" ? 0.1 : 0.12);
      }
    });
  }

  // The last chord, left to ring.
  jobs.push(() => {
    const tEnd = FINAL_CHORD_MS / 1000;
    band.kick(tEnd);
    band.crash(tEnd);
    band.bass(tEnd, 36, 1.7);
    band.pad(tEnd, [48, 52, 55, 60], 1.6, 0.045);
    for (const midi of [72, 76, 79, 84]) band.lead(tEnd, midi, 1.5, 0.06);
  });
  return jobs;
}

export const ROOFTOP_ARRANGEMENT: Arrangement = { jobs: (band) => arrangeRooftop(band) };

function finishBand(band: Band, score: SongScore, arrangement: Arrangement): Float32Array {
  const echo = arrangement.echo?.(score);
  return echo ? band.finish(echo.delayMs, echo.feedback) : band.finish();
}

/** The whole song as samples, in one go. For the tests. */
export function renderSamples(score: SongScore, arrangement: Arrangement, rate = RATE): Float32Array {
  const band = new Band(Math.ceil((timing(score).songMs / 1000) * rate), rate);
  for (const job of arrangement.jobs(band, score)) job();
  return finishBand(band, score, arrangement);
}

/** The same, a few bars at a time, so the page keeps drawing while it works. */
async function renderSamplesGently(score: SongScore, arrangement: Arrangement, rate: number): Promise<Float32Array> {
  const band = new Band(Math.ceil((timing(score).songMs / 1000) * rate), rate);
  let since = performance.now();
  for (const job of arrangement.jobs(band, score)) {
    job();
    if (performance.now() - since > 24) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      since = performance.now();
    }
  }
  return finishBand(band, score, arrangement);
}

type OfflineCtor = new (channels: number, length: number, rate: number) => OfflineAudioContext;

function toBuffer(data: Float32Array, rate: number): AudioBuffer {
  try {
    const buffer = new AudioBuffer({ length: data.length, sampleRate: rate, numberOfChannels: 1 });
    buffer.getChannelData(0).set(data);
    return buffer;
  } catch {
    // Older Safari has no AudioBuffer constructor; any context can make one.
    const w = globalThis as unknown as { OfflineAudioContext?: OfflineCtor; webkitOfflineAudioContext?: OfflineCtor };
    const Ctor = w.OfflineAudioContext ?? w.webkitOfflineAudioContext;
    if (!Ctor) throw new Error("This browser can't play Beat Bolt's music.");
    const buffer = new Ctor(1, 1, rate).createBuffer(1, data.length, rate);
    buffer.getChannelData(0).set(data);
    return buffer;
  }
}

const rendered = new Map<string, Promise<AudioBuffer>>();
/** Renders run one at a time, so picking a song doesn't double the work. */
let queue: Promise<unknown> = Promise.resolve();

/** A song as a buffer. Made on first call and kept; a failure can be retried. */
export function renderSong(score: SongScore, arrangement: Arrangement): Promise<AudioBuffer> {
  let p = rendered.get(score.id);
  if (!p) {
    p = queue
      .catch(() => undefined)
      .then(() => renderSamplesGently(score, arrangement, RATE))
      .then((data) => toBuffer(data, RATE));
    queue = p;
    p.catch(() => rendered.delete(score.id));
    rendered.set(score.id, p);
  }
  return p;
}

// ----- Live sounds, on the real context -----

/** A count-in click. */
export function click(ctx: AudioContext, out: AudioNode, when: number, accent: boolean): AudioScheduledSourceNode {
  const osc = ctx.createOscillator();
  osc.type = "square";
  osc.frequency.value = accent ? 1760 : 1320;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(accent ? 0.3 : 0.22, when + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
  osc.connect(g).connect(out);
  osc.start(when);
  osc.stop(when + 0.07);
  return osc;
}

const TICK_HZ = [880, 988, 1109, 1319];

/** The soft tick a tap makes: just enough to feel it landed, never a melody. */
export function tick(ctx: AudioContext, out: AudioNode, lane: number): void {
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = TICK_HZ[lane] ?? 988;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.1, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + 0.06);
}

/** A quiet "whoo!" from the crowd, on a downbeat. */
export function cheer(ctx: AudioContext, out: AudioNode, when: number): AudioScheduledSourceNode[] {
  const nodes: AudioScheduledSourceNode[] = [];
  const length = Math.floor(ctx.sampleRate * 1.4);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 0.9;
  f.frequency.setValueAtTime(700, when);
  f.frequency.linearRampToValueAtTime(1500, when + 0.5);
  f.frequency.linearRampToValueAtTime(1000, when + 1.3);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.linearRampToValueAtTime(0.16, when + 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 1.35);
  src.connect(f).connect(g).connect(out);
  src.start(when);
  src.stop(when + 1.4);
  nodes.push(src);

  const voices = ctx.createBiquadFilter();
  voices.type = "lowpass";
  voices.frequency.value = 1300;
  const vg = ctx.createGain();
  vg.gain.value = 0.035;
  voices.connect(vg).connect(out);
  [310, 365, 420, 470, 540].forEach((hz, i) => {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    const start = when + i * 0.03;
    osc.frequency.setValueAtTime(hz * 0.8, start);
    osc.frequency.exponentialRampToValueAtTime(hz * 1.25, start + 0.45);
    osc.frequency.exponentialRampToValueAtTime(hz * 0.9, start + 1.0);
    const e = ctx.createGain();
    e.gain.setValueAtTime(0.0001, start);
    e.gain.linearRampToValueAtTime(1, start + 0.15);
    e.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
    osc.connect(e).connect(voices);
    osc.start(start);
    osc.stop(start + 1.2);
    nodes.push(osc);
  });
  return nodes;
}
