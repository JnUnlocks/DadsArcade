import type { ChartNote, Difficulty } from "../chart.ts";
import type { SongEntry } from "../songs.ts";

// Suno 27c9b80a-9425-4d35-982e-60bbdb9f3735. Start on the second downbeat
// so there is space for four count-in clicks. Leave the last pickup ringing.
const beats = [
  2960, 3472, 3984, 4496, 5008, 5520, 6031, 6543, 7054, 7565, 8077, 8588, 9100, 9612, 10124, 10636,
  11148, 11659, 12170, 12682, 13193, 13704, 14215, 14726, 15236, 15747, 16258, 16768, 17279, 17790, 18301, 18812,
  19322, 19833, 20343, 20854, 21365, 21875, 22385, 22895, 23405, 23916, 24425, 24935, 25445, 25954, 26463, 26972,
  27482, 27992, 28502, 29012, 29522, 30032, 30543, 31053, 31564, 32075, 32586, 33096, 33607, 34118, 34628, 35139,
  35649, 36159, 36669, 37179, 37690, 38200, 38710, 39221, 39731, 40241, 40751, 41261, 41771, 42281, 42791, 43302,
  43812, 44322, 44832, 45342, 45853, 46363, 46873, 47384, 47894, 48403, 48913, 49422, 49930, 50439, 50947, 51456,
  51965, 52475, 52984, 53494, 54004, 54514, 55023, 55533, 56043, 56553, 57063, 57573, 58084, 58594, 59105, 59615,
  60126, 60635, 61146, 61655, 62165, 62675, 63185, 63695, 64205, 64714, 65224, 65734, 66243, 66753, 67262, 67772,
];
const answers = [6, 23];
const echoes = answers.map(bar => ({
  previewMs: beats[4 * bar - 4]!, responseMs: beats[4 * bar]!, lengthMs: 2040,
}));

function chart(d: Difficulty): ChartNote[] {
  const out: ChartNote[] = [];
  const steps = ["0132", "1023", "0321", "1230", "3120", "2301", "3210", "2031"];
  for (let bar = 0; bar < 32; bar++) {
    const response = answers.includes(bar);
    const call = answers.includes(bar + 1);
    const pattern = steps[(bar + Number(call)) % steps.length]!;
    const sustain = !call && !response && bar % 4 === 3 && d !== "easy";
    for (let k = 0; k < 4; k++) {
      if ((d === "easy" && k % 2) || (sustain && k === 3)) continue;
      const i = bar * 4 + k;
      // Crowd Echo expects four evenly spaced lights.
      const ms = response ? beats[bar * 4]! + k * 510 : beats[i]!;
      const lane = Number(pattern[k]);
      out.push([ms, lane, sustain && k === 2 ? 650 : 0]);
      if (d !== "expert" || response || call) continue;
      // Paired backbeat claps and a short pickup into the next bar.
      if (k === 1 && bar % 2 === 0) out.push([ms, 3 - lane, 0]);
      if (k === 3 && bar >= 3 && bar < 31) {
        out.push([Math.round((ms + beats[i + 1]!) / 2), (lane + 2) % 4, 0]);
      }
    }
  }
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

export function bootsBass(url: string): SongEntry {
  const notes = { easy: chart("easy"), normal: chart("normal"), expert: chart("expert") };
  return {
    id: "boots-bass", title: "Boots & Bass", style: "Country arcade",
    credit: "Dad’s Arcade · Suno", bpm: 117.7, durationMs: 68000, length: "1:08",
    beatMs: 60000 / 117.7, barMs: 240000 / 117.7, musicStartMs: beats[0]!,
    version: 1, echoes,
    heads: { easy: notes.easy.length, normal: notes.normal.length, expert: notes.expert.length },
    audio: { kind: "file", url }, charts: { kind: "built", get: d => notes[d] },
    theme: { sky: ["#251741", "#862451", "#ed5535", "#ffb24e"], sun: ["#fff695", "#ff903d"] },
  };
}
