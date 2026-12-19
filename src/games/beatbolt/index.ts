/**
 * BEAT BOLT -- the arcade's first rhythm game.
 *
 * Four neon lanes on a city rooftop. Notes fall to a line; tap in the lane
 * as they meet it, hold the long ones, and on Expert play pairs with both
 * thumbs. A miss never ends the song: Riley can finish every one, and the
 * score is there for whoever wants to chase 1,000,000.
 *
 * Four songs (songs.ts), and a Daily Challenge (daily.ts): one song with one
 * twist, the same for everyone today, on its own board.
 *
 * The clock is the song. Each is rendered once into an AudioBuffer
 * (synth.ts) and started on the AudioContext a moment ahead; from then on
 * every note's position, every tap's grade and every overdue miss is worked
 * out from the context's time, never from counting frames. A slow frame can
 * draw late, but it can't judge late.
 *
 * Rules: judge.ts. Charts: chart.ts. The song: song.ts. Drawing: render.ts.
 */

import type { GameHost, GameInstance, GameModule, HudState, RunSummary, StartOptions } from "../../core/game.ts";
import type { InputSnapshot } from "../../core/input.ts";
import { markDailyDone, markDailySeen } from "../../core/storage.ts";
import {
  DIFFICULTIES,
  echoPreview,
  echoResponseNotes,
  practiceChart,
  TRAVEL_MS,
  type ChartNote,
  type Difficulty,
  type PracticeChart,
} from "./chart.ts";
import { dailyFor, moveLanes, TURBO_TRAVEL, TWISTS, type DailyChallenge } from "./daily.ts";
import { echoPassed, Judge, starsFor, WINDOWS, type Grade, type RunResult } from "./judge.ts";
import {
  adoptGuestBests,
  bestKey,
  calibrate,
  CALIBRATION_CLICKS,
  dailyBest,
  lessonsFor,
  loadSave,
  needsPractice,
  OFFSET_LIMIT_MS,
  recordBest,
  recordDaily,
  tendency,
  writeSave,
  type BeatBoltSave,
} from "./progress.ts";
import type { EchoWindow } from "./score.ts";
import { loadAudio, loadChart, SONGS, type SongEntry } from "./songs.ts";
import { neonOverdrive } from "./tracks/neonOverdrive.ts";
import { bootsBass } from "./tracks/bootsBass.ts";
import { cheer, click, tick } from "./synth.ts";
import {
  computeLayout,
  drawBackdrop,
  drawBeatBoltIcon,
  drawCap,
  drawCaption,
  drawEchoLights,
  drawHud,
  drawLive,
  drawRails,
  drawSparks,
  drawText,
  drawTrail,
  laneAt,
  laneCenter,
  LANE_COLORS,
  LOGO_SVG,
  scrimBox,
  SIGN_COUNT,
  type Layout,
} from "./render.ts";
import { previewTrack } from "./preview.ts";
import "./beatbolt.css";

const GAME_ID = "beat-bolt";
// Keep the daily rotation stable across app versions. Only offer the
// recording in free play when its original untrimmed MP3 is bundled.
const recordings = import.meta.glob<string>("./tracks/*.mp3", {
  eager: true, query: "?url", import: "default",
});
const neonUrl = recordings["./tracks/neon-overdrive.mp3"];
const bootsUrl = recordings["./tracks/boots-bass.mp3"];
const library = [
  ...(bootsUrl ? [bootsBass(bootsUrl)] : []),
  ...(neonUrl ? [neonOverdrive(neonUrl)] : []),
  ...SONGS,
];
function songById(id: string | undefined): SongEntry {
  return library.find(song => song.id === id) ?? SONGS[0]!;
}

export const NORMAL_BOARD = "rooftop-rush-normal";
export const EXPERT_BOARD = "rooftop-rush-expert";
const BOARDS: Readonly<Record<Difficulty, string | undefined>> = {
  easy: undefined,
  normal: NORMAL_BOARD,
  expert: EXPERT_BOARD,
};

/** The beat of practice and calibration, which have no song of their own. */
const CLICK_MS = 500;
/** Practice's clock: a bar of four clicks, starting from the top. */
const CLICK_CLOCK: SongClock = { beatMs: CLICK_MS, barMs: CLICK_MS * 4, musicStartMs: 0 };

/** How far ahead of "now" a source is started, so its first sample is on time. */
const LEAD_S = 0.12;
/** The count-in, on resume as at the start: four clicks, one a beat. */
const COUNT_IN_BEATS = 4;
/** Keyboard lanes, left to right. */
const KEY_LANES: Readonly<Record<string, number>> = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 };
/** Combo that lights each of the first four rooftop signs. */
const SIGN_COMBOS = [10, 25, 50, 100];

const DIFF_INFO: Readonly<Record<Difficulty, { label: string; what: string }>> = {
  easy: { label: "EASY", what: "taps and long holds" },
  normal: { label: "NORMAL", what: "holds over holds" },
  expert: { label: "EXPERT", what: "fast taps, holds and pairs" },
};

const GRADE_STYLE: Readonly<Record<Grade, { text: string; color: string }>> = {
  perfect: { text: "PERFECT", color: "#ffd84d" },
  good: { text: "GOOD", color: "#5ef3ff" },
  close: { text: "CLOSE", color: "#d0a8ff" },
  miss: { text: "MISS", color: "#9aa3c7" },
};

/** What a run plays: a song, and the day's challenge if it's the daily. */
interface RunMode {
  songId: string;
  daily: DailyChallenge | null;
}

/** The last run, so RETRY plays it again: the same song, the same daily. */
let lastRun: RunMode | null = null;

/** Player 1's run, waiting for Player 2 to play the same chart. */
interface PassPlay extends RunMode {
  difficulty: Difficulty;
  p1Name: string;
  p1: RunResult;
}
let passPlay: PassPlay | null = null;

/** A song's beat and bars, which the count-in, the lights and the cheer follow. */
interface SongClock {
  beatMs: number;
  barMs: number;
  musicStartMs: number;
}

interface Bus {
  ctx: AudioContext;
  song: GainNode;
  fx: GainNode;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function button(label: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = el("button", cls, label);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

function fmt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

function starText(stars: number): string {
  return "★".repeat(stars) + "☆".repeat(3 - stars);
}

function outputLatencyMs(ctx: AudioContext): number {
  const lat = (ctx as AudioContext & { outputLatency?: number }).outputLatency;
  return typeof lat === "number" && Number.isFinite(lat) ? Math.max(0, Math.min(300, lat * 1000)) : 0;
}

/**
 * The context's clock, smoothed. currentTime moves in chunks (a few ms in
 * Chrome, more in Safari); between chunks this carries it forward on the
 * performance clock, a little at most, and never lets it run backwards.
 */
class AudioClock {
  private readonly ctx: AudioContext;
  private lastCt = -1;
  private lastPerf = 0;
  private mono = 0;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
  }

  now(): number {
    const ct = this.ctx.currentTime;
    const p = performance.now();
    if (ct !== this.lastCt) {
      this.lastCt = ct;
      this.lastPerf = p;
    }
    const carry = this.ctx.state === "running" ? Math.min(0.04, (p - this.lastPerf) / 1000) : 0;
    this.mono = Math.max(this.mono, ct + carry);
    return this.mono;
  }
}

type Who = { pointer: number } | { key: string };

/** One play of a chart: the song (or practice clicks), the judge, the fingers down. */
class Session {
  readonly kind: "song" | "practice";
  readonly difficulty: Difficulty;
  readonly chart: readonly ChartNote[];
  readonly judge: Judge;
  readonly travel: number;
  readonly endMs: number;
  /** The song's beat: count-in clicks, the lights, the cheer's downbeat. */
  readonly beat: SongClock;
  private readonly bus: Bus;
  private readonly clock: AudioClock;
  private readonly buffer: AudioBuffer | null;
  /** Output latency plus the player's calibration: chart time = song time - this. */
  readonly latencyMs: number;

  /** Context time at which song time `fromMs` plays. */
  startAt = 0;
  fromMs = 0;
  /** True through a resume's count-in: the chart holds still until startAt. */
  frozen = false;
  paused = false;
  ended = false;
  private pausedAt = 0;
  private source: AudioBufferSourceNode | null = null;
  private scheduled: AudioScheduledSourceNode[] = [];

  /** Fingers and keys down, and the hold each is carrying. */
  readonly down = new Map<string, { lane: number; note: number | null }>();
  /** Holds that were down at a pause, waiting to be picked back up. */
  readonly regrab = new Set<number>();

  constructor(
    kind: "song" | "practice",
    difficulty: Difficulty,
    chart: readonly ChartNote[],
    endMs: number,
    bus: Bus,
    clock: AudioClock,
    buffer: AudioBuffer | null,
    offsetMs: number,
    beat: SongClock,
    travelScale = 1,
  ) {
    this.kind = kind;
    this.difficulty = difficulty;
    this.chart = chart;
    this.judge = new Judge(chart, WINDOWS[difficulty]);
    this.travel = TRAVEL_MS[difficulty] * travelScale;
    this.beat = beat;
    this.endMs = endMs;
    this.bus = bus;
    this.clock = clock;
    this.buffer = buffer;
    this.latencyMs = outputLatencyMs(bus.ctx) + offsetMs;
  }

  static key(who: Who): string {
    return "pointer" in who ? `p${who.pointer}` : `k${who.key}`;
  }

  /** Song time now, in ms from the start of the audio. */
  songMs(): number {
    const t = this.clock.now();
    if (this.frozen && t < this.startAt) return this.fromMs;
    return (t - this.startAt) * 1000 + this.fromMs;
  }

  /** Chart time now: song time less latency and calibration. */
  chartMs(): number {
    return this.songMs() - this.latencyMs;
  }

  /** Chart time an input event happened, from its own timestamp where it has one. */
  eventChartMs(e: Event): number {
    const lag = performance.now() - e.timeStamp;
    const back = Number.isFinite(lag) && lag > 0 ? Math.min(lag, 50) : 0;
    return this.chartMs() - back;
  }

  /** Context time a song time plays at. */
  ctxTimeOf(songMs: number): number {
    return this.startAt + (songMs - this.fromMs) / 1000;
  }

  /** Start from the top, or (resume) from `fromMs` after a frozen count-in. */
  start(fromMs: number, resume: boolean): void {
    const ctx = this.bus.ctx;
    const now = ctx.currentTime;
    this.fromMs = fromMs;
    this.frozen = resume;
    const countFrom = now + LEAD_S;
    const { beatMs, barMs } = this.beat;
    this.startAt = resume ? countFrom + (COUNT_IN_BEATS * beatMs) / 1000 : countFrom;

    if (resume) {
      for (let k = 0; k < COUNT_IN_BEATS; k++) {
        this.scheduled.push(click(ctx, this.bus.fx, countFrom + (k * beatMs) / 1000, k === 0));
      }
    } else if (this.kind === "song") {
      // The song's four silent beats carry the count-in.
      for (let k = 0; k < COUNT_IN_BEATS; k++) {
        this.scheduled.push(click(ctx, this.bus.fx, this.ctxTimeOf(k * beatMs), k === 0));
      }
    }
    if (this.kind === "practice") {
      // Practice has no song: a click on every beat is the music.
      const first = Math.ceil(fromMs / beatMs) * beatMs;
      for (let b = first; b < this.endMs; b += beatMs) {
        this.scheduled.push(click(ctx, this.bus.fx, this.ctxTimeOf(b), b % barMs === 0));
      }
    }
    if (this.buffer && fromMs / 1000 < this.buffer.duration) {
      const src = ctx.createBufferSource();
      src.buffer = this.buffer;
      src.connect(this.bus.song);
      src.start(this.startAt, Math.max(0, fromMs / 1000));
      this.source = src;
    }
  }

  /** Called once the clock passes a resume's count-in. */
  unfreeze(): void {
    this.frozen = false;
    // A hold nobody picked back up counts as let go when the game paused.
    for (const note of this.regrab) this.judge.release(note, this.pausedAt - this.latencyMs);
    this.regrab.clear();
  }

  pause(): void {
    if (this.paused || this.ended) return;
    this.pausedAt = Math.max(0, this.songMs());
    this.stopSound();
    this.down.clear();
    this.regrab.clear();
    for (const note of this.judge.held()) this.regrab.add(note);
    this.paused = true;
  }

  resume(): void {
    if (!this.paused || this.ended) return;
    this.paused = false;
    this.start(this.pausedAt, true);
  }

  /** A cheer on the next downbeat after `songMs`. */
  cheerAfter(songMs: number): void {
    const { musicStartMs, barMs } = this.beat;
    const bar = musicStartMs + Math.ceil((songMs - musicStartMs) / barMs) * barMs;
    const when = Math.max(this.bus.ctx.currentTime + 0.02, this.ctxTimeOf(bar));
    this.scheduled.push(...cheer(this.bus.ctx, this.bus.fx, when));
  }

  dispose(): void {
    this.ended = true;
    this.stopSound();
    this.down.clear();
  }

  private stopSound(): void {
    for (const node of [...this.scheduled, ...(this.source ? [this.source] : [])]) {
      try {
        node.stop();
      } catch {
        // Already stopped, or never started.
      }
      try {
        node.disconnect();
      } catch {
        // Fine.
      }
    }
    this.scheduled = [];
    this.source = null;
  }
}

interface Burst {
  x: number;
  y: number;
  color: string;
  born: number;
  seed: number;
}

interface EchoState {
  win: EchoWindow;
  notes: number[];
  lanes: number[][];
  done: boolean;
}

type Phase = "title" | "loading" | "play" | "practice" | "practiceDone" | "handoff" | "ending";

/** How many of a run's long notes were held to the end. */
function holdsHeld(s: Session): { held: number; total: number } {
  let held = 0;
  let total = 0;
  s.chart.forEach(([, , hold], i) => {
    if (hold <= 0) return;
    total += 1;
    const g = s.judge.note(i).grade;
    if (g !== null && g !== "miss") held += 1;
  });
  return { held, total };
}

class BeatBolt implements GameInstance {
  private readonly host: GameHost;
  private readonly root: HTMLDivElement;
  /** The song picked, or the one being played. */
  private song: SongEntry;
  /** Today's challenge, while the run being set up or played is the daily. */
  private daily: DailyChallenge | null = null;
  private readonly save: BeatBoltSave;
  private difficulty: Difficulty;
  private phase: Phase = "title";
  private role: "p1" | "p2" = "p1";

  private bus: Bus | null = null;
  private clock: AudioClock | null = null;
  /** The picked song's audio, once ready; null while the band is tuning up. */
  private buffer: AudioBuffer | null = null;
  private audioFailed = false;
  private session: Session | null = null;
  private practice: PracticeChart | null = null;
  private layout: Layout;

  // Effects, all on the performance clock.
  private flash = [0, 0, 0, 0];
  private bursts: Burst[] = [];
  private judgement: { grade: Grade; at: number; offset: number; hold?: "done" | "dropped" } | null = null;
  private banner: { text: string; at: number } | null = null;
  private signs: boolean[] = new Array<boolean>(SIGN_COUNT).fill(false);
  private energy = 0;
  private echoes: EchoState[] = [];
  private echoWins = 0;
  private sparksThisRun = false;
  private unlockedNow = false;
  private sawRunning = false;
  private destroyed = false;

  constructor(host: GameHost, start?: StartOptions) {
    this.host = host;
    this.save = loadSave();
    const again = start?.again ? (passPlay ?? lastRun) : null;
    this.song = songById(again?.songId ?? this.save.songId);
    this.daily = again?.daily ?? null;
    this.difficulty = passPlay?.difficulty ?? this.daily?.difficulty ?? this.save.difficulty;
    this.layout = computeLayout(host.view);
    this.root = el("div", "bb-root");
    this.loadSong(this.song);

    const canvas = host.view.canvas;
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onPointerUp);
    canvas.addEventListener("lostpointercapture", this.onPointerUp);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);

    if (start?.again && passPlay) this.showHandoff();
    else if (start?.again) this.playSong("p1");
    else this.showTitle();
  }

  // ----- GameInstance -----

  extraControls(): HTMLElement {
    return this.root;
  }

  hud(): HudState {
    return { lives: 0, progress: 0, progressLabel: "", hidden: true };
  }

  pausesWhenHidden(): boolean {
    return this.phase === "play" || this.phase === "practice";
  }

  countsInItself(): boolean {
    return this.session !== null && !this.session.ended;
  }

  onPause(): void {
    this.stopPreview?.();
    this.session?.pause();
  }

  onResume(): void {
    this.session?.resume();
  }

  feedbackContext(): string {
    const s = this.session;
    const where = s ? `, ${(s.songMs() / 1000).toFixed(1)}s in` : "";
    const daily = this.daily ? `, daily ${this.daily.key} ${this.daily.twist}` : "";
    return `${this.song.title}, ${DIFF_INFO[this.difficulty].label}${daily}, ${this.phase}${where}, offset ${this.save.offsetMs}ms`;
  }

  destroy(): void {
    this.stopPreview?.();
    this.destroyed = true;
    this.session?.dispose();
    this.session = null;
    const canvas = this.host.view.canvas;
    canvas.removeEventListener("pointerdown", this.onPointerDown);
    canvas.removeEventListener("pointerup", this.onPointerUp);
    canvas.removeEventListener("pointercancel", this.onPointerUp);
    canvas.removeEventListener("lostpointercapture", this.onPointerUp);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    if (this.bus) {
      this.bus.ctx.removeEventListener("statechange", this.onCtxState);
      this.bus.song.disconnect();
      this.bus.fx.disconnect();
    }
  }

  update(_dt: number, _input: InputSnapshot): void {
    const s = this.session;
    const target = s ? Math.min(1, s.judge.combo / 30) : 0.25;
    this.energy += (target - this.energy) * 0.08;
    if (!s || s.paused || s.ended || (this.phase !== "play" && this.phase !== "practice")) return;

    if (s.frozen && this.clock && this.clock.now() >= s.startAt) s.unfreeze();
    const t = s.chartMs();
    if (!s.frozen) {
      if (s.kind === "practice") this.autoplayDemo(s, t);
      s.judge.advance(t);
      this.handleEvents(s);
      if (s.kind === "song") this.checkEchoes(s, t);
    }

    if (s.kind === "song" && s.songMs() >= this.song.durationMs) this.finishSong(s);
    else if (s.kind === "practice" && t >= s.endMs) this.finishPractice(s);
  }

  render(ctx: CanvasRenderingContext2D, _alpha: number): void {
    const L = (this.layout = computeLayout(this.host.view));
    const hc = this.host.settings.highContrast;
    const reduced = this.host.settings.reducedMotion;
    const now = performance.now();
    const s = this.session;
    const showStage = s !== null && (this.phase === "play" || this.phase === "practice" || this.phase === "ending");
    const songMs = s ? s.songMs() : 0;
    const t = s ? s.chartMs() : 0;

    drawBackdrop(ctx, L, hc, this.song.theme);
    const beatClock = s ? s.beat : this.song;
    const beat = showStage ? (songMs - beatClock.musicStartMs) / beatClock.beatMs : reduced ? 0 : now / beatClock.beatMs;
    drawLive(ctx, L, { beat, energy: this.energy, fever: (s?.judge.combo ?? 0) >= 25, signs: this.signs, reduced, hc });

    const flash = this.flash.map((at, lane) => {
      const held = s ? [...s.down.values()].some((d) => d.lane === lane) : false;
      return Math.max(held ? 0.55 : 0, 1 - (now - at) / 100);
    });
    drawRails(ctx, L, flash, hc);
    this.drawBursts(ctx, now, reduced);

    const pressed = [0, 1, 2, 3].map((lane) => (s ? [...s.down.values()].some((d) => d.lane === lane) : false));
    for (let lane = 0; lane < 4; lane++) {
      drawCap(ctx, L, lane, laneCenter(L, lane), L.hitY, pressed[lane] ? "pressed" : "receptor", hc);
    }

    if (s && showStage) {
      this.drawNotes(ctx, L, s, t, now, reduced, hc);
      this.drawJudgement(ctx, L, now, reduced, s);
      if (s.kind === "song") this.drawEcho(ctx, L, t, reduced, hc);
      if (s.kind === "practice") this.drawPracticeHelp(ctx, L, s, t);
      this.drawCountIn(ctx, L, s, songMs);
      this.drawBanner(ctx, L, now);
      drawHud(ctx, L, {
        score: s.kind === "song" ? s.judge.score : 0,
        combo: s.judge.combo,
        progress: s.kind === "song" ? songMs / this.song.durationMs : t / s.endMs,
        label:
          s.kind === "song"
            ? `${this.song.title.toUpperCase()} · ${this.daily ? `DAILY · ${TWISTS[this.daily.twist].label}` : DIFF_INFO[s.difficulty].label}${this.role === "p2" ? " · PLAYER 2" : ""}`
            : `PRACTICE · ${DIFF_INFO[s.difficulty].label}`,
        hc,
      });
    }
  }

  // ----- Audio -----

  /** The game's two volume buses on the arcade's context. Call from a tap. */
  private ensureBus(): Bus | null {
    if (this.bus) return this.bus;
    const out = this.host.audioOutput?.();
    if (!out) return null;
    const song = out.ctx.createGain();
    const fx = out.ctx.createGain();
    song.connect(out.out);
    fx.connect(out.out);
    this.bus = { ctx: out.ctx, song, fx };
    this.clock = new AudioClock(out.ctx);
    this.applyVolumes();
    out.ctx.addEventListener("statechange", this.onCtxState);
    return this.bus;
  }

  private applyVolumes(): void {
    if (!this.bus) return;
    const m = this.save.muted ? 0 : 1;
    this.bus.song.gain.value = this.save.songVolume * m;
    this.bus.fx.gain.value = this.save.fxVolume * m;
  }

  /** A phone call, Siri, or the OS taking the audio away mid-song: pause. */
  private onCtxState = (): void => {
    const ctx = this.bus?.ctx;
    if (!ctx) return;
    if (ctx.state === "running") {
      this.sawRunning = true;
      return;
    }
    const s = this.session;
    if (this.sawRunning && s && !s.paused && !s.ended && (this.phase === "play" || this.phase === "practice")) {
      this.host.pause?.();
    }
  };

  /**
   * Make `song` the one on the stage and get its audio ready: at once if it
   * has been made before, else in the background while the title card
   * shows TUNING UP. A slower answer for a song since passed over is dropped.
   */
  private loadSong(song: SongEntry): void {
    if (this.song.id !== song.id || !this.buffer) this.buffer = null;
    this.song = song;
    this.audioFailed = false;
    void loadAudio(song, song.audio.kind === "file" ? this.ensureBus()?.ctx ?? null : null).then(
      (buffer) => {
        if (this.song.id !== song.id) return;
        this.buffer = buffer;
        this.onAudioReady();
      },
      () => {
        if (this.song.id !== song.id) return;
        this.audioFailed = true;
        this.onAudioReady();
      },
    );
  }

  private onAudioReady(): void {
    if (this.destroyed) return;
    if (this.phase === "title") this.showTitle();
    if (this.phase === "loading") {
      if (this.buffer) void this.beginSong();
      else this.showAudioError();
    }
  }

  // ----- Starting and finishing -----

  private playSong(role: "p1" | "p2"): void {
    this.role = role;
    if (!this.ensureBus()) {
      this.showAudioError("This browser can't play Beat Bolt's music.");
      return;
    }
    this.clearRoot();
    if (!this.buffer) {
      this.phase = "loading";
      this.root.append(this.sheet("bb-loading", [el("p", "bb-loading__text", "Tuning up the band…")]));
      if (this.audioFailed) this.showAudioError();
      return;
    }
    void this.beginSong();
  }

  private async beginSong(): Promise<void> {
    const bus = this.bus;
    const clock = this.clock;
    if (!bus || !clock || !this.buffer) return;
    const daily = this.daily;
    if (daily) this.difficulty = daily.difficulty;
    let chart: readonly ChartNote[];
    try {
      chart = await loadChart(this.song, this.difficulty);
    } catch {
      this.showAudioError("This song's notes didn't load.");
      return;
    }
    if (this.destroyed) return;
    if (daily) {
      chart = moveLanes(chart, daily.lanes);
      if (this.role === "p1") markDailySeen(GAME_ID, daily.key);
    }
    lastRun = { songId: this.song.id, daily };
    this.session?.dispose();
    this.resetEffects();
    const s = new Session(
      "song",
      this.difficulty,
      chart,
      this.song.durationMs,
      bus,
      clock,
      this.buffer,
      this.save.offsetMs,
      this.song,
      daily?.twist === "turbo" ? TURBO_TRAVEL : 1,
    );
    this.echoes = (this.song.echoes ?? []).map((win) => ({
      win,
      notes: echoResponseNotes(chart, win),
      lanes: echoPreview(chart, win),
      done: false,
    }));
    this.sparksThisRun = this.save.sparksUnlocked && this.save.sparksOn;
    this.session = s;
    this.phase = "play";
    this.clearRoot();
    s.start(0, false);
  }

  private startPractice(): void {
    const bus = this.ensureBus();
    if (!bus || !this.clock) {
      this.showAudioError("This browser can't play sound.");
      return;
    }
    this.session?.dispose();
    this.resetEffects();
    this.practice = practiceChart(this.difficulty);
    const s = new Session(
      "practice",
      this.difficulty,
      this.practice.notes,
      this.practice.endMs,
      bus,
      this.clock,
      null,
      this.save.offsetMs,
      CLICK_CLOCK,
    );
    this.echoes = [];
    this.sparksThisRun = this.save.sparksUnlocked && this.save.sparksOn;
    this.session = s;
    this.phase = "practice";
    this.clearRoot();
    s.start(0, false);
  }

  private resetEffects(): void {
    this.flash = [0, 0, 0, 0];
    this.bursts = [];
    this.judgement = null;
    this.banner = null;
    this.signs = new Array<boolean>(SIGN_COUNT).fill(false);
    this.echoWins = 0;
    this.unlockedNow = false;
  }

  private finishSong(s: Session): void {
    s.judge.advance(Number.POSITIVE_INFINITY);
    for (const note of s.judge.held()) s.judge.release(note, Number.POSITIVE_INFINITY);
    this.handleEvents(s);
    s.dispose();
    this.phase = "ending";
    const result = s.judge.result();

    if (this.role === "p2" && passPlay) {
      const pp = passPlay;
      passPlay = null;
      this.host.gameOver(this.passPlaySummary(pp, result));
      return;
    }

    const daily = this.daily;
    let before: number | undefined;
    let isRecord: boolean;
    if (daily) {
      // The daily is its own contest: it doesn't touch the song's own best.
      before = dailyBest(this.save, daily.key);
      isRecord = recordDaily(this.save, daily.key, result.score);
      markDailyDone(GAME_ID, daily.key);
    } else {
      const key = bestKey(this.profile(), this.song.id, s.difficulty, this.song.version);
      before = this.save.bests[key];
      isRecord = recordBest(this.save, key, result.score);
    }
    const saved = writeSave(this.save);
    this.host.addScore(result.score - this.host.score);

    const summary: RunSummary = {
      progress: Math.max(1, result.bestCombo),
      progressLabel: "Best streak",
      durationMs: this.song.durationMs,
      headline: result.fullCombo
        ? "FULL COMBO!"
        : result.stars === 3
          ? "ROOFTOP ROCKED!"
          : result.stars > 0
            ? "SONG CLEARED!"
            : "SONG COMPLETE",
      againLabel: daily ? "RETRY TODAY'S" : "RETRY",
      changeLabel: daily ? "PICK A SONG" : "CHANGE SONG",
      extra: () => this.resultsPanel(result, before, isRecord, saved, holdsHeld(s)),
      extraButton: () =>
        button("PASS & PLAY", "btn bb-passplay", () => {
          passPlay = {
            songId: this.song.id,
            daily,
            difficulty: s.difficulty,
            p1Name: this.host.initials ?? "PLAYER 1",
            p1: result,
          };
          this.host.restart?.();
        }),
    };
    const board = daily ? daily.boardId : BOARDS[s.difficulty];
    if (board) summary.boardId = board;
    this.host.gameOver(summary);
  }

  private finishPractice(s: Session): void {
    s.judge.advance(Number.POSITIVE_INFINITY);
    this.handleEvents(s);
    s.dispose();
    for (const lesson of lessonsFor(s.difficulty)) this.save.taught[lesson] = true;
    writeSave(this.save);
    // The notes the demo played itself don't count as the player's.
    const firstPlayed = this.practice?.firstPlayed ?? 0;
    const played = s.chart.length - firstPlayed;
    let hit = 0;
    for (let i = firstPlayed; i < s.chart.length; i++) {
      const grade = s.judge.note(i).grade;
      if (grade !== null && grade !== "miss") hit += 1;
    }
    this.phase = "practiceDone";
    this.clearRoot();
    this.root.append(
      this.sheet("bb-practice-done", [
        el("h2", "bb-sheet__title", hit >= played - 1 ? "NICE ONE!" : "GOOD START!"),
        el("p", "bb-sheet__text", `You hit ${hit} of ${played}. Ready for the real song?`),
        button(this.daily ? "PLAY TODAY'S CHALLENGE" : `PLAY ${this.song.title.toUpperCase()}`, "btn btn--primary", () =>
          this.playSong("p1"),
        ),
        button("PRACTICE AGAIN", "btn", () => this.startPractice()),
        button("BACK", "btn btn--ghost", () => this.showTitle()),
      ]),
    );
  }

  // ----- Judging feedback -----

  private handleEvents(s: Session): void {
    const now = performance.now();
    for (const ev of s.judge.drain()) {
      if (ev.kind === "hit" || ev.kind === "holdStart") {
        this.judgement = { grade: ev.grade, at: now, offset: ev.offset };
        this.burst(ev.lane, now, 1);
        if (s.kind === "song") {
          SIGN_COMBOS.forEach((combo, i) => {
            if (s.judge.combo >= combo) this.signs[i] = true;
          });
        }
      } else if (ev.kind === "holdDone") {
        this.burst(ev.lane, now, 1.4);
        this.judgement = { grade: ev.grade, at: now, offset: 0, hold: "done" };
        if (this.bus) tick(this.bus.ctx, this.bus.fx, 3);
      } else if (ev.kind === "miss") {
        this.judgement = { grade: "miss", at: now, offset: 0, ...(ev.dropped ? { hold: "dropped" as const } : {}) };
      }
    }
  }

  private burst(lane: number, now: number, size: number): void {
    const L = this.layout;
    this.bursts.push({ x: laneCenter(L, lane), y: L.hitY, color: LANE_COLORS[lane]!, born: now, seed: size * 10 + lane });
    if (this.bursts.length > 24) this.bursts.shift();
  }

  private checkEchoes(s: Session, t: number): void {
    this.echoes.forEach((echo, i) => {
      if (echo.done) return;
      if (t <= echo.win.responseMs + echo.win.lengthMs + s.judge.windows.close) return;
      echo.done = true;
      const now = performance.now();
      if (echoPassed(s.judge, echo.notes)) {
        this.echoWins += 1;
        this.signs[4 + i] = true;
        s.cheerAfter(s.songMs());
        this.host.buzz([12, 40, 12]);
        if (this.echoWins >= 2 && !this.save.sparksUnlocked && this.role === "p1") {
          this.save.sparksUnlocked = true;
          this.save.sparksOn = true;
          this.unlockedNow = true;
          writeSave(this.save);
          this.banner = { text: "GOLD SPARKS UNLOCKED!", at: now };
        } else {
          this.banner = { text: "THE CROWD ECHOES YOU!", at: now };
        }
      } else {
        this.banner = { text: "So close! Keep going!", at: now };
      }
    });
  }

  /** Practice: the first notes play themselves, so the player sees what a tap is. */
  private autoplayDemo(s: Session, t: number): void {
    const p = this.practice;
    if (!p) return;
    for (let i = 0; i < p.firstPlayed; i++) {
      const n = s.judge.note(i);
      if (n.state === "pending" && t >= n.ms) {
        s.judge.press(n.lane, n.ms);
        this.flash[n.lane] = performance.now();
        if (this.bus) tick(this.bus.ctx, this.bus.fx, n.lane);
      }
    }
  }

  // ----- Input -----

  private press(lane: number, t: number, who: Who): void {
    const s = this.session;
    if (!s) return;
    this.flash[lane] = performance.now();
    if (this.bus) tick(this.bus.ctx, this.bus.fx, lane);
    const key = Session.key(who);
    if (s.down.has(key)) return;
    if (s.frozen) {
      // During a resume's count-in the only thing a finger can do is pick a
      // paused hold back up. It isn't judged again.
      for (const note of s.regrab) {
        if (s.judge.note(note).lane === lane) {
          s.regrab.delete(note);
          s.down.set(key, { lane, note });
          return;
        }
      }
      s.down.set(key, { lane, note: null });
      return;
    }
    const note = s.judge.press(lane, t);
    s.down.set(key, { lane, note });
    this.handleEvents(s);
  }

  private release(who: Who, t: number): void {
    const s = this.session;
    if (!s) return;
    const key = Session.key(who);
    const entry = s.down.get(key);
    if (!entry) return;
    s.down.delete(key);
    if (entry.note === null) return;
    if (s.frozen) {
      // Let go again before the music came back: it can be picked up again.
      s.regrab.add(entry.note);
      return;
    }
    s.judge.release(entry.note, t);
    this.handleEvents(s);
  }

  private playing(): Session | null {
    const s = this.session;
    if (!s || s.paused || s.ended) return null;
    return this.phase === "play" || this.phase === "practice" ? s : null;
  }

  private onPointerDown = (e: PointerEvent): void => {
    const s = this.playing();
    if (!s) return;
    const lane = laneAt(this.layout, this.host.view.toWorldX(e.clientX));
    if (lane < 0) return;
    e.preventDefault();
    try {
      this.host.view.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Capture is a nicety: without it a finger sliding off still lifts.
    }
    this.press(lane, s.eventChartMs(e), { pointer: e.pointerId });
  };

  private onPointerUp = (e: PointerEvent): void => {
    const s = this.session;
    if (!s || s.ended) return;
    this.release({ pointer: e.pointerId }, s.eventChartMs(e));
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (isTextEntry(e.target)) return;
    if (e.code === "Escape") {
      if (this.playing()) {
        e.preventDefault();
        this.host.pause?.();
      }
      return;
    }
    const lane = KEY_LANES[e.code];
    if (lane === undefined) return;
    const s = this.playing();
    if (!s) return;
    e.preventDefault();
    if (e.repeat) return;
    this.press(lane, s.eventChartMs(e), { key: e.code });
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    if (KEY_LANES[e.code] === undefined) return;
    const s = this.session;
    if (!s || s.ended) return;
    this.release({ key: e.code }, s.eventChartMs(e));
  };

  // ----- Drawing -----

  private noteY(L: Layout, s: Session, ms: number, t: number): number {
    return L.hitY - ((ms - t) * (L.hitY - L.spawnY)) / s.travel;
  }

  private drawNotes(ctx: CanvasRenderingContext2D, L: Layout, s: Session, t: number, now: number, reduced: boolean, hc: boolean): void {
    const caps: (() => void)[] = [];
    const chart = s.chart;
    for (let i = 0; i < chart.length; i++) {
      const [ms, lane, hold] = chart[i]!;
      if (ms - t > s.travel + 50) break;
      const n = s.judge.note(i);
      const cx = laneCenter(L, lane);
      const yHead = this.noteY(L, s, ms, t);
      const yTail = this.noteY(L, s, ms + hold, t);
      if (Math.min(yHead, yTail) > L.bottom + 30) continue;
      if (n.state === "done" && n.grade !== "miss") continue;
      const missed = n.grade === "miss";
      if (n.state === "holding") {
        drawTrail(ctx, L, lane, cx, L.hitY, yTail, true, false, hc);
        const left = Math.max(0, Math.min(1, (n.tail - t) / Math.max(1, hold)));
        caps.push(() => {
          this.drawHolding(ctx, L, lane, cx, left, now, reduced);
          drawCap(ctx, L, lane, cx, L.hitY, "note", hc);
        });
        continue;
      }
      // A hold coming in: say so before it lands.
      if (hold > 0 && n.state === "pending" && ms - t < 700 && ms - t > -60) {
        caps.push(() => drawText(ctx, "HOLD", cx, L.hitY + L.capH + 14, 11, LANE_COLORS[lane]!));
      }
      if (hold > 0) drawTrail(ctx, L, lane, cx, yHead, yTail, false, missed, hc);
      if (yHead < L.spawnY - L.capH) continue;
      caps.push(() => {
        if (this.sparksThisRun && !missed) drawSparks(ctx, L, cx, yHead, now, reduced);
        drawCap(ctx, L, lane, cx, yHead, missed ? "missed" : "note", hc);
      });
    }
    for (const draw of caps) draw();
  }

  /** A hold being held: sparks rising off the cap, and how much is left to go. */
  private drawHolding(ctx: CanvasRenderingContext2D, L: Layout, lane: number, cx: number, left: number, now: number, reduced: boolean): void {
    const color = LANE_COLORS[lane]!;
    if (!reduced) {
      for (let k = 0; k < 6; k++) {
        const phase = ((now / 420 + k / 6) % 1 + 1) % 1;
        const x = cx + Math.sin(k * 2.3 + now / 160) * L.capW * 0.35;
        const y = L.hitY - L.capH / 2 - phase * 46;
        ctx.globalAlpha = 1 - phase;
        ctx.fillStyle = k % 2 ? "#ffffff" : color;
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;
    }
    // A ring under the cap that empties as the tail comes down.
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(cx, L.hitY, L.capW * 0.56, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    ctx.stroke();
    drawText(ctx, "HOLD!", cx, L.hitY + L.capH + 14, 12, "#ffffff");
  }

  private drawBursts(ctx: CanvasRenderingContext2D, now: number, reduced: boolean): void {
    this.bursts = this.bursts.filter((b) => now - b.born < 380);
    for (const b of this.bursts) {
      const age = (now - b.born) / 380;
      ctx.globalAlpha = 1 - age;
      ctx.fillStyle = b.color;
      if (reduced) {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, this.layout.capH * 0.9, 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2 + b.seed;
        const d = 8 + age * 46;
        const s = 4 * (1 - age) + 1;
        ctx.fillRect(b.x + Math.cos(a) * d - s / 2, b.y + Math.sin(a) * d * 0.7 - s / 2 - age * 14, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawJudgement(ctx: CanvasRenderingContext2D, L: Layout, now: number, reduced: boolean, s: Session): void {
    const j = this.judgement;
    if (!j) return;
    const age = now - j.at;
    if (age > 500) return;
    const style = GRADE_STYLE[j.grade];
    const pop = reduced || age > 120 ? 1 : 1 + 0.25 * (1 - age / 120);
    const y = L.hitY - L.capH - 46;
    ctx.globalAlpha = age > 380 ? 1 - (age - 380) / 120 : 1;
    const word = j.hold === "done" ? `${style.text} HOLD` : j.hold === "dropped" ? "LET GO TOO SOON" : style.text;
    drawText(ctx, word, L.w / 2, y, Math.round((j.hold ? 19 : 22) * pop), style.color);
    if (!j.hold && (j.grade === "good" || j.grade === "close") && Math.abs(j.offset) > 5) {
      drawText(ctx, j.offset < 0 ? "EARLY" : "LATE", L.w / 2, y + 22, 11, "#ffffff");
    }
    if (s.judge.combo >= 5 && j.grade !== "miss") drawText(ctx, `×${s.judge.combo}`, L.w / 2, y - 26, 14, "#ffe6a8");
    ctx.globalAlpha = 1;
  }

  private drawEcho(ctx: CanvasRenderingContext2D, L: Layout, t: number, reduced: boolean, hc: boolean): void {
    for (const echo of this.echoes) {
      const { previewMs, responseMs, lengthMs } = echo.win;
      if (t < previewMs || t >= responseMs + lengthMs) continue;
      const watching = t < responseMs;
      const from = watching ? previewMs : responseMs;
      const shown = reduced ? 4 : Math.max(0, Math.min(4, Math.floor((t - from) / (lengthMs / 4)) + 1));
      drawEchoLights(ctx, L, { mode: watching ? "watch" : "turn", shown, lanes: echo.lanes, hc });
    }
  }

  private drawPracticeHelp(ctx: CanvasRenderingContext2D, L: Layout, s: Session, t: number): void {
    const p = this.practice;
    if (!p) return;
    let caption = "";
    for (const c of p.captions) if (t >= c.fromMs) caption = c.text;
    if (caption) drawCaption(ctx, L, caption, L.stageTop + 14);
    for (let i = 0; i < p.firstSolo && i < s.chart.length; i++) {
      const [ms, lane] = s.chart[i]!;
      const ahead = ms - t;
      const cx = laneCenter(L, lane);
      if (i < p.firstPlayed && ahead < 300 && ahead > -200) {
        // A ghost thumb, tapping for you.
        ctx.globalAlpha = 0.8;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx, L.hitY + L.capH * 1.4 - Math.max(0, ahead) / 20, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        drawText(ctx, "TAP", cx, L.hitY + L.capH * 1.4 + 22, 10, "#ffffff");
      } else if (i >= p.firstPlayed && ahead < 900 && ahead > -150 && s.judge.note(i).state === "pending") {
        drawText(ctx, "TAP!", cx, L.hitY + L.capH + 16, 13, LANE_COLORS[lane]!);
      }
    }
  }

  private drawCountIn(ctx: CanvasRenderingContext2D, L: Layout, s: Session, songMs: number): void {
    let n = 0;
    let label = "";
    if (s.frozen && this.clock) {
      const sinceCount = this.clock.now() - (s.startAt - (COUNT_IN_BEATS * s.beat.beatMs) / 1000);
      n = Math.floor(sinceCount / (s.beat.beatMs / 1000)) + 1;
      label = "GET READY";
    } else if (!s.paused && s.fromMs === 0 && songMs < COUNT_IN_BEATS * s.beat.beatMs) {
      n = Math.floor(Math.max(0, songMs) / s.beat.beatMs) + 1;
    }
    if (n < 1 || n > COUNT_IN_BEATS) return;
    const y = (L.stageTop + L.hitY) / 2;
    scrimBox(ctx, L.w / 2 - 50, y - 50, 100, label ? 112 : 100);
    drawText(ctx, String(n), L.w / 2, y, 56, LANE_COLORS[(n - 1) % 4]!, "center");
    if (label) drawText(ctx, label, L.w / 2, y + 44, 11, "#ffffff");
  }

  private drawBanner(ctx: CanvasRenderingContext2D, L: Layout, now: number): void {
    const b = this.banner;
    if (!b || now - b.at > 2400) return;
    const y = L.stageTop + 84;
    ctx.font = `900 16px ${"ui-monospace, Menlo, Consolas, monospace"}`;
    const w = Math.min(L.stageW - 10, ctx.measureText(b.text).width + 32);
    scrimBox(ctx, L.w / 2 - w / 2, y - 18, w, 36);
    drawText(ctx, b.text, L.w / 2, y, 16, "#ffd84d");
  }

  // ----- Screens -----

  private stopPreview: (() => void) | null = null;

  private previewButton(): HTMLButtonElement {
    const label = this.save.muted || !this.save.songVolume ? "MUTED" : "▶ LISTEN";
    const btn = button(label, "bb-listen", () => {
      if (this.stopPreview) return this.stopPreview();
      const bus = this.ensureBus();
      if (!bus || !this.buffer) {
        btn.textContent = "NO AUDIO";
        return;
      }
      const hide = () => { if (document.hidden) this.stopPreview?.(); };
      const done = () => {
        document.removeEventListener("visibilitychange", hide);
        this.stopPreview = null;
        btn.textContent = label;
      };
      const start = (this.song.musicStartMs + 16 * this.song.beatMs) / 1000;
      this.stopPreview = previewTrack(bus.ctx, bus.song, this.buffer, start, done);
      document.addEventListener("visibilitychange", hide);
      btn.textContent = "■ STOP";
      const stop = this.stopPreview;
      if (bus.ctx.state !== "running") void bus.ctx.resume().catch(() => {
        if (this.stopPreview === stop) stop();
      });
    });
    btn.disabled = !this.buffer || this.save.muted || !this.save.songVolume;
    return btn;
  }

  private clearRoot(): void {
    this.stopPreview?.();
    this.root.replaceChildren();
  }

  private sheet(cls: string, children: HTMLElement[]): HTMLElement {
    const box = el("div", `bb-sheet ${cls}`);
    box.append(...children);
    return box;
  }

  private profile(): string {
    const profile = this.host.initials ?? "guest";
    if (adoptGuestBests(this.save, profile)) writeSave(this.save);
    return profile;
  }

  /** Today's challenge. Worked out fresh, so a title card left open past midnight moves on. */
  private today(): DailyChallenge {
    return dailyFor(
      new Date(),
      SONGS.map((song) => song.id),
    );
  }

  private showTitle(): void {
    this.session?.dispose();
    this.session = null;
    this.phase = "title";
    this.daily = null;
    this.difficulty = this.save.difficulty;
    const picked = songById(this.save.songId);
    if (this.song !== picked) this.loadSong(picked);
    this.clearRoot();
    const title = el("div", "bb-title");
    const logo = el("div", "bb-title__logo");
    logo.innerHTML = LOGO_SVG;
    title.append(logo, el("p", "bb-title__tag", "Feel the beat. Light up the city."));

    const panel = el("div", "bb-panel");
    panel.append(this.dailyCard());

    const covers = el("div", "bb-covers");
    covers.setAttribute("role", "group");
    covers.setAttribute("aria-label", "Choose a song");
    for (const song of library) {
      const cover = button("", "bb-cover", () => {
        if (song === this.song) return;
        this.save.songId = song.id;
        writeSave(this.save);
        this.host.sfx("uiMove");
        this.loadSong(song);
        this.showTitle();
      });
      cover.dataset.track = song.id;
      cover.setAttribute("aria-label", song.title);
      cover.setAttribute("aria-pressed", String(song === this.song));
      cover.append(el("span", "bb-caption", song.title));
      covers.append(cover);
    }
    panel.append(covers);
    const picker = el("div", "bb-picker");
    const name = el("div", "bb-picker__name");
    name.append(
      el("p", "bb-track", `♪ ${this.song.title.toUpperCase()}`),
      el("p", "bb-picker__about", `${this.song.style} · ${this.song.length}`),
      el("p", "bb-picker__credit", this.song.credit),
    );
    picker.append(name, this.previewButton());
    panel.append(picker);

    const pills = el("div", "bb-pills");
    pills.setAttribute("role", "radiogroup");
    pills.setAttribute("aria-label", "Difficulty");
    for (const d of DIFFICULTIES) {
      const best = this.save.bests[bestKey(this.profile(), this.song.id, d, this.song.version)];
      const pill = button("", `bb-pill bb-pill--${d}`, () => {
        this.difficulty = d;
        this.save.difficulty = d;
        writeSave(this.save);
        this.host.sfx("uiMove");
        this.showTitle();
      });
      pill.setAttribute("role", "radio");
      pill.setAttribute("aria-checked", String(d === this.difficulty));
      pill.append(
        el("span", "bb-pill__name", DIFF_INFO[d].label),
        el("span", "bb-pill__what", `${this.song.heads[d]} notes · ${DIFF_INFO[d].what}`),
        el("span", "bb-pill__best", best === undefined ? "Not played yet" : `${starText(starsFor(best / 10_000))} ${fmt(best)}`),
      );
      pills.append(pill);
    }
    panel.append(pills);

    if (this.audioFailed) {
      panel.append(
        el("p", "bb-note bb-note--warn", "Couldn't get the music ready."),
        button("RETRY", "btn btn--primary bb-play", () => this.retryAudio()),
      );
    } else {
      const play = button(this.buffer ? "PLAY" : "TUNING UP…", "btn btn--primary bb-play", () => this.onPlay());
      play.disabled = !this.buffer;
      panel.append(play);
    }

    if (this.host.settings.muted) {
      const note = el("p", "bb-note bb-note--warn", "The arcade's sound is off, and this game needs it. ");
      note.append(
        button("TURN SOUND ON", "bb-link", () => {
          this.host.updateSettings?.({ muted: false });
          this.showTitle();
        }),
      );
      panel.append(note);
    }

    const row = el("div", "bb-row");
    row.append(
      button("HOW TO PLAY", "btn bb-small", () => this.startPractice()),
      button("SOUND", "btn bb-small", () => this.showSound()),
      button("TIMING", "btn bb-small", () => this.showTiming()),
    );
    panel.append(row, button("BACK TO ARCADE", "btn btn--ghost bb-back", () => this.host.exitToArcade?.()));
    title.append(panel);
    this.root.append(title);
  }

  /** The Daily Challenge's card: today's song and twist, and your best today. */
  private dailyCard(): HTMLElement {
    const today = this.today();
    const song = songById(today.songId);
    const twist = TWISTS[today.twist];
    const best = dailyBest(this.save, today.key);
    const card = button("", "bb-daily", () => this.onPlayDaily());
    card.append(
      el("span", "bb-daily__kicker", "★ DAILY CHALLENGE"),
      el("span", "bb-daily__song", `${song.title.toUpperCase()} · ${twist.label}`),
      el("span", "bb-daily__what", `${twist.what} Normal, same for everyone today.`),
      el(
        "span",
        "bb-daily__best",
        best === undefined
          ? "Not played today · tap to play"
          : best >= 1_000_000
            ? `Perfect today: ${fmt(best)}! · tap to play again`
            : `Your best today: ${fmt(best)} · tap to beat it`,
      ),
    );
    card.setAttribute("aria-label", `Daily challenge: ${song.title}, ${twist.label}. ${twist.what}`);
    return card;
  }

  private onPlayDaily(): void {
    const today = this.today();
    this.daily = today;
    this.difficulty = today.difficulty;
    this.loadSong(songById(today.songId));
    if (needsPractice(this.save, today.difficulty)) {
      this.offerPractice();
      return;
    }
    this.playSong("p1");
  }

  private retryAudio(): void {
    this.loadSong(this.song);
    this.showTitle();
  }

  private showAudioError(message = "Couldn't get the music ready."): void {
    this.session?.dispose();
    this.session = null;
    this.phase = "title";
    this.clearRoot();
    this.root.append(
      this.sheet("bb-error", [
        el("h2", "bb-sheet__title", "THE BAND'S NOT READY"),
        el("p", "bb-sheet__text", message),
        button("RETRY", "btn btn--primary", () => this.retryAudio()),
        button("BACK TO ARCADE", "btn btn--ghost", () => this.host.exitToArcade?.()),
      ]),
    );
  }

  private onPlay(): void {
    if (needsPractice(this.save, this.difficulty)) {
      this.offerPractice();
      return;
    }
    this.playSong("p1");
  }

  /** A first-timer's offer of the practice, before the song. */
  private offerPractice(): void {
    this.ensureBus(); // inside the tap
    this.clearRoot();
    this.root.append(
      this.sheet("bb-offer", [
        el("h2", "bb-sheet__title", "FIRST TIME?"),
        el(
          "p",
          "bb-sheet__text",
          this.difficulty === "easy"
            ? "A quick practice: eight beats of taps, then a long note to hold."
            : this.difficulty === "normal"
              ? "A quick practice: eight beats of taps, then a long note to hold."
              : "A quick practice: taps, a long note to hold, and pairs for two thumbs.",
        ),
        button("SHOW ME", "btn btn--primary", () => this.startPractice()),
        button("SKIP, PLAY THE SONG", "btn", () => {
          for (const lesson of lessonsFor(this.difficulty)) this.save.taught[lesson] = true;
          writeSave(this.save);
          this.playSong("p1");
        }),
      ]),
    );
  }

  private showHandoff(): void {
    const pp = passPlay;
    if (!pp) {
      this.showTitle();
      return;
    }
    this.phase = "handoff";
    this.difficulty = pp.difficulty;
    this.daily = pp.daily;
    this.clearRoot();
    this.root.append(
      this.sheet("bb-handoff", [
        el("h2", "bb-sheet__title", "PASS & PLAY"),
        el("p", "bb-sheet__text", `${pp.p1Name} scored ${fmt(pp.p1.score)}. Pass the phone to Player 2!`),
        el(
          "p",
          "bb-sheet__text bb-dim",
          `Same song, same notes: ${this.song.title}, ${pp.daily ? `today's ${TWISTS[pp.daily.twist].label}` : DIFF_INFO[pp.difficulty].label}.`,
        ),
        button("PLAYER 2: PLAY", "btn btn--primary", () => this.playSong("p2")),
        button("CANCEL", "btn btn--ghost", () => {
          passPlay = null;
          this.showTitle();
        }),
      ]),
    );
  }

  private showSound(): void {
    this.clearRoot();
    const slider = (label: string, value: number, onInput: (v: number) => void): HTMLElement => {
      const wrap = el("label", "bb-slider");
      const input = el("input");
      input.type = "range";
      input.min = "0";
      input.max = "100";
      input.value = String(Math.round(value * 100));
      input.addEventListener("input", () => onInput(Number(input.value) / 100));
      input.addEventListener("change", () => writeSave(this.save));
      wrap.append(el("span", "", label), input);
      return wrap;
    };
    const toggle = (label: string, on: boolean, onChange: (v: boolean) => void): HTMLElement => {
      const wrap = el("label", "bb-toggle");
      const input = el("input");
      input.type = "checkbox";
      input.checked = on;
      input.addEventListener("change", () => onChange(input.checked));
      wrap.append(input, el("span", "", label));
      return wrap;
    };
    const items: HTMLElement[] = [
      el("h2", "bb-sheet__title", "SOUND & LOOK"),
      slider("MUSIC", this.save.songVolume, (v) => {
        this.save.songVolume = v;
        this.applyVolumes();
      }),
      slider("EFFECTS", this.save.fxVolume, (v) => {
        this.save.fxVolume = v;
        this.applyVolumes();
        if (this.ensureBus() && this.bus) tick(this.bus.ctx, this.bus.fx, 2);
      }),
      toggle("Mute Beat Bolt", this.save.muted, (v) => {
        this.save.muted = v;
        this.applyVolumes();
        writeSave(this.save);
      }),
      toggle("High contrast", this.host.settings.highContrast, (v) => this.host.updateSettings?.({ highContrast: v })),
      toggle("Reduced motion", this.host.settings.reducedMotion, (v) => this.host.updateSettings?.({ reducedMotion: v })),
    ];
    if (this.save.sparksUnlocked) {
      items.push(
        toggle("Gold spark trail", this.save.sparksOn, (v) => {
          this.save.sparksOn = v;
          writeSave(this.save);
        }),
      );
    }
    items.push(button("DONE", "btn btn--primary", () => this.showTitle()));
    this.root.append(this.sheet("bb-sound", items));
  }

  private showTiming(): void {
    this.clearRoot();
    const offsetLine = el("p", "bb-sheet__text bb-offset");
    const show = () => {
      const ms = this.save.offsetMs;
      offsetLine.textContent =
        ms === 0 ? "Timing: as the phone reports it." : `Timing: ${ms > 0 ? "+" : ""}${ms} ms (your taps land ${ms > 0 ? "late" : "early"}).`;
    };
    show();
    const nudge = (d: number) => () => {
      this.save.offsetMs = Math.max(-OFFSET_LIMIT_MS, Math.min(OFFSET_LIMIT_MS, this.save.offsetMs + d));
      writeSave(this.save);
      show();
    };
    const row = el("div", "bb-row");
    row.append(
      button("− 5 ms", "btn bb-small", nudge(-5)),
      button("RESET", "btn bb-small", () => {
        this.save.offsetMs = 0;
        writeSave(this.save);
        show();
      }),
      button("+ 5 ms", "btn bb-small", nudge(5)),
    );
    this.root.append(
      this.sheet("bb-timing", [
        el("h2", "bb-sheet__title", "TIMING"),
        el("p", "bb-sheet__text", "Notes feel early or late? Tap along with 12 clicks and Beat Bolt will meet your thumbs."),
        offsetLine,
        button("START", "btn btn--primary", () => this.runCalibration()),
        row,
        button("DONE", "btn btn--ghost", () => this.showTitle()),
      ]),
    );
  }

  private runCalibration(): void {
    const bus = this.ensureBus();
    const clock = this.clock;
    if (!bus || !clock) {
      this.showAudioError("This browser can't play sound.");
      return;
    }
    this.clearRoot();
    const ctx = bus.ctx;
    const first = ctx.currentTime + 0.6;
    const clicks: number[] = [];
    const nodes: AudioScheduledSourceNode[] = [];
    for (let k = 0; k < CALIBRATION_CLICKS; k++) {
      const when = first + (k * CLICK_MS) / 1000;
      clicks.push(when * 1000);
      nodes.push(click(ctx, bus.song, when, k % 4 === 0));
    }
    const taps: number[] = [];
    const count = el("p", "bb-sheet__text", "Taps: 0");
    const pad = el("button", "bb-pad", "TAP WITH THE CLICKS");
    pad.type = "button";
    pad.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const lag = Math.max(0, Math.min(50, performance.now() - e.timeStamp));
      taps.push(clock.now() * 1000 - lag - outputLatencyMs(ctx));
      count.textContent = `Taps: ${taps.length}`;
      tick(ctx, bus.fx, 1);
    });
    this.root.append(this.sheet("bb-calibrate", [el("h2", "bb-sheet__title", "LISTEN AND TAP"), pad, count]));
    const end = first + (CALIBRATION_CLICKS * CLICK_MS) / 1000 + 0.6;
    const finish = () => {
      if (this.destroyed || !pad.isConnected) {
        for (const n of nodes) {
          try {
            n.stop();
          } catch {
            // Done already.
          }
        }
        return;
      }
      if (clock.now() < end) {
        window.setTimeout(finish, 120);
        return;
      }
      const result = calibrate(clicks, taps);
      if (result !== null) {
        this.save.offsetMs = result;
        writeSave(this.save);
      }
      this.showTiming();
      const note = el(
        "p",
        "bb-note",
        result === null ? "Not enough taps to tell. Try again, tapping on every click." : "Saved. Beat Bolt will line up with you from now on.",
      );
      this.root.querySelector(".bb-timing")?.insertBefore(note, this.root.querySelector(".bb-timing .btn--primary"));
    };
    window.setTimeout(finish, 120);
  }

  // ----- Results -----

  private resultsPanel(
    result: RunResult,
    before: number | undefined,
    isRecord: boolean,
    saved: boolean,
    holds: { held: number; total: number },
  ): HTMLElement {
    const box = el("div", "bb-results");
    const stars = el("p", "bb-stars", starText(result.stars));
    stars.setAttribute("aria-label", `${result.stars} of 3 stars`);
    box.append(stars, el("p", "bb-results__line", `Accuracy ${result.accuracy.toFixed(2)}%`));
    const grid = el("div", "bb-results__grid");
    (["perfect", "good", "close", "miss"] as const).forEach((g) => {
      const cell = el("span", `bb-count bb-count--${g}`);
      cell.append(el("b", "", String(result.counts[g])), el("small", "", GRADE_STYLE[g].text));
      grid.append(cell);
    });
    box.append(grid);
    if (result.fullCombo) box.append(el("p", "bb-badge", "FULL COMBO"));
    if (holds.total > 0) box.append(el("p", "bb-results__line", `Long notes held: ${holds.held} of ${holds.total}`));
    const lean = tendency(result.meanOffset);
    if (lean) box.append(el("p", "bb-results__line bb-dim", lean));
    const daily = this.daily;
    if (daily) {
      box.prepend(el("p", "bb-results__line bb-daily-line", `DAILY CHALLENGE · ${this.song.title.toUpperCase()} · ${TWISTS[daily.twist].label}`));
    }
    let pb: string;
    if (daily) {
      if (before === undefined) pb = "Today's first run! It's on TODAY's high scores.";
      else if (isRecord) pb = `NEW BEST TODAY! +${fmt(result.score - before)} over your best today.`;
      else if (result.score === before) pb = "Matched your best today exactly!";
      else pb = `${fmt(before - result.score)} short of your best today (${fmt(before)}).`;
    } else if (before === undefined) pb = "First clear! That's your score to beat.";
    else if (isRecord) pb = `NEW RECORD! +${fmt(result.score - before)} over your best.`;
    else if (result.score === before) pb = "Matched your best exactly!";
    else pb = `${fmt(before - result.score)} short of your best (${fmt(before)}).`;
    box.append(el("p", isRecord ? "bb-results__line bb-record" : "bb-results__line", pb));
    if (this.echoes.length) {
      box.append(
        el(
          "p",
          "bb-results__line bb-dim",
          `Crowd Echo: ${this.echoWins} of ${this.echoes.length}` + (this.unlockedNow ? " · GOLD SPARKS unlocked for your next run!" : ""),
        ),
      );
    }
    if (!saved) box.append(el("p", "bb-results__line bb-dim", "This phone wouldn't save it, but it still counts on the scoreboard."));
    return box;
  }

  private passPlaySummary(pp: PassPlay, p2: RunResult): RunSummary {
    const p1 = pp.p1;
    const tie = p1.score === p2.score;
    const headline = tie ? "IT'S A TIE!" : p2.score > p1.score ? "PLAYER 2 WINS!" : `${pp.p1Name} WINS!`;
    return {
      progress: Math.max(1, p2.bestCombo),
      progressLabel: "Player 2 streak",
      durationMs: this.song.durationMs,
      ranked: false,
      headline,
      againLabel: "PLAY AGAIN",
      changeLabel: "CHANGE DIFFICULTY",
      extra: () => {
        const box = el("div", tie ? "bb-results bb-versus bb-tie" : "bb-results bb-versus");
        const side = (name: string, r: RunResult, won: boolean) => {
          const col = el("div", won ? "bb-versus__side is-winner" : "bb-versus__side");
          col.append(
            el("span", "bb-versus__name", `${won ? "👑 " : ""}${name}`),
            el("b", "bb-versus__score", fmt(r.score)),
            el("span", "bb-stars bb-stars--small", starText(r.stars)),
            el("small", "", `${r.accuracy.toFixed(1)}% · streak ${r.bestCombo}`),
          );
          return col;
        };
        box.append(side(pp.p1Name, p1, !tie && p1.score > p2.score), side("PLAYER 2", p2, !tie && p2.score > p1.score));
        if (tie) box.append(el("p", "bb-badge", "★ SAME SCORE TO THE POINT ★"));
        box.append(el("p", "bb-results__line bb-dim", "Player 2's score is just for fun: it isn't saved."));
        return box;
      },
    };
  }
}

export const beatBoltModule: GameModule = {
  id: GAME_ID,
  title: "Beat Bolt",
  shortTitle: "BEAT BOLT",
  progressShort: "ST",
  blurb: "Light up the skyline with two thumbs. Can you get the whole rooftop singing?",
  howToPlay: [
    "Tap anywhere in a lane as its shape reaches the line near the bottom.",
    "Long notes have a tail: keep your thumb down until the tail ends. On Expert, notes side by side need one thumb each.",
    "Perfect, Good and Close keep your combo going. 25 in a row lights up FEVER. A miss or a stray tap breaks it, but the song never stops.",
    "When the rooftop lights count four beats, watch, then play them back to the crowd.",
    "Tap a cover to pick a song. LISTEN plays ten seconds. The DAILY CHALLENGE is one song and one twist, the same for everyone today.",
    "Notes feel early or late? TIMING on the start screen lines Beat Bolt up with your thumbs.",
  ],
  accent: "#ffc93a",
  beta: true,
  hasDailyChallenge: true,
  modeBoards: {
    main: { title: "BEAT BOLT · EASY", shortTitle: "BOLT EASY", accent: "#36e6ff", progressShort: "ST" },
    others: [
      { id: NORMAL_BOARD, title: "BEAT BOLT · NORMAL", shortTitle: "BOLT NORMAL", accent: "#ffc93a", progressShort: "ST" },
      { id: EXPERT_BOARD, title: "BEAT BOLT · EXPERT", shortTitle: "BOLT EXPERT", accent: "#ff4fc8", progressShort: "ST" },
    ],
  },
  drawIcon: drawBeatBoltIcon,
  create: (host, start) => new BeatBolt(host, start),
};
