/**
 * Today's tray, saved as it's played. The daily board ranks the first go, so
 * leaving and coming back picks up the same tray with the time that was left.
 * The letters are saved too: an update mid-day can't change them.
 */

export interface Attempt {
  date: string;
  board: string[];
  /** Seconds left. 0 once it's finished. */
  left: number;
  found: string[];
}

const KEY = "hyperdrive.wordrumble.daily";

/** Whatever was stored, as an attempt for `date`, or null if it isn't one. */
export function parseAttempt(stored: unknown, date: string): Attempt | null {
  const raw = stored as Partial<Attempt> | null;
  if (!raw || typeof raw !== "object" || raw.date !== date) return null;
  const letters = (value: unknown): value is string => typeof value === "string" && /^[a-z]+$/.test(value);
  if (!Array.isArray(raw.board) || raw.board.length !== 16 || !raw.board.every(letters)) return null;
  if (!Array.isArray(raw.found) || !raw.found.every(letters)) return null;
  if (typeof raw.left !== "number" || !Number.isFinite(raw.left)) return null;
  return { date, board: raw.board, left: Math.max(0, Math.min(180, raw.left)), found: [...new Set(raw.found)] };
}

export function loadAttempt(date: string): Attempt | null {
  try {
    return parseAttempt(JSON.parse(localStorage.getItem(KEY) ?? "null"), date);
  } catch {
    return null;
  }
}

export function saveAttempt(attempt: Attempt): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(attempt));
  } catch {
    // Storage off: it can still be played, just not come back to.
  }
}
