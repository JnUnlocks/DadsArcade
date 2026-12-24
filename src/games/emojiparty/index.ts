/**
 * EMOJI PARTY: a team quiz made for the TV. The pictures go up, everyone
 * shouts, and the host says which team got it. It borrows its studio (the
 * stage, Digit, the sounds and the TV window) from FAMILY FACE-OFF.
 */

import type { GameHost, GameInstance, GameModule, HudState, StartOptions } from "../../core/game";
import { CHRISTMAS, inSeason } from "../../core/seasons";
import { bigButton, buildStage, choiceRow, node, recallStrings, remember, showScene, tvHelp } from "../../ui/party";
import { splash } from "../faceoff/board";
import { Digit, picture, warmUp, type Pose } from "../faceoff/digit";
import { sillyName } from "../faceoff/names";
import { Studio, THEME, type StudioSound } from "../faceoff/sound";
import { canOpenTv, TvWindow } from "../faceoff/tv";
import banner from "./art/banner.webp";
import cover from "./art/cover.webp";
import logo from "./art/logo.webp";
import { deal, hintFor, PACKS, type PackId, type Puzzle } from "./deck";
import { champions, lineUp, looks, MAX_NAME, MAX_TEAMS, tally, type TeamLook } from "./teams";
import { PartyBoard, type Shown } from "./view";
import "../faceoff/faceoff.css";
import "./emojiparty.css";

const LENGTHS = [5, 10, 15] as const;
const SECONDS = 40;
/** Seconds left when the first letters appear. */
const HINT_AT = 20;
const DRUMROLL_MS = 1700;

const CHEERS = ["You cracked it!", "That's the one!", "Emoji geniuses!", "Nailed it!", "Wow, that was fast!"];
const pick = (lines: readonly string[]): string => lines[Math.floor(Math.random() * lines.length)]!;

let last: { teams: number; packs: PackId[]; length: number } | null = null;

class EmojiParty implements GameInstance {
  private readonly stage = buildStage("fo-stage ep-stage");
  private readonly board = new PartyBoard();
  private readonly controls = node("div", "fo-controls");
  private readonly digit = new Digit(false);
  private readonly studio: Studio;
  private readonly holiday = inSeason(CHRISTMAS);
  private tv: TvWindow<PartyBoard> | null = null;
  private count = last?.teams ?? 2;
  private length = last?.length ?? 10;
  private names: string[] = recallStrings("emoji-names").slice(0, MAX_TEAMS);
  private packs: PackId[] = last?.packs ?? (this.holiday ? ["holiday", "movies"] : ["movies", "food", "sayings"]);
  private phase: "setup" | "guess" | "answer" | "end" = "setup";
  private teams: TeamLook[] = [];
  private puzzles: Puzzle[] = [];
  private index = 0;
  private winners: (number | null)[] = [];
  private hint = "";
  private timeLeft = 0;
  private paused = false;
  private notice = "";

  constructor(private readonly host: GameHost, start?: StartOptions) {
    this.studio = new Studio(host);
    if (this.isStill()) this.stage.classList.add("fo-still");
    warmUp();
    window.addEventListener("keydown", this.onKey, true);
    window.addEventListener("pagehide", this.closeTv);
    if (start?.again && last) this.begin();
    else this.title();
  }

  hud(): HudState {
    return { lives: 0, progress: 0, progressLabel: "", hidden: true };
  }
  extraControls(): HTMLElement {
    return this.stage;
  }
  /** With the board on the TV, the host's own window may well be covered. */
  pausesWhenHidden(): boolean {
    return this.phase === "guess" && !this.tv;
  }
  onPause(): void {
    this.paused = true;
    this.studio.stop();
  }
  onResume(): void {
    this.paused = false;
  }
  feedbackContext(): string {
    return this.puzzles[this.index]?.answer ?? "start";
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

  // ----- Before the show -----

  private scene(look: string, ...parts: (HTMLElement | null)[]): HTMLElement {
    const page = showScene(this.stage, look, ...parts);
    this.stage.prepend(node("div", "fo-lights"));
    return page;
  }

  private title(): void {
    this.phase = "setup";
    this.closeTv();
    this.host.playMusic(THEME);
    const sign = node("img", "fo-title");
    sign.src = logo;
    sign.alt = "EMOJI PARTY";
    const steps = node("div", "fo-steps");
    steps.append(...([["📺", "Put it on the TV", "Two to four teams on the sofa"], ["🗣️", "Shout it out", "What do the pictures say?"], ["🏆", "Give out the points", "You're the host. You decide!"]] as const)
      .map(([emoji, head, text], i) => {
        const step = node("div", "fo-step");
        step.append(node("i", "", emoji), node("b", "", `${i + 1}. ${head}`), node("span", "", text));
        return step;
      }));
    const words = node("div", "fo-hero-words");
    words.append(sign, node("p", "", "The pictures talk. The room shouts. You run the show."), bigButton("HOST A PARTY", () => {
      this.studio.play("whoosh");
      this.setup();
    }, "pt-btn--go fo-cta"));
    const hero = node("div", "fo-hero");
    hero.append(words, picture("think", "fo-digit--hero"));
    this.scene("fo-front", hero, steps);
  }

  private setup(): void {
    this.phase = "setup";
    this.host.stopMusic();
    const go = bigButton("START THE PARTY", () => this.begin(), "pt-btn--go fo-cta");
    const packs = node("div", "pt-choices fo-packs");
    packs.append(...PACKS.map((pack, i) => {
      // A pack's name leads with its picture: "🍿 Family movies".
      const space = pack.name.indexOf(" ");
      const button = bigButton("", () => {
        this.host.sfx("uiMove");
        this.packs = this.packs.includes(pack.id) ? this.packs.filter((id) => id !== pack.id) : [...this.packs, pack.id];
        button.setAttribute("aria-pressed", String(this.packs.includes(pack.id)));
        go.disabled = this.packs.length === 0;
      }, `fo-pack ep-pack--${i}`);
      button.append(node("i", "", pack.name.slice(0, space)), node("b", "", pack.name.slice(space + 1)), node("span", "", `${pack.puzzles.length} puzzles`));
      button.setAttribute("aria-pressed", String(this.packs.includes(pack.id)));
      return button;
    }));

    const fields = node("div", "fo-names ep-names");
    const drawFields = () => fields.replaceChildren(...looks(this.holiday).slice(0, this.count).map((look, i) => {
      const box = node("label", "fo-field fo-team-field");
      box.style.setProperty("--team", look.color);
      const input = node("input", "fo-input");
      input.maxLength = MAX_NAME;
      input.placeholder = look.name;
      input.value = this.names[i] ?? "";
      input.autocomplete = "off";
      input.addEventListener("input", () => this.rename(i, input.value));
      const dice = node("button", "fo-dice", "🎲");
      dice.type = "button";
      dice.setAttribute("aria-label", `A silly name for team ${i + 1}`);
      dice.addEventListener("click", (event) => {
        event.preventDefault();
        this.host.sfx("uiMove");
        input.value = sillyName(this.names);
        this.rename(i, input.value);
      });
      box.append(node("span", "", `${look.emoji} Team ${i + 1}`), input, dice);
      return box;
    }));
    drawFields();

    const card = (title: string, ...parts: HTMLElement[]) => {
      const box = node("section", "fo-card");
      box.append(node("h2", "", title), ...parts);
      return box;
    };
    const options = node("div", "fo-options");
    options.append(
      card("How many teams?", choiceRow("Teams", [2, 3, 4].map((n) => ({ value: n, text: String(n) })), this.count, (n) => {
        this.host.sfx("uiMove");
        this.count = n;
        drawFields();
      }), fields),
      card("How many puzzles?", choiceRow("Puzzles", LENGTHS.map((n) => ({ value: n as number, text: String(n) })), this.length, (n) => {
        this.host.sfx("uiMove");
        this.length = n;
      }), tvHelp()),
    );
    go.disabled = this.packs.length === 0;
    const bar = node("div", "fo-bar");
    bar.append(bigButton("Back", () => {
      this.host.sfx("uiSelect");
      this.title();
    }, "pt-btn--quiet"), go);
    this.scene("fo-edit", node("h1", "", "WHAT'S THE PARTY ABOUT?"), node("p", "pt-dim", "Pick as many as you like."), packs, options, bar);
  }

  private rename(team: number, name: string): void {
    this.names = Array.from({ length: MAX_TEAMS }, (_, i) => (i === team ? name : this.names[i] ?? ""));
    remember("emoji-names", this.names);
  }

  // ----- The show -----

  private begin(): void {
    last = { teams: this.count, packs: this.packs, length: this.length };
    this.host.stopMusic();
    this.teams = lineUp(this.names, this.count, this.holiday);
    const seen = recallStrings("emoji");
    this.puzzles = deal(this.packs, seen, this.length, Math.random);
    const dealt = this.puzzles.map((puzzle) => puzzle.answer);
    remember("emoji", [...seen.filter((answer) => !dealt.includes(answer)), ...dealt]);
    this.winners = [];
    this.index = 0;
    this.boards((board) => board.reset());
    this.scene("fo-show", this.board.root, this.controls);
    this.ask();
  }

  private boards(show: (board: PartyBoard) => void): void {
    show(this.board);
    if (this.tv) show(this.tv.board);
  }

  private react(pose: Pose, words: string): void {
    this.digit.react(pose, words);
    this.tv?.digit.react(pose, words);
  }

  private ask(): void {
    this.phase = "guess";
    this.timeLeft = SECONDS;
    this.hint = "";
    this.studio.play("whoosh");
    this.draw();
    this.tv?.digit.say(pick(["What do the pictures say?", "Shout it out!", "Any team can answer!"]));
  }

  private giveHint(): void {
    if (this.phase !== "guess" || this.hint) return;
    this.hint = hintFor(this.puzzles[this.index]!.answer);
    this.host.sfx("uiMove");
    this.draw();
    this.tv?.digit.say("Here's a little help...");
  }

  private answer(shouted: boolean): void {
    if (this.phase !== "guess") return;
    this.phase = "answer";
    this.winners[this.index] = null;
    this.studio.play(shouted ? "ding" : "buzz");
    this.react(shouted ? "thumbs" : "think", shouted ? "Did they get it?" : "Time's up!");
    this.draw();
  }

  /** The last tap wins, so a point for the wrong team is put right by tapping the right one. */
  private award(team: number | null): void {
    if (this.phase !== "answer" || (team !== null && team >= this.teams.length)) return;
    const already = this.winners[this.index] === team;
    this.winners[this.index] = team;
    if (team !== null && !already) {
      this.sound("top");
      this.react("jump", `${this.teams[team]!.name}! ${pick(CHEERS)}`);
      if (!this.isStill()) this.boards((board) => board.celebrate(50));
    } else this.host.sfx("uiSelect");
    this.draw();
  }

  private next(): void {
    if (this.phase === "end") return this.begin();
    if (this.phase !== "answer") return;
    this.index += 1;
    if (this.index < this.puzzles.length) return this.ask();
    this.finish();
  }

  private finish(): void {
    this.phase = "end";
    this.index = this.puzzles.length - 1;
    this.draw();
    this.sound("drumroll");
    const { winners } = this;
    this.boards((board) => splash(board.root, "AND THE WINNER IS...", "🥁", DRUMROLL_MS));
    setTimeout(() => {
      if (this.phase !== "end" || this.winners !== winners || this.paused || !this.board.root.isConnected) return;
      const someone = champions(tally(winners, this.teams.length)).length > 0;
      this.sound(someone ? "applause" : "aww");
      if (someone && !this.isStill()) this.boards((board) => board.celebrate(220));
    }, DRUMROLL_MS);
  }

  private sound(sound: StudioSound): void {
    this.studio.play(sound);
  }

  private shown(): Shown {
    const puzzle = this.puzzles[this.index]!;
    return {
      phase: this.phase === "setup" ? "guess" : this.phase,
      teams: this.teams,
      scores: tally(this.winners, this.teams.length),
      emoji: puzzle.emoji,
      answer: this.phase === "guess" ? "" : puzzle.answer,
      hint: this.hint,
      number: this.index + 1,
      of: this.puzzles.length,
    };
  }

  private draw(): void {
    const shown = this.shown();
    this.boards((board) => {
      board.show(shown);
      board.setClock(this.timeLeft, SECONDS);
    });
    for (const digit of [this.digit, this.tv?.digit]) digit?.root.classList.toggle("fo-away", this.phase === "end");
    this.drawControls();
  }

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

  private drawControls(): void {
    const puzzle = this.puzzles[this.index]!;
    const main: HTMLElement[] = [];
    const small: HTMLElement[] = [];
    let status = "";
    if (this.phase === "guess") {
      // Only with the board in its own window is this screen the host's alone.
      status = this.tv ? `🤫 Only you can see this: ${puzzle.answer}` : "Listen for the answer, then tap the moment somebody shouts it.";
      main.push(this.control("🙋 SOMEONE GOT IT!", "G", () => this.answer(true), "pt-btn--go"));
      if (!this.hint) small.push(this.control("💡 Hint", "H", () => this.giveHint(), "fo-small"));
    } else if (this.phase === "answer") {
      const winner = this.winners[this.index];
      status = winner === null || winner === undefined ? "Who said it first?" : `Point to ${this.teams[winner]!.name}! Not right? Tap another team.`;
      main.push(
        ...this.teams.map((team, i) => {
          const button = this.control(`${team.emoji} ${team.name}`, String(i + 1), () => this.award(i), "fo-pick-team ep-team");
          button.style.setProperty("--team", team.color);
          button.setAttribute("aria-pressed", String(winner === i));
          return button;
        }),
      );
      if (typeof winner === "number") small.push(this.control("Nobody", "0", () => this.award(null), "fo-small pt-btn--quiet"));
      const text = this.index + 1 === this.puzzles.length ? "WHO WON?" : typeof winner === "number" ? "NEXT PUZZLE" : "NOBODY GOT IT, NEXT";
      small.push(this.control(text, "N", () => this.next(), typeof winner === "number" ? "pt-btn--go" : ""));
    } else {
      status = "That's the show! Take a bow, host.";
      main.push(
        this.control("PLAY AGAIN", "N", () => this.begin(), "pt-btn--go"),
        this.control("Change teams or packs", "", () => {
          this.closeTv();
          this.setup();
        }),
        this.control("Back to arcade", "", () => this.host.exitToArcade?.(), "pt-btn--quiet"),
      );
    }
    if (canOpenTv()) {
      small.push(this.tv ? this.control("📺 Close the TV window", "", () => {
        this.closeTv();
        this.draw();
      }, "fo-small") : this.control("📺 Board in its own window", "", () => this.openTv(), "fo-small"));
    }

    // Redrawing the buttons would drop a keyboard user back at the top of the page.
    const focused = this.controls.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.control : undefined;
    const words = node("p", "fo-status", this.notice || status);
    words.setAttribute("role", "status");
    this.notice = "";
    const rows = [main, small].filter((row) => row.length > 0).map((buttons) => {
      const row = node("div", "pt-choices");
      row.append(...buttons);
      return row;
    });
    const desk = node("div", "fo-desk");
    desk.append(words, ...rows);
    this.controls.replaceChildren(this.digit.root, desk);
    if (focused !== undefined) {
      const buttons = [...this.controls.querySelectorAll<HTMLButtonElement>("button")];
      (buttons.find((button) => button.dataset.control === focused) ?? buttons[0])?.focus();
    }
  }

  // ----- The TV's own window -----

  private openTv(): void {
    this.tv = TvWindow.open(this.onKey, { board: new PartyBoard(), name: "Emoji Party", look: `ep-stage${this.isStill() ? " fo-still" : ""}` });
    if (!this.tv) this.notice = "The browser blocked the TV window. Allow pop-ups for this site, then try again.";
    this.tv?.digit.say("Shout it out!");
    this.draw();
  }

  private readonly closeTv = (): void => {
    this.tv?.close();
    this.tv = null;
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    if (this.paused || this.phase === "setup" || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (key === "g") this.answer(true);
    else if (key === "h") this.giveHint();
    else if (key === "n") this.next();
    else if (/^[0-4]$/.test(key)) this.award(key === "0" ? null : Number(key) - 1);
    else return;
    event.preventDefault();
  };

  update(dt: number): void {
    if (this.tv?.closed) {
      this.tv = null;
      if (this.phase !== "setup") this.draw();
    }
    this.tv?.checkMounted();
    if (this.phase !== "guess") return;
    this.timeLeft -= dt;
    this.boards((board) => board.setClock(this.timeLeft, SECONDS));
    if (this.timeLeft <= 0) this.answer(false);
    else if (this.timeLeft <= HINT_AT) this.giveHint();
  }
}

export const emojiPartyModule: GameModule = {
  id: "emoji-party",
  title: "EMOJI PARTY",
  blurb: "Host a team quiz for the TV: what do the pictures say?",
  accent: "#ffbf3f",
  iconImage: cover,
  bannerImage: banner,
  alsoHosted: true,
  newUntil: "2027-01-10",
  noLeaderboard: true,
  howToPlay: [
    "One person hosts. Put the pictures on the TV, name your teams, and pick what the puzzles are about.",
    "Work out what the emojis say and shout it. Any team can answer.",
    "The first letters show up when there are 20 seconds left, or whenever the host taps HINT.",
    "Tap SOMEONE GOT IT to see the answer, then the team that said it first. Wrong team? Just tap the right one.",
    "The most points wins. On a laptop, the board can have its own window on the TV while you keep the answers.",
    "Keyboard: G for got it, 1 to 4 for the teams, 0 for nobody, H for a hint, N for next.",
  ],
  drawIcon(ctx, size) {
    ctx.fillStyle = "#26356f";
    ctx.beginPath();
    ctx.roundRect(size * 0.05, size * 0.12, size * 0.9, size * 0.64, size * 0.08);
    ctx.fill();
    ctx.strokeStyle = "#ffbf3f";
    ctx.lineWidth = size * 0.05;
    ctx.stroke();
    ctx.fillStyle = "#ffbf3f";
    ctx.fillRect(size * 0.3, size * 0.84, size * 0.4, size * 0.06);
    ctx.font = `${size * 0.36}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🎅❓", size * 0.5, size * 0.46);
  },
  create(host, start) {
    return new EmojiParty(host, start);
  },
};
