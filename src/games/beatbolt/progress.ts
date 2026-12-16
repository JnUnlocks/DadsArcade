/**
 * What Beat Bolt keeps on the phone, and the latency calibration's maths.
 *
 * One JSON record under one `hyperdrive.` key, like the other cabinets. Every
 * read survives a missing or mangled record, and every write survives a full
 * or locked-down storage (private browsing): the game plays on with what it
 * has in memory, and the write just reports that it didn't stick.
 */

import { DIFFICULTIES, type Difficulty } from "./chart.ts";

export const SAVE_KEY = "hyperdrive.beatbolt";

/** The slice of localStorage this uses, so the tests can hand in their own. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface BeatBoltSave {
  difficulty: Difficulty;
  /** The song last picked on the title card. */
  songId: string;
  /** Today's Daily Challenge best, on this phone. A new day starts it over. */
  daily: { key: string; best: number } | null;
  /** Personal bests by bestKey(). */
  bests: Record<string, number>;
  /** Calibrated tap offset in ms: positive means taps land late. */
  offsetMs: number;
  songVolume: number;
  fxVolume: number;
  muted: boolean;
  /** The gold spark trail, won by two Crowd Echoes in one run. */
  sparksUnlocked: boolean;
  sparksOn: boolean;
  /** Which practice lessons this phone has seen. */
  taught: { taps: boolean; holds: boolean; pairs: boolean };
}

export const OFFSET_LIMIT_MS = 250;

export function defaultSave(): BeatBoltSave {
  return {
    difficulty: "easy",
    songId: "rooftop-rush",
    daily: null,
    bests: {},
    offsetMs: 0,
    songVolume: 0.9,
    fxVolume: 0.6,
    muted: false,
    sparksUnlocked: false,
    sparksOn: true,
    taught: { taps: false, holds: false, pairs: false },
  };
}

function storage(): StorageLike | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function clamp(value: unknown, lo: number, hi: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(lo, Math.min(hi, value)) : fallback;
}

export function loadSave(store: StorageLike | null = storage()): BeatBoltSave {
  const base = defaultSave();
  let raw: unknown;
  try {
    const text = store?.getItem(SAVE_KEY);
    raw = text ? JSON.parse(text) : null;
  } catch {
    raw = null;
  }
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<BeatBoltSave>;
  const bests: Record<string, number> = {};
  if (r.bests && typeof r.bests === "object") {
    for (const [k, v] of Object.entries(r.bests)) {
      if (typeof v === "number" && Number.isFinite(v) && v >= 0) bests[k] = Math.round(v);
    }
  }
  const taught = (r.taught ?? {}) as Partial<BeatBoltSave["taught"]>;
  const daily = r.daily as Partial<NonNullable<BeatBoltSave["daily"]>> | null | undefined;
  return {
    difficulty: DIFFICULTIES.includes(r.difficulty as Difficulty) ? (r.difficulty as Difficulty) : base.difficulty,
    songId: typeof r.songId === "string" && /^[a-z0-9-]{1,40}$/.test(r.songId) ? r.songId : base.songId,
    daily:
      daily && typeof daily.key === "string" && typeof daily.best === "number" && Number.isFinite(daily.best)
        ? { key: daily.key, best: Math.max(0, Math.round(daily.best)) }
        : null,
    bests,
    offsetMs: Math.round(clamp(r.offsetMs, -OFFSET_LIMIT_MS, OFFSET_LIMIT_MS, 0)),
    songVolume: clamp(r.songVolume, 0, 1, base.songVolume),
    fxVolume: clamp(r.fxVolume, 0, 1, base.fxVolume),
    muted: r.muted === true,
    sparksUnlocked: r.sparksUnlocked === true,
    sparksOn: r.sparksOn !== false,
    taught: { taps: taught.taps === true, holds: taught.holds === true, pairs: taught.pairs === true },
  };
}

/** False when the phone wouldn't keep it. The game carries on either way. */
export function writeSave(save: BeatBoltSave, store: StorageLike | null = storage()): boolean {
  try {
    if (!store) return false;
    store.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** A best is kept per player, song, difficulty and chart version. */
export function bestKey(profile: string, track: string, difficulty: Difficulty, chartVersion: number): string {
  return `${profile || "guest"}|${track}|${difficulty}|v${chartVersion}`;
}

/**
 * Record a score. True only when it is strictly higher than the best before,
 * so matching your best is not a new record.
 */
export function recordBest(save: BeatBoltSave, key: string, score: number): boolean {
  const before = save.bests[key];
  if (before !== undefined && score <= before) return false;
  save.bests[key] = score;
  return true;
}

/**
 * A first-ever run happens before the player has typed initials, so its best
 * lands under "guest". The first named profile that has no bests of its own
 * takes those over (once), so the score they just set doesn't vanish from the
 * title card the moment they sign their initials.
 */
export function adoptGuestBests(save: BeatBoltSave, profile: string): boolean {
  if (!profile || profile === "guest") return false;
  const mine = `${profile}|`;
  const keys = Object.keys(save.bests);
  if (keys.some((k) => k.startsWith(mine))) return false;
  const guest = keys.filter((k) => k.startsWith("guest|"));
  if (guest.length === 0) return false;
  for (const k of guest) {
    save.bests[mine + k.slice("guest|".length)] = save.bests[k]!;
    delete save.bests[k];
  }
  return true;
}

/** Today's daily best so far, or undefined: yesterday's doesn't count today. */
export function dailyBest(save: BeatBoltSave, key: string): number | undefined {
  return save.daily && save.daily.key === key ? save.daily.best : undefined;
}

/** Record a daily run. True when it beats today's best (or is today's first). */
export function recordDaily(save: BeatBoltSave, key: string, score: number): boolean {
  const before = dailyBest(save, key);
  if (before !== undefined && score <= before) return false;
  save.daily = { key, best: score };
  return true;
}

/** Which lessons a difficulty's practice teaches. */
export function lessonsFor(difficulty: Difficulty): (keyof BeatBoltSave["taught"])[] {
  if (difficulty !== "expert") return ["taps", "holds"];
  return ["taps", "holds", "pairs"];
}

export function needsPractice(save: BeatBoltSave, difficulty: Difficulty): boolean {
  return lessonsFor(difficulty).some((lesson) => !save.taught[lesson]);
}

/** Clicks the calibration plays, and how many of the first are warm-up. */
export const CALIBRATION_CLICKS = 12;
export const CALIBRATION_WARMUP = 4;

/**
 * The calibration result: the median of (tap - nearest click) over the taps
 * after the warm-up clicks, clamped to +/-250 ms. Positive means this player
 * on this phone lands late, so the game moves its line later to meet them.
 * Null when there weren't enough taps to trust.
 */
export function calibrate(clicks: readonly number[], taps: readonly number[]): number | null {
  const counted = clicks.slice(CALIBRATION_WARMUP);
  if (counted.length === 0) return null;
  const interval = counted.length > 1 ? counted[1]! - counted[0]! : 500;
  const from = counted[0]! - interval / 2;
  const diffs: number[] = [];
  for (const tap of taps) {
    if (tap < from) continue;
    let nearest = counted[0]!;
    for (const c of counted) if (Math.abs(tap - c) < Math.abs(tap - nearest)) nearest = c;
    diffs.push(tap - nearest);
  }
  if (diffs.length < 4) return null;
  diffs.sort((a, b) => a - b);
  const mid = diffs.length >> 1;
  const median = diffs.length % 2 ? diffs[mid]! : (diffs[mid - 1]! + diffs[mid]!) / 2;
  return Math.round(Math.max(-OFFSET_LIMIT_MS, Math.min(OFFSET_LIMIT_MS, median)));
}

/** "a little early", in words, from the run's mean offset. */
export function tendency(meanOffset: number | null): string {
  if (meanOffset === null) return "";
  const ms = Math.round(Math.abs(meanOffset));
  if (ms < 12) return "Right on the beat.";
  return meanOffset < 0 ? `A touch early, by ${ms} ms on average.` : `A touch late, by ${ms} ms on average.`;
}
