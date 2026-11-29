import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DAILY_LAST } from "../src/games/wordvoltage/calendar.ts";
import { contentRunway, levelFor } from "./runway.ts";

describe("content runway on /admin", () => {
  it("tracks Word Voltage's Daily Charge to the pack's last date", () => {
    const [item] = contentRunway("2026-11-29");
    assert.equal(item!.id, "word-voltage-daily");
    assert.equal(item!.lastDate, DAILY_LAST);
  });

  it("counts whole days and turns amber at 30, red at 7, out after the last day", () => {
    const one = [{ id: "x", name: "X", lastDate: "2027-01-28", fix: "" }];
    assert.equal(contentRunway("2026-12-28", one)[0]!.daysLeft, 31);
    assert.equal(contentRunway("2026-12-28", one)[0]!.level, "ok");
    assert.equal(contentRunway("2026-12-29", one)[0]!.level, "soon");
    assert.equal(contentRunway("2027-01-21", one)[0]!.level, "urgent");
    assert.equal(contentRunway("2027-01-28", one)[0]!.daysLeft, 0);
    assert.equal(contentRunway("2027-01-29", one)[0]!.level, "out");
    assert.equal(levelFor(30), "soon");
  });

  it("lists the soonest first", () => {
    const two = [
      { id: "late", name: "Late", lastDate: "2027-06-01", fix: "" },
      { id: "soon", name: "Soon", lastDate: "2027-01-01", fix: "" },
    ];
    assert.deepEqual(contentRunway("2026-12-01", two).map((i) => i.id), ["soon", "late"]);
  });
});
