/**
 * The song list. One song ships; the shape is ready for more.
 *
 * A song's audio is either synthesised here (ROOFTOP RUSH) or a file the
 * arcade serves, and its charts either built from its score or JSON files in
 * the kit's [ms, lane, hold] format. Charts read from a file go through the
 * same validator as the built ones and are refused if anything is wrong, so
 * a bad chart can't reach a player. Add a song only with the rights to it.
 */

import {
  chartFor,
  CHART_VERSION,
  HEAD_COUNTS,
  validateChart,
  type ChartNote,
  type Difficulty,
} from "./chart.ts";
import { BPM, ECHOES, SONG_MS, type EchoWindow } from "./song.ts";
import { rooftopRush } from "./synth.ts";

export interface SongEntry {
  /** Stable: part of every personal-best key. */
  id: string;
  title: string;
  bpm: number;
  durationMs: number;
  /** Bumped when any of its charts change. */
  version: number;
  audio: { kind: "synth"; render: () => Promise<AudioBuffer> } | { kind: "file"; url: string };
  charts: { kind: "built"; get: (d: Difficulty) => readonly ChartNote[] } | { kind: "files"; urls: Record<Difficulty, string> };
  echoes?: readonly EchoWindow[];
}

export const SONGS: readonly SongEntry[] = [
  {
    id: "rooftop-rush",
    title: "Rooftop Rush",
    bpm: BPM,
    durationMs: SONG_MS,
    version: CHART_VERSION,
    audio: { kind: "synth", render: rooftopRush },
    charts: { kind: "built", get: chartFor },
    echoes: ECHOES,
  },
];

const decoded = new Map<string, Promise<AudioBuffer>>();

/** The song's audio, made or decoded once and kept for every retry. */
export function loadAudio(song: SongEntry, ctx: BaseAudioContext | null): Promise<AudioBuffer> {
  if (song.audio.kind === "synth") return song.audio.render();
  const url = song.audio.url;
  let p = decoded.get(url);
  if (!p) {
    if (!ctx) return Promise.reject(new Error("Sound isn't ready yet."));
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.arrayBuffer();
      })
      .then((bytes) => new Promise<AudioBuffer>((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject)));
    p.catch(() => decoded.delete(url));
    decoded.set(url, p);
  }
  return p;
}

/** A chart from JSON, checked before it's trusted. */
export function parseChart(json: unknown, durationMs: number, expectedHeads?: number): ChartNote[] {
  if (!Array.isArray(json)) throw new Error("A chart must be a list of notes.");
  const notes = json.map((n): ChartNote => {
    if (!Array.isArray(n) || n.length < 2) throw new Error("A note must be [ms, lane, hold].");
    return [Number(n[0]), Number(n[1]), Number(n[2] ?? 0)];
  });
  const errors = validateChart(notes, durationMs);
  if (errors.length) throw new Error(`Chart problem: ${errors[0]}`);
  if (expectedHeads !== undefined && notes.length !== expectedHeads) {
    throw new Error(`Chart has ${notes.length} notes, expected ${expectedHeads}.`);
  }
  return notes;
}

export async function loadChart(song: SongEntry, difficulty: Difficulty): Promise<readonly ChartNote[]> {
  if (song.charts.kind === "built") return song.charts.get(difficulty);
  const res = await fetch(song.charts.urls[difficulty]);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseChart(await res.json(), song.durationMs, song.id === "rooftop-rush" ? HEAD_COUNTS[difficulty] : undefined);
}
