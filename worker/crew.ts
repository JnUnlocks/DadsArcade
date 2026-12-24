/**
 * Family Crews: a few people, one shared streak. A day counts when at least
 * two of the crew play anything at all.
 *
 *   POST /api/crew        {initials}               start one
 *   GET  /api/crew?code=&day=                      see it
 *   POST /api/crew/join   {code, initials, same}   join it
 *   POST /api/crew/day    {code, initials, day}    "I played today"
 *   POST /api/crew/leave  {code, initials}
 *
 * There are no accounts: holding the code is what makes someone a member, the
 * way holding a key does. The streak is kept on the crew's own row and moved
 * on the moment a day's second player turns up, so looking at a crew costs a
 * handful of row reads however long it has been going.
 */

export const MAX_MEMBERS = 12;
const NEEDED = 2;
/** No 0/O, 1/I/L: people read these to each other. */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const CODE_RE = /^[23456789A-HJKMNP-Z]{8}$/;
const DAY_MS = 86_400_000;

export interface CrewView {
  code: string;
  streak: number;
  best: number;
  /** True once enough of the crew have played on `day`. */
  safe: boolean;
  members: { initials: string; days: string[] }[];
}

export interface Reply {
  status: number;
  body: { error: string } | { crew: CrewView } | { ok: true };
}

const fail = (status: number, error: string): Reply => ({ status, body: { error } });

export function shiftDay(day: string, by: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + by * DAY_MS).toISOString().slice(0, 10);
}

/** A real date, and today somewhere on Earth. */
export function isToday(day: unknown, now: number): day is string {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const at = Date.parse(`${day}T12:00:00Z`);
  return Number.isFinite(at) && Math.abs(at - now) <= 1.6 * DAY_MS && shiftDay(day, 0) === day;
}

const cleanCode = (raw: unknown): string => {
  const code = typeof raw === "string" ? raw.toUpperCase().replace(/[^0-9A-Z]/g, "") : "";
  return CODE_RE.test(code) ? code : "";
};
const cleanInitials = (raw: unknown): string =>
  typeof raw === "string" ? raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3) : "";

function newCode(): string {
  let code = "";
  while (code.length < 8) {
    // Bytes past the last whole run of the alphabet are thrown away, so every letter is as likely.
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < 248 && code.length < 8) code += ALPHABET[byte % ALPHABET.length];
    }
  }
  return code;
}

export async function handleCrew(
  db: D1Database,
  method: string,
  action: string,
  input: Record<string, unknown>,
  now: number,
): Promise<Reply> {
  if (method === "GET" && action === "") {
    const code = cleanCode(input.code);
    if (!code) return fail(400, "invalid_code");
    if (!isToday(input.day, now)) return fail(400, "invalid_day");
    return view(db, code, input.day);
  }
  if (method !== "POST") return fail(405, "method_not_allowed");

  const initials = cleanInitials(input.initials);
  if (!initials) return fail(400, "invalid_initials");

  if (action === "") {
    if (!isToday(input.day, now)) return fail(400, "invalid_day");
    const code = newCode();
    await db.batch([
      db.prepare(`INSERT INTO crews (code, created_at) VALUES (?1, ?2)`).bind(code, now),
      db.prepare(`INSERT INTO crew_members (code, initials, joined_at) VALUES (?1, ?2, ?3)`).bind(code, initials, now),
    ]);
    return view(db, code, input.day);
  }

  const code = cleanCode(input.code);
  if (!code) return fail(400, "invalid_code");

  if (action === "join") {
    if (!isToday(input.day, now)) return fail(400, "invalid_day");
    const members = await db.prepare(`SELECT initials FROM crew_members WHERE code = ?1`).bind(code).all<{ initials: string }>();
    // The last one out deletes the crew, so no members means no crew.
    if (members.results.length === 0) return fail(404, "no_such_crew");
    if (members.results.some((row) => row.initials === initials)) {
      // The same person on their other device, or two people who share initials: only they know.
      return input.same === true ? view(db, code, input.day) : fail(409, "initials_taken");
    }
    if (members.results.length >= MAX_MEMBERS) return fail(409, "crew_full");
    await db.prepare(`INSERT OR IGNORE INTO crew_members (code, initials, joined_at) VALUES (?1, ?2, ?3)`).bind(code, initials, now).run();
    return view(db, code, input.day);
  }

  if (action === "leave") {
    await db.batch([
      db.prepare(`DELETE FROM crew_members WHERE code = ?1 AND initials = ?2`).bind(code, initials),
      db.prepare(`DELETE FROM crew_days WHERE code = ?1 AND initials = ?2`).bind(code, initials),
      db.prepare(`DELETE FROM crews WHERE code = ?1 AND NOT EXISTS (SELECT 1 FROM crew_members WHERE code = ?1)`).bind(code),
    ]);
    return { status: 200, body: { ok: true } };
  }

  if (action === "day") {
    const day = input.day;
    if (!isToday(day, now)) return fail(400, "invalid_day");
    await db.batch([
      // Only a member's day is written.
      db.prepare(
        `INSERT OR IGNORE INTO crew_days (code, day, initials)
         SELECT code, ?2, initials FROM crew_members WHERE code = ?1 AND initials = ?3`,
      ).bind(code, day, initials),
      // Enough of them now? Then the day counts, once. A late day never rewinds the streak.
      db.prepare(
        `UPDATE crews SET
           streak   = CASE WHEN last_day = ?3 THEN streak + 1 ELSE 1 END,
           best     = MAX(best, CASE WHEN last_day = ?3 THEN streak + 1 ELSE 1 END),
           last_day = ?2
         WHERE code = ?1 AND (last_day IS NULL OR last_day < ?2)
           AND (SELECT COUNT(*) FROM crew_days WHERE code = ?1 AND day = ?2) >= ${NEEDED}`,
      ).bind(code, day, shiftDay(day, -1)),
    ]);
    return view(db, code, day);
  }
  return fail(404, "not_found");
}

async function view(db: D1Database, code: string, day: string): Promise<Reply> {
  const crew = await db.prepare(`SELECT streak, best, last_day FROM crews WHERE code = ?1`)
    .bind(code)
    .first<{ streak: number; best: number; last_day: string | null }>();
  if (!crew) return fail(404, "no_such_crew");
  const members = await db.prepare(`SELECT initials FROM crew_members WHERE code = ?1 ORDER BY joined_at, initials`)
    .bind(code)
    .all<{ initials: string }>();
  const days = await db.prepare(`SELECT day, initials FROM crew_days WHERE code = ?1 AND day >= ?2 AND day <= ?3 ORDER BY day`)
    .bind(code, shiftDay(day, -6), day)
    .all<{ day: string; initials: string }>();
  const last = crew.last_day ?? "";
  return {
    status: 200,
    body: {
      crew: {
        code,
        // Still alive if today or yesterday counted.
        streak: last >= shiftDay(day, -1) ? crew.streak : 0,
        best: crew.best,
        safe: last >= day,
        members: members.results.map(({ initials }) => ({
          initials,
          days: days.results.filter((row) => row.initials === initials).map((row) => row.day),
        })),
      },
    },
  };
}
