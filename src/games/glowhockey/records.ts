import { RULES_VERSION, SET_ID } from "./physics.ts";
export type Difficulty = "standard" | "expert";
export type MatchRecord = { wins: number; losses: number; streak: number; best: number };
export type Records = { standard: MatchRecord; expert: MatchRecord; bank: Record<string, number> };
const KEY = "dads-arcade:glow-hockey:records:v1";
const empty = (): MatchRecord => ({ wins: 0, losses: 0, streak: 0, best: 0 });
const clean = (n: unknown): number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0 ? n : 0;
export const bankKey = (guide: boolean): string => `${SET_ID}:v${RULES_VERSION}:${guide ? "guide" : "solo"}`;
export function loadRecords(): Records {
  const result: Records = { standard: empty(), expert: empty(), bank: {} };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    for (const difficulty of ["standard", "expert"] as const) {
      for (const k of ["wins", "losses", "streak", "best"] as const) result[difficulty][k] = clean(raw?.[difficulty]?.[k]);
    }
    for (const guide of [true, false]) {
      const key = bankKey(guide), n = clean(raw?.bank?.[key]);
      if (n <= 500 && n % 100 === 0) result.bank[key] = n;
    }
  } catch { /* Storage is optional. */ }
  return result;
}
export function recordMatch(records: Records, difficulty: Difficulty, win: boolean): void {
  const r = records[difficulty];
  if (win) { r.wins++; r.streak++; r.best = Math.max(r.best, r.streak); }
  else { r.losses++; r.streak = 0; }
}
export function recordBank(records: Records, guide: boolean, score: number): void {
  const key = bankKey(guide);
  records.bank[key] = Math.max(records.bank[key] ?? 0, score);
}
export function saveRecords(records: Records): void {
  try { localStorage.setItem(KEY, JSON.stringify(records)); } catch { /* Play still works. */ }
}
