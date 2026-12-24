/**
 * WORD RUMBLE: shake the tray, then find words through touching cubes before
 * the timer runs out.
 *
 *   TODAY       the same tray for everyone, ranked on that day's board. The
 *               first go is the one that counts, so it's saved as it's played.
 *   RANDOM      a new tray every time, for the all-time high score.
 *   PEN & PAPER the device is the tray, flat on the table with everyone around
 *               it writing their own list. Then it helps check the lists.
 *
 * Swipe across the cubes, tap them one at a time, or type on a keyboard.
 */

import type { GameHost, GameInstance, GameModule, HudState, StartOptions } from "../../core/game";
import { dailyKey, dailySeed, shortDate } from "../../core/rng";
import { playLink } from "../../core/share";
import { loadBests, loadDailySeen, markDailyDone, markDailySeen } from "../../core/storage";
import { bigButton, buildStage, choiceRow, node, showScene, showTitle } from "../../ui/party";
import { shareButton } from "../../ui/shareButton";
import { COMMON, loadDictionary } from "../crossword/finder";
import cover from "./cover.svg";
import { loadAttempt, saveAttempt } from "./progress";
import { MIN_LETTERS, goodShake, points, seedForDay, solve, total, touching, type Size, type Tray } from "./rules";
import { TrayView, wordOf } from "./tray";
import "./wordrumble.css";

type Mode = "daily" | "random" | "table";
const GAME_ID = "word-rumble";
const SECONDS = 180;
const SHAKE_SECONDS = 1.5;
/** TIME'S UP stays up this long, so the last swipe can't press a button. */
const TIME_UP_SECONDS = 1.6;

/** Kept for the next shake: a family settles on one way to play. */
let tableSize: Size = 4;
let tableMinutes = 3;

const plural = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? "" : "s"}`;

class WordRumble implements GameInstance {
  private readonly stage = buildStage("wr-stage");
  private mode: Mode = "random";
  private phase: "menu" | "shaking" | "playing" | "timeup" | "after" = "menu";
  private paused = false;
  private gone = false;

  private words: readonly string[] | null = null;
  private tray: Tray = { board: [], answers: new Map() };
  private view: TrayView | null = null;
  private found: string[] = [];
  private score = 0;
  private left = SECONDS;
  private timer = 0;
  private dateKey = "";
  private best = 0;

  /** The cubes picked so far, or letters typed on a real keyboard. */
  private path: number[] = [];
  private typed = "";
  private swiping = false;
  private swiped = false;

  private readonly clock = node("div", "wr-clock");
  private readonly tally = node("div", "wr-tally");
  private readonly line = node("div", "wr-word");
  private readonly list = node("div", "wr-found");
  private lineTimer = 0;
  private lastSecond = -1;

  constructor(private readonly host: GameHost, start?: StartOptions) {
    this.line.setAttribute("aria-live", "polite");
    // Ahead of the stage, which keeps typing away from the arcade's own keys.
    window.addEventListener("keydown", this.onKey, true);
    if (start?.again) this.open("random");
    else this.menu();
    // Fetched while the menu is being read, and kept by the service worker.
    void loadDictionary().catch(() => undefined);
  }

  hud(): HudState {
    return { lives: 0, progress: this.found.length, progressLabel: "Words", hidden: true };
  }
  extraControls(): HTMLElement {
    return this.stage;
  }
  pausesWhenHidden(): boolean {
    return this.phase === "shaking" || this.phase === "playing";
  }
  feedbackContext(): string {
    return `${this.mode}, ${this.phase}, ${this.tray.board.join("")}`;
  }
  onPause(): void {
    this.paused = true;
    this.dropPath();
    // No studying the tray with the clock stopped.
    this.stage.classList.add("wr-stage--paused");
    this.save();
  }
  onResume(): void {
    this.paused = false;
    this.stage.classList.remove("wr-stage--paused");
  }
  destroy(): void {
    this.save();
    this.gone = true;
    window.removeEventListener("keydown", this.onKey, true);
  }
  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#1a0b3d";
    ctx.fillRect(0, 0, this.host.view.w, this.host.view.h);
  }

  // ----- Menus -----

  private menu(): void {
    this.phase = "menu";
    const today = dailyKey();
    const attempt = loadAttempt(today);
    const best = loadBests()[GAME_ID] ?? 0;
    const card = (mode: Mode, title: string, how: string, onTap: () => void) => {
      const button = bigButton("", () => {
        this.host.sfx("uiSelect");
        onTap();
      }, `wr-mode wr-mode--${mode}`);
      button.append(node("b", "", title), node("span", "", how));
      return button;
    };
    const daily = !attempt
      ? "Everyone gets the same tray. One go!"
      : attempt.left > 0
        ? `Carry on: ${clockText(attempt.left)} left`
        : `Done: ${plural(total(attempt.found), "point")}. See the words`;
    showTitle(
      this.stage,
      cover,
      node("h1", "", "WORD RUMBLE"),
      node("p", "pt-dim", "Shake the tray. Find words through touching cubes. Beat the timer!"),
      card("daily", `TODAY'S TRAY · ${shortDate(today)}`, daily, () => this.open("daily")),
      card("random", "RANDOM TRAY", best > 0 ? `High score to beat: ${best}` : "A new tray every time. Set a high score!", () => this.open("random")),
      card("table", "PEN & PAPER", "This device is the tray. Everyone writes.", () => this.tableSetup()),
    );
  }

  private tableSetup(): void {
    showScene(
      this.stage,
      "",
      node("h1", "", "PEN & PAPER"),
      node("p", "", "Lay this device flat where everyone can see it. Grab paper, and write down every word you find."),
      node("h2", "", "Tray"),
      choiceRow<Size>("Tray", [{ value: 4, text: "4 × 4" }, { value: 5, text: "5 × 5" }], tableSize, (value) => (tableSize = value)),
      node("h2", "", "Timer"),
      choiceRow("Timer", [2, 3, 5].map((value) => ({ value, text: `${value} min` })), tableMinutes, (value) => (tableMinutes = value)),
      bigButton("SHAKE IT!", () => this.open("table"), "pt-btn--go"),
      bigButton("Back", () => this.menu(), "pt-btn--quiet"),
    );
  }

  // ----- Starting -----

  private open(mode: Mode): void {
    this.mode = mode;
    if (this.words) {
      this.begin(this.words);
      return;
    }
    showScene(this.stage, "", node("h1", "", "GETTING THE WORDS…"));
    loadDictionary().then(
      (words) => {
        if (this.gone) return;
        this.words = words;
        this.begin(words);
      },
      () => {
        if (this.gone) return;
        showScene(
          this.stage,
          "",
          node("h1", "", "NO SIGNAL"),
          node("p", "", "Word Rumble needs a connection the first time, to fetch its dictionary. After that it plays anywhere."),
          bigButton("TRY AGAIN", () => this.open(mode), "pt-btn--go"),
          bigButton("Back", () => this.menu(), "pt-btn--quiet"),
        );
      },
    );
  }

  private begin(words: readonly string[]): void {
    this.found = [];
    this.score = 0;
    this.best = this.mode === "random" ? (loadBests()[GAME_ID] ?? 0) : 0;
    this.left = this.mode === "table" ? tableMinutes * 60 : SECONDS;
    if (this.mode === "daily") {
      // One look at the date, so a game over midnight stays on its own day.
      const now = new Date();
      this.dateKey = dailyKey(now);
      if (loadDailySeen()[GAME_ID] !== this.dateKey) markDailySeen(GAME_ID, this.dateKey);
      const attempt = loadAttempt(this.dateKey);
      if (attempt) {
        this.tray = { board: attempt.board, answers: solve(attempt.board, words) };
        this.found = attempt.found.filter((word) => this.tray.answers.has(word));
        this.score = total(this.found);
        this.left = attempt.left;
        if (this.left <= 0) {
          this.showFinishedDaily();
          return;
        }
        this.host.addScore(this.score);
      } else this.tray = goodShake(seedForDay(dailySeed(now)), 4, words);
    } else {
      const seed = Math.floor(Math.random() * 0x100000000);
      this.tray = goodShake(seed, this.mode === "table" ? tableSize : 4, words);
    }
    this.play();
  }

  private play(): void {
    this.phase = "shaking";
    this.timer = SHAKE_SECONDS;
    this.lastSecond = -1;
    const table = this.mode === "table";
    this.view = new TrayView(this.tray.board, table);
    this.wireTray(this.view.root);
    const turn = bigButton("↻ TURN", () => {
      this.host.sfx("uiMove");
      this.view?.turn();
    });
    const stop = bigButton(table ? "TIME'S UP" : "FINISH", () => this.askFinish(stop), "pt-btn--quiet");
    const head = node("div", "wr-head");
    head.append(this.clock, ...(table ? [] : [this.tally]));
    const tools = node("div", "wr-tools");
    tools.append(turn, stop);
    const side = node("div", "wr-side");
    side.append(...(table ? [tools] : [this.line, this.list, tools]));
    showScene(this.stage, table ? "wr-play wr-play--table" : "wr-play", head, this.view.root, side);
    this.path = [];
    this.typed = "";
    this.say(this.found.length ? "WELCOME BACK" : "SHAKE!", "");
    this.refresh();
    this.view.shake(SHAKE_SECONDS, this.host.settings.reducedMotion);
    this.host.sfx("cubeShake");
    this.host.buzz([30, 40, 30, 40, 30, 40, 60]);
  }

  /** Two taps to give up the time that's left. */
  private askFinish(button: HTMLButtonElement): void {
    if (this.phase !== "playing") return;
    if (button.dataset.sure) {
      this.timeUp();
      return;
    }
    button.dataset.sure = "1";
    const was = button.textContent;
    button.textContent = "SURE? TAP AGAIN";
    window.setTimeout(() => {
      delete button.dataset.sure;
      button.textContent = was;
    }, 2500);
  }

  // ----- The clock -----

  update(dt: number): void {
    if (this.phase === "shaking") {
      if ((this.timer -= dt) > 0) return;
      this.phase = "playing";
      this.host.sfx("cubeLand");
      if (this.mode === "daily") this.save();
      this.say("GO!", "good");
      return;
    }
    if (this.phase === "timeup") {
      if ((this.timer -= dt) <= 0) this.afterTimeUp();
      return;
    }
    if (this.phase !== "playing") return;
    if (this.lineTimer > 0 && (this.lineTimer -= dt) <= 0) this.showPath();
    this.left -= dt;
    const second = Math.max(0, Math.ceil(this.left));
    if (second !== this.lastSecond) {
      this.lastSecond = second;
      this.clock.textContent = clockText(second);
      this.clock.classList.toggle("wr-clock--low", second <= 10);
      if (second <= 10 && second > 0) this.host.sfx(second <= 3 ? "discTick4" : "discTick2");
      if (second === 60 && this.mode !== "table") this.say("ONE MINUTE LEFT", "");
    }
    if (this.left <= 0) this.timeUp();
  }

  private timeUp(): void {
    this.dropPath();
    this.left = 0;
    this.phase = "timeup";
    this.timer = TIME_UP_SECONDS;
    if (this.mode === "daily") {
      this.save();
      markDailyDone(GAME_ID, this.dateKey);
    }
    this.host.sfx("discBuzz");
    this.host.buzz([200, 80, 200]);
    this.clock.textContent = "0:00";
    const banner = node("div", "wr-timeup", "TIME'S UP!");
    if (this.mode === "table") banner.append(node("small", "", "Pencils down!"));
    this.stage.append(banner);
  }

  private afterTimeUp(): void {
    this.phase = "after";
    if (this.mode === "table") {
      this.checkLists();
      return;
    }
    const daily = this.mode === "daily";
    this.host.gameOver({
      progress: Math.max(1, this.found.length),
      progressLabel: "Words",
      headline: this.found.length ? "TIME'S UP" : "NICE TRY",
      ranked: this.score > 0,
      durationMs: SECONDS * 1000,
      ...(daily ? { boardId: `daily-${this.dateKey}` } : {}),
      againLabel: daily ? "PLAY A RANDOM TRAY" : "SHAKE AGAIN",
      changeLabel: "ALL WORD RUMBLE GAMES",
      extra: () => this.results(daily),
    });
  }

  private save(): void {
    if (this.mode !== "daily" || (this.phase !== "playing" && this.phase !== "timeup")) return;
    saveAttempt({ date: this.dateKey, board: this.tray.board, left: Math.max(0, this.left), found: this.found });
  }

  // ----- Finding words -----

  private wireTray(tray: HTMLElement): void {
    if (this.mode === "table") return;
    const live = (): boolean => this.phase === "playing" && !this.paused;
    tray.addEventListener("pointerdown", (event) => {
      if (!live() || !event.isPrimary) return;
      const cube = this.view!.cubeAt(event.clientX, event.clientY, true);
      if (cube < 0) return;
      event.preventDefault();
      tray.setPointerCapture(event.pointerId);
      this.typed = "";
      this.swiping = true;
      this.swiped = false;
      const last = this.path.at(-1);
      if (cube === last) {
        // Tapping the last cube again enters a tapped-out word.
        this.swiping = false;
        this.enter();
      } else if (last !== undefined && !this.path.includes(cube) && touching(last, cube, this.view!.size)) this.add(cube);
      else {
        this.path = [];
        this.add(cube);
      }
    });
    tray.addEventListener("pointermove", (event) => {
      if (!this.swiping || !live() || !event.isPrimary) return;
      // Fast swipes skip over cubes unless the points in between are read too.
      const steps = event.getCoalescedEvents?.() ?? [];
      for (const point of steps.length ? steps : [event]) {
        const cube = this.view!.cubeAt(point.clientX, point.clientY, false);
        const last = this.path.at(-1);
        if (cube < 0 || cube === last || last === undefined) continue;
        if (cube === this.path.at(-2)) {
          this.path.pop();
          this.swiped = true;
          this.showPath();
        } else if (!this.path.includes(cube) && touching(last, cube, this.view!.size)) {
          this.swiped = true;
          this.add(cube);
        }
      }
    });
    const lift = (): void => {
      if (!this.swiping) return;
      this.swiping = false;
      // A swipe is a whole word; a tap is one letter of one.
      if (this.swiped) this.enter();
    };
    tray.addEventListener("pointerup", lift);
    tray.addEventListener("pointercancel", () => {
      this.swiping = false;
      this.dropPath();
    });
  }

  private add(cube: number): void {
    this.path.push(cube);
    this.host.sfx(`voltTick${Math.min(7, this.path.length)}` as "voltTick1");
    this.host.buzz(8);
    this.showPath();
  }

  private onKey = (event: KeyboardEvent): void => {
    if (this.paused || this.phase !== "playing" || this.mode === "table") return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[a-zA-Z]$/.test(event.key)) {
      if (this.typed.length < 25) this.typed += event.key.toLowerCase();
    } else if (event.key === "Backspace" && this.typed) this.typed = this.typed.slice(0, -1);
    else if (event.key === "Enter" && (this.typed || this.path.length)) {
      // Otherwise it also presses whichever button has focus.
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) this.enter();
      return;
    } else return;
    event.preventDefault();
    event.stopPropagation();
    this.path = this.view!.trace(this.typed) ?? [];
    this.showPath();
  };

  private dropPath(): void {
    this.path = [];
    this.typed = "";
    this.swiping = false;
    this.view?.light([]);
  }

  private showPath(): void {
    this.lineTimer = 0;
    this.view?.light(this.path);
    const word = this.typed || wordOf(this.tray.board, this.path);
    this.line.className = "wr-word";
    this.line.textContent = word ? word.toUpperCase() : "\u00a0";
  }

  private enter(): void {
    const word = this.typed || wordOf(this.tray.board, this.path);
    const path = this.path;
    this.dropPath();
    if (word.length < MIN_LETTERS) {
      this.say(`${MIN_LETTERS} LETTERS OR MORE`, "bad");
      return;
    }
    const answer = this.tray.answers.get(word);
    if (!answer || this.found.includes(word)) {
      this.say(answer ? `ALREADY GOT ${word.toUpperCase()}` : path.length ? `${word.toUpperCase()} ISN'T IN THE LIST` : `CAN'T MAKE ${word.toUpperCase()}`, "bad");
      this.host.sfx("lockDeny");
      return;
    }
    const worth = points(word);
    const passed = this.best > 0 && this.score <= this.best && this.score + worth > this.best;
    this.found.push(word);
    this.score += worth;
    this.host.addScore(worth);
    this.view?.cheer(path.length ? path : answer);
    this.host.sfx(passed || word.length >= 7 ? "levelUp" : word.length >= 5 ? "voltBonus" : "voltWord");
    this.host.buzz(word.length >= 5 ? [20, 30, 40] : 20);
    this.say(passed ? `NEW HIGH SCORE! +${worth}` : `${word.toUpperCase()} +${worth}`, worth >= 3 || passed ? "great" : "good");
    this.save();
    this.refresh();
  }

  private say(text: string, look: "good" | "great" | "bad" | ""): void {
    this.line.className = `wr-word ${look ? `wr-word--${look}` : ""}`;
    this.line.textContent = text;
    this.lineTimer = 1.3;
  }

  private refresh(): void {
    this.clock.textContent = clockText(this.left);
    this.clock.classList.remove("wr-clock--low");
    const beat = this.best > 0 ? (this.score > this.best ? "NEW BEST!" : `BEST ${this.best}`) : plural(this.found.length, "word").toUpperCase();
    this.tally.replaceChildren(node("b", "", plural(this.score, "point")), node("small", "", beat));
    this.list.replaceChildren(
      ...(this.found.length
        ? [...this.found].reverse().map((word) => node("span", "", word))
        : [node("em", "", "Swipe across touching cubes, or tap them one by one.")]),
    );
  }

  // ----- Afterwards -----

  private shareLine(): string {
    const longest = Math.max(0, ...this.found.map((word) => word.length));
    return [
      `Dad's Arcade · Word Rumble · ${shortDate(this.dateKey)}`,
      `🎲 ${plural(this.score, "point")}, ${plural(this.found.length, "word")}${longest ? `, longest ${longest} letters` : ""}`,
      "Same tray for everyone today. Can you beat it?",
      playLink(GAME_ID),
    ].join("\n");
  }

  private shareIt(): HTMLElement {
    return shareButton("pt-btn pt-btn--go wr-share", () => this.shareLine());
  }

  /** For the results card: closed, so the initials box and PLAY AGAIN stay in reach. */
  private results(daily: boolean): HTMLElement {
    const box = node("div", "wr-results");
    const more = node("details", "wr-more");
    more.append(node("summary", "", "SEE THE WORDS YOU MISSED"), this.review());
    box.append(...(daily ? [this.shareIt()] : []), more);
    return box;
  }

  /** The tray again with every word on it. Tapping a word shows where it was. */
  private review(): HTMLElement {
    const box = node("div", "wr-review");
    const { answers, board } = this.tray;
    const view = new TrayView(board, false);
    const found = new Set(this.found);
    const missed = [...answers.keys()].filter((word) => !found.has(word));
    // Long words first, and everyday ones ahead of the ones only a dictionary knows.
    const rank = (word: string): number => word.length + (COMMON.has(word) ? 2.5 : 0);
    const chip = (word: string): HTMLElement => {
      const button = node("button", found.has(word) ? "wr-chip wr-chip--got" : "wr-chip", word);
      button.type = "button";
      button.addEventListener("click", () => {
        view.light(answers.get(word)!);
        view.root.scrollIntoView({ block: "nearest" });
      });
      return button;
    };
    const chips = (words: readonly string[]): HTMLElement => {
      const row = node("div", "wr-chips");
      row.append(...words.map(chip));
      return row;
    };
    const longest = [...answers.keys()].sort((a, b) => rank(b) - rank(a) || (a < b ? -1 : 1))[0];
    if (longest) view.light(answers.get(longest)!);
    box.append(view.root);
    if (found.size) box.append(node("h3", "", `You found ${found.size} of ${answers.size}`), chips([...found].sort((a, b) => b.length - a.length || (a < b ? -1 : 1))));
    if (missed.length) {
      box.append(
        node("h3", "", this.mode === "table" ? "Some good ones" : "Good ones you missed"),
        chips(missed.sort((a, b) => rank(b) - rank(a) || (a < b ? -1 : 1)).slice(0, 12)),
      );
    }
    box.append(node("p", "wr-hint", "Tap a word to see where it was."));
    const all = node("details", "wr-all");
    all.append(node("summary", "", `Every word on the tray (${answers.size})`));
    for (let length = 25; length >= MIN_LETTERS; length -= 1) {
      const some = [...answers.keys()].filter((word) => word.length === length).sort();
      if (some.length) all.append(node("h4", "", `${length} letters · ${plural(points(some[0]!), "point")} each`), chips(some));
    }
    box.append(all);
    return box;
  }

  private showFinishedDaily(): void {
    this.phase = "after";
    showScene(
      this.stage,
      "",
      node("h1", "", `TODAY: ${plural(this.score, "POINT").toUpperCase()}`),
      node("p", "pt-dim", "You've played today's tray. There's a new one tomorrow."),
      this.shareIt(),
      this.review(),
      bigButton("PLAY A RANDOM TRAY", () => this.open("random"), "pt-btn--go"),
      bigButton("Back", () => this.menu(), "pt-btn--quiet"),
    );
  }

  /** Pen and paper: settle the arguments, then show what everyone missed. */
  private checkLists(): void {
    const ask = node("input", "wr-ask");
    ask.type = "text";
    ask.placeholder = "Type a word to check it";
    ask.setAttribute("aria-label", "A word to check");
    ask.autocomplete = "off";
    ask.spellcheck = false;
    ask.setAttribute("autocapitalize", "none");
    ask.setAttribute("autocorrect", "off");
    ask.setAttribute("enterkeyhint", "done");
    const verdict = node("p", "wr-verdict", "\u00a0");
    verdict.setAttribute("aria-live", "polite");
    const listed = node("div");
    ask.addEventListener("input", () => {
      const word = ask.value.toLowerCase().replace(/[^a-z]/g, "");
      const good = this.tray.answers.has(word);
      verdict.className = `wr-verdict ${word.length < MIN_LETTERS ? "" : good ? "wr-verdict--yes" : "wr-verdict--no"}`;
      verdict.textContent =
        word.length < MIN_LETTERS
          ? "\u00a0"
          : good
            ? `✓ ${word.toUpperCase()} counts: ${plural(points(word), "point")}`
            : this.view!.trace(word)
              ? `✗ ${word.toUpperCase()} isn't in the list`
              : `✗ ${word.toUpperCase()} isn't on the tray`;
    });
    ask.addEventListener("keydown", (event) => {
      if (event.key === "Enter") ask.blur();
    });
    const show = bigButton("SHOW EVERY WORD", () => {
      listed.replaceChildren(this.review());
      show.remove();
    });
    showScene(
      this.stage,
      "",
      node("h1", "", "CHECK YOUR LISTS"),
      node("p", "", "Take turns reading them out. If two people have the same word, everyone crosses it off."),
      node("p", "wr-worth", "3 or 4 letters: 1 point · 5: 2 · 6: 3 · 7: 5 · 8 or more: 11"),
      ask,
      verdict,
      show,
      listed,
      bigButton("SHAKE AGAIN", () => this.open("table"), "pt-btn--go"),
      bigButton("Change game", () => this.menu()),
      bigButton("Back to arcade", () => this.host.exitToArcade?.(), "pt-btn--quiet"),
    );
  }
}

function clockText(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export const wordRumbleModule: GameModule = {
  id: GAME_ID,
  title: "WORD RUMBLE",
  progressShort: "WD",
  blurb: "Shake the letter cubes and find words before time runs out.",
  accent: "#ff9f43",
  iconImage: cover,
  newUntil: "2027-01-10",
  hasDailyChallenge: true,
  howToPlay: [
    "Make words from cubes that touch, corners too. Use each cube once in a word, and find 3 letters or more.",
    "Swipe across the cubes, tap them one by one and tap the last one twice, or type on a keyboard.",
    "Longer words score more: 3 or 4 letters 1 point, 5 letters 2, 6 letters 3, 7 letters 5, 8 or more 11.",
    "Today's Tray is the same for everyone, and your first go is the one that counts. Random Tray is for the high score.",
    "Pen & Paper: lay the device on the table, write your own lists, then check them. Words two people found don't count.",
  ],
  drawIcon(ctx, size) {
    ctx.save();
    ctx.scale(size / 64, size / 64);
    ctx.font = "bold 20px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    [..."WORD"].forEach((letter, i) => {
      const x = 6 + (i % 2) * 27;
      const y = 6 + Math.floor(i / 2) * 27;
      ctx.fillStyle = "#fff3dc";
      ctx.beginPath();
      ctx.roundRect(x, y, 25, 25, 6);
      ctx.fill();
      ctx.fillStyle = "#7a2ea0";
      ctx.fillText(letter, x + 12.5, y + 13.5);
    });
    ctx.restore();
  },
  create(host, start) {
    return new WordRumble(host, start);
  },
};
