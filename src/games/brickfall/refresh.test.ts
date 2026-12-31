/**
 * BRICK BLAST's v0.74.0 parts that can be quietly wrong: the snap that decides
 * where a drop goes, the save that has to bring back exactly the game that was
 * left, the worlds' order, and a tune that has to stay in tune with itself.
 *
 * Run with: npm test
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { Rng } from "../../core/rng.ts";
import { faceCell } from "./blastart.ts";
import {
  ARRANGEMENTS,
  chordNote,
  CHORDS,
  comboNote,
  cuesAt,
  LOOP_STEPS,
  MELODY,
  scaleNote,
  STEPS_PER_BAR,
} from "./blastmusic.ts";
import { packRun, unpackRun, type SavedRun } from "./blastsave.ts";
import { LINES_PER_WORLD, worldAt, WORLDS, worldStep } from "./blastworlds.ts";
import { PIECE_KINDS } from "./pieces.ts";
import {
  anyMoves,
  bestMove,
  canPlace,
  deal,
  emptyBoard,
  emptyPowers,
  fullLines,
  nearestFit,
  place,
  placePower,
  powerUp,
  resolveClear,
  rotate,
  SHAPES,
  SIZE,
  type Shape,
} from "./puzzle.ts";

const shape = (id: string): Shape => SHAPES.find((s) => s.id === id)!;

describe("the magnet", () => {
  it("takes the nearest square when it fits, as before", () => {
    const board = emptyBoard();
    assert.deepEqual(nearestFit(board, shape("dot"), 3.3, 4.4), { col: 3, row: 4 });
    assert.deepEqual(nearestFit(board, shape("dot"), 3.7, 4.6), { col: 4, row: 5 });
  });

  it("slides into the one gap beside it, and no further than a square", () => {
    const board = emptyBoard();
    for (let col = 0; col < SIZE; col += 1) for (let row = 0; row < SIZE; row += 1) board[row]![col] = "I";
    board[5]![3] = null;
    assert.deepEqual(nearestFit(board, shape("dot"), 3.8, 5), { col: 3, row: 5 }, "nearest is 4, which is taken");
    assert.equal(nearestFit(board, shape("dot"), 4.1, 5), null);
    assert.equal(nearestFit(board, shape("dot"), 3.8, 5.8), null, "off by nearly a square both ways");
  });

  it("only ever answers with somewhere the piece can go", () => {
    const rng = new Rng(7);
    for (let i = 0; i < 4000; i += 1) {
      const board = emptyBoard().map((line) => line.map(() => (rng.next() < 0.45 ? ("O" as const) : null)));
      const piece = SHAPES[Math.floor(rng.next() * SHAPES.length)]!;
      const x = rng.next() * 12 - 2;
      const y = rng.next() * 12 - 2;
      const spot = nearestFit(board, piece, x, y);
      if (spot) assert.ok(canPlace(board, piece, spot.col, spot.row));
      else assert.ok(!canPlace(board, piece, Math.round(x), Math.round(y)), "refused the nearest square though it fits");
    }
  });
});

describe("a saved game", () => {
  /** Play a real game for a while, saving after every piece. */
  function played(seed: number, pieces: number): SavedRun[] {
    const rng = new Rng(seed);
    const random = () => rng.next();
    const board = emptyBoard();
    const powers = emptyPowers();
    let tray: Array<Shape | null> = powerUp(deal(board, 1, random), 1, random, true);
    const out: SavedRun[] = [];
    let lines = 0;
    for (let i = 0; i < pieces; i += 1) {
      const move = bestMove(board, tray);
      if (!move) break;
      place(board, move.shape, move.col, move.row);
      placePower(powers, move.shape, move.col, move.row);
      tray[move.slot] = null;
      const full = fullLines(board);
      lines += full.rows.length + full.cols.length;
      if (full.rows.length + full.cols.length > 0) resolveClear(board, powers, full);
      if (tray.every((p) => !p)) tray = powerUp(deal(board, 1, random), 1, random, true);
      // Turned in the tray, which has to survive too.
      tray = tray.map((p) => (p && random() < 0.5 ? rotate(p) : p));
      if (!anyMoves(board, tray)) break;
      out.push(
        structuredClone({
          board, powers, tray, lines, combo: i % 4, sinceClear: i % 3, giftNext: i % 5 === 0,
          score: i * 137, ms: i * 1500, bestCombo: 4, bestLines: 2,
        }),
      );
    }
    return out;
  }

  it("comes back exactly as it was, all the way through real games", () => {
    let checked = 0;
    for (let seed = 1; seed <= 12; seed += 1) {
      for (const run of played(seed, 60)) {
        assert.deepEqual(unpackRun(packRun(run)), run);
        checked += 1;
      }
    }
    assert.ok(checked > 200, `only ${checked} positions`);
  });

  it("is dropped, not half-believed, when anything about it is off", () => {
    const run = played(3, 8).at(-1)!;
    const good = JSON.parse(packRun(run)) as Record<string, unknown>;
    assert.ok(unpackRun(JSON.stringify(good)));
    const bad: Array<Record<string, unknown>> = [
      { ...good, v: 2 },
      { ...good, board: "IIII" },
      { ...good, board: String(good.board).replace(/./, "?") },
      { ...good, board: Array(SIZE).fill("IIIIIIII").join("/") },
      { ...good, powers: Array(SIZE).fill("bbbbbbbb").join("/") },
      { ...good, tray: [["dot", 0]] },
      { ...good, tray: [["nope", 0], null, null] },
      { ...good, tray: [["dot", 9], null, null] },
      { ...good, tray: [["dot", 0, 4, "bomb"], null, null] },
      { ...good, tray: [null, null, null] },
      { ...good, score: -5 },
      { ...good, lines: 1.5 },
      { ...good, ms: "ages" },
    ];
    for (const save of bad) assert.equal(unpackRun(JSON.stringify(save)), null, JSON.stringify(save).slice(0, 90));
    assert.equal(unpackRun("{half a sa"), null);
    assert.equal(unpackRun("null"), null);
    assert.equal(unpackRun(null), null);
  });
});

describe("the worlds", () => {
  it("open every eighteen lines and come round again after the last", () => {
    assert.equal(worldAt(0), WORLDS[0]);
    assert.equal(worldAt(LINES_PER_WORLD - 1), WORLDS[0]);
    assert.equal(worldAt(LINES_PER_WORLD), WORLDS[1]);
    assert.equal(worldAt(LINES_PER_WORLD * WORLDS.length), WORLDS[0]);
    assert.equal(worldStep(LINES_PER_WORLD * 9), 9);
  });

  it("mix loud and quiet: neighbors never share a key, a speed or a kind of drift", () => {
    WORLDS.forEach((world, i) => {
      const next = (i + 1) % WORLDS.length;
      assert.notEqual(world.drift, WORLDS[next]!.drift, world.name);
      assert.notEqual(ARRANGEMENTS[i]!.root, ARRANGEMENTS[next]!.root, world.name);
      assert.ok(Math.abs(ARRANGEMENTS[i]!.bpm - ARRANGEMENTS[next]!.bpm) >= 4, world.name);
    });
  });

  it("each have a name, a tune, and a different color for every kind of piece", () => {
    assert.equal(ARRANGEMENTS.length, WORLDS.length);
    assert.equal(new Set(WORLDS.map((w) => w.name)).size, WORLDS.length);
    assert.equal(new Set(WORLDS.map((w) => w.finish)).size, WORLDS.length);
    for (const world of WORLDS) {
      assert.equal(new Set(PIECE_KINDS.map((k) => world.tones[k])).size, PIECE_KINDS.length, world.name);
      for (const k of PIECE_KINDS) assert.match(world.tones[k], /^#[0-9a-f]{6}$/, world.name);
    }
  });
});

describe("a piece's face", () => {
  it("goes on one of its own squares, and never on the power brick", () => {
    for (const s of SHAPES) {
      assert.ok(faceCell(s) >= 0 && faceCell(s) < s.cells.length, s.id);
      for (let at = 0; at < s.cells.length; at += 1) {
        const face = faceCell({ ...s, power: { at, kind: "star" } });
        if (s.cells.length === 1) assert.equal(face, -1);
        else assert.ok(face >= 0 && face !== at, `${s.id} with a star at ${at}`);
      }
    }
  });
});

describe("the tune", () => {
  it("fits its bars: no note runs into the next, or over the end", () => {
    assert.equal(MELODY.length, CHORDS.length);
    MELODY.forEach((bar, i) => {
      let free = 0;
      for (const [at, , length] of bar) {
        assert.ok(at >= free, `bar ${i + 1}: the note at ${at} starts before the last one ends`);
        free = at + length;
      }
      assert.ok(free <= STEPS_PER_BAR, `bar ${i + 1} is too long`);
    });
  });

  it("lands on a note of the chord on the first beat of nearly every bar", () => {
    const off = MELODY.filter((bar, i) => {
      const first = bar[0]!;
      const above = (((first[1] - CHORDS[i]!) % 7) + 7) % 7;
      return first[0] === 0 && ![0, 2, 4].includes(above);
    });
    assert.ok(off.length <= 2, `${off.length} bars start on a note outside the chord`);
  });

  it("stays in each world's own scale, and within what a phone can play", () => {
    for (const a of ARRANGEMENTS) {
      const inScale = (midi: number) => a.scale.includes((((midi - a.root) % 12) + 12) % 12);
      for (let step = 0; step < LOOP_STEPS; step += 1) {
        for (const cue of cuesAt(a, step, 6)) {
          for (const note of cue.notes) {
            assert.ok(inScale(note), `${cue.part} plays ${note} at ${step}`);
            assert.ok(note >= 28 && note <= 104, `${cue.part} plays ${note}`);
          }
        }
      }
      assert.ok(inScale(chordNote(a, 40, 4)));
    }
  });

  it("climbs with the combo, then holds at the top", () => {
    const a = ARRANGEMENTS[0]!;
    for (let combo = 1; combo < 14; combo += 1) {
      assert.ok(comboNote(a, combo + 1, 0) > comboNote(a, combo, 0), `combo ${combo}`);
      assert.ok(comboNote(a, combo, 1) > comboNote(a, combo, 0));
    }
    assert.equal(comboNote(a, 40, 0), comboNote(a, 14, 0));
    assert.equal(comboNote(a, 1, 0), scaleNote(a, 0));
  });

  it("brings the band in as the combo grows, and sends it home after", () => {
    const parts = (heat: number) => {
      const seen = new Set<string>();
      for (let step = 0; step < STEPS_PER_BAR; step += 1) for (const c of cuesAt(ARRANGEMENTS[0]!, step, heat)) seen.add(c.part);
      return seen;
    };
    assert.ok(!parts(1).has("shaker"));
    assert.ok(parts(2).has("shaker") && !parts(2).has("kick"));
    assert.ok(parts(3).has("kick") && parts(3).has("snap") && !parts(3).has("run"));
    assert.ok(parts(5).has("run"));
    assert.ok(!parts(0).has("kick"));
  });
});
