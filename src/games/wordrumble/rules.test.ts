import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { Rng } from "../../core/rng.ts";
import { matchPattern, readWords } from "../crossword/lookup.ts";
import { DENIED } from "./denied.ts";
import { parseAttempt } from "./progress.ts";
import { goodShake, hash, points, seedForDay, shake, solve, total, touching } from "./rules.ts";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const words = readWords(read("../../../public/crossword-words.txt"));
const deny = ["word-voltage/data/bonus-deny.txt", "word-rumble-deny.txt"]
  .map((path) => read(`../../../scripts/${path}`)).join("\n")
  .split(/\r?\n/).filter((line) => !line.startsWith("#")).flatMap((line) => line.split(/\s+/)).filter(Boolean);

describe("word rumble", () => {
  it("has a word list in the order the solver needs", () => {
    for (let i = 1; i < words.length; i += 1) if (words[i - 1]! >= words[i]!) assert.fail(`${words[i - 1]} before ${words[i]}`);
  });

  it("reads the word list whichever way the lines end", () => {
    assert.deepEqual(readWords("cat\r\ncot\r\n"), ["cat", "cot"]);
    assert.ok(matchPattern(words, "c?t").includes("cat"));
  });

  it("finds words through touching cubes, corners too, never one twice", () => {
    const board = [..."catsxxxxxxxxxxxx"];
    const found = solve(board, words);
    assert.ok(found.has("cat") && found.has("act") === false);
    assert.deepEqual(found.get("cats"), [0, 1, 2, 3]);
    assert.ok(!found.has("tat"));
    assert.ok(touching(0, 5, 4) && touching(5, 0, 4) && !touching(3, 4, 4) && !touching(0, 2, 4));
  });

  it("agrees with checking every word the slow way", () => {
    const board = shake(new Rng(7), 4);
    const spells = (word: string, at = 0, last = -1, used: number[] = []): boolean =>
      at === word.length ||
      board.some((face, i) => !used.includes(i) && (last < 0 || touching(last, i, 4)) && word.startsWith(face, at) &&
        spells(word, at + face.length, i, [...used, i]));
    const letters = new Set(board.join(""));
    const slow = words.filter((w) => w.length >= 3 && [...w].every((c) => letters.has(c)) && !deny.includes(w) && spells(w));
    assert.deepEqual([...solve(board, words).keys()].sort(), slow);
  });

  it("treats QU as one cube and two letters", () => {
    const found = solve(["qu", "i", "t", "e", ..."xxxxxxxxxxxx"], words);
    assert.deepEqual(found.get("quite"), [0, 1, 2, 3]);
    assert.equal(points("quite"), 2);
  });

  it("scores the classic way", () => {
    assert.deepEqual(["at", "cat", "cats", "chair", "garden", "gardens", "gardener"].map(points), [0, 1, 1, 2, 3, 5, 11]);
    assert.equal(total(["cat", "chair"]), 3);
  });

  it("leaves out exactly the words the arcade leaves out", () => {
    assert.deepEqual([...DENIED].sort(), [...new Set(deny.map(hash))].sort(), "run node scripts/word-rumble-denied.mjs");
    const blocked = new Set(DENIED);
    assert.deepEqual(words.filter((w) => blocked.has(hash(w)) && !deny.includes(w)), []);
  });

  it("gives everyone the same good tray for a day, and a new one the next", () => {
    const seen = new Set<string>();
    for (let day = 20811; day < 20841; day += 1) {
      const { board, answers } = goodShake(seedForDay(day), 4, words);
      assert.ok(answers.size >= 90, `day ${day} has ${answers.size}`);
      seen.add(board.join());
    }
    assert.equal(seen.size, 30);
    assert.deepEqual(goodShake(5, 4, words).board, goodShake(5, 4, words).board);
    assert.equal(goodShake(5, 5, words).board.length, 25);
  });

  it("only comes back to a tray that was really today's", () => {
    const good = { date: "2026-12-24", board: [..."abcdefghijklmnop"], left: 90, found: ["fin", "fin"] };
    assert.deepEqual(parseAttempt(good, "2026-12-24")?.found, ["fin"]);
    assert.equal(parseAttempt(good, "2026-12-25"), null);
    assert.equal(parseAttempt({ ...good, board: ["a"] }, "2026-12-24"), null);
    assert.equal(parseAttempt("nonsense", "2026-12-24"), null);
  });
});
