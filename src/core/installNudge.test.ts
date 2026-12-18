import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  FRESH_NUDGE,
  MAX_CLOSES,
  addDays,
  closeNudge,
  parseNudge,
  shouldShowCard,
  shouldShowMenuLine,
} from "./installNudge.ts";

const TODAY = "2026-12-17";

describe("addDays", () => {
  it("crosses months and years", () => {
    assert.equal(addDays("2026-12-17", 7), "2026-12-24");
    assert.equal(addDays("2026-12-17", 30), "2027-01-16");
    assert.equal(addDays("2027-02-27", 2), "2027-03-01");
  });
});

describe("shouldShowCard", () => {
  it("waits until the phone has played a game", () => {
    assert.equal(shouldShowCard(FRESH_NUDGE, "ios-safari", TODAY, false), false);
    assert.equal(shouldShowCard(FRESH_NUDGE, "ios-safari", TODAY, true), true);
  });

  it("shows for every phone that can add it, but never a computer", () => {
    for (const kind of ["in-app", "prompt", "android-menu", "ios-safari", "ios-other"] as const) {
      assert.equal(shouldShowCard(FRESH_NUDGE, kind, TODAY, true), true, kind);
    }
    assert.equal(shouldShowCard(FRESH_NUDGE, "desktop", TODAY, true), false);
    assert.equal(shouldShowCard(FRESH_NUDGE, null, TODAY, true), false);
  });

  it("is gone once the arcade has been added", () => {
    assert.equal(shouldShowCard({ ...FRESH_NUDGE, added: true }, "android-menu", TODAY, true), false);
  });

  it("hides for 7 days after the first close, then 30, then for good", () => {
    const once = closeNudge(FRESH_NUDGE, TODAY);
    assert.deepEqual(once, { closes: 1, until: "2026-12-24", added: false });
    assert.equal(shouldShowCard(once, "ios-safari", "2026-12-23", true), false);
    assert.equal(shouldShowCard(once, "ios-safari", "2026-12-24", true), true);

    const twice = closeNudge(once, "2026-12-24");
    assert.deepEqual(twice, { closes: 2, until: "2027-01-23", added: false });
    assert.equal(shouldShowCard(twice, "ios-safari", "2027-01-22", true), false);
    assert.equal(shouldShowCard(twice, "ios-safari", "2027-01-23", true), true);

    const thrice = closeNudge(twice, "2027-01-23");
    assert.equal(thrice.closes, MAX_CLOSES);
    assert.equal(shouldShowCard(thrice, "ios-safari", "2028-01-01", true), false);
  });

  it("isn't hidden for years by a phone clock that jumped forward and back", () => {
    const wild = { closes: 1, until: "2031-01-01", added: false };
    assert.equal(shouldShowCard(wild, "ios-safari", TODAY, true), true);
  });
});

describe("shouldShowMenuLine", () => {
  it("stays however many times the card was closed", () => {
    assert.equal(shouldShowMenuLine({ closes: MAX_CLOSES, until: null, added: false }, "ios-safari"), true);
    assert.equal(shouldShowMenuLine(FRESH_NUDGE, "desktop"), true);
  });

  it("goes once added, or where there's nothing to add", () => {
    assert.equal(shouldShowMenuLine({ ...FRESH_NUDGE, added: true }, "prompt"), false);
    assert.equal(shouldShowMenuLine(FRESH_NUDGE, null), false);
  });
});

describe("parseNudge", () => {
  it("starts fresh with nothing saved", () => {
    assert.deepEqual(parseNudge(null, false, TODAY), FRESH_NUDGE);
  });

  it("reads a saved record and repairs a damaged one", () => {
    assert.deepEqual(parseNudge({ closes: 1, until: "2026-12-24", added: false }, false, TODAY), {
      closes: 1,
      until: "2026-12-24",
      added: false,
    });
    assert.deepEqual(parseNudge({ closes: -4, until: "soon", added: "yes" }, false, TODAY), FRESH_NUDGE);
    assert.equal(parseNudge({ closes: 99 }, false, TODAY).closes, MAX_CLOSES);
  });

  it("counts the old NOT NOW as two closes, so it shows once more in a month", () => {
    const carried = parseNudge(null, true, TODAY);
    assert.deepEqual(carried, { closes: 2, until: "2027-01-16", added: false });
    assert.equal(shouldShowCard(carried, "ios-safari", "2027-01-15", true), false);
    assert.equal(shouldShowCard(carried, "ios-safari", "2027-01-16", true), true);
    assert.equal(shouldShowCard(closeNudge(carried, "2027-01-16"), "ios-safari", "2027-06-01", true), false);
  });

  it("prefers the new record over the old flag", () => {
    assert.deepEqual(parseNudge({ closes: 0, until: null, added: true }, true, TODAY), {
      closes: 0,
      until: null,
      added: true,
    });
  });
});
