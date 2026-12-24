/** FAMILY FACE-OFF's rules, questions and links. Run with: npm test */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { packHash, readHash, sheetHash } from "./codec.ts";
import { BUILT_IN, cleanPack, cleanQuestion, copyOf, deal, MAX_ANSWER, MAX_ANSWERS, MAX_QUESTION, spreadPoints, type Question } from "./packs.ts";
import { qrCode } from "./qr.ts";
import * as r from "./rules.ts";

const q = (id: string, ...points: number[]): Question => ({
  id: `my-${id}`,
  text: `Question ${id}?`,
  answers: points.map((p, i) => ({ text: `Answer ${i + 1}`, points: p })),
});
const three = [q("a", 40, 30, 20), q("b", 50, 10), q("c", 60, 20)];
const all = BUILT_IN.flatMap((pack) => pack.questions);

describe("the packs that come with it", () => {
  it("has plenty", () => {
    assert.ok(BUILT_IN.length >= 8);
    for (const pack of BUILT_IN) assert.ok(pack.questions.length >= 12, `${pack.name} is short`);
  });
  it("is well formed", () => {
    for (const { id, text, answers } of all) {
      assert.match(text, /[.?]$/, `${id}: ${text}`);
      assert.ok(text.length <= MAX_QUESTION, `${id} is too long`);
      assert.ok(answers.length >= 5 && answers.length <= MAX_ANSWERS, `${id} has ${answers.length} answers`);
      const total = answers.reduce((sum, a) => sum + a.points, 0);
      assert.ok(total >= 90 && total <= 100, `${id} adds up to ${total}`);
      answers.forEach((a, i) => {
        assert.ok(a.text && a.text.length <= MAX_ANSWER && Number.isInteger(a.points) && a.points > 0, `${id}: ${a.text}`);
        if (i > 0) assert.ok(a.points <= answers[i - 1]!.points, `${id}: ${a.text} is out of order`);
      });
      assert.equal(new Set(answers.map((a) => a.text)).size, answers.length, `${id} repeats an answer`);
    }
    assert.equal(new Set(all.map((x) => x.text)).size, all.length, "a question is in twice");
  });
});

describe("a round", () => {
  it("goes to a team that clears the board", () => {
    let s = r.reveal(r.newGame(three), 1);
    assert.equal(s.phase, "faceoff");
    s = r.reveal(r.reveal(r.takeControl(s, 1), 0), 2);
    assert.deepEqual([s.phase, s.scores, s.wonBy], ["done", [0, 90], 1]);
  });
  it("costs nothing to miss in the face-off", () => assert.equal(r.strike(r.newGame(three)).strikes, 0));
  it("gives the other team a steal on three strikes", () => {
    let s = r.reveal(r.takeControl(r.newGame(three), 0), 0);
    s = r.strike(r.strike(r.strike(s)));
    assert.equal(s.phase, "steal");
    assert.deepEqual(r.reveal(s, 2).scores, [0, 60]);
    const missed = r.strike(s);
    assert.deepEqual([missed.scores, missed.wonBy], [[40, 0], 0]);
    // Turning over the rest is only for show.
    assert.deepEqual(r.reveal(missed, 1).scores, [40, 0]);
  });
  it("pays once for one answer", () => {
    const s = r.reveal(r.newGame(three), 0);
    assert.equal(r.reveal(s, 0), s);
    assert.equal(r.reveal(s, 9), s);
  });
  it("ends at once if the face-off cleared the board", () => {
    const s = r.takeControl(r.reveal(r.reveal(r.newGame([q("b", 50, 10)]), 0), 1), 0);
    assert.deepEqual([s.phase, s.scores], ["done", [60, 0]]);
  });
  it("doubles the last of three, and moves on only when it's won", () => {
    let s = r.newGame(three);
    assert.equal(r.nextRound(s), s);
    for (let i = 0; i < 3; i += 1) {
      s = r.takeControl(s, 0);
      s.shown.forEach((_, a) => (s = r.reveal(s, a)));
      if (i < 2) s = r.nextRound(s);
    }
    assert.deepEqual(s.scores, [90 + 60 + 160, 0]);
    assert.equal(r.nextRound(s), s);
    assert.equal(r.leader(s), 0);
    assert.deepEqual([0, 1, 2, 3, 4].map((i) => r.multiplier(i, 5)), [1, 1, 1, 2, 3]);
  });
});

describe("the lightning round", () => {
  it("adds up both players and won't take an answer twice", () => {
    let run = r.newLightning([q("a", 40, 30), q("b", 50, 10)]);
    run = r.lightningPick(r.lightningPick(run, 0), null);
    assert.ok(r.lightningDone(run));
    run = { ...run, player: 1 };
    assert.equal(r.lightningPick(run, 0), run);
    run = r.lightningPick(run, 1);
    run = r.lightningTimeUp(run);
    assert.deepEqual(run.picks, [[0, null], [1, null]]);
    assert.equal(r.lightningTotal(run), 70);
  });
});

describe("a host's own questions", () => {
  it("fills in points, sorts, and drops blanks", () => {
    const made = cleanQuestion({ text: "  Best  pet? ", answers: [{ text: "Dog" }, { text: " " }, { text: "Cat", points: "" }] });
    assert.equal(made?.text, "Best pet?");
    assert.deepEqual(made?.answers.map((a) => a.text), ["Dog", "Cat"]);
    assert.ok(made!.answers[0]!.points > made!.answers[1]!.points);
    assert.deepEqual(cleanQuestion({ text: "x?", answers: [{ text: "a", points: 5 }, { text: "b", points: 999 }] })?.answers.map((a) => a.points), [100, 5]);
    for (let n = 2; n <= 8; n += 1) assert.ok(Math.abs(spreadPoints(n).reduce((x, y) => x + y) - 100) <= 4);
  });
  it("turns away what isn't a question", () => {
    for (const bad of [null, 5, {}, { text: "Hi?" }, { text: "Hi?", answers: [{ text: "one" }] }, { text: "", answers: [{ text: "a" }, { text: "b" }] }, { text: "Hi?", answers: [null, null] }]) assert.equal(cleanQuestion(bad), null);
    assert.equal(cleanPack(null), null);
  });
  it("copies one of ours without touching it", () => {
    const copy = copyOf(BUILT_IN[0]!);
    assert.ok(copy.mine && copy.questions.length === BUILT_IN[0]!.questions.length);
    assert.notEqual(copy.questions[0]!.id, BUILT_IN[0]!.questions[0]!.id);
    assert.deepEqual(cleanPack(JSON.parse(JSON.stringify(copy))), copy);
  });
  it("deals fresh questions first and tops up the lightning round", () => {
    const mine = cleanPack({ name: "Us", questions: [q("a", 5, 4), q("b", 5, 4), q("c", 5, 4)] })!;
    const night = deal([mine], 2, 5, ["my-a"], Math.random);
    assert.ok(night.rounds.every((x) => x.id !== "my-a"));
    assert.equal(night.lightning.length, 5);
    assert.equal(night.lightning[0]!.id, "my-a");
    assert.equal(new Set([...night.rounds, ...night.lightning].map((x) => x.id)).size, 7);
    assert.equal(deal([mine], 5, 0, [], Math.random).rounds.length, 3);
  });
});

describe("links", () => {
  const own = cleanQuestion({ text: "Who's loudest? 🎉 Año", answers: [{ text: "Zoë", points: 60 }, { text: "Dad", points: 40 }] })!;
  it("carry an answer sheet, in order", () => {
    const opened = readHash(`https://x.test/?play=family-face-off${sheetHash({ rounds: [all[3]!, own], lightning: [all[9]!] })}`);
    assert.ok(opened?.kind === "sheet");
    assert.equal(opened.sheet.rounds[0], all[3]);
    assert.deepEqual(opened.sheet.rounds[1]!.answers, own.answers);
    assert.equal(opened.sheet.rounds[1]!.text, own.text);
    assert.equal(opened.sheet.lightning[0], all[9]);
  });
  it("carry a pack", () => {
    const opened = readHash(packHash({ ...copyOf(BUILT_IN[0]!), name: "Party" }));
    assert.ok(opened?.kind === "pack");
    assert.equal(opened.pack.name, "Party");
    assert.deepEqual(opened.pack.questions.map((x) => x.answers), BUILT_IN[0]!.questions.map((x) => x.answers));
  });
  it("say no to nonsense", () => {
    for (const bad of ["", "#sheet=", "#sheet=!!!", "#pack=e30", "#sheet=W10", `#sheet=${btoa('[["nope-1"],[]]')}`]) assert.equal(readHash(bad), null);
  });
});

describe("the QR code", () => {
  it("fits a whole night of our own questions, and gives up politely", () => {
    const hash = sheetHash({ rounds: all.slice(0, 7), lightning: all.slice(7, 12) });
    assert.ok(qrCode(`https://play.hyperdrive-arcade.workers.dev/?play=family-face-off${hash}`)!.length <= 73);
    assert.equal(qrCode("x".repeat(859)), null);
    assert.equal(qrCode("x".repeat(858))!.length, 97);
  });
});
