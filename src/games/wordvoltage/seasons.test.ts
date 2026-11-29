/**
 * The THEMES shelf turns with the seasons: holiday themes in season at the
 * top, year-round ones next, the rest at the bottom.
 *
 * Run with: npm test
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { inSeason, THEMES, themeById, themeShelf } from "./rewards.ts";

const on = (month: number, day: number) => new Date(2026, month - 1, day, 12);
const ids = (date: Date) => themeShelf(date).map((t) => t.id);

describe("seasonal THEMES shelf", () => {
  it("leads with Christmas, then Winter, in December", () => {
    assert.deepEqual(ids(on(12, 10)).slice(0, 2), ["christmas", "winter"]);
  });

  it("puts Christmas up from mid-November, not before", () => {
    assert.equal(ids(on(11, 15))[0], "christmas");
    assert.notEqual(ids(on(11, 14))[0], "christmas");
  });

  it("leads with Winter in January and February, with Christmas at the bottom", () => {
    for (const date of [on(1, 2), on(2, 28)]) {
      const shelf = ids(date);
      assert.equal(shelf[0], "winter");
      assert.ok(shelf.indexOf("christmas") > shelf.indexOf("garage"));
    }
  });

  it("leads with Halloween in October", () => {
    assert.equal(ids(on(10, 15))[0], "halloween");
  });

  it("in midsummer, keeps year-round themes first and every holiday after them", () => {
    const shelf = themeShelf(on(7, 4));
    const firstHoliday = shelf.findIndex((t) => t.season);
    assert.ok(shelf.slice(firstHoliday).every((t) => t.season), shelf.map((t) => t.id).join(" "));
    assert.equal(shelf.length, THEMES.length);
  });

  it("handles a season that runs over New Year", () => {
    const winter = themeById("winter")!;
    assert.equal(inSeason(winter, on(12, 31)), true);
    assert.equal(inSeason(winter, on(1, 1)), true);
    assert.equal(inSeason(winter, on(3, 1)), false);
    assert.equal(inSeason(themeById("garage")!, on(3, 1)), undefined);
  });

  it("writes each season as MM-DD", () => {
    for (const t of THEMES.filter((x) => x.season)) {
      assert.match(t.season!.from, /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, t.id);
      assert.match(t.season!.to, /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, t.id);
    }
  });
});
