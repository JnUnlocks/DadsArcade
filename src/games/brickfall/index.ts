/**
 * BRICKFALL -- twenty-five levels of falling blocks.
 *
 * Owes its rules to the falling-block puzzle genre, and is careful about where
 * it gets them from. Tetris Holding v. Xio Interactive (2012) is the one case
 * in this whole arcade's lineage where a clone actually lost: the court agreed
 * that game *rules* are free to use, then found against the clone for copying
 * protectable *expression* -- the distinctive piece colours and overall look.
 * So the mechanics here are the genre's, and everything you can see or hear is
 * this arcade's own. See the notes in pieces.ts and core/music.ts.
 *
 * What the genre gets right, and is kept:
 *
 *   - Pieces come from a shuffled bag of all seven, not from a uniform roll.
 *     Waiting twenty pieces for a straight one isn't difficulty, it's a grudge.
 *   - Four rows at once is worth more than four singles, which is the only
 *     reason to build a well and wait instead of shaving the top.
 *   - Rotation kicks off walls and off the stack, so a piece in a tight spot
 *     turns instead of refusing, which otherwise reads as broken controls.
 *
 * Tuned for this family:
 *
 *   - Twenty-five levels, geometric from a very generous 0.9s a row down to
 *     0.05s, every level measurably different from the one before.
 *   - A lock delay, so a piece that lands next to a gap can still be slid into
 *     it. Without one, the last fraction of a second before a piece sets is
 *     pure punishment for being slow.
 *   - The landing guide is on permanently. An adult counts columns; a
 *     seven-year-old should be able to see where the piece is going.
 *
 * All of that is CLASSIC, and this class is it. The cabinet also holds a
 * second game, chosen on the way in: BRICK BLAST, where nothing falls and the
 * pieces are dragged onto a board from a tray of three. It shares the blocks
 * and the colours and nothing else, so it lives in blastgame.ts; this class
 * shows the choice and, when BRICK BLAST is picked, hands over to it.
 */

import type {
  GameHost,
  GameInstance,
  GameModule,
  HudState,
  StartOptions,
} from "../../core/game.ts";
import type { InputSnapshot } from "../../core/input.ts";
import { KOROBEINIKI } from "../../core/music.ts";
import { Particles } from "../../core/particles.ts";
import { Rng } from "../../core/rng.ts";
import { loadBests } from "../../core/storage.ts";
import { BLAST_BEST, BLAST_BOARD, BlastPuzzle } from "./blastgame.ts";
import { loadRun, loadWorldsSeen, runLabel, type SavedRun } from "./blastsave.ts";
import { Backdrop, blinking, drawBrick, drawFace, ROUND_FONT, type Mood } from "./blastart.ts";
import { worldAt, WORLDS } from "./blastworlds.ts";
import {
  clearLines,
  COLS,
  dropDistance,
  emptyGrid,
  fallInterval,
  fits,
  levelForLines,
  linesUntilNextLevel,
  lineScore,
  MAX_LEVEL,
  ROWS,
  settle,
  SPAWN_ROWS,
  type Grid,
  type Piece,
} from "./board.ts";
import {
  cellsFor,
  kickOffsets,
  PIECE_COLOURS,
  refillBag,
  type PieceKind,
} from "./pieces.ts";
import {
  drawBrickfallIcon,
  drawBlockLifeIcon,
  drawGrid,
  drawLandingGuide,
  drawPanel,
  drawPiece,
  drawWell,
  type Layout,
} from "./render.ts";
import "./brickfall.css";

const GAME_ID = "brickfall";

type Mode = "classic" | "blast";

const MODE_KEY = "hyperdrive.brickfall.mode";

/**
 * How long a landed piece can still be nudged before it sets.
 *
 * The single most important kindness in the genre. Without it, the instant a
 * piece touches down it is frozen, and every "I could see the gap and couldn't
 * reach it" moment is a rule rather than a mistake.
 */
const LOCK_DELAY = 0.5;

/** Rows a piece may be slid along after landing before it sets regardless. */
const MAX_LOCK_RESETS = 8;

/** Virtual units of horizontal drag that move the piece one column. */
const DRAG_PER_CELL = 13;

/** Drag during one touch that still counts as a tap (a rotate) rather than a swipe. */
const TAP_MAX_DRAG = 10;

/** Downward drag, in units, that soft-drops one row. */
const DRAG_PER_SOFT_DROP = 16;

/** How long cleared rows flash before the stack falls. */
const CLEAR_FLASH = 0.32;

const SOFT_DROP_POINTS = 1;
const HARD_DROP_POINTS = 2;

type Phase = "choosing" | "falling" | "clearing" | "over";

export class Brickfall implements GameInstance {
  private readonly host: GameHost;
  private readonly particles = new Particles();
  /** Behind the title card: the furthest world this device has reached. */
  private readonly titleWorld = WORLDS[loadWorldsSeen(WORLDS.length) - 1]!;
  private readonly title = new Backdrop(this.titleWorld);
  private titleClock = 0;
  private readonly root: HTMLElement;
  private mode: Mode = loadLastMode();
  /** The other game, once it has been picked. Everything is handed to it. */
  private blast: BlastPuzzle | null = null;
  private readonly rng = new Rng((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);

  private grid: Grid = emptyGrid();
  private bag: PieceKind[] = [];
  private piece: Piece;
  private next: PieceKind;

  private phase: Phase = "choosing";
  private level = 1;
  private lines = 0;
  private fallTimer = 0;
  private lockTimer = 0;
  private lockResets = 0;
  private landed = false;

  private clearing: number[] = [];
  private clearTimer = 0;

  // Gesture state.
  private dragX = 0;
  private dragY = 0;
  private touchDrag = 0;
  private wasPointerDown = false;
  private prevAxisX = 0;
  private prevAxisY = 0;
  private prevFire = false;

  private banner = "";
  private bannerTimer = 0;

  constructor(host: GameHost, start?: StartOptions) {
    this.host = host;
    this.root = document.createElement("div");
    this.root.className = "brickfall-root";
    this.next = this.draw();
    this.piece = this.spawn();
    // PLAY AGAIN goes straight back into the game just played; opening the
    // cabinet asks which.
    if (start?.again) this.begin(this.mode, false);
    else this.buildChooser();
  }

  // ----- Title card -----

  private buildChooser(): void {
    const bests = loadBests();
    const panel = document.createElement("div");
    panel.className = "brickfall-panel";

    const option = (mode: Mode, name: string, pitch: string, best: number, go: () => void) => {
      const button = document.createElement("button");
      button.className = `brickfall-mode brickfall-mode--${mode}`;
      const title = document.createElement("span");
      title.className = "brickfall-mode__name";
      title.textContent = name;
      const desc = document.createElement("span");
      desc.className = "brickfall-mode__pitch";
      desc.textContent = pitch;
      button.append(title, desc);
      if (best > 0) {
        const record = document.createElement("span");
        record.className = "brickfall-mode__best";
        record.textContent = `YOUR BEST ${String(best).padStart(6, "0")}`;
        button.append(record);
      }
      button.addEventListener("click", go);
      return button;
    };

    const blast = option(
      "blast",
      "BRICK BLAST",
      "Nothing falls. Drag the three pieces onto the board, tap one to turn it, and fill a row or a column to blast it.",
      bests[BLAST_BEST] ?? 0,
      () => this.begin("blast", true),
    );
    blast.append(worldsFound());

    // A Brick Blast game left unfinished comes first, ready to carry on.
    const saved = loadRun();
    if (saved) {
      const resume = option("blast", "KEEP BLASTING", "Your saved Brick Blast game, right where you left it.", 0, () =>
        this.begin("blast", true, saved),
      );
      resume.classList.add("brickfall-mode--resume");
      const where = document.createElement("span");
      where.className = "brickfall-mode__best";
      where.textContent = `${runLabel(saved)} · ${worldAt(saved.lines).name}`;
      resume.append(where);
      panel.append(resume);
      blast.querySelector(".brickfall-mode__name")!.textContent = "NEW BRICK BLAST";
      blast.querySelector(".brickfall-mode__pitch")!.textContent =
        "Start again from zero. Your saved game is kept until you place the first piece.";
    }

    panel.append(
      blast,
      option(
        "classic",
        "CLASSIC",
        "Brickfall as it has always been. Pieces fall, you steer them.",
        bests[GAME_ID] ?? 0,
        () => this.begin("classic", true),
      ),
    );
    this.root.replaceChildren(panel);
  }

  /** The cabinet's name over a row of its bricks, who are pleased to see you. */
  private drawTitle(ctx: CanvasRenderingContext2D): void {
    const { view, settings } = this.host;
    const still = settings.reducedMotion;
    const mid = view.w / 2;
    this.title.render(ctx, view.w, view.h);

    const size = 40;
    const gap = 4;
    const top = view.insetTop + Math.max(58, view.h * 0.12);
    const kinds: PieceKind[] = ["I", "J", "T", "S", "O", "Z", "L"];
    const left = mid - (kinds.length * size + (kinds.length - 1) * gap) / 2;
    const moods: Mood[] = ["calm", "wow", "grin", "calm", "grin", "wow", "calm"];
    kinds.forEach((kind, i) => {
      const hop = still ? 0 : Math.max(0, Math.sin(this.titleClock * 2.6 - i * 0.55)) * 9;
      const x = left + i * (size + gap);
      drawBrick(ctx, this.titleWorld, x, top - hop, size, kind);
      drawFace(ctx, x, top - hop, size, moods[i]!, !still && blinking(this.titleClock, i));
    });

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.lineJoin = "round";
    ctx.font = `900 ${settings.largeText ? 50 : 46}px ${ROUND_FONT}`;
    ctx.strokeStyle = "rgba(8,6,26,0.9)";
    ctx.lineWidth = 9;
    ctx.strokeText("BRICKFALL", mid, top + size + 16);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("BRICKFALL", mid, top + size + 16);
    ctx.restore();
  }

  private begin(mode: Mode, chosen: boolean, saved: SavedRun | null = null): void {
    this.mode = mode;
    saveLastMode(mode);
    if (chosen) this.host.sfx("uiSelect");
    this.root.classList.add("brickfall-root--playing");

    if (mode === "blast") {
      // No DROP button: there is nothing to drop.
      this.root.replaceChildren();
      this.blast = new BlastPuzzle(this.host, saved);
      return;
    }

    // A hard-drop button, because the gesture for it is the least discoverable.
    const button = document.createElement("button");
    button.className = "drop-btn";
    button.textContent = "DROP";
    button.setAttribute("aria-label", "Hard drop");
    button.addEventListener("click", () => this.hardDrop());
    this.root.replaceChildren(button);

    this.resetGestures();
    this.phase = "falling";
    this.host.playMusic(KOROBEINIKI);
    // Say the goal once, up front, in plain words.
    this.say(`CLEAR ${linesUntilNextLevel(0)} LINES TO LEVEL UP`);
    this.bannerTimer = 3;
  }

  // ----- Loop -----

  update(dt: number, input: InputSnapshot): void {
    if (this.blast) {
      this.blast.update(dt);
      return;
    }
    if (this.phase === "choosing") {
      this.titleClock += dt;
      this.title.update(dt, this.host.settings.reducedMotion);
      return;
    }

    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    this.particles.update(dt);

    if (this.phase === "over") return;

    if (this.phase === "clearing") {
      this.clearTimer -= dt;
      if (this.clearTimer <= 0) this.finishClear();
      return;
    }

    this.readInput(input);
    this.applyGravity(dt);
  }

  render(ctx: CanvasRenderingContext2D, _alpha: number): void {
    if (this.blast) {
      this.blast.render(ctx);
      return;
    }

    const { settings } = this.host;
    const layout = this.layout();

    if (this.phase === "choosing") {
      this.drawTitle(ctx);
      return;
    }

    drawWell(ctx, layout);
    drawGrid(
      ctx,
      layout,
      this.grid,
      new Set(this.clearing),
      // Flashing rows blink twice across the clear window.
      this.phase === "clearing" && Math.floor(this.clearTimer * 12) % 2 === 0,
    );

    if (this.phase === "falling") {
      drawLandingGuide(ctx, layout, this.piece, dropDistance(this.grid, this.piece));
      drawPiece(ctx, layout, this.piece, this.landed ? 0.75 : 1);
    }

    drawPanel(
      ctx,
      layout,
      this.next,
      this.level,
      MAX_LEVEL,
      this.lines,
      linesUntilNextLevel(this.lines),
      settings.largeText,
    );

    this.particles.render(ctx);

    if (this.bannerTimer > 0 && this.banner) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffc14d";
      ctx.font = "700 15px ui-monospace, Menlo, Consolas, monospace";
      ctx.fillText(this.banner, layout.x0 + (layout.cell * COLS) / 2, layout.y0 - 10);
      ctx.restore();
    }
  }

  feedbackContext(): string {
    if (this.blast) return this.blast.where();
    return this.phase === "choosing" ? "choosing a mode" : `CLASSIC, level ${this.level}`;
  }

  hud(): HudState {
    if (this.blast) return this.blast.hud();
    // No lives in this genre; the well filling up is the whole failure state.
    return { lives: 0, progress: this.level, progressLabel: "Level", hidden: this.phase === "choosing" };
  }

  /** The mode buttons on the title card, then CLASSIC's DROP button. */
  extraControls(): HTMLElement {
    return this.root;
  }

  /** Nothing moves on the title card, so there is nothing to pause. */
  pausesWhenHidden(): boolean {
    return this.blast !== null || this.phase !== "choosing";
  }

  onPause(): void {
    this.resetGestures();
    this.blast?.cancelDrag();
  }

  onResume(): void {
    this.resetGestures();
  }

  destroy(): void {
    this.blast?.destroy();
    this.host.stopMusic();
  }

  // ----- Layout -----

  private layout(): Layout {
    const { view } = this.host;
    const panelW = 76;
    const top = view.insetTop + 62;
    // Room for the DROP button: worked out from where the button really is
    // on screen when it's there, so the well can never run underneath it,
    // whatever the phone's safe area or the text size does to the button.
    let bottom = view.insetBottom + 76;
    const button = this.root.querySelector(".drop-btn");
    if (button instanceof HTMLElement && button.isConnected) {
      const rect = button.getBoundingClientRect();
      if (rect.height > 0) bottom = Math.max(bottom, view.h - view.toWorldY(rect.top) + 8);
    }
    const cell = Math.min(
      (view.w - panelW - 16) / COLS,
      (view.h - top - bottom) / ROWS,
    );
    const wellW = cell * COLS;
    const totalW = wellW + 10 + panelW;
    const x0 = Math.max(6, (view.w - totalW) / 2);
    return {
      x0,
      y0: top + (view.h - top - bottom - cell * ROWS) / 2,
      cell,
      panelX: x0 + wellW + 10,
    };
  }

  // ----- Pieces -----

  private draw(): PieceKind {
    if (this.bag.length === 0) {
      this.bag = refillBag((items) => {
        const copy = [...items];
        for (let i = copy.length - 1; i > 0; i -= 1) {
          const j = this.rng.int(0, i);
          const a = copy[i]!;
          copy[i] = copy[j]!;
          copy[j] = a;
        }
        return copy;
      });
    }
    return this.bag.pop()!;
  }

  private spawn(): Piece {
    const kind = this.next;
    this.next = this.draw();
    this.landed = false;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.fallTimer = 0;

    // Spawn above the lip so a piece is never drawn half-embedded in the wall
    // of the well on the frame it appears.
    const piece: Piece = { kind, rotation: 0, col: 3, row: 0 };

    if (!fits(this.grid, piece)) {
      this.phase = "over";
      this.host.stopMusic();
      this.host.sfx("playerExplode");
      this.host.gameOver({
        progress: this.level,
        progressLabel: "Level",
        changeLabel: "CHANGE MODE",
      });
    }
    return piece;
  }

  // ----- Input -----

  private resetGestures(): void {
    this.dragX = 0;
    this.dragY = 0;
    this.touchDrag = 0;
    this.wasPointerDown = false;
    this.prevAxisX = 0;
    this.prevAxisY = 0;
    this.prevFire = false;
  }

  private readInput(input: InputSnapshot): void {
    const released = this.wasPointerDown && !input.pointerDown;
    this.wasPointerDown = input.pointerDown;

    if (input.pointerDown) {
      this.touchDrag += Math.abs(input.dragX) + Math.abs(input.dragY);
      this.dragX += input.dragX;
      this.dragY += input.dragY;
    }

    // Dragging moves the piece a column at a time rather than a swipe firing a
    // single step: on a board this wide you often want to travel four or five
    // columns, and five separate swipes to do it is exhausting.
    while (Math.abs(this.dragX) >= DRAG_PER_CELL) {
      const dir = this.dragX > 0 ? 1 : -1;
      this.dragX -= dir * DRAG_PER_CELL;
      this.move(dir);
    }

    while (this.dragY >= DRAG_PER_SOFT_DROP) {
      this.dragY -= DRAG_PER_SOFT_DROP;
      this.softDrop();
    }
    if (this.dragY < 0) this.dragY = 0; // upward drag isn't a control

    if (released) {
      // A touch that never became a drag is a tap, and a tap rotates.
      if (this.touchDrag < TAP_MAX_DRAG) this.rotate();
      this.touchDrag = 0;
      this.dragX = 0;
      this.dragY = 0;
    }

    // Keyboard axes are levels, not edges -- act on the change or a held key
    // machine-guns the piece across the well.
    const axisX = Math.sign(input.axisX);
    const axisY = Math.sign(input.axisY);
    if (axisX !== 0 && axisX !== this.prevAxisX) this.move(axisX);
    if (axisY > 0 && axisY !== this.prevAxisY) this.softDrop();
    if (axisY < 0 && axisY !== this.prevAxisY) this.rotate();
    this.prevAxisX = axisX;
    this.prevAxisY = axisY;

    // Space is hard drop. Edge-triggered: autofire makes `firing` a level that
    // is permanently true, so using it directly would slam every piece down
    // the instant it spawned.
    if (input.firePressed && !this.prevFire) this.hardDrop();
    this.prevFire = input.firePressed;
  }

  // ----- Moves -----

  private move(dir: number): void {
    if (this.phase !== "falling") return;
    const moved = { ...this.piece, col: this.piece.col + dir };
    if (!fits(this.grid, moved)) return;
    this.piece = moved;
    this.host.sfx("pieceMove");
    this.touchLock();
  }

  private rotate(): void {
    if (this.phase !== "falling") return;
    const rotation = (this.piece.rotation + 1) % 4;

    for (const [dc, dr] of kickOffsets()) {
      const candidate = {
        ...this.piece,
        rotation,
        col: this.piece.col + dc,
        row: this.piece.row + dr,
      };
      if (fits(this.grid, candidate)) {
        this.piece = candidate;
        this.host.sfx("pieceRotate");
        this.touchLock();
        return;
      }
    }
  }

  private softDrop(): void {
    if (this.phase !== "falling") return;
    const moved = { ...this.piece, row: this.piece.row + 1 };
    if (!fits(this.grid, moved)) return;
    this.piece = moved;
    this.fallTimer = 0;
    this.host.addScore(SOFT_DROP_POINTS);
  }

  private hardDrop(): void {
    if (this.phase !== "falling") return;
    const distance = dropDistance(this.grid, this.piece);
    this.piece = { ...this.piece, row: this.piece.row + distance };
    this.host.addScore(distance * HARD_DROP_POINTS);
    this.host.sfx("pieceLand");
    this.lockPiece();
  }

  /**
   * Restart the lock countdown after a successful nudge.
   *
   * Capped, or a piece could be slid back and forth on the floor forever and
   * the well would never fill.
   */
  private touchLock(): void {
    if (!this.landed) return;
    if (this.lockResets >= MAX_LOCK_RESETS) return;
    this.lockResets += 1;
    this.lockTimer = 0;
  }

  // ----- Gravity -----

  private applyGravity(dt: number): void {
    const resting = !fits(this.grid, { ...this.piece, row: this.piece.row + 1 });

    if (resting) {
      if (!this.landed) {
        this.landed = true;
        this.lockTimer = 0;
        this.host.sfx("pieceLand");
      }
      this.lockTimer += dt;
      if (this.lockTimer >= LOCK_DELAY) this.lockPiece();
      return;
    }

    this.landed = false;
    this.fallTimer += dt;
    const interval = fallInterval(this.level);
    while (this.fallTimer >= interval) {
      this.fallTimer -= interval;
      const moved = { ...this.piece, row: this.piece.row + 1 };
      if (!fits(this.grid, moved)) break;
      this.piece = moved;
    }
  }

  private lockPiece(): void {
    settle(this.grid, this.piece);

    const full: number[] = [];
    for (let row = 0; row < this.grid.length; row += 1) {
      if (this.grid[row]!.every((cell) => cell !== null)) full.push(row);
    }

    if (full.length === 0) {
      this.piece = this.spawn();
      return;
    }

    this.clearing = full;
    this.clearTimer = CLEAR_FLASH;
    this.phase = "clearing";
    this.host.sfx(full.length >= 4 ? "fourLines" : "lineClear");
    if (full.length >= 4) this.host.shake(5);

    const layout = this.layout();
    for (const row of full) {
      this.particles.burst(
        layout.x0 + (layout.cell * COLS) / 2,
        layout.y0 + (row - SPAWN_ROWS + 0.5) * layout.cell,
        PIECE_COLOURS[this.piece.kind],
        16,
        110,
      );
    }
  }

  private finishClear(): void {
    const { grid } = clearLines(this.grid);
    this.grid = grid;

    const count = this.clearing.length;
    this.clearing = [];
    this.lines += count;
    this.host.addScore(lineScore(count, this.level));

    const nextLevel = levelForLines(this.lines);
    if (nextLevel > this.level) {
      this.level = nextLevel;
      this.host.sfx("levelUp");
      this.say(this.level >= MAX_LEVEL ? "MAX LEVEL!" : `LEVEL ${this.level}`);
      // The music tightens as the climb steepens -- the cheapest way to make a
      // board feel like it's closing in.
      this.host.setMusicTempo(1 + (this.level - 1) * 0.028);
    } else if (count >= 4) {
      this.say("FOUR ROWS!");
    }

    this.phase = "falling";
    this.piece = this.spawn();
  }

  private say(text: string): void {
    this.banner = text;
    this.bannerTimer = 1.4;
  }
}

/** A dot for each world, lit for the worlds this device has reached. */
function worldsFound(): HTMLElement {
  const seen = loadWorldsSeen(WORLDS.length);
  const row = document.createElement("span");
  row.className = "brickfall-worlds";
  WORLDS.forEach((world, i) => {
    const dot = document.createElement("i");
    if (i < seen) dot.style.background = `linear-gradient(160deg, ${world.glow}, ${world.sky[1]})`;
    row.append(dot);
  });
  row.append(`${seen} OF ${WORLDS.length} WORLDS FOUND`);
  return row;
}

function loadLastMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === "blast" ? "blast" : "classic";
  } catch {
    return "classic";
  }
}

function saveLastMode(mode: Mode): void {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Storage disabled -- PLAY AGAIN just won't remember.
  }
}

export const brickfallModule: GameModule = {
  id: GAME_ID,
  title: "BRICKFALL",
  progressShort: "LV",
  blurb: "CLASSIC: steer the falling pieces. BRICK BLAST: drag pieces onto the board.",
  howToPlay: [
    "CLASSIC: drag to slide the piece, tap to turn it, and drag down or tap DROP to go faster. The outline shows where it lands.",
    "CLASSIC: fill a row to clear it. Four at once scores the most. Each level is faster, and it ends when the stack reaches the top.",
    "BRICK BLAST: nothing falls. Tap a piece to turn it, then drag it onto the board. Fill a row or a column to blast it.",
    "BRICK BLAST: clear again within three pieces to build a COMBO. The dots show how many you have left, and the band joins in as it grows.",
    "BRICK BLAST: clear a line with a power brick in it. A BOMB takes the squares around it, a BOLT its row and column, a STAR doubles the points.",
    "BRICK BLAST: every 18 lines opens a new world. It ends when no piece fits. Leave any time: your game is saved after every piece.",
  ],
  accent: "#8e7bff",
  extraBoard: {
    id: BLAST_BOARD,
    label: "BLAST",
    // A different game, not a variant: listed on the high-score screen by name.
    standalone: { title: "BRICK BLAST", accent: "#ff5fae" },
  },

  drawIcon(ctx, size) {
    drawBrickfallIcon(ctx, size);
  },

  drawLifeIcon(ctx, highContrast) {
    drawBlockLifeIcon(ctx, highContrast);
  },

  create(host: GameHost, start?: StartOptions): GameInstance {
    return new Brickfall(host, start);
  },
};

export { cellsFor };
