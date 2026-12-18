import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  EXISTING,
  daysBetween,
  installKind,
  isNewcomer,
  suggestGames,
  triedCount,
} from "./welcome.ts";

describe("isNewcomer", () => {
  it("is true on the first day, before any game", () => {
    assert.equal(isNewcomer("2026-10-29", "2026-10-29", {}), true);
  });

  it("is never true for a phone that had the arcade already", () => {
    assert.equal(isNewcomer(EXISTING, "2026-10-29", {}), false);
  });

  it("ends after a week", () => {
    assert.equal(isNewcomer("2026-10-22", "2026-10-28", {}), true);
    assert.equal(isNewcomer("2026-10-22", "2026-10-29", {}), false);
  });

  it("ends once three different cabinets have been opened", () => {
    assert.equal(isNewcomer("2026-10-29", "2026-10-29", { a: 4, b: 1 }), true);
    assert.equal(isNewcomer("2026-10-29", "2026-10-29", { a: 1, b: 1, c: 1 }), false);
  });

  it("ignores a clock set backwards and anything that isn't a day", () => {
    assert.equal(isNewcomer("2026-10-29", "2026-10-20", {}), false);
    assert.equal(isNewcomer("", "2026-10-29", {}), false);
  });
});

describe("daysBetween and triedCount", () => {
  it("counts across a month end", () => {
    assert.equal(daysBetween("2026-10-30", "2026-11-02"), 3);
  });

  it("counts only cabinets actually opened", () => {
    assert.equal(triedCount({ a: 2, b: 0, c: 1 }), 2);
  });
});

describe("suggestGames", () => {
  const games = [
    { id: "plasma-sort" },
    { id: "letter-lock" },
    { id: "word-finder" },
    { id: "black-disc" },
    { id: "word-voltage", beta: true },
    { id: "snake" },
    { id: "starfighter" },
  ];

  it("follows the arcade order and skips what has been played", () => {
    assert.deepEqual(
      suggestGames(games, { "plasma-sort": 1 }, "plasma-sort").map((g) => g.id),
      ["letter-lock", "snake"],
    );
  });

  it("never suggests the helper, the party game, BETA, or the game just played", () => {
    const ids = suggestGames(games, {}, "letter-lock", 10).map((g) => g.id);
    assert.deepEqual(ids, ["plasma-sort", "snake", "starfighter"]);
  });

  it("returns fewer, not repeats, when little is left", () => {
    const played = { "plasma-sort": 1, "letter-lock": 1, snake: 1 };
    assert.deepEqual(suggestGames(games, played, null).map((g) => g.id), ["starfighter"]);
  });
});

describe("installKind", () => {
  const IPHONE_SAFARI =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
  const IPHONE_CHROME =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1";
  const ANDROID_CHROME =
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  const ANDROID_FIREFOX = "Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0";
  const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  const base = { userAgent: IPHONE_SAFARI, standalone: false, canPrompt: false, ios: true };

  it("offers nothing once on the home screen", () => {
    assert.equal(installKind({ ...base, standalone: true }), null);
    assert.equal(installKind({ ...base, userAgent: ANDROID_CHROME, ios: false, canPrompt: true, standalone: true }), null);
  });

  it("spots Facebook's and Instagram's own browsers", () => {
    assert.equal(installKind({ ...base, userAgent: "Mozilla/5.0 (iPhone) [FBAN/FBIOS;FBAV/480.0]" }), "in-app");
    assert.equal(installKind({ ...base, userAgent: "Mozilla/5.0 Instagram 300.0" }), "in-app");
    assert.equal(installKind({ ...base, ios: false, userAgent: `${ANDROID_CHROME} [FB_IAB/FB4A;FBAV/480.0]` }), "in-app");
  });

  it("uses Android's own dialog when it has offered one", () => {
    assert.equal(installKind({ ...base, userAgent: ANDROID_CHROME, ios: false, canPrompt: true }), "prompt");
  });

  it("points to the browser menu on Android without that dialog", () => {
    assert.equal(installKind({ ...base, userAgent: ANDROID_CHROME, ios: false }), "android-menu");
    assert.equal(installKind({ ...base, userAgent: ANDROID_FIREFOX, ios: false }), "android-menu");
  });

  it("explains the Share menu on an iPhone, in Safari or another browser", () => {
    assert.equal(installKind(base), "ios-safari");
    assert.equal(installKind({ ...base, userAgent: IPHONE_CHROME }), "ios-other");
    assert.equal(installKind({ ...base, userAgent: IPHONE_SAFARI.replace("Version/18.1", "EdgiOS/131.0") }), "ios-other");
  });

  it("offers a computer only what its browser offers", () => {
    assert.equal(installKind({ ...base, ios: false, userAgent: WINDOWS }), null);
    assert.equal(installKind({ ...base, ios: false, userAgent: WINDOWS, canPrompt: true }), "desktop");
  });
});
