import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { CHRISTMAS, inSeason, PARTY, type Season } from "./seasons.ts";

const on = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

describe("holiday seasons", () => {
  it("has Christmas on from Nov 15 through the end of January", () => {
    assert.equal(inSeason(CHRISTMAS, on(2026, 11, 14)), false);
    assert.equal(inSeason(CHRISTMAS, on(2026, 11, 15)), true);
    assert.equal(inSeason(CHRISTMAS, on(2026, 12, 25)), true);
    assert.equal(inSeason(CHRISTMAS, on(2027, 1, 31)), true);
    assert.equal(inSeason(CHRISTMAS, on(2027, 2, 1)), false);
    assert.equal(inSeason(CHRISTMAS, on(2027, 7, 4)), false);
  });

  it("has the holiday party up from Dec 20 through Jan 3", () => {
    assert.equal(inSeason(PARTY, on(2026, 12, 19)), false);
    assert.equal(inSeason(PARTY, on(2026, 12, 25)), true);
    assert.equal(inSeason(PARTY, on(2027, 1, 3)), true);
    assert.equal(inSeason(PARTY, on(2027, 1, 4)), false);
  });

  it("can be switched off altogether", () => {
    const off: Season = { ...CHRISTMAS, enabled: false };
    assert.equal(inSeason(off, on(2026, 12, 25)), false);
  });

  it("handles a season inside one year", () => {
    const october: Season = { name: "Oct", from: "10-01", to: "10-31", enabled: true };
    assert.equal(inSeason(october, on(2026, 10, 1)), true);
    assert.equal(inSeason(october, on(2026, 11, 1)), false);
  });
});
