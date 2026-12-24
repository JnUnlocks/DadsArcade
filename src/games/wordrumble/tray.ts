/** The tray on screen: cubes, the line through a word, and the shake. */

import { node } from "../../ui/party";
import { sizeOf, touching, type Board, type Size } from "./rules";

export const wordOf = (board: Board, path: readonly number[]): string => path.map((cube) => board[cube]).join("");

const SVG = "http://www.w3.org/2000/svg";
const LETTERS = "ABCDEFGHILMNOPRSTUWY";

export class TrayView {
  readonly root = node("div", "wr-tray");
  readonly size: Size;
  private readonly cubes: HTMLElement[];
  private readonly trail = document.createElementNS(SVG, "polyline");
  private turns = 0;

  /**
   * `flat`: lying on a table, so letters turn with the tray for whoever is
   * across it, and the ones that read as another upside down are underlined.
   */
  constructor(private readonly board: Board, private readonly flat: boolean) {
    this.size = sizeOf(board);
    this.root.style.setProperty("--n", String(this.size));
    this.root.setAttribute("role", "img");
    const rows = Array.from({ length: this.size }, (_, r) => board.slice(r * this.size, (r + 1) * this.size).join(" "));
    this.root.setAttribute("aria-label", `Letter tray. ${rows.join(". ").toUpperCase()}`);
    this.cubes = board.map((face) => {
      const cube = node("div", "wr-cube");
      cube.append(node("span", "", faceText(face)));
      if (flat && "mwnzu".includes(face)) cube.classList.add("wr-cube--under");
      return cube;
    });
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", `0 0 ${this.size} ${this.size}`);
    svg.append(this.trail);
    this.root.append(...this.cubes, svg);
  }

  turn(): void {
    this.turns += 1;
    this.root.style.setProperty("--turn", `${this.turns * 90}deg`);
    if (!this.flat) this.root.style.setProperty("--upright", `${this.turns * -90}deg`);
  }

  /** The cube under a point, or -1. A swipe needs its middle, so corners can be cut. */
  cubeAt(x: number, y: number, wholeCube: boolean): number {
    let nearest = -1;
    let gap = Infinity;
    let reach = 0;
    this.cubes.forEach((cube, i) => {
      const box = cube.getBoundingClientRect();
      const far = Math.hypot(x - box.left - box.width / 2, y - box.top - box.height / 2);
      if (far < gap) {
        gap = far;
        nearest = i;
        reach = box.width * (wholeCube ? 0.75 : 0.42);
      }
    });
    return gap <= reach ? nearest : -1;
  }

  light(path: readonly number[]): void {
    this.cubes.forEach((cube, i) => {
      cube.classList.toggle("wr-cube--on", path.includes(i));
      cube.classList.toggle("wr-cube--first", path[0] === i && path.length > 1);
    });
    this.trail.setAttribute("points", path.map((i) => `${(i % this.size) + 0.5},${Math.floor(i / this.size) + 0.5}`).join(" "));
  }

  cheer(path: readonly number[]): void {
    path.forEach((i, step) => {
      const face = this.cubes[i]!.firstElementChild!;
      face.animate([{ transform: "scale(1)" }, { transform: "scale(1.3)", color: "#0a8f4e" }, { transform: "scale(1)" }], { duration: 320, delay: step * 35 });
    });
  }

  /** Any way to spell `word` here, in the dictionary or not. */
  trace(word: string): number[] | null {
    const walk = (at: number, path: number[]): number[] | null => {
      if (at === word.length) return path;
      for (let i = 0; i < this.board.length; i += 1) {
        if (path.includes(i) || !word.startsWith(this.board[i]!, at)) continue;
        if (path.length && !touching(path.at(-1)!, i, this.size)) continue;
        const whole = walk(at + this.board[i]!.length, [...path, i]);
        if (whole) return whole;
      }
      return null;
    };
    return word ? walk(0, []) : null;
  }

  /** The tray flips over, the cubes fly up, tumble and drop into new places. */
  shake(seconds: number, still: boolean): void {
    const duration = seconds * 1000;
    if (still) {
      this.root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duration / 2 });
      return;
    }
    this.root.animate(
      [
        { transform: "perspective(900px) rotateX(0) rotate(0) scale(0.92)" },
        { transform: "perspective(900px) rotateX(180deg) rotate(-7deg) scale(0.72)", offset: 0.3 },
        { transform: "perspective(900px) rotateX(360deg) rotate(6deg) scale(0.86)", offset: 0.55 },
        { transform: "perspective(900px) rotateX(360deg) rotate(-4deg) scale(0.94)", offset: 0.72 },
        { transform: "perspective(900px) rotateX(360deg) rotate(0) scale(1)" },
      ],
      { duration, easing: "ease-in-out" },
    );
    const spread = (): number => (Math.random() - 0.5) * 230;
    const spin = (): number => Math.round((Math.random() - 0.5) * 4) * 180;
    this.cubes.forEach((cube, i) => {
      const land = 0.78 + (i / this.cubes.length) * 0.2;
      cube.animate(
        [
          { transform: "none" },
          { transform: `translate(${spread()}%, ${spread()}%) rotate(${spin()}deg) scale(0.8)`, offset: 0.25 },
          { transform: `translate(${spread()}%, ${spread()}%) rotate(${spin()}deg) scale(1.15)`, offset: 0.5 },
          { transform: "translate(0, -22%) rotate(0) scale(1.12)", offset: land - 0.06 },
          { transform: "none", offset: land },
          { transform: "none" },
        ],
        { duration },
      );
      // The letters are a blur until each cube lands on its own.
      const face = cube.firstElementChild!;
      const started = performance.now();
      const spinning = window.setInterval(() => {
        const landed = performance.now() - started >= duration * (land - 0.1);
        face.textContent = landed ? faceText(this.board[i]!) : LETTERS[Math.floor(Math.random() * LETTERS.length)]!;
        if (landed) window.clearInterval(spinning);
      }, 70);
    });
  }
}

const faceText = (face: string): string => face[0]!.toUpperCase() + face.slice(1);
