/** Emoji Party's teams, and who is ahead. Pure, so the tests can run it. */

export const MAX_TEAMS = 4;
export const MAX_NAME = 14;

export interface TeamLook {
  readonly name: string;
  readonly emoji: string;
  readonly color: string;
}

/** Who they are until somebody types a better name. */
const HOLIDAY: readonly TeamLook[] = [
  { name: "SANTA", emoji: "🎅", color: "#ff4d6a" },
  { name: "ELVES", emoji: "🧝", color: "#1fb866" },
  { name: "REINDEER", emoji: "🦌", color: "#e08a00" },
  { name: "SNOWMEN", emoji: "⛄", color: "#2f8dff" },
];
const EVERYDAY: readonly TeamLook[] = [
  { name: "SUNGLASSES", emoji: "😎", color: "#2f8dff" },
  { name: "PARTY HATS", emoji: "🥳", color: "#ff4d6a" },
  { name: "ROBOTS", emoji: "🤖", color: "#1fb866" },
  { name: "GHOSTS", emoji: "👻", color: "#e08a00" },
];

export const looks = (holiday: boolean): readonly TeamLook[] => (holiday ? HOLIDAY : EVERYDAY);

/** The teams as they'll play: typed names tidied, blanks and repeats sorted out. */
export function lineUp(typed: readonly string[], count: number, holiday: boolean): TeamLook[] {
  const used = new Set<string>();
  return looks(holiday).slice(0, count).map((look, i) => {
    let name = (typed[i] ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME) || look.name;
    if (used.has(name.toUpperCase())) name = `${name.slice(0, MAX_NAME - 2)} ${i + 1}`;
    used.add(name.toUpperCase());
    return { ...look, name };
  });
}

/** One entry a puzzle: the team that got it, or null for nobody. */
export type Winners = readonly (number | null)[];

export const tally = (winners: Winners, teams: number): number[] =>
  Array.from({ length: teams }, (_, team) => winners.filter((winner) => winner === team).length);

/** Every team on the top score, or nobody at all if no one scored. */
export function champions(scores: readonly number[]): number[] {
  const best = Math.max(0, ...scores);
  return best === 0 ? [] : scores.flatMap((score, team) => (score === best ? [team] : []));
}
