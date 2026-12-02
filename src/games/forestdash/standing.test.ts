import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { bestLine, rivalLine } from "./standing.ts";

const field = [
  { name: "PIP", time: 44.0 },
  { name: "JSR", time: 40.7 },
  { name: "MOM", time: 38.2 },
];

describe("Forest Dash standing, in words", () => {
  it("names whoever finished just ahead of you", () => {
    assert.equal(rivalLine(41.1, field), "0.4 seconds behind JSR");
  });

  it("names the closest one behind when you win", () => {
    assert.equal(rivalLine(37.0, field), "1.2 seconds ahead of MOM");
  });

  it("talks about the person you picked, ahead or behind", () => {
    assert.equal(rivalLine(41.1, field, "MOM"), "2.9 seconds behind MOM");
    assert.equal(rivalLine(41.1, field, "PIP"), "2.9 seconds ahead of PIP");
  });

  it("falls back when the picked person didn't race", () => {
    assert.equal(rivalLine(41.1, field, "DAD"), "0.4 seconds behind JSR");
  });

  it("calls a dead heat inside a twentieth of a second", () => {
    assert.equal(rivalLine(40.72, field), "Dead heat with JSR!");
  });

  it("says one second, not one seconds, and never 0.0", () => {
    assert.equal(rivalLine(41.7, field), "1.0 second behind JSR");
    assert.equal(rivalLine(40.62, [{ name: "JSR", time: 40.55 }]), "0.1 seconds behind JSR");
  });

  it("says nothing with nobody to compare", () => {
    assert.equal(rivalLine(40, []), "");
  });

  it("compares with your own best from before the race", () => {
    assert.equal(bestLine(41.1, null), "Your first time on this course. That's the one to beat.");
    assert.equal(bestLine(40.3, 41.1), "New best! 0.8 seconds faster than before.");
    assert.equal(bestLine(42.0, 41.1), "0.9 seconds off your best.");
    assert.equal(bestLine(41.12, 41.1), "Right on your best time.");
  });
});
