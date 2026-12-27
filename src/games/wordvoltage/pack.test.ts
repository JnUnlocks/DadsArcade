/**
 * The shipped content pack, checked whole on every build.
 *
 * Every puzzle through the strict validator with the real word lists; the
 * counts the release notes and README claim; the daily calendar's coverage;
 * and the things a validator doesn't know to look for, like a wheel that
 * reads as a rude word round its circle.
 *
 * Run with: npm test
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { describe, it } from "node:test";

import { loadTheme, loadWordLists } from "../../../scripts/word-voltage/lexicon.ts";
import { DAILY_FIRST, DAILY_LAST } from "./calendar.ts";
import { dailyDate } from "./daily.ts";
import { canSpell } from "./letters.ts";
import { ADDONS, decodeAddon, decodePack, mergeAddon, nextAddon, PACK_URL } from "./pack.ts";
import { FRESH_ATTEMPT, makeLevel, useHint } from "./play.ts";
import { buildBoard } from "./board.ts";
import {
  ADDON_CIRCUITS,
  BADGES,
  CIRCUITS,
  circuitsOn,
  COSMETICS,
  LEVELS_PER_CIRCUIT,
  PATH_CIRCUITS,
  THEMES,
} from "./rewards.ts";
import { validatePack } from "./validate.ts";

const pack = decodePack(
  JSON.parse(readFileSync(new URL(`../../../public${PACK_URL}`, import.meta.url), "utf8")),
);
const words = loadWordLists();
/** Each theme's own words: accepted on its levels, and reviewed in its file. */
const themeWords = new Map(THEMES.map((t) => [t.id, loadTheme(t.id).words]));
const anyTheme = (w: string) => [...themeWords.values()].some((set) => set.has(w));
const lexicon = {
  isTarget: (w: string) => words.targets.has(w) || anyTheme(w),
  isBonus: (w: string) => words.bonus.has(w) || anyTheme(w),
};
const themeOf = new Map(Object.entries(pack.themes).flatMap(([id, ids]) => ids.map((p) => [p, id] as const)));

/** The day Word Voltage is planned to go out. The calendar must start by then. */
const RELEASE_DATE = "2026-10-21";

describe("the content pack", () => {
  it("passes the strict validator, with the real word lists", () => {
    const errors = validatePack(pack, lexicon, 90);
    assert.deepEqual(errors.slice(0, 20), []);
  });

  it("has 100 Family levels and 500 Challenge, a circuit of 20 at a time", () => {
    assert.equal(pack.campaign.family.length, 100);
    assert.equal(pack.campaign.challenge.length, 500);
    for (const difficulty of ["family", "challenge"] as const) {
      assert.equal(pack.campaign[difficulty].length, PATH_CIRCUITS[difficulty] * LEVELS_PER_CIRCUIT);
    }
  });

  it("covers at least ninety days of Daily Charge from release", () => {
    const dates = Object.keys(pack.daily).sort();
    assert.ok(dates[0]! <= RELEASE_DATE, `the calendar starts ${dates[0]}`);
    const fromRelease = dates.filter((d) => d >= RELEASE_DATE);
    assert.ok(fromRelease.length >= 90, `only ${fromRelease.length} days`);
    for (const date of dates) {
      assert.ok(pack.daily[date]!.family !== pack.daily[date]!.challenge);
    }
  });

  it("keeps each path inside its letter and word ranges", () => {
    for (const [difficulty, range] of [
      ["family", { letters: [4, 6], words: [3, 7], side: 8 }],
      ["challenge", { letters: [5, 8], words: [5, 14], side: 11 }],
    ] as const) {
      for (const id of [...pack.campaign[difficulty], ...Object.values(pack.daily).map((d) => d[difficulty])]) {
        const p = pack.puzzles[id]!;
        assert.ok(p.letters.length >= range.letters[0] && p.letters.length <= range.letters[1], id);
        assert.ok(p.words.length >= range.words[0] && p.words.length <= range.words[1], id);
        const board = buildBoard(p);
        assert.ok(board.rows <= range.side && board.cols <= range.side, id);
      }
    }
  });

  it("starts each path gently", () => {
    for (const id of pack.campaign.family.slice(0, 8)) {
      const p = pack.puzzles[id]!;
      assert.equal(p.letters.length, 4, id);
      assert.ok(p.words.length <= 4, id);
      assert.ok(new Set(p.letters).size === p.letters.length, `${id} repeats a letter too early`);
    }
    for (const id of pack.campaign.challenge.slice(0, 8)) {
      assert.equal(pack.puzzles[id]!.letters.length, 5, id);
    }
  });

  it("lists every bonus word its wheel spells, so a total shown is honest", () => {
    const bonus = [...words.bonus];
    for (const puzzle of Object.values(pack.puzzles)) {
      const targets = new Set(puzzle.words.map((p) => p.word));
      // A themed level also takes its theme's words, names included.
      const theme = themeOf.get(puzzle.id);
      const pool = theme ? [...new Set([...bonus, ...themeWords.get(theme)!])] : bonus;
      const expected = pool
        .filter((w) => w.length <= puzzle.letters.length && canSpell(w, puzzle.letters) && !targets.has(w))
        .sort();
      assert.deepEqual([...puzzle.bonus].sort(), expected, puzzle.id);
    }
  });

  it("never seats a wheel so it reads as a denied word, or round to a target", () => {
    for (const puzzle of Object.values(pack.puzzles)) {
      const ring = puzzle.letters;
      const back = [...ring].reverse().join("");
      for (let start = 0; start < ring.length; start += 1) {
        for (const r of [ring, back]) {
          const turned = r.slice(start) + r.slice(0, start);
          for (let n = 3; n <= turned.length; n += 1) {
            const reading = turned.slice(0, n);
            assert.ok(!words.deny.has(reading), `${puzzle.id} reads ${reading}`);
            if (n === ring.length) {
              assert.ok(!puzzle.words.some((p) => p.word === reading), `${puzzle.id} gives away ${reading}`);
            }
          }
        }
      }
    }
  });

  it("can be finished from its targets alone, with hints if need be", () => {
    for (const puzzle of Object.values(pack.puzzles)) {
      const level = makeLevel(puzzle);
      let attempt = FRESH_ATTEMPT;
      for (let i = 0; i < 200 && !attempt.completed; i += 1) attempt = useHint(level, attempt).attempt;
      assert.ok(attempt.completed, puzzle.id);
    }
  });

  it("has every theme, twenty levels each (Christmas 25), every one named and on theme", () => {
    assert.deepEqual(Object.keys(pack.themes).sort(), THEMES.map((t) => t.id).sort());
    for (const theme of THEMES) {
      const ids = pack.themes[theme.id]!;
      assert.equal(ids.length, theme.id === "christmas" ? 25 : 20, theme.id);
      for (const id of ids) {
        const puzzle = pack.puzzles[id]!;
        assert.ok(puzzle.title, id);
        assert.ok((puzzle.theme ?? []).length >= 2, id);
        for (const w of puzzle.theme!) assert.ok(themeWords.get(theme.id)!.has(w), `${id}: ${w}`);
        // Themed boards stay friendly-sized.
        const board = buildBoard(puzzle);
        assert.ok(board.rows <= 9 && board.cols <= 9, id);
      }
    }
  });

  it("never names a car maker", () => {
    for (const id of pack.themes.garage ?? []) {
      const puzzle = pack.puzzles[id]!;
      const text = [puzzle.title, ...puzzle.words.map((p) => p.word), ...puzzle.bonus].join(" ").toUpperCase();
      assert.doesNotMatch(text, /CHEV|FORD|DODGE|TOYOTA|HONDA/, id);
    }
  });

  for (const released of ["1", "2", "3", "4", "5"]) {
    it(`keeps every puzzle, level and daily of pack v${released}, already on phones`, () => {
      // Saves, stars and rewards are keyed on these ids: a released pack's
      // content must come through every later pack exactly as it was.
      const old = decodePack(
        JSON.parse(
          readFileSync(new URL(`../../../public/word-voltage/pack-v${released}.json`, import.meta.url), "utf8"),
        ),
      );
      for (const [id, puzzle] of Object.entries(old.puzzles)) {
        assert.deepEqual(pack.puzzles[id], puzzle, id);
      }
      for (const difficulty of ["family", "challenge"] as const) {
        assert.deepEqual(pack.campaign[difficulty].slice(0, old.campaign[difficulty].length), old.campaign[difficulty]);
      }
      for (const [date, entry] of Object.entries(old.daily)) assert.deepEqual(pack.daily[date], entry, date);
      assert.equal(pack.tutorial, old.tutorial);
      for (const [id, ids] of Object.entries(old.themes)) assert.deepEqual(pack.themes[id], ids, id);
    });
  }

  it("gets harder past level 100 on Challenge", () => {
    for (const [index, id] of pack.campaign.challenge.entries()) {
      const puzzle = pack.puzzles[id]!;
      const board = buildBoard(puzzle);
      const shortest = Math.min(...puzzle.words.map((p) => p.word.length));
      // Eight letters and 11x11 boards are only for levels 301 and up.
      if (index < 300) assert.ok(puzzle.letters.length <= 7, id);
      if (index < 400) assert.ok(board.rows <= 10 && board.cols <= 10, id);
      if (index < 100) continue;
      assert.equal(puzzle.letters.length, index < 300 ? 7 : 8, id);
      assert.ok(puzzle.words.length >= (index < 200 ? 9 : 10), id);
      if (index >= 140) assert.ok(shortest >= 4, `${id} has a three-letter word`);
      if (index >= 469) assert.ok(shortest >= 5, `${id} has a four-letter word`);
    }
  });

  it("says in calendar.ts where its Daily Charge calendar starts and ends, for /admin", () => {
    const dates = Object.keys(pack.daily).sort();
    assert.equal(DAILY_FIRST, dates[0]);
    assert.equal(DAILY_LAST, dates[dates.length - 1]);
  });

  it("has a daily for today, while this pack is current", () => {
    const today = dailyDate();
    const dates = Object.keys(pack.daily).sort();
    // Not a failure once the calendar has run out -- that's the "needs an
    // update" message's job -- but say so loudly in the test output.
    if (today > dates[dates.length - 1]!) {
      console.warn(`Word Voltage's daily calendar ended ${dates[dates.length - 1]}: ship a new pack.`);
    } else if (today >= dates[0]!) {
      assert.ok(pack.daily[today], `no daily for ${today}`);
    }
  });
});

describe("the add-ons: levels past the end of a path, downloaded only when earned", () => {
  const files = ADDONS.map((addon) => ({
    addon,
    bytes: readFileSync(new URL(`../../../public${addon.url}`, import.meta.url)),
  }));
  let full = pack;
  for (const { bytes } of files) full = mergeAddon(full, decodeAddon(JSON.parse(bytes.toString("utf8"))));

  it("are not in the pack every phone loads", () => {
    assert.equal(pack.campaign.challenge.length, 500);
    assert.equal(pack.addons, undefined);
    for (const { addon } of files) {
      assert.ok(!pack.puzzles[`c-${addon.first}`], `${addon.id} leaked into the pack`);
    }
  });

  it("each carry on from the level before, numbered on with nothing skipped", () => {
    let expected = pack.campaign.challenge.length + 1;
    let merged = pack;
    for (const { addon, bytes } of files) {
      const content = decodeAddon(JSON.parse(bytes.toString("utf8")));
      assert.equal(content.id, addon.id);
      assert.equal(addon.first, expected, addon.id);
      assert.equal(content.campaign.length, addon.last - addon.first + 1, addon.id);
      content.campaign.forEach((id, i) => assert.equal(id, `c-${addon.first + i}`));
      assert.equal(nextAddon(merged, addon.difficulty), addon);
      merged = mergeAddon(merged, content);
      expected = addon.last + 1;
    }
    assert.equal(nextAddon(merged, "challenge"), undefined);
    assert.throws(() => mergeAddon(pack, decodeAddon({ ...JSON.parse(files[0]!.bytes.toString("utf8")), first: 400 })));
  });

  it("pass the strict validator together with the pack: no repeated wheel, no near twins", () => {
    const errors = validatePack(full, lexicon, 90);
    assert.deepEqual(errors.slice(0, 20), []);
  });

  it("list every bonus word their wheels spell", () => {
    const bonus = [...words.bonus];
    for (const { addon } of files) {
      for (const id of full.campaign[addon.difficulty].slice(addon.first - 1)) {
        const puzzle = full.puzzles[id]!;
        const targets = new Set(puzzle.words.map((p) => p.word));
        const expected = bonus
          .filter((w) => w.length <= puzzle.letters.length && canSpell(w, puzzle.letters) && !targets.has(w))
          .sort();
        assert.deepEqual([...puzzle.bonus].sort(), expected, id);
      }
    }
  });

  it("stay hard: seven or eight letters, twelve to fourteen words, no three-letter words", () => {
    for (const { addon } of files) {
      for (const id of full.campaign[addon.difficulty].slice(addon.first - 1)) {
        const puzzle = full.puzzles[id]!;
        const board = buildBoard(puzzle);
        assert.ok(puzzle.letters.length >= 7 && puzzle.letters.length <= 8, id);
        assert.ok(puzzle.words.length >= 12 && puzzle.words.length <= 14, id);
        assert.ok(Math.min(...puzzle.words.map((p) => p.word.length)) >= 4, id);
        assert.ok(board.rows <= 11 && board.cols <= 11, id);
        const level = makeLevel(puzzle);
        let attempt = FRESH_ATTEMPT;
        for (let i = 0; i < 300 && !attempt.completed; i += 1) attempt = useHint(level, attempt).attempt;
        assert.ok(attempt.completed, id);
      }
    }
  });

  it("are small enough to be worth the wait", () => {
    for (const { addon, bytes } of files) {
      assert.ok(bytes.length < 300_000, `${addon.id} is ${bytes.length} bytes`);
      // The button gives the download as it comes over the wire, compressed.
      const kb = Math.round(gzipSync(bytes).length / 1000 / 10) * 10;
      assert.equal(addon.size, `${kb} KB`, `${addon.id}: the button should say about ${kb} KB`);
    }
  });

  it("each bring a named circuit, badge and wheel style for every twenty levels", () => {
    const circuits = full.campaign.challenge.length / LEVELS_PER_CIRCUIT;
    assert.equal(circuitsOn("challenge"), circuits);
    assert.ok(CIRCUITS.length >= circuits);
    for (const span of ADDON_CIRCUITS) {
      const addon = ADDONS.find((a) => a.id === span.addon)!;
      assert.equal(span.from, (addon.first - 1) / LEVELS_PER_CIRCUIT, addon.id);
      assert.equal(span.to, addon.last / LEVELS_PER_CIRCUIT, addon.id);
    }
    assert.equal(BADGES.filter((b) => b.id.startsWith("challenge-")).length, circuits);
    // Family and Challenge share a circuit's badge name; an add-on's are new.
    const older = new Set(BADGES.filter((b) => !b.addon).map((b) => b.name));
    const added = BADGES.filter((b) => b.addon).map((b) => b.name);
    assert.equal(new Set(added).size, added.length, "an add-on badge name repeats");
    for (const name of added) assert.ok(!older.has(name), `${name} is already a badge`);
    assert.equal(COSMETICS.filter((c) => c.addon === "challenge-501").length, 13);
    assert.equal(COSMETICS.filter((c) => c.addon === "challenge-761").length, 12);
    for (const style of COSMETICS) assert.ok(style.tile && style.rim && style.trail, `${style.id} has no colors`);
    const looks = COSMETICS.map((c) => `${c.tile} ${c.rim} ${c.trail}`);
    assert.equal(new Set(looks).size, looks.length, "two wheel styles look the same");
    assert.equal(PATH_CIRCUITS.challenge, 25);
  });
});
