/**
 * CORNER CLASH: the device goes flat on the table and two to four people sit
 * round it, each with a corner of their own, all playing at the same time.
 * The little games are in rules.ts; this is the table.
 */

import type { GameHost, GameInstance, GameModule, HudState, StartOptions } from "../../core/game";
import { Rng } from "../../core/rng";
import { bigButton, buildStage, choiceRow, node, showScene, showTitle } from "../../ui/party";
import cover from "./cover.svg";
import { MiniDeck, type Face, type Mini } from "./rules";
import "./cornerclash.css";

const STARS_TO_WIN = 5;
const TEAMS = [
  { name: "RED", color: "#ff5468" },
  { name: "BLUE", color: "#3fa2ff" },
  { name: "GREEN", color: "#2fcf7f" },
  { name: "GOLD", color: "#ffbf3f" },
] as const;

interface Corner {
  zone: HTMLElement;
  stars: HTMLElement;
  body: HTMLElement;
  shown: string;
}

let lastPlayers = 2;

class CornerClash implements GameInstance {
  private readonly stage = buildStage("cc-stage");
  private readonly rng = new Rng(Date.now());
  private readonly deck = new MiniDeck(this.rng);
  private phase: "setup" | "intro" | "play" | "result" | "end" = "setup";
  private players = lastPlayers;
  private stars: number[] = [];
  private corners: Corner[] = [];
  private mini: Mini | null = null;
  private timer = 0;

  constructor(private readonly host: GameHost, start?: StartOptions) {
    if (start?.again) this.begin();
    else this.setup();
  }

  hud(): HudState {
    return { lives: 0, progress: 0, progressLabel: "", hidden: true };
  }
  extraControls(): HTMLElement {
    return this.stage;
  }
  pausesWhenHidden(): boolean {
    return this.phase !== "setup" && this.phase !== "end";
  }
  feedbackContext(): string {
    return `${this.players} players, ${this.mini?.title ?? "start"}`;
  }
  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#080d22";
    ctx.fillRect(0, 0, this.host.view.w, this.host.view.h);
  }

  private setup(): void {
    this.phase = "setup";
    showTitle(
      this.stage,
      cover,
      node("h1", "", "CORNER CLASH"),
      node("p", "", "Lay the device flat on the table. Everyone takes a corner and plays at once."),
      node("h2", "", "How many players?"),
      choiceRow("Players", [2, 3, 4].map((n) => ({ value: n, text: String(n) })), this.players, (n) => {
        this.players = lastPlayers = n;
        this.host.sfx("uiMove");
      }),
      bigButton("LET'S CLASH", () => {
        this.host.sfx("uiSelect");
        this.begin();
      }, "pt-btn--go"),
      node("p", "pt-dim", `First to ${STARS_TO_WIN} stars wins. A tablet gives everyone more room.`),
    );
  }

  private begin(): void {
    this.stars = Array<number>(this.players).fill(0);
    const table = node("div", `cc-table cc-table--${this.players}`);
    this.corners = this.stars.map((_, i) => this.buildCorner(i));
    const hub = node("button", "cc-hub", "❚❚");
    hub.setAttribute("aria-label", "Pause");
    hub.addEventListener("click", () => this.host.pause?.());
    table.append(...this.corners.map((corner) => corner.zone), hub);
    this.stage.replaceChildren(table);
    this.nextMini();
  }

  private buildCorner(player: number): Corner {
    const team = TEAMS[player]!;
    const zone = node("div", "cc-zone");
    // The first two sit across the table from the rest, so theirs reads from there.
    if (this.players === 2 ? player === 0 : player < 2) zone.classList.add("cc-zone--far");
    zone.style.setProperty("--team", team.color);
    const stars = node("div", "cc-stars");
    const body = node("div", "cc-body");
    const inner = node("div", "cc-inner");
    inner.append(node("div", "cc-name", team.name), body, stars);
    zone.append(inner);
    zone.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (this.phase !== "play" || !this.mini) return;
      const option = (event.target as HTMLElement).closest<HTMLElement>("[data-option]")?.dataset.option;
      this.mini.tap(player, option === undefined ? undefined : Number(option));
      this.host.sfx("uiMove");
      this.paint();
    });
    return { zone, stars, body, shown: "" };
  }

  private nextMini(): void {
    this.mini = this.deck.next(this.players);
    this.phase = "intro";
    this.timer = 3;
    const { title, how } = this.mini;
    this.corners.forEach((corner) => this.show(corner, { big: title, small: how }, "intro"));
    this.paintStars();
    this.host.sfx("waveStart");
  }

  private show(corner: Corner, face: Face, extra = ""): void {
    const key = JSON.stringify([face, extra]);
    if (corner.shown === key) return;
    corner.shown = key;
    corner.zone.dataset.look = extra || face.look || "";
    if (face.options) {
      const grid = node("div", "cc-options");
      grid.append(...face.options.map((option, i) => {
        const cell = node("span", "", option);
        cell.dataset.option = String(i);
        return cell;
      }));
      corner.body.replaceChildren(grid);
      return;
    }
    const big = node("div", "cc-big", face.big);
    const length = [...face.big].length;
    if (length > 12) big.classList.add("cc-big--crowd");
    else if (length > 4) big.classList.add("cc-big--word");
    corner.body.replaceChildren(big, ...(face.small ? [node("div", "cc-small", face.small)] : []));
  }

  private paint(): void {
    const mini = this.mini;
    if (mini) this.corners.forEach((corner, i) => this.show(corner, mini.face(i)));
  }

  private paintStars(): void {
    this.corners.forEach((corner, i) => {
      const won = this.stars[i]!;
      corner.stars.textContent = "★".repeat(won) + "☆".repeat(Math.max(0, STARS_TO_WIN - won));
      corner.stars.setAttribute("aria-label", `${won} stars`);
    });
  }

  private finishMini(): void {
    const mini = this.mini!;
    this.phase = "result";
    this.timer = 3;
    for (const winner of mini.winners) this.stars[winner]! += 1;
    this.paintStars();
    this.corners.forEach((corner, i) => {
      const face = mini.face(i);
      const won = mini.winners.includes(i);
      const detail = face.look === "done" ? [face.big, face.small].filter(Boolean).join(" · ") : "";
      this.show(corner, { big: won ? "⭐" : mini.winners.length ? "😅" : "🤷", small: detail || (won ? "You got it!" : "Next time!") }, won ? "win" : "lose");
    });
    this.host.sfx(mini.winners.length ? "roundClear" : "roundFail");
    this.host.buzz([30, 40, 30]);
  }

  private end(): void {
    this.phase = "end";
    const champs = TEAMS.filter((_, i) => (this.stars[i] ?? 0) >= STARS_TO_WIN).map((team) => team.name);
    this.host.sfx("levelClear");
    showScene(
      this.stage,
      "",
      node("div", "pt-emoji", "🏆"),
      node("h1", "", `${champs.join(" & ")} ${champs.length > 1 ? "WIN" : "WINS"}!`),
      node("p", "", this.stars.map((n, i) => `${TEAMS[i]!.name} ${n}★`).join("   ")),
      bigButton("REMATCH", () => this.begin(), "pt-btn--go"),
      bigButton("Change players", () => this.setup()),
      bigButton("Back to arcade", () => this.host.exitToArcade?.(), "pt-btn--quiet"),
    );
  }

  update(dt: number): void {
    if (this.phase === "intro") {
      if ((this.timer -= dt) <= 0) {
        this.phase = "play";
        this.paint();
      }
    } else if (this.phase === "play" && this.mini) {
      this.mini.tick(dt);
      this.paint();
      if (this.mini.over) this.finishMini();
    } else if (this.phase === "result" && (this.timer -= dt) <= 0) {
      if (this.stars.some((n) => n >= STARS_TO_WIN)) this.end();
      else this.nextMini();
    }
  }
}

export const cornerClashModule: GameModule = {
  id: "corner-clash",
  title: "CORNER CLASH",
  blurb: "2 to 4 players round one device: quick-fire games, all at once.",
  accent: "#ff5468",
  iconImage: cover,
  newUntil: "2027-01-10",
  noLeaderboard: true,
  howToPlay: [
    "Lay the device flat on the table. Each player sits by their own color.",
    "Everyone plays at the same time. Read what your corner says, then tap your own color.",
    "Six quick games: Green Light, Tap Storm, Secret Clock, How Many, Odd One Out and Santa Snap.",
    "Win a round for a star. If it's a tie, everyone who tied gets one.",
    "First to five stars is the champion.",
  ],
  drawIcon(ctx, size) {
    const half = size / 2;
    TEAMS.forEach((team, i) => {
      ctx.fillStyle = team.color;
      ctx.fillRect((i % 2) * half, Math.floor(i / 2) * half, half - 1, half - 1);
    });
    ctx.fillStyle = "#101a3c";
    ctx.beginPath();
    ctx.arc(half, half, size * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = `${size * 0.32}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("★", half, half + size * 0.02);
  },
  create(host, start) {
    return new CornerClash(host, start);
  },
};
