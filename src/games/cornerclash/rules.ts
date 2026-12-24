/**
 * Corner Clash's little games, with no DOM: what each corner shows, what a
 * tap does, and who won. Everyone plays at once, so taps are taken in the
 * order they arrive and nothing waits for a turn.
 */

import type { Rng } from "../../core/rng.ts";

export interface Face {
  readonly big: string;
  readonly small?: string;
  readonly look?: "wait" | "go" | "out" | "done";
  /** Four things to choose between, instead of one big button. */
  readonly options?: readonly string[];
}

export interface Mini {
  readonly title: string;
  readonly how: string;
  readonly over: boolean;
  /** Everyone who earned a star. Empty when nobody did. */
  readonly winners: readonly number[];
  tick(dt: number): void;
  tap(player: number, option?: number): void;
  face(player: number): Face;
}

abstract class Base implements Mini {
  abstract readonly title: string;
  abstract readonly how: string;
  over = false;
  winners: number[] = [];
  protected t = 0;
  protected readonly players: number;
  protected readonly rng: Rng;
  constructor(players: number, rng: Rng) {
    this.players = players;
    this.rng = rng;
  }
  tick(dt: number): void {
    if (this.over) return;
    this.t += dt;
    this.step(dt);
  }
  protected abstract step(dt: number): void;
  abstract tap(player: number, option?: number): void;
  abstract face(player: number): Face;
  protected finish(winners: number[]): void {
    this.over = true;
    this.winners = winners;
  }
  protected each<T>(make: () => T): T[] {
    return Array.from({ length: this.players }, make);
  }
  protected all(): number[] {
    return Array.from({ length: this.players }, (_, i) => i);
  }
}

/** The closest to `target`, ties and all. Null entries never answered. */
export function closest(values: readonly (number | null)[], target: number): number[] {
  const gaps = values.map((value) => (value === null ? Infinity : Math.abs(value - target)));
  const best = Math.min(...gaps);
  return best === Infinity ? [] : gaps.flatMap((gap, i) => (gap === best ? [i] : []));
}

/** Wait for green. Too early and you're out of the round. */
export class GreenLight extends Base {
  readonly title = "GREEN LIGHT";
  readonly how = "Wait for green, then tap first!";
  private readonly goAt = this.rng.range(2, 5.5);
  private readonly out = this.each(() => false);
  private get green(): boolean {
    return this.t >= this.goAt;
  }
  protected step(): void {
    if (this.t > this.goAt + 4) this.finish([]);
  }
  tap(player: number): void {
    if (this.over || this.out[player]) return;
    if (this.green) this.finish([player]);
    else {
      this.out[player] = true;
      const left = this.all().filter((i) => !this.out[i]);
      // One careful player left: they win by keeping still.
      if (left.length === 1) this.finish(left);
    }
  }
  face(player: number): Face {
    if (this.out[player]) return { big: "✋", small: "Too soon!", look: "out" };
    return this.green ? { big: "TAP!", look: "go" } : { big: "WAIT…", look: "wait" };
  }
}

/** Most taps in five seconds. */
export class TapStorm extends Base {
  readonly title = "TAP STORM";
  readonly how = "Tap as fast as you can!";
  private readonly taps = this.each(() => 0);
  protected step(): void {
    if (this.t < 5) return;
    const most = Math.max(...this.taps);
    this.finish(most > 0 ? this.all().filter((i) => this.taps[i] === most) : []);
  }
  tap(player: number): void {
    if (!this.over) this.taps[player]! += 1;
  }
  face(player: number): Face {
    return { big: String(this.taps[player]), small: `${Math.max(0, Math.ceil(5 - this.t))}`, look: "go" };
  }
}

/** Count in your head and stop the hidden clock. */
export class SecretClock extends Base {
  readonly title = "SECRET CLOCK";
  readonly target = this.rng.int(5, 8);
  readonly how = `The clock hides. Tap at ${this.target} seconds!`;
  private readonly stopped: (number | null)[] = this.each(() => null);
  protected step(): void {
    if (this.t > this.target + 4 || this.stopped.every((time) => time !== null)) {
      this.finish(closest(this.stopped, this.target));
    }
  }
  tap(player: number): void {
    // The clock is still showing for the first two seconds: too soon to mean it.
    if (!this.over && this.t > 2 && this.stopped[player] === null) this.stopped[player] = this.t;
  }
  face(player: number): Face {
    const time = this.stopped[player] ?? null;
    if (time !== null) return this.over ? { big: time.toFixed(2), look: "done" } : { big: "🤫", small: "Locked in", look: "done" };
    if (this.over) return { big: "—", small: "No tap", look: "out" };
    return this.t < 2 ? { big: this.t.toFixed(1), look: "wait" } : { big: "?", small: `Tap at ${this.target}`, look: "go" };
  }
}

const CROWD = ["🎁", "⭐", "🍪", "🔔", "🧦", "🍬"] as const;

/** Count one thing in a crowd, then tap that many times. */
export class CrowdCount extends Base {
  readonly title = "HOW MANY?";
  readonly thing = this.rng.pick(CROWD);
  readonly how = `Count the ${this.thing}, then tap that many times!`;
  readonly count = this.rng.int(3, 7);
  private readonly taps = this.each(() => 0);
  private readonly crowd: string;
  private static readonly LOOK = 3.5;
  private static readonly ANSWER = 5;
  constructor(players: number, rng: Rng) {
    super(players, rng);
    const others = CROWD.filter((thing) => thing !== this.thing);
    const things = [...Array<string>(this.count).fill(this.thing), ...Array.from({ length: 5 }, () => rng.pick(others))];
    this.crowd = shuffle(things, rng).join(" ");
  }
  protected step(): void {
    if (this.t < CrowdCount.LOOK + CrowdCount.ANSWER) return;
    this.finish(closest(this.taps.map((n) => (n > 0 ? n : null)), this.count));
  }
  tap(player: number): void {
    if (!this.over && this.t >= CrowdCount.LOOK) this.taps[player]! += 1;
  }
  face(player: number): Face {
    if (this.over) return { big: String(this.taps[player]), small: `It was ${this.count} ${this.thing}`, look: "done" };
    if (this.t < CrowdCount.LOOK) return { big: this.crowd, look: "wait" };
    const left = Math.ceil(CrowdCount.LOOK + CrowdCount.ANSWER - this.t);
    return { big: String(this.taps[player]), small: `How many ${this.thing}? ${left}`, look: "go" };
  }
}

const TWINS = [["🎅", "🤶"], ["⛄", "☃️"], ["😀", "😃"], ["🐶", "🐻"], ["🍎", "🍒"], ["🌟", "⭐"], ["🦌", "🐂"], ["🐧", "🦉"]] as const;

/** Three the same and one that isn't. */
export class OddOneOut extends Base {
  readonly title = "ODD ONE OUT";
  readonly how = "Tap the one that's different!";
  private readonly odd = this.each(() => this.rng.int(0, 3));
  private readonly pair = this.rng.pick(TWINS);
  private readonly locked = this.each(() => 0);
  protected step(dt: number): void {
    for (let i = 0; i < this.players; i += 1) this.locked[i] = Math.max(0, this.locked[i]! - dt);
    if (this.t > 12) this.finish([]);
  }
  tap(player: number, option?: number): void {
    if (this.over || option === undefined || this.locked[player]! > 0) return;
    if (option === this.odd[player]) this.finish([player]);
    else this.locked[player] = 1.5;
  }
  face(player: number): Face {
    if (this.locked[player]! > 0) return { big: "🙈", small: "Oops! Wait…", look: "out" };
    return { big: "", options: [0, 1, 2, 3].map((i) => (i === this.odd[player] ? this.pair[1] : this.pair[0])), look: "go" };
  }
}

const PARADE = ["🎁", "🦌", "⛄", "🎄", "🍪", "🧝", "🔔", "🧦"] as const;

/** Pictures go by. Tap on Santa, and only on Santa. */
export class SantaSnap extends Base {
  readonly title = "SANTA SNAP";
  readonly how = "Pictures flash by. Tap only on 🎅!";
  private readonly out = this.each(() => false);
  private shown: string = this.rng.pick(PARADE);
  private left = 0.9;
  private until = this.rng.int(3, 8);
  protected step(dt: number): void {
    this.left -= dt;
    if (this.left > 0) return;
    if (this.t > 20) {
      this.finish([]);
      return;
    }
    this.left = 0.8;
    this.until -= 1;
    if (this.until <= 0) {
      this.shown = "🎅";
      this.left = 1;
      this.until = this.rng.int(3, 6);
    } else this.shown = this.rng.pick(PARADE.filter((thing) => thing !== this.shown));
  }
  tap(player: number): void {
    if (this.over || this.out[player]) return;
    if (this.shown === "🎅") {
      this.finish([player]);
      return;
    }
    this.out[player] = true;
    const left = this.all().filter((i) => !this.out[i]);
    if (left.length === 1) this.finish(left);
  }
  face(player: number): Face {
    return this.out[player] ? { big: "🙊", small: "Not Santa!", look: "out" } : { big: this.shown, look: "wait" };
  }
}

export const MINIS = [GreenLight, TapStorm, SecretClock, CrowdCount, OddOneOut, SantaSnap] as const;

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = rng.int(0, i);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Every game once before any comes round again, and never twice running. */
export class MiniDeck {
  private queue: (typeof MINIS)[number][] = [];
  private last: (typeof MINIS)[number] | null = null;
  private readonly rng: Rng;
  constructor(rng: Rng) {
    this.rng = rng;
  }
  next(players: number): Mini {
    if (this.queue.length === 0) {
      this.queue = shuffle(MINIS, this.rng);
      if (this.queue[0] === this.last) this.queue.push(this.queue.shift()!);
    }
    this.last = this.queue.shift()!;
    return new this.last(players, this.rng);
  }
}
