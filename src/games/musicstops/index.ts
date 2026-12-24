/**
 * MUSIC STOPS: two old party games that need someone to work the music.
 *
 * PASS THE PRESENT: the device goes round the circle while the tune plays.
 * Whoever holds it when it stops unwraps a layer and does what it says; the
 * last layer has the prize. Nobody is ever out.
 *
 * FREEZE DANCE: the screen (better, the TV) says how to dance. When the music
 * stops, freeze. It runs itself, so the grown-ups can dance too.
 */

import type { GameHost, GameInstance, GameModule, HudState, StartOptions } from "../../core/game";
import { Rng } from "../../core/rng";
import { CHRISTMAS, inSeason } from "../../core/seasons";
import { bigButton, buildStage, node, playThroughSilentSwitch, showScene, showTitle, soundWarning, tvHelp } from "../../ui/party";
import cover from "./cover.svg";
import { DANCES, DARES, PRIZES } from "./cards";
import { tunesFor } from "./tunes";
import "./musicstops.css";

type Mode = "present" | "freeze";
const LAYERS = 6;
const DANCE_ROUNDS = 8;
const PAPERS = ["#e23b4e", "#2c9f5b", "#2f7de1", "#f2a321", "#8e4ec6", "#e0559b"];
/** The last notes are already on their way when the music is told to stop. */
const RING_OUT = 0.3;
let lastMode: Mode | null = null;

class MusicStops implements GameInstance {
  private readonly stage = buildStage("ms-stage");
  private readonly rng = new Rng(Date.now());
  private readonly tunes = tunesFor(inSeason(CHRISTMAS));
  private mode: Mode = "present";
  private phase: "menu" | "playing" | "ringing" | "stopped" | "end" = "menu";
  private timer = 0;
  private round = 0;
  private dares: string[] = [];
  private dances: (typeof DANCES)[number][] = [];

  constructor(private readonly host: GameHost, start?: StartOptions) {
    playThroughSilentSwitch(true);
    if (start?.again && lastMode) this.begin(lastMode);
    else this.menu();
  }

  hud(): HudState {
    return { lives: 0, progress: 0, progressLabel: "", hidden: true };
  }
  extraControls(): HTMLElement {
    return this.stage;
  }
  pausesWhenHidden(): boolean {
    return this.phase !== "menu" && this.phase !== "end";
  }
  feedbackContext(): string {
    return this.phase === "menu" ? "menu" : `${this.mode}, round ${this.round + 1}`;
  }
  destroy(): void {
    this.host.stopMusic();
    playThroughSilentSwitch(false);
  }
  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#080d22";
    ctx.fillRect(0, 0, this.host.view.w, this.host.view.h);
  }

  private menu(): void {
    this.phase = "menu";
    const card = (mode: Mode, emoji: string, title: string, how: string) => {
      const button = node("button", "ms-mode");
      button.type = "button";
      button.append(node("span", "pt-emoji", emoji), node("b", "", title), node("span", "", how));
      button.addEventListener("click", () => {
        this.host.sfx("uiSelect");
        this.begin(mode);
      });
      return button;
    };
    const modes = node("div", "ms-modes");
    modes.append(
      card("present", "🎁", "PASS THE PRESENT", "Sit in a circle and pass this device. When the music stops, unwrap a layer!"),
      card("freeze", "🥶", "FREEZE DANCE", "Everyone up! Dance how it says, and freeze when the music stops."),
    );
    showTitle(this.stage, cover, node("h1", "", "MUSIC STOPS"), soundWarning(this.host), modes, node("p", "pt-dim", "Turn the volume up."), tvHelp());
  }

  private deal<T>(cards: readonly T[], count: number): T[] {
    const left = [...cards];
    return Array.from({ length: count }, () => left.splice(this.rng.int(0, left.length - 1), 1)[0]!);
  }

  private begin(mode: Mode): void {
    this.mode = lastMode = mode;
    this.round = 0;
    this.dares = this.deal(DARES, LAYERS - 1);
    this.dances = this.deal(DANCES, DANCE_ROUNDS);
    this.play();
  }

  private play(): void {
    this.phase = "playing";
    this.host.playMusic(this.tunes[this.round % this.tunes.length]!);
    if (this.mode === "present") {
      this.host.setMusicTempo(1);
      this.timer = this.rng.range(6, 17);
      showScene(this.stage, "ms-passing", node("h1", "", "PASS IT ON!"), this.present(), node("p", "", "Keep it moving…"));
      return;
    }
    // A little faster every round.
    this.host.setMusicTempo(1 + this.round * 0.04);
    this.timer = this.rng.range(7, 14);
    const [emoji, how] = this.dances[this.round]!;
    showScene(
      this.stage,
      "ms-dancing",
      node("div", "ms-giant ms-bop", emoji),
      node("h1", "ms-huge", how),
      node("p", "pt-dim", `Dance ${this.round + 1} of ${DANCE_ROUNDS}`),
    );
  }

  private present(): HTMLElement {
    const box = node("div", "ms-present");
    box.style.setProperty("--paper", PAPERS[this.round % PAPERS.length]!);
    // It gets smaller as the layers come off.
    box.style.setProperty("--size", String(1 - this.round * 0.08));
    box.setAttribute("aria-hidden", "true");
    return box;
  }

  private stopped(): void {
    this.phase = "stopped";
    this.host.buzz([60, 40, 60]);
    if (this.mode === "freeze") {
      this.host.sfx("slimeSnap");
      this.timer = 5;
      showScene(
        this.stage,
        "ms-frozen",
        node("div", "ms-giant", "🥶"),
        node("h1", "ms-huge", "FREEZE!"),
        node("h2", "", this.dances[this.round]![2]),
        node("p", "", "Caught moving? Three jumping jacks!"),
      );
      return;
    }
    this.host.sfx("prizePop");
    showScene(
      this.stage,
      "",
      node("h1", "", "STOP!"),
      node("p", "", "Whoever is holding it unwraps a layer."),
      this.present(),
      bigButton("UNWRAP IT", () => this.unwrap(), "pt-btn--go"),
    );
  }

  private unwrap(): void {
    if (this.round === LAYERS - 1) {
      this.phase = "end";
      this.host.sfx("prizeLegendary");
      showScene(
        this.stage,
        "",
        node("div", "pt-emoji", "🎉🎁🎉"),
        node("h1", "", "YOU OPENED IT!"),
        node("h2", "", this.rng.pick(PRIZES)),
        ...this.endButtons("WRAP ANOTHER ONE"),
      );
      return;
    }
    this.host.sfx("prizeRare");
    showScene(
      this.stage,
      "",
      node("p", "", "This layer says…"),
      node("h1", "ms-dare", this.dares[this.round]!),
      bigButton("DONE! MUSIC, PLEASE", () => {
        this.round += 1;
        this.play();
      }, "pt-btn--go"),
      node("p", "pt-dim", "Not your thing? Pass, and do a silly face instead."),
    );
  }

  private endButtons(again: string): HTMLElement[] {
    return [
      bigButton(again, () => this.begin(this.mode), "pt-btn--go"),
      bigButton("Change game", () => this.menu()),
      bigButton("Back to arcade", () => this.host.exitToArcade?.(), "pt-btn--quiet"),
    ];
  }

  update(dt: number): void {
    if (this.phase === "menu" || this.phase === "end") return;
    if (this.phase === "stopped" && this.mode === "present") return;
    if ((this.timer -= dt) > 0) return;
    if (this.phase === "playing") {
      this.host.stopMusic();
      this.phase = "ringing";
      this.timer = RING_OUT;
    } else if (this.phase === "ringing") this.stopped();
    else if (this.round + 1 < DANCE_ROUNDS) {
      this.round += 1;
      this.play();
    } else {
      this.phase = "end";
      this.host.sfx("levelClear");
      showScene(
        this.stage,
        "",
        node("div", "pt-emoji", "🕺🪩💃"),
        node("h1", "", "TAKE A BOW!"),
        node("p", "", "Everyone votes: who had the best moves?"),
        ...this.endButtons("DANCE AGAIN"),
      );
    }
  }
}

export const musicStopsModule: GameModule = {
  id: "music-stops",
  title: "MUSIC STOPS",
  blurb: "Pass the Present and Freeze Dance, with the music worked for you.",
  accent: "#2fcf7f",
  iconImage: cover,
  newUntil: "2027-01-10",
  noLeaderboard: true,
  howToPlay: [
    "Turn the volume up, and check that Music is on in Settings.",
    "Pass the Present: sit in a circle and pass the device while the music plays.",
    "When it stops, whoever is holding it unwraps a layer and does what it says. The sixth layer has the prize.",
    "Freeze Dance: dance the way the screen says, and freeze when the music stops.",
    "There are eight dances, and the music gets a little faster each time.",
  ],
  drawIcon(ctx, size) {
    ctx.save();
    ctx.scale(size / 64, size / 64);
    ctx.fillStyle = "#e23b4e";
    ctx.beginPath();
    ctx.roundRect(9, 26, 46, 32, 5);
    ctx.fill();
    ctx.fillStyle = "#ff6577";
    ctx.beginPath();
    ctx.roundRect(6, 18, 52, 12, 4);
    ctx.fill();
    ctx.fillStyle = "#ffd65c";
    ctx.fillRect(28, 18, 8, 40);
    ctx.strokeStyle = "#ffd65c";
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(32 + side * 8, 12, 8, 5, side * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  },
  create(host, start) {
    return new MusicStops(host, start);
  },
};
