/**
 * Digit, from Fact Frenzy, in his star jacket: the host's sidekick. He stands
 * by the board, reacts to every answer, and says something about it on the TV.
 */

import { node } from "../../ui/party";
import champion from "../factfrenzy/art/digit-champion.webp";
import stand from "../factfrenzy/art/digit-jacket.webp";
import jump from "../factfrenzy/art/digit-jump-jacket.webp";
import rocket from "../factfrenzy/art/digit-rocket.webp";
import think from "../factfrenzy/art/digit-think-jacket.webp";
import thumbs from "../factfrenzy/art/digit-thumbs.webp";
import wave from "../factfrenzy/art/digit-wave.webp";

const POSES = { stand, jump, think, champion, rocket, thumbs, wave } as const;
export type Pose = keyof typeof POSES;

export function picture(pose: Pose, className = ""): HTMLImageElement {
  const image = node("img", `fo-digit ${className}`.trim());
  image.src = POSES[pose];
  image.alt = "";
  image.draggable = false;
  return image;
}

/** Fetched before the show, so a pose never flashes in late. */
export function warmUp(): void {
  for (const src of Object.values(POSES)) new Image().src = src;
}

const LINES = {
  good: ["Good answer!", "It's up there!", "Yes! Nice one!", "Look at that!", "You knew it!"],
  top: ["The TOP answer!", "Number one! Wow!", "Top of the board!"],
  miss: ["Ooh, not up there!", "Nope! Good try!", "The board says no!", "So close! Well, not really."],
  out: ["Three strikes! Uh-oh...", "That's three! Here comes the steal!"],
} as const;

export const line = (kind: keyof typeof LINES): string => LINES[kind][Math.floor(Math.random() * LINES[kind].length)]!;

export class Digit {
  readonly root = node("div", "fo-host");
  private readonly image = picture("stand");
  private readonly bubble = node("p", "fo-bubble");
  private resting: Pose = "stand";
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(talks: boolean) {
    this.root.append(this.image);
    if (talks) this.root.append(this.bubble);
  }

  /** How he stands while nothing is happening. */
  rest(pose: Pose): void {
    this.resting = pose;
    if (this.timer === undefined) this.show(pose);
  }

  react(pose: Pose, words: string): void {
    clearTimeout(this.timer);
    this.say(words);
    this.show(pose);
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.show(this.resting);
    }, 1800);
  }

  say(words: string): void {
    if (this.bubble.textContent === words) return;
    this.bubble.textContent = words;
    this.bubble.classList.remove("fo-pop");
    void this.bubble.offsetWidth;
    this.bubble.classList.add("fo-pop");
  }

  private show(pose: Pose): void {
    if (this.image.dataset.pose === pose) return;
    this.image.dataset.pose = pose;
    this.image.src = POSES[pose];
    this.image.classList.remove("fo-hop");
    void this.image.offsetWidth;
    this.image.classList.add("fo-hop");
  }
}
