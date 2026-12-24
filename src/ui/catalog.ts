/**
 * The home screen's shelves: which shelf each cabinet sits on, a line saying
 * what it is, and about how long a game takes.
 *
 * Kept here, in one list, so the whole floor can be read and changed in one
 * place, rather than spread across 24 game modules. The times are from the
 * scoreboard: the average length of a saved run over the last 60 days
 * (2026-12-19), rounded to something a person would say. Games with no saved
 * runs (Forest Dash's times, Word Voltage, Marble Switch, Pass the Disc and
 * the learning games) are estimates.
 *
 * US spelling throughout: the kids reading these are learning to spell.
 */

export type ShelfId = "puzzles" | "action" | "cards" | "multiplayer";

export interface Shelf {
  readonly id: ShelfId;
  /** The shelf's heading, and its mood chip. */
  readonly title: string;
  readonly chip: string;
}

/** In the order they appear, top to bottom, and as chips after ALL. */
export const SHELVES: readonly Shelf[] = [
  { id: "puzzles", title: "PUZZLES", chip: "Puzzles" },
  { id: "action", title: "ACTION", chip: "Action" },
  { id: "cards", title: "CARDS", chip: "Cards" },
  { id: "multiplayer", title: "MULTIPLAYER", chip: "Multiplayer" },
];

export interface CatalogEntry {
  /** Absent for the learning and hosting cabinets, which have cards of their own. */
  readonly shelf?: ShelfId;
  /** What it is, in a line. Short enough for one line on a tile. */
  readonly line: string;
  /** About how long one game takes. */
  readonly time: string;
}

export const CATALOG: Readonly<Record<string, CatalogEntry>> = {
  // ----- Puzzles -----
  "plasma-sort": { shelf: "puzzles", line: "Pour glowing colors into tubes", time: "1 min" },
  "letter-lock": { shelf: "puzzles", line: "Crack the daily secret word", time: "4 min" },
  sudoku: { shelf: "puzzles", line: "A daily number puzzle", time: "14 min" },
  // New 2026-12-24: a three-minute timer, plus the shake and the word list.
  "word-rumble": { shelf: "puzzles", line: "Shake the cubes, find the words", time: "4 min" },
  "prize-drop": { shelf: "puzzles", line: "Drop toys, match, win the prize", time: "12 min" },
  brickfall: { shelf: "puzzles", line: "Stack falling bricks, clear lines", time: "7 min" },
  crossword: { shelf: "puzzles", line: "A fresh crossword every day", time: "8 min" },
  "word-voltage": { shelf: "puzzles", line: "Swipe letters to fill the grid", time: "2 min" },
  "marble-switch": { shelf: "puzzles", line: "Flip switches, sort the marbles", time: "2 min" },
  "word-finder": { shelf: "puzzles", line: "Crossword helper: C?T finds CAT", time: "1 min" },
  // No clock and nothing to dodge: it sits with the calm games.
  "riley-slime-shop": { shelf: "puzzles", line: "Make slime, squish it, find prizes", time: "3 min" },

  // ----- Action -----
  "circuit-climb": { shelf: "action", line: "Bounce Jessie Coil up the city", time: "2 min" },
  "beat-bolt": { shelf: "action", line: "Tap to the beat with two thumbs", time: "1 min" },
  "reflex-rush": { shelf: "action", line: "Five lightning-quick skill games", time: "30 sec" },
  "forest-dash": { shelf: "action", line: "Race the family through the woods", time: "1 min" },
  starfighter: { shelf: "action", line: "Fly and blast waves of ships", time: "2 min" },
  snake: { shelf: "action", line: "Old-phone snake, or neon lasers", time: "1 min" },
  "mallard-challenge": { shelf: "action", line: "Aim and fire at flying ducks", time: "1 min" },
  "tower-trouble": { shelf: "action", line: "Climb girders, rescue the pup", time: "2 min" },
  "highway-hop": { shelf: "action", line: "Hop across roads and rivers", time: "1 min" },
  "riley-reef": { shelf: "action", line: "Swim, eat bubbles, dodge jellies", time: "1 min" },

  // ----- Cards -----
  solitaire: { shelf: "cards", line: "Classic Klondike on green felt", time: "5 min" },
  // New 2026-12-19, so its time is an estimate: a match to 100 is usually
  // five or six hands of two or three minutes each.
  "gin-rummy": { shelf: "cards", line: "Knock, go gin, beat the computer", time: "15 min" },

  // ----- Multiplayer: games for a room full of people -----
  "corner-clash": { shelf: "multiplayer", line: "2-4 players, one device, all at once", time: "5 min" },
  "sketch-pass": { shelf: "multiplayer", line: "Draw it, pass it, guess it", time: "8 min" },
  "music-stops": { shelf: "multiplayer", line: "Pass the present, or freeze dance", time: "4 min" },
  "emoji-party": { shelf: "multiplayer", line: "Host a team quiz for the TV", time: "8 min" },
  "glow-hockey": { shelf: "multiplayer", line: "Neon air hockey, CPU or a friend", time: "3 min" },
  "black-disc": { shelf: "multiplayer", line: "Party guessing game, pass the phone", time: "10 min" },

  // ----- Learn and Play (their own card, not a shelf) -----
  "fact-frenzy": { line: "Two-minute math facts with Digit", time: "2 min" },
  "word-workshop": { line: "Build words and fix sentences", time: "5 min" },

  // ----- Games for hosts (their own card too) -----
  "family-face-off": { line: "Host a game show, your questions", time: "30 min" },
};

/** A cabinet missing from the list above still gets a tile, on Action. */
export function catalogEntry(gameId: string): CatalogEntry {
  return CATALOG[gameId] ?? { shelf: "action", line: "", time: "" };
}

/**
 * A shelf's games in the order they sit: the arcade's own order, with the
 * ones nobody has played in the last 7 days moved to the end. With nothing
 * known about the last 7 days (no signal yet), the arcade's order as it is.
 */
export function shelfOrder<T extends { id: string }>(games: readonly T[], active: ReadonlySet<string> | null): T[] {
  if (!active || active.size === 0) return games.slice();
  return [...games.filter((g) => active.has(g.id)), ...games.filter((g) => !active.has(g.id))];
}

/** Ids for PICK UP WHERE YOU LEFT OFF: the newest few that still exist. */
export function continueIds(recent: readonly string[], known: ReadonlySet<string>, max = 3): string[] {
  const out: string[] = [];
  for (const id of recent) {
    if (out.length === max) break;
    if (known.has(id) && !out.includes(id)) out.push(id);
  }
  return out;
}
