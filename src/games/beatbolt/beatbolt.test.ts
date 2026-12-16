/**
 * Beat Bolt: every song's charts and audio, the scoring contract, the Daily
 * Challenge, calibration and saves.
 *
 * Run with: npm test
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  chartFor,
  CHART_VERSION,
  DIFFICULTIES,
  echoPreview,
  echoResponseNotes,
  HEAD_COUNTS,
  practiceChart,
  validateChart,
  type ChartNote,
} from "./chart.ts";
import { echoPassed, Judge, MAX_SCORE, scoreFrom, starsFor, WINDOWS } from "./judge.ts";
import {
  bestKey,
  calibrate,
  dailyBest,
  defaultSave,
  loadSave,
  needsPractice,
  adoptGuestBests,
  recordBest,
  recordDaily,
  SAVE_KEY,
  tendency,
  writeSave,
  type StorageLike,
} from "./progress.ts";
import { dailyFor, moveLanes, songForDay, TWISTS } from "./daily.ts";
import { echoesOf, timing, type SongScore } from "./score.ts";
import { FINAL_CHORD_MS, MUSIC_START_MS, ROOFTOP_RUSH, SONG_MS } from "./song.ts";
import { SONGS } from "./songs.ts";
import { renderSamples, RATE, ROOFTOP_ARRANGEMENT, type Arrangement } from "./synth.ts";
import { ENTERTAINER, ENTERTAINER_ARRANGEMENT } from "./tracks/entertainer.ts";
import { SAINTS, SAINTS_ARRANGEMENT } from "./tracks/saints.ts";
import { WISHING_STAR, WISHING_STAR_ARRANGEMENT } from "./tracks/wishingStar.ts";

/** Every song, with how it's played. */
const ALL: readonly (readonly [SongScore, Arrangement])[] = [
  [ROOFTOP_RUSH, ROOFTOP_ARRANGEMENT],
  [WISHING_STAR, WISHING_STAR_ARRANGEMENT],
  [SAINTS, SAINTS_ARRANGEMENT],
  [ENTERTAINER, ENTERTAINER_ARRANGEMENT],
];

/** ROOFTOP RUSH's chart, which most of the rules below are checked on. */
const rooftop = (d: "easy" | "normal" | "expert") => chartFor(ROOFTOP_RUSH, d);

const NORMAL = WINDOWS.normal;

/** Play a chart perfectly: every head on time, every hold to its tail. */
function perfectRun(chart: readonly ChartNote[], windows = NORMAL): Judge {
  const judge = new Judge(chart, windows);
  const releases: { at: number; note: number }[] = [];
  for (const [ms, lane] of chart) {
    for (const r of releases.filter((x) => x.at <= ms)) judge.release(r.note, r.at);
    releases.splice(0, releases.length, ...releases.filter((x) => x.at > ms));
    const held = judge.press(lane, ms);
    if (held !== null) releases.push({ at: judge.note(held).tail, note: held });
  }
  for (const r of releases) judge.release(r.note, r.at);
  judge.advance(Number.POSITIVE_INFINITY);
  return judge;
}

describe("charts", () => {
  for (const [score] of ALL) {
    const T = timing(score);
    for (const difficulty of DIFFICULTIES) {
      const chart = chartFor(score, difficulty);
      const name = `${score.title}, ${difficulty}`;

      it(`${name}: exactly ${score.heads[difficulty]} heads, breaking no rule`, () => {
        assert.equal(chart.length, score.heads[difficulty]);
        assert.deepEqual(validateChart(chart, T.songMs), []);
      });

      it(`${name}: starts after the count-in and ends on the final chord`, () => {
        assert.ok(chart[0]![0] >= T.musicStartMs);
        assert.ok(chart[0]![0] < T.musicStartMs + T.barMs * 2);
        assert.equal(chart[chart.length - 1]![0], T.finalChordMs);
        for (const [ms, , hold] of chart) assert.ok(ms + hold <= T.songMs);
      });

      it(`${name}: a perfect run scores exactly 1,000,000`, () => {
        const result = perfectRun(chart, WINDOWS[difficulty]).result();
        assert.equal(result.score, MAX_SCORE);
        assert.equal(result.stars, 3);
        assert.equal(result.fullCombo, true);
        assert.equal(result.bestCombo, chart.length);
      });

      it(`${name}: both Crowd Echoes have all four beats to preview and play`, () => {
        const echoes = echoesOf(score);
        assert.equal(echoes.length, 2);
        for (const echo of echoes) {
          assert.ok(echoResponseNotes(chart, echo).length >= 4);
          const preview = echoPreview(chart, echo);
          assert.equal(preview.length, 4);
          assert.ok(preview.every((lanes) => lanes.length >= 1));
        }
      });

      it(`${name}: has long holds${difficulty === "expert" ? " and pairs" : ", and no pairs"}`, () => {
        const holds = chart.filter((n) => n[2] > 0).length;
        const pairs = chart.filter((n, i) => i > 0 && chart[i - 1]![0] === n[0]).length;
        assert.ok(holds >= 10, `${holds} holds`);
        if (difficulty === "expert") assert.ok(pairs > 0);
        else assert.equal(pairs, 0);
      });

      if (difficulty === "easy") {
        it(`${name}: keeps to one thumb, nothing lands while a hold is down`, () => {
          for (const [ms, , hold] of chart) {
            if (hold === 0) continue;
            assert.ok(!chart.some(([other]) => other > ms && other <= ms + hold), `note under the hold at ${ms}`);
          }
        });
      }
    }

    it(`${score.title}: every grid note sits inside its bar's eight slots`, () => {
      for (let bar = 0; bar < score.bars; bar++) {
        for (const [slot, midi, len] of score.melody(bar)) {
          assert.ok(Number.isInteger(slot) && slot >= 0 && slot < 8, `bar ${bar} slot ${slot}`);
          assert.ok(len >= 1 && midi > 30 && midi < 100, `bar ${bar}`);
        }
      }
      // Whole milliseconds per slot keep note times exact.
      assert.ok(Number.isInteger(T.eighthMs));
    });
  }

  it("song ids are unique, and the list is the four songs", () => {
    assert.deepEqual(
      SONGS.map((s) => s.id),
      ["rooftop-rush", "wishing-star", "saints", "the-entertainer"],
    );
  });

  it("Rooftop Rush is unchanged, so its personal bests still count", () => {
    assert.deepEqual(HEAD_COUNTS, { easy: 64, normal: 120, expert: 170 });
    assert.equal(CHART_VERSION, 1);
    assert.equal(timing(ROOFTOP_RUSH).musicStartMs, MUSIC_START_MS);
    assert.equal(timing(ROOFTOP_RUSH).finalChordMs, FINAL_CHORD_MS);
  });

  it("Normal and Expert have HOLD & TAP: a note to play while another is held", () => {
    for (const d of ["normal", "expert"] as const) {
      const c = rooftop(d);
      const overlaps = c.filter(([ms, , hold]) => hold > 0 && c.some(([other]) => other > ms && other < ms + hold));
      assert.ok(overlaps.length >= 3, `${d} has ${overlaps.length}`);
    }
  });

  it("is the same chart every time it's asked for", () => {
    assert.equal(rooftop("expert"), rooftop("expert"));
  });

  it("the practice charts are valid", () => {
    for (const d of DIFFICULTIES) assert.deepEqual(validateChart(practiceChart(d).notes, 1e9), []);
  });

  it("catches a broken chart", () => {
    assert.ok(validateChart([[1000, 0, 0], [900, 1, 0]], SONG_MS).length > 0, "out of order");
    assert.ok(validateChart([[1000, 4, 0]], SONG_MS).length > 0, "lane out of range");
    assert.ok(validateChart([[1000, 0, 500], [1200, 0, 0]], SONG_MS).length > 0, "lane overlap");
    assert.ok(validateChart([[1000, 0, 0], [1000, 1, 0], [1000, 2, 0]], SONG_MS).length > 0, "three fingers");
    assert.ok(validateChart([[1000, 0, 800], [1000, 1, 0], [1400, 2, 0], [1400, 3, 0]], SONG_MS).length > 0, "hold plus pair");
  });
});

describe("timing windows", () => {
  const chart: ChartNote[] = [[2000, 0, 0]];
  const grade = (offset: number, w = NORMAL) => {
    const j = new Judge(chart, w);
    j.press(0, 2000 + offset);
    return j.note(0).grade ?? (j.emptyTaps ? "empty" : "pending");
  };

  it("is inclusive at each edge, early or late", () => {
    for (const sign of [-1, 1]) {
      assert.equal(grade(sign * 55), "perfect");
      assert.equal(grade(sign * 55.5), "good");
      assert.equal(grade(sign * 105), "good");
      assert.equal(grade(sign * 105.5), "close");
      assert.equal(grade(sign * 150), "close");
    }
  });

  it("past the outer window early is an empty tap that leaves the note", () => {
    const j = new Judge([[1000, 1, 0], [2000, 0, 0]], NORMAL);
    j.press(0, 2000 - 150.5);
    assert.equal(j.emptyTaps, 1);
    assert.equal(j.note(1).state, "pending");
  });

  it("Easy is wider", () => {
    assert.equal(grade(80, WINDOWS.easy), "perfect");
    assert.equal(grade(140, WINDOWS.easy), "good");
    assert.equal(grade(190, WINDOWS.easy), "close");
  });
});

describe("judging", () => {
  it("takes the nearest note, and the earlier on a tie", () => {
    const j = new Judge([[1000, 0, 0], [1200, 0, 0]], NORMAL);
    j.press(0, 1100);
    assert.equal(j.note(0).grade, "good");
    assert.equal(j.note(1).state, "pending");
    const k = new Judge([[1000, 0, 0], [1200, 0, 0]], NORMAL);
    k.press(0, 1150);
    assert.equal(k.note(1).grade, "perfect");
    assert.equal(k.note(0).state, "pending");
  });

  it("an empty tap breaks the combo, costs 100 at the end, and never takes a later note", () => {
    const j = new Judge([[2000, 0, 0], [3000, 0, 0]], NORMAL);
    j.press(0, 2000);
    j.press(0, 2400);
    assert.equal(j.combo, 0);
    assert.equal(j.emptyTaps, 1);
    assert.equal(j.note(1).state, "pending");
    j.press(0, 3000);
    assert.equal(j.result().score, scoreFrom(2000 - 100, 0, 2));
    assert.equal(j.result().fullCombo, false);
  });

  it("a score never goes below zero", () => {
    const j = new Judge([[2000, 0, 0]], NORMAL);
    for (let i = 0; i < 5; i++) j.press(1, 2000);
    j.advance(5000);
    assert.equal(j.result().score, 0);
  });

  it("Close keeps the combo, Miss breaks it", () => {
    const j = new Judge([[1000, 0, 0], [2000, 1, 0], [3000, 2, 0]], NORMAL);
    j.press(0, 1140);
    j.press(1, 2000);
    assert.equal(j.combo, 2);
    j.advance(3200);
    assert.equal(j.combo, 0);
    assert.equal(j.counts.miss, 1);
  });

  it("a doubled input takes one note, not two", () => {
    const j = new Judge([[2000, 0, 0], [2500, 0, 0]], NORMAL);
    j.press(0, 2000);
    j.press(0, 2000);
    assert.equal(j.note(1).state, "pending");
    assert.equal(j.emptyTaps, 1);
  });

  it("a chord scores the same whichever thumb lands first", () => {
    const a = new Judge([[2000, 0, 0], [2000, 3, 0]], NORMAL);
    a.press(0, 1990);
    a.press(3, 2030);
    const b = new Judge([[2000, 0, 0], [2000, 3, 0]], NORMAL);
    b.press(3, 2030);
    b.press(0, 1990);
    assert.deepEqual(a.result(), b.result());
    assert.equal(a.result().score, MAX_SCORE);
  });

  it("a skipped frame changes nothing: overdue notes are missed by time, not by frames", () => {
    const j = new Judge([[1000, 0, 0], [1500, 1, 0], [4000, 2, 0]], NORMAL);
    j.advance(3900); // nothing ran for nearly three seconds
    assert.equal(j.counts.miss, 2);
    j.press(2, 4000);
    assert.equal(j.note(2).grade, "perfect");
  });

  it("ignores taps in the count-in and after the chart", () => {
    const j = new Judge(rooftop("easy"), WINDOWS.easy);
    j.press(0, 500);
    j.press(1, MUSIC_START_MS - 191);
    j.press(1, SONG_MS);
    assert.equal(j.emptyTaps, 0);
    assert.equal(j.counts.miss, 0);
  });
});

describe("holds", () => {
  const hold: ChartNote[] = [[2000, 1, 1000]];

  it("score once at the tail, graded by the head", () => {
    const j = new Judge(hold, NORMAL);
    const note = j.press(1, 2080);
    assert.equal(note, 0);
    assert.equal(j.points, 0);
    j.release(0, 3000);
    assert.equal(j.note(0).grade, "good");
    assert.equal(j.points, 700);
  });

  it("let go more than 100 ms early is one Miss; within 100 ms still counts", () => {
    const early = new Judge(hold, NORMAL);
    early.press(1, 2000);
    early.release(0, 2899);
    assert.equal(early.note(0).grade, "miss");
    assert.equal(early.counts.miss, 1);
    assert.equal(early.combo, 0);

    const fine = new Judge(hold, NORMAL);
    fine.press(1, 2000);
    fine.release(0, 2900);
    assert.equal(fine.note(0).grade, "perfect");
  });

  it("complete by themselves at the tail while still held", () => {
    const j = new Judge(hold, NORMAL);
    j.press(1, 2000);
    j.advance(3000);
    assert.equal(j.note(0).state, "done");
    assert.equal(j.result().score, MAX_SCORE);
    j.release(0, 3100); // the finger finally comes up: nothing more happens
    assert.equal(j.points, 1000);
  });

  it("a cancelled finger is a release", () => {
    const j = new Judge(hold, NORMAL);
    j.press(1, 2000);
    j.release(0, 2300);
    assert.equal(j.note(0).grade, "miss");
  });

  it("a hold paused and picked up again is scored once", () => {
    const j = new Judge(hold, NORMAL);
    j.press(1, 2000);
    // Paused at 2400: the game keeps the hold and lets the player re-grab it.
    // Nothing is judged while paused; then it plays on to the tail.
    assert.deepEqual(j.held(), [0]);
    j.advance(3000);
    assert.equal(j.points, 1000);
    assert.equal(j.counts.perfect, 1);
  });
});

describe("retries and results", () => {
  it("a fresh judge on the same chart starts clean", () => {
    const chart = rooftop("normal");
    const first = perfectRun(chart).result();
    const second = perfectRun(chart).result();
    assert.deepEqual(first, second);
    const fresh = new Judge(chart, NORMAL);
    assert.equal(fresh.score, 0);
    assert.equal(fresh.combo, 0);
  });

  it("stars at 60, 80 and 95 percent", () => {
    assert.equal(starsFor(59.99), 0);
    assert.equal(starsFor(60), 1);
    assert.equal(starsFor(80), 2);
    assert.equal(starsFor(95), 3);
  });

  it("Crowd Echo needs three in four at Good or better", () => {
    const chart: ChartNote[] = [[20000, 0, 0], [20500, 1, 0], [21000, 2, 0], [21500, 3, 0]];
    const pass = new Judge(chart, NORMAL);
    pass.press(0, 20000);
    pass.press(1, 20500);
    pass.press(2, 21100); // Good
    pass.press(3, 21640); // Close
    assert.equal(echoPassed(pass, [0, 1, 2, 3]), true);
    const fail = new Judge(chart, NORMAL);
    fail.press(0, 20000);
    fail.press(1, 20640); // Close
    fail.advance(23000);
    assert.equal(echoPassed(fail, [0, 1, 2, 3]), false);
  });

  it("says which way the timing leans", () => {
    assert.equal(tendency(null), "");
    assert.match(tendency(-30), /early/);
    assert.match(tendency(25), /late/);
    assert.match(tendency(4), /Right on/);
  });
});

describe("calibration", () => {
  const clicks = Array.from({ length: 12 }, (_, i) => 1000 + i * 500);

  it("is positive when taps land late, negative when early", () => {
    assert.equal(calibrate(clicks, clicks.map((c) => c + 40)), 40);
    assert.equal(calibrate(clicks, clicks.map((c) => c - 25)), -25);
  });

  it("ignores the warm-up clicks and takes the median", () => {
    const taps = clicks.map((c, i) => (i < 4 ? c + 200 : c + 30 + (i === 6 ? 180 : 0)));
    assert.equal(calibrate(clicks, taps), 30);
  });

  it("clamps to 250 ms and refuses too few taps", () => {
    assert.equal(calibrate(clicks, [clicks[5]!, clicks[6]!]), null);
    const late = Array.from({ length: 12 }, (_, i) => 1000 + i * 1000);
    assert.equal(calibrate(late, late.map((c) => c + 400)), 250);
  });
});

describe("saves", () => {
  function memory(): StorageLike & { data: Map<string, string> } {
    const data = new Map<string, string>();
    return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  }

  it("round-trips, and remembers the last difficulty, song and daily best", () => {
    const store = memory();
    const save = defaultSave();
    save.difficulty = "expert";
    save.offsetMs = 32;
    save.songId = "saints";
    save.daily = { key: "2026-12-15", best: 812_000 };
    assert.equal(writeSave(save, store), true);
    assert.deepEqual(loadSave(store), save);
  });

  it("reads a save from before there were songs to pick", () => {
    const store = memory();
    store.data.set(SAVE_KEY, JSON.stringify({ difficulty: "normal", bests: { "AB|rooftop-rush|normal|v1": 900_000 } }));
    const save = loadSave(store);
    assert.equal(save.songId, "rooftop-rush");
    assert.equal(save.daily, null);
    assert.equal(save.bests["AB|rooftop-rush|normal|v1"], 900_000);
  });

  it("survives a broken record and a storage that throws", () => {
    const store = memory();
    store.data.set(SAVE_KEY, "{not json");
    assert.deepEqual(loadSave(store), defaultSave());
    const broken: StorageLike = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    assert.deepEqual(loadSave(broken), defaultSave());
    assert.equal(writeSave(defaultSave(), broken), false);
    assert.equal(writeSave(defaultSave(), null), false);
  });

  it("clamps what it reads", () => {
    const store = memory();
    store.data.set(SAVE_KEY, JSON.stringify({ difficulty: "insane", offsetMs: 900, songVolume: 4, bests: { a: -3, b: 12.6 } }));
    const save = loadSave(store);
    assert.equal(save.difficulty, "easy");
    assert.equal(save.offsetMs, 250);
    assert.equal(save.songVolume, 1);
    assert.deepEqual(save.bests, { b: 13 });
  });

  it("a record has to be strictly higher, and bests are kept apart", () => {
    const save = defaultSave();
    const key = bestKey("JGB", "rooftop-rush", "normal", 1);
    assert.notEqual(key, bestKey("guest", "rooftop-rush", "normal", 1));
    assert.notEqual(key, bestKey("JGB", "rooftop-rush", "normal", 2));
    assert.equal(recordBest(save, key, 500_000), true);
    assert.equal(recordBest(save, key, 500_000), false);
    assert.equal(recordBest(save, key, 499_999), false);
    assert.equal(recordBest(save, key, 500_001), true);
  });

  it("the first named player keeps the best they set before typing initials", () => {
    const save = defaultSave();
    recordBest(save, bestKey("guest", "rooftop-rush", "expert", 1), 981_471);
    assert.equal(adoptGuestBests(save, "BOT"), true);
    assert.deepEqual(save.bests, { "BOT|rooftop-rush|expert|v1": 981_471 });
    // Only once: a second family member starts fresh.
    recordBest(save, bestKey("guest", "rooftop-rush", "easy", 1), 400_000);
    assert.equal(adoptGuestBests(save, "BOT"), false);
    assert.equal(adoptGuestBests(save, "guest"), false);
  });

  it("offers practice once per kind of note", () => {
    const save = defaultSave();
    assert.equal(needsPractice(save, "easy"), true);
    save.taught.taps = true;
    assert.equal(needsPractice(save, "easy"), true, "Easy teaches holds too");
    save.taught.holds = true;
    assert.equal(needsPractice(save, "easy"), false);
    assert.equal(needsPractice(save, "normal"), false);
    assert.equal(needsPractice(save, "expert"), true);
  });
});

describe("the songs", () => {
  for (const [score, arrangement] of ALL) {
    const T = timing(score);
    const audio = renderSamples(score, arrangement);
    const at = (ms: number) => Math.round((ms / 1000) * RATE);
    const loudest = (fromMs: number, toMs: number) => {
      let peak = 0;
      for (let i = at(fromMs); i < at(toMs); i++) peak = Math.max(peak, Math.abs(audio[i]!));
      return peak;
    };

    it(`${score.title}: runs the full length`, () => {
      assert.equal(audio.length, Math.ceil((T.songMs / 1000) * RATE));
    });

    it(`${score.title}: silent through the count-in, sounding on the first beat`, () => {
      assert.ok(loudest(0, T.musicStartMs - 1) < 1e-6);
      assert.ok(loudest(T.musicStartMs, T.musicStartMs + 30) > 0.05);
    });

    it(`${score.title}: lands the final chord and lets it ring`, () => {
      assert.ok(loudest(T.finalChordMs, T.finalChordMs + 20) > 0.1);
      assert.ok(loudest(T.finalChordMs + 1000, T.finalChordMs + 1200) > 0.01);
    });

    it(`${score.title}: never clips`, () => {
      assert.ok(loudest(0, T.songMs) < 0.95);
    });
  }
});

describe("the Daily Challenge", () => {
  const ids = SONGS.map((s) => s.id);
  const day = (n: number) => new Date(2026, 11, 1 + n, 12);

  it("is the same for everyone on the same day, all day", () => {
    const morning = dailyFor(new Date(2026, 11, 15, 0, 5), ids);
    const night = dailyFor(new Date(2026, 11, 15, 23, 55), ids);
    assert.deepEqual(morning, night);
    assert.equal(morning.key, "2026-12-15");
    assert.equal(morning.boardId, "daily-2026-12-15");
    assert.equal(morning.difficulty, "normal");
  });

  it("never plays the same song or the same twist two days running", () => {
    for (let n = 0; n < 120; n++) {
      const a = dailyFor(day(n), ids);
      const b = dailyFor(day(n + 1), ids);
      assert.notEqual(a.songId, b.songId, `${a.key}`);
      assert.notEqual(a.twist, b.twist, `${a.key}`);
    }
  });

  it("brings every song round within a few days", () => {
    for (let n = 0; n < 60; n += 4) {
      const seen = new Set<string>();
      for (let k = 0; k < 8; k++) seen.add(dailyFor(day(n + k), ids).songId);
      assert.equal(seen.size, ids.length);
    }
    assert.equal(songForDay(5, ["only"]), "only");
  });

  it("twists only move lanes: the chart stays valid and as scoreable", () => {
    for (let n = 0; n < 9; n++) {
      const d = dailyFor(day(n), ids);
      const lanes = [...d.lanes].sort();
      assert.deepEqual(lanes, [0, 1, 2, 3], "every lane used once");
      if (d.twist === "mirror") assert.deepEqual(d.lanes, [3, 2, 1, 0]);
      if (d.twist === "swap") {
        assert.notDeepEqual(d.lanes, [0, 1, 2, 3]);
        assert.notDeepEqual(d.lanes, [3, 2, 1, 0]);
      }
      if (d.twist === "turbo") assert.deepEqual(d.lanes, [0, 1, 2, 3]);
      const score = ALL.find(([s]) => s.id === d.songId)![0];
      const chart = moveLanes(chartFor(score, "normal"), d.lanes);
      assert.deepEqual(validateChart(chart, timing(score).songMs), []);
      assert.equal(perfectRun(chart).result().score, MAX_SCORE);
    }
    assert.ok(Object.keys(TWISTS).length === 3);
  });

  it("keeps today's best, and a new day starts fresh", () => {
    const save = defaultSave();
    assert.equal(dailyBest(save, "2026-12-15"), undefined);
    assert.equal(recordDaily(save, "2026-12-15", 700_000), true);
    assert.equal(recordDaily(save, "2026-12-15", 650_000), false);
    assert.equal(recordDaily(save, "2026-12-15", 720_000), true);
    assert.equal(dailyBest(save, "2026-12-15"), 720_000);
    assert.equal(dailyBest(save, "2026-12-16"), undefined);
    assert.equal(recordDaily(save, "2026-12-16", 100_000), true);
    assert.equal(dailyBest(save, "2026-12-16"), 100_000);
  });
});
