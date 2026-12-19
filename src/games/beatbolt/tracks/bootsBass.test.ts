import test from "node:test";
import assert from "node:assert/strict";
import { bootsBass } from "./bootsBass.ts";
import { DIFFICULTIES, echoPreview, validateChart } from "../chart.ts";

const song = bootsBass("/test.mp3");
for (const difficulty of DIFFICULTIES) {
  test("Boots & Bass " + difficulty, () => {
    assert.equal(song.charts.kind, "built");
    const notes = song.charts.get(difficulty);
    assert.deepEqual(validateChart(notes, song.durationMs), []);
    assert.equal(notes.length, song.heads[difficulty]);
    assert.ok(notes[0]![0] >= 4 * song.beatMs);
    for (const echo of song.echoes) {
      assert.equal(echoPreview(notes, echo).flat().length, difficulty === "easy" ? 2 : 4);
    }
    assert.ok(notes.at(-1)![0] + 200 < song.durationMs);
  });
}
