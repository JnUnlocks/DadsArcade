/**
 * TOP 4 THIS WEEK, the row of big tiles near the top of the home screen.
 *
 * Spot 1 is FEATURED: one of the livelier cabinets, taking turns a week at a
 * time, unless Justin has pinned a game there from /admin (for a launch). The
 * other three are the most-played cabinets of the last 14 days, shuffled.
 *
 * The week turns over at midnight on Monday, New York time, and the pick is
 * worked out once for the week and kept (worker/index.ts), so everyone sees
 * the same four from Monday to Sunday. The Worker and the app both load this
 * file: the app uses it to draw a sensible row before the answer arrives, or
 * when there's no signal at all.
 *
 * No DOM and no Worker globals, so the tests run it under plain Node.
 */

/** Spot 1 takes turns through these, a week each, in this order. */
export const FEATURED_ROTATION: readonly string[] = [
  "plasma-sort",
  "prize-drop",
  "circuit-climb",
  "forest-dash",
  "beat-bolt",
  "riley-reef",
  "tower-trouble",
];

/** Never in spot 1, whatever the rotation or a pin says. */
export const NEVER_FEATURED: ReadonlySet<string> = new Set(["sudoku"]);

/**
 * Never in the top 4 at all: the learning cabinets, which have their own card
 * at the bottom of the screen, the games for hosts, which have theirs, and
 * the Word Finder, which is a tool.
 */
export const NOT_IN_TOP: ReadonlySet<string> = new Set([
  "fact-frenzy",
  "word-workshop",
  "word-finder",
  "family-face-off",
]);

/** How far back "most played" looks. */
export const TOP_WINDOW_DAYS = 14;

/** What GET /api/home answers. */
export interface HomePicks {
  /** The Monday the week began, YYYY-MM-DD, New York time. */
  week: string;
  /** Four game ids, Featured first. */
  top: string[];
  /** True when spot 1 is a pin from /admin rather than the rotation. */
  pinned: boolean;
  /**
   * Cabinets with at least one play in the last 7 days. The rest sort to the
   * end of their shelf.
   */
  active: string[];
}

const DAY_MS = 86_400_000;

/** Today's date in New York, YYYY-MM-DD. */
export function newYorkDay(nowMs: number): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(nowMs));
}

/** The Monday (New York time) of the week `nowMs` falls in, YYYY-MM-DD. */
export function weekKey(nowMs: number): string {
  const day = Date.parse(newYorkDay(nowMs) + "T00:00:00Z");
  // getUTCDay: Sunday 0 ... Saturday 6. Monday is 0 days back.
  const back = (new Date(day).getUTCDay() + 6) % 7;
  return new Date(day - back * DAY_MS).toISOString().slice(0, 10);
}

/** Whole weeks since Monday 5 January 1970, for taking turns. */
function weekNumber(week: string): number {
  return Math.round((Date.parse(week + "T00:00:00Z") - Date.parse("1970-01-05T00:00:00Z")) / (7 * DAY_MS));
}

/** Whose turn it is in spot 1 this week. */
export function rotationFeatured(week: string): string {
  const list = FEATURED_ROTATION.filter((id) => !NEVER_FEATURED.has(id));
  const n = ((weekNumber(week) % list.length) + list.length) % list.length;
  return list[n] ?? "plasma-sort";
}

/** A small seeded generator, so a week's shuffle is the same for everyone. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = items.slice();
  const random = seeded(seed);
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * The week's four.
 *
 * `ranked` is the last 14 days' cabinets, most played first. `pin` is the
 * /admin override for spot 1, if any. `fallback` fills the row when there
 * aren't three played cabinets to choose from (a quiet fortnight, or the app
 * with nothing from the server yet): the arcade's own order.
 */
export function pickTopFour(options: {
  week: string;
  ranked: readonly string[];
  pin?: string | null;
  fallback?: readonly string[];
}): { top: string[]; pinned: boolean } {
  const pin = options.pin && !NEVER_FEATURED.has(options.pin) ? options.pin : null;
  const featured = pin ?? rotationFeatured(options.week);
  const chosen: string[] = [];
  for (const id of [...options.ranked, ...(options.fallback ?? [])]) {
    if (chosen.length === 3) break;
    if (id === featured || NOT_IN_TOP.has(id) || chosen.includes(id)) continue;
    chosen.push(id);
  }
  return { top: [featured, ...seededShuffle(chosen, options.week)], pinned: pin !== null };
}
