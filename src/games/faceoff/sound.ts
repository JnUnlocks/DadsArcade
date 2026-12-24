/**
 * The studio: applause, a bell, a buzzer, a drumroll and a theme tune, all
 * made on the spot like the rest of the arcade's sound. It plays through the
 * arcade's own volume and mute.
 */

import type { GameHost } from "../../core/game";
import type { Track } from "../../core/music";
import { tune } from "../musicstops/tunes";

/** Written for the show: a walking bass and a tune that won't sit down. */
export const THEME: Track = {
  bpm: 168,
  lead: tune(`G4:0.5 C5:0.5 E5:0.5 G5:1 E5:0.5 G5:1 A5:0.5 G5:0.5 E5:0.5 C5:1 D5:0.5 E5:1
    F5:0.5 A5:0.5 C6:0.5 A5:1 F5:0.5 A5:1 G5:0.5 E5:0.5 C5:0.5 E5:1 D5:0.5 -:1
    G4:0.5 C5:0.5 E5:0.5 G5:1 E5:0.5 G5:1 A5:0.5 A#5:0.5 A5:0.5 G5:1 E5:0.5 C5:1
    D5:0.5 F5:0.5 A5:0.5 G5:1 F5:0.5 D5:0.5 B4:0.5 C5:1 G5:0.5 C6:1.5 -:1`),
  bass: tune(`C3:1 E3:1 G3:1 A3:1 C3:1 E3:1 G3:1 E3:1 F3:1 A3:1 C4:1 A3:1 C3:1 E3:1 G3:1 G3:1
    C3:1 E3:1 G3:1 A3:1 A#3:1 A3:1 G3:1 E3:1 D3:1 F3:1 G3:1 B3:1 C3:1 G3:1 C3:1 -:1`),
};

export type StudioSound = "ding" | "top" | "buzz" | "applause" | "aww" | "drumroll" | "whoosh" | "slap";

export class Studio {
  private claps: AudioBuffer | null = null;
  private noise: AudioBuffer | null = null;
  private live = new Set<AudioScheduledSourceNode>();

  constructor(private readonly host: GameHost) {}

  /** Cuts off whatever is still ringing, when the host leaves mid-applause. */
  stop(): void {
    for (const source of this.live) {
      try {
        source.stop();
      } catch {
        // It hadn't started, or had already finished.
      }
    }
    this.live.clear();
  }

  play(sound: StudioSound, count = 1): void {
    const studio = this.host.audioOutput?.();
    if (!studio) return;
    const { ctx, out } = studio;
    const now = ctx.currentTime + 0.01;

    const tone = (freq: number, at: number, length: number, level: number, type: OscillatorType, slideTo = freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + at);
      if (slideTo !== freq) osc.frequency.exponentialRampToValueAtTime(slideTo, now + at + length);
      gain.gain.setValueAtTime(0.0001, now + at);
      gain.gain.exponentialRampToValueAtTime(level, now + at + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + at + length);
      osc.connect(gain).connect(out);
      this.start(osc, now + at, now + at + length + 0.05);
    };
    const wash = (buffer: AudioBuffer, at: number, length: number, level: number, from: number, to: number) => {
      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      source.buffer = buffer;
      filter.type = "bandpass";
      filter.Q.value = 0.6;
      filter.frequency.setValueAtTime(from, now + at);
      filter.frequency.exponentialRampToValueAtTime(to, now + at + length);
      gain.gain.setValueAtTime(level, now + at);
      gain.gain.linearRampToValueAtTime(0, now + at + length);
      source.connect(filter).connect(gain).connect(out);
      this.start(source, now + at, now + at + length);
    };
    const bell = (freq: number, at: number, level = 0.22) => {
      tone(freq, at, 1.1, level, "sine");
      tone(freq * 2.76, at, 0.5, level * 0.4, "sine");
      tone(freq * 5.4, at, 0.2, level * 0.2, "sine");
    };

    if (sound === "ding") {
      bell(1046.5, 0);
      bell(1568, 0.09);
    } else if (sound === "top") {
      [1046.5, 1318.5, 1568, 2093].forEach((freq, i) => bell(freq, i * 0.085));
      wash(this.clapping(ctx), 0.25, 1.7, 0.5, 1500, 1200);
    } else if (sound === "applause") {
      wash(this.clapping(ctx), 0, 3.4, 0.8, 1700, 1100);
    } else if (sound === "buzz") {
      for (let i = 0; i < count; i += 1) {
        for (const freq of [98, 104, 147]) tone(freq, i * 0.26, count > 1 ? 0.22 : 0.6, 0.16, "sawtooth");
      }
    } else if (sound === "aww") {
      for (const freq of [262, 330, 392, 330.8]) tone(freq * 1.12, 0.35, 1.2, 0.055, "triangle", freq * 0.84);
    } else if (sound === "drumroll") {
      for (let i = 0; i < 46; i += 1) wash(this.hiss(ctx), i * 0.036, 0.05, 0.12 + i * 0.006, 900, 500);
      wash(this.hiss(ctx), 1.7, 0.9, 0.6, 6000, 3000);
      [523.3, 659.3, 784, 1046.5].forEach((freq) => tone(freq, 1.7, 1.1, 0.09, "sawtooth"));
    } else if (sound === "whoosh") {
      wash(this.hiss(ctx), 0, 0.4, 0.35, 300, 4000);
      tone(196, 0.3, 0.5, 0.2, "sine", 98);
    } else {
      tone(880, 0, 0.35, 0.22, "square", 660);
      tone(120, 0, 0.15, 0.4, "sine", 60);
    }
  }

  private start(source: AudioScheduledSourceNode, at: number, until: number): void {
    this.live.add(source);
    source.addEventListener("ended", () => this.live.delete(source));
    source.start(at);
    source.stop(until);
  }

  private hiss(ctx: AudioContext): AudioBuffer {
    if (this.noise) return this.noise;
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return (this.noise = buffer);
  }

  /** A room of people: hundreds of short claps, each a few milliseconds of noise. */
  private clapping(ctx: AudioContext): AudioBuffer {
    if (this.claps) return this.claps;
    const length = Math.floor(ctx.sampleRate * 3.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const clap = Math.floor(ctx.sampleRate * 0.018);
    for (let i = 0; i < 700; i += 1) {
      const at = Math.floor(Math.random() * (length - clap));
      const level = 0.15 + Math.random() * 0.35;
      for (let j = 0; j < clap; j += 1) data[at + j]! += (Math.random() * 2 - 1) * level * Math.exp((-7 * j) / clap);
    }
    return (this.claps = buffer);
  }
}
