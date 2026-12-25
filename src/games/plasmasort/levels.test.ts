/**
 * The level ladder and the weekly racks: the same on every phone, solvable,
 * and with a par that matches the racks people are given.
 *
 * Run with: npm test
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  LEVEL_COUNT,
  WEEKLY_COLOURS,
  coverBoard,
  isMystery,
  isUnlocked,
  levelColours,
  levelPuzzle,
  mondayKey,
  uncover,
  weeklyPuzzle,
} from "./levels.ts";
import { weekTotal, withSolve } from "./progress.ts";
import { isComplete, isSolved, pour } from "./puzzle.ts";

describe("the levels", () => {
  it("deals all hundred, each one different and none half done", () => {
    const seen = new Set<string>();
    for (let n = 1; n <= LEVEL_COUNT; n += 1) {
      const { board, par } = levelPuzzle(n);
      assert.equal(board.length, levelColours(n) + 2);
      assert.ok(par > 0 && !isSolved(board) && !board.some(isComplete), `level ${n}`);
      seen.add(JSON.stringify(board));
    }
    assert.equal(seen.size, LEVEL_COUNT);
  });

  it("only ever adds colors on the way up, from three to eight", () => {
    for (let n = 2; n <= LEVEL_COUNT; n += 1) assert.ok(levelColours(n) >= levelColours(n - 1));
    assert.equal(levelColours(1), 3);
    assert.equal(levelColours(LEVEL_COUNT), 8);
  });

  it("lets a stuck player skip on a little", () => {
    assert.ok(isUnlocked(1, 0) && isUnlocked(3, 0) && !isUnlocked(4, 0));
    assert.ok(isUnlocked(4, 1));
  });

  it("keeps the better solve: stars first, then time", () => {
    let r = withSolve({}, 5, { stars: 2, seconds: 40 });
    r = withSolve(r, 5, { stars: 3, seconds: 90 });
    r = withSolve(r, 5, { stars: 2, seconds: 10 });
    assert.deepEqual(r["5"], { stars: 3, seconds: 90 });
    assert.deepEqual(withSolve(r, 5, { stars: 3, seconds: 60 })["5"], { stars: 3, seconds: 60 });
  });
});

describe("mystery levels", () => {
  it("covers everything under the top color, and only on some levels", () => {
    assert.deepEqual(coverBoard([[1, 2, 3, 3], [], [2]]), [2, 0, 0]);
    assert.ok(isMystery(10) && isMystery(15) && !isMystery(5) && !isMystery(11));
  });

  it("uncovers what a pour exposes, and never covers it again", () => {
    const board = [[1, 2, 3], [], []];
    let covered = coverBoard(board);
    assert.deepEqual(covered, [2, 0, 0]);
    pour(board, 0, 1);
    covered = uncover(board, covered);
    assert.deepEqual(covered, [1, 0, 0]);
    board[0]!.push(board[1]!.pop()!);
    assert.deepEqual(uncover(board, covered), [1, 0, 0]);
  });
});

describe("the weekly triple", () => {
  it("starts on Monday and keeps its key until Sunday night", () => {
    assert.equal(mondayKey(new Date(2026, 11, 21, 0, 5)), "2026-12-21");
    assert.equal(mondayKey(new Date(2026, 11, 24, 12)), "2026-12-21");
    assert.equal(mondayKey(new Date(2026, 11, 27, 23, 55)), "2026-12-21");
    assert.equal(mondayKey(new Date(2027, 0, 1, 9)), "2026-12-28");
  });

  it("deals three growing racks, the same for everyone, new every week", () => {
    const all = new Set<string>();
    for (const week of ["2026-12-21", "2026-12-28", "2027-01-04", "2027-06-07"]) {
      WEEKLY_COLOURS.forEach((colours, rack) => {
        const a = weeklyPuzzle(week, rack);
        assert.deepEqual(a, weeklyPuzzle(week, rack));
        assert.equal(a.board.length, colours + 2);
        all.add(JSON.stringify(a.board));
      });
    }
    assert.equal(all.size, 12);
  });

  it("adds the racks up", () => {
    const r = (score: number) => ({ score, pours: 20, par: 20, seconds: 60 });
    assert.equal(weekTotal([r(1200), r(1150), r(1000)]), 3350);
  });
});
