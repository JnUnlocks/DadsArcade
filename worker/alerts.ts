/**
 * A push to Justin's own phone when someone sends a feedback note.
 *
 * Turned on from the Feedback tab of /admin, which needs the admin token, so
 * nobody else can sign up for them. Like the daily reminders (push.ts) the
 * push is empty: it says a note came in, never what the note says. The note
 * stays in the database, and /admin's own service worker
 * (public/admin-sw.js) writes the words of the notification.
 *
 * It goes out the moment a note is saved. A burst of notes makes one alert,
 * not five: after an alert there's a quiet gap, and the hourly run picks up
 * whatever came in during it, or anything a push service refused first time.
 */

import { isPushEndpoint, vapidAuthorization } from "./push.ts";

/** After an alert, how long before the next one may go to the same phone. */
export const ALERT_GAP_MS = 10 * 60_000;
/** A few phones and computers at most; keeps well under the free plan's limit. */
const MAX_DEVICES = 5;

export interface AlertRow {
  endpoint: string;
  /** Notes up to this moment have been alerted about (or came before sign-up). */
  alertedAt: number;
}

/** Whether a phone should hear about the newest note now. */
export function dueForAlert(row: AlertRow, newestNoteAt: number | null, now: number): boolean {
  if (newestNoteAt === null || newestNoteAt <= row.alertedAt) return false;
  return now - row.alertedAt >= ALERT_GAP_MS;
}

export interface AlertKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

type Outcome = "sent" | "gone" | "failed";

async function push(endpoint: string, keys: AlertKeys, now: number): Promise<Outcome> {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: await vapidAuthorization(endpoint, keys.publicKey, keys.privateKey, keys.subject, now),
        TTL: String(24 * 3600),
        Urgency: "high",
        "Content-Length": "0",
      },
    });
    if (response.ok) return "sent";
    if (response.status === 404 || response.status === 410) return "gone";
    console.warn("note alert refused", response.status, await response.text());
  } catch (error) {
    console.error("note alert failed", error);
  }
  return "failed";
}

/** Alert every signed-up phone that has a note it hasn't heard about. */
export async function sendNoteAlerts(db: D1Database, keys: AlertKeys | null, now: number): Promise<void> {
  if (!keys) return;
  try {
    const { results } = await db
      .prepare(`SELECT endpoint, alerted_at AS alertedAt FROM note_alerts`)
      .all<AlertRow>();
    if (results.length === 0) return;
    const newest = await db.prepare(`SELECT MAX(created_at) AS at FROM feedback`).first<{ at: number | null }>();
    const newestAt = newest?.at ?? null;
    for (const row of results) {
      if (!dueForAlert(row, newestAt, now)) continue;
      const outcome = await push(row.endpoint, keys, now);
      if (outcome === "gone") {
        await db.prepare(`DELETE FROM note_alerts WHERE endpoint = ?1`).bind(row.endpoint).run();
      } else if (outcome === "sent") {
        await db.prepare(`UPDATE note_alerts SET alerted_at = ?1 WHERE endpoint = ?2`).bind(now, row.endpoint).run();
      }
    }
  } catch (error) {
    // Before the table exists, or a hiccup: a note is never lost to its alert.
    console.error("sendNoteAlerts failed", error);
  }
}

/** The admin-only sign-up: POST turns alerts on, DELETE off, /test sends one now. */
export async function handleAlerts(
  db: D1Database,
  keys: AlertKeys | null,
  method: string,
  action: string,
  body: Record<string, unknown>,
  now: number,
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!keys) return { status: 404, body: { error: "not_configured" } };
  const endpoint = body.endpoint;
  if (!isPushEndpoint(endpoint)) return { status: 400, body: { error: "invalid_subscription" } };

  if (action === "test" && method === "POST") {
    const outcome = await push(endpoint, keys, now);
    return outcome === "sent" ? { status: 200, body: { ok: true } } : { status: 502, body: { error: outcome } };
  }
  if (action === "" && method === "POST") {
    const others = await db
      .prepare(`SELECT COUNT(*) AS n FROM note_alerts WHERE endpoint <> ?1`)
      .bind(endpoint)
      .first<{ n: number }>();
    if ((others?.n ?? 0) >= MAX_DEVICES) return { status: 409, body: { error: "too_many_devices" } };
    // Signing up again keeps the row, so nothing already alerted repeats.
    await db
      .prepare(`INSERT INTO note_alerts (endpoint, alerted_at) VALUES (?1, ?2) ON CONFLICT (endpoint) DO NOTHING`)
      .bind(endpoint, now - ALERT_GAP_MS)
      .run();
    return { status: 200, body: { ok: true } };
  }
  if (action === "" && method === "DELETE") {
    await db.prepare(`DELETE FROM note_alerts WHERE endpoint = ?1`).bind(endpoint).run();
    return { status: 200, body: { ok: true } };
  }
  return { status: 404, body: { error: "not_found" } };
}
