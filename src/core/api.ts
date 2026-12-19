/**
 * Leaderboard client.
 *
 * Every submission path assumes the network might not be there. A score earned
 * on a plane or in a basement goes into a local queue and is uploaded the next
 * time a request succeeds, so the player never loses a run to connectivity.
 */

import {
  loadQueue,
  loadVisitorId,
  saveQueue,
  type Player,
  type QueuedScore,
} from "./storage";
import type { HomePicks } from "./homePicks";

export interface LeaderboardRow {
  initials: string;
  score: number;
  wave: number;
  duration_ms: number;
  created_at: number;
  /** 1 when this row is the calling device's own entry. */
  is_you?: number;
}

export type SubmitResult =
  | { status: "submitted"; rank: number | null }
  | { status: "queued" }
  | { status: "rejected"; reason: string };

/** Give up rather than hang the game-over screen on a dead network. */
const TIMEOUT_MS = 6000;

export async function fetchLeaderboard(
  gameId: string,
  period: "all" | "week" = "all",
  limit = 20,
  deviceId = "",
  boardId = "",
): Promise<LeaderboardRow[]> {
  const url =
    `/api/scores?game=${encodeURIComponent(gameId)}&period=${period}&limit=${limit}` +
    (deviceId ? `&device=${encodeURIComponent(deviceId)}` : "") +
    (boardId ? `&board=${encodeURIComponent(boardId)}` : "");
  const response = await request(url, { method: "GET" });
  if (!response?.ok) throw new Error("leaderboard_unavailable");
  const data = (await response.json()) as { scores?: LeaderboardRow[] };
  return data.scores ?? [];
}

export async function fetchMyScores(
  gameId: string,
  deviceId: string,
): Promise<LeaderboardRow[]> {
  const url = `/api/scores/me?game=${encodeURIComponent(gameId)}&device=${encodeURIComponent(deviceId)}`;
  const response = await request(url, { method: "GET" });
  if (!response?.ok) throw new Error("leaderboard_unavailable");
  const data = (await response.json()) as { scores?: LeaderboardRow[] };
  return data.scores ?? [];
}

export async function submitScore(
  entry: QueuedScore,
  player: Player,
): Promise<SubmitResult> {
  const result = await send(entry, player);
  if (result.status === "queued") {
    enqueue(entry);
  } else {
    // A successful round-trip means we're online -- good moment to drain
    // anything stranded from an earlier offline session.
    void flushQueue(player);
  }
  return result;
}

/** Try to upload everything sitting in the offline queue. */
export async function flushQueue(player: Player): Promise<number> {
  const queue = loadQueue();
  if (queue.length === 0) return 0;

  const remaining: QueuedScore[] = [];
  let uploaded = 0;

  for (const entry of queue) {
    const result = await send(entry, player);
    if (result.status === "submitted") {
      uploaded += 1;
    } else if (result.status === "queued") {
      // Still offline. Keep this one and stop -- no point hammering.
      remaining.push(entry);
    }
    // "rejected" means the server refused it on its merits; retrying forever
    // would just keep failing, so it's dropped.
  }

  saveQueue(remaining);
  return uploaded;
}

/**
 * Send a feedback note. Returns false on any failure so the UI can keep the
 * player's text in the box and let them retry -- silently swallowing someone's
 * typed-out bug report would be worse than telling them it didn't send.
 */
/** What a note is about, when it was sent from inside a game. */
export interface FeedbackAbout {
  /** The game's id. */
  game?: string;
  /** "bug", "idea" or "love", if the player picked one. */
  kind?: string;
  /** Where in the game, from GameInstance.feedbackContext. */
  at?: string;
}

export async function submitFeedback(
  message: string,
  player: Player | null,
  about: FeedbackAbout = {},
): Promise<boolean> {
  const response = await request("/api/feedback", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      deviceId: player?.deviceId ?? "anonymous-device-00",
      initials: player?.initials ?? null,
      context: describeEnvironment(about),
    }),
  });
  return response?.ok ?? false;
}

/** Don't count a restart-tap-restart flurry as a dozen plays. */
const PLAY_PING_GAP_MS = 10_000;
const lastPlayPing = new Map<string, number>();

/**
 * Tell the server a game was started, for the play counts on /admin.
 * Fire-and-forget: never awaited by gameplay, never queued when offline, and
 * any failure is ignored -- a missed count is fine, a stalled game isn't.
 */
export function reportPlay(gameId: string): void {
  const now = Date.now();
  const last = lastPlayPing.get(gameId) ?? 0;
  if (now - last < PLAY_PING_GAP_MS) return;
  lastPlayPing.set(gameId, now);
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  void request("/api/plays", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      gameId,
      deviceId: loadVisitorId(),
      installed: isInstalled(),
      version: __APP_VERSION__,
    }),
  });
}

function isInstalled(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Enough detail to act on a report without interrogating the reporter. */
function describeEnvironment(about: FeedbackAbout = {}): string {
  const installed = window.matchMedia("(display-mode: standalone)").matches;
  // The game and what it's about go first: the server keeps 500 characters,
  // and if anything is cut it should be the end of the browser's name.
  return JSON.stringify({
    ...(about.game ? { game: about.game } : {}),
    ...(about.kind ? { kind: about.kind } : {}),
    ...(about.at ? { at: about.at.slice(0, 60) } : {}),
    v: __APP_VERSION__,
    screen: `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`,
    installed,
    ua: navigator.userAgent.slice(0, 180),
  });
}

function enqueue(entry: QueuedScore): void {
  const queue = loadQueue();
  queue.push(entry);
  saveQueue(queue);
}

async function send(entry: QueuedScore, player: Player): Promise<SubmitResult> {
  const response = await request("/api/scores", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      gameId: entry.gameId,
      initials: player.initials,
      deviceId: player.deviceId,
      score: entry.score,
      wave: entry.wave,
      durationMs: entry.durationMs,
      // Omitted for ordinary runs, so the server falls back to 'global' and
      // every existing game keeps posting exactly what it always did.
      ...(entry.boardId ? { boardId: entry.boardId } : {}),
    }),
  });

  if (!response) return { status: "queued" }; // network failure or timeout

  if (response.ok) {
    const data = (await response.json()) as { rank?: number | null };
    return { status: "submitted", rank: data.rank ?? null };
  }

  // 429 is transient -- keep it for later. Other 4xx are permanent refusals.
  if (response.status === 429 || response.status >= 500) {
    return { status: "queued" };
  }

  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return { status: "rejected", reason: data.error ?? `http_${response.status}` };
}

/** fetch with a timeout; resolves to null when the network is unavailable. */
async function request(
  url: string,
  init: RequestInit,
): Promise<Response | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The home screen's TOP 4 THIS WEEK and which cabinets were played lately
 * (worker/home.ts). Null with no signal, or anything else wrong: the home
 * screen then draws from what it had last time.
 */
export async function fetchHomePicks(): Promise<HomePicks | null> {
  const response = await request("/api/home", { method: "GET" });
  if (!response?.ok) return null;
  try {
    return asHomePicks(await response.json());
  } catch {
    return null;
  }
}

/** A stored or fetched answer, checked, or null if it isn't one. */
export function asHomePicks(value: unknown): HomePicks | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Partial<HomePicks>;
  const ids = (list: unknown) => Array.isArray(list) && list.every((id) => typeof id === "string");
  if (typeof v.week !== "string" || !ids(v.top) || !ids(v.active)) return null;
  return { week: v.week, top: v.top as string[], pinned: v.pinned === true, active: v.active as string[] };
}
