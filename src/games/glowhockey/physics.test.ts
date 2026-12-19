import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { body, stepPuck, speed, MAX_PUCK, R, W, H, GOAL_L, SHOTS, checkBank, clampTarget, moveMallet, SUBSTEP } from "./physics.ts";

describe("Glow Hockey physics", () => {
  it("requires the whole puck across the open goal plane and awards the correct side", () => {
    const p = body(W / 2, -R + 1, 0, -50);
    assert.equal(stepPuck(p).some(e => e.kind === "goal"), false);
    p.y = -R + 0.1;
    assert.deepEqual(stepPuck(p).find(e => e.kind === "goal"), { kind: "goal", scorer: 1 });
    const q = body(W / 2, H + R - 0.1, 0, 100);
    assert.deepEqual(stepPuck(q).find(e => e.kind === "goal"), { kind: "goal", scorer: 0 });
  });
  it("keeps a fast puck in play on the end wall or post", () => {
    const p = body(70, R + 1, 0, -MAX_PUCK);
    assert.ok(stepPuck(p).some(e => e.kind === "end"));
    assert.ok(p.vy > 0);
    const q = body(GOAL_L, R + 1, 0, -MAX_PUCK);
    const events = stepPuck(q);
    assert.ok(events.some(e => e.kind === "post"));
    assert.ok(!events.some(e => e.kind === "goal"));
  });
  it("clamps and speeds limits moving mallets; puck velocity stays bounded", () => {
    const m = body(W / 2, H - 30);
    const t = clampTarget({ x: -100, y: 0 }, 1);
    assert.equal(t.x, 25); assert.equal(t.y, H / 2 + 25);
    moveMallet(m, t, 1, 380, SUBSTEP);
    assert.ok(speed(m) <= 380.00001);
    const p = body(W / 2, 250, 9000, -9000);
    stepPuck(p); assert.ok(speed(p) <= MAX_PUCK);
  });
  it("deflects a puck off a moving mallet", () => {
    const m = body(160, 350, 0, -650);
    const p = body(160, 316);
    assert.ok(stepPuck(p, [null, m]).some(e => e.kind === "strike"));
    assert.ok(p.vy < -900);
    assert.ok(speed(p) <= MAX_PUCK);
  });
  for (const shot of SHOTS) {
    it(`sample launch makes ${shot.id} through the shipped collider`, () => {
      const p = body(shot.puck.x, shot.puck.y, shot.sample.x, shot.sample.y);
      const state = { contacts: 0, valid: false };
      let result: string | null = null;
      for (let t = 0; t < 8 && !result; t += SUBSTEP) {
        for (const event of stepPuck(p)) { result = checkBank(state, shot, event); if (result) break; }
      }
      assert.equal(result, "Made!");
    });
    it(`a real mallet swipe from the authored starting position makes ${shot.id}`, () => {
      const p = body(shot.puck.x, shot.puck.y);
      const m = body(shot.mallet.x, shot.mallet.y);
      const mag = Math.hypot(shot.sample.x, shot.sample.y);
      const target = { x: shot.puck.x + shot.sample.x / mag * 50, y: shot.puck.y + shot.sample.y / mag * 50 };
      let committed = false, result: string | null = null;
      const state = { contacts: 0, valid: false };
      for (let t = 0; t < 8 && !result; t += SUBSTEP) {
        if (!committed) moveMallet(m, target, 1, 565, SUBSTEP);
        for (const event of stepPuck(p, [null, committed ? null : m])) {
          if (event.kind === "strike" && event.speed >= 95) committed = true;
          if (committed) { result = checkBank(state, shot, event); if (result) break; }
        }
      }
      assert.ok(committed);
      assert.equal(result, "Made!");
    });
  }
  it("rejects a direct goal, wrong rail, extra wall and near goal", () => {
    const shot = SHOTS[0]!;
    assert.notEqual(checkBank({ contacts: 0, valid: false }, shot, { kind: "goal", scorer: 1 }), "Made!");
    assert.notEqual(checkBank({ contacts: 0, valid: false }, shot, { kind: "rail", side: "right", y: shot.lo }), null);
    assert.notEqual(checkBank({ contacts: 1, valid: true }, shot, { kind: "end" }), null);
    assert.notEqual(checkBank({ contacts: 1, valid: true }, shot, { kind: "goal", scorer: 0 }), "Made!");
  });
});
