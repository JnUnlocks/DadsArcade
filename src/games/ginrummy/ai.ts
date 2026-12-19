/**
 * The computer's play, and the HINT button's advice.
 *
 * Fair by construction: every function here is handed only what a person in
 * that seat could know -- their own cards, the discard pile, the cards the
 * other player picked up from it, and how many are left in the deck. It is
 * never given the other hand or the order of the deck, so it can't cheat by
 * accident either.
 *
 * Beatable on purpose: it plays a sensible, plain game (keep what makes
 * melds, throw high loners, don't feed the other player what they're
 * collecting, knock as soon as it can), and now and then it lets go of a
 * card it would have done better to keep.
 */

import type { Rng } from "../../core/rng.ts";
import {
  bestArrangement,
  cardName,
  cardValue,
  KNOCK_LIMIT,
  type Arrangement,
  type Card,
  type Meld,
} from "./rules.ts";

/** What one seat can see. */
export interface View {
  /** Your own cards: ten before a draw, eleven after. */
  mine: readonly Card[];
  /** The discard pile, bottom first. */
  discard: readonly Card[];
  /** Cards the other player has picked up from the discard pile. */
  theyTook: readonly Card[];
  stockLeft: number;
  /** A card taken from the pile this turn, which can't go straight back. */
  taken: number | null;
}

/** How often the computer lets go of its second-best card instead of its best. */
export const SLIP_CHANCE = 0.15;

// ----- Drawing -----

export interface DrawAdvice {
  take: boolean;
  /** The meld the card would go into, when that's why. */
  meld?: Meld;
  /** Deadwood after the best discard if it's taken, and now. */
  after: number;
  before: number;
}

/**
 * Should the top of the discard pile be taken? Yes if it lands in a meld, or
 * if it's what lets this hand knock. Otherwise draw blind: taking a card
 * shows the other player what you're collecting.
 */
export function adviseDraw(view: View, top: Card): DrawAdvice {
  const before = bestArrangement(view.mine).points;
  const withIt = [...view.mine, top];
  let best: Arrangement | null = null;
  for (const card of view.mine) {
    const arr = bestArrangement(withIt.filter((c) => c.id !== card.id));
    if (!best || arr.points < best.points) best = arr;
  }
  const after = best!.points;
  const meld = best!.melds.find((m) => m.cards.some((c) => c.id === top.id));
  const take = !!meld || (after <= KNOCK_LIMIT && before > KNOCK_LIMIT);
  return { take, meld, after, before };
}

// ----- Discarding -----

export interface DiscardAdvice {
  card: Card;
  /** Deadwood left after it goes. */
  left: number;
  /** True when that's 10 or less. */
  canKnock: boolean;
  /** Why, for the hint: "loner", "high", "feeds", ... */
  reason: "gin" | "knock" | "loner" | "high" | "only";
}

/**
 * How useful a deadwood card is to keep: one point for each card that could
 * still turn it into a meld with something else in the hand and hasn't been
 * seen go by.
 */
function promise(card: Card, others: readonly Card[], seen: ReadonlySet<number>): number {
  let score = 0;
  const live = (rank: number, suit: number) => rank >= 1 && rank <= 13 && !seen.has(suit * 13 + rank - 1);
  for (const other of others) {
    if (other.id === card.id) continue;
    if (other.rank === card.rank) {
      // A pair: either of the other two suits makes a set.
      for (let s = 0; s < 4; s += 1) if (s !== card.suit && s !== other.suit && live(card.rank, s)) score += 1;
    } else if (other.suit === card.suit) {
      const lo = Math.min(card.rank, other.rank);
      const hi = Math.max(card.rank, other.rank);
      if (hi - lo === 1) {
        if (live(lo - 1, card.suit)) score += 1;
        if (live(hi + 1, card.suit)) score += 1;
      } else if (hi - lo === 2) {
        if (live(lo + 1, card.suit)) score += 1;
      }
    }
  }
  return score;
}

/** Whether giving up this card could hand the other player a meld they're building. */
function feeds(card: Card, theyTook: readonly Card[]): boolean {
  return theyTook.some(
    (t) => t.rank === card.rank || (t.suit === card.suit && Math.abs(t.rank - card.rank) <= 2),
  );
}

interface Candidate {
  card: Card;
  left: number;
  cost: number;
  feeds: boolean;
}

function candidates(view: View): Candidate[] {
  const seen = new Set<number>();
  for (const c of view.mine) seen.add(c.id);
  for (const c of view.discard) seen.add(c.id);
  for (const c of view.theyTook) seen.add(c.id);
  const out: Candidate[] = [];
  for (const card of view.mine) {
    if (card.id === view.taken) continue;
    const rest = view.mine.filter((c) => c.id !== card.id);
    const arr = bestArrangement(rest);
    let hope = 0;
    for (const d of arr.deadwood) hope += promise(d, arr.deadwood, seen);
    const danger = feeds(card, view.theyTook);
    // Deadwood counts most; the chance of melds to come and not helping the
    // other player break the ties between cards worth the same.
    const cost = arr.points - hope * 1.5 + (danger ? 6 : 0) - cardValue(card) * 0.1;
    out.push({ card, left: arr.points, cost, feeds: danger });
  }
  return out.sort((a, b) => a.cost - b.cost);
}

/**
 * The card to let go of. Pass an Rng to play as the computer, which slips
 * now and then; leave it out for the hint, which never does.
 */
export function adviseDiscard(view: View, rng?: Rng): DiscardAdvice {
  const list = candidates(view);
  if (list.length === 1) {
    const only = list[0]!;
    return { card: only.card, left: only.left, canKnock: only.left <= KNOCK_LIMIT, reason: "only" };
  }
  // If any discard lets this hand knock, knock with the one that leaves least.
  const lowest = list.reduce((a, b) => (b.left < a.left || (b.left === a.left && b.cost < a.cost) ? b : a));
  if (lowest.left <= KNOCK_LIMIT) {
    return { card: lowest.card, left: lowest.left, canKnock: true, reason: lowest.left === 0 ? "gin" : "knock" };
  }
  let pick = list[0]!;
  if (rng && list.length > 1 && rng.chance(SLIP_CHANCE)) pick = list[1]!;
  const reason = cardValue(pick.card) >= 8 ? "high" : "loner";
  return { card: pick.card, left: pick.left, canKnock: false, reason };
}

/** Whether the computer knocks when it can. It always does: a beatable habit. */
export function wantsToKnock(advice: DiscardAdvice): boolean {
  return advice.canKnock;
}

// ----- Words for the HINT button -----

function meldWords(meld: Meld, card: Card): string {
  const others = meld.cards.filter((c) => c.id !== card.id).map(cardName).join(" ");
  return meld.kind === "set" ? `it makes a set with your ${others}` : `it makes a run with your ${others}`;
}

export function drawHint(view: View, top: Card, firstTurn: boolean): { text: string; take: boolean } {
  const advice = adviseDraw(view, top);
  const name = cardName(top);
  if (advice.take && advice.meld) return { take: true, text: `Take the ${name}: ${meldWords(advice.meld, top)}.` };
  if (advice.take) return { take: true, text: `Take the ${name}: it gets you low enough to knock.` };
  if (firstTurn) return { take: false, text: `Pass: the ${name} doesn't fit with anything yet.` };
  return { take: false, text: `Draw from the deck: the ${name} doesn't fit with anything yet.` };
}

export function discardHint(view: View): { text: string; card: Card } {
  const advice = adviseDiscard(view);
  const name = cardName(advice.card);
  switch (advice.reason) {
    case "gin":
      return { card: advice.card, text: `Discard the ${name} and you have GIN!` };
    case "knock":
      return { card: advice.card, text: `Discard the ${name} and you can knock with ${advice.left}.` };
    case "high":
      return { card: advice.card, text: `Let go of the ${name}: it's worth a lot and isn't helping.` };
    case "only":
      return { card: advice.card, text: `The ${name} is the only card you can discard.` };
    default:
      return { card: advice.card, text: `Let go of the ${name}: it's the card you need least.` };
  }
}
