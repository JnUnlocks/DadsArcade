/**
 * The song list.
 *
 * A song's audio is either synthesised here from its score or a file the
 * arcade serves, and its charts either built from its score or JSON files in
 * the kit's [ms, lane, hold] format. Charts read from a file go through the
 * same validator as the built ones and are refused if anything is wrong, so
 * a bad chart can't reach a player.
 *
 * Add a song only with the rights to it: Beat Bolt's own, or music in the
 * public domain (The Entertainer, 1902; When the Saints, traditional). Never
 * a film or chart hit, however it's played.
 */

import { chartFor, CHART_VERSION, validateChart, type ChartNote, type Difficulty } from "./chart.ts";
import { echoesOf, lengthLabel, timing, type EchoWindow, type SongScore } from "./score.ts";
import { ROOFTOP_RUSH } from "./song.ts";
import { renderSong, ROOFTOP_ARRANGEMENT, type Arrangement } from "./synth.ts";
import { ENTERTAINER, ENTERTAINER_ARRANGEMENT } from "./tracks/entertainer.ts";
import { SAINTS, SAINTS_ARRANGEMENT } from "./tracks/saints.ts";
import { WISHING_STAR, WISHING_STAR_ARRANGEMENT } from "./tracks/wishingStar.ts";

/** The sky behind the rooftop, per song: top to horizon, and the sun. */
export interface SkyTheme {
  sky: readonly [string, string, string, string];
  sun: readonly [string, string];
}

export interface SongEntry {
  /** Stable: part of every personal-best key. */
  id: string;
  title: string;
  style: string;
  credit: string;
  bpm: number;
  durationMs: number;
  /** "1:08" */
  length: string;
  /** Bumped when any of its charts change. */
  version: number;
  heads: Readonly<Record<Difficulty, number>>;
  /** The song's own clock: the count-in clicks follow its beat. */
  beatMs: number;
  barMs: number;
  musicStartMs: number;
  audio: { kind: "synth"; render: () => Promise<AudioBuffer> } | { kind: "file"; url: string };
  charts: { kind: "built"; get: (d: Difficulty) => readonly ChartNote[] } | { kind: "files"; urls: Record<Difficulty, string> };
  echoes: readonly EchoWindow[];
  theme: SkyTheme;
}

function synthSong(score: SongScore, arrangement: Arrangement, theme: SkyTheme, version = CHART_VERSION): SongEntry {
  const t = timing(score);
  return {
    id: score.id,
    title: score.title,
    style: score.style,
    credit: score.credit,
    bpm: score.bpm,
    durationMs: t.songMs,
    length: lengthLabel(score),
    version,
    heads: score.heads,
    beatMs: t.beatMs,
    barMs: t.barMs,
    musicStartMs: t.musicStartMs,
    audio: { kind: "synth", render: () => renderSong(score, arrangement) },
    charts: { kind: "built", get: (d) => chartFor(score, d) },
    echoes: echoesOf(score),
    theme,
  };
}

export const SONGS: readonly SongEntry[] = [
  synthSong(ROOFTOP_RUSH, ROOFTOP_ARRANGEMENT, {
    sky: ["#0d0626", "#2a0c55", "#7a1d78", "#e2477e"],
    sun: ["#ffd36b", "#ff4f8b"],
  }),
  synthSong(WISHING_STAR, WISHING_STAR_ARRANGEMENT, {
    sky: ["#030a24", "#0b1d52", "#27408f", "#7b8fe0"],
    sun: ["#fff6c2", "#ffd36b"],
  }),
  synthSong(SAINTS, SAINTS_ARRANGEMENT, {
    sky: ["#1a0b1e", "#4a1638", "#a8452e", "#ffa24a"],
    sun: ["#fff0a0", "#ff7a2f"],
  }),
  synthSong(ENTERTAINER, ENTERTAINER_ARRANGEMENT, {
    sky: ["#04161a", "#0b3a3f", "#1f7a6b", "#7fd6a8"],
    sun: ["#fff3c4", "#ffb347"],
  }),
];

export function songById(id: string | undefined): SongEntry {
  return SONGS.find((s) => s.id === id) ?? SONGS[0]!;
}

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
  return parseChart(await res.json(), song.durationMs, song.heads[difficulty]);
}
