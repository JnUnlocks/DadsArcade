/**
 * Every cabinet has a place on the home screen (catalog.ts): a shelf, a line
 * saying what it is, and a time. Reads the game sources for their ids rather
 * than importing them, as games/howto.test.ts does, because a game module
 * pulls in the DOM. Run with: npm test
 */

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { CATALOG, continueIds, shelfOrder } from "./catalog.ts";

const GAMES_DIR = new URL("../games/", import.meta.url);

function gameId(dir: string): string {
  const source = readFileSync(new URL(`${dir}/index.ts`, GAMES_DIR), "utf8");
  const direct = /\n  id: "([a-z0-9-]+)",/.exec(source)?.[1];
  if (direct) return direct;
  const constant = /const GAME_ID = "([a-z0-9-]+)"/.exec(source)?.[1];
  assert.ok(constant, `no id found for ${dir}`);
  return constant;
}

const ids = readdirSync(GAMES_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => gameId(entry.name));

describe("home catalog", () => {
  it("finds the games", () => assert.ok(ids.length >= 20));

  for (const id of ids) {
    it(`${id} has a line and a time`, () => {
      const entry = CATALOG[id];
      assert.ok(entry, `${id} is missing from src/ui/catalog.ts`);
      assert.ok(entry.line.length > 0 && entry.line.length <= 36, `${id}'s line is ${entry.line.length} characters`);
      assert.match(entry.time, /^\d+ (min|sec)$/);
    });
  }

  it("lists nothing that isn't a game", () => {
    for (const id of Object.keys(CATALOG)) assert.ok(ids.includes(id), `${id} isn't a game`);
  });

  it("sends the shelf's quiet games to the end, otherwise keeping the order", () => {
    const games = [{ id: "a" }, { id: "b" }, { id: "c" }];
    assert.deepEqual(shelfOrder(games, new Set(["c", "a"])).map((g) => g.id), ["a", "c", "b"]);
    assert.deepEqual(shelfOrder(games, null).map((g) => g.id), ["a", "b", "c"]);
  });

  it("picks up the newest three that still exist", () => {
    assert.deepEqual(continueIds(["x", "a", "b", "a", "c", "d"], new Set(["a", "b", "c", "d"])), ["a", "b", "c"]);
    assert.deepEqual(continueIds([], new Set(["a"])), []);
  });
});
