/**
 * Circuits, badges, bolts and wheel styles -- and the ledger that awards them.
 *
 * Every reward is a line in a ledger: "first:family:f-012", "circuit:family:0",
 * "daily:2026-10-21:challenge", "bonus:f-012:5". So is each downloaded
 * add-on of levels ("addon:challenge-501"): once got, it's kept for good. Bolts, badges and styles are
 * all counted from those lines rather than stored as running totals. That one
 * choice is what makes rewards impossible to double-issue: a second tap, a
 * replay, a reload or another tab can only write a line that is already
 * there, and a set has no room for it twice.
 *
 * Nothing here changes how the game plays. Hints stay free, every word is
 * accepted the same way, and every level is finishable with or without any of
 * it. It's a shelf to put things on.
 */

import type { Circuit, Difficulty } from "./types.ts";

export const LEVELS_PER_CIRCUIT = 20;

export const CIRCUITS: readonly Circuit[] = [
  { id: "starter", name: "Starter Circuit", colors: ["#19dfff", "#7748ff"] },
  { id: "neon", name: "Neon Alley", colors: ["#ff3bd4", "#19dfff"] },
  { id: "pixel", name: "Pixel Power", colors: ["#ffd52a", "#7748ff"] },
  { id: "turbo", name: "Turbo Terminal", colors: ["#3d8bff", "#ff8a2a"] },
  { id: "vault", name: "Voltage Vault", colors: ["#ffd52a", "#19dfff"] },
  // Challenge levels 101-200, added in pack v2 for players who'd finished
  // the first hundred.
  { id: "laser", name: "Laser Lanes", colors: ["#ff4f7b", "#19dfff"] },
  { id: "grid", name: "Hyper Grid", colors: ["#7cff4f", "#7748ff"] },
  { id: "thunder", name: "Thunder Core", colors: ["#ffb020", "#3d8bff"] },
  { id: "overdrive", name: "Overdrive", colors: ["#ff3bd4", "#ffd52a"] },
  { id: "max", name: "Max Voltage", colors: ["#f8fbff", "#19dfff"] },
  // Challenge levels 201-500, added in pack v3: seven letters to 300, then
  // eight-letter wheels.
  { id: "nights", name: "Neon Nights", colors: ["#7748ff", "#ff3bd4"] },
  { id: "breaker", name: "Circuit Breaker", colors: ["#19dfff", "#ff8a2a"] },
  { id: "storm", name: "Pixel Storm", colors: ["#3d8bff", "#ffd52a"] },
  { id: "lagoon", name: "Laser Lagoon", colors: ["#2de1c2", "#7748ff"] },
  { id: "shock", name: "Static Shock", colors: ["#ffd52a", "#ff4f7b"] },
  { id: "megawatt", name: "Megawatt", colors: ["#ff8a2a", "#7748ff"] },
  { id: "arc", name: "Arc Light", colors: ["#f8fbff", "#ff3bd4"] },
  { id: "surge", name: "Power Surge", colors: ["#7cff4f", "#19dfff"] },
  { id: "sky", name: "Sky Circuit", colors: ["#5cc8ff", "#ffd52a"] },
  { id: "vortex", name: "Volt Vortex", colors: ["#ff3bd4", "#2de1c2"] },
  { id: "ion", name: "Ion Drive", colors: ["#19dfff", "#7cff4f"] },
  { id: "gigawatt", name: "Gigawatt", colors: ["#ffb020", "#ff3bd4"] },
  { id: "peak", name: "Lightning Peak", colors: ["#f8fbff", "#7748ff"] },
  { id: "star", name: "Star Circuit", colors: ["#ffd52a", "#3d8bff"] },
  { id: "ultra", name: "Ultra Voltage", colors: ["#ff4f7b", "#ffd52a"] },
  // Challenge levels 501-760: the first download (pack.ts ADDONS), for
  // players who'd finished all 500.
  { id: "aurora", name: "Aurora Drive", colors: ["#2de1c2", "#ff3bd4"] },
  { id: "comet", name: "Comet Coil", colors: ["#5cc8ff", "#ff8a2a"] },
  { id: "galaxy", name: "Neon Galaxy", colors: ["#7748ff", "#7cff4f"] },
  { id: "plasma", name: "Plasma Port", colors: ["#ff3bd4", "#3d8bff"] },
  { id: "twister", name: "Turbo Twister", colors: ["#ffd52a", "#2de1c2"] },
  { id: "quantum", name: "Quantum Quarry", colors: ["#7cff4f", "#ff4f7b"] },
  { id: "lighthouse", name: "Laser Lighthouse", colors: ["#f8fbff", "#ff8a2a"] },
  { id: "solar", name: "Solar Flare", colors: ["#ffb020", "#7748ff"] },
  { id: "nova", name: "Nova Network", colors: ["#19dfff", "#ff3bd4"] },
  { id: "front", name: "Storm Front", colors: ["#3d8bff", "#f8fbff"] },
  { id: "crystal", name: "Crystal Current", colors: ["#2de1c2", "#ffd52a"] },
  { id: "hyperdrive", name: "Hyperdrive", colors: ["#ff4f7b", "#7cff4f"] },
  { id: "supernova", name: "Supernova", colors: ["#ffd52a", "#ff3bd4"] },
  // Challenge levels 761-1000: the second download. The last one is named for
  // level 1000: a kilovolt is a thousand volts.
  { id: "meteor", name: "Meteor Mile", colors: ["#ff8a2a", "#5cc8ff"] },
  { id: "lunar", name: "Lunar Loop", colors: ["#f8fbff", "#2de1c2"] },
  { id: "rocket", name: "Rocket Relay", colors: ["#ff4f7b", "#3d8bff"] },
  { id: "prism", name: "Prism Plaza", colors: ["#7cff4f", "#ffd52a"] },
  { id: "magnet", name: "Magnet Mountain", colors: ["#ff3bd4", "#f8fbff"] },
  { id: "dynamo", name: "Dynamo Dash", colors: ["#ffb020", "#19dfff"] },
  { id: "nebula", name: "Nebula Nook", colors: ["#7748ff", "#ffd52a"] },
  { id: "valley", name: "Thunder Valley", colors: ["#3d8bff", "#ff3bd4"] },
  { id: "fusion", name: "Fusion Falls", colors: ["#2de1c2", "#ff4f7b"] },
  { id: "satellite", name: "Satellite Summit", colors: ["#5cc8ff", "#7cff4f"] },
  { id: "infinity", name: "Infinity Engine", colors: ["#19dfff", "#ffd52a"] },
  { id: "kilovolt", name: "Kilovolt", colors: ["#ffd52a", "#f8fbff"] },
];

/** How many circuits each path's main pack has: the pack test holds it to this. */
export const PATH_CIRCUITS: Readonly<Record<Difficulty, number>> = { family: 5, challenge: 25 };

/**
 * Circuits past the main pack, and the add-on that brings them (circuit
 * indexes, 0-based, `to` not included). A badge or wheel style for one stays
 * out of sight until its levels are on the phone.
 */
export const ADDON_CIRCUITS: ReadonlyArray<{ addon: string; difficulty: Difficulty; from: number; to: number }> = [
  { addon: "challenge-501", difficulty: "challenge", from: 25, to: 38 },
  { addon: "challenge-761", difficulty: "challenge", from: 38, to: 50 },
];

/** Which add-on a circuit comes in, or undefined for the main pack. */
export function addonOfCircuit(difficulty: Difficulty, circuit: number): string | undefined {
  return ADDON_CIRCUITS.find((a) => a.difficulty === difficulty && circuit >= a.from && circuit < a.to)?.addon;
}

/** Every circuit a path can have, main pack and add-ons together. */
export function circuitsOn(difficulty: Difficulty): number {
  return Math.max(
    PATH_CIRCUITS[difficulty],
    ...ADDON_CIRCUITS.filter((a) => a.difficulty === difficulty).map((a) => a.to),
  );
}

/** 0-based level index to 0-based circuit index. */
export function circuitOf(levelIndex: number): number {
  return Math.min(CIRCUITS.length - 1, Math.floor(levelIndex / LEVELS_PER_CIRCUIT));
}

export const PATH_NAMES: Readonly<Record<Difficulty, string>> = {
  family: "Family",
  challenge: "Challenge",
};

// ----- Ledger lines -----

export const firstLine = (difficulty: Difficulty, puzzleId: string) => `first:${difficulty}:${puzzleId}`;
export const circuitLine = (difficulty: Difficulty, circuit: number) => `circuit:${difficulty}:${circuit}`;
export const dailyLine = (date: string, difficulty: Difficulty) => `daily:${date}:${difficulty}`;
export const bonusLine = (identity: string, milestone: number) => `bonus:${identity}:${milestone}`;
export const themeLine = (themeId: string, puzzleId: string) => `theme:${themeId}:${puzzleId}`;
export const themeDoneLine = (themeId: string) => `themedone:${themeId}`;
export const addonLine = (addonId: string) => `addon:${addonId}`;

// ----- Themes -----

export interface Theme {
  readonly id: string;
  readonly name: string;
  /** Fits a level's header on the narrowest phone: "GARAGE · 12". */
  readonly short: string;
  /** One line for its card on the THEMES shelf. */
  readonly blurb: string;
  readonly colors: readonly [string, string];
  /** The badge for finishing every level of it. */
  readonly badge: string;
  /**
   * Holiday themes only: when they're in season, as "MM-DD" both ends
   * included (a season may run over New Year). In season a theme goes to the
   * top of the THEMES shelf; out of season it waits at the bottom. Every
   * theme stays playable all year either way.
   */
  readonly season?: { readonly from: string; readonly to: string };
}

/**
 * Short sets of levels on one subject, beside the two long paths. Each level
 * is named for a scene ("Pumpkin Patch") and its theme words glow when
 * found. The words for each live in scripts/word-voltage/data/themes/.
 */
export const THEMES: readonly Theme[] = [
  {
    id: "christmas",
    name: "Christmas",
    short: "CHRISTMAS",
    blurb: "Stockings, sleigh bells, cookies and a tree full of presents.",
    // A truer red than Dad's Garage's pink, beside a holly green.
    colors: ["#ff4545", "#4dff7c"],
    badge: "Santa's Helper",
    season: { from: "11-15", to: "12-31" },
  },
  {
    id: "winter",
    name: "Winter Wonderland",
    short: "WINTER",
    blurb: "Snowmen, sledding, mittens and a penguin parade.",
    colors: ["#5cc8ff", "#f8fbff"],
    badge: "Snow Day Champ",
    season: { from: "12-01", to: "02-28" },
  },
  {
    id: "halloween",
    name: "Halloween",
    short: "HALLOWEEN",
    blurb: "Ghosts, witches, pumpkins and a friendly haunted house.",
    colors: ["#ff8a2a", "#7748ff"],
    badge: "Pumpkin King",
    season: { from: "10-01", to: "10-31" },
  },
  {
    id: "garage",
    name: "Dad's Garage",
    short: "GARAGE",
    blurb: "Engines, tools, tires and classic cruisers.",
    colors: ["#ff4f7b", "#c0c8d8"],
    badge: "Head Mechanic",
  },
  {
    id: "bible",
    name: "Bible Stories",
    short: "BIBLE",
    blurb: "From the ark and the rainbow to the manger and the star.",
    colors: ["#ffd52a", "#5cc8ff"],
    badge: "Good Shepherd",
  },
];

/** Whether a holiday theme is in season on a date; undefined for a year-round one. */
export function inSeason(theme: Theme, date: Date = new Date()): boolean | undefined {
  if (!theme.season) return undefined;
  const day = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const { from, to } = theme.season;
  return from <= to ? day >= from && day <= to : day >= from || day <= to;
}

/**
 * The THEMES shelf in the order a player sees it on a date: holiday themes
 * in season first, then the year-round ones, then holidays out of season.
 * Within each group, the order of THEMES. (THEMES itself never reorders:
 * the generator reads it.)
 */
export function themeShelf(date: Date = new Date()): Theme[] {
  const rank = (t: Theme) => (inSeason(t, date) === true ? 0 : inSeason(t, date) === undefined ? 1 : 2);
  return THEMES.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i).map(({ t }) => t);
}

export function themeById(id: string): Theme | undefined {
  return THEMES.find((t) => t.id === id);
}

/** Bonus words per bolt. */
export const BONUS_BLOCK = 5;

/** One bolt for each first finish, each daily finished, each five bonus words. */
export function boltsIn(ledger: Iterable<string>): number {
  let bolts = 0;
  for (const line of ledger) {
    if (
      line.startsWith("first:") ||
      line.startsWith("daily:") ||
      line.startsWith("bonus:") ||
      line.startsWith("theme:")
    ) {
      bolts += 1;
    }
  }
  return bolts;
}

// ----- Badges -----

export interface Badge {
  readonly id: string;
  readonly name: string;
  /** How it's earned, in a few words. */
  readonly says: string;
  /** The exact rule, against the ledger. */
  readonly earned: (ledger: ReadonlySet<string>) => boolean;
  readonly color: string;
  /** Kept out of sight until this add-on's levels are on the phone. */
  readonly addon?: string;
}

const CIRCUIT_BADGE_NAMES = [
  "Circuit Starter",
  "Neon Navigator",
  "Pixel Pro",
  "Turbo Charger",
  "Voltage Legend",
  "Laser Ace",
  "Grid Runner",
  "Thunder Maker",
  "Overdrive Hero",
  "Max Voltage Master",
  "Night Owl",
  "Breaker Boss",
  "Storm Chaser",
  "Lagoon Glow",
  "Shock Wave",
  "Megawatt Maker",
  "Arc Artist",
  "Surge Star",
  "Sky Racer",
  "Vortex Rider",
  "Ion Ace",
  "Gigawatt Giant",
  "Peak Climber",
  "Star Wirer",
  "Ultra Legend",
  "Aurora Ace",
  "Comet Catcher",
  "Galaxy Glider",
  "Plasma Spark",
  "Twister Tamer",
  "Quantum Quester",
  "Lighthouse Keeper",
  "Solar Sailor",
  "Network Wizard",
  "Front Runner",
  "Current Surfer",
  "Hyperdrive Pilot",
  "Supernova Champion",
  "Meteor Chaser",
  "Moonwalker",
  "Rocket Racer",
  "Rainbow Maker",
  "Magnet Mover",
  "Dynamo Driver",
  "Stargazer",
  "Valley Voyager",
  "Fusion Fan",
  "Signal Catcher",
  "Infinity Engineer",
  "Kilovolt Champion",
];

export const BADGES: readonly Badge[] = [
  {
    id: "first-spark",
    name: "First Spark",
    says: "Finish your first level",
    earned: (ledger) => [...ledger].some((line) => line.startsWith("first:")),
    color: "#19dfff",
  },
  ...(["family", "challenge"] as const).flatMap((difficulty) =>
    CIRCUITS.slice(0, circuitsOn(difficulty)).map((circuit, index): Badge => {
      const addon = addonOfCircuit(difficulty, index);
      return {
        id: `${difficulty}-${circuit.id}`,
        name: CIRCUIT_BADGE_NAMES[index]!,
        says: `Finish ${circuit.name} on ${PATH_NAMES[difficulty]}`,
        earned: (ledger) => ledger.has(circuitLine(difficulty, index)),
        color: circuit.colors[0],
        ...(addon ? { addon } : {}),
      };
    }),
  ),
  ...THEMES.map(
    (theme): Badge => ({
      id: `theme-${theme.id}`,
      name: theme.badge,
      says: `Finish every ${theme.name} level`,
      earned: (ledger) => ledger.has(themeDoneLine(theme.id)),
      color: theme.colors[0],
    }),
  ),
];

// ----- Wheel styles -----

export interface Cosmetic {
  readonly id: string;
  readonly name: string;
  readonly says: string;
  /** Tile face, tile rim, and the trail drawn between letters. */
  readonly tile: string;
  readonly rim: string;
  readonly trail: string;
  readonly unlocked: (ledger: ReadonlySet<string>) => boolean;
  /** Kept out of sight until this add-on's levels are on the phone. */
  readonly addon?: string;
}

const STYLE_COLORS: ReadonlyArray<{ tile: string; rim: string; trail: string }> = [
  { tile: "#19dfff", rim: "#7748ff", trail: "#ffd52a" },
  { tile: "#ff3bd4", rim: "#19dfff", trail: "#19dfff" },
  { tile: "#ffd52a", rim: "#ff3bd4", trail: "#7748ff" },
  { tile: "#3d8bff", rim: "#ff8a2a", trail: "#ff8a2a" },
  { tile: "#f8fbff", rim: "#ffd52a", trail: "#19dfff" },
  { tile: "#ff4f7b", rim: "#19dfff", trail: "#f8fbff" },
  { tile: "#7cff4f", rim: "#7748ff", trail: "#ff3bd4" },
  { tile: "#ffb020", rim: "#3d8bff", trail: "#ffd52a" },
  { tile: "#ff3bd4", rim: "#ffd52a", trail: "#ffd52a" },
  { tile: "#f8fbff", rim: "#19dfff", trail: "#ff3bd4" },
  { tile: "#7748ff", rim: "#ff3bd4", trail: "#19dfff" },
  { tile: "#19dfff", rim: "#ff8a2a", trail: "#ffd52a" },
  { tile: "#3d8bff", rim: "#ffd52a", trail: "#f8fbff" },
  { tile: "#2de1c2", rim: "#7748ff", trail: "#ff3bd4" },
  { tile: "#ffd52a", rim: "#ff4f7b", trail: "#19dfff" },
  { tile: "#ff8a2a", rim: "#7748ff", trail: "#19dfff" },
  { tile: "#f8fbff", rim: "#ff3bd4", trail: "#ffd52a" },
  { tile: "#7cff4f", rim: "#19dfff", trail: "#ff3bd4" },
  { tile: "#5cc8ff", rim: "#ffd52a", trail: "#ff8a2a" },
  { tile: "#ff3bd4", rim: "#2de1c2", trail: "#f8fbff" },
  { tile: "#19dfff", rim: "#7cff4f", trail: "#ff3bd4" },
  { tile: "#ffb020", rim: "#ff3bd4", trail: "#19dfff" },
  { tile: "#f8fbff", rim: "#7748ff", trail: "#ffd52a" },
  { tile: "#ffd52a", rim: "#3d8bff", trail: "#ff3bd4" },
  { tile: "#ff4f7b", rim: "#ffd52a", trail: "#19dfff" },
  { tile: "#2de1c2", rim: "#ff3bd4", trail: "#ffd52a" },
  { tile: "#5cc8ff", rim: "#ff8a2a", trail: "#f8fbff" },
  { tile: "#7748ff", rim: "#7cff4f", trail: "#ffd52a" },
  { tile: "#ff3bd4", rim: "#3d8bff", trail: "#7cff4f" },
  { tile: "#ffd52a", rim: "#2de1c2", trail: "#ff3bd4" },
  { tile: "#7cff4f", rim: "#ff4f7b", trail: "#19dfff" },
  { tile: "#f8fbff", rim: "#ff8a2a", trail: "#7748ff" },
  { tile: "#ffb020", rim: "#7748ff", trail: "#2de1c2" },
  { tile: "#19dfff", rim: "#ff3bd4", trail: "#7cff4f" },
  { tile: "#3d8bff", rim: "#f8fbff", trail: "#ffd52a" },
  { tile: "#2de1c2", rim: "#ffd52a", trail: "#ff4f7b" },
  { tile: "#ff4f7b", rim: "#7cff4f", trail: "#f8fbff" },
  { tile: "#ffd52a", rim: "#ff3bd4", trail: "#19dfff" },
  { tile: "#ff8a2a", rim: "#5cc8ff", trail: "#f8fbff" },
  { tile: "#f8fbff", rim: "#2de1c2", trail: "#ffd52a" },
  { tile: "#ff4f7b", rim: "#3d8bff", trail: "#19dfff" },
  { tile: "#7cff4f", rim: "#ffd52a", trail: "#ff3bd4" },
  { tile: "#ff3bd4", rim: "#f8fbff", trail: "#7cff4f" },
  { tile: "#ffb020", rim: "#19dfff", trail: "#ff4f7b" },
  { tile: "#7748ff", rim: "#ffd52a", trail: "#2de1c2" },
  { tile: "#3d8bff", rim: "#ff3bd4", trail: "#ffb020" },
  { tile: "#2de1c2", rim: "#ff4f7b", trail: "#19dfff" },
  { tile: "#5cc8ff", rim: "#7cff4f", trail: "#ff3bd4" },
  { tile: "#19dfff", rim: "#ffd52a", trail: "#ff8a2a" },
  { tile: "#ffd52a", rim: "#f8fbff", trail: "#ff3bd4" },
];

export const COSMETICS: readonly Cosmetic[] = [
  {
    id: "classic",
    name: "Classic Volt",
    says: "Ready from the start",
    tile: "#ffd52a",
    rim: "#7748ff",
    trail: "#19dfff",
    unlocked: () => true,
  },
  ...CIRCUITS.map((circuit, index): Cosmetic => {
    const addon = addonOfCircuit("challenge", index);
    return {
      id: circuit.id,
      name: `${circuit.name} wheel`,
      says:
        index < PATH_CIRCUITS.family
          ? `Finish ${circuit.name} on either path`
          : `Finish ${circuit.name} on Challenge`,
      ...STYLE_COLORS[index]!,
      unlocked: (ledger) =>
        ledger.has(circuitLine("family", index)) || ledger.has(circuitLine("challenge", index)),
      ...(addon ? { addon } : {}),
    };
  }),
];

export function cosmeticById(id: string): Cosmetic {
  return COSMETICS.find((c) => c.id === id) ?? COSMETICS[0]!;
}

/** What a list of newly written ledger lines means, for the result card. */
export function describeNew(lines: readonly string[], before: ReadonlySet<string>): string[] {
  const after = new Set([...before, ...lines]);
  const out: string[] = [];
  const bolts = boltsIn(lines);
  if (bolts > 0) out.push(`+${bolts} ${bolts === 1 ? "bolt" : "bolts"}`);
  for (const badge of BADGES) {
    if (!badge.earned(before) && badge.earned(after)) out.push(`Badge: ${badge.name}`);
  }
  for (const style of COSMETICS) {
    if (!style.unlocked(before) && style.unlocked(after)) out.push(`New wheel: ${style.name}`);
  }
  return out;
}
