/**
 * SKETCH PASS: draw a secret thing, pass the device, the next person guesses
 * it, the next draws that guess, and so on round the room. Then the whole
 * chain is played back, which is the part to put on the TV.
 */

import type { GameHost, GameInstance, GameModule, HudState, StartOptions } from "../../core/game";
import { CHRISTMAS, inSeason } from "../../core/seasons";
import { shareText } from "../../core/share";
import { playLink } from "../../core/share";
import { bigButton, buildStage, choiceRow, node, recallStrings, remember, showScene, showTitle, tvHelp } from "../../ui/party";
import cover from "./cover.svg";
import { Chain, MAX_NAME, MAX_PLAYERS, MIN_PLAYERS, playerNames, type Link, type Stroke } from "./chain";
import { Paper, paint } from "./paper";
import { ANYTHING, HOLIDAY } from "./words";
import "./sketchpass.css";

const DRAW_SECONDS = 75;
const INKS = ["#1b1b2b", "#e23b4e", "#f28c28", "#f2c521", "#2c9f5b", "#2f7de1", "#8e4ec6", "#8a5a35"];
const PLAYBACK_SECONDS = 2.2;

class SketchPass implements GameInstance {
  private readonly stage = buildStage("sp-stage");
  private names = recallStrings("names").slice(0, MAX_PLAYERS);
  private deck: "holiday" | "anything" = inSeason(CHRISTMAS) ? "holiday" : "anything";
  private used = new Set<string>();
  private chain = new Chain("", []);
  private phase: "setup" | "pass" | "draw" | "guess" | "reveal" = "setup";
  private timeLeft = 0;
  private paper: Paper | null = null;
  private bar: HTMLElement | null = null;
  private playback: { ctx: CanvasRenderingContext2D; strokes: readonly Stroke[]; t: number } | null = null;

  constructor(private readonly host: GameHost, start?: StartOptions) {
    while (this.names.length < 4) this.names.push("");
    if (start?.again && recallStrings("names").length >= MIN_PLAYERS) this.begin();
    else this.setup();
  }

  hud(): HudState {
    return { lives: 0, progress: 0, progressLabel: "", hidden: true };
  }
  extraControls(): HTMLElement {
    return this.stage;
  }
  /** Only a drawing runs against the clock; typing and passing wait. */
  pausesWhenHidden(): boolean {
    return this.phase === "draw";
  }
  feedbackContext(): string {
    return `${this.phase}, ${this.names.length} players`;
  }
  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#080d22";
    ctx.fillRect(0, 0, this.host.view.w, this.host.view.h);
  }

  private setup(): void {
    this.phase = "setup";
    const list = node("div", "sp-names");
    const add = bigButton("+ Add a player", () => {
      if (this.names.length >= MAX_PLAYERS) return;
      this.names.push("");
      draw();
      list.querySelectorAll("input").item(this.names.length - 1)?.focus();
    }, "pt-btn--warm");
    const draw = () => {
      list.replaceChildren(...this.names.map((name, i) => {
        const row = node("div", "sp-name");
        const input = node("input");
        input.value = name;
        input.maxLength = MAX_NAME;
        input.placeholder = `Player ${i + 1}`;
        input.autocomplete = "off";
        input.setAttribute("aria-label", `Player ${i + 1}'s name`);
        input.addEventListener("input", () => (this.names[i] = input.value));
        const remove = bigButton("✕", () => {
          this.names.splice(i, 1);
          draw();
        }, "pt-btn--quiet");
        remove.setAttribute("aria-label", `Remove player ${i + 1}`);
        remove.disabled = this.names.length <= MIN_PLAYERS;
        row.append(input, remove);
        return row;
      }));
      add.hidden = this.names.length >= MAX_PLAYERS;
    };
    draw();
    showTitle(
      this.stage,
      cover,
      node("h1", "", "SKETCH PASS"),
      node("p", "", "Draw it, pass it, guess it, pass it. Then watch how wrong it went!"),
      list,
      add,
      choiceRow("What to draw", [
        { value: "holiday" as const, text: "🎄 Holiday" },
        { value: "anything" as const, text: "🦖 Anything" },
      ], this.deck, (deck) => (this.deck = deck)),
      bigButton("START", () => {
        this.host.sfx("uiSelect");
        this.begin();
      }, "pt-btn--go"),
      node("p", "pt-dim", "Best with 4 or more, sitting in this order. Keep it off the TV until the end, or everyone sees the secret!"),
    );
  }

  private newWord(): string {
    const words = this.deck === "holiday" ? HOLIDAY : ANYTHING;
    let fresh = words.filter((word) => !this.used.has(word));
    if (fresh.length === 0) {
      this.used.clear();
      fresh = [...words];
    }
    const word = fresh[Math.floor(Math.random() * fresh.length)]!;
    this.used.add(word);
    return word;
  }

  private begin(): void {
    remember("names", this.names);
    this.chain = new Chain(this.newWord(), playerNames(this.names));
    this.pass();
  }

  private pass(): void {
    if (this.chain.done) {
      this.gather();
      return;
    }
    this.phase = "pass";
    const { player, task } = this.chain;
    showScene(
      this.stage,
      "sp-pass",
      node("div", "pt-emoji", "🤲"),
      node("p", "", this.chain.links.length === 0 ? "First up:" : "Pass it to"),
      node("h1", "", player),
      node("p", "", task === "drawing" ? "You're drawing. Don't let anyone peek!" : "You're guessing. No peeking, everyone else!"),
      bigButton(`I'M ${player.toUpperCase()}`, () => {
        this.host.sfx("uiSelect");
        if (task === "drawing") this.draw();
        else this.guess();
      }, "pt-btn--go"),
    );
  }

  private draw(): void {
    this.phase = "draw";
    this.timeLeft = DRAW_SECONDS;
    const first = this.chain.links.length === 0;
    const word = node("h2", "sp-word", this.chain.prompt);
    const swap = first
      ? bigButton("Different one", () => {
          this.chain = new Chain(this.newWord(), this.chain.players);
          word.textContent = this.chain.prompt;
          swap?.toggleAttribute("disabled", true);
        }, "pt-btn--quiet sp-swap")
      : null;
    const done = bigButton("DONE", () => this.finishDrawing(), "pt-btn--go sp-done");
    done.disabled = true;
    const undo = bigButton("Undo", () => paper.undo());
    undo.disabled = true;
    const paper = new Paper(() => {
      done.disabled = undo.disabled = paper.strokes.length === 0;
      swap?.remove();
    });
    this.paper = paper;
    const inks = node("div", "sp-inks");
    const pick = (color: string, width: number, chosen: HTMLElement) => {
      paper.color = color;
      paper.width = width;
      for (const ink of inks.children) ink.setAttribute("aria-pressed", String(ink === chosen));
    };
    const swatch = (label: string, color: string, width: number) => {
      const ink = node("button", "sp-ink");
      ink.type = "button";
      ink.style.background = color;
      ink.setAttribute("aria-label", label);
      ink.setAttribute("aria-pressed", "false");
      ink.addEventListener("click", () => pick(color, width, ink));
      return ink;
    };
    const names = ["Black", "Red", "Orange", "Yellow", "Green", "Blue", "Purple", "Brown"];
    const eraser = swatch("Eraser", "#fffdf6", 0.06);
    eraser.textContent = "⌫";
    inks.append(...INKS.map((color, i) => swatch(`${names[i]} pen`, color, 0.014)), eraser);
    pick(INKS[0]!, 0.014, inks.firstElementChild as HTMLElement);
    const bar = node("div", "pt-bar");
    this.bar = node("i");
    bar.append(this.bar);
    const head = node("div", "sp-head");
    head.append(node("span", "pt-dim", "Draw this:"), word, ...(swap ? [swap] : []));
    const tools = node("div", "sp-tools");
    tools.append(undo, done);
    const side = node("div", "sp-side");
    side.append(bar, inks, tools);
    showScene(this.stage, "sp-draw", head, paper.canvas, side);
  }

  private finishDrawing(): void {
    if (this.phase !== "draw") return;
    this.host.sfx("uiSelect");
    this.chain.draw(this.paper?.strokes ?? []);
    this.paper = this.bar = null;
    this.pass();
  }

  private picture(strokes: readonly Stroke[], animate: boolean): HTMLCanvasElement {
    const canvas = node("canvas", "sp-paper");
    canvas.width = canvas.height = 1000;
    const ctx = canvas.getContext("2d")!;
    const still = !animate || this.host.settings.reducedMotion;
    paint(ctx, strokes, 1000, still ? 1 : 0);
    this.playback = still ? null : { ctx, strokes, t: 0 };
    return canvas;
  }

  private guess(): void {
    this.phase = "guess";
    const input = node("input", "sp-guess");
    input.maxLength = 40;
    input.placeholder = "It's a…";
    input.autocomplete = "off";
    input.enterKeyHint = "done";
    input.setAttribute("aria-label", "Your guess");
    const send = () => {
      if (this.phase !== "guess" || !input.value.trim()) return;
      input.blur();
      this.host.sfx("uiSelect");
      this.chain.guess(input.value);
      this.pass();
    };
    const go = bigButton("THAT'S MY GUESS", send, "pt-btn--go");
    go.disabled = true;
    input.addEventListener("input", () => (go.disabled = !input.value.trim()));
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") send();
    });
    showScene(this.stage, "sp-guessing", node("h2", "", "What is it?"), this.picture(this.chain.picture, false), input, go);
  }

  /** Everyone back together before the big reveal. */
  private gather(): void {
    this.phase = "reveal";
    this.host.sfx("waveStart");
    showScene(
      this.stage,
      "",
      node("div", "pt-emoji", "🥁"),
      node("h1", "", "EVERYONE GATHER ROUND"),
      node("p", "", "Time to see what happened."),
      bigButton("SHOW US", () => this.reveal(-1), "pt-btn--go"),
      tvHelp(),
    );
  }

  private reveal(step: number): void {
    this.host.sfx("uiMove");
    const link = this.chain.links[step];
    const last = step >= this.chain.links.length - 1;
    const next = bigButton(last ? "THE END" : "NEXT", () => (last ? this.finale() : this.reveal(step + 1)), "pt-btn--go");
    if (!link) {
      showScene(this.stage, "", node("p", "", "It all started with…"), node("h1", "sp-huge", this.chain.secret), next);
    } else if (link.kind === "drawing") {
      showScene(this.stage, "sp-show", node("h2", "", `${link.by} drew`), this.picture(link.strokes, true), next);
    } else {
      showScene(this.stage, "", node("p", "", `${link.by} thought it was`), node("h1", "sp-huge", `“${link.text}”`), next);
    }
  }

  private finale(): void {
    this.playback = null;
    const survived = this.chain.survived;
    this.host.sfx(survived ? "levelClear" : "dogLaugh");
    const status = node("p", "pt-dim", "");
    const strip = node("div", "sp-strip");
    for (const link of this.chain.links) {
      const card = node("div", "sp-card");
      card.append(link.kind === "drawing" ? this.picture(link.strokes, false) : node("b", "", link.text), node("small", "", link.by));
      strip.append(card);
    }
    showScene(
      this.stage,
      "",
      node("h1", "", survived ? "🎉 IT SURVIVED!" : "🤣 WHAT HAPPENED?"),
      node("p", "", `It started as “${this.chain.secret}”.`),
      strip,
      bigButton("📤 SHARE THE PICTURES", () => void this.share(status), "pt-btn--warm"),
      status,
      bigButton("NEW WORD, GO AGAIN", () => {
        // A new first artist each time, in the same seats.
        this.names.push(this.names.shift()!);
        this.begin();
      }, "pt-btn--go"),
      bigButton("Change players", () => this.setup()),
      bigButton("Back to arcade", () => this.host.exitToArcade?.(), "pt-btn--quiet"),
    );
  }

  /** The whole chain as one picture, for the family chat. */
  private async share(status: HTMLElement): Promise<void> {
    const words = `We played Sketch Pass. It started as "${this.chain.secret}"...\n${playLink("sketch-pass")}`;
    const file = dataUrlFile(drawComic(this.chain.secret, this.chain.links));
    // The file is made without waiting for anything, so this still counts as the tap.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: words });
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) status.textContent = "Couldn't share it here.";
      }
      return;
    }
    const url = URL.createObjectURL(file);
    const link = node("a");
    link.href = url;
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    const outcome = await shareText(words);
    status.textContent = outcome === "copied" ? "Picture saved, and a message copied to go with it." : "Picture saved.";
  }

  update(dt: number): void {
    if (this.phase === "draw") {
      this.timeLeft -= dt;
      if (this.bar) this.bar.style.transform = `scaleX(${Math.max(0, this.timeLeft / DRAW_SECONDS)})`;
      if (this.timeLeft <= 0) this.finishDrawing();
    } else if (this.playback) {
      this.playback.t += dt / PLAYBACK_SECONDS;
      paint(this.playback.ctx, this.playback.strokes, 1000, Math.min(1, this.playback.t));
      if (this.playback.t >= 1) this.playback = null;
    }
  }
}

/** Two across, in order: the word, then everything it turned into. */
function drawComic(secret: string, links: readonly Link[]): HTMLCanvasElement {
  const cell = 400;
  const gap = 20;
  const caption = 50;
  const count = links.length + 1;
  const rows = Math.ceil(count / 2);
  const canvas = document.createElement("canvas");
  canvas.width = cell * 2 + gap * 3;
  canvas.height = 80 + rows * (cell + caption + gap) + 10;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#14204a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffc14d";
  ctx.font = "bold 38px system-ui";
  ctx.fillText("SKETCH PASS", canvas.width / 2, 42);
  for (let i = 0; i < count; i += 1) {
    const link = links[i - 1];
    ctx.save();
    ctx.translate(gap + (i % 2) * (cell + gap), 80 + Math.floor(i / 2) * (cell + caption + gap));
    if (link?.kind === "drawing") paint(ctx, link.strokes, cell);
    else {
      ctx.fillStyle = i === 0 ? "#ffc14d" : "#dfe8ff";
      ctx.fillRect(0, 0, cell, cell);
      ctx.fillStyle = "#14204a";
      ctx.font = "bold 40px system-ui";
      wrap(ctx, link?.kind === "guess" ? link.text : secret, cell - 50).forEach((line, n, all) =>
        ctx.fillText(line, cell / 2, cell / 2 + (n - (all.length - 1) / 2) * 50),
      );
    }
    ctx.fillStyle = "#ffffff";
    ctx.font = "26px system-ui";
    ctx.fillText(!link ? "It started as…" : link.kind === "drawing" ? `${link.by} drew` : `${link.by} guessed`, cell / 2, cell + caption / 2);
    ctx.restore();
  }
  return canvas;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if (line && ctx.measureText(`${line} ${word}`).width > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  return [...lines, line];
}

function dataUrlFile(canvas: HTMLCanvasElement): File {
  const bytes = atob(canvas.toDataURL("image/png").split(",")[1] ?? "");
  return new File([Uint8Array.from(bytes, (char) => char.charCodeAt(0))], "sketch-pass.png", { type: "image/png" });
}

export const sketchPassModule: GameModule = {
  id: "sketch-pass",
  title: "SKETCH PASS",
  blurb: "Draw it, pass it, guess it. A picture chain for 2 to 8 players.",
  accent: "#b06cff",
  iconImage: cover,
  newUntil: "2027-01-10",
  noLeaderboard: true,
  howToPlay: [
    "Type everyone's names in the order you're sitting, or leave them blank.",
    "The first player draws the secret word. Seventy-five seconds, no letters!",
    "Pass the device. The next player sees only the drawing, and types what they think it is.",
    "The next one draws that guess, and so on until everyone has had a turn.",
    "Then watch the whole chain together, on the TV if you like, and share the pictures.",
  ],
  drawIcon(ctx, size) {
    ctx.save();
    ctx.scale(size / 64, size / 64);
    ctx.fillStyle = "#fffdf6";
    ctx.beginPath();
    ctx.roundRect(8, 7, 48, 50, 6);
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#2f7de1";
    ctx.beginPath();
    ctx.arc(27, 41, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(27, 24, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#f28c28";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(41, 42);
    ctx.lineTo(54, 18);
    ctx.stroke();
    ctx.restore();
  },
  create(host, start) {
    return new SketchPass(host, start);
  },
};
