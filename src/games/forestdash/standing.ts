/**
 * How a race went, in words: "0.4 seconds behind JSR", "New best! 0.8
 * seconds faster than before." Shown on the results card (v0.55.0), because
 * a gap a child can read is a better reason to race again than a place
 * number.
 *
 * Kept apart from the game so the wording can be tested.
 */

export interface Finisher {
  name: string;
  /** Seconds from the start to the line. */
  time: number;
}

/** Closer than this and it's a dead heat: the clock shows tenths. */
const TIE = 0.05;

function gap(seconds: number): string {
  const s = Math.abs(seconds);
  const shown = s < 0.1 ? "0.1" : s.toFixed(1);
  return `${shown} ${shown === "1.0" ? "second" : "seconds"}`;
}

/**
 * The line about the others. With a person picked to race against, it's
 * about them; otherwise about whoever finished just ahead of you, or, if you
 * won, whoever was closest behind.
 */
export function rivalLine(you: number, rivals: readonly Finisher[], picked?: string): string {
  const named = picked ? rivals.find((r) => r.name === picked) : undefined;
  const ahead = rivals.filter((r) => r.time < you - TIE).sort((a, b) => b.time - a.time);
  const behind = rivals.filter((r) => r.time > you + TIE).sort((a, b) => a.time - b.time);
  const tied = rivals.find((r) => Math.abs(r.time - you) <= TIE);
  // A dead heat is the closest race there is, so it's the one to mention.
  const against = named ?? tied ?? ahead[0] ?? behind[0];
  if (!against) return "";
  const d = you - against.time;
  if (Math.abs(d) <= TIE) return `Dead heat with ${against.name}!`;
  return d > 0 ? `${gap(d)} behind ${against.name}` : `${gap(d)} ahead of ${against.name}`;
}

/** The line about your own best on this course, from before this race. */
export function bestLine(you: number, bestBefore: number | null): string {
  if (bestBefore === null) return "Your first time on this course. That's the one to beat.";
  const d = you - bestBefore;
  if (d < -TIE) return `New best! ${gap(d)} faster than before.`;
  if (d <= TIE) return "Right on your best time.";
  return `${gap(d)} off your best.`;
}
