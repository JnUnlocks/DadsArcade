import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Chain, playerNames, sameAnswer } from "./chain.ts";
import { ANYTHING, HOLIDAY } from "./words.ts";

describe("sketch pass", () => {
  it("alternates drawing and guessing, showing only the last thing made", () => {
    const chain = new Chain("Snowman", ["Ann", "Bo", "Cy"]);
    assert.deepEqual([chain.player, chain.task, chain.prompt], ["Ann", "drawing", "Snowman"]);
    const strokes = [{ color: "#000", width: 0.01, points: [0, 0, 1, 1] }];
    chain.guess("cheating");
    assert.equal(chain.links.length, 0);
    chain.draw(strokes);
    assert.deepEqual([chain.player, chain.task, chain.picture], ["Bo", "guess", strokes]);
    chain.guess(" Three balls ");
    assert.deepEqual([chain.player, chain.task, chain.prompt], ["Cy", "drawing", "Three balls"]);
    chain.draw([]);
    assert.equal(chain.done, true);
    assert.equal(chain.survived, false);
  });

  it("is generous about what counts as the same answer", () => {
    assert.ok(sameAnswer("the snow men!", "Snow Men"));
    assert.ok(sameAnswer("a Reindeer", "reindeers"));
    assert.ok(!sameAnswer("", ""));
    assert.ok(!sameAnswer("dog", "cat"));
  });

  it("names the nameless", () => {
    assert.deepEqual(playerNames([" Riley ", "", "Grandmother Rose"]), ["Riley", "Player 2", "Grandmothe"]);
  });

  it("has no word twice", () => {
    const all = [...HOLIDAY, ...ANYTHING];
    assert.equal(new Set(all).size, all.length);
  });
});
