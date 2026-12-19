/**
 * TOP 4 THIS WEEK (homePicks.ts). Run with: npm test
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FEATURED_ROTATION, pickTopFour, rotationFeatured, seededShuffle, weekKey } from "./homePicks.ts";

describe("home picks", () => {
  it("turns the week over at midnight Monday, New York time", () => {
    // Sunday 2026-12-20, 11:59 p.m. in New York is 04:59 UTC Monday.
    assert.equal(weekKey(Date.parse("2026-12-21T04:59:00Z")), "2026-12-14");
    // A minute later it's Monday in New York.
    assert.equal(weekKey(Date.parse("2026-12-21T05:00:00Z")), "2026-12-21");
    assert.equal(weekKey(Date.parse("2026-12-26T12:00:00Z")), "2026-12-21");
    // Summer time: midnight is 04:00 UTC.
    assert.equal(weekKey(Date.parse("2026-07-13T04:00:00Z")), "2026-07-13");
    assert.equal(weekKey(Date.parse("2026-07-13T03:59:00Z")), "2026-07-06");
  });

  it("takes turns through the rotation, one a week, and never picks Sudoku", () => {
    const seen: string[] = [];
    let monday = Date.parse("2026-12-21T00:00:00Z");
    for (let i = 0; i < FEATURED_ROTATION.length; i += 1) {
      seen.push(rotationFeatured(new Date(monday).toISOString().slice(0, 10)));
      monday += 7 * 86_400_000;
    }
    assert.deepEqual([...seen].sort(), [...FEATURED_ROTATION].sort());
    assert.ok(!seen.includes("sudoku"));
  });

  it("fills spots 2-4 with the most played, leaving out Featured and the learning games", () => {
    const week = "2026-12-21";
    const featured = rotationFeatured(week);
    const { top, pinned } = pickTopFour({
      week,
      ranked: [featured, "fact-frenzy", "letter-lock", "sudoku", "solitaire", "brickfall"],
    });
    assert.equal(pinned, false);
    assert.equal(top[0], featured);
    assert.deepEqual([...top.slice(1)].sort(), ["letter-lock", "solitaire", "sudoku"]);
  });

  it("is the same four for everyone all week", () => {
    const options = { week: "2026-12-21", ranked: ["a", "b", "c", "d"] };
    assert.deepEqual(pickTopFour(options), pickTopFour(options));
    assert.deepEqual(seededShuffle([1, 2, 3, 4, 5], "x"), seededShuffle([1, 2, 3, 4, 5], "x"));
  });

  it("puts a pin in spot 1, but never Sudoku", () => {
    const week = "2026-12-21";
    const pinned = pickTopFour({ week, ranked: ["hockey", "a", "b", "c"], pin: "hockey" });
    assert.equal(pinned.top[0], "hockey");
    assert.equal(pinned.pinned, true);
    assert.ok(!pinned.top.slice(1).includes("hockey"));
    const sudoku = pickTopFour({ week, ranked: ["a", "b", "c"], pin: "sudoku" });
    assert.equal(sudoku.top[0], rotationFeatured(week));
    assert.equal(sudoku.pinned, false);
  });

  it("fills a quiet fortnight from the fallback", () => {
    const { top } = pickTopFour({ week: "2026-12-21", ranked: ["a"], fallback: ["a", "b", "word-finder", "c"] });
    assert.equal(top.length, 4);
    assert.ok(!top.includes("word-finder"));
  });
});
