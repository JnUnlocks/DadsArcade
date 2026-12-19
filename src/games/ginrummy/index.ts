/**
 * GIN RUMMY -- one player against the computer, first to 100.
 *
 * Made for a phone held upright: the computer's hand across the top, the
 * deck and the discard pile in the middle, your hand in two rows of big
 * cards at the bottom where thumbs are. Tap the deck or the pile to draw,
 * tap a card to discard it. The hand sorts itself into melds, underlined in
 * color, with the deadwood count beside it.
 *
 * The table is plain DOM, one button per card, each painted from
 * Solitaire's card art. Cards slide from where they were to where they now
 * are whenever the hand changes.
 *
 * A match lasts a while, so it's saved after every move: leave and come back
 * and it carries on.
 *
 *   rules.ts   the deal, melds, knocking and scoring, without a screen
 *   ai.ts      the computer's play and the HINT button, from what a person could see
 *   index.ts   this: the table, fingers, the computer's pace, the menus
 */

import "./ginrummy.css";

import type { GameHost, GameInstance, GameModule, HudState, StartOptions } from "../../core/game.ts";
import type { InputSnapshot } from "../../core/input.ts";
import { Rng } from "../../core/rng.ts";
import { CardArt, drawBack, drawFace, roundRect } from "../solitaire/render.ts";
import { adviseDiscard, adviseDraw, discardHint, drawHint, wantsToKnock, type View } from "./ai.ts";
import {
  bestArrangement,
  boardScore,
  canDiscard,
  cardName,
  deadwoodWithout,
  discard,
  drawDiscard,
  drawStock,
  isMatch,
  KNOCK_LIMIT,
  knock,
  makeCard,
  MATCH_BONUS,
  MATCH_TARGET,
  newMatch,
  nextHand,
  pass,
  scoreHand,
  topDiscard,
  type Card,
  type HandResult,
  type Match,
  type Seat,
} from "./rules.ts";

const GAME_ID = "gin-rummy";
const SAVE_KEY = "hyperdrive.ginrummy";
const BACK = "arcade" as const;

/** Seconds the computer takes over each step, so you can follow it. */
const CPU_THINK = 0.75;
const CPU_AFTER_DRAW = 0.85;
/** Seconds between the last card and the hand's result. */
const RESULT_DELAY = 0.7;
/** How long a card takes to slide, in ms. */
const SLIDE_MS = 260;

interface Save {
  seenHowTo: boolean;
  won: number;
  lost: number;
  match: Match | null;
}

function load(): Save {
  const fresh: Save = { seenHowTo: false, won: 0, lost: 0, match: null };
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) ?? "null") as Partial<Save> | null;
    if (!raw) return fresh;
    return {
      seenHowTo: raw.seenHowTo === true,
      won: Number(raw.won) || 0,
      lost: Number(raw.lost) || 0,
      match: isMatch(raw.match) ? raw.match : null,
    };
  } catch {
    return fresh;
  }
}

function store(save: Save): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Private mode or full: the match lasts the visit, which is fine.
  }
}

/** One card on the table: a button holding a canvas painted from the card art. */
interface CardView {
  el: HTMLButtonElement;
  canvas: HTMLCanvasElement;
  painted: string;
}

interface Sizes {
  /** Your hand. */
  hw: number;
  hh: number;
  /** The deck and the pile. */
  pw: number;
  ph: number;
  /** The computer's hand. */
  ow: number;
  oh: number;
  /** Cards in the result panel. */
  rw: number;
  rh: number;
  perRow: number;
}

/** Meld underline colors, in the arcade's neon. */
const MELD_COLORS = ["#19dfff", "#ff3bd4", "#ffd52a", "#7dff5a"];

class GinRummy implements GameInstance {
  private readonly host: GameHost;
  private readonly save = load();
  private readonly rng = new Rng(Math.floor(Math.random() * 2 ** 31));
  private match: Match | null = null;

  private readonly root = el("div", "gr-root");
  private readonly scoreYou = el("span", "gr-score-num", "0");
  private readonly scoreCpu = el("span", "gr-score-num", "0");
  private readonly handLabel = el("div", "gr-hand-no", "");
  private readonly opp = el("div", "gr-opp");
  private readonly oppSay = el("div", "gr-say", "");
  private readonly deck = button("gr-pile gr-deck", "");
  private readonly deckCount = el("div", "gr-count", "");
  private readonly pile = button("gr-pile gr-discard", "");
  private readonly prompt = el("div", "gr-prompt", "");
  private readonly meter = el("div", "gr-meter", "");
  private readonly knockChip = el("div", "gr-knock-chip", "YOU CAN KNOCK");
  private readonly passBtn = button("gr-btn", "PASS");
  private readonly hintBtn = button("gr-btn gr-btn--hint", "HINT");
  private readonly handEl = el("div", "gr-hand");
  private overlay: HTMLElement | null = null;
  private sheet: HTMLElement | null = null;

  private readonly views = new Map<number, CardView>();
  private readonly arts = new Map<string, CardArt>();
  /** Where a card should slide in from when it had no place on screen before. */
  private readonly origins = new Map<number, DOMRect>();
  private sizes: Sizes | null = null;
  private dpr = 1;

  private cpuTimer = 0;
  private resultTimer = -1;
  /** The card or pile the HINT button pointed at, until the next move. */
  private hinted: number | "deck" | "pile" | "pass" | null = null;
  /** The card you just drew, outlined until you discard. */
  private justDrew: number | null = null;
  private message = "";

  constructor(host: GameHost, start?: StartOptions) {
    this.host = host;
    if (import.meta.env.DEV) (window as unknown as { __gin: GinRummy }).__gin = this;
    this.buildChrome();
    window.addEventListener("resize", this.onResize);
    requestAnimationFrame(() => this.onResize());
    if (start?.again) {
      this.startMatch(true);
    } else if (!this.save.seenHowTo) {
      this.showHowTo(true);
    } else {
      this.showTitle();
    }
  }

  // ----- GameInstance -----

  extraControls(): HTMLElement {
    return this.root;
  }

  update(dt: number, _input: InputSnapshot): void {
    const match = this.match;
    if (!match || this.overlay) return;
    const hand = match.hand;
    if (hand.phase === "over") {
      if (this.resultTimer >= 0) {
        this.resultTimer -= dt;
        if (this.resultTimer < 0) this.showResult();
      }
      return;
    }
    if (hand.turn === 1 && !this.sheet) {
      this.cpuTimer -= dt;
      if (this.cpuTimer <= 0) this.cpuStep();
    }
  }

  render(_ctx: CanvasRenderingContext2D, _alpha: number): void {
    // The table is DOM; nothing to draw on the shell's canvas.
  }

  hud(): HudState {
    return { lives: 0, progress: 0, progressLabel: "", hidden: true };
  }

  pausesWhenHidden(): boolean {
    return !!this.match && !this.overlay;
  }

  onResume(): void {
    this.onResize();
  }

  feedbackContext(): string {
    const m = this.match;
    if (!m) return "title";
    return `hand ${m.handNo}, you ${m.scores[0]} - computer ${m.scores[1]}, ${m.hand.phase}`;
  }

  destroy(): void {
    window.removeEventListener("resize", this.onResize);
  }

  // ----- Chrome -----

  private buildChrome(): void {
    const top = el("div", "gr-top");
    const how = button("gr-icon-btn", "?");
    how.setAttribute("aria-label", "How to play");
    how.addEventListener("click", () => this.showHowTo(false));
    const board = el("div", "gr-scoreboard");
    const you = el("div", "gr-score");
    you.append(el("span", "gr-score-label", "YOU"), this.scoreYou);
    const cpu = el("div", "gr-score");
    cpu.append(el("span", "gr-score-label", "COMPUTER"), this.scoreCpu);
    const to = el("div", "gr-score-to", `FIRST TO ${MATCH_TARGET}`);
    board.append(you, to, cpu);
    top.append(how, board);

    const oppWrap = el("div", "gr-opp-wrap");
    oppWrap.append(this.opp, this.oppSay);

    const table = el("div", "gr-table");
    const deckWrap = el("div", "gr-pile-wrap");
    this.deck.setAttribute("aria-label", "Draw from the deck");
    deckWrap.append(this.deck, this.deckCount);
    const pileWrap = el("div", "gr-pile-wrap");
    this.pile.setAttribute("aria-label", "Take the top of the discard pile");
    pileWrap.append(this.pile, el("div", "gr-count", "DISCARD"));
    table.append(deckWrap, pileWrap);
    this.deck.addEventListener("click", () => this.tapDeck());
    this.pile.addEventListener("click", () => this.tapPile());

    const bar = el("div", "gr-bar");
    const left = el("div", "gr-bar-left");
    left.append(this.meter, this.knockChip);
    this.passBtn.addEventListener("click", () => this.tapPass());
    this.hintBtn.addEventListener("click", () => this.tapHint());
    const right = el("div", "gr-bar-right");
    right.append(this.passBtn, this.hintBtn);
    bar.append(left, right);

    const handWrap = el("div", "gr-hand-wrap");
    handWrap.append(this.handLabel, this.handEl);

    this.root.append(top, oppWrap, table, this.prompt, bar, handWrap);
    this.knockChip.hidden = true;
    this.passBtn.hidden = true;
  }

  private readonly onResize = (): void => {
    const W = this.root.clientWidth;
    const H = this.root.clientHeight;
    if (!W || !H) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    const style = getComputedStyle(this.root);
    const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const innerW = Math.min(W - padX, 560);
    const innerH = H - padY;
    const gap = 6;
    // Upright: two rows of six, overlapped like a hand of cards, so each can
    // be big and still leave a wide strip to tap. On its side, or a tablet:
    // one row of eleven.
    const perRow = W > H * 1.15 || innerW >= 700 ? 11 : 6;
    const rows = Math.ceil(11 / perRow);
    // Everything that isn't a card: score, the computer's words, labels,
    // the prompt, the deadwood bar, and some air.
    const fixed = 56 + 24 + 22 + 40 + 54 + 18 + 30;
    const pileRatio = 1.2;
    const oppRatio = 0.5;
    // Height used: those, plus the computer's cards, the piles and your rows
    // of cards (each 1.4 times as tall as wide) with their underlines.
    const byHeight = (innerH - fixed - rows * 14) / (1.4 * (rows + pileRatio + oppRatio));
    let hw = Math.floor(Math.max(34, Math.min(byHeight, 84)));
    // The strip each card leaves showing; never less than a thumb.
    let step = Math.min(hw + gap, (innerW - hw) / (perRow - 1));
    if (step < 46) {
      hw = Math.max(34, Math.floor(Math.min(hw, innerW / perRow - 2)));
      step = Math.min(hw + gap, (innerW - hw) / (perRow - 1));
    }
    step = Math.floor(step);
    const pw = Math.round(Math.min(hw * pileRatio, 104));
    const ow = Math.round(Math.max(26, hw * oppRatio));
    const rw = Math.max(26, Math.min(40, Math.floor((Math.min(W - 40, 440) - 10 * 3) / 11)));
    this.sizes = {
      hw,
      hh: Math.round(hw * 1.4),
      pw,
      ph: Math.round(pw * 1.4),
      ow,
      oh: Math.round(ow * 1.4),
      rw,
      rh: Math.round(rw * 1.4),
      perRow,
    };
    const s = this.sizes;
    this.root.style.setProperty("--hw", `${s.hw}px`);
    this.root.style.setProperty("--hh", `${s.hh}px`);
    this.root.style.setProperty("--step", `${step}px`);
    this.root.style.setProperty("--pw", `${s.pw}px`);
    this.root.style.setProperty("--ph", `${s.ph}px`);
    this.root.style.setProperty("--ow", `${s.ow}px`);
    this.root.style.setProperty("--oh", `${s.oh}px`);
    this.root.style.setProperty("--hand-w", `${hw + (perRow - 1) * step}px`);
    this.sync(false);
  };

  // ----- The match -----

  private startMatch(fresh: boolean): void {
    this.closeOverlay();
    if (fresh || !this.save.match) {
      this.match = newMatch(this.rng);
      this.host.sfx("cardDeal");
    } else {
      this.match = this.save.match;
    }
    this.persist();
    this.cpuTimer = CPU_THINK;
    this.resultTimer = this.match.hand.phase === "over" ? 0.01 : -1;
    this.hinted = null;
    this.justDrew = null;
    this.message = "";
    this.oppSay.textContent = "";
    this.sync(fresh);
  }

  private persist(): void {
    this.save.match = this.match && this.match.winner === null ? this.match : null;
    store(this.save);
  }

  private view(seat: Seat): View {
    const hand = this.match!.hand;
    return {
      mine: hand.hands[seat],
      discard: hand.discard,
      theyTook: hand.pickedUp[(1 - seat) as Seat].map(makeCard),
      stockLeft: hand.stock.length,
      taken: hand.taken,
    };
  }

  private myTurn(): boolean {
    const hand = this.match?.hand;
    return !!hand && hand.turn === 0 && hand.phase !== "over" && !this.overlay && !this.sheet;
  }

  /** After any move: forget the hint, save, redraw, and see if the hand is over. */
  private moved(): void {
    this.hinted = null;
    this.message = "";
    const hand = this.match!.hand;
    if (hand.phase === "over") {
      this.justDrew = null;
      scoreHand(this.match!);
      this.resultTimer = RESULT_DELAY;
      if (hand.result?.kind === "gin") {
        this.host.sfx("cardWin");
        this.host.buzz([30, 60, 30]);
      } else if (hand.result?.kind !== "draw") {
        this.host.sfx("cardHome");
        this.host.buzz(25);
      }
    }
    this.persist();
    this.sync(true);
  }

  // ----- Your taps -----

  private tapDeck(): void {
    const hand = this.match?.hand;
    if (!hand || !this.myTurn()) return this.notYet();
    if (hand.phase === "upcard") return this.say("First turn: take the up-card or tap PASS.");
    if (hand.phase === "discard") return this.say("You've drawn. Now tap a card in your hand to discard it.");
    this.origins.set(hand.stock[hand.stock.length - 1]!.id, this.deck.getBoundingClientRect());
    if (!drawStock(hand)) return;
    this.justDrew = hand.hands[0][hand.hands[0].length - 1]!.id;
    this.host.sfx("cardFlick");
    this.moved();
  }

  private tapPile(): void {
    const hand = this.match?.hand;
    if (!hand || !this.myTurn()) return this.notYet();
    if (hand.phase === "discard") return this.say("You've drawn. Now tap a card in your hand to discard it.");
    if (hand.stockOnly) return this.say("You both passed on that card, so this draw comes from the deck.");
    if (!drawDiscard(hand)) return;
    this.justDrew = hand.taken;
    this.host.sfx("cardFlick");
    this.moved();
  }

  private tapPass(): void {
    const hand = this.match?.hand;
    if (!hand || !this.myTurn() || hand.phase !== "upcard") return;
    pass(hand);
    this.host.sfx("uiMove");
    this.cpuTimer = CPU_THINK;
    this.moved();
  }

  private tapCard(card: Card): void {
    const hand = this.match?.hand;
    // Only your own cards; the pile's top card is the pile's to answer.
    if (!hand || !hand.hands[0].some((c) => c.id === card.id)) return;
    if (!this.myTurn()) return this.notYet();
    if (hand.phase !== "discard") {
      return this.say(
        hand.phase === "upcard" ? "First turn: take the up-card or tap PASS." : "Draw first: tap the deck or the discard pile.",
      );
    }
    if (!canDiscard(hand, card.id)) {
      this.host.sfx("cardDeny");
      return this.say("You just picked that one up, so it can't go straight back. Discard a different card.");
    }
    const left = deadwoodWithout(hand.hands[0], card.id);
    if (left <= KNOCK_LIMIT) {
      this.askKnock(card, left);
      return;
    }
    this.doDiscard(card);
  }

  private doDiscard(card: Card): void {
    const hand = this.match!.hand;
    if (!discard(hand, card.id)) return;
    this.justDrew = null;
    this.host.sfx("cardPlace");
    this.cpuTimer = CPU_THINK;
    this.moved();
  }

  private doKnock(card: Card): void {
    const hand = this.match!.hand;
    if (!knock(hand, card.id)) return;
    this.oppSay.textContent = "";
    this.moved();
  }

  /** Down to 10 or less: knock now, or keep playing for a better hand? */
  private askKnock(card: Card, left: number): void {
    this.closeSheet();
    const sheet = el("div", "gr-sheet");
    const box = el("div", "gr-sheet-box");
    const gin = left === 0;
    box.append(
      el("h3", "gr-sheet-title", gin ? "GIN!" : "KNOCK?"),
      el(
        "p",
        "gr-sheet-text",
        gin
          ? `Discard the ${cardName(card)} and every card you hold is in a meld. Go gin for a ${25}-point bonus!`
          : `Discard the ${cardName(card)} and you have ${left} deadwood. Knock to end the hand, or keep playing to go lower.`,
      ),
    );
    const actions = el("div", "gr-sheet-actions");
    const yes = button("gr-big", gin ? "GO GIN" : `KNOCK WITH ${left}`);
    yes.addEventListener("click", () => {
      this.closeSheet();
      this.doKnock(card);
    });
    const no = button("gr-big gr-big--ghost", "JUST DISCARD");
    no.addEventListener("click", () => {
      this.closeSheet();
      this.doDiscard(card);
    });
    const back = button("gr-link", "Pick a different card");
    back.addEventListener("click", () => this.closeSheet());
    actions.append(yes, no, back);
    box.append(actions);
    sheet.append(box);
    this.sheet = sheet;
    this.root.append(sheet);
    this.host.sfx("uiMove");
  }

  private tapHint(): void {
    const hand = this.match?.hand;
    if (!hand || !this.myTurn()) return this.notYet();
    const view = this.view(0);
    if (hand.phase === "discard") {
      const hint = discardHint(view);
      this.hinted = hint.card.id;
      this.say(hint.text);
    } else if (hand.stockOnly) {
      this.hinted = "deck";
      this.say("Draw from the deck: you both passed on the up-card.");
    } else {
      const top = topDiscard(hand)!;
      const hint = drawHint(view, top, hand.phase === "upcard");
      this.hinted = hint.take ? "pile" : hand.phase === "upcard" ? "pass" : "deck";
      this.say(hint.text);
    }
    this.host.sfx("uiSelect");
    this.sync(false);
  }

  private notYet(): void {
    const hand = this.match?.hand;
    if (hand && hand.turn === 1 && hand.phase !== "over") this.say("Wait for the computer to finish its turn.");
  }

  private say(text: string): void {
    this.message = text;
    this.prompt.textContent = text;
    this.prompt.classList.add("gr-prompt--note");
  }

  // ----- The computer's turn -----

  private cpuStep(): void {
    const match = this.match!;
    const hand = match.hand;
    const view = this.view(1);
    if (hand.phase === "upcard") {
      const top = topDiscard(hand)!;
      if (adviseDraw(view, top).take) {
        drawDiscard(hand);
        this.cpuSays(`The computer took the ${cardName(top)}.`);
        this.host.sfx("cardFlick");
        this.cpuTimer = CPU_AFTER_DRAW;
      } else {
        pass(hand);
        this.cpuSays(`The computer passed on the ${cardName(top)}.`);
        this.host.sfx("uiMove");
      }
    } else if (hand.phase === "draw") {
      const top = topDiscard(hand);
      if (!hand.stockOnly && top && adviseDraw(view, top).take) {
        drawDiscard(hand);
        this.cpuSays(`The computer took the ${cardName(top)}.`);
      } else {
        this.origins.set(hand.stock[hand.stock.length - 1]!.id, this.deck.getBoundingClientRect());
        drawStock(hand);
        this.cpuSays("The computer drew from the deck.");
      }
      this.host.sfx("cardFlick");
      this.cpuTimer = CPU_AFTER_DRAW;
    } else if (hand.phase === "discard") {
      const advice = adviseDiscard(view, this.rng);
      if (wantsToKnock(advice)) {
        knock(hand, advice.card.id);
        this.cpuSays(advice.left === 0 ? "The computer goes GIN!" : `The computer knocks with ${advice.left}!`);
      } else {
        discard(hand, advice.card.id);
        this.cpuSays(`The computer discarded the ${cardName(advice.card)}.`);
        this.host.sfx("cardPlace");
      }
      this.cpuTimer = CPU_THINK;
    }
    this.moved();
  }

  private cpuSays(text: string): void {
    this.oppSay.textContent = text;
    this.oppSay.classList.remove("gr-say--pop");
    void this.oppSay.offsetWidth;
    this.oppSay.classList.add("gr-say--pop");
  }

  // ----- Drawing the table -----

  private art(w: number, h: number): CardArt {
    const key = `${w}x${h}`;
    let art = this.arts.get(key);
    if (!art) {
      art = new CardArt();
      art.setSize(w, h, this.dpr);
      this.arts.set(key, art);
    }
    return art;
  }

  private cardView(card: Card): CardView {
    let v = this.views.get(card.id);
    if (!v) {
      const b = button("gr-card", "");
      const canvas = el("canvas", "") as HTMLCanvasElement;
      b.append(canvas);
      b.addEventListener("click", () => this.tapCard(card));
      v = { el: b, canvas, painted: "" };
      this.views.set(card.id, v);
    }
    return v;
  }

  private paint(v: CardView, card: Card, faceUp: boolean, w: number, h: number): void {
    const key = `${faceUp ? "f" : "b"}${w}x${h}@${this.dpr}`;
    if (v.painted === key) return;
    v.painted = key;
    v.canvas.width = Math.ceil(w * this.dpr);
    v.canvas.height = Math.ceil(h * this.dpr);
    const ctx = v.canvas.getContext("2d")!;
    const art = this.art(w, h);
    ctx.clearRect(0, 0, v.canvas.width, v.canvas.height);
    ctx.drawImage(faceUp ? art.face(card) : art.back(BACK), 0, 0, v.canvas.width, v.canvas.height);
    v.el.setAttribute("aria-label", faceUp ? cardName(card) : "Face-down card");
  }

  /**
   * Put every card where the match says it is. With `animate`, anything
   * that moved slides from where it was.
   */
  private sync(animate: boolean): void {
    const match = this.match;
    const s = this.sizes;
    if (!s) return;
    const before = new Map<number, DOMRect>();
    if (animate) for (const [id, v] of this.views) if (v.el.isConnected) before.set(id, v.el.getBoundingClientRect());

    // A finished hand's points go up on the board when its result is shown,
    // not in the moment before, which would give it away.
    const shownScores: [number, number] = match ? [match.scores[0], match.scores[1]] : [0, 0];
    const result = match?.hand.result;
    if (result?.winner !== undefined && !this.sheet) shownScores[result.winner] -= result.points;
    this.scoreYou.textContent = String(shownScores[0]);
    this.scoreCpu.textContent = String(shownScores[1]);
    if (!match) {
      this.knockChip.hidden = true;
      this.passBtn.hidden = true;
      this.meter.replaceChildren();
      this.prompt.textContent = "";
      this.opp.replaceChildren();
      this.handEl.replaceChildren();
      this.pile.replaceChildren();
      this.deck.replaceChildren();
      return;
    }
    const hand = match.hand;
    const placed: { v: CardView; card: Card }[] = [];

    // The computer's hand, face down.
    const oppCards = hand.hands[1];
    const oppNodes: HTMLElement[] = [];
    for (const card of oppCards) {
      const v = this.cardView(card);
      this.paint(v, card, false, s.ow, s.oh);
      v.el.className = "gr-card gr-card--opp";
      v.el.disabled = true;
      oppNodes.push(v.el);
      placed.push({ v, card });
    }
    this.opp.replaceChildren(...oppNodes);
    this.opp.setAttribute("aria-label", `The computer has ${oppCards.length} cards`);

    // The deck: a stack of backs, the top one only a picture.
    const deckNodes: HTMLElement[] = [];
    if (hand.stock.length > 0) {
      const c = el("canvas", "gr-deck-art") as HTMLCanvasElement;
      c.width = Math.ceil(s.pw * this.dpr);
      c.height = Math.ceil(s.ph * this.dpr);
      c.getContext("2d")!.drawImage(this.art(s.pw, s.ph).back(BACK), 0, 0, c.width, c.height);
      deckNodes.push(c);
    }
    this.deck.replaceChildren(...deckNodes);
    this.deck.classList.toggle("gr-pile--thin", hand.stock.length < 10);
    this.deckCount.textContent = `${hand.stock.length} LEFT`;

    // The discard pile: the top card, with the one under it peeking out.
    const top = topDiscard(hand);
    const pileNodes: HTMLElement[] = [];
    const under = hand.discard[hand.discard.length - 2];
    if (under) {
      const c = el("canvas", "gr-under") as HTMLCanvasElement;
      c.width = Math.ceil(s.pw * this.dpr);
      c.height = Math.ceil(s.ph * this.dpr);
      c.getContext("2d")!.drawImage(this.art(s.pw, s.ph).face(under), 0, 0, c.width, c.height);
      pileNodes.push(c);
    }
    if (top) {
      const v = this.cardView(top);
      this.paint(v, top, true, s.pw, s.ph);
      v.el.className = "gr-card gr-card--pile";
      v.el.disabled = false;
      v.el.tabIndex = -1;
      pileNodes.push(v.el);
      placed.push({ v, card: top });
    }
    this.pile.replaceChildren(...pileNodes);

    // Your hand: melds first, each underlined in its own color, then the deadwood.
    const mine = hand.hands[0];
    const arr = bestArrangement(mine);
    const handNodes: HTMLElement[] = [];
    let m = 0;
    for (const meld of arr.melds) {
      for (const card of meld.cards) {
        const v = this.cardView(card);
        this.paint(v, card, true, s.hw, s.hh);
        v.el.className = "gr-card gr-card--hand gr-card--meld";
        v.el.style.setProperty("--meld", MELD_COLORS[m % MELD_COLORS.length]!);
        handNodes.push(v.el);
        placed.push({ v, card });
      }
      m += 1;
    }
    for (const card of arr.deadwood.slice().sort((a, b) => a.rank - b.rank || a.suit - b.suit)) {
      const v = this.cardView(card);
      this.paint(v, card, true, s.hw, s.hh);
      v.el.className = "gr-card gr-card--hand gr-card--dead";
      v.el.style.removeProperty("--meld");
      handNodes.push(v.el);
      placed.push({ v, card });
    }
    for (const { v, card } of placed) {
      if (!v.el.classList.contains("gr-card--hand")) continue;
      v.el.disabled = false;
      v.el.tabIndex = 0;
      v.el.classList.toggle("gr-card--new", card.id === this.justDrew);
      v.el.classList.toggle("gr-card--hint", card.id === this.hinted);
      v.el.classList.toggle("gr-card--held", card.id === hand.taken && hand.turn === 0);
    }
    this.handEl.replaceChildren(...handNodes);
    this.handEl.classList.toggle("gr-hand--active", this.myTurn() && hand.phase === "discard");
    this.handLabel.textContent = `HAND ${match.handNo}`;

    // Piles you can tap now glow; the hinted one glows gold.
    const drawing = this.myTurn() && (hand.phase === "draw" || hand.phase === "upcard");
    this.deck.classList.toggle("gr-pile--live", drawing && hand.phase === "draw");
    this.pile.classList.toggle("gr-pile--live", drawing && !hand.stockOnly && !!top);
    this.deck.classList.toggle("gr-pile--hint", this.hinted === "deck");
    this.pile.classList.toggle("gr-pile--hint", this.hinted === "pile");
    this.passBtn.hidden = !(this.myTurn() && hand.phase === "upcard");
    this.passBtn.classList.toggle("gr-btn--glow", this.hinted === "pass");
    this.hintBtn.disabled = !this.myTurn();

    // Deadwood, and whether a discard would let you knock.
    this.meter.replaceChildren(el("span", "gr-meter-label", "DEADWOOD"), el("span", "gr-meter-num", String(arr.points)));
    const canKnock =
      this.myTurn() &&
      hand.phase === "discard" &&
      mine.some((c) => c.id !== hand.taken && deadwoodWithout(mine, c.id) <= KNOCK_LIMIT);
    this.knockChip.hidden = !canKnock;
    if (canKnock) {
      const lowest = Math.min(...mine.filter((c) => c.id !== hand.taken).map((c) => deadwoodWithout(mine, c.id)));
      this.knockChip.textContent = lowest === 0 ? "YOU CAN GO GIN" : "YOU CAN KNOCK";
    }

    // What to do now, unless a hint or a nudge is showing.
    if (!this.message) {
      this.prompt.classList.remove("gr-prompt--note");
      this.prompt.textContent = this.promptText();
    }

    if (animate) this.slide(placed, before);
  }

  private promptText(): string {
    const hand = this.match!.hand;
    if (hand.phase === "over") return "";
    if (hand.turn === 1) return "The computer's turn…";
    if (hand.phase === "upcard") return "First turn: take the up-card, or PASS.";
    if (hand.phase === "draw") {
      return hand.stockOnly ? "Draw a card: tap the deck." : "Your turn: tap the deck or the discard pile.";
    }
    return "Tap a card in your hand to discard it.";
  }

  /** Slide each card from where it was drawn last to where it is now. */
  private slide(placed: { v: CardView; card: Card }[], before: Map<number, DOMRect>): void {
    const reduce = this.host.settings.reducedMotion;
    for (const { v, card } of placed) {
      const from = before.get(card.id) ?? this.origins.get(card.id);
      this.origins.delete(card.id);
      if (!from || reduce) continue;
      const to = v.el.getBoundingClientRect();
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(from.width - to.width) < 1) continue;
      const sx = from.width / to.width;
      const sy = from.height / to.height;
      v.el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, zIndex: 3 },
          { transform: "none", zIndex: 3 },
        ],
        { duration: SLIDE_MS, easing: "cubic-bezier(.2,.8,.25,1)" },
      );
    }
  }

  // ----- The end of a hand -----

  private showResult(): void {
    const match = this.match;
    const result = match?.hand.result;
    if (!match || !result) return;
    this.closeSheet();
    const sheet = el("div", "gr-sheet gr-sheet--result");
    const box = el("div", "gr-sheet-box");
    box.append(el("h3", "gr-sheet-title", headline(result)));
    box.append(el("p", "gr-sheet-text", explain(result)));

    const knocker = result.knocker;
    const hands = el("div", "gr-result-hands");
    for (const seat of [1, 0] as Seat[]) {
      const shown = result.shown[seat];
      const label = seat === 0 ? "YOU" : "COMPUTER";
      // The knocker's melds are shown with what was laid off on them.
      const melds = seat === knocker && result.knockerMelds ? result.knockerMelds : shown.melds;
      const deadwood =
        seat === knocker || knocker === undefined
          ? shown.deadwood
          : shown.deadwood.filter((c) => !result.laid.some((l) => l.id === c.id));
      const points =
        knocker === undefined
          ? shown.points
          : seat === knocker
            ? (result.knockerPoints ?? shown.points)
            : (result.defenderPoints ?? shown.points);
      hands.append(this.resultHand(label, melds, deadwood, points, result.laid));
    }
    box.append(hands);

    const tally = el("div", "gr-tally");
    tally.append(
      tallyCell("YOU", match.scores[0], result.winner === 0 ? result.points : 0),
      el("div", "gr-score-to", `FIRST TO ${MATCH_TARGET}`),
      tallyCell("COMPUTER", match.scores[1], result.winner === 1 ? result.points : 0),
    );
    box.append(tally);

    const actions = el("div", "gr-sheet-actions");
    if (match.winner !== null) {
      const done = button("gr-big", "FINISH MATCH");
      done.addEventListener("click", () => this.finishMatch());
      actions.append(done);
    } else {
      const next = button("gr-big", "NEXT HAND");
      next.addEventListener("click", () => {
        this.closeSheet();
        nextHand(match, this.rng);
        this.cpuTimer = CPU_THINK;
        this.oppSay.textContent = "";
        this.host.sfx("cardDeal");
        this.persist();
        this.sync(false);
        this.dealAnimation();
      });
      actions.append(next);
    }
    box.append(actions);
    sheet.append(box);
    this.sheet = sheet;
    this.root.append(sheet);
    this.resultTimer = -1;
    this.sync(false);
  }

  private resultHand(label: string, melds: readonly { cards: Card[] }[], deadwood: readonly Card[], points: number, laid: readonly Card[]): HTMLElement {
    const s = this.sizes!;
    const wrap = el("div", "gr-result-hand");
    const head = el("div", "gr-result-head");
    head.append(el("span", "", label), el("span", "gr-result-dead", `${points} deadwood`));
    wrap.append(head);
    const row = el("div", "gr-result-row");
    const laidIds = new Set(laid.map((c) => c.id));
    melds.forEach((meld, i) => {
      const group = el("div", "gr-result-group");
      group.style.setProperty("--meld", MELD_COLORS[i % MELD_COLORS.length]!);
      for (const card of meld.cards) group.append(this.miniCard(card, s.rw, s.rh, laidIds.has(card.id)));
      row.append(group);
    });
    if (deadwood.length > 0) {
      const group = el("div", "gr-result-group gr-result-group--dead");
      for (const card of deadwood.slice().sort((a, b) => a.rank - b.rank)) group.append(this.miniCard(card, s.rw, s.rh, false));
      row.append(group);
    }
    wrap.append(row);
    return wrap;
  }

  private miniCard(card: Card, w: number, h: number, laid: boolean): HTMLElement {
    const c = el("canvas", laid ? "gr-mini gr-mini--laid" : "gr-mini") as HTMLCanvasElement;
    c.width = Math.ceil(w * this.dpr);
    c.height = Math.ceil(h * this.dpr);
    c.style.width = `${w}px`;
    c.style.height = `${h}px`;
    c.getContext("2d")!.drawImage(this.art(w, h).face(card), 0, 0, c.width, c.height);
    c.setAttribute("aria-label", laid ? `${cardName(card)}, laid off` : cardName(card));
    c.setAttribute("role", "img");
    return c;
  }

  /** A new hand's cards fly out from the deck. */
  private dealAnimation(): void {
    const hand = this.match?.hand;
    if (!hand || this.host.settings.reducedMotion) return;
    const from = this.deck.getBoundingClientRect();
    let i = 0;
    for (const seat of [0, 1] as Seat[]) {
      for (const card of hand.hands[seat]) {
        const v = this.views.get(card.id);
        if (!v?.el.isConnected) continue;
        const to = v.el.getBoundingClientRect();
        v.el.animate(
          [
            { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`, opacity: 0.6 },
            { transform: "none", opacity: 1 },
          ],
          { duration: 320, delay: i * 35, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards" },
        );
        i += 1;
      }
    }
  }

  private finishMatch(): void {
    const match = this.match;
    if (!match || match.winner === null) return;
    this.closeSheet();
    const won = match.winner === 0;
    if (won) this.save.won += 1;
    else this.save.lost += 1;
    this.save.match = null;
    store(this.save);
    const score = boardScore(match);
    this.host.addScore(score);
    const final = { you: match.scores[0], cpu: match.scores[1] };
    const record = { won: this.save.won, lost: this.save.lost };
    const handsWon = [match.handsWon[0], match.handsWon[1]];
    this.match = null;
    this.host.gameOver({
      // Hands played, not won: the scoreboard refuses a run that reports
      // less than 1, and a match lost without winning a hand still counts.
      progress: match.handNo,
      progressLabel: "Hands",
      headline: won ? "YOU WON THE MATCH!" : "THE COMPUTER WON",
      durationMs: Date.now() - match.startedAt,
      againLabel: "NEW MATCH",
      extra: () => {
        const box = el("div", "gr-final");
        box.append(el("p", "", `Final score: you ${final.you}, the computer ${final.cpu}.`));
        box.append(el("p", "", `Hands won: you ${handsWon[0]}, the computer ${handsWon[1]}.`));
        if (won) box.append(el("p", "", `Match bonus: +${MATCH_BONUS} on the high scores.`));
        box.append(el("p", "gr-final-record", `Your matches: ${record.won} won, ${record.lost} lost.`));
        return box;
      },
    });
  }

  // ----- Menus -----

  private showTitle(): void {
    this.closeOverlay();
    const panel = el("div", "gr-panel");
    const box = el("div", "gr-panel-box");
    box.append(el("h2", "gr-title", "GIN RUMMY"));
    box.append(el("p", "gr-sub", "You against the computer. First to 100 wins."));
    if (this.save.won + this.save.lost > 0) {
      box.append(el("p", "gr-record", `Matches won: ${this.save.won} · lost: ${this.save.lost}`));
    }
    const actions = el("div", "gr-actions");
    const saved = this.save.match;
    if (saved) {
      const go = button("gr-big", "CONTINUE MATCH");
      go.addEventListener("click", () => this.startMatch(false));
      actions.append(go, el("p", "gr-note", `Hand ${saved.handNo}: you ${saved.scores[0]}, the computer ${saved.scores[1]}`));
      const fresh = button("gr-big gr-big--ghost", "NEW MATCH");
      fresh.addEventListener("click", () => this.startMatch(true));
      actions.append(fresh);
    } else {
      const go = button("gr-big", "DEAL");
      go.addEventListener("click", () => this.startMatch(true));
      actions.append(go);
    }
    const how = button("gr-link", "HOW TO PLAY");
    how.addEventListener("click", () => this.showHowTo(false));
    actions.append(how);
    if (this.host.exitToArcade) {
      const out = button("gr-link", "BACK TO ARCADE");
      out.addEventListener("click", () => this.host.exitToArcade?.());
      actions.append(out);
    }
    box.append(actions);
    panel.append(box);
    this.overlay = panel;
    this.root.append(panel);
  }

  /** The rules in six lines, with cards to show what a meld is. */
  private showHowTo(firstTime: boolean): void {
    const resumeTo = this.match ? "game" : "title";
    this.closeOverlay();
    const panel = el("div", "gr-panel");
    const box = el("div", "gr-panel-box gr-howto");
    box.append(el("h2", "gr-title gr-title--small", "HOW TO PLAY"));

    const melds = el("div", "gr-howto-melds");
    const example = (ids: number[], caption: string) => {
      const ex = el("div", "gr-howto-ex");
      const cards = el("div", "gr-howto-cards");
      for (const id of ids) cards.append(this.miniCard(makeCard(id), 34, 48, false));
      ex.append(cards, el("span", "", caption));
      return ex;
    };
    // Three sevens; 4-5-6 of diamonds.
    melds.append(example([6, 19, 45], "a set: 3 or 4 alike"), example([29, 30, 31], "a run: 3+ in a row, one suit"));
    box.append(melds);

    const steps = el("ol", "gr-howto-steps");
    for (const line of [
      "Make melds like these. Your hand sorts itself and underlines them in color.",
      "On your turn, tap the deck or the discard pile to draw. Then tap a card in your hand to discard it.",
      "Cards not in a meld are deadwood. Aces count 1, J Q K count 10, the rest their number.",
      "Get your deadwood to 10 or less and you can KNOCK to end the hand. No deadwood at all is GIN: a 25-point bonus.",
      "When someone knocks, the other player can add loose cards to the knocker's melds. Same or less deadwood than the knocker is an UNDERCUT: 25 extra.",
      "First to 100 wins the match. Stuck? Tap HINT.",
    ]) {
      steps.append(el("li", "", line));
    }
    box.append(steps);

    const go = button("gr-big gr-big--wide", firstTime ? "LET'S PLAY" : "GOT IT");
    go.addEventListener("click", () => {
      this.save.seenHowTo = true;
      store(this.save);
      this.host.sfx("uiSelect");
      if (firstTime) this.startMatch(true);
      else if (resumeTo === "game") this.closeOverlay();
      else this.showTitle();
    });
    box.append(go);
    panel.append(box);
    this.overlay = panel;
    this.root.append(panel);
  }

  private closeOverlay(): void {
    this.overlay?.remove();
    this.overlay = null;
    if (this.match) this.sync(false);
  }

  private closeSheet(): void {
    this.sheet?.remove();
    this.sheet = null;
  }
}

function headline(result: HandResult): string {
  switch (result.kind) {
    case "draw":
      return "A DRAW";
    case "gin":
      return result.winner === 0 ? "GIN!" : "THE COMPUTER WENT GIN";
    case "undercut":
      return result.winner === 0 ? "UNDERCUT!" : "UNDERCUT BY THE COMPUTER";
    default:
      return result.winner === 0 ? "YOU WIN THE HAND" : "THE COMPUTER WINS THE HAND";
  }
}

function explain(result: HandResult): string {
  const laid = result.laid.length;
  const laidText = laid === 0 ? "" : ` after laying off ${laid} card${laid === 1 ? "" : "s"}`;
  switch (result.kind) {
    case "draw":
      return "The deck got down to its last two cards without a knock, so nobody scores this hand.";
    case "gin":
      return result.winner === 0
        ? `Every card in a meld! 25 bonus plus the computer's ${result.defenderPoints} deadwood: you score ${result.points}.`
        : `25 bonus plus your ${result.defenderPoints} deadwood: the computer scores ${result.points}.`;
    case "undercut":
      return result.winner === 0
        ? `The computer knocked with ${result.knockerPoints}, but you had ${result.defenderPoints}${laidText}. The difference plus 25: you score ${result.points}.`
        : `You knocked with ${result.knockerPoints}, but the computer had ${result.defenderPoints}${laidText}. The difference plus 25: it scores ${result.points}.`;
    default:
      return result.winner === 0
        ? `You knocked with ${result.knockerPoints}. The computer had ${result.defenderPoints}${laidText}. You score the difference: ${result.points}.`
        : `The computer knocked with ${result.knockerPoints}. You had ${result.defenderPoints}${laidText}. It scores the difference: ${result.points}.`;
  }
}

function tallyCell(label: string, total: number, gained: number): HTMLElement {
  const cell = el("div", "gr-score");
  cell.append(el("span", "gr-score-label", label), el("span", "gr-score-num", String(total)));
  if (gained > 0) cell.append(el("span", "gr-gained", `+${gained}`));
  return cell;
}

function el(tag: string, className: string, text = ""): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function button(className: string, text: string): HTMLButtonElement {
  const b = el("button", className, text) as HTMLButtonElement;
  b.type = "button";
  return b;
}

/** The cabinet's marquee: a fanned run of hearts over a face-down card, on blue felt. */
function drawGinIcon(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.save();
  const grad = ctx.createRadialGradient(size / 2, size * 0.4, 0, size / 2, size * 0.4, size * 0.8);
  grad.addColorStop(0, "#1d5fa8");
  grad.addColorStop(1, "#08213f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const w = size * 0.36;
  const h = w * 1.4;
  const shadowed = (draw: () => void) => {
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = size * 0.03;
    ctx.shadowOffsetY = size * 0.01;
    roundRect(ctx, 0, 0, w, h, w * 0.07);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.restore();
    draw();
  };
  ctx.save();
  ctx.translate(size * 0.06, size * 0.1);
  ctx.rotate(-0.12);
  shadowed(() => drawBack(ctx, "arcade", w, h));
  ctx.restore();
  const run: [Card, number, number][] = [
    [makeCard(13 + 6), -0.28, -size * 0.2],
    [makeCard(13 + 7), 0, 0],
    [makeCard(13 + 8), 0.28, size * 0.2],
  ];
  for (const [card, angle, dx] of run) {
    ctx.save();
    ctx.translate(size * 0.56 + dx, size * 0.66);
    ctx.rotate(angle);
    ctx.translate(-w / 2, -h * 0.62);
    shadowed(() => drawFace(ctx, card, w, h));
    ctx.restore();
  }
  ctx.restore();
}

export const ginRummyModule: GameModule = {
  id: GAME_ID,
  title: "GIN RUMMY",
  shortTitle: "GIN",
  blurb: "Draw, discard, make melds. Knock before the computer does.",
  howToPlay: [
    "Make melds: 3 or 4 of a kind, or 3 or more in a row in one suit. Your hand sorts itself and underlines them.",
    "Tap the deck or the discard pile to draw, then tap a card in your hand to discard it.",
    "Loose cards are deadwood: aces 1, J Q K 10, the rest their number. Knock at 10 or less to end the hand.",
    "Gin (no deadwood) is worth 25 extra. Knock and get caught with as much deadwood as the other player: that's an undercut, 25 to them.",
    "First to 100 wins the match, plus 100 on the high scores. A match is saved if you leave.",
    "Stuck? Tap HINT. The ? button shows the rules with pictures.",
  ],
  accent: "#3d8bff",
  progressShort: "H",
  newUntil: "2027-01-10",
  drawIcon: drawGinIcon,
  create: (host, start) => new GinRummy(host, start),
};
