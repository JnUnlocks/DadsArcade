/**
 * This phone's side of a Family Crew (worker/crew.ts): which crew it's in,
 * and telling the crew when someone here has played today.
 */

import { dailyKey } from "./rng";
import { loadPlayer } from "./storage";

export interface CrewMember {
  initials: string;
  /** Days they played in the last week, YYYY-MM-DD. */
  days: string[];
}

export interface Crew {
  code: string;
  streak: number;
  best: number;
  safe: boolean;
  members: CrewMember[];
}

export interface CrewCard {
  code: string;
  initials: string;
}

export type CrewAnswer = { crew: Crew } | { error: string };

const KEY = "hyperdrive.crew";
const KEY_TOLD = "hyperdrive.crewTold";

export function loadCrewCard(): CrewCard | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<CrewCard> | null;
    return value?.code && value.initials ? { code: value.code, initials: value.initials } : null;
  } catch {
    return null;
  }
}

function store(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // No storage: the crew lasts as long as the page.
  }
}

async function ask(path: string, body?: Record<string, unknown>): Promise<CrewAnswer> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`/api/crew${path}`, {
      signal: controller.signal,
      ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    });
    const answer = (await response.json()) as { crew?: Crew; error?: string };
    return answer.crew ? { crew: answer.crew } : { error: answer.error ?? (response.ok ? "" : "offline") };
  } catch {
    return { error: "offline" };
  } finally {
    window.clearTimeout(timer);
  }
}

export const fetchCrew = (code: string): Promise<CrewAnswer> =>
  ask(`?code=${encodeURIComponent(code)}&day=${dailyKey()}`);

function keep(answer: CrewAnswer, initials: string): CrewAnswer {
  if ("crew" in answer) {
    store(KEY, JSON.stringify({ code: answer.crew.code, initials }));
    store(KEY_TOLD, null);
  }
  return answer;
}

export async function startCrew(initials: string): Promise<CrewAnswer> {
  return keep(await ask("", { initials, day: dailyKey() }), initials);
}

export async function joinCrew(code: string, initials: string, same = false): Promise<CrewAnswer> {
  return keep(await ask("/join", { code, initials, same, day: dailyKey() }), initials);
}

export async function leaveCrew(): Promise<boolean> {
  const card = loadCrewCard();
  if (!card) return true;
  const answer = await ask("/leave", { ...card });
  if ("error" in answer && answer.error !== "") return false;
  forgetCrew();
  return true;
}

export function forgetCrew(): void {
  store(KEY, null);
  store(KEY_TOLD, null);
}

/** Someone started a game here. Told once a day; tried again next game if it didn't get through. */
export async function reportCrewDay(): Promise<void> {
  const card = loadCrewCard();
  if (!card) return;
  const today = `${card.code} ${dailyKey()}`;
  try {
    if (localStorage.getItem(KEY_TOLD) === today) return;
  } catch {
    return;
  }
  const answer = await ask("/day", { ...card, day: dailyKey() });
  if ("crew" in answer) store(KEY_TOLD, today);
}

export function crewLink(code: string, origin = location.origin): string {
  return `${origin}/?crew=${code}`;
}

/** Initials to offer first: whatever this phone already plays under. */
export const myInitials = (): string => loadCrewCard()?.initials ?? loadPlayer()?.initials ?? "";
