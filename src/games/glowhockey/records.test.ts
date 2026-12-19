import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bankKey, loadRecords, recordBank, recordMatch, type Records } from "./records.ts";

function fresh(): Records {
  return {
    standard: { wins: 0, losses: 0, streak: 0, best: 0 },
    expert: { wins: 0, losses: 0, streak: 0, best: 0 },
    bank: {},
  };
}
describe("Glow Hockey local records", () => {
  it("keeps Classic difficulty records separate and resets the current streak after a loss", () => {
    const r = fresh();
    recordMatch(r, "standard", true);
    recordMatch(r, "standard", true);
    recordMatch(r, "standard", false);
    assert.deepEqual(r.standard, { wins: 2, losses: 1, streak: 0, best: 2 });
    assert.deepEqual(r.expert, fresh().expert);
  });
  it("separates guided and unguided Bank Shots and never reduces a best", () => {
    const r = fresh();
    recordBank(r, true, 400);
    recordBank(r, false, 200);
    recordBank(r, true, 100);
    assert.equal(r.bank[bankKey(true)], 400);
    assert.equal(r.bank[bankKey(false)], 200);
  });
  it("still loads usable defaults when persistent storage is unavailable", () => {
    const r = loadRecords();
    assert.ok(r.standard.wins >= 0);
    assert.ok(r.expert.wins >= 0);
  });
});
