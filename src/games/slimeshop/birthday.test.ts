import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { isBirthdayWeek } from "./birthday.ts";

describe("isBirthdayWeek", () => {
  it("is on for the birthday and the week after, every year", () => {
    assert.ok(isBirthdayWeek(new Date(2026, 10, 26)));
    assert.ok(isBirthdayWeek(new Date(2026, 10, 30, 23, 59)));
    assert.ok(isBirthdayWeek(new Date(2026, 11, 3)));
    assert.ok(isBirthdayWeek(new Date(2031, 10, 28)));
  });

  it("is off either side of it", () => {
    assert.ok(!isBirthdayWeek(new Date(2026, 10, 25, 23, 59)));
    assert.ok(!isBirthdayWeek(new Date(2026, 11, 4)));
    assert.ok(!isBirthdayWeek(new Date(2027, 5, 1)));
  });
});
