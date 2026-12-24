import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Rng } from "../../core/rng.ts";
import { closest, CrowdCount, GreenLight, MiniDeck, MINIS, OddOneOut, SantaSnap, SecretClock, TapStorm, type Mini } from "./rules.ts";

const run = (mini: Mini, seconds: number) => {
  for (let i = 0; i < seconds * 60 && !mini.over; i += 1) mini.tick(1 / 60);
};
const until = (mini: Mini, player: number, big: string) => {
  for (let i = 0; i < 60 * 25 && mini.face(player).big !== big; i += 1) mini.tick(1 / 60);
  assert.equal(mini.face(player).big, big);
};

describe("corner clash", () => {
  it("ends every game by itself when nobody taps, with nobody winning", () => {
    for (const Game of MINIS) for (let seed = 0; seed < 40; seed += 1) {
      const mini = new Game(4, new Rng(seed));
      run(mini, 26);
      assert.ok(mini.over, mini.title);
      assert.deepEqual(mini.winners, [], mini.title);
    }
  });

  it("gives green light to the first tap after green", () => {
    const mini = new GreenLight(3, new Rng(1));
    mini.tap(0);
    until(mini, 1, "TAP!");
    mini.tap(0);
    assert.equal(mini.over, false, "an early tapper is out");
    mini.tap(2);
    mini.tap(1);
    assert.deepEqual(mini.winners, [2]);
  });

  it("gives it to the last one keeping still", () => {
    const mini = new GreenLight(2, new Rng(1));
    mini.tap(0);
    assert.deepEqual(mini.winners, [1]);
  });

  it("shares tap storm on a tie", () => {
    const mini = new TapStorm(3, new Rng(1));
    for (const player of [0, 0, 1, 2, 2]) mini.tap(player);
    run(mini, 6);
    assert.deepEqual(mini.winners, [0, 2]);
  });

  it("gives the secret clock to the closest", () => {
    const mini = new SecretClock(2, new Rng(3));
    mini.tap(0);
    run(mini, 3);
    mini.tap(0);
    run(mini, mini.target - 3);
    mini.tap(1);
    run(mini, 1);
    assert.deepEqual(mini.winners, [1]);
  });

  it("counts what it says it counts", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const mini = new CrowdCount(2, new Rng(seed));
      assert.equal(mini.face(0).big.split(" ").filter((thing) => thing === mini.thing).length, mini.count);
      mini.tap(1);
      run(mini, 4);
      for (let i = 0; i < mini.count; i += 1) mini.tap(0);
      run(mini, 6);
      assert.deepEqual(mini.winners, [0], "a tap while looking doesn't count");
    }
  });

  it("has exactly one odd one out, and a wrong tap locks you out", () => {
    const mini = new OddOneOut(2, new Rng(5));
    const options = mini.face(0).options!;
    const odd = options.findIndex((thing) => options.filter((other) => other === thing).length === 1);
    mini.tap(0, (odd + 1) % 4);
    mini.tap(0, odd);
    assert.equal(mini.over, false);
    run(mini, 2);
    mini.tap(0, odd);
    assert.deepEqual(mini.winners, [0]);
  });

  it("snaps only on Santa", () => {
    const mini = new SantaSnap(3, new Rng(2));
    mini.tap(0);
    until(mini, 1, "🎅");
    mini.tap(0);
    mini.tap(1);
    assert.deepEqual(mini.winners, [1]);
  });

  it("deals all six before a repeat, never two alike in a row", () => {
    for (let seed = 0; seed < 30; seed += 1) {
      const deck = new MiniDeck(new Rng(seed));
      const titles = Array.from({ length: 24 }, () => deck.next(2).title);
      assert.equal(new Set(titles.slice(0, 6)).size, 6);
      titles.forEach((title, i) => assert.notEqual(title, titles[i + 1]));
    }
  });

  it("finds the closest, ties and all", () => {
    assert.deepEqual(closest([4, 6, null], 5), [0, 1]);
    assert.deepEqual(closest([null, null], 5), []);
  });
});
