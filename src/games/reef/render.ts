/**
 * All drawing for Miss Riley's Reef.
 *
 * Riley is drawn with the classic wedge mouth -- that chomp is the single most
 * recognisable thing about the genre -- with a tail fin added so she reads as
 * a fish rather than a borrowed circle. Vector art throughout, no assets.
 */

import { COLS, Maze, ROWS } from "./maze.ts";
import type { Dir, JellyKind, JellyMode } from "./types.ts";
import type { TreasureKind } from "./rules.ts";

export const PALETTE = {
  water: "#062a45",
  waterDeep: "#04182a",
  coral: "#ff7a9c",
  coralDark: "#c94a70",
  coralLight: "#ffa5bd",
  riley: "#ffd23f",
  rileyFin: "#ffb01f",
  bubble: "#bfe9ff",
  pearl: "#ffffff",
  pearlGlow: "#8ef5ff",
  tailer: "#ff5470",
  ambusher: "#ff9ecb",
  flanker: "#54e0ff",
  shy: "#ffa94d",
  frightened: "#4b6bff",
  frightenedFlash: "#f2f6ff",
} as const;

/** Each reef's water and walls, in the order of MAZES. */
const THEMES = [
  { water: "#0a3a5e", deep: "#04182a", wall: "#ff7a9c", light: "#ffb3c7", dark: "#b63e63" },
  { water: "#0b4a45", deep: "#03201f", wall: "#3fb56b", light: "#a5efb4", dark: "#1d6e42" },
  { water: "#2b2160", deep: "#0d0a26", wall: "#8f74f0", light: "#cfc0ff", dark: "#5338ad" },
  { water: "#123c5c", deep: "#061521", wall: "#b57a45", light: "#f0c58d", dark: "#6f4522" },
] as const;

const JELLY_COLOR: Record<JellyKind, string> = {
  tailer: PALETTE.tailer,
  ambusher: PALETTE.ambusher,
  flanker: PALETTE.flanker,
  shy: PALETTE.shy,
};

/** Maps tile space to pixels. Built once per run and passed around. */
export interface Layout {
  tile: number;
  originX: number;
  originY: number;
}

export function tileToPixel(layout: Layout, col: number, row: number): {
  x: number;
  y: number;
} {
  return {
    x: layout.originX + (col + 0.5) * layout.tile,
    y: layout.originY + (row + 0.5) * layout.tile,
  };
}

// ---------- Background and maze ----------

export function drawWater(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  theme = 0,
): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, THEMES[theme]?.water ?? PALETTE.water);
  g.addColorStop(1, THEMES[theme]?.deep ?? PALETTE.waterDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Slow drifting light shafts -- cheap, and it stops the background reading
  // as a flat blue rectangle.
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = "#bfe9ff";
  for (let i = 0; i < 4; i += 1) {
    const x = ((i * 97 + t * 6) % (w + 120)) - 60;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 34, 0);
    ctx.lineTo(x + 74, h);
    ctx.lineTo(x + 30, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The painted walls, kept until the reef or the screen changes. */
let wallCache: { key: string; canvas: HTMLCanvasElement } | null = null;

/**
 * Walls are drawn as full tiles so neighbours merge into continuous reef
 * banks. Insetting each tile individually left visible gaps between them and
 * the maze read as scattered blobs rather than corridors -- which also made
 * it genuinely harder to see which way you could turn.
 *
 * They never change during a level, so they're painted once and copied: the
 * rims and speckles are far too many shapes to draw sixty times a second.
 */
export function drawMaze(
  ctx: CanvasRenderingContext2D,
  maze: Maze,
  layout: Layout,
): void {
  const { tile } = layout;
  const sharp = Math.max(1, ctx.getTransform().a);
  const key = `${maze.index}|${tile}|${sharp}`;
  if (wallCache?.key !== key) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(COLS * tile * sharp);
    canvas.height = Math.ceil(ROWS * tile * sharp);
    const c = canvas.getContext("2d");
    if (c) {
      c.scale(sharp, sharp);
      paintWalls(c, maze, tile);
    }
    wallCache = { key, canvas };
  }
  ctx.drawImage(wallCache.canvas, layout.originX, layout.originY, COLS * tile, ROWS * tile);
}

function paintWalls(c: CanvasRenderingContext2D, maze: Maze, tile: number): void {
  const theme = THEMES[maze.index] ?? THEMES[0];
  const r = tile * 0.42;
  // Off the edge counts as wall, so the border has no rim on its outside.
  const isWall = (col: number, row: number) =>
    col < 0 || col >= COLS ? true : maze.tileAt(col, row) === "wall";
  const eachWall = (visit: (x: number, y: number, col: number, row: number) => void) => {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (isWall(col, row)) visit(col * tile, row * tile, col, row);
      }
    }
  };
  const corners = (col: number, row: number): number[] => {
    const up = isWall(col, row - 1);
    const down = isWall(col, row + 1);
    const left = isWall(col - 1, row);
    const right = isWall(col + 1, row);
    return [up || left ? 0 : r, up || right ? 0 : r, down || right ? 0 : r, down || left ? 0 : r];
  };

  // A dark copy a touch lower gives the banks some height.
  c.fillStyle = theme.dark;
  eachWall((x, y, col, row) => {
    c.beginPath();
    c.roundRect(x, y + tile * 0.1, tile, tile, corners(col, row));
    c.fill();
  });
  c.fillStyle = theme.wall;
  eachWall((x, y, col, row) => {
    c.beginPath();
    // A hair of overlap, or the seams between tiles show on some screens.
    c.roundRect(x, y, tile + (isWall(col + 1, row) ? 0.5 : 0), tile, corners(col, row));
    c.fill();
  });

  // Lit along every top edge.
  c.strokeStyle = theme.light;
  c.lineWidth = Math.max(1, tile * 0.11);
  c.lineCap = "round";
  eachWall((x, y, col, row) => {
    if (isWall(col, row - 1)) return;
    c.beginPath();
    c.moveTo(x + (isWall(col - 1, row) ? 0 : r), y + tile * 0.09);
    c.lineTo(x + tile - (isWall(col + 1, row) ? 0 : r), y + tile * 0.09);
    c.stroke();
  });

  // Something growing on the walls: polyps, kelp blades, crystals or planks.
  // Placed by tile number, so they're the same every time.
  eachWall((x, y, col, row) => {
    const n = (col * 73 + row * 151 + maze.index * 29) % 97;
    const at = (fx: number, fy: number) => ({ x: x + tile * fx, y: y + tile * fy });
    c.globalAlpha = 0.55;
    if (maze.index === 3) {
      // Planks: a grain line and a nail.
      c.fillStyle = theme.dark;
      c.fillRect(x, y + tile * 0.5, tile, Math.max(0.8, tile * 0.06));
      if (n % 3 === 0) {
        const p = at(0.5, 0.3);
        c.beginPath();
        c.arc(p.x, p.y, tile * 0.06, 0, Math.PI * 2);
        c.fill();
      }
      return;
    }
    if (n % 2 === 0) return;
    c.fillStyle = n % 4 === 1 ? theme.light : theme.dark;
    const p = at(0.3 + (n % 5) * 0.1, 0.42 + (n % 3) * 0.13);
    c.beginPath();
    if (maze.index === 1) {
      c.ellipse(p.x, p.y, tile * 0.07, tile * 0.24, ((n % 7) - 3) * 0.2, 0, Math.PI * 2);
    } else if (maze.index === 2) {
      c.moveTo(p.x, p.y - tile * 0.2);
      c.lineTo(p.x + tile * 0.12, p.y);
      c.lineTo(p.x, p.y + tile * 0.2);
      c.lineTo(p.x - tile * 0.12, p.y);
      c.closePath();
    } else {
      c.arc(p.x, p.y, tile * (0.07 + (n % 3) * 0.03), 0, Math.PI * 2);
    }
    c.fill();
  });
  c.globalAlpha = 1;

  // The den gate.
  c.fillStyle = "#ffffff";
  c.globalAlpha = 0.75;
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (maze.tileAt(col, row) !== "gate") continue;
      c.fillRect(col * tile, (row + 0.42) * tile, tile, tile * 0.16);
    }
  }
  c.globalAlpha = 1;
}

export function drawItems(
  ctx: CanvasRenderingContext2D,
  maze: Maze,
  layout: Layout,
  t: number,
): void {
  const pulse = 0.75 + Math.sin(t * 5) * 0.25;
  maze.forEachItem((col, row, item) => {
    const { x, y } = tileToPixel(layout, col, row);
    if (item === "bubble") {
      ctx.beginPath();
      ctx.arc(x, y, layout.tile * 0.11, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.bubble;
      ctx.fill();
    } else {
      // Pearls pulse so they read as the thing worth going for.
      ctx.save();
      ctx.shadowColor = PALETTE.pearlGlow;
      ctx.shadowBlur = 12 * pulse;
      ctx.beginPath();
      ctx.arc(x, y, layout.tile * 0.28 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.pearl;
      ctx.fill();
      ctx.restore();
    }
  });
}

// ---------- Riley ----------

const DIR_ANGLE: Record<Dir, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
};

export function drawRiley(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: Dir,
  phase: number,
  radius: number,
): void {
  // Mouth opens and closes as she swims -- the chomp.
  const open = (Math.sin(phase * 9) * 0.5 + 0.5) * 0.62;

  ctx.save();
  ctx.translate(x, y);
  // Facing left is a mirror image, not half a turn: turned, she swam upside
  // down with her fin underneath.
  if (dir === "left") ctx.scale(-1, 1);
  else ctx.rotate(DIR_ANGLE[dir]);

  // Tail fin, behind the body.
  ctx.beginPath();
  ctx.moveTo(-radius * 0.75, 0);
  ctx.lineTo(-radius * 1.65, -radius * 0.7);
  ctx.lineTo(-radius * 1.35, 0);
  ctx.lineTo(-radius * 1.65, radius * 0.7);
  ctx.closePath();
  ctx.fillStyle = PALETTE.rileyFin;
  ctx.fill();

  // Body with the wedge bitten out of it.
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, open, Math.PI * 2 - open);
  ctx.closePath();
  ctx.fillStyle = PALETTE.riley;
  ctx.fill();

  // Top fin.
  ctx.beginPath();
  ctx.moveTo(-radius * 0.15, -radius * 0.85);
  ctx.quadraticCurveTo(-radius * 0.5, -radius * 1.5, -radius * 0.9, -radius * 0.7);
  ctx.closePath();
  ctx.fillStyle = PALETTE.rileyFin;
  ctx.fill();

  // Eye. Kept above the mouth line so the wedge never cuts through it.
  ctx.beginPath();
  ctx.arc(radius * 0.12, -radius * 0.42, radius * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = "#20303f";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(radius * 0.18, -radius * 0.48, radius * 0.06, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  // She's Miss Riley, so: a bow.
  ctx.fillStyle = "#ff5fa8";
  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(-radius * 0.18, -radius * 0.98);
    ctx.lineTo(-radius * 0.18 + side * radius * 0.5, -radius * 1.32);
    ctx.lineTo(-radius * 0.18 + side * radius * 0.5, -radius * 0.72);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(-radius * 0.18, -radius * 1.0, radius * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = "#ffc1de";
  ctx.fill();

  ctx.restore();
}

// ---------- Jellyfish ----------

export function drawJelly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: JellyKind,
  mode: JellyMode,
  dir: Dir,
  phase: number,
  radius: number,
  /** True while a frightened phase is about to end, for the warning flash. */
  flashing: boolean,
): void {
  const eaten = mode === "eaten";
  const frightened = mode === "frightened";

  ctx.save();
  ctx.translate(x, y);

  if (!eaten) {
    const body = frightened
      ? flashing && Math.floor(phase * 12) % 2 === 0
        ? PALETTE.frightenedFlash
        : PALETTE.frightened
      : JELLY_COLOR[kind];

    // Dome.
    ctx.beginPath();
    ctx.arc(0, -radius * 0.1, radius, Math.PI, 0);
    ctx.lineTo(radius, radius * 0.25);
    ctx.lineTo(-radius, radius * 0.25);
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();
    // A shine on the dome, so it reads as jelly.
    ctx.beginPath();
    ctx.ellipse(-radius * 0.38, -radius * 0.66, radius * 0.24, radius * 0.12, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fill();

    // Tentacles, waving.
    ctx.fillStyle = body;
    for (let i = -2; i <= 2; i += 1) {
      const sway = Math.sin(phase * 7 + i) * radius * 0.16;
      ctx.beginPath();
      ctx.moveTo(i * radius * 0.4 - radius * 0.16, radius * 0.2);
      ctx.quadraticCurveTo(
        i * radius * 0.4 + sway,
        radius * 0.7,
        i * radius * 0.4 + sway * 1.4,
        radius * 1.05,
      );
      ctx.lineTo(i * radius * 0.4 + sway * 1.4 + radius * 0.2, radius * 1.0);
      ctx.quadraticCurveTo(
        i * radius * 0.4 + sway + radius * 0.2,
        radius * 0.7,
        i * radius * 0.4 + radius * 0.16,
        radius * 0.2,
      );
      ctx.closePath();
      ctx.fill();
    }
  }

  // Eyes. Frightened jellyfish get a worried face; eaten ones are only eyes.
  const look = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
  for (const side of [-1, 1] as const) {
    const ex = side * radius * 0.36;
    const ey = -radius * 0.18;
    ctx.beginPath();
    ctx.ellipse(ex, ey, radius * 0.26, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    if (!frightened) {
      ctx.beginPath();
      ctx.arc(
        ex + (look?.[0] ?? 0) * radius * 0.1,
        ey + (look?.[1] ?? 0) * radius * 0.1,
        radius * 0.13,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = "#20303f";
      ctx.fill();
    }
  }

  if (frightened) {
    // A small wobbly mouth -- reads as "uh oh" rather than menacing, which is
    // the right note for a game aimed at kids.
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = radius * 0.12;
    ctx.beginPath();
    for (let i = 0; i <= 4; i += 1) {
      const mx = -radius * 0.4 + (i * radius * 0.8) / 4;
      const my = radius * 0.42 + (i % 2 === 0 ? 0 : radius * 0.12);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.stroke();
  }

  ctx.restore();
}

/** The floating "+200" style callout used for pearls and bonus shells. */
export function drawPopup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = PALETTE.waterDeep;
  ctx.lineWidth = 4;
  ctx.fillStyle = PALETTE.pearlGlow;
  ctx.font = '700 13px ui-monospace, "SF Mono", Menlo, monospace';
  ctx.textAlign = "center";
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** The treasure that floats in for a few seconds, a better one each level. */
export function drawTreasure(
  ctx: CanvasRenderingContext2D,
  kind: TreasureKind,
  x: number,
  y: number,
  radius: number,
): void {
  if (kind === "shell") {
    drawShell(ctx, x, y, radius);
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius, radius);
  ctx.lineJoin = "round";
  if (kind === "starfish") {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? 1.1 : 0.48;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = "#ff8a3d";
    ctx.strokeStyle = "#ff8a3d";
    ctx.lineWidth = 0.3;
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = "#ffd2a8";
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === "key") {
    ctx.strokeStyle = "#ffd84d";
    ctx.lineWidth = 0.32;
    ctx.beginPath();
    ctx.arc(-0.6, 0, 0.42, 0, Math.PI * 2);
    ctx.moveTo(-0.18, 0);
    ctx.lineTo(1.1, 0);
    ctx.moveTo(0.6, 0);
    ctx.lineTo(0.6, 0.5);
    ctx.moveTo(1.0, 0);
    ctx.lineTo(1.0, 0.5);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#ffd84d";
    ctx.beginPath();
    ctx.moveTo(-1, 0.7);
    ctx.lineTo(-1.1, -0.6);
    ctx.lineTo(-0.5, 0);
    ctx.lineTo(0, -0.95);
    ctx.lineTo(0.5, 0);
    ctx.lineTo(1.1, -0.6);
    ctx.lineTo(1, 0.7);
    ctx.closePath();
    ctx.fill();
    for (const [gx, tint] of [[-0.55, "#ff5470"], [0, "#54e0ff"], [0.55, "#3ddc84"]] as const) {
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.arc(gx, 0.4, 0.17, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, radius * 0.8);
  ctx.arc(0, radius * 0.2, radius, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = "#ffc9de";
  ctx.fill();
  ctx.strokeStyle = "#e0699a";
  ctx.lineWidth = radius * 0.14;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(0, radius * 0.7);
    ctx.lineTo(i * radius * 0.42, -radius * 0.62);
    ctx.stroke();
  }
  ctx.restore();
}

/** Riley's "lives remaining" pip in the shared HUD. */
export function drawRileyIcon(
  ctx: CanvasRenderingContext2D,
  highContrast: boolean,
): void {
  ctx.save();
  ctx.fillStyle = highContrast ? "#ffffff" : PALETTE.riley;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 6, 0.35, Math.PI * 2 - 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, 0);
  ctx.lineTo(-9, -4);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-9, 4);
  ctx.closePath();
  ctx.fillStyle = highContrast ? "#cccccc" : PALETTE.rileyFin;
  ctx.fill();
  ctx.restore();
}
