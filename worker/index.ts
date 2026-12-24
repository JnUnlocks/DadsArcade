/**
 * Dad's Arcade worker: leaderboard API + static site, one deployment.
 *
 * A note on cheating, since it would be easy to oversell what this does.
 * This is a browser game with no server-side simulation, so anyone willing to
 * open devtools can POST a number. What's here raises the bar past casual
 * tampering and keeps the board sane:
 *   - shape and range validation,
 *   - physical plausibility (score vs. time vs. wave),
 *   - a short-window rate limit,
 *   - an admin token for deleting anything silly.
 * It is deliberately NOT cryptographic integrity. For a board shared between
 * family and friends that is the right amount of effort.
 *
 * The plausibility bounds are intentionally generous. Wrongly rejecting a
 * genuine personal best is a much worse outcome here than admitting a fake one.
 */

import { handleCrew } from "./crew";
import { ADMIN_PAGE_HTML } from "./admin-page";
import { type AlertKeys, handleAlerts, sendNoteAlerts } from "./alerts";
import { dueForReminder, isPushEndpoint, isTimeZone, localTime, vapidAuthorization } from "./push";
import { contentRunway } from "./runway";
import { deleteAdminPin, getAdminHome, getHome, postAdminPin } from "./home";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Optional: set via `wrangler secret put ADMIN_TOKEN` to enable deletes and `/admin`. */
  ADMIN_TOKEN?: string;
  /**
   * Per-IP limiter for every write endpoint (wrangler.jsonc "ratelimits").
   * Optional so the Worker still runs if the binding is ever removed.
   */
  WRITE_LIMITER?: RateLimit;
  /**
   * Optional, for the /admin capacity card's live usage numbers. A Cloudflare
   * API token with "Account Analytics: Read", and the account id. Without
   * them the card falls back to row counts from the database itself.
   */
  CF_API_TOKEN?: string;
  CF_ACCOUNT_ID?: string;
  /**
   * Optional, for daily reminders (worker/push.ts). A VAPID key pair from
   * `node scripts/vapid-keys.mjs`, both set with `wrangler secret put`.
   * Without them the arcade never offers reminders.
   */
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
}

/** Workers rate-limit binding, typed here so no types package bump is needed. */
interface RateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

interface ScoreSubmission {
  gameId: string;
  initials: string;
  deviceId: string;
  score: number;
  wave: number;
  durationMs: number;
  boardId: string;
}

const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Ceiling on points per second of play, well above real-world scoring. */
const MAX_POINTS_PER_SECOND = 3000;
/** Ceiling on points per wave reached. */
const MAX_POINTS_PER_WAVE = 15000;
/**
 * Games whose level stops climbing while the score doesn't. Both Brickfall
 * modes top out at level 25 and play on, so from there the per-wave ceiling
 * says nothing about how long the run was: a 28-minute BRICK BLAST game that
 * scored 1,059,276 at level 25 was refused for being over 385,000. At a
 * game's top level only the per-second ceiling applies.
 *
 * Prize Drop reports the biggest prize made, and there are ten: a run that
 * has made the Grand Prize Bot keeps scoring with nowhere higher to report.
 */
const TOP_LEVEL: Readonly<Record<string, number>> = { brickfall: 25, "prize-drop": 10 };
/**
 * Boards whose score has a hard top, keyed "game/board". Thumb Storm scores
 * words a minute over thirty seconds: the fastest typists on a real keyboard
 * manage about 200, on a phone far fewer, so 250 is room to spare.
 */
const BOARD_MAX: Readonly<Record<string, number>> = { "reflex-rush/thumb-storm": 250 };
/** Slack so short, early runs aren't judged too harshly. */
const SCORE_GRACE = 10000;
/**
 * Games scored out of a fixed maximum, whatever the run's length or waves:
 * Beat Bolt scores every song out of 1,000,000, and a song is about a minute,
 * so the per-second ceiling would refuse a good run. A run has to last at
 * least `minMs` -- no song is shorter -- and can't top `max`.
 */
const FIXED_MAX: Readonly<Record<string, { max: number; minMs: number }>> = {
  "beat-bolt": { max: 1_000_000, minMs: 30_000 },
};

/**
 * Games whose daily runs stay on the day's own board and are not folded into
 * the main one. Beat Bolt's main board is its Easy board; its daily is
 * played on Normal with a twist, so folding it in would put Normal runs on
 * the Easy board.
 */
const DAILY_APART: ReadonlySet<string> = new Set(["beat-bolt"]);

/** Submissions allowed per device in the rate-limit window. */
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60_000;

/** Feedback is lower-volume and longer-form, so it gets its own looser limit. */
const FEEDBACK_MAX_LENGTH = 2000;
const FEEDBACK_LIMIT = 5;
const FEEDBACK_WINDOW_MS = 10 * 60_000;

/** Game ids are the leaderboard keys; this is the shape every game uses. */
const GAME_ID_RE = /^[a-z0-9-]{1,32}$/;

/** Workers Free plan daily allowances, shown against usage on /admin. */
export const FREE_PLAN = {
  workerRequests: 100_000,
  d1RowsRead: 5_000_000,
  d1RowsWritten: 100_000,
} as const;

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Not part of the built SPA and not asset-served: the Worker answers this
    // one directly. `run_worker_first` in wrangler.jsonc must list it, or the
    // asset router's SPA fallback would serve index.html here instead.
    if (url.pathname === "/admin") {
      return request.method === "GET" ? adminPage() : json({ error: "method_not_allowed" }, 405);
    }

    if (!url.pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    try {
      return await route(request, env, url, ctx);
    } catch (error) {
      console.error("Unhandled API error", error);
      return json({ error: "internal_error" }, 500);
    }
  },

  // Hourly (wrangler.jsonc "triggers"): send the reminders that are due, and
  // any feedback alert that had to wait.
  async scheduled(controller, env, ctx): Promise<void> {
    ctx.waitUntil(sendReminders(env, controller.scheduledTime));
    ctx.waitUntil(sendNoteAlerts(env.DB, alertKeys(env), Date.now()));
  },
} satisfies ExportedHandler<Env>;

async function crewRoute(request: Request, env: Env, url: URL): Promise<Response> {
  let input: unknown = Object.fromEntries(url.searchParams);
  if (request.method === "POST") {
    try {
      input = await request.json();
    } catch {
      return json({ error: "invalid_json" }, 400);
    }
  }
  if (typeof input !== "object" || input === null) return json({ error: "invalid_body" }, 400);
  const action = url.pathname.slice("/api/crew".length).replace(/^\//, "");
  const { status, body } = await handleCrew(env.DB, request.method, action, input as Record<string, unknown>, Date.now());
  return json(body, status);
}

function adminPage(): Response {
  return new Response(ADMIN_PAGE_HTML, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

async function route(request: Request, env: Env, url: URL, ctx: ExecutionContext): Promise<Response> {
  const { pathname } = url;

  // Every write goes through the per-IP limiter first. The per-device limits
  // below trust a device id the phone makes up, so on their own anyone could
  // dodge them by sending a new id each time. This one is keyed on the
  // connecting IP, costs no database reads or writes, and a whole family on
  // one wifi stays far below it.
  if (request.method === "POST" || request.method === "DELETE") {
    if (!(await withinIpLimit(request, env))) {
      console.warn("ip_rate_limited", pathname);
      return json({ error: "rate_limited" }, 429);
    }
  }

  if (pathname === "/api/home" && request.method === "GET") {
    return getHome(env);
  }
  if (pathname === "/api/crew" || pathname.startsWith("/api/crew/")) {
    return crewRoute(request, env, url);
  }
  if (pathname === "/api/plays" && request.method === "POST") {
    return postPlay(request, env);
  }
  if (pathname === "/api/reminders/key" && request.method === "GET") {
    return env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
      ? json({ key: env.VAPID_PUBLIC_KEY })
      : json({ error: "not_configured" }, 404);
  }
  if (pathname === "/api/reminders" && request.method === "POST") {
    return postReminder(request, env);
  }
  if (pathname === "/api/reminders" && request.method === "DELETE") {
    return deleteReminder(env, url);
  }
  if (pathname === "/api/scores" && request.method === "GET") {
    return getScores(env, url);
  }
  if (pathname === "/api/scores" && request.method === "POST") {
    return postScore(request, env);
  }
  if (pathname === "/api/scores/me" && request.method === "GET") {
    return getMyScores(env, url);
  }
  if (pathname === "/api/feedback" && request.method === "POST") {
    return postFeedback(request, env, ctx);
  }
  if (pathname === "/api/ghosts/times" && request.method === "GET") {
    return getGhostTimes(env, url);
  }
  if (pathname === "/api/ghosts/racers" && request.method === "GET") {
    return getGhostRacers(env, url);
  }
  if (pathname === "/api/ghosts" && request.method === "GET") {
    return getGhosts(env, url);
  }
  if (pathname === "/api/ghosts" && request.method === "POST") {
    return postGhost(request, env);
  }
  if (pathname.startsWith("/api/scores/") && request.method === "DELETE") {
    return deleteScore(request, env, pathname);
  }
  if (pathname.startsWith("/api/admin/")) {
    if (!isAuthorizedAdmin(request, env)) return json({ error: "forbidden" }, 403);
    if (pathname === "/api/admin/overview" && request.method === "GET") {
      return getAdminOverview(env, url);
    }
    if (pathname === "/api/admin/alerts" || pathname === "/api/admin/alerts/test") {
      return request.method === "GET" ? json({ error: "method_not_allowed" }, 405) : alertsRoute(request, env, url);
    }
    if (pathname === "/api/admin/mine" && request.method === "POST") {
      return postMine(request, env);
    }
    if (pathname === "/api/admin/mine" && request.method === "DELETE") {
      return deleteMine(env, url);
    }
    if (pathname === "/api/admin/home" && request.method === "GET") {
      return getAdminHome(env);
    }
    if (pathname === "/api/admin/featured" && request.method === "POST") {
      return postAdminPin(request, env);
    }
    if (pathname === "/api/admin/featured" && request.method === "DELETE") {
      return deleteAdminPin(env);
    }
    return json({ error: "not_found" }, 404);
  }
  return json({ error: "not_found" }, 404);
}

// ----- Handlers -----

async function getScores(env: Env, url: URL): Promise<Response> {
  const gameId = url.searchParams.get("game")?.trim();
  if (!gameId) return json({ error: "missing_game" }, 400);

  const boardId = url.searchParams.get("board")?.trim() || "global";
  if (!/^[a-z0-9-]{1,40}$/.test(boardId)) return json({ error: "invalid_board" }, 400);
  const limit = clampInt(
    Number(url.searchParams.get("limit")) || DEFAULT_LIMIT,
    1,
    MAX_LIMIT,
  );
  const since =
    url.searchParams.get("period") === "week" ? Date.now() - WEEK_MS : 0;
  // Optional: lets the server flag which row belongs to the caller without
  // ever sending other players' device ids back to the client.
  const deviceId = url.searchParams.get("device")?.trim() ?? "";

  // A game's main board also counts its daily boards. A daily puzzle files
  // each day's runs on that day's own board, which is right for TODAY and
  // left ALL TIME and THIS WEEK empty for a game played mostly as its daily:
  // the crossword had scores every day and an all-time board with nobody on
  // it. A game's daily and free-play runs score on the same scale, so a
  // player's best from either is their best.
  if (boardId === "global") return json({ scores: await mainBoard(env, gameId, since, limit, deviceId) });

  // One row per device: the board should read as a list of players, not the
  // same person's twenty best runs.
  //
  // All-time boards read best_scores, which already holds one row per device,
  // through an index in board order -- so the cost is about `limit` rows
  // however much history exists. The weekly board has to look at this week's
  // runs, and its index keeps that to one game's last 7 days.
  const { results } =
    since === 0
      ? await env.DB.prepare(
          `SELECT initials, score, wave, duration_ms, created_at,
                  (device_id = ?4) AS is_you
             FROM best_scores
            WHERE board_id = ?1 AND game_id = ?2
            ORDER BY score DESC, created_at ASC
            LIMIT ?3`,
        )
          .bind(boardId, gameId, limit, deviceId)
          .all()
      : await env.DB.prepare(
          // SQLite's bare-column rule guarantees the other columns come from
          // the same row that produced MAX(score).
          `SELECT initials,
                  MAX(score) AS score,
                  wave,
                  duration_ms,
                  created_at,
                  (device_id = ?5) AS is_you
             FROM scores
            WHERE board_id = ?1 AND game_id = ?2 AND created_at >= ?3
            GROUP BY device_id
            ORDER BY score DESC, created_at ASC
            LIMIT ?4`,
        )
          .bind(boardId, gameId, since, limit, deviceId)
          .all();

  return json({ scores: results ?? [] });
}

/**
 * A game's main board with its daily boards folded in: each device's best
 * run from any of them. `since` of 0 is all time.
 *
 * Both queries start from the game (idx_best_game_board, and
 * idx_scores_game_created), so they read that game's rows and no other's.
 */
async function mainBoard(
  env: Env,
  gameId: string,
  since: number,
  limit: number,
  deviceId: string,
): Promise<unknown[]> {
  // 'daily.' is the first string after every 'daily-…', so the pair is a
  // range an index can walk, where LIKE 'daily-%' would not be.
  const boards = DAILY_APART.has(gameId)
    ? `(board_id = 'global')`
    : `(board_id = 'global' OR (board_id >= 'daily-' AND board_id < 'daily.'))`;
  const { results } =
    since === 0
      ? await env.DB.prepare(
          // SQLite's bare-column rule: the other columns come from the row
          // that produced MAX(score).
          `SELECT initials, MAX(score) AS score, wave, duration_ms, created_at,
                  (device_id = ?3) AS is_you
             FROM best_scores
            WHERE game_id = ?1 AND ${boards}
            GROUP BY device_id
            ORDER BY score DESC, created_at ASC
            LIMIT ?2`,
        )
          .bind(gameId, limit, deviceId)
          .all()
      : await env.DB.prepare(
          `SELECT initials, MAX(score) AS score, wave, duration_ms, created_at,
                  (device_id = ?4) AS is_you
             FROM scores
            WHERE game_id = ?1 AND created_at >= ?2 AND ${boards}
            GROUP BY device_id
            ORDER BY score DESC, created_at ASC
            LIMIT ?3`,
        )
          .bind(gameId, since, limit, deviceId)
          .all();
  return results ?? [];
}

async function getMyScores(env: Env, url: URL): Promise<Response> {
  const gameId = url.searchParams.get("game")?.trim();
  const deviceId = url.searchParams.get("device")?.trim();
  if (!gameId || !deviceId) return json({ error: "missing_params" }, 400);

  const { results } = await env.DB.prepare(
    `SELECT initials, score, wave, duration_ms, created_at
       FROM scores
      WHERE game_id = ?1 AND device_id = ?2
      ORDER BY score DESC
      LIMIT 10`,
  )
    .bind(gameId, deviceId)
    .all();

  return json({ scores: results ?? [] });
}

async function postScore(request: Request, env: Env): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const submission = validate(body);
  if ("error" in submission) {
    await countRejection(env, submission.error);
    return json(submission, 400);
  }

  const recent = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM scores WHERE device_id = ?1 AND created_at > ?2`,
  )
    .bind(submission.deviceId, Date.now() - RATE_LIMIT_WINDOW_MS)
    .first<{ n: number }>();

  if ((recent?.n ?? 0) >= RATE_LIMIT_MAX) {
    await countRejection(env, "rate_limited");
    return json({ error: "rate_limited" }, 429);
  }

  const now = Date.now();
  // The run goes into history, and into best_scores if it beats this device's
  // best on this board. One batch, so both land or neither does.
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO scores
         (board_id, game_id, initials, device_id, score, wave, duration_ms, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
    ).bind(
      submission.boardId,
      submission.gameId,
      submission.initials,
      submission.deviceId,
      submission.score,
      submission.wave,
      submission.durationMs,
      now,
    ),
    env.DB.prepare(
      // Every SET expression sees the OLD row, so the CASEs all compare
      // against the previous best, not a half-updated one.
      `INSERT INTO best_scores
         (board_id, game_id, device_id, initials, score, wave, duration_ms, created_at, runs)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 1)
       ON CONFLICT (board_id, game_id, device_id) DO UPDATE SET
         runs        = best_scores.runs + 1,
         initials    = excluded.initials,
         wave        = CASE WHEN excluded.score > best_scores.score THEN excluded.wave        ELSE best_scores.wave        END,
         duration_ms = CASE WHEN excluded.score > best_scores.score THEN excluded.duration_ms ELSE best_scores.duration_ms END,
         created_at  = CASE WHEN excluded.score > best_scores.score THEN excluded.created_at  ELSE best_scores.created_at  END,
         score       = CASE WHEN excluded.score > best_scores.score THEN excluded.score       ELSE best_scores.score       END`,
    ).bind(
      submission.boardId,
      submission.gameId,
      submission.deviceId,
      submission.initials,
      submission.score,
      submission.wave,
      submission.durationMs,
      now,
    ),
  ]);

  // Tell the client where it landed, so the game-over screen can say
  // "3rd on the board" instead of just "submitted". Ranked within the board it
  // was actually filed under -- being told you came 4th all-time when you were
  // playing today's challenge would be a lie, and a discouraging one.
  // Reads only the players above this score, via the board index.
  const rank = await env.DB.prepare(
    `SELECT COUNT(*) + 1 AS rank
       FROM best_scores
      WHERE board_id = ?1 AND game_id = ?2 AND score > ?3`,
  )
    .bind(submission.boardId, submission.gameId, submission.score)
    .first<{ rank: number }>();

  return json({ ok: true, rank: rank?.rank ?? null });
}

/**
 * Player feedback. There is no GET counterpart on purpose -- reading it goes
 * through `npm run feedback`, which uses your existing Wrangler login. That
 * means no admin token to leak and no endpoint to secure.
 */
async function postFeedback(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  if (typeof body !== "object" || body === null) {
    return json({ error: "invalid_body" }, 400);
  }
  const raw = body as Record<string, unknown>;

  const message = typeof raw.message === "string" ? raw.message.trim() : "";
  if (message.length === 0) return json({ error: "empty_message" }, 400);
  if (message.length > FEEDBACK_MAX_LENGTH) {
    return json({ error: "message_too_long" }, 400);
  }

  const deviceId = typeof raw.deviceId === "string" ? raw.deviceId.trim() : "";
  if (deviceId.length < 8 || deviceId.length > 64) {
    return json({ error: "invalid_device" }, 400);
  }

  const initials =
    typeof raw.initials === "string"
      ? raw.initials.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3)
      : null;

  const context =
    typeof raw.context === "string" ? raw.context.slice(0, 500) : null;

  const recent = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM feedback WHERE device_id = ?1 AND created_at > ?2`,
  )
    .bind(deviceId, Date.now() - FEEDBACK_WINDOW_MS)
    .first<{ n: number }>();

  if ((recent?.n ?? 0) >= FEEDBACK_LIMIT) {
    return json({ error: "rate_limited" }, 429);
  }

  await env.DB.prepare(
    `INSERT INTO feedback (device_id, initials, message, context, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5)`,
  )
    .bind(deviceId, initials, message, context, Date.now())
    .run();

  // After the answer goes back, so the sender never waits on it.
  ctx.waitUntil(sendNoteAlerts(env.DB, alertKeys(env), Date.now()));

  return json({ ok: true });
}

// ----- Saved races -----

/** A course key as the game issues it, e.g. "mossy-1-k3f9x2". */
const COURSE_RE = /^[a-z0-9-]{1,40}$/;
/** How many other people's runs a race is given, unless it asks for more. */
const GHOSTS_PER_RACE = 3;
/** The most it can ask for: enough to pick the closest few to a time from. */
const GHOSTS_MAX = 12;
/** Rows on a course's fastest-times list. */
const GHOST_TIMES_ROWS = 20;
/** A daily course's runs are kept this many days, then cleared out. */
const DAILY_GHOST_DAYS = 7;
/** A run is a few hundred numbers; this is several times the longest real one. */
const GHOST_LOG_MAX = 4000;
/** The races step 60 times a second. */
const GHOST_STEP_MS = 1000 / 60;

/**
 * The fastest few saved runs of a course, from devices other than the
 * caller's, for the game to replay as the other racers. Device ids never
 * leave the server.
 */
async function getGhosts(env: Env, url: URL): Promise<Response> {
  const gameId = url.searchParams.get("game")?.trim() ?? "";
  const course = url.searchParams.get("course")?.trim() ?? "";
  if (!GAME_ID_RE.test(gameId)) return json({ error: "invalid_game" }, 400);
  if (!COURSE_RE.test(course)) return json({ error: "invalid_course" }, 400);
  const deviceId = url.searchParams.get("device")?.trim() ?? "";
  const limit = clampInt(
    Number(url.searchParams.get("limit")) || GHOSTS_PER_RACE,
    1,
    GHOSTS_MAX,
  );
  // Optional: only this person's runs, for "race against RIL".
  const initials = (url.searchParams.get("initials") ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 3);

  const { results } = await env.DB.prepare(
    `SELECT initials, character, time_ms AS timeMs, log
       FROM ghosts
      WHERE game_id = ?1 AND course = ?2 AND device_id != ?3
        AND (?5 = '' OR initials = ?5)
      ORDER BY time_ms ASC
      LIMIT ?4`,
  )
    .bind(gameId, course, deviceId, limit, initials)
    .all<{ initials: string; character: string; timeMs: number; log: string }>();

  const ghosts = [];
  for (const row of results ?? []) {
    try {
      ghosts.push({ ...row, log: JSON.parse(row.log) as number[] });
    } catch {
      // A row that won't parse is skipped rather than failing the race.
    }
  }
  return json({ ghosts });
}

/**
 * A course's fastest times, one row per device, for the times list. No runs
 * and no device ids: just who, as what, and how fast.
 */
async function getGhostTimes(env: Env, url: URL): Promise<Response> {
  const gameId = url.searchParams.get("game")?.trim() ?? "";
  const course = url.searchParams.get("course")?.trim() ?? "";
  if (!GAME_ID_RE.test(gameId)) return json({ error: "invalid_game" }, 400);
  if (!COURSE_RE.test(course)) return json({ error: "invalid_course" }, 400);
  const deviceId = url.searchParams.get("device")?.trim() ?? "";

  const { results } = await env.DB.prepare(
    `SELECT initials, character, time_ms AS timeMs, (device_id = ?3) AS isYou
       FROM ghosts
      WHERE game_id = ?1 AND course = ?2
      ORDER BY time_ms ASC
      LIMIT ?4`,
  )
    .bind(gameId, course, deviceId, GHOST_TIMES_ROWS)
    .all();
  return json({ times: results ?? [] });
}

/**
 * The initials of everyone else with a saved run in this game, for the
 * "race against" picker. Reads one row per device per course, which stays
 * small because old daily courses are cleared out as new ones are saved.
 */
async function getGhostRacers(env: Env, url: URL): Promise<Response> {
  const gameId = url.searchParams.get("game")?.trim() ?? "";
  if (!GAME_ID_RE.test(gameId)) return json({ error: "invalid_game" }, 400);
  const deviceId = url.searchParams.get("device")?.trim() ?? "";

  const { results } = await env.DB.prepare(
    `SELECT initials, MAX(created_at) AS lastRun
       FROM ghosts
      WHERE game_id = ?1 AND device_id != ?2 AND initials != ''
      GROUP BY initials
      ORDER BY lastRun DESC
      LIMIT 8`,
  )
    .bind(gameId, deviceId)
    .all<{ initials: string }>();
  return json({ racers: (results ?? []).map((r) => r.initials) });
}

/**
 * Save a finished race, if it's this device's fastest on this course.
 *
 * Like scores, this is shape-checked, not proven: the server doesn't run the
 * race. The game replays every run it's handed before showing it, so a
 * made-up one shows as a racer who never finishes, and is dropped.
 */
async function postGhost(request: Request, env: Env): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (typeof body !== "object" || body === null) {
    return json({ error: "invalid_body" }, 400);
  }
  const raw = body as Record<string, unknown>;

  const gameId = typeof raw.gameId === "string" ? raw.gameId.trim() : "";
  if (!GAME_ID_RE.test(gameId)) return json({ error: "invalid_game" }, 400);
  const course = typeof raw.course === "string" ? raw.course.trim() : "";
  if (!COURSE_RE.test(course)) return json({ error: "invalid_course" }, 400);
  const deviceId = typeof raw.deviceId === "string" ? raw.deviceId.trim() : "";
  if (deviceId.length < 8 || deviceId.length > 64) {
    return json({ error: "invalid_device" }, 400);
  }
  // Optional: someone who has never entered initials can still be raced.
  const initials = (typeof raw.initials === "string" ? raw.initials : "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 3);
  const character = typeof raw.character === "string" ? raw.character : "";
  if (!/^[a-z]{1,12}$/.test(character)) return json({ error: "invalid_character" }, 400);

  const timeMs = toInt(raw.timeMs);
  if (timeMs === null || timeMs < 5000 || timeMs > 10 * 60 * 1000) {
    return json({ error: "time_out_of_range" }, 400);
  }

  // Pairs of [step, state]: steps climbing, states 0 to 3, none after the end.
  const log = raw.log;
  if (!Array.isArray(log) || log.length % 2 !== 0 || log.length > GHOST_LOG_MAX) {
    return json({ error: "invalid_log" }, 400);
  }
  const lastStep = Math.ceil(timeMs / GHOST_STEP_MS) + 1;
  let previous = -1;
  for (let i = 0; i < log.length; i += 2) {
    const step: unknown = log[i];
    const state: unknown = log[i + 1];
    if (
      !Number.isInteger(step) ||
      !Number.isInteger(state) ||
      (step as number) <= previous ||
      (step as number) > lastStep ||
      (state as number) < 0 ||
      (state as number) > 3
    ) {
      return json({ error: "invalid_log" }, 400);
    }
    previous = step as number;
  }

  // Only a faster run replaces the saved one. The initials always follow the
  // latest send, so a run made before someone entered theirs gets its name
  // when they do. Every SET expression sees the OLD row.
  const save = env.DB.prepare(
    `INSERT INTO ghosts
       (game_id, course, device_id, initials, character, time_ms, log, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
     ON CONFLICT (game_id, course, device_id) DO UPDATE SET
       initials   = CASE WHEN excluded.initials != '' THEN excluded.initials ELSE ghosts.initials END,
       character  = CASE WHEN excluded.time_ms < ghosts.time_ms THEN excluded.character  ELSE ghosts.character  END,
       log        = CASE WHEN excluded.time_ms < ghosts.time_ms THEN excluded.log        ELSE ghosts.log        END,
       created_at = CASE WHEN excluded.time_ms < ghosts.time_ms THEN excluded.created_at ELSE ghosts.created_at END,
       time_ms    = CASE WHEN excluded.time_ms < ghosts.time_ms THEN excluded.time_ms    ELSE ghosts.time_ms    END`,
  ).bind(gameId, course, deviceId, initials, character, timeMs, JSON.stringify(log), Date.now());

  // A daily course is only raced on its day, so its runs would otherwise pile
  // up for ever: saving one clears out this game's dailies from over a week
  // ago. Daily keys start "daily-YYYYMMDD", so they sort by date and this is
  // a range on the primary key that can only ever match old daily rows.
  if (course.startsWith("daily-")) {
    const cutoff = utcDay(Date.now() - DAILY_GHOST_DAYS * DAY_MS).replace(/-/g, "");
    await env.DB.batch([
      save,
      env.DB.prepare(
        `DELETE FROM ghosts WHERE game_id = ?1 AND course >= 'daily-' AND course < ?2`,
      ).bind(gameId, `daily-${cutoff}`),
    ]);
  } else {
    await save.run();
  }

  return json({ ok: true });
}

/** Without a configured token, admin access is disabled entirely rather than open. */
function isAuthorizedAdmin(request: Request, env: Env): boolean {
  const token = env.ADMIN_TOKEN;
  const provided = request.headers.get("X-Admin-Token");
  return Boolean(token && provided && timingSafeEqual(provided, token));
}

async function deleteScore(
  request: Request,
  env: Env,
  pathname: string,
): Promise<Response> {
  if (!isAuthorizedAdmin(request, env)) return json({ error: "forbidden" }, 403);

  const id = Number(pathname.slice("/api/scores/".length));
  if (!Number.isInteger(id) || id <= 0) return json({ error: "bad_id" }, 400);

  const row = await env.DB.prepare(
    `SELECT board_id, game_id, device_id FROM scores WHERE id = ?1`,
  )
    .bind(id)
    .first<{ board_id: string; game_id: string; device_id: string }>();
  if (!row) return json({ error: "not_found" }, 404);

  // Remove the run, then rebuild that one device's best on that board from
  // what's left (or drop it if nothing is left), so a deleted silly score
  // doesn't live on in best_scores.
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM scores WHERE id = ?1`).bind(id),
    env.DB.prepare(
      `DELETE FROM best_scores WHERE board_id = ?1 AND game_id = ?2 AND device_id = ?3`,
    ).bind(row.board_id, row.game_id, row.device_id),
    env.DB.prepare(
      `INSERT INTO best_scores
         (board_id, game_id, device_id, initials, score, wave, duration_ms, created_at, runs)
       SELECT board_id, game_id, device_id, initials, MAX(score), wave, duration_ms, created_at, COUNT(*)
         FROM scores
        WHERE board_id = ?1 AND game_id = ?2 AND device_id = ?3
        GROUP BY board_id, game_id, device_id`,
    ).bind(row.board_id, row.game_id, row.device_id),
  ]);
  return json({ ok: true });
}

// ----- Plays, limits and counters -----

/** UTC calendar day, matching when Cloudflare's free allowances reset. */
export function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

async function withinIpLimit(request: Request, env: Env): Promise<boolean> {
  if (!env.WRITE_LIMITER) return true;
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  try {
    const { success } = await env.WRITE_LIMITER.limit({ key: ip });
    return success;
  } catch (error) {
    // A limiter hiccup must never lock the family out of their own board.
    console.error("rate limiter failed", error);
    return true;
  }
}

/** Best-effort: a failed counter never turns a 400 into a 500. */
async function countRejection(env: Env, reason: string): Promise<void> {
  try {
    await env.DB.prepare(
      `INSERT INTO rejections (day, reason, n) VALUES (?1, ?2, 1)
       ON CONFLICT (day, reason) DO UPDATE SET n = n + 1`,
    )
      .bind(utcDay(Date.now()), reason.slice(0, 40))
      .run();
  } catch (error) {
    console.error("countRejection failed", error);
  }
}

/**
 * A game was started. Rolled up to one row per device, game and UTC day, so a
 * start costs one row write and the table grows with active devices, not taps.
 */
async function postPlay(request: Request, env: Env): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (typeof body !== "object" || body === null) {
    return json({ error: "invalid_body" }, 400);
  }
  const raw = body as Record<string, unknown>;

  const gameId = typeof raw.gameId === "string" ? raw.gameId.trim() : "";
  if (!GAME_ID_RE.test(gameId)) return json({ error: "invalid_game" }, 400);

  const deviceId = typeof raw.deviceId === "string" ? raw.deviceId.trim() : "";
  if (deviceId.length < 8 || deviceId.length > 64) {
    return json({ error: "invalid_device" }, 400);
  }

  const installed = raw.installed === true ? 1 : 0;
  const version =
    typeof raw.version === "string" && /^[0-9A-Za-z.+-]{1,20}$/.test(raw.version)
      ? raw.version
      : null;

  await env.DB.prepare(
    `INSERT INTO play_days (day, game_id, device_id, plays, installed, version)
     VALUES (?1, ?2, ?3, 1, ?4, ?5)
     ON CONFLICT (day, game_id, device_id) DO UPDATE SET
       plays     = play_days.plays + 1,
       installed = MAX(play_days.installed, excluded.installed),
       version   = COALESCE(excluded.version, play_days.version)`,
  )
    .bind(utcDay(Date.now()), gameId, deviceId, installed, version)
    .run();

  await recordGeo(request, env, deviceId);
  await touchReminder(env, deviceId);

  return json({ ok: true });
}

/**
 * Roughly where a play came from, for /admin's Geo tab: the country and
 * state/region Cloudflare derived for this request. The IP is not stored.
 * Best-effort, like countRejection: a failure here never loses the play.
 */
async function recordGeo(request: Request, env: Env, deviceId: string): Promise<void> {
  const cf = request.cf;
  const country = typeof cf?.country === "string" ? cf.country.toUpperCase() : "";
  // XX is Cloudflare's "unknown"; T1 is Tor. Neither says where anyone is.
  if (!/^[A-Z]{2}$/.test(country) || country === "XX") return;
  const regionCode =
    typeof cf?.regionCode === "string" && /^[A-Za-z0-9-]{1,8}$/.test(cf.regionCode)
      ? cf.regionCode.toUpperCase()
      : null;
  const region = typeof cf?.region === "string" ? cf.region.trim().slice(0, 60) || null : null;
  try {
    await env.DB.prepare(
      `INSERT INTO play_geo (day, device_id, country, region_code, region, plays)
       VALUES (?1, ?2, ?3, ?4, ?5, 1)
       ON CONFLICT (day, device_id) DO UPDATE SET
         plays       = play_geo.plays + 1,
         country     = excluded.country,
         region_code = excluded.region_code,
         region      = excluded.region`,
    )
      .bind(utcDay(Date.now()), deviceId, country, regionCode, region)
      .run();
  } catch (error) {
    console.error("recordGeo failed", error);
  }
}

// ----- Daily reminders (worker/push.ts) -----

/** Who identifies the sender to the push services (RFC 8292 "sub"). */
const PUSH_SUBJECT = "https://play.hyperdrive-arcade.workers.dev";
/** The Workers free plan allows 50 outgoing requests per run; keep clear of it. */
const PUSHES_PER_RUN = 40;

/** What a push to an admin phone is signed with, or null before the secrets are set. */
function alertKeys(env: Env): AlertKeys | null {
  return env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
    ? { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: PUSH_SUBJECT }
    : null;
}

async function alertsRoute(request: Request, env: Env, url: URL): Promise<Response> {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (typeof input !== "object" || input === null) return json({ error: "invalid_body" }, 400);
  const action = url.pathname.slice("/api/admin/alerts".length).replace(/^\//, "");
  const { status, body } = await handleAlerts(
    env.DB, alertKeys(env), request.method, action, input as Record<string, unknown>, Date.now(),
  );
  return json(body, status);
}

/**
 * Turn reminders on for a device, or change its hour. Body: deviceId, the
 * browser's push subscription, the local hour (0-23) and the IANA time zone.
 */
async function postReminder(request: Request, env: Env): Promise<Response> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return json({ error: "not_configured" }, 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (typeof body !== "object" || body === null) return json({ error: "invalid_body" }, 400);
  const raw = body as Record<string, unknown>;

  const deviceId = typeof raw.deviceId === "string" ? raw.deviceId.trim() : "";
  if (deviceId.length < 8 || deviceId.length > 64) return json({ error: "invalid_device" }, 400);
  const endpoint = (raw.subscription as { endpoint?: unknown } | null)?.endpoint;
  if (!isPushEndpoint(endpoint)) return json({ error: "invalid_subscription" }, 400);
  const hour = Number(raw.hour);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return json({ error: "invalid_hour" }, 400);
  if (!isTimeZone(raw.tz)) return json({ error: "invalid_tz" }, 400);

  await env.DB.prepare(
    `INSERT INTO reminders (device_id, endpoint, hour, tz, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT (device_id) DO UPDATE SET
       endpoint = excluded.endpoint, hour = excluded.hour, tz = excluded.tz`,
  )
    .bind(deviceId, endpoint, hour, raw.tz, Date.now())
    .run();
  return json({ ok: true });
}

async function deleteReminder(env: Env, url: URL): Promise<Response> {
  const deviceId = url.searchParams.get("device")?.trim() ?? "";
  if (deviceId.length < 8 || deviceId.length > 64) return json({ error: "invalid_device" }, 400);
  await env.DB.prepare(`DELETE FROM reminders WHERE device_id = ?1`).bind(deviceId).run();
  return json({ ok: true });
}

/**
 * A game was started, so today's reminder isn't needed. Writes only for a
 * device that has reminders on; for everyone else it matches no row.
 */
async function touchReminder(env: Env, deviceId: string): Promise<void> {
  try {
    await env.DB.prepare(`UPDATE reminders SET last_play_at = ?1 WHERE device_id = ?2`)
      .bind(Date.now(), deviceId)
      .run();
  } catch (error) {
    // Before the reminders table exists, or a hiccup: never lose the play.
    console.error("touchReminder failed", error);
  }
}

interface ReminderTarget {
  deviceId: string;
  endpoint: string;
  hour: number;
  tz: string;
  lastSentDay: string | null;
  lastPlayAt: number | null;
}

/**
 * The hourly run: an empty push to every device whose reminder hour it is
 * where they live and who hasn't played today. A push service that says the
 * subscription is gone (404/410) gets the row deleted.
 */
async function sendReminders(env: Env, now: number): Promise<void> {
  const publicKey = env.VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return;

  const { results } = await env.DB.prepare(
    `SELECT device_id AS deviceId, endpoint, hour, tz,
            last_sent_day AS lastSentDay, last_play_at AS lastPlayAt
       FROM reminders`,
  ).all<ReminderTarget>();

  const due = results.filter((row) => dueForReminder(row, now)).slice(0, PUSHES_PER_RUN);
  for (const row of due) {
    try {
      const response = await fetch(row.endpoint, {
        method: "POST",
        headers: {
          Authorization: await vapidAuthorization(row.endpoint, publicKey, privateKey, PUSH_SUBJECT, now),
          TTL: String(6 * 3600),
          Urgency: "normal",
          "Content-Length": "0",
        },
      });
      if (response.status === 404 || response.status === 410) {
        await env.DB.prepare(`DELETE FROM reminders WHERE device_id = ?1`).bind(row.deviceId).run();
      } else if (response.ok) {
        await env.DB.prepare(`UPDATE reminders SET last_sent_day = ?1 WHERE device_id = ?2`)
          .bind(localTime(row.tz, now).day, row.deviceId)
          .run();
      } else {
        console.warn("reminder push refused", response.status, await response.text());
      }
    } catch (error) {
      console.error("reminder push failed", error);
    }
  }
}

// ----- Admin overview -----

interface GameStatsRow {
  gameId: string;
  plays7d: number;
  playsToday: number;
  activeDevices7d: number;
  runsAllTime: number;
  runs7d: number;
  devicesAllTime: number;
  playersAllTime: number;
}

interface PlayerRow {
  initials: string;
  devices: number;
  games: number;
  runs: number;
  lastRun: number | null;
  days30: number;
  runs7d: number;
  mine: boolean;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Devices the admin marked as their own (family, testing), as a SQL subquery.
 * A mark is one device id, or a set of initials -- initials catch every phone
 * and browser that person uses, including ones that appear later. Evaluated in
 * SQL so nothing is copied around; both source tables are tiny.
 */
const MINE_SQL = `(SELECT value FROM mine WHERE kind = 'device'
                    UNION
                   SELECT device_id FROM best_scores
                    WHERE initials IN (SELECT value FROM mine WHERE kind = 'initials'))`;

/**
 * Everything /admin shows, in one round trip. Every query here is shaped to
 * read little: play_days and best_scores are one row per device, and the only
 * reads of the scores history are index ranges bounded by time or LIMIT.
 *
 * By default devices marked as "mine" are left out of every count, so the
 * numbers describe real players. `?mine=include` brings them back.
 */
async function getAdminOverview(env: Env, url: URL): Promise<Response> {
  const now = Date.now();
  const today = utcDay(now);
  const includeMine = url.searchParams.get("mine") === "include";
  const notMine = includeMine ? "1 = 1" : `device_id NOT IN ${MINE_SQL}`;

  const day7 = utcDay(now - 6 * DAY_MS); // today + 6 days back
  const day14 = utcDay(now - 13 * DAY_MS);
  const day30 = utcDay(now - 29 * DAY_MS);
  const weekSince = now - WEEK_MS;
  const since14 = Date.parse(day14 + "T00:00:00Z");
  const since30 = Date.parse(day30 + "T00:00:00Z");
  const since90 = now - 90 * DAY_MS;

  const [
    playsByGame,
    runsByGame,
    runs7dByGame,
    totals,
    returning,
    installSplit,
    versions,
    playsByDay,
    runsByDay,
    gameRunsByDay,
    trackingSince,
    playersAll,
    playersRecent,
    mineList,
    mineCount,
    rejections,
    recentScores,
    feedback,
    dailyBoards,
    tableSizes,
    newByDay,
    playsByGameDay,
    geoCountries,
    geoRegions,
    geoSince,
    feedbackWeek,
  ] = await env.DB.batch([
    env.DB.prepare(
      `SELECT game_id AS gameId,
              SUM(plays) AS plays7d,
              SUM(CASE WHEN day = ?2 THEN plays ELSE 0 END) AS playsToday,
              COUNT(DISTINCT device_id) AS activeDevices7d
         FROM play_days
        WHERE day >= ?1 AND ${notMine}
        GROUP BY game_id`,
    ).bind(day7, today),
    env.DB.prepare(
      `SELECT game_id AS gameId,
              SUM(runs) AS runsAllTime,
              COUNT(*) AS devicesAllTime,
              COUNT(DISTINCT initials) AS playersAllTime
         FROM best_scores
        WHERE board_id = 'global' AND ${notMine}
        GROUP BY game_id`,
    ),
    env.DB.prepare(
      `SELECT game_id AS gameId, COUNT(*) AS runs7d
         FROM scores
        WHERE created_at >= ?1 AND ${notMine}
        GROUP BY game_id`,
    ).bind(weekSince),
    env.DB.prepare(
      `SELECT
         (SELECT COUNT(DISTINCT device_id) FROM play_days WHERE day = ?1 AND ${notMine}) AS devicesToday,
         (SELECT COUNT(DISTINCT device_id) FROM play_days WHERE day >= ?2 AND ${notMine}) AS devices7d,
         (SELECT COALESCE(SUM(plays), 0) FROM play_days WHERE day = ?1 AND ${notMine}) AS playsToday,
         (SELECT COALESCE(SUM(plays), 0) FROM play_days WHERE day >= ?2 AND ${notMine}) AS plays7d,
         (SELECT COUNT(DISTINCT initials) FROM best_scores WHERE ${notMine}) AS playersAllTime,
         (SELECT COUNT(DISTINCT device_id) FROM best_scores WHERE ${notMine}) AS devicesAllTime,
         (SELECT COUNT(*) FROM scores WHERE created_at >= ?3 AND ${notMine}) AS runsToday`,
    ).bind(today, day7, Date.parse(today + "T00:00:00Z")),
    // Devices seen on 2+ different days in the last 30: the "they came back"
    // number, which matters more than any one busy day.
    env.DB.prepare(
      `SELECT COUNT(*) AS returning30d,
              (SELECT COUNT(DISTINCT device_id) FROM play_days WHERE day >= ?1 AND ${notMine}) AS active30d
         FROM (SELECT device_id
                 FROM play_days
                WHERE day >= ?1 AND ${notMine}
                GROUP BY device_id
               HAVING COUNT(DISTINCT day) >= 2)`,
    ).bind(day30),
    env.DB.prepare(
      `SELECT installed, COUNT(DISTINCT device_id) AS devices
         FROM play_days
        WHERE day >= ?1 AND ${notMine}
        GROUP BY installed`,
    ).bind(day7),
    env.DB.prepare(
      `SELECT COALESCE(version, 'unknown') AS version, COUNT(DISTINCT device_id) AS devices
         FROM play_days
        WHERE day >= ?1 AND ${notMine}
        GROUP BY version
        ORDER BY devices DESC`,
    ).bind(day7),
    env.DB.prepare(
      `SELECT day, SUM(plays) AS plays, COUNT(DISTINCT device_id) AS devices
         FROM play_days
        WHERE day >= ?1 AND ${notMine}
        GROUP BY day
        ORDER BY day`,
    ).bind(day30),
    // Saved runs per day for 30 days. Unlike play counts this goes back to
    // before play tracking, so the trend lines have history from day one.
    env.DB.prepare(
      `SELECT date(created_at / 1000, 'unixepoch') AS day,
              COUNT(*) AS runs,
              COUNT(DISTINCT device_id) AS devices,
              COUNT(DISTINCT initials) AS players
         FROM scores
        WHERE created_at >= ?1 AND ${notMine}
        GROUP BY day
        ORDER BY day`,
    ).bind(since30),
    env.DB.prepare(
      `SELECT game_id AS gameId, date(created_at / 1000, 'unixepoch') AS day, COUNT(*) AS runs
         FROM scores
        WHERE created_at >= ?1 AND ${notMine}
        GROUP BY game_id, day`,
    ).bind(since14),
    env.DB.prepare(`SELECT MIN(day) AS since FROM play_days`),
    env.DB.prepare(
      `SELECT initials,
              COUNT(DISTINCT device_id) AS devices,
              COUNT(DISTINCT game_id) AS games,
              SUM(runs) AS runs
         FROM best_scores
        WHERE ${notMine}
        GROUP BY initials`,
    ),
    // Recent activity per player, bounded to 90 days by the time index.
    env.DB.prepare(
      `SELECT initials,
              MAX(created_at) AS lastRun,
              COUNT(DISTINCT CASE WHEN created_at >= ?2
                                  THEN date(created_at / 1000, 'unixepoch') END) AS days30,
              SUM(CASE WHEN created_at >= ?3 THEN 1 ELSE 0 END) AS runs7d
         FROM scores
        WHERE created_at >= ?1 AND ${notMine}
        GROUP BY initials`,
    ).bind(since90, since30, weekSince),
    env.DB.prepare(
      `SELECT kind, value, label, created_at AS createdAt FROM mine ORDER BY created_at DESC`,
    ),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM ${MINE_SQL}`),
    env.DB.prepare(
      `SELECT reason, SUM(n) AS n
         FROM rejections
        WHERE day >= ?1
        GROUP BY reason
        ORDER BY n DESC`,
    ).bind(day7),
    env.DB.prepare(
      `SELECT id, game_id AS gameId, initials, score, board_id AS boardId,
              created_at AS createdAt, (device_id IN ${MINE_SQL}) AS mine
         FROM scores
        ORDER BY created_at DESC
        LIMIT 50`,
    ),
    env.DB.prepare(
      `SELECT initials, message, context, created_at AS createdAt
         FROM feedback
        ORDER BY created_at DESC
        LIMIT 30`,
    ),
    // A range on the primary key's first column, so only daily rows are read.
    env.DB.prepare(
      `SELECT board_id AS boardId,
              SUM(runs) AS scores,
              COUNT(*) AS uniqueDevices,
              COUNT(DISTINCT game_id) AS games,
              MAX(created_at) AS lastPlayed
         FROM best_scores
        WHERE board_id >= 'daily-' AND board_id < 'daily.' AND ${notMine}
        GROUP BY board_id
        ORDER BY boardId DESC
        LIMIT 60`,
    ),
    // What each leaderboard read and each score submit costs grows with these.
    env.DB.prepare(
      `SELECT
         (SELECT COUNT(*) FROM scores) AS scoresRows,
         (SELECT COUNT(*) FROM best_scores) AS bestRows,
         (SELECT COUNT(*) FROM play_days) AS playDayRows,
         (SELECT MAX(n) FROM (SELECT COUNT(*) AS n FROM best_scores
                               WHERE board_id = 'global' GROUP BY game_id)) AS largestBoard`,
    ),
    // Devices by the first day they were ever seen: "new" on that day. This is
    // what a share on socials should move. Reads all of play_days, which is
    // one row per device per game per day and small.
    env.DB.prepare(
      `SELECT first AS day, COUNT(*) AS devices
         FROM (SELECT device_id, MIN(day) AS first
                 FROM play_days
                WHERE ${notMine}
                GROUP BY device_id)
        WHERE first >= ?1
        GROUP BY first
        ORDER BY first`,
    ).bind(day30),
    // Which games each day's plays went to, for the day-by-day table.
    env.DB.prepare(
      `SELECT day, game_id AS gameId, SUM(plays) AS plays
         FROM play_days
        WHERE day >= ?1 AND ${notMine}
        GROUP BY day, game_id`,
    ).bind(day30),
    env.DB.prepare(
      `SELECT country,
              COUNT(DISTINCT device_id) AS devices30d,
              COUNT(DISTINCT CASE WHEN day >= ?2 THEN device_id END) AS devices7d,
              COUNT(DISTINCT CASE WHEN day = ?3 THEN device_id END) AS devicesToday,
              SUM(plays) AS plays30d
         FROM play_geo
        WHERE day >= ?1 AND ${notMine}
        GROUP BY country
        ORDER BY devices30d DESC, plays30d DESC`,
    ).bind(day30, day7, today),
    env.DB.prepare(
      `SELECT country,
              COALESCE(region_code, '') AS regionCode,
              MAX(region) AS region,
              COUNT(DISTINCT device_id) AS devices30d,
              COUNT(DISTINCT CASE WHEN day >= ?2 THEN device_id END) AS devices7d,
              SUM(plays) AS plays30d
         FROM play_geo
        WHERE day >= ?1 AND ${notMine}
        GROUP BY country, regionCode
        ORDER BY devices30d DESC, plays30d DESC
        LIMIT 60`,
    ).bind(day30, day7),
    env.DB.prepare(`SELECT MIN(day) AS since FROM play_geo`),
    // Notes are counted whoever sent them: family feedback is the point.
    env.DB.prepare(`SELECT COUNT(*) AS n FROM feedback WHERE created_at >= ?1`).bind(weekSince),
  ]);

  // Merge the per-game pieces. Games with plays but no leaderboard (Black
  // Disc) and games with scores from before play tracking both show up.
  const games = new Map<string, GameStatsRow>();
  const game = (id: string): GameStatsRow => {
    let row = games.get(id);
    if (!row) {
      row = {
        gameId: id,
        plays7d: 0,
        playsToday: 0,
        activeDevices7d: 0,
        runsAllTime: 0,
        runs7d: 0,
        devicesAllTime: 0,
        playersAllTime: 0,
      };
      games.set(id, row);
    }
    return row;
  };
  for (const r of rows<GameStatsRow>(playsByGame)) Object.assign(game(r.gameId), {
    plays7d: r.plays7d, playsToday: r.playsToday, activeDevices7d: r.activeDevices7d,
  });
  for (const r of rows<GameStatsRow>(runsByGame)) Object.assign(game(r.gameId), {
    runsAllTime: r.runsAllTime, devicesAllTime: r.devicesAllTime, playersAllTime: r.playersAllTime,
  });
  for (const r of rows<GameStatsRow>(runs7dByGame)) game(r.gameId).runs7d = r.runs7d;

  // Per-game runs per day, oldest first, one slot for each of the last 14 days
  // (zeros included) so the client can draw a sparkline without gap logic.
  const days14: string[] = [];
  for (let i = 13; i >= 0; i -= 1) days14.push(utcDay(now - i * DAY_MS));
  const gameRuns: Record<string, number[]> = {};
  for (const r of rows<{ gameId: string; day: string; runs: number }>(gameRunsByDay)) {
    const slot = days14.indexOf(r.day);
    if (slot < 0) continue;
    const series = (gameRuns[r.gameId] ??= days14.map(() => 0));
    series[slot] = r.runs;
  }

  // One row per player (initials). All-time totals come from best_scores; the
  // recency columns from a 90-day window, so a player who has been away longer
  // shows no last-seen date rather than costing a full history scan.
  const recent = new Map(rows<Omit<PlayerRow, "devices" | "games" | "runs" | "mine">>(playersRecent)
    .map((r) => [r.initials, r]));
  const mineInitials = new Set(
    rows<{ kind: string; value: string }>(mineList)
      .filter((m) => m.kind === "initials")
      .map((m) => m.value),
  );
  const players: PlayerRow[] = rows<{ initials: string; devices: number; games: number; runs: number }>(playersAll)
    .map((p) => ({
      ...p,
      lastRun: recent.get(p.initials)?.lastRun ?? null,
      days30: recent.get(p.initials)?.days30 ?? 0,
      runs7d: recent.get(p.initials)?.runs7d ?? 0,
      mine: mineInitials.has(p.initials),
    }))
    .sort((a, b) => (b.lastRun ?? 0) - (a.lastRun ?? 0) || b.runs - a.runs)
    .slice(0, 40);

  const usage = await getCloudflareUsage(env, today);

  return json({
    generatedAt: now,
    today,
    includeMine,
    runway: contentRunway(today),
    totals: rows(totals)[0] ?? {},
    retention: rows(returning)[0] ?? {},
    installSplit: rows(installSplit),
    versions: rows(versions),
    playsByDay: rows(playsByDay),
    runsByDay: rows(runsByDay),
    trackingSince: rows<{ since: string | null }>(trackingSince)[0]?.since ?? null,
    games: [...games.values()].sort((a, b) => b.plays7d - a.plays7d || b.runsAllTime - a.runsAllTime),
    gameRuns,
    players,
    mine: { items: rows(mineList), devices: rows<{ n: number }>(mineCount)[0]?.n ?? 0 },
    rejections: rows(rejections),
    recentScores: rows(recentScores),
    feedback: rows(feedback),
    feedback7d: rows<{ n: number }>(feedbackWeek)[0]?.n ?? 0,
    dailyBoards: rows(dailyBoards),
    newByDay: rows(newByDay),
    playsByGameDay: rows(playsByGameDay),
    geo: {
      since: rows<{ since: string | null }>(geoSince)[0]?.since ?? null,
      countries: rows(geoCountries),
      regions: rows(geoRegions),
    },
    capacity: {
      limits: FREE_PLAN,
      tables: rows(tableSizes)[0] ?? {},
      usage,
    },
  });
}

/**
 * Mark a device, or a set of initials, as "mine" so /admin leaves it out of
 * the player counts. Re-marking just refreshes the label.
 */
async function postMine(request: Request, env: Env): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (typeof body !== "object" || body === null) {
    return json({ error: "invalid_body" }, 400);
  }
  const raw = body as Record<string, unknown>;

  const kind = raw.kind === "device" || raw.kind === "initials" ? raw.kind : null;
  if (!kind) return json({ error: "invalid_kind" }, 400);

  const value = typeof raw.value === "string" ? raw.value.trim() : "";
  const valid =
    kind === "device"
      ? value.length >= 8 && value.length <= 64
      : /^[A-Z0-9]{1,3}$/.test(value);
  if (!valid) return json({ error: "invalid_value" }, 400);

  const label = typeof raw.label === "string" ? raw.label.trim().slice(0, 40) || null : null;

  await env.DB.prepare(
    `INSERT INTO mine (kind, value, label, created_at) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT (kind, value) DO UPDATE SET label = excluded.label`,
  )
    .bind(kind, value, label, Date.now())
    .run();
  return json({ ok: true });
}

async function deleteMine(env: Env, url: URL): Promise<Response> {
  const kind = url.searchParams.get("kind");
  const value = url.searchParams.get("value")?.trim() ?? "";
  if ((kind !== "device" && kind !== "initials") || !value) {
    return json({ error: "invalid_params" }, 400);
  }
  await env.DB.prepare(`DELETE FROM mine WHERE kind = ?1 AND value = ?2`).bind(kind, value).run();
  return json({ ok: true });
}

function rows<T = Record<string, unknown>>(result: D1Result<unknown> | undefined): T[] {
  return (result?.results ?? []) as T[];
}

interface CloudflareUsage {
  source: "cloudflare" | "not_configured" | "error";
  day?: string;
  workerRequests?: number;
  workerErrors?: number;
  d1RowsRead?: number;
  d1RowsWritten?: number;
  message?: string;
}

/**
 * Today's real usage against the free plan, from Cloudflare's GraphQL
 * analytics. Account-wide on purpose: the free allowances are per account, so
 * other Workers and databases on the same login spend from the same pot.
 * Optional: needs CF_API_TOKEN (Account Analytics: Read) and CF_ACCOUNT_ID.
 */
async function getCloudflareUsage(env: Env, day: string): Promise<CloudflareUsage> {
  if (!env.CF_API_TOKEN || !env.CF_ACCOUNT_ID) {
    return { source: "not_configured" };
  }
  const query = `query Usage($account: String!, $day: Date!) {
    viewer {
      accounts(filter: { accountTag: $account }) {
        d1AnalyticsAdaptiveGroups(limit: 1000, filter: { date_geq: $day, date_leq: $day }) {
          sum { rowsRead rowsWritten }
        }
        workersInvocationsAdaptive(limit: 1000, filter: { date_geq: $day, date_leq: $day }) {
          sum { requests errors }
        }
      }
    }
  }`;
  try {
    const response = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.CF_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, variables: { account: env.CF_ACCOUNT_ID, day } }),
    });
    const data = (await response.json()) as {
      data?: {
        viewer?: {
          accounts?: Array<{
            d1AnalyticsAdaptiveGroups?: Array<{ sum: { rowsRead: number; rowsWritten: number } }>;
            workersInvocationsAdaptive?: Array<{ sum: { requests: number; errors: number } }>;
          }>;
        };
      };
      errors?: Array<{ message: string }> | null;
    };
    if (data.errors?.length) {
      return { source: "error", message: (data.errors[0]?.message ?? "unknown").slice(0, 200) };
    }
    const account = data.data?.viewer?.accounts?.[0];
    if (!account) return { source: "error", message: "account not found" };
    const sum = <K extends string>(list: Array<{ sum: Record<K, number> }> | undefined, key: K) =>
      (list ?? []).reduce((total, g) => total + (g.sum[key] ?? 0), 0);
    return {
      source: "cloudflare",
      day,
      d1RowsRead: sum(account.d1AnalyticsAdaptiveGroups, "rowsRead"),
      d1RowsWritten: sum(account.d1AnalyticsAdaptiveGroups, "rowsWritten"),
      workerRequests: sum(account.workersInvocationsAdaptive, "requests"),
      workerErrors: sum(account.workersInvocationsAdaptive, "errors"),
    };
  } catch (error) {
    return { source: "error", message: String(error).slice(0, 200) };
  }
}

// ----- Validation -----

function validate(body: unknown): ScoreSubmission | { error: string } {
  if (typeof body !== "object" || body === null) return { error: "invalid_body" };
  const raw = body as Record<string, unknown>;

  const gameId = typeof raw.gameId === "string" ? raw.gameId.trim() : "";
  if (!GAME_ID_RE.test(gameId)) return { error: "invalid_game" };

  // Absent means the main board, which is what every existing game sends.
  // The charset is deliberately narrow: board ids are concatenated into
  // nothing, but they are player-influenced input that ends up as a stored
  // key, and there is no reason to accept anything but the shape we issue.
  const boardId =
    typeof raw.boardId === "string" && raw.boardId.trim().length > 0
      ? raw.boardId.trim()
      : "global";
  if (!/^[a-z0-9-]{1,40}$/.test(boardId)) return { error: "invalid_board" };

  const deviceId = typeof raw.deviceId === "string" ? raw.deviceId.trim() : "";
  if (deviceId.length < 8 || deviceId.length > 64) {
    return { error: "invalid_device" };
  }

  const initials = (typeof raw.initials === "string" ? raw.initials : "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 3);
  if (initials.length === 0) return { error: "invalid_initials" };

  const score = toInt(raw.score);
  const wave = toInt(raw.wave);
  const durationMs = toInt(raw.durationMs);
  if (score === null || wave === null || durationMs === null) {
    return { error: "invalid_numbers" };
  }
  if (score < 0 || score > 100_000_000) return { error: "score_out_of_range" };
  if (wave < 1 || wave > 9999) return { error: "wave_out_of_range" };
  // Under three seconds nothing meaningful can have happened; over six hours is
  // a stuck tab rather than a run.
  if (durationMs < 3000 || durationMs > 6 * 60 * 60 * 1000) {
    return { error: "duration_out_of_range" };
  }

  const fixed = FIXED_MAX[gameId];
  if (fixed) {
    if (score > fixed.max || durationMs < fixed.minMs) return { error: "implausible_score" };
    return { gameId, initials, deviceId, score, wave, durationMs, boardId };
  }

  const top = TOP_LEVEL[gameId];
  const byWave = top !== undefined && wave >= top ? Infinity : MAX_POINTS_PER_WAVE * wave;
  const ceiling = Math.min(MAX_POINTS_PER_SECOND * (durationMs / 1000), byWave) + SCORE_GRACE;
  if (score > ceiling) return { error: "implausible_score" };
  const boardMax = BOARD_MAX[`${gameId}/${boardId}`];
  if (boardMax !== undefined && score > boardMax) return { error: "implausible_score" };

  return { gameId, initials, deviceId, score, wave, durationMs, boardId };
}

function toInt(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.floor(value);
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

/** Constant-time compare so the admin token can't be probed byte by byte. */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}
