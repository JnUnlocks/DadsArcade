/**
 * FAMILY FACE-OFF: a survey-style game show with a host, run from an iPad or a
 * laptop. The host reads the question, taps the answers people shout, and
 * marks the strikes.
 *
 * The one hard part of hosting on a single screen is that everyone can see
 * it, so there are three ways to keep the answers: this screen turned toward
 * the host only, the answer sheet on the host's phone, or (on a laptop) the
 * board in a window of its own on the TV.
 *
 * rules.ts is the game, board.ts the picture of it, editor.ts the questions.
 */

import type { GameHost, GameInstance, GameModule, HudState } from "../../core/game";
import { playLink, shareText } from "../../core/share";
import { CHRISTMAS, inSeason } from "../../core/seasons";
import { bigButton, buildStage, choiceRow, node, recallStrings, remember, showScene, tvHelp } from "../../ui/party";
import banner from "./art/banner.webp";
import cover from "./art/cover.webp";
import { Board, logoImage, TEAM_DOTS, type Scene } from "./board";
import { Buzzers } from "./buzzers";
import { readHash, sheetHash, type Sheet } from "./codec";
import { Digit, line, picture, warmUp, type Pose } from "./digit";
import { Editor, field, GAME_ID } from "./editor";
import { sillyName } from "./names";
import { BUILT_IN, deal, dealOrder, type Pack, type Question } from "./packs";
import { qrCode } from "./qr";
import {
  isLastRound, isTaken, leader, LIGHTNING_QUESTIONS, LIGHTNING_SECONDS, lightningDone, lightningPick, lightningTimeUp,
  LIGHTNING_GOAL, lightningTotal, MAX_STRIKES, multiplier, newGame, newLightning, nextRound, other, reveal, strike, takeControl, worth,
  type GameState, type Lightning, type Team,
} from "./rules";
import { Studio, THEME, type StudioSound } from "./sound";
import { load, loadPacks, save } from "./store";
import { canOpenTv, TvWindow } from "./tv";
import "./faceoff.css";

const TEAM_NAMES = ["BLUE TEAM", "RED TEAM"] as const;
const MAX_NAME = 14;
const ROUNDS = [3, 5, 7] as const;
/** How many moves back UNDO goes. */
const HISTORY = 40;

interface Setup {
  packs: string[];
  rounds: number;
  lightning: boolean;
  names: [string, string];
  /** True when only the host can see this screen, so the answers can be on it. */
  peek: boolean;
}

type Step = "round" | "winner" | "lightning-ready" | "lightning-run" | "lightning-result";

/** A game being played, whole: this is what UNDO goes back to, and what's saved. */
interface Night {
  readonly step: Step;
  readonly names: readonly [string, string];
  readonly state: GameState;
  readonly lightning: readonly Question[];
  readonly run: Lightning | null;
  readonly team: Team;
}

function loadSetup(): Setup {
  const raw = (load("setup") ?? {}) as Partial<Record<keyof Setup, unknown>>;
  const names = Array.isArray(raw.names) ? raw.names.map((name) => String(name).slice(0, MAX_NAME)) : [];
  const known = new Set([...BUILT_IN, ...loadPacks()].map((pack) => pack.id));
  const packs = Array.isArray(raw.packs) ? raw.packs.filter((id): id is string => known.has(id as string)) : [];
  return {
    packs: packs.length > 0 ? packs : inSeason(CHRISTMAS) ? ["holiday", "home"] : ["home", "food"],
    rounds: ROUNDS.find((n) => n === raw.rounds) ?? 5,
    lightning: raw.lightning !== false,
    names: [names[0] ?? "", names[1] ?? ""],
    peek: raw.peek === true,
  };
}

/** A game this device was in the middle of, if what's saved still makes sense. */
function loadNight(): Night | null {
  const night = load("night") as Night | null;
  const { state, run } = night ?? {};
  const question = state?.questions?.[state.round];
  if (!night || !question || state!.shown?.length !== question.answers?.length || !Array.isArray(night.lightning)) return null;
  if (night.step.startsWith("lightning") && !run?.questions?.length) return null;
  return night;
}

class FaceOff implements GameInstance {
  private readonly stage = buildStage("fo-stage");
  private readonly board = new Board({ onAnswer: (index) => this.answer(index) });
  private readonly controls = node("div", "fo-controls");
  private readonly editor: Editor;
  private setupChoice = loadSetup();
  private night: Night | null = null;
  private history: Night[] = [];
  private onBoard = false;
  private paused = false;
  private timeLeft = 0;
  private tv: TvWindow<Board> | null = null;
  private notice = "";
  private readonly digit = new Digit(false);
  private readonly studio: Studio;
  private buzzers: Buzzers | null = null;
  /** Who slapped first, until the host says who plays. */
  private buzzed: Team | null = null;

  constructor(private readonly host: GameHost) {
    this.studio = new Studio(host);
    if (host.settings.reducedMotion) this.stage.classList.add("fo-still");
    this.board.calm(this.isStill());
    warmUp();
    this.editor = new Editor(this.stage, host, (picked) => {
      if (!picked) return this.title();
      this.setupChoice.packs = [picked.id];
      this.setup();
    });
    // On the way down, because the party stage stops keys on the way back up.
    window.addEventListener("keydown", this.onKey, true);
    window.addEventListener("pagehide", this.closeTv);
    this.openLink();
  }

  hud(): HudState {
    return { lives: 0, progress: 0, progressLabel: "", hidden: true };
  }
  extraControls(): HTMLElement {
    return this.stage;
  }
  /** Only the lightning round's clock needs saving, and clicking on the TV window isn't leaving. */
  pausesWhenHidden(): boolean {
    return this.night?.step === "lightning-run" && this.onBoard && !this.tv;
  }
  countsInItself(): boolean {
    return !(this.night?.step === "lightning-run" && this.onBoard);
  }
  onPause(): void {
    this.paused = true;
    this.studio.stop();
  }
  onResume(): void {
    this.paused = false;
  }
  feedbackContext(): string {
    return this.night ? `round ${this.night.state.round + 1}, ${this.night.step}` : "setup";
  }
  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#080d22";
    ctx.fillRect(0, 0, this.host.view.w, this.host.view.h);
  }
  destroy(): void {
    window.removeEventListener("keydown", this.onKey, true);
    window.removeEventListener("pagehide", this.closeTv);
    this.closeTv();
    this.studio.stop();
    this.host.stopMusic();
  }

  private isStill(): boolean {
    return this.host.settings.reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /** The same thing on both screens. */
  private boards(show: (board: Board) => void): void {
    show(this.board);
    if (this.tv) show(this.tv.board);
  }

  private react(pose: Pose, words: string): void {
    this.digit.react(pose, words);
    this.tv?.digit.react(pose, words);
  }

  private readonly closeTv = (): void => {
    this.tv?.close();
    this.tv = null;
  };

  // ----- Before the game -----

  /** A link can carry an answer sheet or a pack; anything else opens the front page. */
  private openLink(): void {
    const { hash } = location;
    if (!/^#(sheet|pack)=/.test(hash)) return this.title();
    history.replaceState(history.state, "", location.pathname + location.search);
    const opened = readHash(hash);
    if (opened?.kind === "sheet") {
      save("sheet", hash);
      this.sheet(opened.sheet);
    } else if (opened?.kind === "pack") this.editor.receive(opened.pack);
    else {
      this.notice = "That link is broken, or came from a newer version. Ask for it again.";
      this.title();
    }
  }

  /** The front page: what this is, and one big button. */
  private title(): void {
    this.onBoard = false;
    this.host.playMusic(THEME);
    const saved = loadNight();
    const resume = saved
      ? bigButton(`▶ KEEP PLAYING: ${saved.names[0]} ${saved.state.scores[0]}, ${saved.names[1]} ${saved.state.scores[1]}`, () => {
          this.host.sfx("uiSelect");
          this.night = saved;
          this.history = [];
          // The clock wasn't saved, so a lightning turn starts over from its first question.
          if (saved.step === "lightning-run") {
            const run = saved.run!;
            this.night = { ...saved, step: "lightning-ready", run: { ...run, picks: run.player === 0 ? [[], []] : [run.picks[0], []] } };
          }
          this.play();
        }, "pt-btn--warm")
      : null;
    const oldSheet = readHash(String(load("sheet") ?? ""));
    const steps = node("div", "fo-steps");
    steps.append(...([["🎯", "Pick your questions", "Eight packs, or write your own"], ["🤫", "Get the answers", "On your phone, for your eyes only"], ["🎤", "Run the show", "Tap answers, call strikes, be loud"]] as const)
      .map(([emoji, head, text], i) => {
        const step = node("div", "fo-step");
        step.append(node("i", "", emoji), node("b", "", `${i + 1}. ${head}`), node("span", "", text));
        return step;
      }));
    const more = node("div", "pt-choices");
    more.append(bigButton("✏️ My questions", () => {
      this.host.sfx("uiSelect");
      this.host.stopMusic();
      this.editor.list();
    }, "fo-small"));
    if (oldSheet?.kind === "sheet") more.append(bigButton("📱 Last answer sheet", () => this.sheet(oldSheet.sheet), "fo-small"));
    const notice = this.notice ? node("p", "fo-notice", this.notice) : null;
    this.notice = "";
    const hero = node("div", "fo-hero");
    const words = node("div", "fo-hero-words");
    words.append(logoImage(), node("p", "", "Your living room. Your game show. You're the host."));
    if (notice) words.append(notice);
    if (resume) words.append(resume);
    words.append(bigButton(saved ? "START A NEW SHOW" : "HOST A SHOW", () => {
      this.studio.play("whoosh");
      this.setup();
    }, "pt-btn--go fo-cta"), more);
    hero.append(words, picture("wave", "fo-digit--hero"));
    this.scene("fo-front", hero, steps);
  }

  /** Every page that isn't the board, with the stage lights behind it. */
  private scene(look: string, ...parts: (HTMLElement | null)[]): HTMLElement {
    const page = showScene(this.stage, look, ...parts);
    this.stage.prepend(node("div", "fo-lights"));
    return page;
  }

  private setup(): void {
    this.onBoard = false;
    this.host.stopMusic();
    this.controls.replaceChildren();
    const choice = this.setupChoice;
    const go = bigButton("NEXT", () => {
      this.host.sfx("uiSelect");
      save("setup", choice);
      this.dealNight();
    }, "pt-btn--go");
    const packs = node("div", "pt-choices");
    const all = [...loadPacks().filter((pack) => pack.questions.length > 0), ...BUILT_IN];
    choice.packs = choice.packs.filter((id) => all.some((pack) => pack.id === id));
    const count = node("p", "pt-dim");
    const recount = () => {
      const total = this.pickedPacks().reduce((sum, pack) => sum + pack.questions.length, 0);
      go.disabled = total === 0;
      count.textContent = total === 0 ? "Pick at least one." : total < choice.rounds ? `Only ${total} question${total === 1 ? "" : "s"} there, so it'll be ${total} round${total === 1 ? "" : "s"}.` : "";
    };
    packs.classList.add("fo-packs");
    packs.append(...all.map((pack) => {
      const button = bigButton("", () => {
        choice.packs = choice.packs.includes(pack.id) ? choice.packs.filter((id) => id !== pack.id) : [...choice.packs, pack.id];
        button.setAttribute("aria-pressed", String(choice.packs.includes(pack.id)));
        this.host.sfx("uiMove");
        recount();
      }, `fo-pack fo-pack--${pack.mine ? "mine" : BUILT_IN.indexOf(pack) % 8}`);
      button.append(node("i", "", pack.emoji), node("b", "", pack.name), node("span", "", `${pack.questions.length} question${pack.questions.length === 1 ? "" : "s"}`));
      button.setAttribute("aria-pressed", String(choice.packs.includes(pack.id)));
      return button;
    }));
    recount();

    const names = node("div", "fo-names");
    names.append(...TEAM_NAMES.map((fallback, i) => {
      const { box, input } = field(`${TEAM_DOTS[i]} Team ${i + 1}`, choice.names[i]!, MAX_NAME, fallback);
      input.addEventListener("input", () => (choice.names[i] = input.value));
      const dice = node("button", "fo-dice", "🎲");
      dice.type = "button";
      dice.setAttribute("aria-label", `A silly name for team ${i + 1}`);
      dice.addEventListener("click", (event) => {
        event.preventDefault();
        this.host.sfx("uiMove");
        input.value = choice.names[i] = sillyName(choice.names);
      });
      box.classList.add("fo-team-field", `fo-team--${i}`);
      box.append(dice);
      return box;
    }));

    const group = (title: string, ...parts: HTMLElement[]) => {
      const box = node("section", "fo-card");
      box.append(node("h2", "", title), ...parts);
      return box;
    };
    // Until they have questions of their own.
    const tip = loadPacks().some((pack) => pack.questions.length > 0) ? null : group(
      "💡 Host tip",
      node("p", "", "Add a few questions about your own family. \"Something Dad always says\" is sure to get a laugh."),
      bigButton("✏️ Add a family question", () => {
        this.host.sfx("uiSelect");
        save("setup", choice);
        this.editor.family();
      }, "pt-btn--warm fo-small"),
    );
    const options = node("div", "fo-options");
    options.append(
      group("Teams", names),
      group("Rounds", choiceRow("Rounds", ROUNDS.map((n) => ({ value: n as number, text: String(n) })), choice.rounds, (n) => {
        choice.rounds = n;
        recount();
      })),
      group("Lightning round at the end?", choiceRow("Lightning round", [{ value: true, text: "⚡ Yes" }, { value: false, text: "No" }], choice.lightning, (on) => (choice.lightning = on))),
      group("Who can see this screen?", choiceRow("Who can see this screen", [{ value: false, text: "📺 Everyone" }, { value: true, text: "🤫 Just me" }], choice.peek, (peek) => (choice.peek = peek))),
    );
    const bar = node("div", "fo-bar");
    bar.append(bigButton("Back", () => {
      this.host.sfx("uiSelect");
      this.title();
    }, "pt-btn--quiet"), go);
    this.scene(
      "fo-edit",
      node("h1", "", "WHAT'S THE SHOW ABOUT?"),
      node("p", "pt-dim", "Pick as many as you like."),
      packs,
      count,
      tip,
      bigButton("✏️ Write or edit questions", () => {
        this.host.sfx("uiSelect");
        save("setup", choice);
        this.editor.list();
      }, "pt-btn--warm fo-small"),
      options,
      bar,
    );
  }

  private pickedPacks(): Pack[] {
    return [...loadPacks(), ...BUILT_IN].filter((pack) => this.setupChoice.packs.includes(pack.id));
  }

  private dealNight(): void {
    const { rounds, lightning } = this.setupChoice;
    const dealt = deal(this.pickedPacks(), rounds, lightning ? LIGHTNING_QUESTIONS : 0, recallStrings("faceoff"), Math.random);
    if (dealt.rounds.length === 0) return this.setup();
    this.ready(dealt.rounds, dealt.lightning);
  }

  /** The host's last look, alone, before it goes on the TV: what's coming, and where the answers will be. */
  private ready(rounds: Question[], lightning: readonly Question[]): void {
    const { peek, names } = this.setupChoice;
    const answers = node("div", "fo-get-answers");
    const drawAnswers = () => {
      const phone = this.phoneSheet({ rounds, lightning });
      if (!peek) return answers.replaceChildren(node("h2", "", "Get the answers on your phone"), ...phone);
      const more = node("details", "pt-tv");
      more.append(node("summary", "", "📱 Want them on your phone too?"), ...phone);
      answers.replaceChildren(node("p", "", "The answers will be on this screen, so keep it turned toward you."), more);
    };
    const list = node("ol", "fo-preview");
    const drawList = () => list.replaceChildren(...rounds.map((question, i) => {
      const row = node("li");
      const swap = bigButton("↻ Swap", () => {
        const used = new Set([...rounds, ...lightning].map((q) => q.id));
        const pool = this.pickedPacks().flatMap((pack) => pack.questions).filter((q) => !used.has(q.id));
        const next = dealOrder(pool, recallStrings("faceoff"), Math.random)[0];
        if (!next) {
          swap.textContent = "No more";
          swap.disabled = true;
          return;
        }
        this.host.sfx("uiMove");
        rounds[i] = next;
        drawList();
        drawAnswers();
      }, "fo-small");
      swap.setAttribute("aria-label", `Swap question ${i + 1}`);
      row.append(node("span", "", question.text), swap);
      return row;
    }));
    drawList();
    drawAnswers();
    const start = bigButton("START THE SHOW", () => {
        
        const dealt = [...rounds, ...lightning].map((q) => q.id);
        remember("faceoff", [...recallStrings("faceoff").filter((id) => !dealt.includes(id)), ...dealt]);
        this.night = {
          step: "round",
          names: [names[0].trim() || TEAM_NAMES[0], names[1].trim() || TEAM_NAMES[1]],
          state: newGame(rounds.slice()),
          lightning,
          run: null,
          team: 0,
        };
        this.history = [];
        this.play();
        this.roundCard();
      }, "pt-btn--go fo-cta");
    const left = node("section", "fo-card fo-secret");
    left.append(node("h1", "", "🤫 HOST ONLY"));
    if (!peek) left.append(node("p", "fo-warn", "Don't put this screen on the TV yet!"));
    left.append(answers);
    const right = node("section", "fo-card");
    right.append(node("h2", "", "Tonight's questions"), list);
    const pair = node("div", "fo-pair");
    pair.append(left, right);
    const bar = node("div", "fo-bar");
    bar.append(bigButton("Back", () => {
      this.host.sfx("uiSelect");
      this.setup();
    }, "pt-btn--quiet"), start);
    this.scene("fo-edit", pair, tvHelp(), bar);
  }

  /** The answers, by QR code or by message. */
  private phoneSheet(sheet: Sheet): HTMLElement[] {
    const link = playLink(GAME_ID) + sheetHash(sheet);
    const parts: HTMLElement[] = [];
    const dark = qrCode(link);
    if (dark) {
      const edge = dark.length + 8;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", `0 0 ${edge} ${edge}`);
      svg.setAttribute("shape-rendering", "crispEdges");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", dark.flatMap((row, y) => row.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : ""))).join(""));
      svg.append(path);
      const box = node("div", "fo-qr");
      box.setAttribute("role", "img");
      box.setAttribute("aria-label", "QR code for the answer sheet");
      box.append(svg);
      parts.push(node("p", "", "Point your phone's camera here:"), box);
    }
    const status = node("p", "fo-notice");
    status.setAttribute("role", "status");
    parts.push(
      bigButton(dark ? "Or send it to yourself" : "SEND IT TO YOURSELF", () => {
        void shareText(link).then((outcome) => {
          status.textContent = outcome === "copied" ? "Link copied. Send it to your phone." : outcome === "failed" ? "Couldn't send it from here." : "";
        });
      }, "fo-small"),
      status,
    );
    return parts;
  }

  /** The host's phone: every answer, in the order it'll be played. */
  private sheet(sheet: Sheet): void {
    this.onBoard = false;
    const card = (title: string, question: Question) => {
      const box = node("section", "fo-sheet");
      const list = node("ol");
      list.append(...question.answers.map((answer) => {
        const row = node("li");
        row.append(node("span", "", answer.text), node("b", "", String(answer.points)));
        return row;
      }));
      box.append(node("small", "", title), node("h2", "", question.text), list);
      return box;
    };
    this.host.stopMusic();
    this.scene(
      "fo-edit",
      node("h1", "", "🤫 ANSWER SHEET"),
      node("p", "pt-dim", "For the host's eyes only. The numbers match the numbers on the board."),
      ...sheet.rounds.map((question, i) => card(`ROUND ${i + 1}`, question)),
      ...sheet.lightning.map((question, i) => card(`⚡ LIGHTNING ${i + 1}`, question)),
      bigButton("Close", () => {
        this.host.sfx("uiSelect");
        this.title();
      }, "pt-btn--quiet"),
    );
  }

  // ----- The show -----

  private play(): void {
    this.onBoard = true;
    this.host.stopMusic();
    const scene = this.scene("fo-show");
    scene.append(this.board.root, this.controls);
    this.draw();
  }

  /** "ROUND 2", with a whoosh. */
  private roundCard(): void {
    const { state } = this.night!;
    const times = multiplier(state.round, state.questions.length);
    this.studio.play("whoosh");
    this.boards((board) => board.splash(`ROUND ${state.round + 1}`, times === 3 ? "TRIPLE POINTS!" : times === 2 ? "DOUBLE POINTS!" : "FACE-OFF!", 1700));
  }

  /** Every move of the host's comes through here, so every one can be undone. */
  private move(next: Night, sound: StudioSound | null, count = 1): void {
    if (!this.night || next === this.night) return;
    this.history = [...this.history.slice(1 - HISTORY), this.night];
    this.night = next;
    if (next.step !== "round" || next.state.phase !== "faceoff") this.buzzed = null;
    if (sound) this.studio.play(sound, count);
    else this.host.sfx("uiSelect");
    this.draw();
  }

  private moveState(state: GameState, sound: StudioSound | null, count = 1): void {
    if (this.night && state !== this.night.state) this.move({ ...this.night, state }, sound, count);
  }

  private undo(): void {
    const back = this.history.pop();
    if (!back) return;
    this.night = back;
    this.buzzed = null;
    this.host.sfx("cardUndo");
    this.draw();
  }

  private answer(index: number): void {
    const night = this.night;
    if (!night) return;
    if (night.step === "lightning-run") return this.lightningAnswer(index);
    if (night.step !== "round") return;
    const next = reveal(night.state, index);
    if (next === night.state) return;
    const live = night.state.phase !== "done";
    this.moveState(next, live && index === 0 ? "top" : "ding");
    if (!live) return;
    this.react("jump", line(index === 0 ? "top" : "good"));
    if (next.phase === "done") this.roundWon();
  }

  /** The bank has a winner. */
  private roundWon(): void {
    const { state, names } = this.night!;
    this.studio.play("applause");
    this.boards((board) => board.celebrate(90));
    this.react("jump", `${worth(state)} points to ${names[state.wonBy!]}!`);
  }

  private miss(): void {
    const night = this.night;
    if (!night) return;
    if (night.step === "lightning-run") return this.lightningAnswer(null);
    if (night.step !== "round" || night.state.phase === "done") return;
    const { phase } = night.state;
    const count = phase === "play" ? night.state.strikes + 1 : 1;
    if (phase === "faceoff") this.studio.play("buzz");
    else this.moveState(strike(night.state), "buzz", count);
    this.boards((board) => board.flash(count));
    if (phase === "steal") this.roundWon();
    else {
      if (count === MAX_STRIKES) this.studio.play("aww");
      this.react("think", line(count === MAX_STRIKES ? "out" : "miss"));
    }
  }

  private pickTeam(team: Team): void {
    const night = this.night;
    if (night?.step === "round") {
      this.moveState(takeControl(night.state, team), null);
      if (this.night!.state.phase === "done") this.roundWon();
    }
  }

  // ----- Buzzers -----

  private openBuzzers(): void {
    const night = this.night;
    if (this.buzzers || night?.step !== "round" || night.state.phase !== "faceoff") return;
    this.host.sfx("uiSelect");
    const { names, state } = night;
    this.buzzers = new Buzzers(names, state.questions[state.round]!.text, (team) => {
      this.studio.play("slap");
      this.buzzed = team;
      this.tv?.board.splash(names[team], "BUZZED IN FIRST!", 1600);
      this.react("jump", `${names[team]} got there first!`);
      const shown = this.buzzers;
      setTimeout(() => {
        // Closed by hand, or the host has already left.
        if (shown !== null && this.buzzers === shown) this.closeBuzzers();
      }, 1500);
    }, () => this.closeBuzzers());
    this.stage.append(this.buzzers.root);
  }

  private closeBuzzers(): void {
    this.buzzers?.root.remove();
    this.buzzers = null;
    if (this.onBoard) this.draw();
  }

  /** The way forward, whatever it is right now. */
  private next(): void {
    const night = this.night;
    if (!night) return;
    if (night.step === "round" && night.state.phase === "done") {
      if (isLastRound(night.state)) this.crown();
      else {
        this.moveState(nextRound(night.state), "whoosh");
        this.roundCard();
      }
    } else if (night.step === "lightning-ready") {
      this.night = { ...night, step: "lightning-run" };
      // The clock can't be wound back, so UNDO stops at the start of a turn.
      this.history = [];
      this.timeLeft = LIGHTNING_SECONDS[night.run!.player];
      this.studio.play("whoosh");
      this.draw();
    } else if (night.step === "lightning-result") {
      this.history = [];
      if (night.run!.player === 0) {
        this.night = { ...night, step: "lightning-ready", run: { ...night.run!, player: 1 } };
        this.host.sfx("uiSelect");
        this.draw();
      } else this.finish();
    }
  }

  /** Drumroll, then the winner. */
  private crown(): void {
    const roll = 1700;
    this.move({ ...this.night!, step: "winner" }, "drumroll");
    const winner = this.night;
    this.boards((board) => board.splash("AND THE WINNER IS...", "🥁", roll));
    setTimeout(() => {
      if (this.night !== winner || !this.onBoard || this.paused) return;
      this.studio.play("applause");
      this.boards((board) => board.celebrate(220));
    }, roll);
  }

  private lightning(team: Team): void {
    const night = this.night!;
    this.move({ ...night, step: "lightning-ready", team, run: newLightning(night.lightning) }, "whoosh");
  }

  private lightningAnswer(index: number | null): void {
    const night = this.night!;
    const run = night.run!;
    const at = run.picks[run.player].length;
    if (index !== null && isTaken(run, at, index)) {
      this.studio.play("buzz", 2);
      return;
    }
    const next = lightningPick(run, index);
    if (next === run) return;
    if (lightningDone(next)) this.endTurn(next);
    else this.move({ ...night, run: next }, index === null ? "slap" : "ding");
  }

  private endTurn(run: Lightning): void {
    this.history = [];
    this.night = { ...this.night!, step: "lightning-result", run };
    const won = lightningTotal(run) >= LIGHTNING_GOAL;
    this.draw();
    this.studio.play(won || run.player === 0 ? "applause" : "aww");
    if (won) this.boards((board) => board.celebrate(260));
  }

  /** The show's over: nothing left to come back to. */
  private finish(): void {
    save("night", null);
    this.night = null;
    this.history = [];
    this.host.sfx("uiSelect");
    this.tv?.board.show({ kind: "title" }, this.shownNames(), false);
    this.tv?.digit.root.classList.add("fo-away");
    this.title();
  }

  private shownNames(): [string, string] {
    return [this.setupChoice.names[0].trim() || TEAM_NAMES[0], this.setupChoice.names[1].trim() || TEAM_NAMES[1]];
  }

  update(dt: number): void {
    if (this.tv?.closed) {
      // The answers were safe while the TV had its own window. Now this screen may be the one on it.
      this.tv = null;
      this.setPeek(false);
    }
    this.tv?.checkMounted();
    const night = this.night;
    if (!this.onBoard || night?.step !== "lightning-run") return;
    const before = Math.ceil(this.timeLeft);
    this.timeLeft -= dt;
    this.board.setClock(this.timeLeft);
    this.tv?.board.setClock(this.timeLeft);
    if (this.timeLeft <= 0) this.endTurn(lightningTimeUp(night.run!));
    else if (this.timeLeft <= 5 && Math.ceil(this.timeLeft) !== before) this.host.sfx("discTick3");
  }

  private setPeek(peek: boolean): void {
    this.setupChoice.peek = peek;
    save("setup", this.setupChoice);
    if (this.onBoard) this.draw();
  }

  private openTv(): void {
    this.tv = TvWindow.open(this.onKey, { board: new Board(), name: "Family Face-Off", look: this.host.settings.reducedMotion ? "fo-still" : "" });
    this.tv?.board.calm(this.isStill());
    if (this.tv) this.setPeek(true);
    else this.notice = "The browser blocked the TV window. Allow pop-ups for this site, then try again.";
    this.draw();
  }

  private sceneOf(night: Night): Scene {
    const { step, state, run, team } = night;
    if (step === "round" || step === "winner") return { kind: step, state };
    if (step === "lightning-run") return { kind: step, run: run! };
    return { kind: step, run: run!, team };
  }

  private draw(): void {
    const night = this.night;
    if (!night) return;
    save("night", night);
    const scene = this.sceneOf(night);
    this.board.show(scene, night.names, this.setupChoice.peek);
    this.tv?.board.show(scene, night.names, false);
    if (night.step === "lightning-run") {
      this.board.setClock(this.timeLeft);
      this.tv?.board.setClock(this.timeLeft);
    }
    this.drawDigit(night);
    this.drawControls(night);
  }

  /** What Digit says to the room between reactions. Never anything that gives an answer away. */
  private drawDigit({ step, state, names }: Night): void {
    // On the big moments he's in the picture itself.
    const away = step !== "round";
    this.digit.root.classList.toggle("fo-away", away);
    this.tv?.digit.root.classList.toggle("fo-away", away);
    if (away) return;
    const { phase, control } = state;
    const pose: Pose = phase === "faceoff" ? "stand" : phase === "steal" ? "think" : phase === "done" ? "thumbs" : "stand";
    this.digit.rest(pose);
    this.tv?.digit.rest(pose);
    this.tv?.digit.say(
      phase === "faceoff" ? (this.buzzed === null ? "Face-off! One player from each team, step up!" : `${names[this.buzzed]} got there first!`)
      : phase === "steal" ? `${names[other(control!)]}, one guess to steal ${worth(state)} points!`
      : phase === "done" ? `${worth(state)} points to ${names[state.wonBy!]}!`
      : `${names[control!]}, it's your board!`,
    );
  }

  /** A button with its key on it, for a host with a keyboard. */
  private control(text: string, key: string, onTap: () => void, look = ""): HTMLButtonElement {
    const button = bigButton(text, onTap, look);
    if (key) {
      const hint = node("kbd", "", key);
      hint.setAttribute("aria-hidden", "true");
      button.append(hint);
    }
    button.dataset.control = text;
    return button;
  }

  private drawControls(night: Night): void {
    const { names, state, step, run } = night;
    const say = (team: Team) => `${TEAM_DOTS[team]} ${names[team]}`;
    const next = (text: string) => this.control(text, "N", () => this.next(), "pt-btn--go");
    const team = (which: Team, onTap: () => void, text = say(which)) => this.control(text, which === 0 ? "←" : "→", onTap, `fo-pick-team fo-team--${which}`);
    let status = "";
    const main: HTMLElement[] = [];

    if (step === "round") {
      const { phase, control } = state;
      if (phase === "faceoff") {
        status = this.buzzed === null
          ? "FACE-OFF! One player from each team. Turn over what they get, then tap who plays."
          : `${say(this.buzzed)} got there first! Turn over what they get, then tap who plays.`;
        main.push(this.control("🔔 BUZZERS", "B", () => this.openBuzzers(), this.buzzed === null ? "pt-btn--go" : ""), this.control("✖ NOT UP THERE", "X", () => this.miss(), "fo-danger"), team(0, () => this.pickTeam(0)), team(1, () => this.pickTeam(1)));
      } else if (phase === "play") {
        status = `${say(control!)}: your board! Tap each answer they get.`;
        main.push(this.control(`✖ STRIKE ${state.strikes + 1} OF ${MAX_STRIKES}`, "X", () => this.miss(), "fo-danger"));
      } else if (phase === "steal") {
        status = `${say(other(control!))} can steal ${worth(state)} points with one guess! Tap it if it's up there.`;
        main.push(this.control("✖ NO STEAL", "X", () => this.miss(), "fo-danger"));
      } else {
        const left = state.shown.filter((shown) => !shown).length;
        status = `${worth(state)} points to ${say(state.wonBy!)}!${left > 0 ? " Tap the rest to see what was missed." : ""}`;
        main.push(next(isLastRound(state) ? "AND THE WINNER IS..." : "NEXT ROUND"));
      }
    } else if (step === "winner") {
      const top = leader(state);
      if (night.lightning.length > 0) {
        status = top === null ? "Who plays the lightning round?" : `${say(top)} can play the lightning round.`;
        const who: Team[] = top === null ? [0, 1] : [top];
        main.push(...who.map((which) => team(which, () => this.lightning(which), top === null ? say(which) : "⚡ LIGHTNING ROUND")));
      }
      main.push(this.control("PLAY AGAIN", "", () => this.again(), night.lightning.length > 0 ? "" : "pt-btn--go"), this.shareButton(night), this.control("FINISH", "", () => this.finish(), "pt-btn--quiet"));
    } else if (step === "lightning-ready") {
      status = "Read each question out. The clock starts when you tap.";
      main.push(next("START THE CLOCK"));
    } else if (step === "lightning-run") {
      status = "Tap the answer they give, or pass.";
      main.push(this.control("✖ NOT UP THERE / PASS", "X", () => this.miss(), "fo-danger"));
    } else if (run!.player === 0) {
      status = "Bring player 2 back in once this is off the screen!";
      main.push(next("PLAYER 2'S TURN"));
    } else {
      main.push(this.control("PLAY AGAIN", "", () => this.again(), "pt-btn--go"), this.shareButton(night), this.control("FINISH", "N", () => this.finish()));
    }

    const small: HTMLElement[] = [];
    const undo = this.control("↩ Undo", "Z", () => this.undo(), "fo-small");
    undo.disabled = this.history.length === 0;
    small.push(undo);
    const peek = this.setupChoice.peek;
    if (step === "round" || step === "lightning-run") {
      small.push(this.control(peek ? "🙈 Hide the answers" : "👁 Show me the answers", "H", () => this.setPeek(!peek), "fo-small"));
    }
    if (canOpenTv() && step !== "lightning-run") {
      small.push(this.tv ? this.control("📺 Close the TV window", "", this.closeTvByHand, "fo-small") : this.control("📺 Board in its own window", "", () => this.openTv(), "fo-small"));
    }

    // Redrawing the buttons would drop a keyboard user back at the top of the page.
    const focused = this.controls.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.control : undefined;
    const words = node("p", "fo-status", this.notice || status);
    words.setAttribute("role", "status");
    this.notice = "";
    const mainRow = node("div", "pt-choices");
    mainRow.append(...main);
    const smallRow = node("div", "pt-choices");
    smallRow.append(...small);
    const desk = node("div", "fo-desk");
    desk.append(words, mainRow, smallRow);
    this.controls.replaceChildren(this.digit.root, desk);
    if (focused !== undefined) {
      const same = [...this.controls.querySelectorAll<HTMLButtonElement>("button")].find((button) => button.dataset.control === focused && !button.disabled);
      (same ?? mainRow.querySelector("button"))?.focus();
    }
  }

  /** Bragging rights, with a way in for whoever gets the message. */
  private shareButton({ names, state, run }: Night): HTMLButtonElement {
    const button = this.control("📣 Share the result", "", () => {
      const top = leader(state);
      const [a, b] = state.scores;
      const bonus = run?.picks[1].length && lightningTotal(run) >= LIGHTNING_GOAL ? " and won the lightning round" : "";
      const result = top === null
        ? `${names[0]} and ${names[1]} tied ${a} to ${b}`
        : `🏆 ${names[top]} beat ${names[other(top)]} ${Math.max(a, b)} to ${Math.min(a, b)}${bonus}`;
      void shareText(`${result} on FAMILY FACE-OFF! Host your own game show: ${playLink(GAME_ID)}`).then((outcome) => {
        if (outcome === "copied") button.textContent = "Copied! Paste it anywhere";
        else if (outcome === "failed") button.textContent = "Couldn't share from here";
      });
    });
    return button;
  }

  private readonly closeTvByHand = (): void => {
    this.closeTv();
    this.setPeek(false);
  };

  private again(): void {
    this.finish();
    this.dealNight();
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (this.paused || !this.onBoard || !this.night || event.repeat || event.altKey) return;
    const key = event.key.toLowerCase();
    if (event.ctrlKey || event.metaKey) {
      if (key !== "z") return;
    }
    if (this.buzzers) {
      if (key === "q" || key === "p") this.buzzers.buzz(key === "q" ? 0 : 1);
      else if (key === "escape") this.closeBuzzers();
      else return;
      event.preventDefault();
      return;
    }
    const { step, state } = this.night;
    const which: Team | null = key === "arrowleft" ? 0 : key === "arrowright" ? 1 : null;
    if (/^[1-8]$/.test(key)) this.answer(Number(key) - 1);
    else if (key === "x") this.miss();
    else if (key === "n") this.next();
    else if (key === "z") this.undo();
    else if (key === "b") this.openBuzzers();
    else if (key === "h" && (step === "round" || step === "lightning-run")) this.setPeek(!this.setupChoice.peek);
    else if (which !== null && step === "round") this.pickTeam(which);
    else if (which !== null && step === "winner" && this.night.lightning.length > 0 && (leader(state) ?? which) === which) this.lightning(which);
    else return;
    event.preventDefault();
  };
}

export const faceOffModule: GameModule = {
  id: "family-face-off",
  title: "FAMILY FACE-OFF",
  shortTitle: "FACE-OFF",
  blurb: "Host your own game show from an iPad or laptop. Two teams, top answers, three strikes. Write your own questions!",
  accent: "#ffc14d",
  section: "host",
  tileImage: cover,
  bannerImage: banner,
  iconImage: cover,
  newUntil: "2027-01-10",
  noLeaderboard: true,
  howToPlay: [
    "One person hosts. Get the answers on your phone, or keep this screen to yourself. Add family questions under MY QUESTIONS.",
    "Face-off: tap BUZZERS and a player from each team slaps first. Turn over what they get, then tap the team that plays.",
    "That team guesses in turn. Tap an answer to turn it over, or tap STRIKE. Clear the board and they win the bank.",
    "Three strikes and the other team gets one guess to steal the bank. The last rounds are worth more.",
    "Lightning round: two players from the winning team, five quick questions each, 200 points to win.",
    "Tapped the wrong thing? UNDO. On a keyboard: 1 to 8 for answers, X strike, B buzzers (Q and P), N next, Z undo.",
  ],
  drawIcon(ctx, size) {
    ctx.fillStyle = "#14255f";
    ctx.fillRect(size * 0.06, size * 0.14, size * 0.88, size * 0.72);
    ["#3f8cff", "#ffc14d", "#ffc14d", "#ff5468"].forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(size * (i % 2 ? 0.53 : 0.13), size * (i < 2 ? 0.24 : 0.54), size * 0.34, size * 0.22);
    });
  },
  create(host) {
    return new FaceOff(host);
  },
};
