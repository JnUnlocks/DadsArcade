/**
 * The content pack: how it's stored, and how the game reads it.
 *
 * The pack is a JSON file in public/word-voltage/, named for its version. The
 * service worker fetches it when the arcade is installed (public/sw.js), so
 * every level and every daily works with no signal, even on a phone that has
 * never opened Word Voltage before going offline.
 *
 * A pack file is never edited once released. A later pack gets a new name,
 * keeps every puzzle id it inherits exactly as it was, and adds to the daily
 * calendar without rewriting a date that has been and gone. That's what lets
 * a saved attempt from an older build carry on in a newer one.
 *
 * Levels past the end of a path come as add-ons: files of their own, beside
 * the pack, that a phone fetches only after its player has finished the
 * level before them and asked for more (ADDONS below). Nobody else ever
 * downloads them, so the pack every phone loads stays small. Once fetched,
 * the service worker keeps the file, so those levels play offline too.
 */

import type { Difficulty, Orientation, Pack, Placement, Puzzle } from "./types.ts";

export const PACK_VERSION = "6";
export const PACK_URL = `/word-voltage/pack-v${PACK_VERSION}.json`;

/** One word as stored: [WORD, row, col, "A" | "D"]. */
type StoredWord = [string, number, number, "A" | "D"];

interface StoredPuzzle {
  id: string;
  difficulty: Difficulty;
  letters: string;
  words: StoredWord[];
  /** Space-separated, sorted. */
  bonus: string;
  title?: string;
  /** Space-separated. */
  theme?: string;
}

export interface PackFile {
  version: string;
  tutorial: string;
  campaign: Record<Difficulty, string[]>;
  daily: Record<string, Record<Difficulty, string>>;
  puzzles: StoredPuzzle[];
  /** From pack v4. Absent in older packs, which have no themes. */
  themes?: Record<string, string[]>;
}

export function encodePuzzle(puzzle: Puzzle): StoredPuzzle {
  return {
    id: puzzle.id,
    difficulty: puzzle.difficulty,
    letters: puzzle.letters,
    words: puzzle.words.map((p) => [p.word, p.row, p.col, p.dir === "across" ? "A" : "D"]),
    bonus: [...puzzle.bonus].sort().join(" "),
    ...(puzzle.title ? { title: puzzle.title } : {}),
    ...(puzzle.theme ? { theme: puzzle.theme.join(" ") } : {}),
  };
}

/** Throws on anything that isn't a pack: the caller shows an honest error. */
export function decodePack(raw: unknown): Pack {
  const file = raw as PackFile;
  if (!file || typeof file !== "object" || !Array.isArray(file.puzzles)) {
    throw new Error("Not a Word Voltage pack");
  }
  const puzzles: Record<string, Puzzle> = {};
  for (const stored of file.puzzles) {
    const words: Placement[] = stored.words.map(([word, row, col, dir]) => ({
      word,
      row,
      col,
      dir: (dir === "A" ? "across" : "down") as Orientation,
    }));
    puzzles[stored.id] = {
      id: stored.id,
      difficulty: stored.difficulty,
      letters: stored.letters,
      words,
      bonus: stored.bonus ? stored.bonus.split(" ") : [],
      ...(stored.title ? { title: stored.title } : {}),
      ...(stored.theme ? { theme: stored.theme.split(" ") } : {}),
    };
  }
  return {
    version: String(file.version),
    puzzles,
    campaign: { family: [...file.campaign.family], challenge: [...file.campaign.challenge] },
    daily: file.daily,
    tutorial: file.tutorial,
    themes: Object.fromEntries(Object.entries(file.themes ?? {}).map(([id, ids]) => [id, [...ids]])),
  };
}

// ----- Add-ons -----

export interface Addon {
  /** Stable for ever: the save's ledger records which ones a player has. */
  readonly id: string;
  readonly difficulty: Difficulty;
  /** The first and last level it adds, numbered on from the path. */
  readonly first: number;
  readonly last: number;
  /** Like a pack, the file is never edited once released. */
  readonly url: string;
  /** About how big the download is, for the button that asks for it. */
  readonly size: string;
}

/** In order: each one carries on from the last level of the one before. */
export const ADDONS: readonly Addon[] = [
  {
    id: "challenge-501",
    difficulty: "challenge",
    first: 501,
    last: 760,
    url: "/word-voltage/challenge-501-760.json",
    size: "80 KB",
  },
  {
    id: "challenge-761",
    difficulty: "challenge",
    first: 761,
    last: 1000,
    url: "/word-voltage/challenge-761-1000.json",
    size: "70 KB",
  },
];

export interface AddonFile {
  id: string;
  difficulty: Difficulty;
  first: number;
  /** The new levels' ids, in order. */
  campaign: string[];
  puzzles: StoredPuzzle[];
}

export interface AddonContent {
  readonly id: string;
  readonly difficulty: Difficulty;
  readonly first: number;
  readonly campaign: readonly string[];
  readonly puzzles: readonly Puzzle[];
}

export function decodeAddon(raw: unknown): AddonContent {
  const file = raw as AddonFile;
  if (!file || typeof file !== "object" || !Array.isArray(file.puzzles) || !Array.isArray(file.campaign)) {
    throw new Error("Not a Word Voltage add-on");
  }
  const puzzles = Object.values(decodePack({ ...emptyPack, puzzles: file.puzzles }).puzzles);
  return { id: file.id, difficulty: file.difficulty, first: file.first, campaign: [...file.campaign], puzzles };
}

const emptyPack: PackFile = {
  version: "",
  tutorial: "",
  campaign: { family: [], challenge: [] },
  daily: {},
  puzzles: [],
};

/**
 * The pack with an add-on's levels on the end of its path. Refuses one that
 * doesn't start where the path ends, so levels can never be numbered wrong.
 */
export function mergeAddon(pack: Pack, addon: AddonContent): Pack {
  if ((pack.addons ?? []).includes(addon.id)) return pack;
  const ids = pack.campaign[addon.difficulty];
  if (ids.length !== addon.first - 1) {
    throw new Error(`${addon.id} starts at level ${addon.first}, but the path has ${ids.length} levels`);
  }
  return {
    ...pack,
    puzzles: { ...pack.puzzles, ...Object.fromEntries(addon.puzzles.map((p) => [p.id, p])) },
    campaign: { ...pack.campaign, [addon.difficulty]: [...ids, ...addon.campaign] },
    addons: [...(pack.addons ?? []), addon.id],
  };
}

/** The add-on a player could get next on this path, if any. */
export function nextAddon(pack: Pack, difficulty: Difficulty): Addon | undefined {
  return ADDONS.find(
    (a) => a.difficulty === difficulty && !(pack.addons ?? []).includes(a.id) && a.first === pack.campaign[difficulty].length + 1,
  );
}

const addonLoads = new Map<string, Promise<AddonContent>>();

/** Fetch and decode one add-on, once per session; a failure can be retried. */
export function loadAddon(addon: Addon): Promise<AddonContent> {
  let loading = addonLoads.get(addon.id);
  if (!loading) {
    loading = fetch(addon.url)
      .then((response) => {
        if (!response.ok) throw new Error(`Add-on request failed (${response.status})`);
        return response.json() as Promise<unknown>;
      })
      .then(decodeAddon)
      .then((content) => {
        if (content.id !== addon.id) throw new Error(`Expected ${addon.id}, got ${content.id}`);
        return content;
      })
      .catch((error: unknown) => {
        addonLoads.delete(addon.id);
        throw error;
      });
    addonLoads.set(addon.id, loading);
  }
  return loading;
}

let loading: Promise<Pack> | null = null;

/** Fetch and decode the pack once per session. */
export function loadPack(): Promise<Pack> {
  if (!loading) {
    loading = fetch(PACK_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`Pack request failed (${response.status})`);
        return response.json() as Promise<unknown>;
      })
      .then(decodePack)
      .catch((error: unknown) => {
        // Let a later visit try again, rather than remembering the failure.
        loading = null;
        throw error;
      });
  }
  return loading;
}
