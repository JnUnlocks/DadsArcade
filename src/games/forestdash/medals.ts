/**
 * Medal times (v0.57.0): something to aim for on a course once you can beat Pip.
 *
 * Every time is measured against the computer racer's clean run of the same
 * course, which Pip plays back at 0.9 of its speed:
 *
 *   - BRONZE: within a third again of a clean run, a finish with a few slips;
 *   - SILVER: faster than Pip;
 *   - GOLD:   as fast as a clean run, give or take a whisker. No trips and no
 *             falls, or a puddle jumped to make up for one.
 *
 * Because the computer run is worked out from the course itself, every course,
 * today's included, has its medal times without anyone having to set them.
 * Pure and DOM-free, for the tests.
 */

export type Medal = "gold" | "silver" | "bronze";

export interface MedalTimes {
  gold: number;
  silver: number;
  bronze: number;
}

/** Best first, which is the order they're checked in. */
export const MEDALS: readonly Medal[] = ["gold", "silver", "bronze"];

export const MEDAL_NAMES: Readonly<Record<Medal, string>> = {
  gold: "GOLD",
  silver: "SILVER",
  bronze: "BRONZE",
};

/** Up to the next tenth of a second, the precision the race clock shows. */
function tenthUp(seconds: number): number {
  return Math.ceil(seconds * 10 - 1e-6) / 10;
}

/** The medal times for a course whose clean computer run takes `botTime` seconds. */
export function medalTimes(botTime: number, pipPace: number): MedalTimes {
  return {
    gold: tenthUp(botTime * 1.01),
    // A tenth down from Pip's time, so a silver always beats him on the clock.
    silver: Math.floor((botTime / pipPace) * 10 - 1e-6) / 10,
    bronze: tenthUp(botTime / 0.75),
  };
}

/** The best medal a time earns, or null for none. */
export function medalFor(time: number, times: MedalTimes): Medal | null {
  for (const medal of MEDALS) {
    if (time <= times[medal] + 1e-9) return medal;
  }
  return null;
}

/** "0.4 seconds" or "1 second" or "2.3 seconds": to the tenth, at least 0.1. */
function seconds(gap: number): string {
  const tenths = Math.max(1, Math.ceil(gap * 10 - 1e-6));
  const text = tenths % 10 === 0 ? String(tenths / 10) : (tenths / 10).toFixed(1);
  return `${text} ${text === "1" ? "second" : "seconds"}`;
}

/**
 * The results card's medal line: the medal won, and how far off the next one up.
 * "GOLD MEDAL!", "SILVER MEDAL · 0.6 seconds faster for GOLD",
 * "1.2 seconds faster for BRONZE".
 */
export function medalLine(time: number, times: MedalTimes): string {
  const won = medalFor(time, times);
  if (won === "gold") return "GOLD MEDAL!";
  const next = won === null ? "bronze" : MEDALS[MEDALS.indexOf(won) - 1]!;
  const gap = `${seconds(time - times[next])} faster for ${MEDAL_NAMES[next]}`;
  return won === null ? gap : `${MEDAL_NAMES[won]} MEDAL · ${gap}`;
}
