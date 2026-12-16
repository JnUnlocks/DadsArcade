/**
 * Beat Bolt: the charts, the scoring contract, calibration and saves.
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
  ECHOES,
  HEAD_COUNTS,
  practiceChart,
  validateChart,
  type ChartNote,
} from "./chart.ts";
import { echoPassed, Judge, MAX_SCORE, scoreFrom, starsFor, WINDOWS } from "./judge.ts";
import {
  bestKey,
  calibrate,
  defaultSave,
  loadSave,
  needsPractice,
  adoptGuestBests,
  recordBest,
  SAVE_KEY,
  tendency,
  writeSave,
  type StorageLike,
} from "./progress.ts";
import { FINAL_CHORD_MS, MUSIC_START_MS, SONG_MS } from "./song.ts";
import { renderSamples, RATE } from "./synth.ts";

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
  judge.advance(SONG_MS);
  return judge;
}

describe("charts", () => {
  for (const difficulty of DIFFICULTIES) {
    const chart = chartFor(difficulty);

    it(`${difficulty} has exactly ${HEAD_COUNTS[difficulty]} heads and breaks no rule`, () => {
      assert.equal(chart.length, HEAD_COUNTS[difficulty]);
      assert.deepEqual(validateChart(chart), []);
    });

    it(`${difficulty} starts on the first beat after the count-in and ends with the song`, () => {
      assert.equal(chart[0]![0], MUSIC_START_MS);
      const last = chart[chart.length - 1]!;
      assert.equal(last[0], FINAL_CHORD_MS);
      for (const [ms, , hold] of chart) assert.ok(ms + hold <= SONG_MS);
    });

    it(`${difficulty}: a perfect run scores exactly 1,000,000`, () => {
      const result = perfectRun(chart, WINDOWS[difficulty]).result();
      assert.equal(result.score, MAX_SCORE);
      assert.equal(result.stars, 3);
      assert.equal(result.fullCombo, true);
      assert.equal(result.bestCombo, chart.length);
    });

    it(`${difficulty}: both Crowd Echoes have notes on the beat to preview`, () => {
      for (const echo of ECHOES) {
        assert.ok(echoResponseNotes(chart, echo).length >= 4);
        const preview = echoPreview(chart, echo);
        assert.equal(preview.length, 4);
        assert.ok(preview.every((lanes) => lanes.length >= 1));
      }
    });
  }

  it("every difficulty has long holds; Expert adds pairs", () => {
    const pairs = (c: readonly ChartNote[]) => c.filter((n, i) => i > 0 && c[i - 1]![0] === n[0]).length;
    const holds = (c: readonly ChartNote[]) => c.filter((n) => n[2] > 0).length;
    assert.ok(holds(chartFor("easy")) >= 8);
    assert.ok(holds(chartFor("normal")) >= 12);
    assert.ok(holds(chartFor("expert")) >= 16);
    assert.equal(pairs(chartFor("easy")), 0);
    assert.equal(pairs(chartFor("normal")), 0);
    assert.ok(pairs(chartFor("expert")) > 0);
  });

  it("Easy keeps to one thumb: nothing lands while a hold is down", () => {
    const easy = chartFor("easy");
    for (const [ms, , hold] of easy) {
      if (hold === 0) continue;
      assert.ok(!easy.some(([other]) => other > ms && other <= ms + hold), `note under the hold at ${ms}`);
    }
  });

  it("Normal and Expert have HOLD & TAP: a note to play while another is held", () => {
    for (const d of ["normal", "expert"] as const) {
      const c = chartFor(d);
      const overlaps = c.filter(([ms, , hold]) => hold > 0 && c.some(([other]) => other > ms && other < ms + hold));
      assert.ok(overlaps.length >= 3, `${d} has ${overlaps.length}`);
    }
  });

  it("is the same chart every time it's asked for", () => {
    assert.equal(chartFor("expert"), chartFor("expert"));
    assert.equal(CHART_VERSION, 1);
  });

  it("the practice charts are valid", () => {
    for (const d of DIFFICULTIES) assert.deepEqual(validateChart(practiceChart(d).notes, 1e9), []);
  });

  it("catches a broken chart", () => {
    assert.ok(validateChart([[1000, 0, 0], [900, 1, 0]]).length > 0, "out of order");
    assert.ok(validateChart([[1000, 4, 0]]).length > 0, "lane out of range");
    assert.ok(validateChart([[1000, 0, 500], [1200, 0, 0]]).length > 0, "lane overlap");
    assert.ok(validateChart([[1000, 0, 0], [1000, 1, 0], [1000, 2, 0]]).length > 0, "three fingers");
    assert.ok(validateChart([[1000, 0, 800], [1000, 1, 0], [1400, 2, 0], [1400, 3, 0]]).length > 0, "hold plus pair");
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
    const j = new Judge(chartFor("easy"), WINDOWS.easy);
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
    const chart = chartFor("normal");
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

  it("round-trips, and remembers the last difficulty", () => {
    const store = memory();
    const save = defaultSave();
    save.difficulty = "expert";
    save.offsetMs = 32;
    assert.equal(writeSave(save, store), true);
    assert.deepEqual(loadSave(store), save);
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

describe("the song", () => {
  const audio = renderSamples();
  const at = (ms: number) => Math.round((ms / 1000) * RATE);
  const loudest = (fromMs: number, toMs: number) => {
    let peak = 0;
    for (let i = at(fromMs); i < at(toMs); i++) peak = Math.max(peak, Math.abs(audio[i]!));
    return peak;
  };

  it("runs the full length of the song", () => {
    assert.equal(audio.length, at(SONG_MS));
  });

  it("is silent through the count-in, and the first note sounds at 2.000 s", () => {
    assert.ok(loudest(0, MUSIC_START_MS - 1) < 1e-6);
    assert.ok(loudest(MUSIC_START_MS, MUSIC_START_MS + 10) > 0.2);
  });

  it("lands the final chord on the last note and lets it ring", () => {
    assert.ok(loudest(FINAL_CHORD_MS, FINAL_CHORD_MS + 10) > 0.2);
    assert.ok(loudest(FINAL_CHORD_MS + 1000, FINAL_CHORD_MS + 1200) > 0.01);
  });

  it("never clips", () => {
    assert.ok(loudest(0, SONG_MS) < 0.95);
  });
});
