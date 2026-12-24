/**
 * What the room looks at: the scores, the pictures in their marquee, the
 * clock and the answer. The host's screen has one, and on a laptop the TV
 * window has another. Neither shows an answer before it's called.
 */

import { node } from "../../ui/party";
import { confetti } from "../faceoff/confetti";
import { picture } from "../faceoff/digit";
import { champions, type TeamLook } from "./teams";

export interface Shown {
  readonly phase: "guess" | "answer" | "end";
  readonly teams: readonly TeamLook[];
  readonly scores: readonly number[];
  readonly emoji: string;
  readonly answer: string;
  readonly hint: string;
  readonly number: number;
  readonly of: number;
}

/** How many pictures there are to fit across. An old browser over-counts, which only makes them smaller. */
function pictureCount(emoji: string): number {
  return typeof Intl.Segmenter === "function" ? [...new Intl.Segmenter().segment(emoji)].length : [...emoji].length;
}

export class PartyBoard {
  readonly root = node("div", "fo-board");
  private bar: HTMLElement | null = null;
  private clock: HTMLElement | null = null;
  private built = "";
  private scores: readonly number[] = [];

  show(now: Shown): void {
    const key = `${now.phase === "end" ? "end" : "play"} ${now.number} ${now.teams.map((team) => team.name).join("|")}`;
    if (key !== this.built) {
      if (now.phase === "end") this.end(now);
      else this.puzzle(now);
      this.built = key;
    }
    if (now.phase !== "end") this.patch(now);
    this.scores = now.scores;
  }

  /** The start of a game: nothing carries over from the last one. */
  reset(): void {
    this.built = "";
    this.scores = [];
  }

  setClock(left: number, of: number): void {
    if (!this.bar || !this.clock) return;
    this.bar.style.transform = `scaleX(${Math.max(0, left / of)})`;
    const text = String(Math.max(0, Math.ceil(left)));
    if (this.clock.textContent !== text) this.clock.textContent = text;
    this.root.classList.toggle("ep-low", left <= 10);
  }

  celebrate(pieces: number): void {
    confetti(this.root, pieces);
  }

  private teams({ teams, scores }: Shown, up: (team: number) => boolean): HTMLElement {
    const row = node("div", "fo-top ep-teams");
    row.append(...teams.map((team, i) => {
      const box = node("div", `fo-team${up(i) ? " fo-team--up" : ""}`);
      box.style.setProperty("--team", team.color);
      box.append(node("span", "fo-team-name", `${team.emoji} ${team.name}`), node("b", "fo-team-score", String(scores[i])));
      return box;
    }));
    return row;
  }

  private puzzle(now: Shown): void {
    const pictures = node("div", "ep-emoji", now.emoji);
    pictures.style.setProperty("--n", String(pictureCount(now.emoji)));
    this.clock = node("b", "ep-clock");
    const count = node("p", "ep-count", now.number === now.of ? "THE LAST PUZZLE!" : `PUZZLE ${now.number} OF ${now.of}`);
    const head = node("div", "ep-head");
    head.append(count, this.clock);
    const panel = node("div", "fo-panel");
    panel.append(head, pictures, node("p", "ep-words", "\u00a0"));
    const frame = node("div", "fo-frame");
    frame.append(panel);
    const track = node("div", "pt-bar");
    this.bar = node("i");
    track.append(this.bar);
    this.root.className = "fo-board fo-round";
    this.root.replaceChildren(this.teams(now, () => false), frame, track);
  }

  private patch(now: Shown): void {
    const open = now.phase === "answer";
    this.root.classList.toggle("ep-open", open);
    const words = this.root.querySelector<HTMLElement>(".ep-words")!;
    const text = open ? now.answer : now.hint || "\u00a0";
    if (words.textContent !== text) {
      words.textContent = text;
      words.className = `ep-words ${open ? "ep-answer" : "ep-hint"} fo-pop`;
    }
    this.root.querySelectorAll<HTMLElement>(".fo-team").forEach((box, i) => {
      const score = box.querySelector<HTMLElement>(".fo-team-score")!;
      const gained = now.scores[i]! > (this.scores[i] ?? 0);
      score.textContent = String(now.scores[i]);
      if (gained) {
        score.classList.remove("fo-bump");
        void score.offsetWidth;
        score.classList.add("fo-bump");
      }
      const leading = Math.max(...now.scores);
      box.classList.toggle("fo-team--up", leading > 0 && now.scores[i] === leading);
    });
  }

  private end(now: Shown): void {
    const top = champions(now.scores);
    const title = top.length === 0 ? "THE EMOJIS WIN!" : top.length > 1 ? "IT'S A TIE!" : now.teams[top[0]!]!.name;
    const ribbon = top.length === 0 ? "🤯 Nobody got one. Rematch?" : top.length > 1 ? top.map((team) => now.teams[team]!.name).join(" + ") : "🏆 EMOJI CHAMPIONS 🏆";
    this.bar = this.clock = null;
    this.root.className = "fo-board fo-plain";
    this.root.replaceChildren(
      picture(top.length === 1 ? "champion" : top.length === 0 ? "think" : "thumbs", "fo-digit--big"),
      node("div", "fo-logo", title),
      node("p", "fo-ribbon", ribbon),
      this.teams(now, (team) => top.includes(team)),
    );
  }
}
