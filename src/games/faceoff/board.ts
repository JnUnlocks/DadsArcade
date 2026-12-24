/**
 * The board everyone looks at. The host's screen has one, and on a laptop a
 * second one sits in its own window on the TV, so everything it needs comes in
 * through show() and nothing about it knows which of the two it is, except
 * that the host's answers can be tapped.
 *
 * A round is patched in place rather than redrawn, so an answer flips over
 * once, when it's turned, and not again with every strike.
 */

import { node } from "../../ui/party";
import {
  isTaken, leader, LIGHTNING_GOAL, LIGHTNING_SECONDS, lightningPoints, lightningTotal, MAX_STRIKES, multiplier, worth,
  type GameState, type Lightning, type Team,
} from "./rules";

export const TEAM_DOTS = ["🔵", "🔴"] as const;

export type Scene =
  | { kind: "title" }
  | { kind: "round"; state: GameState }
  | { kind: "winner"; state: GameState }
  | { kind: "lightning-ready"; run: Lightning; team: Team }
  | { kind: "lightning-run"; run: Lightning }
  | { kind: "lightning-result"; run: Lightning; team: Team };

export interface BoardOptions {
  /** The host's own board: answers can be tapped, by their place on it. */
  readonly onAnswer?: (index: number) => void;
}

export class Board {
  readonly root = node("div", "fo-board");
  private built = "";
  private slots: HTMLElement[] = [];
  private clock: HTMLElement | null = null;
  private parts: { scores: HTMLElement[]; teams: HTMLElement[]; bank: HTMLElement; strikes: HTMLElement } | null = null;

  constructor(private readonly options: BoardOptions = {}) {}

  /** `peek` writes the answers on their backs, for a screen only the host can see. */
  show(scene: Scene, names: readonly [string, string], peek: boolean): void {
    if (scene.kind === "round") {
      const key = `round ${scene.state.round} ${scene.state.questions[scene.state.round]!.id} ${names.join("|")}`;
      if (key !== this.built) this.buildRound(scene.state, names);
      this.built = key;
      this.patchRound(scene.state, peek);
      return;
    }
    this.built = "";
    this.clock = null;
    if (scene.kind === "title") this.fill("fo-plain", node("div", "fo-logo", "FAMILY FACE-OFF"), this.versus(names));
    else if (scene.kind === "winner") this.winner(scene.state, names);
    else if (scene.kind === "lightning-ready") {
      const { player } = scene.run;
      this.fill(
        "fo-plain",
        node("div", "fo-logo", "⚡ LIGHTNING ROUND ⚡"),
        node("p", "fo-big", `${TEAM_DOTS[scene.team]} ${names[scene.team]}, player ${player + 1}`),
        node("p", "", `${scene.run.questions.length} questions in ${LIGHTNING_SECONDS[player]} seconds. ` +
          (player === 0
            ? `Two players, ${LIGHTNING_GOAL} points to win. Player 2, leave the room!`
            : `${Math.max(0, LIGHTNING_GOAL - lightningPoints(scene.run, 0))} points to go. Repeat an answer and you'll have to try again.`)),
      );
    } else if (scene.kind === "lightning-run") this.lightningRun(scene.run, peek);
    else this.lightningResult(scene.run, scene.team, names);
  }

  setClock(seconds: number): void {
    if (!this.clock) return;
    const text = String(Math.max(0, Math.ceil(seconds)));
    if (this.clock.textContent !== text) this.clock.textContent = text;
    this.clock.classList.toggle("fo-clock--low", seconds <= 5);
  }

  /** The big red X. */
  flash(count: number): void {
    this.root.querySelector(".fo-flash")?.remove();
    const flash = node("div", "fo-flash", "✖".repeat(count));
    flash.setAttribute("aria-hidden", "true");
    flash.addEventListener("animationend", () => flash.remove());
    // For a screen where nothing animates.
    setTimeout(() => flash.remove(), 1300);
    this.root.append(flash);
  }

  private fill(look: string, ...parts: HTMLElement[]): void {
    this.root.className = `fo-board ${look}`;
    this.root.replaceChildren(...parts);
  }

  private versus(names: readonly [string, string]): HTMLElement {
    const row = node("div", "fo-versus");
    row.append(node("b", "fo-team--0", names[0]), node("span", "", "vs"), node("b", "fo-team--1", names[1]));
    return row;
  }

  private buildRound(state: GameState, names: readonly [string, string]): void {
    const question = state.questions[state.round]!;
    const times = multiplier(state.round, state.questions.length);
    const top = node("div", "fo-top");
    const teams = names.map((name, team) => {
      const box = node("div", `fo-team fo-team--${team}`);
      box.append(node("span", "fo-team-name", name), node("b", "fo-team-score", "0"));
      return box;
    });
    const middle = node("div", "fo-middle");
    const bank = node("b", "fo-bank", "0");
    middle.append(
      node("span", "", `Round ${state.round + 1} of ${state.questions.length}`),
      bank,
      node("span", times > 1 ? "fo-times" : "", times === 3 ? "TRIPLE POINTS" : times === 2 ? "DOUBLE POINTS" : "in the bank"),
    );
    top.append(teams[0]!, middle, teams[1]!);

    const grid = node("div", "fo-slots");
    grid.style.setProperty("--rows", String(Math.ceil(question.answers.length / 2)));
    this.slots = question.answers.map((_, i) => {
      const slot = this.options.onAnswer ? node("button", "fo-slot") : node("div", "fo-slot");
      if (this.options.onAnswer) {
        (slot as HTMLButtonElement).type = "button";
        slot.addEventListener("click", () => this.options.onAnswer?.(i));
      }
      grid.append(slot);
      return slot;
    });
    const strikes = node("div", "fo-strikes");
    this.parts = { scores: teams.map((team) => team.lastElementChild as HTMLElement), teams, bank, strikes };
    this.fill("fo-round", top, node("h1", "fo-question", question.text), grid, strikes);
  }

  private patchRound(state: GameState, peek: boolean): void {
    const { answers } = state.questions[state.round]!;
    const parts = this.parts!;
    state.scores.forEach((score, team) => {
      parts.scores[team]!.textContent = String(score);
      const up = state.phase === "steal" ? state.control !== team : state.phase === "done" ? state.wonBy === team : state.control === team;
      parts.teams[team]!.classList.toggle("fo-team--up", up);
    });
    parts.bank.textContent = String(worth(state));
    parts.strikes.replaceChildren(
      ...Array.from({ length: MAX_STRIKES }, (_, i) => node("i", i < state.strikes ? "fo-on" : "", "✖")),
    );
    parts.strikes.setAttribute("role", "img");
    parts.strikes.setAttribute("aria-label", `${state.strikes} of ${MAX_STRIKES} strikes`);
    this.slots.forEach((slot, i) => {
      const { text, points } = answers[i]!;
      const look = state.shown[i] ? "shown" : peek ? "peek" : "hidden";
      if (slot.dataset.look === look) return;
      slot.dataset.look = look;
      if (look === "hidden") slot.replaceChildren(node("span", "fo-number", String(i + 1)));
      else slot.replaceChildren(node("span", "fo-place", String(i + 1)), node("span", "fo-answer", text), node("b", "fo-points", String(points)));
      if (this.options.onAnswer) {
        slot.setAttribute("aria-label", look === "hidden" ? `Turn over answer ${i + 1}` : look === "peek" ? `Turn over ${text}, ${points} points` : `${text}, ${points} points`);
        (slot as HTMLButtonElement).disabled = look === "shown";
      }
    });
  }

  private winner(state: GameState, names: readonly [string, string]): void {
    const top = leader(state);
    const scores = node("div", "fo-top");
    scores.append(...names.map((name, team) => {
      const box = node("div", `fo-team fo-team--${team}${top === team ? " fo-team--up" : ""}`);
      box.append(node("span", "fo-team-name", name), node("b", "fo-team-score", String(state.scores[team as Team])));
      return box;
    }));
    this.fill(
      "fo-plain",
      node("div", "fo-trophy", top === null ? "🤝" : "🏆"),
      node("div", "fo-logo", top === null ? "IT'S A TIE!" : `${names[top]}, CHAMPIONS!`),
      scores,
    );
  }

  private lightningRun(run: Lightning, peek: boolean): void {
    const at = run.picks[run.player].length;
    const question = run.questions[at];
    this.clock = node("div", "fo-clock");
    const parts = [
      this.clock,
      node("p", "fo-dim", `Player ${run.player + 1}, question ${Math.min(at + 1, run.questions.length)} of ${run.questions.length}`),
      node("h1", "fo-question", question?.text ?? ""),
    ];
    if (question && this.options.onAnswer) {
      const picks = node("div", "fo-picks");
      picks.append(...question.answers.map((answer, i) => {
        const taken = isTaken(run, at, i);
        const button = node("button", `fo-pick${taken ? " fo-pick--taken" : ""}`, peek ? `${i + 1}. ${answer.text}` : String(i + 1));
        if (taken) button.append(node("small", "", "taken, try again"));
        button.type = "button";
        button.addEventListener("click", () => this.options.onAnswer?.(i));
        return button;
      }));
      parts.push(picks);
    }
    this.fill("fo-plain fo-lightning", ...parts);
  }

  private lightningResult(run: Lightning, team: Team, names: readonly [string, string]): void {
    const total = lightningTotal(run);
    const both = run.player === 1;
    const table = node("table", "fo-table");
    const head = node("tr");
    head.append(node("th", "", "Question"), node("th", "", "Player 1"), ...(both ? [node("th", "", "Player 2")] : []));
    table.append(head, ...run.questions.map((question, i) => {
      const row = node("tr");
      const cell = (player: 0 | 1) => {
        const pick = run.picks[player][i];
        const answer = pick === null || pick === undefined ? null : question.answers[pick]!;
        const box = node("td", answer ? "" : "fo-dim", answer ? `${answer.text} ` : "✖");
        if (answer) box.append(node("b", "", String(answer.points)));
        return box;
      };
      row.append(node("td", "fo-table-q", question.text), cell(0), ...(both ? [cell(1)] : []));
      return row;
    }));
    const won = total >= LIGHTNING_GOAL;
    this.fill(
      "fo-plain fo-lightning",
      node("div", "fo-logo", won ? `⚡ ${names[team]} DID IT! ⚡` : both ? "SO CLOSE!" : "⚡ PLAYER 1 ⚡"),
      table,
      node("p", "fo-big", `${total} of ${LIGHTNING_GOAL} points`),
    );
  }
}
