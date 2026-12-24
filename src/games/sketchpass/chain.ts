/**
 * Sketch Pass's chain, with no DOM: whose turn it is, whether they draw or
 * guess, and what they're allowed to see (only what the last person made).
 */

export interface Stroke {
  readonly color: string;
  /** Pen width, as a share of the paper's width. */
  readonly width: number;
  /** x, y, x, y... each 0 to 1 across the paper. */
  readonly points: number[];
}

export type Link =
  | { readonly kind: "drawing"; readonly by: string; readonly strokes: readonly Stroke[] }
  | { readonly kind: "guess"; readonly by: string; readonly text: string };

export const MAX_NAME = 10;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;

export class Chain {
  readonly links: Link[] = [];
  readonly secret: string;
  readonly players: readonly string[];
  constructor(secret: string, players: readonly string[]) {
    this.secret = secret;
    this.players = players;
  }
  get done(): boolean {
    return this.links.length >= this.players.length;
  }
  get player(): string {
    return this.players[this.links.length] ?? "";
  }
  get task(): "drawing" | "guess" {
    return this.links.length % 2 === 0 ? "drawing" : "guess";
  }
  /** What the player has to draw: the secret, or the last person's guess. */
  get prompt(): string {
    const last = this.links.at(-1);
    return last?.kind === "guess" ? last.text : this.secret;
  }
  /** The picture the player has to guess. */
  get picture(): readonly Stroke[] {
    const last = this.links.at(-1);
    return last?.kind === "drawing" ? last.strokes : [];
  }
  draw(strokes: readonly Stroke[]): void {
    if (this.done || this.task !== "drawing") return;
    this.links.push({ kind: "drawing", by: this.player, strokes });
  }
  guess(text: string): void {
    if (this.done || this.task !== "guess") return;
    this.links.push({ kind: "guess", by: this.player, text: text.trim() || "No idea!" });
  }
  /** Whether the last guess is still the word it started with. */
  get survived(): boolean | null {
    const guess = [...this.links].reverse().find((link) => link.kind === "guess");
    return guess?.kind === "guess" ? sameAnswer(guess.text, this.secret) : null;
  }
}

/** Close enough for a party: capitals, spaces, "a", "the" and a last "s" don't matter. */
export function sameAnswer(a: string, b: string): boolean {
  const plain = (text: string) =>
    text.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\b(a|an|the)\b/g, "").replace(/\s+/g, "").replace(/s$/, "");
  return plain(a) === plain(b) && plain(a) !== "";
}

/** Names as typed, tidied; blanks become Player 3 and so on. */
export function playerNames(typed: readonly string[]): string[] {
  return typed.map((name, i) => name.trim().slice(0, MAX_NAME) || `Player ${i + 1}`);
}
