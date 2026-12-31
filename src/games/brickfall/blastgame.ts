/**
 * BRICK BLAST -- Brickfall's second game.
 *
 * Nothing falls. Three pieces wait in a tray under an eight-by-eight board;
 * tap one to turn it, drag it on, and any row or column it finishes is
 * blasted away. When all three are down, three more arrive. The game ends
 * when nothing in the tray fits anywhere, however it is turned.
 *
 * This is the children's game. The deal is kind, and a player who has been
 * looking at the board for a few seconds is shown somewhere a piece could go.
 *
 * It began as Classic with fireworks on top -- the same falling pieces, with
 * shattering rows and a combo. Riley's verdict was that the pieces shouldn't
 * fall at all: you should be choosing from the ones at the bottom. She was
 * describing a different game, and this is it. The rules are in puzzle.ts;
 * the fireworks survived and are in blast.ts.
 *
 * In v0.74.0 it got its own look, faces and band for her: eight worlds
 * (blastworlds.ts), bricks (blastart.ts), a tune that joins in with the combo
 * (blastmusic.ts, blastsound.ts), and a game that is still there after the
 * app closes (blastsave.ts). What fits, what clears and what it pays did not
 * change, so scores from before and after belong on the same board.
 */

import type { GameHost, HudState } from "../../core/game.ts";
import { Rng } from "../../core/rng.ts";
import { loadBests } from "../../core/storage.ts";
import { BlastFx } from "./blast.ts";
import { Backdrop, blinking, drawBrick, drawFace, edged, faceCell, ROUND_FONT, Still, type Mood } from "./blastart.ts";
import { clearRun, reachWorld, saveRun, type SavedRun } from "./blastsave.ts";
import { BlastSound } from "./blastsound.ts";
import { LINES_PER_WORLD, worldAt, worldStep, WORLDS, type World } from "./blastworlds.ts";
import {
  anyMoves,
  bestMove,
  blastScore,
  boardClearBonus,
  COMBO_GRACE,
  deal,
  emptyBoard,
  emptyPowers,
  GIFT_EVERY,
  fitsTurned,
  fullLines,
  isEmpty,
  levelForLines,
  LINES_PER_LEVEL,
  MAX_LEVEL,
  nearestFit,
  place,
  placePower,
  placeScore,
  powerUp,
  resolveClear,
  rotate,
  SIZE,
  type Board,
  type Cleared,
  type Lines,
  type Move,
  type Power,
  type Powers,
  type Shape,
} from "./puzzle.ts";

/** Runs are filed here, apart from the Classic board. */
export const BLAST_BOARD = "blast";

/** Where the shell keeps this game's personal best. */
export const BLAST_BEST = `brickfall:${BLAST_BOARD}`;

/** The scoreboard turns away a run that says it took longer than six hours. */
const LONGEST_RUN_MS = 6 * 60 * 60 * 1000 - 1000;

/** Seconds the blast takes to travel one square out from the piece that set it off. */
const BLAST_PER_CELL = 0.03;

/** How long the rim of the board stays lit after a big moment. */
const GLOW_TIME = 0.7;

/** A beat between the last piece going down and the game-over card. */
const END_PAUSE = 2.3;

/** The tray leaves room for the longest piece at this share of a board square. */
const TRAY_SCALE = 0.5;
/** Shorter pieces are drawn up to this big, so their faces can be seen. */
const TRAY_SCALE_MAX = 0.68;

/**
 * How far a touch on a tray piece can wander and still be a tap. A tap turns
 * the piece; anything further picks it up.
 */
const TAP_SLOP = 9;

/** How long a turned piece takes to settle after its little jump. */
const TURN_POP = 0.16;

/** Seconds for a piece to grow from tray size to board size in the hand. */
const LIFT_TIME = 0.09;

/** Seconds for a piece let go of in the wrong place to glide home. */
const HOME_TIME = 0.2;

/** Seconds for a new piece to pop up, and the wait between one and the next. */
const DEAL_TIME = 0.26;
const DEAL_STAGGER = 0.075;

/** How long bricks bounce, and a face grins, after a piece goes down. */
const SETTLE_TIME = 0.2;
const GRIN_TIME = 0.95;

/** How long a new world's name stays up. */
const CARD_TIME = 2.2;

/** The blast that opens a new world gets this long to itself first. */
const ARRIVE_AFTER = 0.85;

/**
 * Seconds without a touch before the game shows somewhere a piece could go.
 *
 * Long enough that a player who is thinking gets to finish the thought, and
 * short enough that a stuck six-year-old is helped before they give up.
 */
const HINT_AFTER = 5;

/** What each power brick shouts when it goes off, and its colour. */
const POWER_SHOUTS: Readonly<Record<Power, string>> = { bomb: "KABOOM!", bolt: "ZAP!", star: "DOUBLE!" };
const POWER_COLOURS: Readonly<Record<Power, string>> = { bomb: "#ff8a3d", bolt: "#ffe14d", star: "#fff3a8" };

/** What a clear is called, by how many lines went with one piece. */
const SHOUTS = ["", "NICE!", "GREAT!", "AWESOME!", "BRICK BLAST!"] as const;
const SHOUT_COLOURS = ["", "#46e0ff", "#3ddc97", "#ffc14d", "#ff5fae"] as const;

/** The phone's part in it, by lines: a tick for one, a drum roll for four. */
const CLEAR_BUZZ: ReadonlyArray<number | readonly number[]> = [
  0,
  25,
  [35, 40, 55],
  [40, 40, 40, 40, 90],
  [70, 50, 70, 50, 160],
];

interface Layout {
  x0: number;
  y0: number;
  cell: number;
  trayTop: number;
  trayH: number;
  slotW: number;
}

interface Drag {
  slot: number;
  pointerId: number;
  /** Where the finger is, in virtual units. */
  x: number;
  y: number;
  /** Where it first came down. */
  startX: number;
  startY: number;
  /** False until the touch has gone far enough to be a drag and not a tap. */
  lifted: boolean;
}

/** A square that has been cleared by the rules and is waiting for the blast to reach it. */
interface Dying extends Cleared {
  due: number;
}

/** A piece on its way back to the tray, from where it was let go. */
interface Homing {
  slot: number;
  /** The middle of the piece. */
  x: number;
  y: number;
  t: number;
}

/** Fast, then easing in. */
const ease = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
/** Past the mark and back: a pop. */
const pop = (t: number): number => {
  const u = Math.min(1, Math.max(0, t)) - 1;
  return 1 + 2.7 * u * u * u + 1.7 * u * u;
};

export class BlastPuzzle {
  private readonly host: GameHost;
  private readonly fx = new BlastFx();
  private readonly rng = new Rng((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);

  private board: Board = emptyBoard();
  /** Power bricks on the board, square by square (puzzle.ts). */
  private powers: Powers = emptyPowers();
  /** Set on reaching every fifth level: the next hand brings a power brick. */
  private giftNext = false;
  private tray: Array<Shape | null> = [];
  private level = 1;
  private lines = 0;

  /** Clears in a row, and pieces placed since the last one. */
  private combo = 0;
  private sinceClear = 0;

  private drag: Drag | null = null;
  /** Counts down in a slot whose piece has just been turned. */
  private readonly turnPop = [0, 0, 0];
  /** Turns so far, so tapping round and round plays a little tune. */
  private turned = 0;
  private clock = 0;
  private idle = 0;
  private hint: Move | null = null;
  private dying: Dying[] = [];
  private blastClock = 0;

  private glowColour = "#ffffff";
  private glowTimer = 0;
  private banner = "";
  private bannerTimer = 0;

  private readonly sound: BlastSound;
  private readonly backdrop: Backdrop;
  private readonly furniture = new Still();
  /** How far the held piece has grown from tray size, 0 to 1. */
  private lift = 0;
  private homing: Homing | null = null;
  /** Seconds since the hand was dealt. */
  private dealt = 0;
  /** The squares the last piece went on, for the bounce and the grin. */
  private landed: { cells: ReadonlyArray<readonly [number, number]>; face: number; t: number } | null = null;
  /** A new world's name, while it's up. */
  private card: { name: string; first: boolean; t: number } | null = null;
  /** The world on screen, which is a moment behind the one the lines say. */
  private world: World;
  private lastWorld: World;
  /** Counts down to a new one being shown. */
  private arriving = 0;

  /** Time played in milliseconds, over every sitting. */
  private played = 0;
  private bestCombo = 0;
  private bestLines = 0;
  private readonly best: number;
  private passedBest: boolean;

  private ending = false;
  private endTimer = 0;
  private over = false;

  /** A new game, or one carried on from `saved`. */
  constructor(host: GameHost, saved: SavedRun | null = null) {
    this.host = host;
    this.best = loadBests()[BLAST_BEST] ?? 0;
    if (saved) {
      this.board = saved.board;
      this.powers = saved.powers;
      this.tray = saved.tray;
      this.lines = saved.lines;
      this.level = levelForLines(saved.lines);
      this.combo = saved.combo;
      this.sinceClear = saved.sinceClear;
      this.giftNext = saved.giftNext;
      this.played = saved.ms;
      this.bestCombo = saved.bestCombo;
      this.bestLines = saved.bestLines;
      host.addScore(saved.score);
      this.say("WELCOME BACK! RIGHT WHERE YOU LEFT IT", 3.5);
    } else {
      this.tray = this.dealHand();
      this.say("DRAG A PIECE ON. TAP IT TO TURN IT.", 6);
    }
    this.passedBest = this.best === 0 || host.score > this.best;
    this.world = worldAt(this.lines);
    this.lastWorld = this.world;
    this.backdrop = new Backdrop(this.world);
    this.sound = new BlastSound(host, worldStep(this.lines));
    this.sound.setHeat(this.combo);
    this.sound.start();

    const { canvas } = host.view;
    canvas.addEventListener("pointerdown", this.onPointerDown);
    canvas.addEventListener("pointermove", this.onPointerMove);
    canvas.addEventListener("pointerup", this.onPointerUp);
    canvas.addEventListener("pointercancel", this.onPointerCancel);
  }

  destroy(): void {
    const { canvas } = this.host.view;
    canvas.removeEventListener("pointerdown", this.onPointerDown);
    canvas.removeEventListener("pointermove", this.onPointerMove);
    canvas.removeEventListener("pointerup", this.onPointerUp);
    canvas.removeEventListener("pointercancel", this.onPointerCancel);
    this.sound.destroy();
  }

  /** What a feedback note says about where it was written. */
  where(): string {
    return `BRICK BLAST, level ${this.level}, ${this.world.name}`;
  }

  /** Put a held piece back, e.g. when the game is paused mid-drag. */
  cancelDrag(): void {
    this.drag = null;
  }

  hud(): HudState {
    return { lives: 0, progress: this.level, progressLabel: "Level", rollScore: true, best: this.best };
  }

  // ----- Loop -----

  update(dt: number): void {
    this.fx.calm = this.host.settings.reducedMotion;
    this.fx.update(dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    if (this.glowTimer > 0) this.glowTimer -= dt;
    this.clock += dt;
    if (!this.ending) this.played += dt * 1000;
    this.backdrop.update(dt, this.fx.calm);
    this.dealt += dt;
    if (this.drag?.lifted) this.lift = Math.min(1, this.lift + dt / LIFT_TIME);
    if (this.homing && (this.homing.t += dt / HOME_TIME) >= 1) this.homing = null;
    if (this.landed && (this.landed.t += dt) >= GRIN_TIME) this.landed = null;
    if (this.card && (this.card.t += dt) >= CARD_TIME) this.card = null;
    if (this.arriving > 0 && !this.ending && (this.arriving -= dt) <= 0) this.enterWorld();
    for (let slot = 0; slot < this.turnPop.length; slot += 1) {
      if (this.turnPop[slot]! > 0) this.turnPop[slot]! -= dt;
    }

    // Left alone for a while, show somewhere a piece could go. Any touch
    // takes the hint away and starts the wait again.
    if (!this.drag && !this.ending) {
      this.idle += dt;
      if (this.idle >= HINT_AFTER && !this.hint) this.hint = bestMove(this.board, this.tray);
    }

    if (this.dying.length > 0) {
      this.blastClock += dt;
      this.blastDue();
    }

    if (this.ending && !this.over) {
      this.endTimer -= dt;
      if (this.endTimer <= 0) {
        this.over = true;
        this.host.gameOver({
          progress: this.level,
          progressLabel: "Level",
          boardId: BLAST_BOARD,
          changeLabel: "CHANGE MODE",
          headline: "NO MORE MOVES",
          durationMs: Math.min(LONGEST_RUN_MS, Math.round(this.played)),
          extra: () => this.results(),
        });
      }
    }
  }

  /** Break every square the blast has reached since the last frame. */
  private blastDue(): void {
    const layout = this.layout();
    this.dying = this.dying.filter((square) => {
      if (this.blastClock < square.due) return true;
      this.fx.shatter(
        layout.x0 + square.col * layout.cell,
        layout.y0 + square.row * layout.cell,
        layout.cell,
        this.world.tones[square.tone],
      );
      return false;
    });
  }

  // ----- Layout -----

  private layout(): Layout {
    const { view } = this.host;
    // Under the score line, with a row for the world, the lines and the combo.
    const top = view.insetTop + 118;
    const bottom = view.insetBottom + 14;
    const gap = 22;
    // The tray is five tray-squares tall, so the longest piece fits upright.
    const trayRows = 5 * TRAY_SCALE;
    const cell = Math.min(
      (view.w - 20) / SIZE,
      (view.h - top - bottom - gap) / (SIZE + trayRows),
    );
    const boardW = cell * SIZE;
    // A tall phone has room to spare: some goes to a deeper tray.
    const spare = Math.max(0, view.h - top - bottom - boardW - gap - cell * trayRows);
    const trayH = cell * trayRows + Math.min(spare * 0.4, cell * 0.7);
    const y0 = top + Math.max(0, (view.h - top - bottom - boardW - gap - trayH) / 2);
    return {
      x0: (view.w - boardW) / 2,
      y0,
      cell,
      trayTop: y0 + boardW + gap,
      trayH,
      slotW: view.w / 3,
    };
  }

  /**
   * Where a held piece is drawn: above the finger, not under it.
   *
   * Under the finger is the one place on a phone you can't see. The piece
   * rides a little more than its own height above the touch, so the whole of
   * it -- and the squares it is about to cover -- stay in view.
   */
  private heldOrigin(layout: Layout, shape: Shape, drag: Drag): { x: number; y: number } {
    return {
      x: drag.x - (shape.w * layout.cell) / 2,
      y: drag.y - layout.cell * 1.4 - shape.h * layout.cell,
    };
  }

  /** Where a held piece would go if it were let go now, or null for nowhere. */
  private target(layout: Layout, shape: Shape, drag: Drag): { col: number; row: number } | null {
    const origin = this.heldOrigin(layout, shape, drag);
    return nearestFit(
      this.board,
      shape,
      (origin.x - layout.x0) / layout.cell,
      (origin.y - layout.y0) / layout.cell,
    );
  }

  /** How big a waiting piece's squares are: as big as its slot allows. */
  private traySize(layout: Layout, shape: Shape): number {
    return Math.min(
      layout.cell * TRAY_SCALE_MAX,
      (layout.slotW - 16) / shape.w,
      (layout.trayH - 8) / shape.h,
    );
  }

  /** The middle of a tray slot. */
  private slotMiddle(layout: Layout, slot: number): { x: number; y: number } {
    return { x: layout.slotW * (slot + 0.5), y: layout.trayTop + layout.trayH / 2 };
  }

  // ----- Touch -----

  private onPointerDown = (event: PointerEvent): void => {
    if (this.drag || this.ending) return;
    const { view } = this.host;
    const x = view.toWorldX(event.clientX);
    const y = view.toWorldY(event.clientY);
    const layout = this.layout();

    // Generous above and below: the pieces are small and thumbs are not.
    if (y < layout.trayTop - 12 || y > layout.trayTop + layout.trayH + 28) return;
    const slot = Math.max(0, Math.min(2, Math.floor(x / layout.slotW)));
    if (!this.tray[slot]) return;

    this.drag = { slot, pointerId: event.pointerId, x, y, startX: x, startY: y, lifted: false };
    this.lift = 0;
    if (this.homing?.slot === slot) this.homing = null;
    this.bannerTimer = 0;
    this.idle = 0;
    this.hint = null;
  };

  private onPointerMove = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag.x = this.host.view.toWorldX(event.clientX);
    drag.y = this.host.view.toWorldY(event.clientY);
    if (!drag.lifted && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > TAP_SLOP) {
      drag.lifted = true;
      this.sound.pick();
    }
  };

  private onPointerUp = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    this.drag = null;

    const shape = this.tray[drag.slot];
    if (!shape) return;
    this.idle = 0;

    // A touch that never went anywhere is a tap, and a tap turns the piece.
    if (!drag.lifted) {
      this.tray[drag.slot] = rotate(shape);
      this.turnPop[drag.slot] = TURN_POP;
      this.turned += 1;
      this.sound.turn(this.turned);
      this.host.buzz(8);
      return;
    }

    drag.x = this.host.view.toWorldX(event.clientX);
    drag.y = this.host.view.toWorldY(event.clientY);
    const layout = this.layout();
    const spot = this.target(layout, shape, drag);
    if (spot) {
      this.put(drag.slot, shape, spot.col, spot.row);
      return;
    }
    // Let go anywhere it doesn't fit and it simply goes back to the tray.
    this.sendHome(layout, shape, drag);
    this.sound.back();
  };

  private sendHome(layout: Layout, shape: Shape, drag: Drag): void {
    const origin = this.heldOrigin(layout, shape, drag);
    this.homing = {
      slot: drag.slot,
      x: origin.x + (shape.w * layout.cell) / 2,
      y: origin.y + (shape.h * layout.cell) / 2,
      t: this.fx.calm ? 1 : 0,
    };
  }

  private onPointerCancel = (event: PointerEvent): void => {
    if (this.drag && event.pointerId === this.drag.pointerId) this.drag = null;
  };

  // ----- Moves -----

  /** Three new pieces, maybe one with a power brick (always, after a gift level). */
  private dealHand(): Shape[] {
    const random = () => this.rng.next();
    const hand = powerUp(deal(this.board, this.level, random), this.level, random, this.giftNext);
    this.giftNext = false;
    this.dealt = 0;
    return hand;
  }

  private put(slot: number, shape: Shape, col: number, row: number): void {
    const layout = this.layout();
    place(this.board, shape, col, row);
    placePower(this.powers, shape, col, row);
    this.tray[slot] = null;
    this.idle = 0;
    this.hint = null;
    this.host.addScore(placeScore(shape));
    this.sound.drop(shape.cells.length, (col + shape.w / 2) / SIZE);
    this.host.buzz(10);
    this.landed = {
      cells: shape.cells.map(([c, r]) => [col + c, row + r] as const),
      face: faceCell(shape),
      t: 0,
    };
    for (const [c, r] of shape.cells) {
      this.fx.flash(
        layout.x0 + (col + c) * layout.cell,
        layout.y0 + (row + r) * layout.cell,
        layout.cell,
      );
    }

    const lines = fullLines(this.board);
    const count = lines.rows.length + lines.cols.length;
    if (count > 0) {
      this.blast(lines, count, col + shape.w / 2, row + shape.h / 2, layout);
    } else {
      this.sinceClear += 1;
      if (this.sinceClear >= COMBO_GRACE) this.combo = 0;
    }
    this.sound.setHeat(this.combo);

    if (this.tray.every((piece) => piece === null)) {
      this.tray = this.dealHand();
      this.sound.deal();
    }
    if (!this.passedBest && this.host.score > this.best) this.newBest(layout);

    if (!anyMoves(this.board, this.tray)) {
      this.ending = true;
      this.endTimer = END_PAUSE;
      this.bannerTimer = 0;
      this.card = null;
      this.sound.end();
      this.host.buzz([60, 60, 120]);
      clearRun();
      return;
    }
    // Written down after every piece, so the most a closed app can cost is
    // the piece in the hand.
    saveRun({
      board: this.board,
      powers: this.powers,
      tray: this.tray,
      lines: this.lines,
      combo: this.combo,
      sinceClear: this.sinceClear,
      giftNext: this.giftNext,
      score: this.host.score,
      ms: this.played,
      bestCombo: this.bestCombo,
      bestLines: this.bestLines,
    });
  }

  /** The moment the old best goes by: once a game, and never on a first one. */
  private newBest(layout: Layout): void {
    this.passedBest = true;
    this.say("NEW BEST SCORE!", 2.4);
    this.sound.best();
    this.glow("#ffd447");
    this.fx.confetti(layout.x0, layout.y0, layout.cell * SIZE, Object.values(this.world.tones));
  }

  /**
   * Clear the lines, pay for them and make a fuss.
   *
   * The rules are settled at once -- the squares are free the moment the
   * piece lands, so the next piece can go straight into them -- and the
   * squares that went are handed to `dying` to be broken up a moment later,
   * in a wave out from where the piece was put.
   */
  private blast(lines: Lines, count: number, fromCol: number, fromRow: number, layout: Layout): void {
    const tier = Math.min(count, 4);
    const { gone, fired, extra, stars } = resolveClear(this.board, this.powers, lines);
    this.combo += 1;
    this.sinceClear = 0;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.bestLines = Math.max(this.bestLines, count);
    const tones = this.world.tones;
    const before = worldStep(this.lines);
    this.lines += count;

    const cleared = isEmpty(this.board);
    const points =
      blastScore(count, this.combo, this.level, extra, stars) + (cleared ? boardClearBonus(this.level) : 0);
    this.host.addScore(points);

    this.blastClock = 0;
    this.dying.push(
      ...gone.map((square) => ({
        ...square,
        due: Math.hypot(square.col + 0.5 - fromCol, square.row + 0.5 - fromRow) * BLAST_PER_CELL,
      })),
    );

    // A longer combo leaves more stars in the air.
    const sparkle = Math.min(1, 0.25 + this.combo * 0.12 + (tier - 1) * 0.2);
    for (const square of gone) {
      if (Math.random() > sparkle) continue;
      this.fx.glint(
        layout.x0 + square.col * layout.cell,
        layout.y0 + square.row * layout.cell,
        layout.cell,
        Math.random() < 0.5 ? "#ffffff" : this.world.glow,
        Math.hypot(square.col + 0.5 - fromCol, square.row + 0.5 - fromRow) * BLAST_PER_CELL,
      );
    }

    const boardW = layout.cell * SIZE;
    for (const row of lines.rows) {
      this.fx.sweep(layout.x0, layout.y0 + row * layout.cell, boardW, layout.cell);
    }
    for (const col of lines.cols) {
      this.fx.sweep(layout.x0 + col * layout.cell, layout.y0, layout.cell, boardW);
    }

    const midX = layout.x0 + boardW / 2;
    const colour = SHOUT_COLOURS[tier]!;
    const popX = Math.max(
      layout.x0 + layout.cell * 1.5,
      Math.min(layout.x0 + boardW - layout.cell * 1.5, layout.x0 + fromCol * layout.cell),
    );
    this.fx.popup(
      popX,
      Math.max(layout.y0 + layout.cell, layout.y0 + fromRow * layout.cell - layout.cell * 0.6),
      `+${points}`,
      colour,
      layout.cell * (0.6 + tier * 0.08),
    );

    this.firePowers(fired, layout);

    // A single line on its own gets the points alone; the lettering is for a
    // clear worth a name, for keeping a combo going, or for a power brick.
    const comboText = this.combo >= 2 ? `COMBO ×${this.combo}` : "";
    const loudest = fired.find((f) => f.kind === "bolt") ?? fired.find((f) => f.kind === "bomb") ?? fired[0];
    if (cleared || count >= 2 || comboText || loudest) {
      const text = cleared ? "ALL CLEAR!" : loudest ? POWER_SHOUTS[loudest.kind] : SHOUTS[tier]!;
      this.fx.shout(
        midX,
        layout.y0 + boardW * 0.4,
        text,
        comboText,
        cleared ? "#ffffff" : loudest ? POWER_COLOURS[loudest.kind] : colour,
        // Sized so the longest of them still fits across the board.
        Math.min(layout.cell * 1.1, (boardW * 0.94) / (text.length * 0.62)),
      );
    }

    this.sound.clear(count, this.combo);
    if (cleared) this.sound.allClear();

    if (cleared) this.host.buzz([80, 50, 80, 50, 80, 50, 220]);
    else if (count === 1 && this.combo >= 2) this.host.buzz([25, 40, 45]);
    else this.host.buzz(CLEAR_BUZZ[tier]!);

    if (count >= 3 || cleared) {
      this.host.shake(7);
      this.host.hitStop(0.07);
      this.fx.ring(midX, layout.y0 + boardW / 2, boardW * 0.75, colour);
      this.glow(colour);
    } else {
      if (count === 2) this.host.shake(3);
      if (this.combo >= 3) this.glow("#ff5fae");
    }

    const nextLevel = levelForLines(this.lines);
    const levelled = nextLevel > this.level;
    if (levelled) {
      this.level = nextLevel;
      // Every fifth level brings a power brick with the next hand.
      const gift = this.level % GIFT_EVERY === 0;
      if (gift) this.giftNext = true;
      this.say(
        this.level >= MAX_LEVEL ? "MAX LEVEL!" : gift ? `LEVEL ${this.level} · POWER GIFT!` : `LEVEL ${this.level}!`,
        1.8,
      );
      this.glow("#ffc14d");
      this.fx.confetti(layout.x0, layout.y0, boardW, Object.values(tones));
      this.host.buzz([30, 40, 30, 40, 90]);
    }

    const step = worldStep(this.lines);
    if (step > before) this.arriving = ARRIVE_AFTER;
    else if (levelled) this.sound.level();
  }

  /** On to the next world: new sky, new bricks, new tune, and its name up. */
  private enterWorld(): void {
    const layout = this.layout();
    const step = worldStep(this.lines);
    this.lastWorld = this.world;
    this.world = worldAt(this.lines);
    const boardW = layout.cell * SIZE;
    const first = reachWorld(Math.min(step + 1, WORLDS.length), WORLDS.length);
    this.backdrop.go(this.world);
    this.sound.world(step);
    this.card = { name: this.world.name, first, t: 0 };
    this.glow(this.world.glow);
    this.fx.ring(layout.x0 + boardW / 2, layout.y0 + boardW / 2, boardW * 0.8, this.world.glow);
    this.fx.confetti(layout.x0, layout.y0, boardW, Object.values(this.world.tones));
  }

  /** The show for each power brick that went off: the rules have already done the clearing. */
  private firePowers(fired: ReadonlyArray<{ kind: Power; col: number; row: number }>, layout: Layout): void {
    if (fired.length === 0) return;
    const boardW = layout.cell * SIZE;
    for (const shot of fired) {
      const cx = layout.x0 + (shot.col + 0.5) * layout.cell;
      const cy = layout.y0 + (shot.row + 0.5) * layout.cell;
      if (shot.kind === "bomb") {
        this.fx.ring(cx, cy, layout.cell * 2.2, POWER_COLOURS.bomb);
        this.fx.sweep(cx - layout.cell * 1.5, cy - layout.cell * 1.5, layout.cell * 3, layout.cell * 3);
      } else if (shot.kind === "bolt") {
        this.fx.sweep(layout.x0, layout.y0 + shot.row * layout.cell, boardW, layout.cell);
        this.fx.sweep(layout.x0 + shot.col * layout.cell, layout.y0, layout.cell, boardW);
        this.fx.ring(cx, cy, layout.cell * 1.4, POWER_COLOURS.bolt);
      } else {
        this.fx.popup(cx, cy - layout.cell * 0.4, "×2", POWER_COLOURS.star, layout.cell * 0.8);
      }
    }
    const kinds = new Set(fired.map((f) => f.kind));
    if (kinds.has("bomb")) this.sound.bomb();
    if (kinds.has("bolt")) this.sound.bolt();
    if (kinds.has("star")) this.sound.star();
    if (kinds.has("bomb") || kinds.has("bolt")) {
      this.host.shake(6);
      this.host.hitStop(0.06);
      this.glow(POWER_COLOURS[kinds.has("bolt") ? "bolt" : "bomb"]);
      this.host.buzz([60, 30, 90]);
    }
  }

  private glow(colour: string): void {
    this.glowColour = colour;
    this.glowTimer = GLOW_TIME;
  }

  private say(text: string, seconds: number): void {
    this.banner = text;
    this.bannerTimer = seconds;
  }

  // ----- Drawing -----

  render(ctx: CanvasRenderingContext2D): void {
    const { view, settings } = this.host;
    const layout = this.layout();
    const { x0, y0, cell } = layout;
    const world = this.world;

    this.backdrop.render(ctx, view.w, view.h);
    if (settings.highContrast) {
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillRect(0, 0, view.w, view.h);
    }

    this.furniture.draw(ctx, `${world.name}|${y0}|${cell}`, 0, y0 - 8, view.w, view.h - y0 + 8, (c) =>
      this.paintFurniture(c, layout),
    );
    this.drawHeader(ctx, layout, settings.largeText ? 1.15 : 1);
    this.drawRim(ctx, layout, world);

    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        const tone = this.board[row]![col];
        if (!tone) continue;
        const grow = this.bounce(col, row) * cell * 0.13;
        const x = x0 + col * cell - grow / 2;
        const y = y0 + row * cell - grow / 2;
        drawBrick(ctx, this.brickWorld(col, row), x, y, cell + grow, tone);
        const power = this.powers[row]![col];
        if (power) drawPowerBrick(ctx, x, y, cell + grow, power, this.pulse());
      }
    }
    this.drawGrin(ctx, layout);

    // Squares the rules have cleared and the blast hasn't reached yet.
    for (const square of this.dying) {
      const x = x0 + square.col * cell;
      const y = y0 + square.row * cell;
      const near = this.fx.calm ? 0 : Math.min(1, this.blastClock / Math.max(0.01, square.due));
      const grow = near * cell * 0.14;
      drawBrick(ctx, world, x - grow / 2, y - grow / 2, cell + grow, square.tone);
      ctx.save();
      ctx.globalAlpha = 0.35 + near * 0.5;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, cell - 2, cell - 2, cell * 0.22);
      ctx.fill();
      ctx.restore();
    }

    this.fx.renderUnder(ctx);

    // A piece is "held" once the touch has become a drag; until then it is
    // still sitting in the tray, waiting to find out if this is a tap.
    const drag = this.drag?.lifted ? this.drag : null;
    const held = drag ? this.tray[drag.slot] : null;
    if (drag && held) this.drawPreview(ctx, layout, held, drag);
    else if (this.hint) this.drawHint(ctx, layout, this.hint);

    this.drawTray(ctx, layout);
    if (drag && held) this.drawHeld(ctx, layout, held, drag);

    if (this.ending) this.drawEnding(ctx, layout);
    this.fx.renderOver(ctx);
    this.drawCard(ctx, layout);
  }

  /** 0 to 1 and back over a moment, for the bricks that have just gone down. */
  private bounce(col: number, row: number): number {
    const { landed } = this;
    if (!landed || this.fx.calm || landed.t >= SETTLE_TIME) return 0;
    if (!landed.cells.some(([c, r]) => c === col && r === row)) return 0;
    return Math.sin((landed.t / SETTLE_TIME) * Math.PI);
  }

  /** On arriving in a new world the bricks change over in a wave, corner to corner. */
  private brickWorld(col: number, row: number): World {
    if (this.card && !this.fx.calm && this.card.t < 0.15 + (col + row) * 0.05) {
      return this.lastWorld;
    }
    return this.world;
  }

  /**
   * The board, a dark tray with a pale socket for every square, so the empty
   * space reads as somewhere to put things rather than as nothing; and the
   * three places pieces wait, or they'd get lost in the scenery.
   */
  private paintFurniture(ctx: CanvasRenderingContext2D, layout: Layout): void {
    const { x0, y0, cell } = layout;
    const boardW = cell * SIZE;
    ctx.fillStyle = this.world.floor;
    ctx.beginPath();
    ctx.roundRect(x0 - 5, y0 - 5, boardW + 10, boardW + 10, 13);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.055)";
    ctx.beginPath();
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        ctx.roundRect(x0 + col * cell + 1.5, y0 + row * cell + 1.5, cell - 3, cell - 3, cell * 0.2);
      }
    }
    ctx.fill();

    ctx.beginPath();
    for (let slot = 0; slot < 3; slot += 1) {
      ctx.roundRect(layout.slotW * slot + 4, layout.trayTop - 5, layout.slotW - 8, layout.trayH + 10, 14);
    }
    ctx.fillStyle = this.world.floor;
    ctx.fill();
    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = this.world.glow;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private drawRim(ctx: CanvasRenderingContext2D, layout: Layout, world: World): void {
    const { x0, y0, cell } = layout;
    const boardW = cell * SIZE;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x0 - 5, y0 - 5, boardW + 10, boardW + 10, 13);
    // The rim takes the world's light, and heats up with a combo.
    const hot = this.combo >= 5 && !this.fx.calm;
    ctx.lineWidth = this.combo >= 3 ? 3.5 : 2.5;
    ctx.strokeStyle = hot ? `hsl(${(this.clock * 140) % 360} 95% 68%)` : world.glow;
    ctx.globalAlpha = this.combo >= 3 ? 0.75 + 0.25 * this.pulse() : 0.55;
    if (this.combo >= 3) {
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 12;
    }
    ctx.stroke();
    if (this.glowTimer > 0) {
      ctx.globalAlpha = Math.min(1, this.glowTimer / GLOW_TIME);
      ctx.strokeStyle = this.glowColour;
      ctx.shadowColor = this.glowColour;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.restore();
  }

  /** The piece that has just gone down is pleased about it, for a moment. */
  private drawGrin(ctx: CanvasRenderingContext2D, layout: Layout): void {
    const { landed } = this;
    if (!landed || landed.face < 0) return;
    const [col, row] = landed.cells[landed.face]!;
    if (!this.board[row]![col]) return;
    const grow = this.bounce(col, row) * layout.cell * 0.13;
    const fade = Math.min(1, (GRIN_TIME - landed.t) / 0.25);
    drawFace(
      ctx,
      layout.x0 + col * layout.cell - grow / 2,
      layout.y0 + row * layout.cell - grow / 2,
      layout.cell + grow,
      "grin",
      false,
      fade,
    );
  }

  /** One piece with its power brick and its face, top-left corner at (x, y). */
  private drawShape(
    ctx: CanvasRenderingContext2D,
    shape: Shape,
    x: number,
    y: number,
    size: number,
    mood: Mood,
    blink: boolean,
    alpha = 1,
  ): void {
    const face = faceCell(shape);
    shape.cells.forEach(([c, r], i) => {
      drawBrick(ctx, this.world, x + c * size, y + r * size, size, shape.tone, alpha);
      if (shape.power?.at === i) {
        drawPowerBrick(ctx, x + c * size, y + r * size, size, shape.power.kind, this.pulse(), alpha);
      }
    });
    if (face >= 0) {
      const [c, r] = shape.cells[face]!;
      drawFace(ctx, x + c * size, y + r * size, size, mood, blink, Math.max(alpha, 0.55));
    }
  }

  private drawHeld(ctx: CanvasRenderingContext2D, layout: Layout, shape: Shape, drag: Drag): void {
    const { cell } = layout;
    const k = this.fx.calm ? 1 : ease(this.lift);
    const small = this.traySize(layout, shape);
    const size = small + (cell - small) * k;
    const origin = this.heldOrigin(layout, shape, drag);
    const from = this.slotMiddle(layout, drag.slot);
    const midX = from.x + (origin.x + (shape.w * cell) / 2 - from.x) * k;
    const midY = from.y + (origin.y + (shape.h * cell) / 2 - from.y) * k;
    const x = midX - (shape.w * size) / 2;
    const y = midY - (shape.h * size) / 2;
    // One soft shadow under the lot, which costs far less than a blurred one
    // for each brick and looks more like a thing being carried.
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.beginPath();
    for (const [c, r] of shape.cells) ctx.roundRect(x + c * size + 3, y + r * size + 9 * k, size, size, size * 0.24);
    ctx.fill();
    ctx.restore();
    this.drawShape(ctx, shape, x, y, size, "wow", false);
  }

  /** Where the held piece will go, and what it would clear. */
  private drawPreview(ctx: CanvasRenderingContext2D, layout: Layout, shape: Shape, drag: Drag): void {
    const { x0, y0, cell } = layout;
    const spot = this.target(layout, shape, drag);
    if (!spot) return;
    const { col, row } = spot;

    // Light up the bricks this would clear, before it is put down: seeing the
    // clear coming is most of the fun of lining one up. They take the color of
    // the piece that would do it.
    const trial = this.board.map((line) => [...line]);
    place(trial, shape, col, row);
    const lines = fullLines(trial);
    const clearing = lines.rows.length + lines.cols.length > 0;
    if (clearing) {
      const trialPowers = this.powers.map((line) => [...line]);
      placePower(trialPowers, shape, col, row);
      const { gone, fired } = resolveClear(trial, trialPowers, lines);
      const blasting = fired.find((f) => f.kind !== "star");
      const beat = this.pulse();
      ctx.save();
      for (const square of gone) {
        const inLine = lines.rows.includes(square.row) || lines.cols.includes(square.col);
        const x = x0 + square.col * cell;
        const y = y0 + square.row * cell;
        if (inLine) {
          drawBrick(ctx, this.world, x, y, cell, shape.tone);
          ctx.fillStyle = "#ffffff";
          ctx.globalAlpha = 0.16 + 0.26 * beat;
        } else {
          // Squares a power brick would take with them, in its own color, so
          // a bomb or bolt shows its reach before it goes.
          ctx.fillStyle = POWER_COLOURS[blasting!.kind];
          ctx.globalAlpha = 0.45;
        }
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, cell - 2, cell - 2, cell * 0.22);
        ctx.fill();
        ctx.globalAlpha = 1;
        const power = this.powers[square.row]![square.col];
        if (power) drawPowerBrick(ctx, x, y, cell, power, beat);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = clearing ? "#ffffff" : this.world.tones[shape.tone];
    shape.cells.forEach(([c, r], i) => {
      const x = x0 + (col + c) * cell;
      const y = y0 + (row + r) * cell;
      if (!clearing) drawBrick(ctx, this.world, x, y, cell, shape.tone, 0.42);
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, cell - 4, cell - 4, cell * 0.2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (shape.power?.at === i) drawPowerBrick(ctx, x, y, cell, shape.power.kind, 0, 0.6);
    });
    ctx.restore();
  }

  /**
   * Somewhere a piece could go: a breathing outline on the board, and the
   * piece it means bobbing in the tray.
   *
   * An outline and not a ghost of the piece, so it reads as a suggestion and
   * not as something already there. If the piece has to be turned to fit, the
   * outline shows it the way it needs to be and the status line says to tap.
   */
  private drawHint(ctx: CanvasRenderingContext2D, layout: Layout, hint: Move): void {
    const { x0, y0, cell } = layout;
    const pulse = 0.5 + 0.5 * Math.sin(this.clock * 4.5);
    const colour = this.world.tones[hint.shape.tone];
    ctx.save();
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineWidth = Math.max(2, cell * 0.08);
    for (const [c, r] of hint.shape.cells) {
      ctx.beginPath();
      ctx.roundRect(x0 + (hint.col + c) * cell + 3, y0 + (hint.row + r) * cell + 3, cell - 6, cell - 6, cell * 0.18);
      ctx.globalAlpha = 0.1 + 0.16 * pulse;
      ctx.fill();
      ctx.globalAlpha = 0.45 + 0.5 * pulse;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTray(ctx: CanvasRenderingContext2D, layout: Layout): void {
    this.tray.forEach((shape, slot) => {
      if (!shape || (this.drag?.lifted && this.drag.slot === slot)) return;
      const base = this.traySize(layout, shape);

      // A new piece pops up; a turned one jumps a little, so the tap visibly
      // did something.
      const born = this.fx.calm ? 1 : pop((this.dealt - slot * DEAL_STAGGER) / DEAL_TIME);
      if (born <= 0) return;
      const turn = Math.max(0, this.turnPop[slot]! / TURN_POP);
      let size = base * (1 + 0.22 * turn) * born;
      const hinted = this.hint?.slot === slot && !this.drag;
      const middle = this.slotMiddle(layout, slot);
      let { x, y } = middle;
      if (hinted && !this.fx.calm) y -= Math.sin(this.clock * 4.5) * 3;
      if (this.homing?.slot === slot) {
        const k = ease(this.homing.t);
        x = this.homing.x + (middle.x - this.homing.x) * k;
        y = this.homing.y + (middle.y - this.homing.y) * k;
        size = layout.cell + (base - layout.cell) * k;
      }

      // A piece with nowhere to go, however it is turned, is dimmed and says
      // so with its face, so a tight board shows which of the three is the
      // problem.
      const fits = fitsTurned(this.board, shape);
      const mood: Mood = this.ending ? "asleep" : !fits ? "worried" : hinted || turn > 0 ? "wow" : "calm";
      this.drawShape(
        ctx,
        shape,
        x - (shape.w * size) / 2,
        y - (shape.h * size) / 2,
        size,
        mood,
        !this.fx.calm && blinking(this.clock, slot),
        fits ? 1 : 0.5,
      );
    });
  }

  /** 0 to 1 and back, for a power brick's glow; still with Reduce motion on. */
  private pulse(): number {
    return this.fx.calm ? 0.5 : 0.5 + 0.5 * Math.sin(this.clock * 5);
  }

  /** The world, the lines, how near the next level is, and the combo while one runs. */
  private drawHeader(ctx: CanvasRenderingContext2D, layout: Layout, scale: number): void {
    const left = layout.x0;
    const w = layout.cell * SIZE;
    const mid = left + w / 2;
    const y = layout.y0 - 24;
    const { glow } = this.world;

    ctx.save();
    ctx.textBaseline = "alphabetic";

    // A block for every line to the next level; at the top, for every line to
    // the next world instead, so there is always something filling up.
    const top = this.level >= MAX_LEVEL;
    const need = top ? LINES_PER_WORLD : LINES_PER_LEVEL;
    const done = this.lines % need;
    const gap = top ? 2 : 4;
    const each = (w - gap * (need - 1)) / need;
    for (let i = 0; i < need; i += 1) {
      ctx.beginPath();
      ctx.roundRect(left + i * (each + gap), layout.y0 - 17, each, 6, 3);
      ctx.fillStyle = i < done ? glow : "rgba(255,255,255,0.2)";
      ctx.fill();
    }

    // The hint's second step, when it has one, takes the line over.
    const turnHint = this.hint?.turned && !this.drag ? "TAP THE PIECE TO TURN IT" : "";
    const banner = this.bannerTimer > 0 && this.banner ? this.banner : turnHint;
    if (banner) {
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffe07a";
      let size = 14 * scale;
      ctx.font = `800 ${size}px ${ROUND_FONT}`;
      const wide = ctx.measureText(banner).width;
      if (wide > w) {
        size *= w / wide;
        ctx.font = `800 ${size}px ${ROUND_FONT}`;
      }
      edged(ctx, banner, mid, y);
      ctx.restore();
      return;
    }

    ctx.font = `800 ${12 * scale}px ${ROUND_FONT}`;
    ctx.textAlign = "left";
    ctx.fillStyle = glow;
    edged(ctx, this.world.name, left, y);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    edged(ctx, `${this.lines} ${this.lines === 1 ? "LINE" : "LINES"}`, left + w, y);

    // Only while one is running: a permanent "COMBO ×1" is noise. The dots are
    // the pieces left to keep it going with.
    if (this.combo >= 2) {
      const text = `COMBO ×${this.combo}`;
      ctx.textAlign = "center";
      ctx.fillStyle = this.combo >= 5 ? "#ffd447" : "#ff9ed2";
      ctx.font = `900 ${13 * scale}px ${ROUND_FONT}`;
      const dots = COMBO_GRACE * 9;
      const wide = ctx.measureText(text).width;
      edged(ctx, text, mid - dots / 2, y);
      for (let i = 0; i < COMBO_GRACE; i += 1) {
        ctx.beginPath();
        ctx.arc(mid + wide / 2 - dots / 2 + 9 + i * 9, y - 4.5 * scale, 3, 0, Math.PI * 2);
        ctx.fillStyle = i < COMBO_GRACE - this.sinceClear ? "#ffffff" : "rgba(255,255,255,0.25)";
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /** A new world's name, across the board. Nothing waits for it. */
  private drawCard(ctx: CanvasRenderingContext2D, layout: Layout): void {
    const { card } = this;
    if (!card) return;
    const w = layout.cell * SIZE;
    const mid = layout.x0 + w / 2;
    const y = layout.y0 + w * 0.66;
    const fade = Math.min(1, card.t / 0.15, (CARD_TIME - card.t) / 0.4);
    const grow = this.fx.calm ? 1 : pop(card.t / 0.3);
    let size = layout.cell * 0.86;
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 ${size}px ${ROUND_FONT}`;
    const wide = ctx.measureText(card.name).width;
    size *= Math.min(1, (w * 0.88) / wide);
    ctx.fillStyle = "rgba(8,6,26,0.78)";
    ctx.beginPath();
    ctx.roundRect(layout.x0 + 4, y - layout.cell * 0.95, w - 8, layout.cell * 1.9, 16);
    ctx.fill();
    ctx.strokeStyle = this.world.glow;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 ${layout.cell * 0.34}px ${ROUND_FONT}`;
    ctx.fillText(card.first ? "NEW WORLD FOUND!" : "WELCOME TO", mid, y - layout.cell * 0.52);
    ctx.fillStyle = this.world.glow;
    ctx.font = `900 ${Math.max(1, size * grow)}px ${ROUND_FONT}`;
    ctx.fillText(card.name, mid, y + layout.cell * 0.24);
    ctx.restore();
  }

  /** The board nods off, from the bottom row up. */
  private drawEnding(ctx: CanvasRenderingContext2D, layout: Layout): void {
    const { x0, y0, cell } = layout;
    const w = cell * SIZE;
    const gone = END_PAUSE - this.endTimer;
    ctx.save();
    ctx.fillStyle = "#0a0820";
    for (let row = 0; row < SIZE; row += 1) {
      const k = this.fx.calm ? 1 : Math.min(1, Math.max(0, (gone - (SIZE - 1 - row) * 0.09) / 0.25));
      ctx.globalAlpha = 0.66 * k;
      ctx.fillRect(x0, y0 + row * cell, w, cell + 0.5);
    }
    ctx.globalAlpha = Math.min(1, Math.max(0, (gone - 0.45) / 0.3));
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.font = `900 ${cell * 0.82}px ${ROUND_FONT}`;
    ctx.lineWidth = cell * 0.18;
    ctx.strokeStyle = "rgba(8,6,26,0.9)";
    ctx.strokeText("NO MORE MOVES", x0 + w / 2, y0 + w * 0.46);
    ctx.fillStyle = "#ffffff";
    ctx.fillText("NO MORE MOVES", x0 + w / 2, y0 + w * 0.46);
    ctx.restore();
  }

  /** The run in a few numbers, for the results card. */
  private results(): HTMLElement {
    const list = document.createElement("div");
    list.className = "brickblast-results";
    for (const [value, name] of [
      [String(this.lines), this.lines === 1 ? "LINE" : "LINES"],
      [`×${Math.max(1, this.bestCombo)}`, "BEST COMBO"],
      [String(this.bestLines), "MOST AT ONCE"],
      [worldAt(this.lines).name, "WORLD REACHED"],
    ] as const) {
      const cell = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = value;
      const label = document.createElement("span");
      label.textContent = name;
      cell.append(strong, label);
      list.append(cell);
    }
    return list;
  }
}

/**
 * A power brick's mark, over the brick it sits on: a bomb with a lit fuse, a
 * lightning bolt, or a star, on a glow that breathes so it stands out from
 * the plain bricks around it. Drawn in code like everything else in the
 * cabinet.
 */
export function drawPowerBrick(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  kind: Power,
  pulse: number,
  alpha = 1,
): void {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const colour = POWER_COLOURS[kind];
  ctx.save();
  ctx.globalAlpha = alpha;

  // The glow, then a dark disc to set the mark off from the brick's colour.
  ctx.shadowColor = colour;
  ctx.shadowBlur = size * (0.25 + 0.35 * pulse);
  ctx.fillStyle = "rgba(10,12,24,0.72)";
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = Math.max(1, size * 0.05);
  ctx.strokeStyle = colour;
  ctx.stroke();

  const u = size / 20;
  if (kind === "bomb") {
    ctx.fillStyle = "#2a2f45";
    ctx.beginPath();
    ctx.arc(cx - u * 0.5, cy + u * 0.8, u * 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#c9d2ea";
    ctx.lineWidth = Math.max(1, u * 0.9);
    ctx.beginPath();
    ctx.moveTo(cx + u * 2.2, cy - u * 2.4);
    ctx.quadraticCurveTo(cx + u * 3.6, cy - u * 5, cx + u * 4.6, cy - u * 4.4);
    ctx.stroke();
    ctx.fillStyle = pulse > 0.5 ? "#ffe14d" : "#ff8a3d";
    ctx.beginPath();
    ctx.arc(cx + u * 4.8, cy - u * 4.6, u * (1.1 + 0.6 * pulse), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.arc(cx - u * 2, cy - u * 0.8, u * 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === "bolt") {
    ctx.fillStyle = colour;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1, u * 0.6);
    ctx.beginPath();
    ctx.moveTo(cx + u * 1.6, cy - u * 6);
    ctx.lineTo(cx - u * 3.4, cy + u * 0.8);
    ctx.lineTo(cx - u * 0.2, cy + u * 0.8);
    ctx.lineTo(cx - u * 1.6, cy + u * 6);
    ctx.lineTo(cx + u * 3.4, cy - u * 0.8);
    ctx.lineTo(cx + u * 0.2, cy - u * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = colour;
    ctx.strokeStyle = "#ffc14d";
    ctx.lineWidth = Math.max(1, u * 0.6);
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? u * 5.6 : u * 2.4;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const px = cx + Math.cos(a) * r;
      const py = cy + u * 0.4 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
