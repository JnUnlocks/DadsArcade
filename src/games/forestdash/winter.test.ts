/**
 * Snowy Pines, ice, icicles, the snowy daily course and medal times (v0.57.0).
 *
 * The promises these keep: the old courses and everyone's saved runs on them
 * are untouched; ice only ever helps; icicles only catch a racer who is
 * still gliding, never one who tapped; and every winter day's course can be
 * run clean by the computer racer.
 *
 * Run with: npm test
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { generateDaily, isWinterDay } from "./daily.ts";
import { medalFor, medalLine, medalTimes } from "./medals.ts";
import {
  createRacer,
  ICE_SPEED,
  recordBotRun,
  RULES_VERSION,
  RUN_SPEED,
  stepRacer,
  type Controls,
  type RacerEvent,
} from "./rules.ts";
import { buildSnowyPines, courseKey, COURSES, groundAt, type Icicles, type Track } from "./track.ts";

const STEP = 1 / 60;
const NONE: Controls = { pressed: false, held: false };
const PRESS: Controls = { pressed: true, held: true };
const HOLD: Controls = { pressed: false, held: true };

/** A year of seeds, as in daily.test.ts. */
const SEEDS = Array.from({ length: 365 }, (_, i) => 20730 + i);

/**
 * Jump from `fromX` at full speed: hold for `holdSteps` steps, then let go.
 * Returns what happened before the racer was back on the ground.
 */
function jumpFrom(track: Track, fromX: number, holdSteps: number): RacerEvent[] {
  const g = groundAt(track, fromX)!;
  const r = createRacer(fromX);
  r.y = g.top;
  r.vx = RUN_SPEED;
  const events: RacerEvent[] = [...stepRacer(r, track, PRESS, STEP)];
  for (let i = 1; i < 300 && r.respawnTimer <= 0; i += 1) {
    events.push(...stepRacer(r, track, i < holdSteps ? HOLD : NONE, STEP));
    if (r.grounded) break;
  }
  return events;
}

/** Every icicle row must let a tap through and catch a glide. */
function checkIcicles(track: Track, c: Icicles, label: string): void {
  // A tap (a tenth of a second) from anywhere a jump lands before the row.
  for (let x = c.x0 - 420; x <= c.x0 - 180; x += 10) {
    if (!groundAt(track, x)) continue;
    const events = jumpFrom(track, x, 6);
    assert.ok(!events.includes("bonk"), `${label}: a tap from ${c.x0 - x} before the icicles hit them`);
  }
  // Jump the thing before them as the computer would, and hang on.
  const events = jumpFrom(track, c.x0 - 250, 300);
  assert.ok(events.includes("bonk"), `${label}: holding on through the icicles at ${c.x0} missed them`);
}

describe("forest dash: the old courses", () => {
  it("keep the keys their saved runs are filed under", () => {
    const keys = COURSES.filter((c) => c.id !== "pines").map((c) =>
      courseKey(c.id, c.build(), RULES_VERSION),
    );
    assert.deepEqual(keys, [
      "mossy-1-vq129o",
      "glowcap-1-1cslksf",
      "tangle-1-uz3pwj",
      "ridge-1-1379d9o",
    ]);
  });

  it("never take anyone over top speed", () => {
    for (const course of COURSES.filter((c) => c.id !== "pines")) {
      const track = course.build();
      const run = recordBotRun(track, STEP);
      assert.ok(Number.isFinite(run.finishTime));
      for (let i = 1; i < run.points.length; i += 1) {
        const speed = (run.points[i]!.x - run.points[i - 1]!.x) / STEP;
        assert.ok(speed <= RUN_SPEED + 1e-6, `${course.id}: ${speed}`);
      }
    }
  });
});

describe("forest dash: Snowy Pines", () => {
  const track = buildSnowyPines();

  it("is a snowy course with ice and icicles on it", () => {
    assert.equal(track.theme, "snow");
    assert.ok(track.ice.length >= 3);
    assert.ok(track.icicles.length >= 3);
    assert.match(courseKey("pines", track, RULES_VERSION), /^pines-1-[a-z0-9]+$/);
  });

  it("can be run clean by the computer racer, with no falls, trips or bumps", () => {
    const run = recordBotRun(track, STEP);
    assert.ok(run.finishTime > 35 && run.finishTime < 55, `${run.finishTime}s`);
    assert.ok(run.points.every((p) => p.pose !== "gone" && p.pose !== "trip"));
  });

  it("speeds you up on the ice, and the speed fades once you're off it", () => {
    const ice = track.ice[0]!;
    const r = createRacer(ice.x0 - 100);
    r.vx = RUN_SPEED;
    let top = 0;
    const seen: RacerEvent[] = [];
    while (r.x < ice.x1) {
      seen.push(...stepRacer(r, track, NONE, STEP));
      top = Math.max(top, r.vx);
    }
    assert.ok(seen.includes("slide"));
    assert.ok(top > RUN_SPEED * 1.2 && top <= RUN_SPEED * ICE_SPEED + 1e-6, `${top}`);
    // Under a second later, still short of the pit after it.
    for (let i = 0; i < 55; i += 1) stepRacer(r, track, NONE, STEP);
    assert.ok(r.grounded);
    assert.equal(r.vx, RUN_SPEED);
  });

  it("lets a tap under every row of icicles, and bumps a racer still gliding", () => {
    for (const c of track.icicles) checkIcicles(track, c, "Snowy Pines");
  });

  it("knocks a bumped racer out of the glide until the button is let go", () => {
    const c = track.icicles[0]!;
    const g = groundAt(track, c.x0 - 250)!;
    const r = createRacer(c.x0 - 250);
    r.y = g.top;
    r.vx = RUN_SPEED;
    stepRacer(r, track, PRESS, STEP);
    let bumped = false;
    for (let i = 0; i < 200 && !r.grounded; i += 1) {
      const events = stepRacer(r, track, HOLD, STEP);
      if (events.includes("bonk")) bumped = true;
      if (bumped) assert.equal(r.gliding, false);
    }
    assert.ok(bumped);
  });
});

describe("forest dash: the snowy daily course", () => {
  it("starts the day after v0.57.0, and runs through the winter only", () => {
    assert.equal(isWinterDay(new Date(2026, 11, 15, 12)), false);
    assert.equal(isWinterDay(new Date(2026, 11, 16, 12)), true);
    assert.equal(isWinterDay(new Date(2027, 1, 28, 12)), true);
    assert.equal(isWinterDay(new Date(2027, 2, 1, 12)), false);
    assert.equal(isWinterDay(new Date(2027, 10, 30, 12)), false);
    assert.equal(isWinterDay(new Date(2027, 11, 1, 12)), true);
  });

  it("leaves every other day's course as it was", () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const { track } = generateDaily(seed);
      assert.equal(track.theme, undefined);
      assert.equal(track.ice.length + track.icicles.length, 0);
    }
  });

  it("finds a fair snowy course for every day of a year", () => {
    let withIce = 0;
    let withIcicles = 0;
    for (const seed of SEEDS) {
      const { track, attempts } = generateDaily(seed, true);
      assert.ok(attempts < 20, `winter day ${seed} fell back to the Mossy Floor`);
      assert.equal(track.theme, "snow");
      const run = recordBotRun(track, STEP);
      assert.ok(run.finishTime > 30 && run.finishTime < 60, `winter day ${seed}: ${run.finishTime}s`);
      assert.ok(
        run.points.every((p) => p.pose !== "gone" && p.pose !== "trip"),
        `winter day ${seed}: the computer racer fell, tripped or bumped`,
      );
      if (track.ice.length > 0) withIce += 1;
      if (track.icicles.length > 0) withIcicles += 1;
      for (const c of track.icicles) checkIcicles(track, c, `winter day ${seed}`);
    }
    // The winter pieces actually turn up.
    assert.ok(withIce > 300, `${withIce}`);
    assert.ok(withIcicles > 250, `${withIcicles}`);
  });
});

describe("forest dash: medal times", () => {
  const times = medalTimes(42.18, 0.9);

  it("puts gold at a clean run, silver ahead of Pip, bronze a third again", () => {
    assert.deepEqual(times, { gold: 42.7, silver: 46.8, bronze: 56.3 });
    // Silver always beats Pip on the clock, which shows tenths.
    assert.ok(times.silver < 42.18 / 0.9);
  });

  it("gives the best medal a time earns", () => {
    assert.equal(medalFor(41, times), "gold");
    assert.equal(medalFor(42.7, times), "gold");
    assert.equal(medalFor(42.8, times), "silver");
    assert.equal(medalFor(46.8, times), "silver");
    assert.equal(medalFor(50, times), "bronze");
    assert.equal(medalFor(56.4, times), null);
  });

  it("says what was won and how far off the next one is", () => {
    assert.equal(medalLine(42, times), "GOLD MEDAL!");
    assert.equal(medalLine(43.3, times), "SILVER MEDAL · 0.6 seconds faster for GOLD");
    assert.equal(medalLine(47.8, times), "BRONZE MEDAL · 1 second faster for SILVER");
    assert.equal(medalLine(58.55, times), "2.3 seconds faster for BRONZE");
  });
});
