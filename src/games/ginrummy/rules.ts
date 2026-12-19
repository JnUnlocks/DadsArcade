/**
 * Gin Rummy, standard rules, with no screen and no opponent brain.
 *
 *   - Ten cards each. The card after the deal starts the discard pile.
 *   - First turn: the player who didn't deal may take that up-card or pass,
 *     then the dealer may. If both pass, the non-dealer draws from the deck.
 *   - Each turn: draw one (deck or discard pile), then discard one. A card
 *     just taken from the discard pile can't go straight back.
 *   - Melds are sets (3 or 4 of a rank) and runs (3+ in a row in one suit,
 *     ace low). Everything else is deadwood: aces 1, faces 10, others their
 *     number.
 *   - Knock with 10 or less deadwood after the discard. The other player
 *     lays off what they can on the knocker's melds (not after gin).
 *   - Knocker lower: knocker scores the difference. Defender the same or
 *     lower: an undercut, the defender scores the difference plus 25.
 *     Gin (no deadwood): 25 plus the defender's deadwood.
 *   - Two cards left in the deck and nobody knocks: the hand is a draw.
 *   - First to 100 wins the match.
 *
 * A hand is a plain object: every action returns true having changed it,
 * or false having changed nothing, and it serializes straight to storage.
 */

import { Rng } from "../../core/rng.ts";
import type { Card, Suit } from "../solitaire/rules.ts";

export type { Card, Suit };

export const KNOCK_LIMIT = 10;
export const GIN_BONUS = 25;
export const UNDERCUT_BONUS = 25;
export const MATCH_TARGET = 100;
/** Added to the match winner's points for the high-score board. */
export const MATCH_BONUS = 100;
/** The hand is a draw when a discard leaves this many in the deck. */
export const DEAD_STOCK = 2;

/** 0 is you, 1 is the computer. */
export type Seat = 0 | 1;

export function makeCard(id: number): Card {
  return { id, suit: Math.floor(id / 13) as Suit, rank: (id % 13) + 1, up: true };
}

export function cardValue(card: Card): number {
  return Math.min(10, card.rank);
}

const RANK_NAMES = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUIT_SYMBOLS = ["♠", "♥", "♦", "♣"];

/** "7♥", "K♠": for messages. */
export function cardName(card: Card): string {
  return `${RANK_NAMES[card.rank]}${SUIT_SYMBOLS[card.suit]}`;
}

/** Suit, then rank: the order a hand is sorted in when nothing else decides. */
export function bySuitRank(a: Card, b: Card): number {
  return a.suit - b.suit || a.rank - b.rank;
}

export function byRankSuit(a: Card, b: Card): number {
  return a.rank - b.rank || a.suit - b.suit;
}

// ----- Melds -----

export interface Meld {
  kind: "set" | "run";
  /** Runs low to high; sets by suit. */
  cards: Card[];
}

export interface Arrangement {
  melds: Meld[];
  deadwood: Card[];
  /** The deadwood's total value. */
  points: number;
}

/** Every meld that can be made from these cards, overlapping or not. */
export function allMelds(hand: readonly Card[]): Meld[] {
  const melds: Meld[] = [];
  const byRank = new Map<number, Card[]>();
  for (const card of hand) {
    const list = byRank.get(card.rank) ?? [];
    list.push(card);
    byRank.set(card.rank, list);
  }
  for (const cards of byRank.values()) {
    if (cards.length < 3) continue;
    const sorted = cards.slice().sort((a, b) => a.suit - b.suit);
    if (sorted.length === 3) {
      melds.push({ kind: "set", cards: sorted });
    } else {
      melds.push({ kind: "set", cards: sorted });
      for (let skip = 0; skip < 4; skip += 1) {
        melds.push({ kind: "set", cards: sorted.filter((_, i) => i !== skip) });
      }
    }
  }
  for (let suit = 0; suit < 4; suit += 1) {
    const ofSuit = hand.filter((c) => c.suit === suit).sort((a, b) => a.rank - b.rank);
    // Every stretch of three or more in a row.
    let i = 0;
    while (i < ofSuit.length) {
      let j = i;
      while (j + 1 < ofSuit.length && ofSuit[j + 1]!.rank === ofSuit[j]!.rank + 1) j += 1;
      const stretch = ofSuit.slice(i, j + 1);
      for (let a = 0; a < stretch.length; a += 1) {
        for (let b = a + 3; b <= stretch.length; b += 1) {
          melds.push({ kind: "run", cards: stretch.slice(a, b) });
        }
      }
      i = j + 1;
    }
  }
  return melds;
}

function deadwoodOf(hand: readonly Card[], used: ReadonlySet<number>): Card[] {
  return hand.filter((c) => !used.has(c.id));
}

function points(cards: readonly Card[]): number {
  let total = 0;
  for (const c of cards) total += cardValue(c);
  return total;
}

/**
 * The melds that leave the least deadwood. Ties go to the arrangement that
 * melds more cards, then to the one found first, which is stable for a hand.
 */
export function bestArrangement(hand: readonly Card[]): Arrangement {
  let best: Arrangement | null = null;
  for (const melds of meldCombos(hand)) {
    const used = new Set<number>();
    for (const m of melds) for (const c of m.cards) used.add(c.id);
    const deadwood = deadwoodOf(hand, used);
    const p = points(deadwood);
    if (!best || p < best.points || (p === best.points && deadwood.length < best.deadwood.length)) {
      best = { melds, deadwood, points: p };
    }
  }
  return best ?? { melds: [], deadwood: hand.slice(), points: points(hand) };
}

/**
 * Every way of choosing melds that don't share a card, including choosing
 * fewer than possible (which matters for laying off). A hand of ten or
 * eleven cards has at most a few thousand.
 */
export function meldCombos(hand: readonly Card[]): Meld[][] {
  const melds = allMelds(hand);
  const out: Meld[][] = [];
  const chosen: Meld[] = [];
  const used = new Set<number>();
  const walk = (start: number) => {
    out.push(chosen.slice());
    for (let i = start; i < melds.length; i += 1) {
      const m = melds[i]!;
      if (m.cards.some((c) => used.has(c.id))) continue;
      chosen.push(m);
      for (const c of m.cards) used.add(c.id);
      walk(i + 1);
      for (const c of m.cards) used.delete(c.id);
      chosen.pop();
    }
  };
  walk(0);
  return out;
}

export function deadwoodPoints(hand: readonly Card[]): number {
  return bestArrangement(hand).points;
}

/** Whether `card` would extend this meld, at either end of a run. */
export function fitsMeld(card: Card, meld: Meld): boolean {
  if (meld.kind === "set") {
    return meld.cards.length < 4 && card.rank === meld.cards[0]!.rank && !meld.cards.some((c) => c.id === card.id);
  }
  const first = meld.cards[0]!;
  const last = meld.cards[meld.cards.length - 1]!;
  return card.suit === first.suit && (card.rank === first.rank - 1 || card.rank === last.rank + 1);
}

export interface Layoff {
  /** The knocker's melds with the laid-off cards added. */
  melds: Meld[];
  laid: Card[];
  deadwood: Card[];
  points: number;
}

/** Lay off as much of `deadwood` as will go, one card at a time until none fits. */
export function layOff(deadwood: readonly Card[], onto: readonly Meld[]): Layoff {
  const melds = onto.map((m) => ({ kind: m.kind, cards: m.cards.slice() }));
  const left = deadwood.slice();
  const laid: Card[] = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < left.length; i += 1) {
      const card = left[i]!;
      const meld = melds.find((m) => fitsMeld(card, m));
      if (!meld) continue;
      meld.cards.push(card);
      meld.cards.sort(meld.kind === "run" ? (a, b) => a.rank - b.rank : (a, b) => a.suit - b.suit);
      laid.push(card);
      left.splice(i, 1);
      i -= 1;
      changed = true;
    }
  }
  return { melds, laid, deadwood: left, points: points(left) };
}

/**
 * The defender's best answer to a knock: of every way to meld their hand,
 * the one that leaves the least after laying off. Laying off is not allowed
 * against gin.
 */
export function defend(
  hand: readonly Card[],
  knockerMelds: readonly Meld[],
  gin: boolean,
): { arrangement: Arrangement; layoff: Layoff } {
  if (gin) {
    const arrangement = bestArrangement(hand);
    return {
      arrangement,
      layoff: { melds: knockerMelds.slice(), laid: [], deadwood: arrangement.deadwood, points: arrangement.points },
    };
  }
  let best: { arrangement: Arrangement; layoff: Layoff } | null = null;
  for (const melds of meldCombos(hand)) {
    const used = new Set<number>();
    for (const m of melds) for (const c of m.cards) used.add(c.id);
    const deadwood = deadwoodOf(hand, used);
    const layoff = layOff(deadwood, knockerMelds);
    if (!best || layoff.points < best.layoff.points) {
      best = { arrangement: { melds, deadwood, points: points(deadwood) }, layoff };
    }
  }
  return best!;
}

// ----- A hand -----

export type Phase = "upcard" | "draw" | "discard" | "over";

export interface HandResult {
  kind: "gin" | "knock" | "undercut" | "draw";
  /** Who scores; absent for a draw. */
  winner?: Seat;
  points: number;
  knocker?: Seat;
  /** Each seat's melds and deadwood as shown at the end. */
  shown: [Arrangement, Arrangement];
  /** The knocker's melds after the defender laid off on them. */
  knockerMelds?: Meld[];
  /** What the defender laid off. */
  laid: Card[];
  /** The defender's deadwood count after laying off. */
  defenderPoints?: number;
  knockerPoints?: number;
}

export interface Hand {
  hands: [Card[], Card[]];
  stock: Card[];
  /** Bottom first; the last card is the one you can take. */
  discard: Card[];
  dealer: Seat;
  turn: Seat;
  phase: Phase;
  /** How many players have passed on the first up-card (0 to 2). */
  passes: number;
  /** Set when both passed on the up-card: the next draw must be from the deck. */
  stockOnly: boolean;
  /** The card taken from the discard pile this turn, which can't go back. */
  taken: number | null;
  /** Public knowledge: every card each seat has picked up from the discard pile. */
  pickedUp: [number[], number[]];
  result: HandResult | null;
}

export function deal(dealer: Seat, rng: Rng): Hand {
  const deck: Card[] = [];
  for (let id = 0; id < 52; id += 1) deck.push(makeCard(id));
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = rng.int(0, i);
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  const first = (1 - dealer) as Seat;
  const hands: [Card[], Card[]] = [[], []];
  // One at a time, starting with the player who didn't deal.
  for (let i = 0; i < 20; i += 1) hands[i % 2 === 0 ? first : dealer].push(deck.pop()!);
  const up = deck.pop()!;
  return {
    hands,
    stock: deck,
    discard: [up],
    dealer,
    turn: first,
    phase: "upcard",
    passes: 0,
    stockOnly: false,
    taken: null,
    pickedUp: [[], []],
    result: null,
  };
}

export function topDiscard(hand: Hand): Card | null {
  return hand.discard[hand.discard.length - 1] ?? null;
}

/** Take the up-card on the first turn, or the discard pile's top card on any turn. */
export function drawDiscard(hand: Hand): boolean {
  if (hand.phase !== "upcard" && hand.phase !== "draw") return false;
  if (hand.stockOnly) return false;
  const card = hand.discard.pop();
  if (!card) return false;
  hand.hands[hand.turn].push(card);
  hand.taken = card.id;
  hand.pickedUp[hand.turn].push(card.id);
  hand.phase = "discard";
  return true;
}

export function drawStock(hand: Hand): boolean {
  if (hand.phase !== "draw") return false;
  const card = hand.stock.pop();
  if (!card) return false;
  hand.hands[hand.turn].push(card);
  hand.taken = null;
  hand.stockOnly = false;
  hand.phase = "discard";
  return true;
}

/** Pass on the first up-card. After both pass, the non-dealer draws from the deck. */
export function pass(hand: Hand): boolean {
  if (hand.phase !== "upcard") return false;
  hand.passes += 1;
  hand.turn = (1 - hand.turn) as Seat;
  if (hand.passes >= 2) {
    hand.phase = "draw";
    hand.stockOnly = true;
  }
  return true;
}

/** Whether this card may be discarded now. */
export function canDiscard(hand: Hand, cardId: number): boolean {
  return (
    hand.phase === "discard" &&
    hand.taken !== cardId &&
    hand.hands[hand.turn].some((c) => c.id === cardId)
  );
}

/** Deadwood left if this card goes: what knocking with it would be on. */
export function deadwoodWithout(cards: readonly Card[], cardId: number): number {
  return deadwoodPoints(cards.filter((c) => c.id !== cardId));
}

export function discard(hand: Hand, cardId: number): boolean {
  if (!canDiscard(hand, cardId)) return false;
  const cards = hand.hands[hand.turn];
  const i = cards.findIndex((c) => c.id === cardId);
  const [card] = cards.splice(i, 1);
  hand.discard.push(card!);
  hand.taken = null;
  if (hand.stock.length <= DEAD_STOCK) {
    hand.phase = "over";
    hand.result = {
      kind: "draw",
      points: 0,
      shown: [bestArrangement(hand.hands[0]), bestArrangement(hand.hands[1])],
      laid: [],
    };
    return true;
  }
  hand.turn = (1 - hand.turn) as Seat;
  hand.phase = "draw";
  return true;
}

/** Discard this card face down and knock. False unless it leaves 10 or less. */
export function knock(hand: Hand, cardId: number): boolean {
  if (!canDiscard(hand, cardId)) return false;
  const cards = hand.hands[hand.turn];
  const rest = cards.filter((c) => c.id !== cardId);
  const mine = bestArrangement(rest);
  if (mine.points > KNOCK_LIMIT) return false;
  const card = cards.find((c) => c.id === cardId)!;
  hand.hands[hand.turn] = rest;
  hand.discard.push(card);
  hand.taken = null;
  hand.phase = "over";
  hand.result = settle(hand.turn, mine, hand.hands[(1 - hand.turn) as Seat]);
  return true;
}

/** Score a knock. */
export function settle(knocker: Seat, mine: Arrangement, otherHand: readonly Card[]): HandResult {
  const defender = (1 - knocker) as Seat;
  const gin = mine.points === 0;
  const { arrangement, layoff } = defend(otherHand, mine.melds, gin);
  const shown: [Arrangement, Arrangement] = [mine, mine];
  shown[knocker] = mine;
  shown[defender] = arrangement;
  const base = {
    knocker,
    shown,
    knockerMelds: layoff.melds,
    laid: layoff.laid,
    defenderPoints: layoff.points,
    knockerPoints: mine.points,
  };
  if (gin) return { ...base, kind: "gin", winner: knocker, points: GIN_BONUS + layoff.points };
  if (layoff.points <= mine.points) {
    return { ...base, kind: "undercut", winner: defender, points: mine.points - layoff.points + UNDERCUT_BONUS };
  }
  return { ...base, kind: "knock", winner: knocker, points: layoff.points - mine.points };
}

// ----- A match -----

export interface Match {
  scores: [number, number];
  handsWon: [number, number];
  /** Hands played so far, the one in progress included. */
  handNo: number;
  hand: Hand;
  /** Set when someone reaches 100. */
  winner: Seat | null;
  /** When the match started, for the run's length. */
  startedAt: number;
}

export function newMatch(rng: Rng, now = Date.now()): Match {
  const dealer: Seat = rng.next() < 0.5 ? 0 : 1;
  return { scores: [0, 0], handsWon: [0, 0], handNo: 1, hand: deal(dealer, rng), winner: null, startedAt: now };
}

/** Add a finished hand's points. Returns true if that won the match. */
export function scoreHand(match: Match): boolean {
  const result = match.hand.result;
  if (!result || result.winner === undefined) return false;
  match.scores[result.winner] += result.points;
  match.handsWon[result.winner] += 1;
  if (match.scores[result.winner] >= MATCH_TARGET) {
    match.winner = result.winner;
    return true;
  }
  return false;
}

/** Deal the next hand. Deals take turns. */
export function nextHand(match: Match, rng: Rng): void {
  const dealer = (1 - match.hand.dealer) as Seat;
  match.hand = deal(dealer, rng);
  match.handNo += 1;
}

/** Points for the high-score board: your match points, plus 100 for winning it. */
export function boardScore(match: Match): number {
  return match.scores[0] + (match.winner === 0 ? MATCH_BONUS : 0);
}

/** Check a stored match is whole before trusting it. */
export function isMatch(value: unknown): value is Match {
  if (!value || typeof value !== "object") return false;
  const m = value as Match;
  const h = m.hand;
  if (!Array.isArray(m.scores) || !Array.isArray(m.handsWon) || !h || typeof h !== "object") return false;
  if (!Array.isArray(h.hands) || !Array.isArray(h.stock) || !Array.isArray(h.discard)) return false;
  const ids = [...h.hands[0]!, ...h.hands[1]!, ...h.stock, ...h.discard].map((c) => c?.id);
  return ids.length === 52 && new Set(ids).size === 52;
}
