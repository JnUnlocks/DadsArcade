/**
 * GET /api/home: the home screen's TOP 4 THIS WEEK and which cabinets have
 * been played lately. Plus /admin's Pin to Featured.
 *
 * Cheap on purpose. Every visit reads three tiny rows from home_state; the
 * play_days scans behind them run once a week (most played, 14 days) and once
 * a day (played in the last 7 days), by whichever visit comes first, and are
 * kept. Phones also keep the answer for 15 minutes (Cache-Control) and in
 * their own storage for when there's no signal.
 *
 * The rules for the four themselves are in src/core/homePicks.ts.
 */

import {
  type HomePicks,
  NEVER_FEATURED,
  NOT_IN_TOP,
  newYorkDay,
  pickTopFour,
  rotationFeatured,
  TOP_WINDOW_DAYS,
  weekKey,
} from "../src/core/homePicks.ts";

interface HomeEnv {
  DB: D1Database;
}

const DAY_MS = 86_400_000;
const GAME_ID_RE = /^[a-z0-9-]{1,32}$/;
/** The arcade's own order, for filling the row in a quiet fortnight. */
const FALLBACK = ["plasma-sort", "letter-lock", "sudoku", "prize-drop", "circuit-climb", "brickfall"];

function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function parseList(value: string | undefined): string[] | null {
  if (!value) return null;
  try {
    const list = JSON.parse(value) as unknown;
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === "string") : null;
  } catch {
    return null;
  }
}

async function readState(env: HomeEnv, keys: string[]): Promise<Map<string, string>> {
  const placeholders = keys.map((_, i) => `?${i + 1}`).join(", ");
  const result = await env.DB.prepare(`SELECT key, value FROM home_state WHERE key IN (${placeholders})`)
    .bind(...keys)
    .all<{ key: string; value: string }>();
  return new Map((result.results ?? []).map((row) => [row.key, row.value]));
}

/**
 * Store a computed row once. INSERT OR IGNORE, so two visits racing on Monday
 * morning both keep whichever was written first, and the older rows of the
 * same kind are cleared out.
 */
async function keep(env: HomeEnv, prefix: string, stamp: string, list: string[]): Promise<void> {
  await env.DB.batch([
    env.DB.prepare(`INSERT OR IGNORE INTO home_state (key, value, updated_at) VALUES (?1, ?2, ?3)`).bind(
      prefix + stamp,
      JSON.stringify(list),
      Date.now(),
    ),
    env.DB.prepare(`DELETE FROM home_state WHERE key LIKE ?1 AND key < ?2`).bind(prefix + "%", prefix + stamp),
  ]);
}

/** The last 14 days' cabinets, most played first. */
async function rankedSince(env: HomeEnv, now: number): Promise<string[]> {
  const since = utcDay(now - (TOP_WINDOW_DAYS - 1) * DAY_MS);
  const result = await env.DB.prepare(
    `SELECT game_id AS id FROM play_days WHERE day >= ?1 GROUP BY game_id ORDER BY SUM(plays) DESC, game_id LIMIT 12`,
  )
    .bind(since)
    .all<{ id: string }>();
  return (result.results ?? []).map((row) => row.id).filter((id) => !NOT_IN_TOP.has(id));
}

/** Every cabinet with a play in the last 7 days. */
async function activeSince(env: HomeEnv, now: number): Promise<string[]> {
  const since = utcDay(now - 6 * DAY_MS);
  const result = await env.DB.prepare(`SELECT DISTINCT game_id AS id FROM play_days WHERE day >= ?1`)
    .bind(since)
    .all<{ id: string }>();
  return (result.results ?? []).map((row) => row.id).sort();
}

interface HomeState {
  week: string;
  ranked: string[];
  active: string[];
  pin: string | null;
}

async function homeState(env: HomeEnv, now: number): Promise<HomeState> {
  const week = weekKey(now);
  const today = newYorkDay(now);
  const state = await readState(env, ["pin", "week:" + week, "active:" + today]);

  let ranked = parseList(state.get("week:" + week));
  if (!ranked) {
    ranked = await rankedSince(env, now);
    await keep(env, "week:", week, ranked);
  }
  let active = parseList(state.get("active:" + today));
  if (!active) {
    active = await activeSince(env, now);
    await keep(env, "active:", today, active);
  }
  return { week, ranked, active, pin: state.get("pin") ?? null };
}

export async function getHome(env: HomeEnv): Promise<Response> {
  const { week, ranked, active, pin } = await homeState(env, Date.now());
  const { top, pinned } = pickTopFour({ week, ranked, pin, fallback: FALLBACK });
  const body: HomePicks = { week, top, pinned, active };
  return new Response(JSON.stringify(body), {
    headers: {
      "Content-Type": "application/json",
      // Short enough that a pin shows up within the quarter hour.
      "Cache-Control": "public, max-age=900",
    },
  });
}

/** /admin: this week's four, how they were chosen, and the pin. */
export async function getAdminHome(env: HomeEnv): Promise<Response> {
  const now = Date.now();
  const { week, ranked, pin } = await homeState(env, now);
  const { top, pinned } = pickTopFour({ week, ranked, pin, fallback: FALLBACK });
  // Every game played in the last 90 days, for the pin picker. A game not
  // out yet (a launch) can still be typed in.
  const seen = await env.DB.prepare(`SELECT DISTINCT game_id AS id FROM play_days WHERE day >= ?1 ORDER BY game_id`)
    .bind(utcDay(now - 89 * DAY_MS))
    .all<{ id: string }>();
  return json({
    week,
    top,
    pinned,
    pin,
    rotation: rotationFeatured(week),
    ranked,
    games: (seen.results ?? []).map((row) => row.id).filter((id) => !NEVER_FEATURED.has(id)),
  });
}

export async function postAdminPin(request: Request, env: HomeEnv): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const gameId = typeof body === "object" && body !== null ? (body as { gameId?: unknown }).gameId : null;
  if (typeof gameId !== "string" || !GAME_ID_RE.test(gameId)) return json({ error: "invalid_game" }, 400);
  if (NEVER_FEATURED.has(gameId) || NOT_IN_TOP.has(gameId)) return json({ error: "not_featurable" }, 400);
  await env.DB.prepare(
    `INSERT INTO home_state (key, value, updated_at) VALUES ('pin', ?1, ?2)
     ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  )
    .bind(gameId, Date.now())
    .run();
  return json({ ok: true });
}

export async function deleteAdminPin(env: HomeEnv): Promise<Response> {
  await env.DB.prepare(`DELETE FROM home_state WHERE key = 'pin'`).run();
  return json({ ok: true });
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
