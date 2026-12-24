import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deal, hintFor, PACKS } from "./deck.ts";

const all = PACKS.flatMap((pack) => pack.puzzles);

describe("emoji party", () => {
  it("has no puzzle or answer twice, and enough in each pack for two games", () => {
    assert.equal(new Set(all.map((p) => p.answer)).size, all.length);
    assert.equal(new Set(all.map((p) => p.emoji)).size, all.length);
    for (const pack of PACKS) assert.ok(pack.puzzles.length >= 20, `${pack.id} has ${pack.puzzles.length}`);
  });
  it("hints with first letters only", () => {
    assert.equal(hintFor("Red-Nosed Elf").replace(/\s/g, ""), "R__-_____E__");
    assert.equal(hintFor("E.T.").replace(/\s/g, ""), "E._.");
  });
  it("deals fresh puzzles before ones already seen, oldest first", () => {
    const pack = PACKS[0]!;
    const seen = pack.puzzles.slice(0, pack.puzzles.length - 4).map((p) => p.answer);
    const dealt = deal([pack.id], seen, 5, Math.random).map((p) => p.answer);
    for (const fresh of pack.puzzles.slice(-4)) assert.ok(dealt.includes(fresh.answer));
    assert.ok(dealt.includes(seen[0]!));
    assert.equal(new Set(dealt).size, 5);
  });
});
