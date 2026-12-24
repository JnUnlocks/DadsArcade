/**
 * The face-off's buzzers: the whole screen becomes two big buttons, one for
 * each team, and only the first slap counts. On a laptop it's Q and P.
 */

import { node } from "../../ui/party";
import type { Team } from "./rules";

export class Buzzers {
  readonly root = node("div", "fo-buzzers");
  private won = false;

  constructor(names: readonly [string, string], question: string, private readonly onBuzz: (team: Team) => void, onCancel: () => void) {
    const halves = names.map((name, i) => {
      const button = node("button", `fo-buzzer fo-team--${i}`);
      button.type = "button";
      button.append(node("i", "fo-dome"), node("b", "", name), node("kbd", "", i === 0 ? "Q" : "P"));
      button.setAttribute("aria-label", `${name} buzzer`);
      // The moment a hand lands, not when it lifts.
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        this.buzz(i as Team);
      });
      // A keyboard or a screen reader presses without a pointer.
      button.addEventListener("click", (event) => {
        if (event.detail === 0) this.buzz(i as Team);
      });
      return button;
    });
    const close = node("button", "pt-btn fo-small fo-buzz-close", "✕ Close");
    close.type = "button";
    close.addEventListener("click", onCancel);
    this.root.append(...halves, node("p", "fo-buzz-question", question), close);
  }

  buzz(team: Team): void {
    if (this.won) return;
    this.won = true;
    this.root.classList.add("fo-buzzed");
    this.root.children[team]!.classList.add("fo-first");
    this.onBuzz(team);
  }
}
