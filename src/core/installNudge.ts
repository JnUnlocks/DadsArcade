/**
 * When the menu offers to put the arcade on the home screen.
 *
 * The game plays better as an app: full screen, no address bar, no signal
 * needed, and on an iPhone it's the only way daily reminders work. But the
 * offer must never nag. So:
 *
 * - it waits until the phone has played a game, so the player knows what
 *   they'd be keeping;
 * - closing it hides it for 7 days, then 30, and after the third close it
 *   never comes back by itself;
 * - GET THE APP stays at the bottom of the menu for anyone who changes their
 *   mind, however many times they closed the card;
 * - once they've added it (or Android says they did), it's gone.
 *
 * Pure rules over a small saved record, so they can be tested without a DOM.
 * The record is kept in storage.ts; the card and steps are in ui/install.ts.
 */

import type { InstallKind } from "./welcome.ts";
import { daysBetween } from "./welcome.ts";

/** How long each close hides the card, in days. One more close is for good. */
export const SNOOZE_DAYS: readonly number[] = [7, 30];

/** Closes after which the card never comes back by itself. */
export const MAX_CLOSES = SNOOZE_DAYS.length + 1;

export interface InstallNudge {
  /** How many times the card has been closed on this phone. */
  readonly closes: number;
  /** The first day (`dailyKey()`) the card may show again, or null. */
  readonly until: string | null;
  /** Android reported the install, or the player said they'd added it. */
  readonly added: boolean;
}

export const FRESH_NUDGE: InstallNudge = { closes: 0, until: null, added: false };

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** `dailyKey()` plus `days` whole days. */
export function addDays(day: string, days: number): string {
  const at = new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000);
  return at.toISOString().slice(0, 10);
}

/** The record after the player closes the card today. */
export function closeNudge(nudge: InstallNudge, today: string): InstallNudge {
  const closes = nudge.closes + 1;
  const snooze = SNOOZE_DAYS[closes - 1];
  return { ...nudge, closes, until: snooze === undefined ? null : addDays(today, snooze) };
}

/**
 * Whether the menu shows the card today. `playedAny` is whether this phone
 * has opened at least one game: the very first menu is the arcade's own
 * introduction, and the card would crowd it.
 */
export function shouldShowCard(
  nudge: InstallNudge,
  kind: InstallKind | null,
  today: string,
  playedAny: boolean,
): boolean {
  if (kind === null || kind === "desktop") return false;
  if (nudge.added || !playedAny) return false;
  if (nudge.closes >= MAX_CLOSES) return false;
  // A clock set backwards shouldn't hide it for years, nor one set forwards
  // and back again: never wait longer than the longest snooze.
  if (nudge.until !== null) {
    const wait = daysBetween(today, nudge.until);
    const longest = SNOOZE_DAYS[SNOOZE_DAYS.length - 1] ?? 0;
    if (wait > 0 && wait <= longest) return false;
  }
  return true;
}

/** Whether the menu's GET THE APP line shows: anywhere the arcade can be added. */
export function shouldShowMenuLine(nudge: InstallNudge, kind: InstallKind | null): boolean {
  return kind !== null && !nudge.added;
}

/**
 * Reads a saved record, tolerating anything. `oldDecline` is the NOT NOW of
 * v0.36 to v0.59, which hid the card for good: counted as two closes from
 * today, so that player sees it once more in a month and can close it for
 * good with one tap.
 */
export function parseNudge(raw: unknown, oldDecline: boolean, today: string): InstallNudge {
  if (raw && typeof raw === "object") {
    const r = raw as Record<string, unknown>;
    const closes =
      typeof r.closes === "number" && Number.isFinite(r.closes)
        ? Math.max(0, Math.min(MAX_CLOSES, Math.floor(r.closes)))
        : 0;
    const until = typeof r.until === "string" && DAY_KEY.test(r.until) ? r.until : null;
    return { closes, until, added: r.added === true };
  }
  if (oldDecline) return { closes: 2, until: addDays(today, SNOOZE_DAYS[1] ?? 30), added: false };
  return FRESH_NUDGE;
}
