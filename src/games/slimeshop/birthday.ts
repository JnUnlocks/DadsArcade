/**
 * Riley's birthday week.
 *
 * The shop had its big upgrade as a birthday present (26 November 2026), so
 * for that week every year the shop greets her with a banner and confetti.
 * It's a date window rather than a flag so it comes back by itself each year
 * and goes away again without a release.
 */

/** Month is 0-based, as Date has it. */
const START = { month: 10, day: 26 };
/** Last day of the window, inclusive. */
const END = { month: 11, day: 3 };

export function isBirthdayWeek(date: Date = new Date()): boolean {
  const m = date.getMonth();
  const d = date.getDate();
  if (m === START.month) return d >= START.day;
  if (m === END.month) return d <= END.day;
  return false;
}
