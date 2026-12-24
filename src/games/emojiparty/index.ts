/**
 * EMOJI PARTY: a team quiz made for the TV. The pictures go up, everyone
 * shouts, whoever is holding the device says which team got it.
 */

import type { GameHost, GameInstance, GameModule, HudState, StartOptions } from "../../core/game";
import { CHRISTMAS, inSeason } from "../../core/seasons";
import { bigButton, buildStage, choiceRow, node, recallStrings, remember, showScene, showTitle, tvHelp } from "../../ui/party";
import cover from "./cover.svg";
import { deal, hintFor, PACKS, type PackId, type Puzzle } from "./deck";
import "./emojiparty.css";

const PUZZLES = 10;
const SECONDS = 40;
/** Seconds left when the first letters appear. */
const HINT_AT = 20;
const TEAMS = [
  { name: "SANTA", emoji: "🎅", color: "#ff5468" },
  { name: "ELVES", emoji: "🧝", color: "#2fcf7f" },
  { name: "REINDEER", emoji: "🦌", color: "#ffbf3f" },
  { name: "SNOWMEN", emoji: "⛄", color: "#5cb8ff" },
] as const;

/** How many pictures there are to fit across. An old browser over-counts, which only makes them smaller. */
function pictureCount(emoji: string): number {
  return typeof Intl.Segmenter === "function" ? [...new Intl.Segmenter().segment(emoji)].length : [...emoji].length;
}

let last: { teams: number; packs: PackId[] } | null = null;

class EmojiParty implements GameInstance {
  private readonly stage = buildStage("ep-stage");
  private teams = last?.teams ?? 2;
  private packs: PackId[] = last?.packs ?? (inSeason(CHRISTMAS) ? ["holiday", "movies"] : ["movies", "food", "sayings"]);
  private phase: "setup" | "guess" | "answer" | "end" = "setup";
  private puzzles: Puzzle[] = [];
  private index = 0;
  private scores: number[] = [];
  private timeLeft = 0;
  private bar: HTMLElement | null = null;
  private hint: HTMLElement | null = null;

  constructor(private readonly host: GameHost, start?: StartOptions) {
    if (start?.again && last) this.begin();
    else this.setup();
  }

  hud(): HudState {
    return { lives: 0, progress: 0, progressLabel: "", hidden: true };
  }
  extraControls(): HTMLElement {
    return this.stage;
  }
  pausesWhenHidden(): boolean {
    return this.phase === "guess";
  }
  feedbackContext(): string {
    return this.puzzles[this.index]?.answer ?? "start";
  }
  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#080d22";
    ctx.fillRect(0, 0, this.host.view.w, this.host.view.h);
  }

  private setup(): void {
    this.phase = "setup";
    const go = bigButton("START", () => {
      this.host.sfx("uiSelect");
      this.begin();
    }, "pt-btn--go");
    const packs = node("div", "pt-choices");
    packs.append(...PACKS.map((pack) => {
      const button = bigButton(pack.name, () => {
        this.packs = this.packs.includes(pack.id) ? this.packs.filter((id) => id !== pack.id) : [...this.packs, pack.id];
        button.setAttribute("aria-pressed", String(this.packs.includes(pack.id)));
        go.disabled = this.packs.length === 0;
      }, "pt-choice");
      button.setAttribute("aria-pressed", String(this.packs.includes(pack.id)));
      return button;
    }));
    showTitle(
      this.stage,
      cover,
      node("h1", "", "EMOJI PARTY"),
      node("p", "", "What do the pictures say? Shout it out before the other team!"),
      node("h2", "", "How many teams?"),
      choiceRow("Teams", [2, 3, 4].map((n) => ({ value: n, text: String(n) })), this.teams, (n) => (this.teams = n)),
      node("h2", "", "What about?"),
      packs,
      go,
      tvHelp(),
    );
  }

  private begin(): void {
    last = { teams: this.teams, packs: this.packs };
    const seen = recallStrings("emoji");
    this.puzzles = deal(this.packs, seen, PUZZLES, Math.random);
    const dealt = this.puzzles.map((puzzle) => puzzle.answer);
    remember("emoji", [...seen.filter((answer) => !dealt.includes(answer)), ...dealt]);
    this.scores = Array<number>(this.teams).fill(0);
    this.index = 0;
    this.ask();
  }

  private board(): HTMLElement {
    const board = node("div", "ep-board");
    board.append(...this.scores.map((score, i) => {
      const team = node("span", "", `${TEAMS[i]!.emoji} ${score}`);
      team.style.setProperty("--team", TEAMS[i]!.color);
      team.setAttribute("aria-label", `${TEAMS[i]!.name}: ${score}`);
      return team;
    }));
    return board;
  }

  private ask(): void {
    this.phase = "guess";
    this.timeLeft = SECONDS;
    this.host.sfx("orderIn");
    const puzzle = this.puzzles[this.index]!;
    const bar = node("div", "pt-bar");
    this.bar = node("i");
    bar.append(this.bar);
    this.hint = node("p", "ep-hint", "\u00a0");
    showScene(
      this.stage,
      "ep-ask",
      this.board(),
      node("p", "pt-dim", `Puzzle ${this.index + 1} of ${this.puzzles.length}`),
      this.pictures(puzzle),
      this.hint,
      bar,
      bigButton("SOMEONE GOT IT!", () => this.answer(true), "pt-btn--go"),
    );
  }

  private pictures(puzzle: Puzzle): HTMLElement {
    const pictures = node("div", "ep-emoji", puzzle.emoji);
    pictures.style.setProperty("--n", String(pictureCount(puzzle.emoji)));
    return pictures;
  }

  private answer(shouted: boolean): void {
    if (this.phase !== "guess") return;
    this.phase = "answer";
    this.bar = this.hint = null;
    this.host.sfx(shouted ? "perfectOrder" : "roundFail");
    const puzzle = this.puzzles[this.index]!;
    const who = node("div", "pt-choices ep-who");
    who.append(...this.scores.map((_, i) => {
      const team = TEAMS[i]!;
      const button = bigButton(`${team.emoji} ${team.name}`, () => {
        this.scores[i]! += 1;
        this.next();
      });
      button.style.borderColor = team.color;
      return button;
    }));
    showScene(
      this.stage,
      "ep-ask",
      this.board(),
      this.pictures(puzzle),
      node("h1", "ep-answer", puzzle.answer),
      node("h2", "", "Who got it?"),
      who,
      bigButton("Nobody", () => this.next(), "pt-btn--quiet"),
    );
  }

  private next(): void {
    this.host.sfx("uiSelect");
    this.index += 1;
    if (this.index < this.puzzles.length) this.ask();
    else this.finish();
  }

  private finish(): void {
    this.phase = "end";
    this.host.sfx("levelClear");
    const best = Math.max(...this.scores);
    const champs = TEAMS.filter((_, i) => this.scores[i] === best);
    const title = best === 0 ? "THE EMOJIS WIN!" : champs.length > 1 ? "IT'S A TIE!" : `TEAM ${champs[0]!.name} WINS!`;
    showScene(
      this.stage,
      "",
      node("div", "pt-emoji", best === 0 ? "🤯" : champs.map((team) => team.emoji).join("") + "🏆"),
      node("h1", "", title),
      this.board(),
      bigButton("PLAY AGAIN", () => this.begin(), "pt-btn--go"),
      bigButton("Change teams or packs", () => this.setup()),
      bigButton("Back to arcade", () => this.host.exitToArcade?.(), "pt-btn--quiet"),
    );
  }

  update(dt: number): void {
    if (this.phase !== "guess") return;
    const before = this.timeLeft;
    this.timeLeft -= dt;
    if (this.bar) this.bar.style.transform = `scaleX(${Math.max(0, this.timeLeft / SECONDS)})`;
    if (before > HINT_AT && this.timeLeft <= HINT_AT && this.hint) {
      this.hint.textContent = hintFor(this.puzzles[this.index]!.answer);
      this.host.sfx("uiMove");
    }
    if (this.timeLeft <= 0) this.answer(false);
  }
}

export const emojiPartyModule: GameModule = {
  id: "emoji-party",
  title: "EMOJI PARTY",
  blurb: "A team quiz for the TV: what do the pictures say?",
  accent: "#ffbf3f",
  iconImage: cover,
  newUntil: "2027-01-10",
  noLeaderboard: true,
  howToPlay: [
    "Put the picture on the TV, split into teams, and pick what the puzzles are about.",
    "Work out what the emojis say and shout it. Any team can answer.",
    "The first letters show up when there are 20 seconds left.",
    "Tap SOMEONE GOT IT to see the answer, then the team that said it first.",
    "Ten puzzles, a point each. The most points wins.",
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
