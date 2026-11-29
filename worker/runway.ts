/**
 * Content that runs out on a date, for /admin to warn about ahead of time.
 *
 * Today that's one thing: Word Voltage's Daily Charge calendar, which lives in
 * a frozen puzzle pack and needs a new pack to go on. Every other daily in the
 * arcade is made from a seed and never runs out. The dates come from small
 * constants the generator writes, not from the pack itself, so loading /admin
 * stays cheap.
 */

import { DAILY_LAST } from "../src/games/wordvoltage/calendar.ts";

const DAY_MS = 86_400_000;

/** Within this many days, the dashboard says so on Overview. */
export const RUNWAY_WARN_DAYS = 30;
export const RUNWAY_URGENT_DAYS = 7;

export type RunwayLevel = "ok" | "soon" | "urgent" | "out";

export interface RunwayItem {
  readonly id: string;
  readonly name: string;
  /** Last date with content, YYYY-MM-DD. */
  readonly lastDate: string;
  /** Whole days from today until lastDate; negative once it has passed. */
  readonly daysLeft: number;
  readonly level: RunwayLevel;
  /** What to do about it, in a line. */
  readonly fix: string;
}

const TRACKED: ReadonlyArray<Omit<RunwayItem, "daysLeft" | "level">> = [
  {
    id: "word-voltage-daily",
    name: "Word Voltage · Daily Charge",
    lastDate: DAILY_LAST,
    fix: "Ship a new Word Voltage pack with more dates (runbook: Word Voltage).",
  },
];

/** Days from one YYYY-MM-DD to another. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / DAY_MS);
}

export function levelFor(daysLeft: number): RunwayLevel {
  if (daysLeft < 0) return "out";
  if (daysLeft <= RUNWAY_URGENT_DAYS) return "urgent";
  if (daysLeft <= RUNWAY_WARN_DAYS) return "soon";
  return "ok";
}

/** Everything tracked, soonest to run out first. `today` is YYYY-MM-DD. */
export function contentRunway(today: string, items = TRACKED): RunwayItem[] {
  return items
    .map((item) => {
      const daysLeft = daysBetween(today, item.lastDate);
      return { ...item, daysLeft, level: levelFor(daysLeft) };
    })
    .sort((a, b) => a.daysLeft - b.daysLeft);
}
