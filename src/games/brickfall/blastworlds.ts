/**
 * BRICK BLAST's twelve worlds.
 *
 * The board, the pieces and the points are the same in every one: a world is
 * where you are, not how it plays. It changes the sky, the scenery, what the
 * bricks are made of, what drifts past behind them, and the tune
 * (blastmusic.ts). A new one opens every eighteen lines, and after the twelfth
 * they come round again, so there is always somewhere to get to -- the levels
 * stop at thirty, and people play for a long time after that.
 *
 * The order is a mix on purpose. Everyone in the family plays this, from six
 * to sixty, and most games end within the first four worlds, so those four
 * have something for each of them; after that loud ones and quiet ones take
 * turns. Four were added in v0.75.0 (dinosaurs, racing, robots, a sunset) for
 * tastes the first eight left out.
 *
 * Every sky is kept dark enough for the score line, which is drawn on top.
 */

import type { PieceKind } from "./pieces.ts";

/** What a brick is made of: the mark drawn into its face (blastart.ts). */
export type Finish =
  | "glass" | "candy" | "fossil" | "bubble" | "racer" | "leaf"
  | "ice" | "metal" | "wave" | "ember" | "star" | "cloud";

/** What drifts across the sky. */
export type Drift =
  | "spark" | "sprinkle" | "fern" | "bubble" | "streak" | "firefly"
  | "snow" | "gear" | "gull" | "ember" | "star" | "puff";

export interface World {
  name: string;
  /** Top, middle and bottom of the sky. */
  sky: readonly [string, string, string];
  /** The world's own light: the rim of the board, the headings. */
  glow: string;
  /** The board's floor, see-through so the sky tints it. */
  floor: string;
  finish: Finish;
  drift: Drift;
  tones: Readonly<Record<PieceKind, string>>;
  scenery: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
}

/** Three levels' worth. */
export const LINES_PER_WORLD = 18;

const tones = (I: string, O: string, T: string, S: string, Z: string, J: string, L: string) => ({ I, O, T, S, Z, J, L });

/** A repeatable 0..1 for scenery, so it is the same every time it's painted. */
function scatter(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string | CanvasGradient): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function halo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour);
  g.addColorStop(1, "rgba(0,0,0,0)");
  disc(ctx, x, y, r, g);
}

/** A run of rolling hills along the bottom. */
function hills(ctx: CanvasRenderingContext2D, w: number, h: number, top: number, bump: number, waves: number, shift: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 6) {
    ctx.lineTo(x, top - Math.sin((x / w) * Math.PI * waves + shift) * bump);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function stars(ctx: CanvasRenderingContext2D, w: number, h: number, count: number, reach: number): void {
  for (let i = 0; i < count; i += 1) {
    ctx.globalAlpha = 0.25 + scatter(i + 90) * 0.6;
    disc(ctx, scatter(i) * w, scatter(i + 40) * h * reach, 0.5 + scatter(i + 7) * 1.1, "#ffffff");
  }
  ctx.globalAlpha = 1;
}

/** A toothed wheel with a hole in it. */
function cog(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, teeth: number, fill: string, hole: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < teeth * 4; i += 1) {
    const a = (i / (teeth * 4)) * Math.PI * 2;
    const rr = i % 4 < 2 ? r : r * 0.8;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  disc(ctx, x, y, r * 0.34, hole);
}

/** A palm tree, leaning by `lean`. */
function palm(ctx: CanvasRenderingContext2D, x: number, y: number, tall: number, lean: number, colour: string): void {
  ctx.strokeStyle = colour;
  ctx.lineCap = "round";
  ctx.lineWidth = tall * 0.055;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + lean * 0.2, y - tall * 0.6, x + lean, y - tall);
  ctx.stroke();
  ctx.lineWidth = tall * 0.045;
  for (const a of [-2.9, -2.3, -1.2, -0.7, -0.1, 0.35, 2.75]) {
    const fx = x + lean + Math.cos(a) * tall * 0.36;
    const fy = y - tall + Math.sin(a) * tall * 0.2;
    ctx.beginPath();
    ctx.moveTo(x + lean, y - tall);
    ctx.quadraticCurveTo((x + lean + fx) / 2, fy - tall * 0.12, fx, fy + tall * 0.1);
    ctx.stroke();
  }
}

/** A long-necked dinosaur in outline, facing `way`, its feet at (x, y). */
function longneck(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, way: 1 | -1, fill: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(way * size, size);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-1.25, -0.22);
  ctx.quadraticCurveTo(-0.7, -0.5, -0.42, -0.62);
  ctx.quadraticCurveTo(0, -0.86, 0.32, -0.62);
  ctx.quadraticCurveTo(0.5, -0.85, 0.56, -1.4);
  ctx.quadraticCurveTo(0.6, -1.62, 0.8, -1.6);
  ctx.quadraticCurveTo(1.04, -1.54, 1.0, -1.44);
  ctx.quadraticCurveTo(0.88, -1.38, 0.74, -1.4);
  ctx.quadraticCurveTo(0.76, -0.7, 0.44, -0.34);
  for (const [lx, ly] of [[0.42, 0], [0.24, 0], [0.22, -0.26], [-0.2, -0.26], [-0.2, 0], [-0.38, 0], [-0.44, -0.34]] as const) {
    ctx.lineTo(lx, ly);
  }
  ctx.quadraticCurveTo(-0.8, -0.3, -1.25, -0.22);
  ctx.fill();
  ctx.restore();
}

/** A flying reptile, or from far enough away a gull: two bent wings. */
function wings(ctx: CanvasRenderingContext2D, x: number, y: number, span: number, colour: string): void {
  ctx.strokeStyle = colour;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1.2, span * 0.09);
  ctx.beginPath();
  ctx.moveTo(x - span, y - span * 0.1);
  ctx.quadraticCurveTo(x - span * 0.45, y - span * 0.55, x, y);
  ctx.quadraticCurveTo(x + span * 0.45, y - span * 0.55, x + span, y - span * 0.1);
  ctx.stroke();
}

/** A low racing car from the side, its wheels on y. */
function racer(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, paint: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  halo(ctx, 1.55, -0.24, 1.1, "rgba(255,244,190,0.6)");
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.moveTo(-1.1, -0.16);
  ctx.lineTo(-1.12, -0.42);
  ctx.quadraticCurveTo(-0.7, -0.5, -0.5, -0.5);
  ctx.quadraticCurveTo(-0.22, -0.78, 0.1, -0.76);
  ctx.quadraticCurveTo(0.36, -0.72, 0.56, -0.46);
  ctx.quadraticCurveTo(1.04, -0.4, 1.14, -0.16);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-1.24, -0.66, 0.34, 0.07);
  ctx.fillRect(-1.08, -0.62, 0.06, 0.2);
  ctx.fillStyle = "rgba(190,235,255,0.85)";
  ctx.beginPath();
  ctx.moveTo(-0.3, -0.5);
  ctx.quadraticCurveTo(-0.1, -0.68, 0.1, -0.67);
  ctx.quadraticCurveTo(0.28, -0.64, 0.4, -0.5);
  ctx.fill();
  for (const wx of [-0.66, 0.68]) {
    disc(ctx, wx, -0.16, 0.2, "#14121f");
    disc(ctx, wx, -0.16, 0.09, "#d7dcea");
  }
  ctx.restore();
}

export const WORLDS: readonly World[] = [
  {
    name: "NEON CITY",
    sky: ["#080a24", "#1a1250", "#3d1466"],
    glow: "#46e0ff",
    floor: "rgba(6,8,26,0.86)",
    finish: "glass",
    drift: "spark",
    tones: tones("#38d9ff", "#ffc23d", "#ff5fae", "#7ee04f", "#ff4d6d", "#9a7bff", "#35dca0"),
    scenery(ctx, w, h) {
      halo(ctx, w * 0.5, h * 0.86, w * 0.55, "rgba(255,95,174,0.34)");
      for (let i = 0; i < 17; i += 1) {
        const bw = 18 + scatter(i) * 20;
        const bh = h * (0.07 + scatter(i + 20) * 0.15);
        const x = (i / 16) * w - bw / 2;
        ctx.fillStyle = i % 2 ? "#120e38" : "#1b1450";
        ctx.fillRect(x, h - bh, bw, bh);
        for (let y = h - bh + 7; y < h - 6; y += 9) {
          for (let wx = x + 4; wx < x + bw - 4; wx += 7) {
            if (scatter(wx * 3 + y) < 0.5) continue;
            ctx.fillStyle = ["rgba(70,224,255,0.75)", "rgba(255,95,174,0.75)", "rgba(255,193,77,0.75)"][
              Math.floor(scatter(wx + y * 5) * 3)
            ]!;
            ctx.fillRect(wx, y, 3, 4);
          }
        }
      }
      stars(ctx, w, h, 40, 0.35);
    },
  },
  {
    name: "SWEET SHOP",
    sky: ["#3a0f3f", "#7a1f5e", "#c24a7c"],
    glow: "#ff9ed2",
    floor: "rgba(42,10,40,0.84)",
    finish: "candy",
    drift: "sprinkle",
    tones: tones("#5fd3ff", "#ffcf4a", "#ff6fb5", "#8fe36b", "#ff5a5f", "#b98aff", "#4fe3c1"),
    scenery(ctx, w, h) {
      hills(ctx, w, h, h * 0.9, 16, 3, 0.6, "#9b3069");
      const pops: ReadonlyArray<readonly [number, number, number, string]> = [
        [0.09, 0.84, 26, "#ff6fb5"], [0.9, 0.82, 30, "#5fd3ff"], [0.3, 0.92, 17, "#ffcf4a"], [0.69, 0.93, 18, "#8fe36b"],
      ];
      for (const [px, py, r, colour] of pops) {
        ctx.fillStyle = "#ffe9f4";
        ctx.fillRect(px * w - 2, py * h, 4, h);
        disc(ctx, px * w, py * h, r, colour);
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = r * 0.17;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 5; a += 0.2) {
          const rr = (a / (Math.PI * 5)) * r * 0.86;
          ctx.lineTo(px * w + Math.cos(a) * rr, py * h + Math.sin(a) * rr);
        }
        ctx.stroke();
      }
      hills(ctx, w, h, h * 0.965, 9, 4, 2.4, "#ffd3e8");
    },
  },
  {
    name: "DINO VALLEY",
    sky: ["#2b1f4d", "#8a3f4a", "#e08a4a"],
    glow: "#ffcf7a",
    floor: "rgba(34,18,34,0.85)",
    finish: "fossil",
    drift: "fern",
    tones: tones("#45c4d8", "#ffc83d", "#ff7a8f", "#7fcf4c", "#f2603c", "#a583ea", "#38c79a"),
    scenery(ctx, w, h) {
      halo(ctx, w * 0.74, h * 0.15, 92, "rgba(255,214,130,0.55)");
      disc(ctx, w * 0.74, h * 0.15, 26, "#ffe3a3");
      wings(ctx, w * 0.72, h * 0.155, 19, "#3a1836");
      wings(ctx, w * 0.27, h * 0.125, 14, "#e8a56a");
      wings(ctx, w * 0.4, h * 0.165, 10, "#e8a56a");
      ctx.fillStyle = "#7a3550";
      ctx.beginPath();
      ctx.moveTo(w * 0.02, h * 0.95);
      ctx.lineTo(w * 0.24, h * 0.74);
      ctx.lineTo(w * 0.32, h * 0.74);
      ctx.lineTo(w * 0.58, h * 0.95);
      ctx.fill();
      ctx.fillStyle = "#ff9d45";
      ctx.fillRect(w * 0.24, h * 0.74, w * 0.08, 4);
      hills(ctx, w, h, h * 0.945, 9, 2.5, 0.5, "#96505a");
      // Small enough to stand clear of the tray, heads and all.
      longneck(ctx, w * 0.66, h * 0.978, 39, -1, "#2f1a35");
      longneck(ctx, w * 0.85, h * 0.98, 21, -1, "#2f1a35");
      longneck(ctx, w * 0.33, h * 0.972, 25, 1, "#4a2743");
      hills(ctx, w, h, h * 0.983, 4, 4, 2, "#21122a");
      for (const x of [0.04, 0.13, 0.97]) palm(ctx, x * w, h * 0.99, 66 + scatter(x * 10) * 20, x < 0.5 ? 10 : -12, "#1b0f24");
    },
  },
  {
    name: "CORAL BAY",
    sky: ["#04314f", "#075a78", "#0b8c92"],
    glow: "#6ff3e0",
    floor: "rgba(2,28,46,0.84)",
    finish: "bubble",
    drift: "bubble",
    tones: tones("#4fc3ff", "#ffd257", "#ff7fa8", "#63dd8d", "#ff6f55", "#a58bff", "#2fe0c8"),
    scenery(ctx, w, h) {
      ctx.save();
      for (let i = 0; i < 5; i += 1) {
        const x = w * (0.05 + i * 0.23);
        const g = ctx.createLinearGradient(0, 0, 0, h * 0.75);
        g.addColorStop(0, "rgba(180,255,245,0.17)");
        g.addColorStop(1, "rgba(180,255,245,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 26, 0);
        ctx.lineTo(x + 80, h * 0.75);
        ctx.lineTo(x - 14, h * 0.75);
        ctx.fill();
      }
      ctx.restore();
      hills(ctx, w, h, h * 0.955, 8, 3, 1.2, "#d9b777");
      for (let i = 0; i < 9; i += 1) {
        const x = (i < 5 ? i * 0.055 : 0.76 + (i - 5) * 0.066) * w + 6;
        const tall = h * (0.09 + scatter(i) * 0.09);
        ctx.strokeStyle = i % 3 === 0 ? "#ff7fa8" : i % 3 === 1 ? "#23b08a" : "#ff9a5c";
        ctx.lineWidth = 6;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x, h * 0.98);
        ctx.quadraticCurveTo(x + 12, h * 0.98 - tall * 0.5, x + (i % 2 ? 7 : -6), h * 0.98 - tall);
        ctx.stroke();
      }
    },
  },
  {
    name: "NIGHT SPEEDWAY",
    sky: ["#070b16", "#13233f", "#2b4468"],
    glow: "#ffe14d",
    floor: "rgba(7,12,24,0.87)",
    finish: "racer",
    drift: "streak",
    tones: tones("#2fb8ff", "#ffc21f", "#ff5c9a", "#5fd35a", "#ff3b3b", "#8f7dff", "#22d3b0"),
    scenery(ctx, w, h) {
      // Floodlights over the track, and a row of flags.
      for (const x of [0.12, 0.88]) {
        halo(ctx, x * w, h * 0.13, 82, "rgba(255,246,200,0.42)");
        ctx.fillStyle = "#33456a";
        ctx.fillRect(x * w - 2, h * 0.13, 4, h);
        ctx.fillStyle = "#4a5f8c";
        ctx.fillRect(x * w - 19, h * 0.125, 38, 13);
        for (let i = 0; i < 4; i += 1) disc(ctx, x * w - 13.5 + i * 9, h * 0.125 + 6.5, 3.4, "#fff8d2");
      }
      for (let i = 0; i < 11; i += 1) {
        const t = i / 10;
        const x = w * (0.18 + t * 0.64);
        const y = h * 0.137 + Math.sin(t * Math.PI) * 15;
        ctx.fillStyle = ["#ff3b3b", "#ffffff", "#ffc21f", "#2fb8ff"][i % 4]!;
        ctx.beginPath();
        ctx.moveTo(x - 7, y);
        ctx.lineTo(x + 7, y);
        ctx.lineTo(x, y + 13);
        ctx.fill();
      }
      // The stand, full of people.
      ctx.fillStyle = "#16243f";
      ctx.fillRect(0, h * 0.835, w, h);
      for (let i = 0; i < 150; i += 1) {
        ctx.globalAlpha = 0.6;
        disc(
          ctx,
          scatter(i) * w,
          h * (0.843 + scatter(i + 60) * 0.045),
          1.7,
          ["#ff8a8a", "#ffe08a", "#9ad8ff", "#c8b8ff", "#ffffff"][i % 5]!,
        );
      }
      ctx.globalAlpha = 1;
      // The curb and the road.
      for (let x = 0, i = 0; x < w; x += 18, i += 1) {
        ctx.fillStyle = i % 2 ? "#ff3b3b" : "#f4f6ff";
        ctx.fillRect(x, h * 0.9, 18, 6);
      }
      ctx.fillStyle = "#1c2233";
      ctx.fillRect(0, h * 0.9 + 6, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      for (let x = 8; x < w; x += 46) ctx.fillRect(x, h * 0.985, 24, 3);
      racer(ctx, w * 0.27, h * 0.968, 40, "#ff3b3b");
      racer(ctx, w * 0.72, h * 0.956, 34, "#2fb8ff");
    },
  },
  {
    name: "FIREFLY WOODS",
    sky: ["#06201f", "#0d3b30", "#1d5a36"],
    glow: "#c4ff6b",
    floor: "rgba(4,24,20,0.85)",
    finish: "leaf",
    drift: "firefly",
    tones: tones("#4ed2e8", "#ffcc4d", "#ff7eb0", "#86d94b", "#ff6a4d", "#a98bff", "#3fd68f"),
    scenery(ctx, w, h) {
      halo(ctx, w * 0.8, h * 0.13, 74, "rgba(240,255,200,0.34)");
      disc(ctx, w * 0.8, h * 0.13, 19, "#f4ffd8");
      for (let layer = 0; layer < 2; layer += 1) {
        ctx.fillStyle = layer ? "#07251f" : "#0f3f31";
        for (let i = 0; i < 9; i += 1) {
          const x = (i / 8) * w + (layer ? 18 : 0);
          const top = h * (0.79 + layer * 0.055 + scatter(i + layer * 9) * 0.06);
          for (let tier = 0; tier < 3; tier += 1) {
            ctx.beginPath();
            ctx.moveTo(x, top + tier * 16);
            ctx.lineTo(x - 15 - tier * 6, top + 30 + tier * 17);
            ctx.lineTo(x + 15 + tier * 6, top + 30 + tier * 17);
            ctx.fill();
          }
          ctx.fillRect(x - 3, top + 40, 6, h);
        }
      }
      hills(ctx, w, h, h * 0.975, 6, 5, 0, "#041a16");
    },
  },
  {
    name: "ICE CAVE",
    sky: ["#0b1f4a", "#1f4f8f", "#5b9fd0"],
    glow: "#c8f1ff",
    floor: "rgba(8,24,58,0.84)",
    finish: "ice",
    drift: "snow",
    tones: tones("#6fdcff", "#ffd873", "#ff8fc4", "#8fe58a", "#ff7285", "#a99bff", "#5ce6cd"),
    scenery(ctx, w, h) {
      for (let i = 0; i < 13; i += 1) {
        const x = (i / 12) * w;
        const long = 16 + scatter(i) * 40;
        const g = ctx.createLinearGradient(0, 0, 0, long);
        g.addColorStop(0, "rgba(200,240,255,0.55)");
        g.addColorStop(1, "rgba(200,240,255,0.05)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - 13, 0);
        ctx.lineTo(x + 13, 0);
        ctx.lineTo(x + 2, long);
        ctx.fill();
      }
      for (let i = 0; i < 9; i += 1) {
        const x = (i / 8) * w;
        const tall = h * (0.06 + scatter(i + 30) * 0.12);
        ctx.fillStyle = i % 2 ? "#a9dcf5" : "#7dbfe6";
        ctx.beginPath();
        ctx.moveTo(x - 20, h);
        ctx.lineTo(x - 4, h - tall);
        ctx.lineTo(x + 5, h - tall * 0.8);
        ctx.lineTo(x + 22, h);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.45)";
        ctx.beginPath();
        ctx.moveTo(x - 20, h);
        ctx.lineTo(x - 4, h - tall);
        ctx.lineTo(x - 2, h);
        ctx.fill();
      }
      hills(ctx, w, h, h * 0.98, 5, 4, 1, "#eaf9ff");
    },
  },
  {
    name: "ROBOT WORKS",
    sky: ["#0c1f24", "#17454a", "#2f7470"],
    glow: "#7dffd9",
    floor: "rgba(6,24,28,0.87)",
    finish: "metal",
    drift: "gear",
    tones: tones("#4ec4f0", "#f5bb3f", "#f0739f", "#86cf57", "#f0584a", "#9f8cf0", "#3ed0a6"),
    scenery(ctx, w, h) {
      ctx.lineCap = "round";
      for (const [y, thick, colour] of [[0.12, 13, "#2b5c60"], [0.15, 8, "#3b7a78"]] as const) {
        ctx.strokeStyle = colour;
        ctx.lineWidth = thick;
        ctx.beginPath();
        ctx.moveTo(-10, h * y);
        ctx.lineTo(w * 0.34, h * y);
        ctx.quadraticCurveTo(w * 0.42, h * y, w * 0.42, h * (y + 0.05));
        ctx.lineTo(w * 0.42, h);
        ctx.stroke();
      }
      cog(ctx, w * 0.88, h * 0.15, 30, 10, "#3f8a86", "#12363a");
      cog(ctx, w * 0.73, h * 0.182, 17, 8, "#f5bb3f", "#12363a");
      cog(ctx, w * 0.06, h * 0.88, 44, 12, "#235457", "#12363a");
      // A robot at each end of the belt, pleased to be at work.
      ctx.fillStyle = "#123438";
      ctx.fillRect(0, h * 0.965, w, h);
      for (let x = 10; x < w; x += 26) disc(ctx, x, h * 0.98, 5, "#2f6f6e");
      for (const [rx, size, paint] of [[0.8, 1, "#e9f3f2"], [0.33, 0.76, "#f5bb3f"]] as const) {
        const x = rx * w;
        const y = h * 0.965;
        const u = 30 * size;
        ctx.fillStyle = "#6f9f9c";
        ctx.fillRect(x - u * 0.45, y - u * 0.35, u * 0.25, u * 0.35);
        ctx.fillRect(x + u * 0.2, y - u * 0.35, u * 0.25, u * 0.35);
        ctx.fillRect(x - 1.5, y - u * 2.35, 3, u * 0.4);
        disc(ctx, x, y - u * 2.4, u * 0.11, "#ff6a5a");
        ctx.fillStyle = paint;
        ctx.beginPath();
        ctx.roundRect(x - u * 0.6, y - u * 1.15, u * 1.2, u * 0.85, u * 0.16);
        ctx.roundRect(x - u * 0.72, y - u * 2.05, u * 1.44, u * 0.84, u * 0.24);
        ctx.fill();
        ctx.fillStyle = "#14363a";
        ctx.beginPath();
        ctx.roundRect(x - u * 0.56, y - u * 1.92, u * 1.12, u * 0.58, u * 0.18);
        ctx.fill();
        disc(ctx, x - u * 0.24, y - u * 1.63, u * 0.12, "#7dffd9");
        disc(ctx, x + u * 0.24, y - u * 1.63, u * 0.12, "#7dffd9");
        for (let i = 0; i < 3; i += 1) disc(ctx, x - u * 0.26 + i * u * 0.26, y - u * 0.72, u * 0.075, ["#ff6a5a", "#ffd447", "#4ec4f0"][i]!);
      }
    },
  },
  {
    name: "SUNSET COVE",
    sky: ["#1f2350", "#93466f", "#f39a63"],
    glow: "#ffd9a0",
    floor: "rgba(28,20,52,0.85)",
    finish: "wave",
    drift: "gull",
    tones: tones("#58bfe0", "#f9c25a", "#ee7d96", "#8cc56e", "#ea6a55", "#9a8ad8", "#4bbfa8"),
    scenery(ctx, w, h) {
      stars(ctx, w, h, 26, 0.13);
      // Low enough for the sun to show between the tray and the water.
      const sea = h * 0.95;
      halo(ctx, w * 0.5, sea, w * 0.62, "rgba(255,206,120,0.6)");
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, sea);
      ctx.clip();
      disc(ctx, w * 0.5, sea, 46, "#ffe9b0");
      ctx.restore();
      const water = ctx.createLinearGradient(0, sea, 0, h);
      water.addColorStop(0, "#c9696f");
      water.addColorStop(1, "#33305f");
      ctx.fillStyle = water;
      ctx.fillRect(0, sea, w, h);
      ctx.fillStyle = "rgba(255,232,176,0.75)";
      for (let i = 0; i < 5; i += 1) {
        const wide = 78 - i * 10 + scatter(i) * 22;
        ctx.fillRect(w * 0.5 - wide / 2 + (scatter(i + 9) - 0.5) * 16, sea + 5 + i * 7, wide, 2.2);
      }
      // A sailboat on its way home.
      ctx.fillStyle = "#2a1f45";
      ctx.beginPath();
      ctx.moveTo(w * 0.7, sea + 6);
      ctx.lineTo(w * 0.83, sea + 6);
      ctx.lineTo(w * 0.81, sea + 13);
      ctx.lineTo(w * 0.72, sea + 13);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w * 0.765, sea + 4);
      ctx.lineTo(w * 0.765, sea - 38);
      ctx.lineTo(w * 0.83, sea + 4);
      ctx.moveTo(w * 0.755, sea + 4);
      ctx.lineTo(w * 0.755, sea - 28);
      ctx.lineTo(w * 0.71, sea + 4);
      ctx.fill();
      palm(ctx, w * 0.02, h, 150, 34, "#20173a");
      palm(ctx, w * 0.99, h, 112, -22, "#20173a");
    },
  },
  {
    name: "LAVA PEAK",
    sky: ["#1d0a1c", "#4c1224", "#8f2a1c"],
    glow: "#ffa04d",
    floor: "rgba(28,8,16,0.86)",
    finish: "ember",
    drift: "ember",
    tones: tones("#3fcbe8", "#ffc933", "#ff6a9e", "#9ad84a", "#ff5136", "#a983ff", "#33d6a4"),
    scenery(ctx, w, h) {
      halo(ctx, w * 0.5, h * 0.78, w * 0.5, "rgba(255,120,40,0.5)");
      ctx.fillStyle = "#2a0d18";
      ctx.beginPath();
      ctx.moveTo(-10, h);
      ctx.lineTo(w * 0.4, h * 0.79);
      ctx.lineTo(w * 0.6, h * 0.79);
      ctx.lineTo(w + 10, h);
      ctx.fill();
      ctx.strokeStyle = "#ff8a2a";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (const [dx, bend] of [[-0.06, -26], [0.01, 9], [0.07, 30]] as const) {
        ctx.beginPath();
        ctx.moveTo(w * (0.5 + dx), h * 0.79);
        ctx.quadraticCurveTo(w * (0.5 + dx) + bend, h * 0.87, w * (0.5 + dx * 2.6) + bend, h);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffcf4a";
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.79, w * 0.1, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      hills(ctx, w, h, h * 0.975, 7, 5, 0.4, "#16060d");
    },
  },
  {
    name: "STAR HARBOR",
    sky: ["#05061c", "#151044", "#2b1c6b"],
    glow: "#c9a8ff",
    floor: "rgba(6,6,28,0.86)",
    finish: "star",
    drift: "star",
    tones: tones("#4dd8ff", "#ffd34d", "#ff72c0", "#83e569", "#ff5f7a", "#a487ff", "#3fe2b6"),
    scenery(ctx, w, h) {
      stars(ctx, w, h, 130, 1);
      halo(ctx, w * 0.18, h * 0.86, 105, "rgba(120,90,255,0.4)");
      const px = w * 0.84;
      const py = h * 0.88;
      const g = ctx.createRadialGradient(px - 14, py - 16, 4, px, py, 44);
      g.addColorStop(0, "#ffd9a0");
      g.addColorStop(0.6, "#e0789f");
      g.addColorStop(1, "#6a3a9a");
      disc(ctx, px, py, 38, g);
      ctx.strokeStyle = "rgba(255,226,170,0.85)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(px, py, 62, 14, -0.35, Math.PI * 0.03, Math.PI * 0.97);
      ctx.stroke();
      disc(ctx, w * 0.12, h * 0.9, 17, "#8fd8ff");
      disc(ctx, w * 0.12 - 5, h * 0.9 - 5, 4, "rgba(255,255,255,0.5)");
    },
  },
  {
    name: "RAINBOW SKY",
    sky: ["#17306f", "#4a4fae", "#b56bb0"],
    glow: "#ffe48a",
    floor: "rgba(20,24,72,0.84)",
    finish: "cloud",
    drift: "puff",
    tones: tones("#4dd6ff", "#ffd447", "#ff77bd", "#7fe25e", "#ff5b66", "#a78bff", "#3de0b4"),
    scenery(ctx, w, h) {
      const bands = ["#ff5b66", "#ff9f45", "#ffd447", "#7fe25e", "#4dc3ff", "#a78bff"];
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 9;
      bands.forEach((colour, i) => {
        ctx.strokeStyle = colour;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 1.02, w * 0.63 - i * 9, Math.PI, Math.PI * 2);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
      for (let i = 0; i < 9; i += 1) {
        const x = (i / 8) * w;
        const r = 20 + scatter(i) * 16;
        disc(ctx, x, h - r * 0.2, r, i % 2 ? "#ffffff" : "#ffe6f6");
        disc(ctx, x + 18, h, r * 0.8, "#f3ecff");
      }
    },
  },
];

/** Which world a run is in, counting from 0, and never stopping. */
export function worldStep(lines: number): number {
  return Math.floor(Math.max(0, lines) / LINES_PER_WORLD);
}

export function worldAt(lines: number): World {
  return WORLDS[worldStep(lines) % WORLDS.length]!;
}
