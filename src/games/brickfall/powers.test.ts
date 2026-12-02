/**
 * BRICK BLAST's power bricks (v0.54.0): bombs, bolts and stars, and the five
 * levels added on top.
 *
 * Run with: npm test
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  blastScore,
  clearScore,
  emptyBoard,
  emptyPowers,
  fullLines,
  GIFT_EVERY,
  levelForLines,
  LINES_PER_LEVEL,
  MAX_LEVEL,
  place,
  placePower,
  powerChance,
  powerUp,
  resolveClear,
  rotate,
  SHAPES,
  SIZE,
  type Board,
} from "./puzzle.ts";

function fillRow(board: Board, row: number, except: number[] = []) {
  for (let col = 0; col < SIZE; col += 1) if (!except.includes(col)) board[row]![col] = "I";
}

function fillAll(board: Board) {
  for (let row = 0; row < SIZE; row += 1) fillRow(board, row);
}

function sequence(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe("brick blast power bricks", () => {
  it("clears a line and nothing else when no power brick is in it", () => {
    const board = emptyBoard();
    const powers = emptyPowers();
    fillAll(board);
    powers[0]![0] = "bomb"; // not in row 4
    const result = resolveClear(board, powers, { rows: [4], cols: [] });
    assert.equal(result.gone.length, SIZE);
    assert.deepEqual(result.fired, []);
    assert.equal(result.extra, 0);
    assert.equal(powers[0]![0], "bomb");
  });

  it("a bomb in a cleared row also clears the three-by-three around it", () => {
    const board = emptyBoard();
    const powers = emptyPowers();
    fillAll(board);
    powers[4]![3] = "bomb";
    const result = resolveClear(board, powers, { rows: [4], cols: [] });
    // The row (8) plus the squares above and below the bomb (3 + 3).
    assert.equal(result.gone.length, SIZE + 6);
    assert.equal(result.extra, 6);
    assert.deepEqual(result.fired, [{ kind: "bomb", col: 3, row: 4 }]);
    for (const [c, r] of [[2, 3], [3, 3], [4, 3], [2, 5], [3, 5], [4, 5]] as const) assert.equal(board[r]![c], null);
    assert.equal(board[3]![5], "I");
  });

  it("a bolt clears its whole row and column, and only counts filled squares", () => {
    const board = emptyBoard();
    const powers = emptyPowers();
    fillRow(board, 2);
    board[6]![5] = "T";
    board[7]![5] = "T";
    powers[2]![5] = "bolt";
    const result = resolveClear(board, powers, { rows: [2], cols: [] });
    assert.equal(result.extra, 2);
    assert.equal(board[6]![5], null);
    assert.equal(board[7]![5], null);
  });

  it("chains: a bolt that reaches a bomb sets it off", () => {
    const board = emptyBoard();
    const powers = emptyPowers();
    fillAll(board);
    powers[0]![0] = "bolt";
    powers[6]![0] = "bomb";
    const result = resolveClear(board, powers, { rows: [0], cols: [] });
    assert.deepEqual(result.fired.map((f) => f.kind), ["bolt", "bomb"]);
    // Row 0, column 0, and the bomb's 3x3 at (0,6): rows 5-7, cols 0-1.
    assert.equal(board[5]![1], null);
    assert.equal(board[7]![1], null);
    assert.equal(board[4]![1], "I");
  });

  it("a star doubles the points and clears nothing extra", () => {
    const board = emptyBoard();
    const powers = emptyPowers();
    fillRow(board, 1);
    powers[1]![1] = "star";
    const result = resolveClear(board, powers, { rows: [1], cols: [] });
    assert.equal(result.stars, 1);
    assert.equal(result.extra, 0);
    assert.equal(blastScore(1, 1, 3, 0, 1), clearScore(1, 1, 3) * 2);
  });

  it("pays for extra squares, and caps stars at four times", () => {
    assert.equal(blastScore(1, 1, 2, 5, 0), clearScore(1, 1, 2) + 5 * 20 * 2);
    assert.equal(blastScore(1, 1, 1, 0, 5), clearScore(1, 1, 1) * 4);
    assert.equal(blastScore(0, 1, 1, 0, 0), 0);
  });

  it("empties the power grid wherever it clears", () => {
    const board = emptyBoard();
    const powers = emptyPowers();
    fillAll(board);
    powers[3]![3] = "bomb";
    powers[2]![2] = "star";
    resolveClear(board, powers, { rows: [3], cols: [] });
    assert.equal(powers[3]![3], null);
    assert.equal(powers[2]![2], null, "the star in the bomb's reach went with it");
  });

  it("settles the same way whatever order the lines come in", () => {
    const make = () => {
      const board = emptyBoard();
      const powers = emptyPowers();
      fillAll(board);
      powers[2]![2] = "bomb";
      powers[5]![5] = "bolt";
      return { board, powers };
    };
    const a = make();
    const b = make();
    const ra = resolveClear(a.board, a.powers, { rows: [2, 5], cols: [] });
    const rb = resolveClear(b.board, b.powers, { rows: [5, 2], cols: [] });
    assert.deepEqual(ra, rb);
    assert.deepEqual(a.board, b.board);
  });

  it("keeps a power brick on its square when the piece is turned and placed", () => {
    const ell = { ...SHAPES.find((s) => s.id === "ell-a")!, power: { at: 3, kind: "bomb" as const } };
    const turned = rotate(ell);
    assert.deepEqual(turned.power, ell.power);
    const board = emptyBoard();
    const powers = emptyPowers();
    place(board, turned, 2, 2);
    placePower(powers, turned, 2, 2);
    const [c, r] = turned.cells[3]!;
    assert.equal(powers[2 + r]![2 + c], "bomb");
    assert.equal(fullLines(board).rows.length, 0);
  });
});

describe("brick blast deals with power bricks", () => {
  it("gives at most one power brick a hand, on a real square of the piece", () => {
    const random = sequence(7);
    for (let i = 0; i < 500; i += 1) {
      const hand = powerUp([SHAPES[0]!, SHAPES[5]!, SHAPES[12]!], 1 + (i % MAX_LEVEL), random);
      const powered = hand.filter((s) => s.power);
      assert.ok(powered.length <= 1);
      for (const s of powered) assert.ok(s.power!.at >= 0 && s.power!.at < s.cells.length);
    }
  });

  it("deals one about a quarter of the time at first, never more than two in five", () => {
    const random = sequence(11);
    let withPower = 0;
    for (let i = 0; i < 4000; i += 1) {
      if (powerUp([SHAPES[3]!, SHAPES[4]!, SHAPES[9]!], 1, random).some((s) => s.power)) withPower += 1;
    }
    assert.ok(withPower > 4000 * 0.18 && withPower < 4000 * 0.27, String(withPower));
    assert.ok(powerChance(MAX_LEVEL) <= 0.4);
    assert.ok(powerChance(MAX_LEVEL) > powerChance(1));
  });

  it("always deals one when it's a gift", () => {
    const random = sequence(3);
    for (let i = 0; i < 100; i += 1) {
      assert.ok(powerUp([SHAPES[0]!, SHAPES[1]!, SHAPES[2]!], 1, random, true).some((s) => s.power));
    }
  });
});

describe("brick blast levels", () => {
  it("goes to level 30, five more than before, with a gift every fifth", () => {
    assert.equal(MAX_LEVEL, 30);
    assert.equal(levelForLines(29 * LINES_PER_LEVEL), 30);
    assert.equal(levelForLines(29 * LINES_PER_LEVEL - 1), 29);
    assert.equal(GIFT_EVERY, 5);
  });
});
