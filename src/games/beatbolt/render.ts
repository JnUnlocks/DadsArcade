/**
 * Beat Bolt's drawing: the rooftop, the four lanes, the note caps, the HUD.
 *
 * All vector, like the rest of the arcade. The skyline is painted once into
 * a cached canvas (it is hundreds of windows) and only the things that move
 * -- spotlights, signs, the crowd, the notes -- are drawn each frame.
 */

import type { View } from "../../core/view.ts";

export const FONT = "ui-monospace, Menlo, Consolas, monospace";
export const DISPLAY_FONT = '"Arial Black", "Helvetica Neue", Impact, system-ui, sans-serif';

/** Lane colours, left to right, from the four pads on the cabinet art. */
export const LANE_COLORS = ["#36e6ff", "#ff4fc8", "#ffc93a", "#a45cff"] as const;
const LANE_LIGHT = ["#d2fcff", "#ffd6f2", "#fff2bf", "#e6d4ff"] as const;
const LANE_DARK = ["#0a7890", "#9c1c78", "#b0700f", "#552399"] as const;

const NAVY = "#0a0630";
const SCRIM = "rgba(8, 6, 34, 0.84)";

export interface Layout {
  /** What the canvas actually shows, in world units (wider than 360 on a tablet). */
  left: number;
  right: number;
  top: number;
  bottom: number;
  w: number;
  insetTop: number;
  insetBottom: number;
  stageX: number;
  stageW: number;
  laneW: number;
  capW: number;
  capH: number;
  /** Top of the stage, under the HUD band. */
  stageTop: number;
  /** Where notes appear. */
  spawnY: number;
  /** The line notes meet. */
  hitY: number;
  /** The rooftop's railing, where sky meets floor. */
  horizon: number;
}

/** Height of the HUD band under the top inset. */
export const HUD_BAND = 88;

export function computeLayout(view: View): Layout {
  const left = Math.min(0, view.toWorldX(0));
  const right = Math.max(view.w, view.toWorldX(window.innerWidth));
  const top = Math.min(0, view.toWorldY(0));
  const bottom = Math.max(view.h, view.toWorldY(window.innerHeight));
  const stageW = Math.min(view.w * 0.94, view.toWorldDistance(540));
  const stageX = (view.w - stageW) / 2;
  const laneW = stageW / 4;
  const capW = laneW * 0.84;
  const stageTop = view.insetTop + HUD_BAND;
  const usable = view.h - view.insetBottom - stageTop;
  const hitY = stageTop + usable * 0.79;
  return {
    left,
    right,
    top,
    bottom,
    w: view.w,
    insetTop: view.insetTop,
    insetBottom: view.insetBottom,
    stageX,
    stageW,
    laneW,
    capW,
    capH: capW * 0.44,
    stageTop,
    spawnY: stageTop,
    hitY,
    horizon: stageTop + usable * 0.2,
  };
}

/** The lane under a world x, or -1 outside the stage. */
export function laneAt(L: Layout, x: number): number {
  if (x < L.stageX || x >= L.stageX + L.stageW) return -1;
  return Math.min(3, Math.floor((x - L.stageX) / L.laneW));
}

export function laneCenter(L: Layout, lane: number): number {
  return L.stageX + L.laneW * (lane + 0.5);
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.lineTo(x + w - k, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + k);
  ctx.lineTo(x + w, y + h - k);
  ctx.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
  ctx.lineTo(x + k, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - k);
  ctx.lineTo(x, y + k);
  ctx.quadraticCurveTo(x, y, x + k, y);
  ctx.closePath();
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ----- The rooftop -----

let backdrop: { key: string; canvas: HTMLCanvasElement } | null = null;

/** Sky, sun, skyline, railing and floor: painted once per screen size. */
/** A song's sky: four stops from the top down to the horizon, and the sun's two. */
export interface Sky {
  sky: readonly [string, string, string, string];
  sun: readonly [string, string];
}

const DEFAULT_SKY: Sky = { sky: ["#0d0626", "#2a0c55", "#7a1d78", "#e2477e"], sun: ["#ffd36b", "#ff4f8b"] };

export function drawBackdrop(ctx: CanvasRenderingContext2D, L: Layout, hc: boolean, theme: Sky = DEFAULT_SKY): void {
  const m = ctx.getTransform();
  const px = Math.min(2, Math.max(1, Math.hypot(m.a, m.b)));
  const key = [L.left, L.top, L.right, L.bottom, L.horizon, px, hc, theme.sky.join(""), theme.sun.join("")]
    .map((v) => (typeof v === "number" ? v.toFixed(1) : v))
    .join(",");
  if (!backdrop || backdrop.key !== key) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil((L.right - L.left) * px);
    canvas.height = Math.ceil((L.bottom - L.top) * px);
    const c = canvas.getContext("2d");
    if (c) {
      c.setTransform(px, 0, 0, px, -L.left * px, -L.top * px);
      paintRooftop(c, L, hc, theme);
    }
    backdrop = { key, canvas };
  }
  ctx.drawImage(backdrop.canvas, L.left, L.top, L.right - L.left, L.bottom - L.top);
}

function paintRooftop(c: CanvasRenderingContext2D, L: Layout, hc: boolean, theme: Sky): void {
  const H = L.horizon;
  const W = L.right - L.left;
  const sky = c.createLinearGradient(0, L.top, 0, H);
  sky.addColorStop(0, theme.sky[0]);
  sky.addColorStop(0.45, theme.sky[1]);
  sky.addColorStop(0.78, theme.sky[2]);
  sky.addColorStop(1, theme.sky[3]);
  c.fillStyle = sky;
  c.fillRect(L.left, L.top, W, H - L.top);

  const r = rng(7);
  c.fillStyle = "#ffffff";
  for (let i = 0; i < 70; i++) {
    const x = L.left + r() * W;
    const y = L.top + r() * (H - L.top) * 0.6;
    c.globalAlpha = 0.3 + r() * 0.6;
    c.fillRect(x, y, r() < 0.15 ? 2 : 1, r() < 0.15 ? 2 : 1);
  }
  c.globalAlpha = 1;

  // The setting sun, striped like an old poster.
  const sunX = L.w * 0.5;
  const sunR = 34;
  const sun = c.createLinearGradient(0, H - sunR, 0, H);
  sun.addColorStop(0, theme.sun[0]);
  sun.addColorStop(1, theme.sun[1]);
  c.save();
  c.beginPath();
  c.arc(sunX, H - 6, sunR, Math.PI, 0);
  c.clip();
  c.fillStyle = sun;
  c.fillRect(sunX - sunR, H - sunR - 6, sunR * 2, sunR);
  c.fillStyle = theme.sky[2];
  for (let k = 0; k < 4; k++) c.fillRect(sunX - sunR, H - 18 + k * 4, sunR * 2, 1 + k * 0.6);
  c.restore();

  // Skyline: far row dim, near row with lit windows.
  const windowColors = ["#46e0ff", "#ff5ad8", "#ffd34d", "#b98bff"];
  for (const [shade, minH, maxH, lit] of [
    ["#2b1260", 26, 60, 0.25],
    ["#1a0a40", 30, 86, 0.55],
  ] as const) {
    let x = L.left - 6;
    while (x < L.right + 6) {
      const bw = 14 + r() * 22;
      const bh = minH + r() * (maxH - minH);
      c.fillStyle = shade;
      c.fillRect(x, H - bh, bw, bh);
      for (let wy = H - bh + 4; wy < H - 6; wy += 6) {
        for (let wx = x + 3; wx < x + bw - 3; wx += 5) {
          if (r() < lit) {
            c.fillStyle = windowColors[Math.floor(r() * 4)]!;
            c.globalAlpha = 0.45 + r() * 0.45;
            c.fillRect(wx, wy, 2, 3);
          }
        }
      }
      c.globalAlpha = 1;
      x += bw + 1 + r() * 3;
    }
  }

  // The spire, right of centre.
  const sx = L.w * 0.66;
  c.fillStyle = "#1d0b47";
  c.fillRect(sx - 9, H - 118, 18, 118);
  c.fillRect(sx - 5, H - 134, 10, 16);
  c.fillRect(sx - 1, H - 156, 2, 22);
  c.fillStyle = "#46e0ff";
  for (let wy = H - 112; wy < H - 6; wy += 7) {
    c.globalAlpha = 0.5;
    c.fillRect(sx - 6, wy, 3, 3);
    c.fillRect(sx + 3, wy, 3, 3);
  }
  c.globalAlpha = 1;
  c.fillStyle = "#ff4f8b";
  c.fillRect(sx - 1.5, H - 158, 3, 3);

  // Floor of the rooftop.
  const floor = c.createLinearGradient(0, H, 0, L.bottom);
  floor.addColorStop(0, "#160a45");
  floor.addColorStop(0.25, NAVY);
  floor.addColorStop(1, "#05031a");
  c.fillStyle = floor;
  c.fillRect(L.left, H, W, L.bottom - H);

  // Railing, with a string of lights along it.
  c.fillStyle = "#3a2475";
  c.fillRect(L.left, H - 14, W, 3);
  c.fillRect(L.left, H - 6, W, 2);
  for (let x = L.left + 4; x < L.right; x += 26) c.fillRect(x, H - 14, 3, 14);
  for (let x = L.left + 3; x < L.right; x += 9) {
    const sag = Math.sin(((x - L.left) / 52) * Math.PI) * 2.5;
    c.fillStyle = "rgba(255, 200, 80, 0.25)";
    c.fillRect(x - 1.5, H - 19 + Math.abs(sag) - 1.5, 5, 5);
    c.fillStyle = "#ffd36b";
    c.fillRect(x, H - 18 + Math.abs(sag), 2, 2);
  }

  // Speaker stacks at either side.
  for (const side of [0, 1]) {
    const bw = 30;
    const x = side === 0 ? L.left : L.right - bw;
    c.fillStyle = "#170b38";
    c.fillRect(x, H - 96, bw, 96);
    c.strokeStyle = "#4a2f8f";
    c.lineWidth = 1;
    c.strokeRect(x + 0.5, H - 95.5, bw - 1, 95);
    for (const [cy, rad, col] of [
      [H - 74, 8, "#ff4fc8"],
      [H - 38, 11, "#36e6ff"],
    ] as const) {
      c.strokeStyle = col;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(x + bw / 2, cy, rad, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = "#0a0420";
      c.beginPath();
      c.arc(x + bw / 2, cy, rad * 0.45, 0, Math.PI * 2);
      c.fill();
    }
  }

  if (hc) {
    c.fillStyle = "rgba(0, 0, 0, 0.35)";
    c.fillRect(L.left, L.top, W, L.bottom - L.top);
  }
}

// ----- Things that move with the music -----

const SIGNS = ["BEAT", "BOLT", "LIVE", "LOUD", "ECHO", "ENCORE"] as const;
export const SIGN_COUNT = SIGNS.length;

export interface LiveScene {
  /** Song position in beats (may be negative in the count-in). */
  beat: number;
  /** 0-1: how lit up the rooftop is, from the combo. */
  energy: number;
  fever: boolean;
  signs: readonly boolean[];
  reduced: boolean;
  hc: boolean;
}

export function drawLive(ctx: CanvasRenderingContext2D, L: Layout, s: LiveScene): void {
  const H = L.horizon;

  // Spotlights from the top corners.
  const sweep = s.reduced ? 0 : Math.sin((s.beat * Math.PI) / 4) * 0.22;
  const beams: [number, number, string][] = [
    [L.left + 14, 0.55 + sweep, "rgba(70, 224, 255, 0.10)"],
    [L.left + 40, 0.85 - sweep, "rgba(255, 79, 200, 0.09)"],
    [L.right - 40, Math.PI - 0.85 + sweep, "rgba(255, 79, 200, 0.09)"],
    [L.right - 14, Math.PI - 0.55 - sweep, "rgba(70, 224, 255, 0.10)"],
  ];
  const reach = H - L.top + 40;
  for (const [x, angle, color] of beams) {
    const y0 = L.top + L.insetTop + 6;
    const spread = 0.09 + s.energy * 0.04;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + Math.cos(angle - spread) * reach, y0 + Math.sin(angle - spread) * reach);
    ctx.lineTo(x + Math.cos(angle + spread) * reach, y0 + Math.sin(angle + spread) * reach);
    ctx.closePath();
    ctx.fill();
  }

  // Neon signs on the skyline: dark until earned.
  const positions = [0.1, 0.28, 0.46, 0.63, 0.8, 0.94];
  ctx.font = `bold 8px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  positions.forEach((fx, i) => {
    const x = L.left + (L.right - L.left) * fx;
    const y = H - 58 + (i % 2) * 16;
    const label = SIGNS[i]!;
    const w = label.length * 6 + 10;
    const lit = s.signs[i] === true;
    const color = LANE_COLORS[i % 4]!;
    ctx.fillStyle = lit ? "rgba(10, 4, 30, 0.85)" : "rgba(10, 4, 30, 0.7)";
    rr(ctx, x - w / 2, y - 7, w, 14, 3);
    ctx.fill();
    ctx.lineWidth = lit ? 1.6 : 1;
    ctx.strokeStyle = lit ? color : "rgba(140, 120, 190, 0.35)";
    ctx.stroke();
    if (lit && !s.hc) {
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = lit ? color : "rgba(140, 120, 190, 0.45)";
    ctx.fillText(label, x, y + 0.5);
  });

  // Confetti stays behind the lanes. Fever is visual only.
  if (s.fever && !s.hc) {
    ctx.save();
    for (let i = 0; i < 36; i++) {
      const t = (i * 0.618 + (s.reduced ? 0 : s.beat / 8)) % 1;
      const x = i % 2 ? L.stageX - 5 : L.stageX + L.stageW + 5;
      const y = L.stageTop + t * (L.hitY - L.stageTop);
      ctx.fillStyle = ["#ffc93a", "#5ef3ff", "#ff4fc8"][i % 3]!;
      ctx.fillRect(x - 2, y, 4, 6);
    }
    ctx.restore();
  }

  // The crowd along the bottom, bouncing harder as the combo grows.
  const base = L.bottom - Math.max(6, L.insetBottom * 0.4);
  const r = rng(99);
  const step = 15;
  for (let x = L.left - 4; x < L.right + step; x += step) {
    const phase = r();
    const bob = s.reduced ? 0 : Math.max(0, Math.sin((s.beat + phase * 0.5) * Math.PI)) * (1.5 + s.energy * 5);
    const hx = x + (r() - 0.5) * 6;
    const hy = base - 22 - r() * 6 - bob;
    ctx.fillStyle = s.hc ? "#000000" : "#05021a";
    ctx.beginPath();
    ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    rr(ctx, hx - 9, hy + 5, 18, base - hy, 6);
    ctx.fill();
    if (s.energy > 0.35 && phase > 0.55) {
      // An arm up with a glow stick.
      const armUp = 14 + s.energy * 6 + bob * 0.5;
      ctx.strokeStyle = "#05021a";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx + 6, hy + 7);
      ctx.lineTo(hx + 9, hy - armUp + 10);
      ctx.stroke();
      ctx.fillStyle = LANE_COLORS[Math.floor(phase * 40) % 4]!;
      ctx.fillRect(hx + 8, hy - armUp + 1, 2.5, 9);
    }
  }
}

// ----- The stage -----

export function drawRails(ctx: CanvasRenderingContext2D, L: Layout, flash: readonly number[], hc: boolean): void {
  const top = L.stageTop;
  const height = L.bottom - top;
  const rail = ctx.createLinearGradient(0, top, 0, top + 40);
  rail.addColorStop(0, hc ? "rgba(0,0,0,0.4)" : "rgba(10, 8, 40, 0)");
  rail.addColorStop(1, hc ? "rgba(0,0,0,0.88)" : "rgba(10, 8, 40, 0.6)");
  ctx.fillStyle = rail;
  ctx.fillRect(L.stageX, top, L.stageW, height);

  for (let lane = 0; lane < 4; lane++) {
    const a = flash[lane] ?? 0;
    if (a <= 0) continue;
    const x = L.stageX + lane * L.laneW;
    const g = ctx.createLinearGradient(0, L.hitY - 150, 0, L.hitY + 20);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, LANE_COLORS[lane]!);
    ctx.globalAlpha = 0.34 * a;
    ctx.fillStyle = g;
    ctx.fillRect(x, L.hitY - 150, L.laneW, 170);
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = hc ? "rgba(255,255,255,0.4)" : "rgba(160, 170, 255, 0.14)";
  for (let k = 0; k <= 4; k++) {
    ctx.fillRect(Math.round(L.stageX + k * L.laneW) - 0.5, top + 12, 1, height - 12);
  }
  ctx.fillStyle = hc ? "#ffffff" : "rgba(255,255,255,0.22)";
  ctx.fillRect(L.stageX, L.hitY - 0.5, L.stageW, 1);
}

function glyph(ctx: CanvasRenderingContext2D, lane: number, cx: number, cy: number, s: number): void {
  ctx.beginPath();
  if (lane === 0) {
    ctx.arc(cx, cy, s * 0.42, 0, Math.PI * 2);
  } else if (lane === 1) {
    ctx.moveTo(cx, cy - s * 0.52);
    ctx.lineTo(cx + s * 0.46, cy);
    ctx.lineTo(cx, cy + s * 0.52);
    ctx.lineTo(cx - s * 0.46, cy);
    ctx.closePath();
  } else if (lane === 2) {
    const p: [number, number][] = [
      [0.12, -0.56],
      [-0.34, 0.06],
      [-0.02, 0.06],
      [-0.14, 0.56],
      [0.34, -0.08],
      [0.02, -0.08],
    ];
    p.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * s, cy + y * s) : ctx.moveTo(cx + x * s, cy + y * s)));
    ctx.closePath();
  } else {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? s * 0.22 : s * 0.52;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
  }
}

export type CapMode = "note" | "receptor" | "pressed" | "missed";

/** A note cap (or its receptor at the line), centred on (cx, cy). */
export function drawCap(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  lane: number,
  cx: number,
  cy: number,
  mode: CapMode,
  hc: boolean,
): void {
  const w = L.capW;
  const h = L.capH;
  const x = cx - w / 2;
  const y = cy - h / 2;
  const color = LANE_COLORS[lane]!;
  if (mode === "receptor" || mode === "pressed") {
    rr(ctx, x, y, w, h, h * 0.32);
    ctx.fillStyle = mode === "pressed" ? color : "rgba(8, 6, 34, 0.55)";
    ctx.globalAlpha = mode === "pressed" ? 0.5 : 1;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = hc ? 2.5 : 2;
    ctx.strokeStyle = mode === "pressed" ? "#ffffff" : color;
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = mode === "pressed" ? "#ffffff" : color;
    glyph(ctx, lane, cx, cy, h * 0.62);
    ctx.stroke();
    return;
  }
  ctx.globalAlpha = mode === "missed" ? 0.32 : 1;
  // Body: light top, the lane colour, a dark lip underneath.
  rr(ctx, x, y + 2, w, h, h * 0.32);
  ctx.fillStyle = LANE_DARK[lane]!;
  ctx.fill();
  rr(ctx, x, y, w, h - 1, h * 0.32);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, LANE_LIGHT[lane]!);
  g.addColorStop(0.45, color);
  g.addColorStop(1, LANE_DARK[lane]!);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = hc ? 2.5 : 1.5;
  ctx.strokeStyle = hc ? "#ffffff" : "rgba(10, 4, 30, 0.9)";
  ctx.stroke();
  // Shine.
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  rr(ctx, x + w * 0.12, y + h * 0.12, w * 0.76, h * 0.22, h * 0.1);
  ctx.fill();
  // The lane's shape, so colour is never the only clue.
  glyph(ctx, lane, cx, cy + 0.5, h * 0.62);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(10, 4, 30, 0.85)";
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** A hold's trail, drawn behind the caps, from head to tail. */
export function drawTrail(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  lane: number,
  cx: number,
  yHead: number,
  yTail: number,
  held: boolean,
  missed: boolean,
  hc: boolean,
): void {
  const top = Math.max(L.spawnY, Math.min(yHead, yTail));
  const bottom = Math.max(yHead, yTail);
  if (bottom <= top) return;
  const w = L.capW * 0.36;
  ctx.globalAlpha = missed ? 0.22 : held ? 0.9 : 0.6;
  ctx.fillStyle = LANE_DARK[lane]!;
  rr(ctx, cx - w / 2, top, w, bottom - top, w / 2);
  ctx.fill();
  ctx.fillStyle = held ? LANE_LIGHT[lane]! : LANE_COLORS[lane]!;
  ctx.fillRect(cx - w * 0.18, top + 3, w * 0.36, Math.max(0, bottom - top - 6));
  if (hc) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#ffffff";
    rr(ctx, cx - w / 2, top, w, bottom - top, w / 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** The gold spark trail, won through Crowd Echo: cosmetic only. */
export function drawSparks(ctx: CanvasRenderingContext2D, L: Layout, cx: number, cy: number, t: number, reduced: boolean): void {
  for (let i = 0; i < 4; i++) {
    const flicker = reduced ? 0.7 : 0.45 + 0.55 * Math.abs(Math.sin(t / 90 + i * 1.7 + cx));
    const y = cy - L.capH / 2 - 6 - i * 8;
    const x = cx + (reduced ? 0 : Math.sin(t / 140 + i * 2.1 + cx) * 5);
    const s = 3.2 - i * 0.6;
    ctx.globalAlpha = flicker * (1 - i * 0.2);
    ctx.fillStyle = i === 0 ? "#fff6c2" : "#ffc93a";
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ----- Words on the stage -----

/** Text that reads on any background without a glow: a dark outline, then the fill. */
export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = "center",
  font = FONT,
): void {
  ctx.font = `900 ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(3, size / 5);
  ctx.strokeStyle = "#07041c";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** A navy box behind words, so they're legible over notes and lights. */
export function scrimBox(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = SCRIM;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
}

/** Wrap to lines no wider than maxW. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function drawCaption(ctx: CanvasRenderingContext2D, L: Layout, text: string, y: number): void {
  ctx.font = `700 14px ${FONT}`;
  const lines = wrap(ctx, text, L.stageW - 40);
  const h = lines.length * 20 + 16;
  scrimBox(ctx, L.stageX + 10, y, L.stageW - 20, h);
  lines.forEach((line, i) => drawText(ctx, line, L.w / 2, y + 18 + i * 20, 14, "#ffffff"));
}

export interface HudInfo {
  score: number;
  combo: number;
  progress: number;
  label: string;
  hc: boolean;
}

export function drawHud(ctx: CanvasRenderingContext2D, L: Layout, hud: HudInfo): void {
  const bandBottom = L.stageTop;
  ctx.fillStyle = hud.hc ? "#04030f" : SCRIM;
  ctx.fillRect(L.left, L.top, L.right - L.left, bandBottom - L.top);
  const g = ctx.createLinearGradient(L.stageX, 0, L.stageX + L.stageW, 0);
  LANE_COLORS.forEach((c, i) => g.addColorStop(i / 3, c));
  ctx.fillStyle = g;
  ctx.fillRect(L.left, bandBottom - 1.5, L.right - L.left, 1.5);

  const y0 = L.insetTop;
  drawText(ctx, hud.score.toLocaleString("en-US"), 14, y0 + 26, 22, "#ffffff", "left");
  ctx.font = `700 10px ${FONT}`;
  ctx.textAlign = "left";
  ctx.fillStyle = "#b9c4ff";
  ctx.fillText(hud.label, 14, y0 + 50);
  if (hud.combo >= 2) {
    drawText(ctx, `${hud.combo}`, L.w - 108, y0 + 24, 20, "#ffc93a", "right");
    ctx.font = `700 9px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffe6a8";
    ctx.fillText(hud.combo >= 25 ? "FEVER" : "COMBO", L.w - 108, y0 + 44);
  }
  // Song progress.
  const px = 14;
  const pw = L.w - 28;
  const py = y0 + 70;
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  rr(ctx, px, py, pw, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = g;
  rr(ctx, px, py, Math.max(5, pw * Math.max(0, Math.min(1, hud.progress))), 5, 2.5);
  ctx.fill();
}

export interface EchoLights {
  mode: "watch" | "turn";
  /** How many of the four beats are showing. */
  shown: number;
  lanes: readonly (readonly number[])[];
  hc: boolean;
}

/** Crowd Echo's four numbered rooftop lights. */
export function drawEchoLights(ctx: CanvasRenderingContext2D, L: Layout, e: EchoLights): void {
  const boxW = 46;
  const gap = 8;
  const total = boxW * 4 + gap * 3;
  const x0 = L.w / 2 - total / 2;
  const y = L.stageTop + 10;
  scrimBox(ctx, x0 - 10, y - 4, total + 20, 64);
  drawText(ctx, e.mode === "watch" ? "CROWD ECHO · WATCH" : "YOUR TURN!", L.w / 2, y + 9, 11, e.mode === "watch" ? "#b9c4ff" : "#ffc93a");
  for (let k = 0; k < 4; k++) {
    const bx = x0 + k * (boxW + gap);
    const by = y + 20;
    const on = k < e.shown;
    ctx.fillStyle = on ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.04)";
    rr(ctx, bx, by, boxW, 34, 6);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = on ? "#ffffff" : "rgba(255,255,255,0.25)";
    ctx.stroke();
    ctx.font = `700 9px ${FONT}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = on ? "#ffffff" : "rgba(255,255,255,0.45)";
    ctx.fillText(String(k + 1), bx + 4, by + 3);
    // Four little lane slots, the beat's lane lit.
    const lanes = e.lanes[k] ?? [];
    for (let lane = 0; lane < 4; lane++) {
      const sx = bx + 6 + lane * 9.5;
      const sy = by + 18;
      const lit = on && lanes.includes(lane);
      ctx.fillStyle = lit ? LANE_COLORS[lane]! : "rgba(255,255,255,0.12)";
      rr(ctx, sx, sy, 7.5, 10, 2);
      ctx.fill();
      if (lit && e.hc) {
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
      }
    }
  }
}

// ----- The cabinet's icon: BOLT, in his headphones -----

export function drawBeatBoltIcon(ctx: CanvasRenderingContext2D, size: number): void {
  const s = size / 100;
  ctx.save();
  ctx.scale(s, s);
  const bg = ctx.createLinearGradient(0, 0, 0, 100);
  bg.addColorStop(0, "#1c0b44");
  bg.addColorStop(1, "#0a0428");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 100, 100);

  // Equaliser bars either side.
  const bars = [
    [6, 5],
    [13, 7],
    [80, 6],
    [87, 4],
  ];
  for (const [x, n] of bars) {
    for (let k = 0; k < n!; k++) {
      ctx.fillStyle = k > n! - 3 ? "#ff4fc8" : k > n! - 5 ? "#a45cff" : "#36e6ff";
      ctx.fillRect(x!, 66 - k * 5, 6, 3.5);
    }
  }

  // Four pads along the bottom.
  LANE_COLORS.forEach((c, i) => {
    const x = 6 + i * 23;
    ctx.fillStyle = LANE_DARK[i]!;
    rr(ctx, x, 82, 20, 11, 2);
    ctx.fill();
    ctx.fillStyle = c;
    rr(ctx, x, 80, 20, 10, 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.fillRect(x + 3, 81.5, 14, 2);
  });

  // Headphone band.
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#36e6ff";
  ctx.beginPath();
  ctx.arc(50, 40, 27, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  // BOLT himself.
  const bolt: [number, number][] = [
    [62, 12],
    [30, 50],
    [47, 50],
    [36, 82],
    [72, 40],
    [54, 40],
    [66, 12],
  ];
  ctx.beginPath();
  bolt.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = "#fffbe8";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#ffcf1f";
  ctx.stroke();

  // Ear cups.
  for (const [x, c] of [
    [24, "#ff4fc8"],
    [76, "#ff4fc8"],
  ] as const) {
    ctx.fillStyle = "#6b2fd0";
    rr(ctx, x - 7, 32, 14, 18, 5);
    ctx.fill();
    ctx.fillStyle = c;
    rr(ctx, x - 5, 34, 10, 14, 4);
    ctx.fill();
  }

  // Face.
  ctx.fillStyle = "#14082e";
  ctx.fillRect(45, 36, 4, 6);
  ctx.fillRect(56, 36, 4, 6);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(46, 37, 1.5, 2);
  ctx.fillRect(57, 37, 1.5, 2);
  ctx.fillStyle = "#ff5aa8";
  ctx.beginPath();
  ctx.arc(52, 46, 3.5, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 90, 168, 0.6)";
  ctx.fillRect(41, 43, 3, 2);
  ctx.fillRect(61, 43, 3, 2);

  // Sparkles.
  ctx.fillStyle = "#ffe14d";
  for (const [x, y] of [
    [16, 16],
    [86, 18],
  ]) {
    ctx.fillRect(x! - 0.75, y! - 4, 1.5, 8);
    ctx.fillRect(x! - 4, y! - 0.75, 8, 1.5);
  }
  ctx.restore();
}

/** The title-card logo, as markup: BEAT over BOLT, split by a lightning bolt. */
export const LOGO_SVG = `<svg viewBox="0 0 320 168" role="img" aria-label="Beat Bolt" class="bb-logo">
<defs>
<linearGradient id="bbBeat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbffe0"/><stop offset=".45" stop-color="#5ef3ff"/><stop offset="1" stop-color="#22c8f0"/></linearGradient>
<linearGradient id="bbBolt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff58a"/><stop offset=".5" stop-color="#ffc21f"/><stop offset="1" stop-color="#ff7a1a"/></linearGradient>
</defs>
<g fill="#ff4fc8"><rect x="6" y="44" width="40" height="5"/><rect x="18" y="56" width="26" height="4"/><rect x="274" y="112" width="40" height="5"/><rect x="278" y="124" width="26" height="4"/></g>
<g fill="#36e6ff"><rect x="0" y="66" width="34" height="4"/><rect x="286" y="96" width="30" height="4"/></g>
<polygon points="196,0 150,74 178,74 132,168 214,64 184,64 222,0" fill="#ffe14d" stroke="#ff4fc8" stroke-width="5" stroke-linejoin="round"/>
<g font-family='"Arial Black", Impact, system-ui, sans-serif' font-weight="900" font-style="italic" text-anchor="middle" stroke="#150836" stroke-width="10" stroke-linejoin="round" paint-order="stroke">
<text x="160" y="76" font-size="66" fill="url(#bbBeat)" letter-spacing="2">BEAT</text>
<text x="164" y="146" font-size="66" fill="url(#bbBolt)" letter-spacing="2">BOLT</text>
</g>
</svg>`;
