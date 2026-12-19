/**
 * Gin Rummy's rules and its computer player. Run with: npm test
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Rng } from "../../core/rng.ts";
import { adviseDiscard, adviseDraw, drawHint, type View } from "./ai.ts";
import {
  bestArrangement,
  canDiscard,
  deal,
  discard,
  drawDiscard,
  drawStock,
  isMatch,
  knock,
  layOff,
  makeCard,
  newMatch,
  nextHand,
  pass,
  scoreHand,
  settle,
  topDiscard,
  type Card,
  type Hand,
  type Seat,
} from "./rules.ts";

const SUITS = { S: 0, H: 1, D: 2, C: 3 } as const;
const RANKS: Record<string, number> = { A: 1, J: 11, Q: 12, K: 13 };

/** "7H 8H 9H KS" -> cards. */
function cards(text: string): Card[] {
  return text
    .trim()
    .split(/\s+/)
    .map((t) => {
      const suit = SUITS[t.slice(-1) as keyof typeof SUITS];
      const r = t.slice(0, -1);
      const rank = RANKS[r] ?? Number(r);
      return makeCard(suit * 13 + rank - 1);
    });
}

describe("melds and deadwood", () => {
  it("finds runs and sets and counts the rest", () => {
    const arr = bestArrangement(cards("7H 8H 9H 4S 4D 4C KS QD 2C AH"));
    assert.equal(arr.melds.length, 2);
    assert.equal(arr.points, 10 + 10 + 2 + 1);
  });

  it("chooses the split that leaves the least deadwood", () => {
    // 7H can go in the run 5-6-7H or the set of sevens; the run plus the set
    // 7S 7D 7C leaves nothing.
    const arr = bestArrangement(cards("5H 6H 7H 7S 7D 7C 2S 3S 4S KD"));
    assert.equal(arr.points, 10);
    assert.equal(arr.melds.length, 3);
  });

  it("aces are low only", () => {
    const arr = bestArrangement(cards("QS KS AS 2D 3D 4D 9C 9H 5C 6C"));
    assert.equal(arr.melds.length, 1);
    assert.equal(arr.points, 10 + 10 + 1 + 9 + 9 + 5 + 6);
  });

  it("a hand of ten in melds is gin", () => {
    assert.equal(bestArrangement(cards("AS 2S 3S 4S 9D 9H 9C KH KD KC")).points, 0);
  });
});

describe("laying off", () => {
  it("extends runs at both ends and sets to four, more than once", () => {
    const melds = bestArrangement(cards("6H 7H 8H QS QD QC")).melds;
    const out = layOff(cards("5H 4H 9H QH 2C"), melds);
    assert.deepEqual(out.laid.length, 4);
    assert.equal(out.points, 2);
  });
});

describe("scoring a knock", () => {
  it("knocker scores the difference", () => {
    const mine = bestArrangement(cards("AS 2S 3S 9D 9H 9C KH KD KC 4H"));
    const result = settle(0, mine, cards("2H 5C 7D 8S JD QC 3D 6S 10H AD"));
    assert.equal(result.kind, "knock");
    assert.equal(result.winner, 0);
    assert.equal(result.points, 2 + 5 + 7 + 8 + 10 + 10 + 3 + 6 + 10 + 1 - 4);
  });

  it("an undercut gives the defender the difference plus 25", () => {
    const mine = bestArrangement(cards("AS 2S 3S 9D 9H 9C KH KD KC 8C"));
    // Knocking with 8; the defender melds all but the 2C.
    const undercut = settle(0, mine, cards("4S 5S 6S 7H 7D 7C JS QS KS 2C"));
    assert.equal(undercut.kind, "undercut");
    assert.equal(undercut.winner, 1);
    assert.equal(undercut.points, 8 - 2 + 25);
  });

  it("gin scores 25 plus the other hand, with no laying off", () => {
    const mine = bestArrangement(cards("AS 2S 3S 4S 9D 9H 9C KH KD KC"));
    const result = settle(1, mine, cards("5S 5D 7D 8S JD QC 3D 6S 10H AD"));
    assert.equal(result.kind, "gin");
    assert.equal(result.winner, 1);
    assert.equal(result.laid.length, 0);
    assert.equal(result.points, 25 + 5 + 5 + 7 + 8 + 10 + 10 + 3 + 6 + 10 + 1);
  });
});

describe("a hand", () => {
  it("deals ten each and an up-card", () => {
    const hand = deal(0, new Rng(1));
    assert.equal(hand.hands[0].length, 10);
    assert.equal(hand.hands[1].length, 10);
    assert.equal(hand.discard.length, 1);
    assert.equal(hand.stock.length, 31);
    assert.equal(hand.turn, 1);
    assert.equal(hand.phase, "upcard");
  });

  it("two passes on the up-card send the non-dealer to the deck", () => {
    const hand = deal(0, new Rng(2));
    assert.ok(pass(hand));
    assert.equal(hand.turn, 0);
    assert.ok(pass(hand));
    assert.equal(hand.turn, 1);
    assert.equal(hand.phase, "draw");
    assert.equal(drawDiscard(hand), false);
    assert.ok(drawStock(hand));
  });

  it("a card taken from the pile can't go straight back", () => {
    const hand = deal(1, new Rng(3));
    const up = topDiscard(hand)!;
    assert.ok(drawDiscard(hand));
    assert.equal(canDiscard(hand, up.id), false);
    assert.equal(discard(hand, up.id), false);
    assert.ok(discard(hand, hand.hands[hand.turn][0]!.id));
  });

  it("won't knock on more than 10", () => {
    const hand: Hand = deal(1, new Rng(4));
    hand.hands[0] = cards("AS 2S 3S 9D 9H 9C KH KD QC JC 5H");
    hand.turn = 0;
    hand.phase = "discard";
    assert.equal(knock(hand, cards("5H")[0]!.id), false);
  });
});

/** The computer playing both seats, to show every hand ends and every card stays. */
function playMatch(seed: number): { hands: number; scores: [number, number] } {
  const rng = new Rng(seed);
  const match = newMatch(rng, 0);
  for (let guard = 0; guard < 200 && match.winner === null; guard += 1) {
    const hand = match.hand;
    let turns = 0;
    while (hand.phase !== "over") {
      turns += 1;
      assert.ok(turns < 200, "a hand that never ends");
      const seat = hand.turn;
      const view: View = {
        mine: hand.hands[seat],
        discard: hand.discard,
        theyTook: hand.pickedUp[(1 - seat) as Seat].map((id) => makeCard(id)),
        stockLeft: hand.stock.length,
        taken: hand.taken,
      };
      if (hand.phase === "upcard") {
        if (adviseDraw(view, topDiscard(hand)!).take) assert.ok(drawDiscard(hand));
        else assert.ok(pass(hand));
        continue;
      }
      if (hand.phase === "draw") {
        const top = topDiscard(hand);
        if (!hand.stockOnly && top && adviseDraw(view, top).take) assert.ok(drawDiscard(hand));
        else assert.ok(drawStock(hand));
        continue;
      }
      const advice = adviseDiscard({ ...view, mine: hand.hands[seat], taken: hand.taken }, rng);
      if (advice.canKnock) assert.ok(knock(hand, advice.card.id));
      else assert.ok(discard(hand, advice.card.id));
      const all = [...hand.hands[0], ...hand.hands[1], ...hand.stock, ...hand.discard];
      assert.equal(new Set(all.map((c) => c.id)).size, 52);
    }
    assert.ok(isMatch(JSON.parse(JSON.stringify(match))));
    if (!scoreHand(match)) nextHand(match, rng);
  }
  assert.ok(match.winner !== null, "a match that never ends");
  return { hands: match.handNo, scores: match.scores };
}

describe("the computer", () => {
  it("plays whole matches to 100 without losing a card", () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const { scores } = playMatch(seed);
      assert.ok(Math.max(...scores) >= 100);
    }
  });

  it("takes a card that makes a meld and leaves one that doesn't", () => {
    const view: View = { mine: cards("7H 8H 2S 2D KC QC 5D 9S 4C JD"), discard: [], theyTook: [], stockLeft: 30, taken: null };
    assert.equal(adviseDraw(view, cards("9H")[0]!).take, true);
    assert.equal(adviseDraw(view, cards("6S")[0]!).take, false);
    assert.match(drawHint(view, cards("2C")[0]!, false).text, /set/);
  });

  it("throws a high loner, not a card from a meld", () => {
    const view: View = { mine: cards("7H 8H 9H 2S 2D 2C KS 4D 5D AC 3H"), discard: [], theyTook: [], stockLeft: 30, taken: null };
    assert.equal(adviseDiscard(view).card.id, cards("KS")[0]!.id);
  });

  it("knocks when a discard leaves 10 or less", () => {
    const view: View = { mine: cards("7H 8H 9H 2S 2D 2C 4S 5S 6S AC KD"), discard: [], theyTook: [], stockLeft: 30, taken: null };
    const advice = adviseDiscard(view);
    assert.equal(advice.canKnock, true);
    assert.equal(advice.card.id, cards("KD")[0]!.id);
    assert.equal(advice.left, 1);
  });
});
