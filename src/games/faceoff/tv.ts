/**
 * The board in a window of its own, for a laptop: drag it to the TV and the
 * host's screen keeps the answers. The window is empty and this page draws
 * into it, so the two can't disagree and nothing goes over the network.
 *
 * An iPad has no second window to give, which is what the answer sheet is for.
 */

import { isIos } from "../../core/install";
import { node } from "../../ui/party";
import { Board } from "./board";
import { Digit } from "./digit";

export const canOpenTv = (): boolean => !isIos() && window.matchMedia("(any-pointer: fine)").matches;

export class TvWindow {
  readonly board = new Board();
  readonly digit = new Digit(true);
  private constructor(private readonly win: Window, private readonly onKey: (event: KeyboardEvent) => void, private readonly look: string) {
    this.mount();
  }

  /** Null when the browser blocked it. Call from inside a tap. */
  static open(onKey: (event: KeyboardEvent) => void, look: string): TvWindow | null {
    const win = window.open("", "faceoff-tv", "popup,width=1280,height=720");
    return win ? new TvWindow(win, onKey, look) : null;
  }

  get closed(): boolean {
    return this.win.closed;
  }

  close(): void {
    this.win.close();
  }

  /** Someone reloaded the window, or the browser swapped its empty page for another. */
  checkMounted(): void {
    if (!this.win.closed && (this.board.root.ownerDocument !== this.win.document || !this.board.root.isConnected)) this.mount();
  }

  private mount(): void {
    const doc = this.win.document;
    doc.title = "Family Face-Off: the TV board";
    doc.documentElement.lang = "en";
    doc.head.replaceChildren(
      ...[...document.querySelectorAll<HTMLElement>('style, link[rel="stylesheet"]')].map((sheet) => {
        const copy = doc.importNode(sheet, true);
        if (sheet instanceof HTMLLinkElement) (copy as HTMLLinkElement).href = sheet.href;
        return copy;
      }),
    );
    doc.head.append(Object.assign(doc.createElement("title"), { textContent: "Family Face-Off: the TV board" }));
    const ui = node("div");
    ui.id = "ui";
    const stage = node("div", `pt-stage fo-stage fo-tv ${this.look}`);
    const full = node("button", "pt-btn fo-full", "⛶ Drag this window to the TV, then tap here to fill it");
    full.type = "button";
    full.addEventListener("click", () => void doc.documentElement.requestFullscreen?.().catch(() => {}));
    const lights = node("div", "fo-lights");
    stage.append(lights, this.board.root, this.digit.root, full);
    ui.append(stage);
    doc.body.replaceChildren(ui);
    this.win.removeEventListener("keydown", this.onKey);
    this.win.addEventListener("keydown", this.onKey);
  }
}
