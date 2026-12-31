/**
 * BRICK BLAST's sound: a small band, and everything a brick can do.
 *
 * It plays through the arcade's own output (GameHost.audioOutput), so volume,
 * mute, the music switch and pausing all work as they do everywhere else. It
 * has its own instruments because the shared ones are square-wave blips, right
 * for a spaceship and tiring under a puzzle people play for an hour. These are
 * wooden bars, bells and soft pops, in a little room of their own, and they
 * are tuned to the chord being played (blastmusic.ts).
 *
 * Like the rest of the arcade it is synthesised: no audio files.
 */

import type { GameHost } from "../../core/game.ts";
import {
  ARRANGEMENTS,
  chordNote,
  comboNote,
  cuesAt,
  hz,
  LOOP_STEPS,
  scaleNote,
  secondsPerStep,
  type Arrangement,
  type Cue,
  type Voice,
} from "./blastmusic.ts";

/** How far ahead the band is scheduled, and how often that's topped up. */
const LOOKAHEAD = 0.3;
const REFILL_MS = 90;

const MUSIC_LEVEL = 0.5;

/** The instruments, on any audio context: the game's, or an offline one in a test. */
export class BlastBand {
  readonly music: GainNode;
  readonly effects: GainNode;
  private readonly bus: DynamicsCompressorNode;
  private readonly room: GainNode;
  private readonly noise: AudioBuffer;
  private readonly ctx: BaseAudioContext;

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    this.ctx = ctx;
    // Everything meets in a compressor: a five-line combo with a bomb in it is
    // a lot of notes at once, and a phone speaker crackles long before it is
    // loud.
    this.bus = ctx.createDynamicsCompressor();
    this.bus.threshold.value = -16;
    this.bus.knee.value = 12;
    this.bus.ratio.value = 5;
    this.bus.attack.value = 0.004;
    this.bus.release.value = 0.18;
    this.bus.connect(out);

    this.music = ctx.createGain();
    this.music.gain.value = MUSIC_LEVEL;
    this.music.connect(this.bus);
    this.effects = ctx.createGain();
    this.effects.gain.value = 0.9;
    this.effects.connect(this.bus);

    const seconds = 1;
    this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const hiss = this.noise.getChannelData(0);
    for (let i = 0; i < hiss.length; i += 1) hiss[i] = Math.random() * 2 - 1;

    // The room: a second and a bit of fading hiss, which is what an echo is.
    const tail = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.3), ctx.sampleRate);
    for (let side = 0; side < 2; side += 1) {
      const data = tail.getChannelData(side);
      for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3.2;
    }
    const echo = ctx.createConvolver();
    echo.buffer = tail;
    this.room = ctx.createGain();
    this.room.gain.value = 0.32;
    this.room.connect(echo).connect(this.bus);
  }

  /** Let go of the output, once what's sounding has faded. */
  close(): void {
    this.bus.disconnect();
  }

  // ----- Instruments -----

  private tone(
    to: AudioNode,
    at: number,
    type: OscillatorType,
    from: number,
    end: number,
    length: number,
    gain: number,
    attack = 0.004,
    pan = 0,
    wet = true,
  ): void {
    const { ctx } = this;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, from), at);
    if (end !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), at + length);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack + 0.02, length));
    osc.connect(env);
    this.send(env, to, pan, wet);
    osc.start(at);
    osc.stop(at + Math.max(attack + 0.02, length) + 0.03);
  }

  private hiss(
    to: AudioNode,
    at: number,
    length: number,
    type: BiquadFilterType,
    from: number,
    end: number,
    gain: number,
    pan = 0,
    wet = false,
  ): void {
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = type === "bandpass" ? 1.4 : 0.5;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, end), at + length);
    const env = ctx.createGain();
    env.gain.setValueAtTime(Math.max(0.0002, gain), at);
    env.gain.exponentialRampToValueAtTime(0.0001, at + length);
    src.connect(filter).connect(env);
    this.send(env, to, pan, wet);
    // From a different place in the hiss each time, so two aren't twins.
    src.start(at, Math.random() * 0.8);
    src.stop(at + length + 0.02);
  }

  private send(node: AudioNode, to: AudioNode, pan: number, wet: boolean): void {
    let last = node;
    // Older iPhones have no stereo panner; there it plays in the middle.
    if (pan !== 0 && typeof this.ctx.createStereoPanner === "function") {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      last = panner;
    }
    last.connect(to);
    if (wet) last.connect(this.room);
  }

  /** A wooden bar. */
  mallet(to: AudioNode, at: number, midi: number, gain: number, length = 0.42, pan = 0): void {
    const f = hz(midi);
    this.tone(to, at, "sine", f, f, length, gain, 0.003, pan);
    this.tone(to, at, "sine", f * 3.93, f * 3.93, 0.07, gain * 0.32, 0.002, pan, false);
    this.tone(to, at, "triangle", f, f, length * 0.4, gain * 0.28, 0.003, pan, false);
  }

  /** A small bell. */
  bell(to: AudioNode, at: number, midi: number, gain: number, length = 0.9, pan = 0): void {
    const f = hz(midi);
    this.tone(to, at, "sine", f, f, length, gain, 0.003, pan);
    this.tone(to, at, "sine", f * 2.01, f * 2.01, length * 0.6, gain * 0.36, 0.003, pan);
    this.tone(to, at, "sine", f * 4.2, f * 4.2, length * 0.25, gain * 0.14, 0.002, pan, false);
  }

  private voice(voice: Voice, to: AudioNode, at: number, midi: number, gain: number, length: number): void {
    const f = hz(midi);
    if (voice === "mallet") this.mallet(to, at, midi, gain, Math.max(0.3, length));
    else if (voice === "bell") this.bell(to, at, midi, gain * 0.8, Math.max(0.6, length * 1.5));
    else if (voice === "flute") {
      this.tone(to, at, "sine", f, f, Math.max(0.24, length), gain * 0.95, 0.045);
      this.tone(to, at, "triangle", f, f, Math.max(0.2, length * 0.9), gain * 0.22, 0.06);
    } else {
      this.tone(to, at, "triangle", f, f, Math.max(0.26, length * 0.8), gain, 0.004);
      this.tone(to, at, "sine", f * 2, f * 2, 0.16, gain * 0.3, 0.003);
    }
  }

  // ----- The band -----

  play(a: Arrangement, cue: Cue, at: number, step: number): void {
    const length = cue.length * step;
    const to = this.music;
    const [note] = cue.notes;
    switch (cue.part) {
      case "lead":
        this.voice(a.lead, to, at, note! + 12, 0.17 * cue.level, length);
        break;
      case "answer":
        this.voice(a.answer, to, at, note!, 0.1 * cue.level, length);
        break;
      case "arp":
        this.mallet(to, at, note!, 0.075 * cue.level, 0.34, 0.25);
        break;
      case "bass":
        this.tone(to, at, "sine", hz(note!), hz(note!), length * 0.95, 0.26 * cue.level, 0.012, 0, false);
        // An octave up as well: a phone can't play the real one, and the ear
        // fills it in from this.
        this.tone(to, at, "triangle", hz(note! + 12), hz(note! + 12), length * 0.7, 0.1 * cue.level, 0.01, 0, false);
        break;
      case "pad":
        cue.notes.forEach((n, i) => {
          this.tone(to, at, "triangle", hz(n), hz(n), length * 1.08, 0.03 * cue.level, 0.4, (i - 1) * 0.5);
        });
        break;
      case "run":
        this.bell(to, at, note!, 0.04 * cue.level, 0.22, -0.3);
        break;
      case "kick":
        this.tone(to, at, "sine", 130, 46, 0.2, 0.42 * cue.level, 0.003, 0, false);
        break;
      case "snap":
        this.hiss(to, at, 0.09, "bandpass", 1900, 1500, 0.24 * cue.level, 0, true);
        break;
      case "shaker":
        this.hiss(to, at, 0.045, "highpass", 6500, 7500, 0.055 * cue.level, 0.2);
        break;
    }
  }

  // ----- What a brick can do -----

  pick(at: number, a: Arrangement, step: number): void {
    const f = hz(chordNote(a, step, 2));
    this.tone(this.effects, at, "sine", f * 0.7, f, 0.09, 0.15, 0.004);
  }

  turn(at: number, a: Arrangement, step: number, turned: number): void {
    this.mallet(this.effects, at, chordNote(a, step, 1 + (turned % 4)), 0.13, 0.16);
    this.hiss(this.effects, at, 0.03, "bandpass", 2600, 1800, 0.07);
  }

  /** Let go where it doesn't fit: it slides back, which is no telling-off. */
  back(at: number): void {
    this.tone(this.effects, at, "sine", 380, 210, 0.16, 0.13, 0.006);
  }

  /** A piece going down: a knock on wood, heavier for a bigger one. */
  drop(at: number, a: Arrangement, step: number, squares: number, pan: number): void {
    const to = this.effects;
    this.tone(to, at, "sine", 190 - squares * 8, 72, 0.11, 0.24 + squares * 0.012, 0.002, pan, false);
    this.hiss(to, at, 0.035, "bandpass", 1500, 700, 0.2, pan);
    this.mallet(to, at + 0.008, chordNote(a, step, squares <= 2 ? 3 : squares <= 4 ? 1 : 0), 0.15, 0.3, pan);
  }

  /** Lines going: the bricks crunch, and the combo's notes run up. */
  clear(at: number, a: Arrangement, lines: number, combo: number): void {
    const to = this.effects;
    const tier = Math.min(4, lines);
    this.tone(to, at, "sine", 150, 48, 0.2, 0.26 + tier * 0.05, 0.003, 0, false);
    // Bricks breaking, spread from left to right like the wave on screen.
    const grains = 6 + tier * 3;
    for (let i = 0; i < grains; i += 1) {
      const when = at + (i / grains) * (0.16 + tier * 0.03) + Math.random() * 0.012;
      const pitch = 1400 + Math.random() * 3200;
      this.hiss(to, when, 0.05 + Math.random() * 0.04, "bandpass", pitch, pitch * 0.6, 0.17, (i / grains) * 1.4 - 0.7, i % 3 === 0);
    }
    const notes = 2 + tier;
    for (let i = 0; i < notes; i += 1) {
      const when = at + 0.03 + i * 0.062;
      const midi = comboNote(a, combo, i);
      this.mallet(to, when, midi, 0.2, 0.4, (i / notes) * 0.8 - 0.4);
      this.bell(to, when, midi + 12, 0.075, 0.6 + tier * 0.12, (i / notes) * 0.8 - 0.4);
    }
    // Two lines or more at once end on a chord held under the run.
    if (tier >= 2) {
      const when = at + 0.03 + notes * 0.062;
      for (const i of [0, 2, 4]) this.bell(to, when, comboNote(a, combo, notes - 1 + i), 0.06 + tier * 0.012, 1.1);
    }
  }

  bomb(at: number): void {
    const to = this.effects;
    // Round and friendly: a big drum and a puff, nothing sharp.
    this.tone(to, at, "sine", 120, 34, 0.5, 0.5, 0.004);
    this.tone(to, at, "triangle", 210, 60, 0.24, 0.16, 0.003, 0, false);
    this.hiss(to, at, 0.5, "lowpass", 1300, 90, 0.36, 0, true);
  }

  bolt(at: number): void {
    const to = this.effects;
    for (let i = 0; i < 5; i += 1) {
      this.tone(to, at + i * 0.028, "triangle", 500 + i * 330, 1500 + i * 420, 0.07, 0.1, 0.002, i * 0.4 - 0.8);
    }
    this.hiss(to, at, 0.2, "highpass", 3000, 7000, 0.12, 0, true);
  }

  star(at: number, a: Arrangement): void {
    for (let i = 0; i < 6; i += 1) this.bell(this.effects, at + i * 0.045, comboNote(a, 4, i) + 12, 0.075, 0.7, i * 0.3 - 0.75);
  }

  /** The whole board empty: the biggest thing that can happen. */
  allClear(at: number, a: Arrangement): void {
    const to = this.effects;
    for (let i = 0; i < 12; i += 1) {
      this.bell(to, at + i * 0.055, comboNote(a, 1, i), 0.11, 1, i * 0.14 - 0.8);
    }
    for (const i of [0, 2, 4, 7]) this.bell(to, at + 0.7, scaleNote(a, i), 0.13, 2);
    this.hiss(to, at + 0.62, 0.9, "highpass", 5000, 8000, 0.09, 0, true);
  }

  level(at: number, a: Arrangement): void {
    [0, 2, 4, 7].forEach((d, i) => this.mallet(this.effects, at + i * 0.085, scaleNote(a, d), 0.19, 0.5));
    this.bell(this.effects, at + 0.34, scaleNote(a, 9), 0.09, 1.1);
  }

  /** Arriving in a new world: a breath in, and its home chord. */
  world(at: number, a: Arrangement): void {
    const to = this.effects;
    this.hiss(to, at, 0.75, "bandpass", 400, 5200, 0.13, 0, true);
    [0, 2, 4, 7, 9, 11].forEach((d, i) => this.bell(to, at + 0.4 + i * 0.07, scaleNote(a, d), 0.11, 1.5, i * 0.3 - 0.75));
  }

  /** Three new pieces popping up. */
  deal(at: number, a: Arrangement, step: number): void {
    for (let i = 0; i < 3; i += 1) {
      const f = hz(chordNote(a, step, i));
      this.tone(this.effects, at + i * 0.075, "sine", f * 0.75, f * 1.02, 0.09, 0.11, 0.005, i * 0.6 - 0.6);
    }
  }

  best(at: number, a: Arrangement): void {
    const to = this.effects;
    [[0, 4], [0.12, 4], [0.24, 4], [0.36, 7], [0.6, 6], [0.72, 7]].forEach(([when, d]) => {
      this.mallet(to, at + when!, scaleNote(a, d!), 0.2, 0.45);
      this.bell(to, at + when!, scaleNote(a, d! + 2), 0.07, 0.7);
    });
  }

  /** No more moves: a lullaby, not a crash. */
  end(at: number, a: Arrangement): void {
    const to = this.effects;
    [7, 5, 4, 2, 0].forEach((d, i) => this.mallet(to, at + i * 0.21, scaleNote(a, d), 0.18 - i * 0.012, 0.75));
    for (const d of [-7, 0, 2, 4]) this.bell(to, at + 1.12, scaleNote(a, d), 0.1, 2.2);
  }
}

/** The band in a running game: keeps it scheduled, and in step with the rest of the arcade. */
export class BlastSound {
  private readonly host: GameHost;
  private readonly ctx: AudioContext | null = null;
  private readonly band: BlastBand | null = null;
  private arrangement: Arrangement;
  private timer: ReturnType<typeof setInterval> | null = null;
  private heat = 0;
  private step = 0;
  /** When `step` is due. */
  private due = 0;
  /** The step last heard, for effects that want the chord playing now. */
  private queued: Array<{ step: number; at: number }> = [];
  private heard = 0;

  /** Made from inside the tap that starts the game, so audio can be unlocked. */
  constructor(host: GameHost, world: number) {
    this.host = host;
    this.arrangement = ARRANGEMENTS[world % ARRANGEMENTS.length]!;
    const output = host.audioOutput?.() ?? null;
    if (!output) return;
    this.ctx = output.ctx;
    this.band = new BlastBand(output.ctx, output.out);
  }

  // ----- Music -----

  start(): void {
    if (!this.ctx || this.timer !== null) return;
    this.due = this.ctx.currentTime + 0.1;
    this.pump();
    this.timer = setInterval(() => this.pump(), REFILL_MS);
  }

  /** Stop the band. What has been scheduled is faded out, not cut. */
  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    if (this.ctx && this.band) this.band.music.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
  }

  destroy(): void {
    this.stop();
    const { band } = this;
    // Long enough for the last chord to ring out behind the results.
    if (band) setTimeout(() => band.close(), 3500);
  }

  setHeat(combo: number): void {
    this.heat = combo;
  }

  private pump(): void {
    const { ctx, band } = this;
    if (!ctx || !band || ctx.state !== "running") return;
    const { settings } = this.host;
    const on = settings.music && !settings.muted;
    // Late -- the tab was asleep, or the game was paused: pick up from now
    // rather than playing everything that was missed at once.
    if (this.due < ctx.currentTime) this.due = ctx.currentTime + 0.03;
    const length = secondsPerStep(this.arrangement);
    while (this.due < ctx.currentTime + LOOKAHEAD) {
      if (on) for (const cue of cuesAt(this.arrangement, this.step, this.heat)) band.play(this.arrangement, cue, this.due, length);
      this.queued.push({ step: this.step, at: this.due });
      this.step = (this.step + 1) % LOOP_STEPS;
      this.due += length;
    }
  }

  // ----- Effects -----

  private fx(play: (band: BlastBand, at: number, a: Arrangement, step: number) => void): void {
    const { ctx, band } = this;
    if (!ctx || !band || ctx.state !== "running" || this.host.settings.muted) return;
    while (this.queued.length > 0 && this.queued[0]!.at <= ctx.currentTime) this.heard = this.queued.shift()!.step;
    play(band, ctx.currentTime + 0.005, this.arrangement, this.heard);
  }

  /** Lean the music back for a moment, so a big sound has room. */
  private duck(seconds: number): void {
    if (!this.ctx || !this.band || this.timer === null) return;
    const { gain } = this.band.music;
    const now = this.ctx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(MUSIC_LEVEL * 0.4, now, 0.02);
    gain.setTargetAtTime(MUSIC_LEVEL, now + seconds, 0.25);
  }

  pick(): void {
    this.fx((b, at, a, step) => b.pick(at, a, step));
  }

  turn(turned: number): void {
    this.fx((b, at, a, step) => b.turn(at, a, step, turned));
  }

  back(): void {
    this.fx((b, at) => b.back(at));
  }

  /** `across` is where on the board, 0 to 1. */
  drop(squares: number, across: number): void {
    this.fx((b, at, a, step) => b.drop(at, a, step, squares, across * 1.2 - 0.6));
  }

  clear(lines: number, combo: number): void {
    if (lines >= 2 || combo >= 3) this.duck(0.35);
    this.fx((b, at, a) => b.clear(at, a, lines, combo));
  }

  bomb(): void {
    this.duck(0.4);
    this.fx((b, at) => b.bomb(at + 0.04));
  }

  bolt(): void {
    this.fx((b, at) => b.bolt(at + 0.04));
  }

  star(): void {
    this.fx((b, at, a) => b.star(at + 0.1, a));
  }

  allClear(): void {
    this.duck(1.4);
    this.fx((b, at, a) => b.allClear(at + 0.12, a));
  }

  level(): void {
    this.fx((b, at, a) => b.level(at + 0.32, a));
  }

  /** Change to another world's version of the tune, from its beginning. */
  world(world: number): void {
    this.arrangement = ARRANGEMENTS[world % ARRANGEMENTS.length]!;
    this.step = 0;
    this.duck(1.1);
    this.fx((b, at, a) => b.world(at + 0.2, a));
  }

  deal(): void {
    this.fx((b, at, a, step) => b.deal(at + 0.12, a, step));
  }

  best(): void {
    this.duck(0.9);
    this.fx((b, at, a) => b.best(at + 0.3, a));
  }

  end(): void {
    this.stop();
    this.fx((b, at, a) => b.end(at + 0.15, a));
  }
}
