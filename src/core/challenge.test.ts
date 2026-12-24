import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { challengeLink, challengeText, isExpired, judge, readChallenge } from "./challenge.ts";

const read = (link: string) => readChallenge(new URL(link).searchParams);

describe("beat my score", () => {
  it("survives the trip through a link", () => {
    for (const sent of [
      { gameId: "brickfall", score: 4200, by: "JGB" },
      { gameId: "snake", score: 7, by: "", boardId: "classic" },
    ]) assert.deepEqual(read(challengeLink(sent, "https://a.test")), sent);
  });

  it("ignores links that make no sense", () => {
    for (const query of ["play=snake", "play=snake&beat=0", "play=snake&beat=-4", "play=snake&beat=1e9", "beat=40", "play=<b>&beat=4"])
      assert.equal(read(`https://a.test/?${query}`), null, query);
  });

  it("cleans the sender's initials", () => {
    assert.equal(read("https://a.test/?play=snake&beat=4&by=%3Cb%3Ejgb")?.by, "BJG");
  });

  it("judges only a run on the same board", () => {
    const dare = { gameId: "snake", score: 100, by: "JGB" };
    assert.equal(judge(dare, 101), "beat");
    assert.equal(judge(dare, 100), "tied");
    assert.equal(judge(dare, 99), "short");
    assert.equal(judge(dare, 500, "classic"), "other-board");
  });

  it("lets a daily challenge run out with its day", () => {
    const dare = { gameId: "plasma-sort", score: 100, by: "JGB", boardId: "daily-2026-12-24" };
    assert.equal(isExpired(dare, "2026-12-24"), false);
    assert.equal(isExpired(dare, "2026-12-25"), true);
    assert.equal(isExpired({ ...dare, boardId: "classic" }, "2026-12-25"), false);
  });

  it("puts the link on its own line", () => {
    const text = challengeText({ gameId: "snake", score: 1234, by: "JGB" }, "SNAKE", "https://a.test");
    assert.match(text, /1,234 in SNAKE\. Beat my score!\nhttps:\/\/a\.test\/\?play=snake&beat=1234&by=JGB$/);
  });
});
