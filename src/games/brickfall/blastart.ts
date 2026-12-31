/**
 * BRICK BLAST's bricks, and the faces they make.
 *
 * Each brick is painted once per size, colour and world onto a small canvas of
 * its own and then stamped. That is what lets a brick have a lip, a gloss and
 * a pattern in its face: drawn from scratch, sixty-four of them every frame
 * would be more than a phone should be asked for.
 *
 * The faces are the game's own idea. One square of every waiting piece has
 * one: it blinks while it waits, opens its mouth when it is picked up, grins
 * when it lands somewhere good, and looks worried when it has nowhere to go.
 * A child reads that faster than any label.
 */

import type { PieceKind } from "./pieces.ts";
import type { Shape } from "./puzzle.ts";
import type { Drift, Finish, World } from "./blastworlds.ts";

/** Rounded on phones that have it, which is most of the family's. */
export const ROUND_FONT =
  'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", "Nunito", system-ui, -apple-system, "Segoe UI", sans-serif';

/** `t` of the way from one #rrggbb to another. */
export function mix(from: string, to: string, t: number): string {
  const a = parseInt(from.slice(1), 16);
  const b = parseInt(to.slice(1), 16);
  const part = (shift: number) => {
    const x = (a >> shift) & 255;
    const y = (b >> shift) & 255;
    return Math.round(x + (y - x) * t);
  };
  return `#${((1 << 24) | (part(16) << 16) | (part(8) << 8) | part(0)).toString(16).slice(1)}`;
}

const bricks = new Map<string, HTMLCanvasElement>();
/** A few worlds' worth at two sizes; old ones go first. */
const MAX_BRICKS = 90;

function brick(world: World, tone: PieceKind, px: number): HTMLCanvasElement {
  const key = `${world.name}|${tone}|${px}`;
  const seen = bricks.get(key);
  if (seen) return seen;
  const canvas = document.createElement("canvas");
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext("2d");
  if (ctx) paintBrick(ctx, px, world.tones[tone], world.finish);
  if (bricks.size >= MAX_BRICKS) bricks.delete(bricks.keys().next().value!);
  bricks.set(key, canvas);
  return canvas;
}

function paintBrick(ctx: CanvasRenderingContext2D, s: number, colour: string, finish: Finish): void {
  const pad = s * 0.035;
  const lip = s * 0.09;
  const w = s - pad * 2;
  const r = s * 0.23;

  // The lip: a darker brick peeking out below, so it looks thick enough to
  // pick up.
  ctx.fillStyle = mix(colour, "#12061e", 0.48);
  ctx.beginPath();
  ctx.roundRect(pad, pad + lip, w, w - lip, r);
  ctx.fill();

  const face = ctx.createLinearGradient(0, pad, 0, s - pad - lip);
  face.addColorStop(0, mix(colour, "#ffffff", 0.3));
  face.addColorStop(0.45, colour);
  face.addColorStop(1, mix(colour, "#1a0a2a", 0.16));
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, w, w - lip, r);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.clip();
  ctx.translate(s / 2, s / 2 - lip / 2);
  paintFinish(ctx, s, colour, finish);
  ctx.restore();

  // A shine across the top, and light along the edge.
  const line = Math.max(1, s * 0.035);
  const edge = () => {
    ctx.beginPath();
    ctx.roundRect(pad + line, pad + line, w - line * 2, w - lip - line * 2, r * 0.86);
  };
  ctx.save();
  edge();
  ctx.clip();
  const shine = ctx.createLinearGradient(0, pad, 0, s * 0.5);
  shine.addColorStop(0, "rgba(255,255,255,0.5)");
  shine.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = shine;
  ctx.beginPath();
  ctx.ellipse(s * 0.42, pad + s * 0.12, s * 0.42, s * 0.2, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  edge();
  ctx.strokeStyle = "rgba(255,255,255,0.42)";
  ctx.lineWidth = line;
  ctx.stroke();
}

/** The mark each world's bricks carry. Drawn about the middle of the face. */
function paintFinish(ctx: CanvasRenderingContext2D, s: number, colour: string, finish: Finish): void {
  const light = "rgba(255,255,255,0.26)";
  const dark = mix(colour, "#1a0a2a", 0.24);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const dots = (list: ReadonlyArray<readonly [number, number, number]>, fill: string) => {
    ctx.fillStyle = fill;
    for (const [x, y, r] of list) {
      ctx.beginPath();
      ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  switch (finish) {
    case "glass":
      ctx.strokeStyle = light;
      ctx.lineWidth = s * 0.05;
      ctx.strokeRect(-s * 0.21, -s * 0.21, s * 0.42, s * 0.42);
      break;
    case "candy":
      ctx.strokeStyle = "rgba(255,255,255,0.32)";
      ctx.lineWidth = s * 0.13;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * s * 0.34 - s * 0.5, s * 0.5);
        ctx.lineTo(i * s * 0.34 + s * 0.5, -s * 0.5);
        ctx.stroke();
      }
      break;
    case "bubble":
      dots([[-0.2, 0.16, 0.1], [0.2, -0.04, 0.13], [0.04, 0.27, 0.06], [-0.08, -0.12, 0.05]], light);
      dots([[0.16, -0.08, 0.035], [-0.23, 0.13, 0.03]], "rgba(255,255,255,0.6)");
      break;
    case "fossil":
      // A curled shell.
      ctx.strokeStyle = dark;
      ctx.lineWidth = s * 0.06;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4.6; a += 0.25) {
        const r = s * (0.03 + (a / (Math.PI * 4.6)) * 0.25);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.stroke();
      break;
    case "racer":
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.fillRect(-s * 0.17, -s, s * 0.12, s * 2);
      ctx.fillRect(s * 0.05, -s, s * 0.12, s * 2);
      break;
    case "metal":
      ctx.fillStyle = light;
      for (let i = -3; i <= 3; i += 2) ctx.fillRect(-s * 0.5, i * s * 0.085, s, s * 0.035);
      dots([[-0.29, -0.27, 0.055], [0.29, -0.27, 0.055], [-0.29, 0.27, 0.055], [0.29, 0.27, 0.055]], dark);
      dots([[-0.3, -0.285, 0.025], [0.28, -0.285, 0.025], [-0.3, 0.255, 0.025], [0.28, 0.255, 0.025]], "rgba(255,255,255,0.7)");
      break;
    case "wave":
      ctx.strokeStyle = "rgba(255,255,255,0.34)";
      ctx.lineWidth = s * 0.055;
      for (const y of [-0.14, 0.06, 0.26]) {
        ctx.beginPath();
        for (let x = -0.5; x <= 0.5; x += 0.05) ctx.lineTo(x * s, (y + Math.sin(x * 12) * 0.045) * s);
        ctx.stroke();
      }
      break;
    case "leaf":
      ctx.strokeStyle = dark;
      ctx.lineWidth = s * 0.045;
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, s * 0.28);
      ctx.quadraticCurveTo(0, s * 0.02, s * 0.28, -s * 0.28);
      for (const t of [-0.14, 0.02, 0.18]) {
        ctx.moveTo(t * s, -t * s);
        ctx.lineTo(t * s, -t * s - s * 0.17);
        ctx.moveTo(t * s, -t * s);
        ctx.lineTo(t * s + s * 0.17, -t * s);
      }
      ctx.stroke();
      break;
    case "ice":
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -s * 0.1);
      ctx.lineTo(-s * 0.05, -s * 0.5);
      ctx.lineTo(s * 0.14, -s * 0.04);
      ctx.lineTo(-s * 0.2, s * 0.24);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.beginPath();
      ctx.moveTo(s * 0.14, -s * 0.04);
      ctx.lineTo(s * 0.5, -s * 0.2);
      ctx.lineTo(s * 0.4, s * 0.5);
      ctx.lineTo(-s * 0.02, s * 0.5);
      ctx.fill();
      break;
    case "ember":
      ctx.strokeStyle = "rgba(255,238,150,0.75)";
      ctx.lineWidth = s * 0.045;
      ctx.beginPath();
      ctx.moveTo(-s * 0.34, -s * 0.12);
      ctx.lineTo(-s * 0.1, s * 0.02);
      ctx.lineTo(-s * 0.02, s * 0.3);
      ctx.moveTo(-s * 0.1, s * 0.02);
      ctx.lineTo(s * 0.16, -s * 0.08);
      ctx.lineTo(s * 0.34, s * 0.1);
      ctx.moveTo(s * 0.16, -s * 0.08);
      ctx.lineTo(s * 0.18, -s * 0.3);
      ctx.stroke();
      break;
    case "star":
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      star(ctx, 0, 0, s * 0.24, s * 0.1);
      ctx.fill();
      dots([[-0.27, -0.2, 0.025], [0.27, 0.22, 0.03], [0.28, -0.24, 0.02]], "rgba(255,255,255,0.8)");
      break;
    case "cloud":
      dots([[-0.14, 0.06, 0.12], [0.03, -0.03, 0.15], [0.18, 0.07, 0.11], [0.02, 0.1, 0.12]], "rgba(255,255,255,0.34)");
      break;
  }
}

/** Trace a five-pointed star. */
export function star(ctx: CanvasRenderingContext2D, x: number, y: number, outer: number, inner: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

/** Stamp a brick with its top-left corner at (x, y). */
export function drawBrick(
  ctx: CanvasRenderingContext2D,
  world: World,
  x: number,
  y: number,
  size: number,
  tone: PieceKind,
  alpha = 1,
): void {
  // Painted at the screen's own resolution, rounded up to a step of eight so
  // a piece growing under the finger doesn't paint a new brick every frame.
  const scale = Math.abs(ctx.getTransform().a) || 1;
  const px = Math.max(16, Math.ceil((size * scale) / 8) * 8);
  const smooth = ctx.imageSmoothingEnabled;
  const was = ctx.globalAlpha;
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = was * alpha;
  ctx.drawImage(brick(world, tone, px), x, y, size, size);
  ctx.globalAlpha = was;
  ctx.imageSmoothingEnabled = smooth;
}

// ----- Faces -----

export type Mood = "calm" | "wow" | "grin" | "worried" | "asleep";

/**
 * Which of a piece's squares the face goes on: the one nearest its middle, and
 * never the one with a power brick in it. -1 for a single square that is one.
 */
export function faceCell(shape: Shape): number {
  const midX = (shape.w - 1) / 2;
  const midY = (shape.h - 1) / 2;
  let best = -1;
  let bestGap = Infinity;
  shape.cells.forEach(([c, r], i) => {
    if (shape.power?.at === i) return;
    const gap = (c - midX) ** 2 + (r - midY) ** 2;
    if (gap < bestGap - 1e-9) {
      best = i;
      bestGap = gap;
    }
  });
  return best;
}

/** Is a face blinking right now? `offset` keeps three of them out of step. */
export function blinking(clock: number, offset: number): boolean {
  return (clock + offset * 1.37) % 3.4 < 0.13;
}

/** A face on the brick whose top-left corner is (x, y). */
export function drawFace(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  mood: Mood,
  blink = false,
  alpha = 1,
): void {
  const u = size / 20;
  const ink = "#2a1238";
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x + size / 2, y + size * 0.47);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = ink;
  ctx.lineWidth = u * 1.25;

  // A pale patch, so the features read on any color and over any pattern.
  ctx.fillStyle = "rgba(255,255,255,0.34)";
  ctx.beginPath();
  ctx.ellipse(0, u * 0.6, u * 7.4, u * 5.8, 0, 0, Math.PI * 2);
  ctx.fill();

  const shut = blink || mood === "asleep";
  for (const side of [-1, 1]) {
    const ex = side * u * 3.5;
    const ey = -u * 0.7;
    if (shut) {
      ctx.beginPath();
      ctx.arc(ex, ey - u * 0.3, u * 1.4, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    } else if (mood === "grin") {
      ctx.beginPath();
      ctx.arc(ex, ey + u * 0.9, u * 1.6, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else {
      const r = mood === "wow" ? u * 2 : u * 1.65;
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(ex, ey, r * 0.88, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(ex - r * 0.28, ey - r * 0.36, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    if (mood === "worried") {
      ctx.beginPath();
      ctx.moveTo(ex - side * u * 1.3, ey - u * 3.5);
      ctx.lineTo(ex + side * u * 1.3, ey - u * 2.7);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,95,140,0.5)";
    ctx.beginPath();
    ctx.ellipse(side * u * 5.5, u * 2, u * 1.35, u * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  if (mood === "wow") {
    ctx.fillStyle = ink;
    ctx.ellipse(0, u * 3.1, u * 1.15, u * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mood === "grin") {
    ctx.fillStyle = ink;
    ctx.arc(0, u * 1.9, u * 2.3, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  } else if (mood === "worried") {
    ctx.arc(0, u * 4.3, u * 1.5, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else if (mood === "asleep") {
    ctx.arc(0, u * 2.8, u * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.arc(0, u * 1.7, u * 1.7, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Something that doesn't move, painted once and stamped from then on. Painted
 * again only when `key` or the screen's resolution changes.
 */
export class Still {
  private canvas: HTMLCanvasElement | null = null;
  private key = "";

  draw(
    ctx: CanvasRenderingContext2D,
    key: string,
    x: number,
    y: number,
    w: number,
    h: number,
    paint: (ctx: CanvasRenderingContext2D) => void,
  ): void {
    const scale = Math.abs(ctx.getTransform().a) || 1;
    const full = `${key}|${scale}|${w}x${h}`;
    if (!this.canvas || this.key !== full) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.ceil(w * scale));
      canvas.height = Math.max(1, Math.ceil(h * scale));
      const c = canvas.getContext("2d");
      if (c) {
        c.scale(scale, scale);
        c.translate(-x, -y);
        paint(c);
      }
      this.canvas = canvas;
      this.key = full;
    }
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.canvas, x, y, this.canvas.width / scale, this.canvas.height / scale);
    ctx.imageSmoothingEnabled = smooth;
  }
}

/** Lettering with a dark edge, readable over any sky. Far cheaper than a blurred shadow. */
export function edged(ctx: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(8,6,26,0.6)";
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
}

// ----- The sky behind it all -----

interface Mote {
  x: number;
  y: number;
  z: number;
  phase: number;
}

const MOTES = 22;

/** Which way each kind drifts: sideways and down, in screens a second. */
const DRIFTS: Readonly<Record<Drift, readonly [number, number]>> = {
  spark: [0, -0.02],
  sprinkle: [0, 0.045],
  fern: [0.012, 0.035],
  bubble: [0, -0.055],
  streak: [0.55, 0],
  firefly: [0, -0.006],
  snow: [0, 0.04],
  gear: [0, -0.014],
  gull: [0.022, 0],
  ember: [0, -0.07],
  star: [0, 0.006],
  puff: [0.014, 0],
};
/** The big ones, of which a few are plenty. */
const FEW: Readonly<Partial<Record<Drift, number>>> = { puff: 6, gull: 6, gear: 9, streak: 13 };

/** The world behind the board: a painted sky, and what drifts across it. */
export class Backdrop {
  private readonly skies = new Map<string, HTMLCanvasElement>();
  private readonly motes: Mote[] = Array.from({ length: MOTES }, (_, i) => ({
    x: (i * 0.618) % 1,
    y: (i * 0.377) % 1,
    z: 0.4 + ((i * 0.271) % 1) * 0.6,
    phase: i * 1.7,
  }));
  private world: World;
  private previous: World | null = null;
  private fade = 0;

  constructor(world: World) {
    this.world = world;
  }

  /** Move to another world, dissolving from this one. */
  go(world: World): void {
    if (world === this.world) return;
    this.previous = this.world;
    this.world = world;
    this.fade = 1;
  }

  update(dt: number, still: boolean): void {
    if (this.fade > 0) this.fade = Math.max(0, this.fade - dt / 1.1);
    if (this.fade === 0) this.previous = null;
    if (still) return;
    const [across, rise] = DRIFTS[this.world.drift];
    for (const m of this.motes) {
      m.phase += dt;
      m.y = (((m.y + rise * m.z * dt) % 1) + 1) % 1;
      m.x = (((m.x + across * m.z * dt) % 1) + 1) % 1;
    }
  }

  render(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    // Painted at the screen's own resolution, so it can be laid down square
    // for square: this is the biggest thing drawn in a frame.
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.sky(ctx, this.world, w, h), 0, 0, w, h);
    if (this.previous && this.fade > 0) {
      ctx.globalAlpha = this.fade;
      ctx.drawImage(this.sky(ctx, this.previous, w, h), 0, 0, w, h);
      ctx.globalAlpha = 1;
    }
    ctx.imageSmoothingEnabled = smooth;
    this.drift(ctx, w, h);
  }

  private sky(ctx: CanvasRenderingContext2D, world: World, w: number, h: number): HTMLCanvasElement {
    const scale = Math.abs(ctx.getTransform().a) || 1;
    const key = `${world.name}|${Math.round(w * scale)}x${Math.round(h * scale)}`;
    const seen = this.skies.get(key);
    if (seen) return seen;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const c = canvas.getContext("2d");
    if (c) {
      c.scale(scale, scale);
      const g = c.createLinearGradient(0, 0, 0, h);
      world.sky.forEach((colour, i) => g.addColorStop(i / 2, colour));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.save();
      world.scenery(c, w, h);
      c.restore();
      // Shade behind the score line, whatever the sky is doing.
      const shade = c.createLinearGradient(0, 0, 0, 110);
      shade.addColorStop(0, "rgba(4,4,16,0.55)");
      shade.addColorStop(1, "rgba(4,4,16,0)");
      c.fillStyle = shade;
      c.fillRect(0, 0, w, 110);
    }
    // Two at a time: this world, and the one it is dissolving from.
    while (this.skies.size >= 2) this.skies.delete(this.skies.keys().next().value!);
    this.skies.set(key, canvas);
    return canvas;
  }

  private drift(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const { drift, tones, glow } = this.world;
    const colours = Object.values(tones);
    ctx.save();
    this.motes.forEach((m, i) => {
      if (i >= (FEW[drift] ?? MOTES)) return;
      const x = m.x * w + Math.sin(m.phase * 0.8) * 9 * m.z;
      const y = m.y * h;
      const twinkle = 0.5 + 0.5 * Math.sin(m.phase * 2.2);
      ctx.fillStyle = glow;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      switch (drift) {
        case "spark":
          ctx.globalAlpha = 0.2 + twinkle * 0.5;
          ctx.fillStyle = colours[i % colours.length]!;
          ctx.arc(x, y, 1.1 + m.z, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "sprinkle":
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(m.phase * 0.7);
          ctx.globalAlpha = 0.75;
          ctx.fillStyle = colours[i % colours.length]!;
          ctx.roundRect(-4 * m.z, -1.5 * m.z, 8 * m.z, 3 * m.z, 1.5);
          ctx.fill();
          ctx.restore();
          break;
        case "fern":
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.sin(m.phase * 0.9) * 0.9 + i);
          ctx.globalAlpha = 0.6;
          ctx.fillStyle = i % 2 ? "#8fce5a" : "#ffd98a";
          ctx.ellipse(0, 0, 5.5 * m.z, 2.2 * m.z, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        case "streak":
          ctx.globalAlpha = 0.1 + 0.2 * m.z;
          ctx.fillStyle = i % 3 ? "#ffffff" : colours[i % colours.length]!;
          ctx.roundRect(m.x * (w + 80) - 80, y, 26 + 44 * m.z, 1.6, 0.8);
          ctx.fill();
          break;
        case "gear":
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(m.phase * (i % 2 ? 0.7 : -0.7));
          ctx.globalAlpha = 0.24;
          ctx.strokeStyle = glow;
          ctx.lineWidth = 2.4 * m.z;
          ctx.arc(0, 0, 5 * m.z, 0, Math.PI * 2);
          for (let t = 0; t < 8; t += 1) {
            const a = (t / 8) * Math.PI * 2;
            ctx.moveTo(Math.cos(a) * 6 * m.z, Math.sin(a) * 6 * m.z);
            ctx.lineTo(Math.cos(a) * 9 * m.z, Math.sin(a) * 9 * m.z);
          }
          ctx.stroke();
          ctx.restore();
          break;
        case "gull": {
          // Kept to the sky above the board.
          const span = 6 + 5 * m.z;
          const flap = 0.35 + 0.25 * Math.sin(m.phase * 3.2);
          const gy = h * 0.09 + m.y * h * 0.11;
          ctx.globalAlpha = 0.75;
          ctx.strokeStyle = "#ffdcb8";
          ctx.lineCap = "round";
          ctx.lineWidth = 1.7;
          ctx.moveTo(x - span, gy - span * 0.1);
          ctx.quadraticCurveTo(x - span * 0.45, gy - span * flap, x, gy);
          ctx.quadraticCurveTo(x + span * 0.45, gy - span * flap, x + span, gy - span * 0.1);
          ctx.stroke();
          break;
        }
        case "bubble":
          ctx.strokeStyle = "rgba(215,255,250,0.8)";
          ctx.lineWidth = 1.2;
          ctx.arc(x, y, 2.5 + m.z * 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.fillStyle = "#ffffff";
          ctx.arc(x - m.z * 1.8, y - m.z * 1.8, m.z * 1.1, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "firefly":
          ctx.globalAlpha = 0.18 * twinkle;
          ctx.arc(x, y, 8 * m.z, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.globalAlpha = 0.25 + 0.75 * twinkle;
          ctx.arc(x, y, 1.9 * m.z, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "snow":
          ctx.globalAlpha = 0.75;
          ctx.fillStyle = "#ffffff";
          ctx.arc(x, y, 1 + m.z * 1.9, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "ember":
          ctx.globalAlpha = 0.3 + 0.6 * twinkle;
          ctx.fillStyle = i % 2 ? "#ffcf4a" : "#ff7a2a";
          ctx.arc(x, y, 0.9 + m.z * 1.3, 0, Math.PI * 2);
          ctx.fill();
          break;
        case "star":
          ctx.globalAlpha = 0.25 + 0.7 * twinkle;
          ctx.fillStyle = i % 3 ? "#ffffff" : glow;
          star(ctx, x, y, 2.2 + m.z * 2.4, 0.9 + m.z * 0.7);
          ctx.fill();
          break;
        case "puff":
          ctx.globalAlpha = 0.16;
          ctx.fillStyle = "#ffffff";
          for (const [dx, dy, r] of [[-15, 3, 11], [0, -3, 15], [16, 4, 11]] as const) {
            ctx.beginPath();
            ctx.arc(x + dx * m.z, y + dy * m.z, r * m.z, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
      }
    });
    ctx.restore();
  }
}
