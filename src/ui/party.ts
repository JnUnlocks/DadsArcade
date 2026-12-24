/**
 * What the party cabinets share: a full-screen stage that scales from a phone
 * in a hand to a TV across the room, big buttons, and how to get a picture
 * onto the TV.
 *
 * The stage is DOM and fills the whole window, not the phone-shaped
 * playfield, because a tablet flat on the table and a mirrored TV are both
 * wide. Sizes inside it are in em, off one font size (party.css).
 */

import type { GameHost } from "../core/game";
import { isIos } from "../core/install";
import "./party.css";

export function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = "",
  text?: string,
): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  if (className) made.className = className;
  if (text !== undefined) made.textContent = text;
  return made;
}

export function bigButton(text: string, onTap: () => void, look = ""): HTMLButtonElement {
  const button = node("button", `pt-btn ${look}`.trim(), text);
  button.type = "button";
  button.addEventListener("click", (event) => {
    // The second half of a double tap, landing on a screen nobody has seen yet.
    // (detail is 0 for a keyboard or a screen reader, which don't bounce.)
    if (event.detail > 0 && performance.now() - sceneAt < SETTLE_MS) return;
    onTap();
  });
  return button;
}

const SETTLE_MS = 350;
let sceneAt = -Infinity;

/** The stage a party game builds its screens on. */
export function buildStage(className: string): HTMLDivElement {
  const stage = node("div", `pt-stage ${className}`);
  // Names and guesses are typed here; the arcade's game keys mustn't hear them.
  for (const type of ["keydown", "keyup"] as const) stage.addEventListener(type, (event) => event.stopPropagation());
  return stage;
}

/** One centered column, replacing whatever was on the stage. */
export function showScene(stage: HTMLElement, className: string, ...parts: (HTMLElement | null)[]): HTMLElement {
  const scene = node("section", `pt-scene ${className}`.trim());
  scene.append(...parts.filter((part): part is HTMLElement => part !== null));
  stage.replaceChildren(scene);
  sceneAt = performance.now();
  return scene;
}

/** A game's front page: its picture, with everything else under it, or beside it on a wide screen. */
export function showTitle(stage: HTMLElement, art: string, ...parts: (HTMLElement | null)[]): HTMLElement {
  const picture = node("img", "pt-art");
  picture.src = art;
  picture.alt = "";
  const body = node("div", "pt-body");
  body.append(...parts.filter((part): part is HTMLElement => part !== null));
  return showScene(stage, "pt-title", picture, body);
}

/**
 * On an iPhone, web sound normally obeys the silent switch, and a game that is
 * all music can't. "playback" is what a music app asks for (Safari 16.4 on);
 * anywhere else this does nothing.
 */
export function playThroughSilentSwitch(on: boolean): void {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  try {
    if (session) session.type = on ? "playback" : "auto";
  } catch {
    // Not allowed here: the switch wins, and the screen says to turn it up.
  }
}

/** A row of choices where one is lit. */
export function choiceRow<T>(
  label: string,
  choices: readonly { value: T; text: string }[],
  picked: T,
  onPick: (value: T) => void,
): HTMLElement {
  const row = node("div", "pt-choices");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", label);
  const buttons = choices.map(({ value, text }) => {
    const button = bigButton(text, () => {
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
      onPick(value);
    }, "pt-choice");
    button.setAttribute("aria-pressed", String(value === picked));
    return button;
  });
  row.append(...buttons);
  return row;
}

/** "PUT IT ON THE TV": a line that opens into the steps for this device. */
export function tvHelp(): HTMLElement {
  const box = node("details", "pt-tv");
  box.append(node("summary", "", "📺 Put it on the TV"));
  const steps = isIos()
    ? "Swipe down from the top right corner, tap Screen Mirroring (two rectangles), and pick your Apple TV or AirPlay TV."
    : "On an Android phone, swipe down and tap Cast, Screen Cast or Smart View. On a computer, use Cast in the browser menu, or an HDMI cable.";
  box.append(node("p", "", steps), node("p", "", "Then turn the device sideways to fill the screen."));
  return box;
}

/** Shown when a game that runs on music would be silent. */
export function soundWarning(host: GameHost): HTMLElement | null {
  if (!host.settings.muted && host.settings.music) return null;
  const button = bigButton("🔇 Music is off. Tap to turn it on", () => {
    host.updateSettings?.({ muted: false, music: true });
    button.remove();
  }, "pt-btn--warm");
  return button;
}

/** Best effort: a private window with no storage simply forgets. */
export function remember(key: string, value: unknown): void {
  try {
    localStorage.setItem(`hyperdrive.party.${key}`, JSON.stringify(value));
  } catch {
    // Nothing worth interrupting a party for.
  }
}

export function recallStrings(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(`hyperdrive.party.${key}`) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}
