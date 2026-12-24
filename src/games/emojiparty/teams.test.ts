import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { champions, lineUp, MAX_NAME, tally } from "./teams.ts";

describe("emoji party teams", () => {
  it("fills in blank names and never has two the same", () => {
    assert.deepEqual(lineUp(["", "  The   Crumbs "], 2, true).map((t) => t.name), ["SANTA", "The Crumbs"]);
    const names = lineUp(["PICKLE POWER!!", "pickle power!!", "Santa", "santa"], 4, true).map((t) => t.name);
    assert.equal(new Set(names.map((n) => n.toUpperCase())).size, 4);
    for (const name of names) assert.ok(name.length <= MAX_NAME, name);
  });
  it("counts points, and nobody's puzzles for nobody", () => {
    assert.deepEqual(tally([0, null, 2, 0], 3), [2, 0, 1]);
  });
  it("finds one champion, a tie, or none", () => {
    assert.deepEqual(champions([2, 0, 1]), [0]);
    assert.deepEqual(champions([2, 2, 1]), [0, 1]);
    assert.deepEqual(champions([0, 0]), []);
  });
});
