import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DANCES, DARES, PRIZES } from "./cards.ts";
import { DECK, GROOVE, JINGLE, tune } from "./tunes.ts";

const beats = (notes: readonly (readonly [number, number])[]) => notes.reduce((sum, [, length]) => sum + length, 0);

describe("music stops", () => {
  it("reads notes", () => {
    assert.deepEqual(tune("A4:2 -:1"), [[440, 2], [0, 1]]);
    assert.throws(() => tune("H4:1"));
  });
  for (const [name, track] of Object.entries({ JINGLE, DECK, GROOVE })) {
    it(`${name}'s bass is as long as its tune, in whole bars`, () => {
      assert.equal(beats(track.bass!), beats(track.lead));
      assert.equal(beats(track.lead) % 4, 0);
    });
  }
  it("has no card twice", () => {
    for (const deck of [DARES, PRIZES, DANCES.map((dance) => dance[1])]) assert.equal(new Set(deck).size, deck.length);
  });
});
