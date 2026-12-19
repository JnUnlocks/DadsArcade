import type { ChartNote, Difficulty } from "../chart.ts";
import type { SongEntry } from "../songs.ts";

// Suno f4a6958e-410d-404a-875a-579ab54f67e6, original untrimmed take.
// Leave six beats for the four clicks and pickup. Use the measured beat
// positions, not the requested 120 BPM, which drifts by over a second.
const beats = [
  2927, 3417, 3906, 4396, 4886, 5375, 5866, 6355, 6845, 7335, 7824, 8313, 8802, 9291, 9781, 10269,
  10758, 11247, 11736, 12225, 12714, 13203, 13692, 14182, 14671, 15161, 15650, 16139, 16629, 17119, 17608, 18097,
  18587, 19076, 19565, 20054, 20543, 21032, 21521, 22011, 22499, 22988, 23477, 23966, 24455, 24943, 25432, 25921,
  26410, 26899, 27388, 27876, 28366, 28854, 29343, 29832, 30321, 30810, 31299, 31788, 32277, 32766, 33255, 33744,
  34233, 34722, 35211, 35700, 36189, 36678, 37167, 37656, 38145, 38634, 39123, 39612, 40101, 40590, 41079, 41567,
  42056, 42545, 43034, 43522, 44011, 44500, 44988, 45478, 45966, 46455, 46944, 47433, 47922, 48410, 48899, 49388,
  49877, 50366, 50855, 51344, 51832, 52321, 52810, 53299, 53787, 54276, 54765, 55254, 55743, 56232, 56721, 57210,
  57699, 58188, 58678, 59167, 59656, 60144, 60633, 61122, 61609, 62097, 62585, 63072, 63560, 64048, 64536, 65025,
  65514, 66004, 66494, 66984, 67474, 67964,
];
const phrases = ["0123", "3210", "0213", "3120", "1032", "2301", "0312", "2130"];
const answers = [8, 24];
const echoes = answers.map(bar => ({
  previewMs: beats[4 * bar - 4]!, responseMs: beats[4 * bar]!, lengthMs: 1960,
}));

function chart(d: Difficulty): ChartNote[] {
  const out: ChartNote[] = [];
  for (let bar = 0; bar < 33; bar++) {
    const response = answers.includes(bar);
    const call = answers.includes(bar + 1);
    const pattern = phrases[(bar + Number(call)) % phrases.length]!;
    const hold = d !== "easy" && bar % 4 === 2;
    for (let k = 0; k < 4; k++) {
      if ((d === "easy" && k % 2) || (hold && k === 3)) continue;
      const i = bar * 4 + k;
      // The echo light renderer needs exact subdivisions in its response bar.
      const ms = response ? beats[bar * 4]! + 490 * k : beats[i]!;
      const lane = Number(pattern[k]);
      out.push([ms, lane, hold && k === 2 ? 735 : 0]);
      if (d !== "expert" || call || response) continue;
      if (bar % 4 === 1 && k === 0) out.push([ms, (lane + 2) % 4, 0]);
      if (bar >= 4 && (k === 1 || k === 3) && bar !== 32) {
        out.push([Math.round((ms + beats[i + 1]!) / 2), (lane + 2) % 4, 0]);
      }
    }
  }
  return out.sort((a,b) => a[0] - b[0] || a[1] - b[1]);
}

export function neonOverdrive(url: string): SongEntry {
  const notes = { easy: chart("easy"), normal: chart("normal"), expert: chart("expert") };
  return {
    id: "neon-overdrive", title: "Neon Overdrive", style: "Festival EDM",
    credit: "Dad’s Arcade · Suno", bpm: 122.7, durationMs: 68400, length: "1:08",
    beatMs: 60000 / 122.7, barMs: 240000 / 122.7, musicStartMs: beats[0]!,
    version: 1, echoes,
    heads: { easy: notes.easy.length, normal: notes.normal.length, expert: notes.expert.length },
    audio: { kind: "file", url }, charts: { kind: "built", get: d => notes[d] },
    theme: { sky: ["#060521","#152580","#bd1fbc","#ff546f"], sun: ["#7afff7","#08b2ff"] },
  };
}
