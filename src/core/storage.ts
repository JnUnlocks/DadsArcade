/**
 * Local persistence: who you are, how you like the game set up, your personal
 * bests, and scores that haven't reached the server yet.
 *
 * Everything degrades gracefully -- private browsing modes can throw on
 * localStorage access, and a thrown error here should never stop the game.
 */

import { addFinish, type DayLog, parseDayLog } from "./streak.ts";
import type { OfferMemory } from "./reminderOffer.ts";
import { EXISTING } from "./welcome.ts";
import { type InstallNudge, MAX_CLOSES, parseNudge } from "./installNudge.ts";

const KEY_PLAYER = "hyperdrive.player";
const KEY_SETTINGS = "hyperdrive.settings";
const KEY_BESTS = "hyperdrive.bests";
const KEY_QUEUE = "hyperdrive.queue";
const KEY_SEEN_VERSION = "hyperdrive.seenVersion";
const KEY_DAILY_SEEN = "hyperdrive.dailySeen";
const KEY_PLAYS = "hyperdrive.plays";
const KEY_RECENT = "hyperdrive.recent";
const KEY_HOME = "hyperdrive.home";
const KEY_REMINDER_OFFER = "hyperdrive.reminderOffer";
const KEY_STREAK_DAYS = "hyperdrive.streak.days";
const KEY_STREAK_CHEERED = "hyperdrive.streak.cheered";
const KEY_OFFLINE_READY = "hyperdrive.offline-ready";
/** Anonymous id for play counts, made before the player ever enters initials. */
const KEY_VISITOR = "hyperdrive.visitor";
/** The day this phone first opened the arcade, or "existing" (see core/welcome.ts). */
const KEY_FIRST_SEEN = "hyperdrive.firstSeen";
/** v0.36 to v0.59: set when a newcomer turned down the home-screen offer. */
const KEY_INSTALL_DECLINED = "hyperdrive.installDeclined";
/** The home-screen offer's closes and snooze (core/installNudge.ts). */
const KEY_INSTALL_NUDGE = "hyperdrive.installNudge";

export interface Player {
  /** Three-character arcade initials, the way the machine asked for them. */
  initials: string;
  /** Stable anonymous id so "my scores" works without accounts. */
  deviceId: string;
}

/** The order the arcade menu shows its cabinets in. */
export type MenuSort = "arcade" | "played" | "name";

export interface Settings {
  autofire: boolean;
  crt: boolean;
  muted: boolean;
  volume: number;
  /**
   * Music has its own switch, separate from the effects mute.
   *
   * A looping tune is the first thing an adult in the room wants off and the
   * last thing a child does; tying it to `muted` would mean silencing the
   * whole arcade to stop the melody.
   */
  music: boolean;
  reducedMotion: boolean;
  /** The phone buzzing on a big score. Off for anyone who finds it a nuisance. */
  haptics: boolean;
  highContrast: boolean;
  largeText: boolean;
  sensitivity: number;
  /** Set once the first-run instructions have been dismissed. */
  seenHowTo: boolean;
  menuSort: MenuSort;
}

/** A score waiting to be uploaded (recorded while offline). */
export interface QueuedScore {
  gameId: string;
  score: number;
  wave: number;
  durationMs: number;
  playedAt: number;
  /**
   * Which board it belongs on. Absent means the game's main board.
   *
   * It has to ride along in the queue rather than being recomputed at upload
   * time: a daily-challenge run played offline on Saturday and uploaded on
   * Monday still belongs on Saturday's board.
   */
  boardId?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  autofire: true,
  crt: true,
  muted: false,
  volume: 0.7,
  music: true,
  reducedMotion: false,
  haptics: true,
  highContrast: false,
  largeText: false,
  sensitivity: 1.15,
  seenHowTo: false,
  menuSort: "arcade",
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as object) } as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded or storage disabled -- not worth interrupting play.
  }
}

export function loadSettings(): Settings {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(KEY_SETTINGS);
  } catch {
    stored = null;
  }

  // On a genuinely fresh install, seed from the OS accessibility preferences.
  // Only here -- once the player has their own saved settings, their explicit
  // choice wins, otherwise toggling "reduce motion" off would silently snap
  // back on for anyone with the system preference enabled.
  if (!stored) {
    return {
      ...DEFAULT_SETTINGS,
      reducedMotion: prefers("(prefers-reduced-motion: reduce)"),
      highContrast: prefers("(prefers-contrast: more)"),
    };
  }

  return read<Settings>(KEY_SETTINGS, DEFAULT_SETTINGS);
}

function prefers(query: string): boolean {
  try {
    return window.matchMedia(query).matches;
  } catch {
    return false;
  }
}

export function saveSettings(settings: Settings): void {
  write(KEY_SETTINGS, settings);
}

export function loadPlayer(): Player | null {
  try {
    const raw = localStorage.getItem(KEY_PLAYER);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Player>;
    if (!parsed.initials || !parsed.deviceId) return null;
    return { initials: parsed.initials, deviceId: parsed.deviceId };
  } catch {
    return null;
  }
}

export function savePlayer(player: Player): void {
  write(KEY_PLAYER, player);
}

/**
 * The device id for a new player. Reuses the anonymous visitor id that play
 * counts have already been using, so a phone is one device on /admin from its
 * first tap, not one before initials and another after.
 */
export function createDeviceId(): string {
  return loadVisitorId();
}

/** Stable per-browser id: the player's device id once they have one. */
export function loadVisitorId(): string {
  const player = loadPlayer();
  if (player) return player.deviceId;
  try {
    const existing = localStorage.getItem(KEY_VISITOR);
    if (existing && existing.length >= 8) return existing;
    const fresh = randomId();
    localStorage.setItem(KEY_VISITOR, fresh);
    return fresh;
  } catch {
    return randomId();
  }
}

function randomId(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Personal best score per game id. */
export function loadBests(): Record<string, number> {
  return read<Record<string, number>>(KEY_BESTS, {});
}

/** Records a score and reports whether it beat the previous personal best. */
export function recordBest(gameId: string, score: number): boolean {
  const bests = loadBests();
  const previous = bests[gameId] ?? 0;
  if (score <= previous) return false;
  bests[gameId] = score;
  write(KEY_BESTS, bests);
  return true;
}

export function loadQueue(): QueuedScore[] {
  try {
    const raw = localStorage.getItem(KEY_QUEUE);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedScore[]) : [];
  } catch {
    return [];
  }
}

export function saveQueue(queue: QueuedScore[]): void {
  // Cap it: if someone plays offline for a month we don't want an unbounded
  // blob, and only the best runs are worth uploading anyway.
  const trimmed = [...queue].sort((a, b) => b.score - a.score).slice(0, 50);
  write(KEY_QUEUE, trimmed);
}

/**
 * The newest release whose notes this player has opened.
 *
 * Drives the "NEW" badge on the menu. Kept as its own tiny key rather than
 * inside Settings, because it isn't a preference and shouldn't reset with one.
 */
export function loadSeenVersion(): string | null {
  try {
    return localStorage.getItem(KEY_SEEN_VERSION);
  } catch {
    return null;
  }
}

export function saveSeenVersion(version: string): void {
  try {
    localStorage.setItem(KEY_SEEN_VERSION, version);
  } catch {
    // Storage disabled -- worst case the badge shows again next time.
  }
}

/**
 * The last calendar day (local `dailyKey()`) a player actually entered a
 * game's daily challenge, keyed by game id.
 *
 * Drives the "TODAY" badge on that game's cabinet. It's set when the daily
 * mode is *entered*, not when the game's cabinet is merely opened -- so
 * picking Shop Day over Today's Special doesn't quietly clear a badge whose
 * whole point is to point at the mode they didn't pick.
 */
export function loadDailySeen(): Record<string, string> {
  return read<Record<string, string>>(KEY_DAILY_SEEN, {});
}

export function markDailySeen(gameId: string, dateKey: string): void {
  const seen = loadDailySeen();
  seen[gameId] = dateKey;
  write(KEY_DAILY_SEEN, seen);
}

/**
 * Which dailies were finished on which day, for the arcade's daily streak
 * (core/streak.ts works the streak out from it).
 *
 * Called at the moment a daily is *finished* -- won or lost -- with the day
 * that daily was started on, which is why it can't share markDailySeen: that
 * one is written on the way in, and opening a puzzle isn't playing it.
 */
export function loadDayLog(): DayLog {
  try {
    const raw = localStorage.getItem(KEY_STREAK_DAYS);
    return parseDayLog(raw ? JSON.parse(raw) : null);
  } catch {
    return {};
  }
}

export function markDailyDone(gameId: string, dateKey: string): void {
  const log = loadDayLog();
  const next = addFinish(log, gameId, dateKey);
  if (next !== log) write(KEY_STREAK_DAYS, next);
}

/** What the menu remembers about offering a daily reminder (core/reminderOffer.ts). */
export function loadReminderOffer(): OfferMemory {
  const stored = read<Partial<OfferMemory>>(KEY_REMINDER_OFFER, {});
  return {
    shownOn: typeof stored.shownOn === "string" ? stored.shownOn : "",
    declines: typeof stored.declines === "number" ? stored.declines : 0,
  };
}

export function saveReminderOffer(memory: OfferMemory): void {
  write(KEY_REMINDER_OFFER, memory);
}

/** Whether this device has ever finished saving the arcade for offline play (core/offline.ts). */
export const loadOfflineReady = (): boolean => read<{ ready: boolean }>(KEY_OFFLINE_READY, { ready: false }).ready;
export const saveOfflineReady = (): void => write(KEY_OFFLINE_READY, { ready: true });

/** The last day the menu cheered for the streak being lit, so it cheers once. */
export function loadStreakCheered(): string {
  return read<{ day: string }>(KEY_STREAK_CHEERED, { day: "" }).day;
}

export function saveStreakCheered(dateKey: string): void {
  write(KEY_STREAK_CHEERED, { day: dateKey });
}

/**
 * How many times each cabinet has been opened on this device, keyed by game
 * id. Drives the menu's MOST PLAYED order.
 *
 * Local on purpose: it works with no signal, costs the scoreboard nothing, and
 * "the ones I play" is what puts a person's own favourites at the top. The
 * server keeps its own cross-device counts for /admin (see reportPlay).
 */
export function loadPlayCounts(): Record<string, number> {
  return read<Record<string, number>>(KEY_PLAYS, {});
}

export function countPlay(gameId: string): void {
  const plays = loadPlayCounts();
  plays[gameId] = (plays[gameId] ?? 0) + 1;
  write(KEY_PLAYS, plays);
  const recent = loadRecent().filter((id) => id !== gameId);
  write(KEY_RECENT, [gameId, ...recent].slice(0, 6));
}

/**
 * The cabinets this device opened most recently, newest first: the home
 * screen's PICK UP WHERE YOU LEFT OFF. Empty on a phone that has never
 * played, which hides the row.
 *
 * A phone that played before this list existed (v0.62.0) has counts but no
 * order, so until its next game it gets its most-played few instead: close
 * enough, and better than a row that only appears after another game.
 */
export function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(KEY_RECENT);
    if (raw) {
      const list = JSON.parse(raw) as unknown;
      if (Array.isArray(list)) return list.filter((id): id is string => typeof id === "string");
    }
  } catch {
    // Fall through to the counts.
  }
  return Object.entries(loadPlayCounts())
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);
}

/** The last answer from /api/home, for drawing the row with no signal. */
export function loadHomePicks(): unknown {
  try {
    const raw = localStorage.getItem(KEY_HOME);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

export function saveHomePicks(picks: unknown): void {
  write(KEY_HOME, picks);
}

/**
 * The day this phone first opened the arcade, written on its first launch and
 * never again. A phone that already holds anything the arcade writes had it
 * before the first-seen mark existed, so it is marked EXISTING and is never
 * treated as a newcomer. Call before anything else writes to storage.
 */
export function initFirstSeen(today: string): string {
  try {
    const stored = localStorage.getItem(KEY_FIRST_SEEN);
    if (stored) return stored;
    const before = [
      KEY_PLAYER,
      KEY_VISITOR,
      KEY_PLAYS,
      KEY_SETTINGS,
      KEY_BESTS,
      KEY_SEEN_VERSION,
      KEY_STREAK_DAYS,
    ].some((key) => localStorage.getItem(key) !== null);
    const mark = before ? EXISTING : today;
    localStorage.setItem(KEY_FIRST_SEEN, mark);
    return mark;
  } catch {
    // No storage at all: nothing would be remembered anyway, so don't offer.
    return EXISTING;
  }
}

/**
 * The home-screen offer's record. A phone that said NOT NOW to the old card
 * is carried over once, and the result saved, so its snooze runs from the
 * day it updated rather than from every day it opens the arcade.
 */
export function loadInstallNudge(today: string): InstallNudge {
  let stored: string | null;
  let oldDecline: boolean;
  try {
    stored = localStorage.getItem(KEY_INSTALL_NUDGE);
    oldDecline = localStorage.getItem(KEY_INSTALL_DECLINED) !== null;
  } catch {
    // No storage at all: a close couldn't be remembered, so the card would
    // be back on every visit. Leave it to the GET THE APP line.
    return { closes: MAX_CLOSES, until: null, added: false };
  }
  let raw: unknown = null;
  try {
    raw = stored ? (JSON.parse(stored) as unknown) : null;
  } catch {
    // A damaged record: start fresh.
  }
  const nudge = parseNudge(raw, oldDecline, today);
  if (raw === null && oldDecline) saveInstallNudge(nudge);
  return nudge;
}

export function saveInstallNudge(nudge: InstallNudge): void {
  write(KEY_INSTALL_NUDGE, nudge);
}
