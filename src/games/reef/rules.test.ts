/**
 * The Reef's movement rules: the ones that are easy to get
 * subtly wrong and hard to see: who touches whom, and turning around.
 *
 * Run with: npm test
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DEN_TILE, Maze, MAZES } from "./maze.ts";
import { TOUCH, PLAYER_SPEED, difficulty, gap, mazeFor, turnAround, type Mover } from "./rules.ts";

const at = (col: number, row: number, dir: Mover["dir"], offset = 0): Mover => ({ col, row, dir, offset });

describe("touching", () => {
  it("goes by where they're drawn, not by tile number", () => {
    // Same tile, but Riley is nearly a whole tile ahead of the one behind.
    assert.ok(gap(at(5, 5, "right", 0.9), at(5, 5, "right", 0)) > TOUCH);
    // Different tiles, meeting in the middle.
    assert.ok(gap(at(5, 5, "right", 0.5), at(6, 5, "left", 0.5)) < 0.01);
  });

  it("reaches across the tunnel", () => {
    assert.ok(gap(at(18, 9, "right", 0.8), at(0, 9, "left", 0)) < TOUCH);
  });
});

describe("turning around", () => {
  it("doesn't move her, and undoes itself", () => {
    const maze = new Maze();
    const m = at(18, 9, "right", 0.3);
    turnAround(m, (c) => maze.wrapCol(c));
    assert.deepEqual({ ...m, offset: 0.7 }, at(0, 9, "left", 0.7));
    assert.ok(Math.abs(m.offset - 0.7) < 1e-9);
    turnAround(m, (c) => maze.wrapCol(c));
    assert.equal(m.col, 18);
    assert.ok(Math.abs(m.offset - 0.3) < 1e-9);
  });
});

describe("the levels", () => {
  it("never let a jellyfish outswim Riley", () => {
    for (let level = 1; level < 60; level += 1) {
      const d = difficulty(level);
      assert.ok(d.jellySpeed < PLAYER_SPEED && d.frightened >= 3 && d.denWait > 0);
    }
  });

  it("take turns through every reef", () => {
    assert.deepEqual([1, 2, 3, 4, 5].map(mazeFor), [0, 1, 2, 3, 0]);
  });
});

describe("the way home", () => {
  MAZES.forEach(({ name }, index) => {
    it(`gets to the den from anywhere in ${name}`, () => {
      const maze = new Maze(index);
      const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
      maze.forEachItem((col, row) => {
        let c = col;
        let r = row;
        let steps = 0;
        while ((c !== DEN_TILE.col || r !== DEN_TILE.row) && steps < 80) {
          const dir = maze.wayHome(c, r);
          assert.ok(dir, `lost at ${c},${r}`);
          c = maze.wrapCol(c + step[dir][0]);
          r += step[dir][1];
          steps += 1;
        }
        assert.ok(steps < 80, `never home from ${col},${row}`);
      });
    });
  });
});
