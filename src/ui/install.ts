/**
 * Putting the arcade on the home screen: the menu card, and the GET THE APP
 * screen with steps for this phone. Who sees the card, and when, is decided
 * in core/installNudge.ts; which steps, in core/welcome.ts (installKind).
 */

import type { InstallKind } from "../core/welcome";

function el(tag: string, className = "", text = ""): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

const SVG = "http://www.w3.org/2000/svg";

/** Apple's Share glyph: a box with an arrow out of the top. */
function shareGlyph(): SVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 20 24");
  svg.setAttribute("class", "install-glyph");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute(
    "d",
    "M10 2v13M5.5 6.5 10 2l4.5 4.5M7 10H4.5A1.5 1.5 0 0 0 3 11.5v9A1.5 1.5 0 0 0 4.5 22h11a1.5 1.5 0 0 0 1.5-1.5v-9a1.5 1.5 0 0 0-1.5-1.5H13",
  );
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.8");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}

/** A line of text with the Share glyph standing in for "[share]". */
function withGlyph(className: string, text: string): HTMLElement {
  const line = el("p", className);
  const [before, after] = text.split("[share]");
  line.append(before ?? "");
  if (after !== undefined) {
    const chip = el("span", "install-chip");
    chip.append(shareGlyph());
    line.append(chip, after);
  }
  return line;
}

// ----- The menu card -----

const CARD_COPY: Record<Exclude<InstallKind, "desktop">, { title: string; body: string }> = {
  "in-app": {
    title: "OPEN IN YOUR BROWSER",
    body: "You're playing inside another app, which forgets your streak and scores. Open the arcade in your phone's browser to keep them.",
  },
  prompt: {
    title: "PLAY IT AS AN APP",
    body: "Full screen, no address bar, and it plays with no signal. One tap to add.",
  },
  "android-menu": {
    title: "PLAY IT AS AN APP",
    body: "Full screen, no address bar, and it plays with no signal.",
  },
  "ios-safari": {
    title: "PLAY IT AS AN APP",
    body: "Full screen, no address bar, and it plays with no signal.",
  },
  "ios-other": {
    title: "PLAY IT AS AN APP",
    body: "Full screen, no address bar, and it plays with no signal.",
  },
};

/**
 * The menu's offer. Android with its own dialog gets ADD IT; everyone else
 * gets SHOW ME HOW. The ✕ closes it for a while (core/installNudge.ts).
 */
export function buildInstallCard(
  kind: Exclude<InstallKind, "desktop">,
  handlers: { onAdd: () => void; onHow: () => void; onClose: () => void },
): HTMLElement {
  const copy = CARD_COPY[kind];
  const card = el("div", "install-card");
  card.dataset.install = "card";
  card.setAttribute("role", "region");
  card.setAttribute("aria-label", copy.title);

  const close = el("button", "install-close", "✕");
  close.setAttribute("aria-label", "Close. It'll stay under GET THE APP at the bottom of the menu.");
  close.addEventListener("click", () => {
    card.remove();
    handlers.onClose();
  });

  card.append(close, el("p", "install-title", copy.title), el("p", "install-body", copy.body));
  const actions = el("div", "install-actions");
  if (kind === "prompt") {
    const add = el("button", "btn btn--primary", "ADD IT");
    add.addEventListener("click", handlers.onAdd);
    const how = el("button", "btn btn--quiet", "WHY?");
    how.addEventListener("click", handlers.onHow);
    actions.append(add, how);
  } else {
    const how = el("button", "btn btn--primary", "SHOW ME HOW");
    how.addEventListener("click", handlers.onHow);
    actions.append(how);
  }
  card.append(actions);
  return card;
}

// ----- The GET THE APP screen -----

interface Steps {
  readonly title: string;
  readonly steps: readonly string[];
}

/** What to tap, on this phone. "[share]" is drawn as the Share glyph. */
export function stepsFor(kind: InstallKind, ipad: boolean): Steps {
  switch (kind) {
    case "in-app":
      return {
        title: "OPEN IN YOUR BROWSER",
        steps: [
          "Tap ••• or the share button, at the top or bottom of this screen.",
          "Choose Open in browser (or Open in Safari, or Open in Chrome).",
          "In the browser, tap GET THE APP at the bottom of the menu.",
        ],
      };
    case "prompt":
      return {
        title: "GET THE APP",
        steps: [
          "Tap ADD IT below.",
          "Tap Install (or Add) in the box that pops up.",
          "Open Dad's Arcade from your home screen.",
        ],
      };
    case "desktop":
      return {
        title: "GET THE APP",
        steps: ["Click INSTALL below.", "Click Install in the box that pops up."],
      };
    case "android-menu":
      return {
        title: "GET THE APP",
        steps: [
          "Open your browser's menu: ⋮ in a top or bottom corner, or ☰.",
          "Choose Install app, or Add to Home screen.",
          "Tap Install (or Add), then open Dad's Arcade from your home screen.",
        ],
      };
    case "ios-safari":
      return {
        title: "GET THE APP",
        steps: [
          ipad
            ? "Tap the Share button [share] at the top of the screen."
            : "Tap the Share button [share] in the bar at the bottom. No Share button? Tap ••• first.",
          "Scroll down the list and tap Add to Home Screen.",
          "Tap Add, then open Dad's Arcade from your home screen.",
        ],
      };
    case "ios-other":
      return {
        title: "GET THE APP",
        steps: [
          "Tap the Share button [share] in the address bar. No Share button? Tap ••• first.",
          "Scroll down the list and tap Add to Home Screen.",
          "Tap Add, then open Dad's Arcade from your home screen.",
        ],
      };
  }
}

const WHY: readonly string[] = [
  "Full screen: no address bar over the top of the game.",
  "Plays with no signal, in the car or on a plane.",
  "One tap from your home screen, straight into the arcade.",
];

const WHY_IPHONE = "Daily streak reminders. On an iPhone they only work from the home screen.";

/**
 * On an iPhone the home-screen app keeps its own save, apart from the
 * browser's. Said plainly before anyone adds it, not discovered after.
 */
const IPHONE_SAVE_NOTE =
  "One thing to know: on an iPhone the app keeps its own save. Your streak and personal bests start fresh there. Scores already on the high-score boards stay where they are.";

export function buildInstallScreen(
  kind: InstallKind,
  ipad: boolean,
  handlers: { onAdd: () => void; onAdded: () => void; onBack: () => void },
): HTMLElement {
  const screen = el("div", "screen screen--install");
  screen.dataset.install = "help";
  const { title, steps } = stepsFor(kind, ipad);
  screen.append(el("h2", "", title));

  const body = el("div", "install-help");
  const ios = kind === "ios-safari" || kind === "ios-other";

  // The steps first: on a small phone they're what has to fit.
  if (kind === "in-app") {
    body.append(
      el(
        "p",
        "install-lead",
        "Apps like Facebook and Instagram open links in a browser of their own, which can't add to a home screen and forgets your streak and scores.",
      ),
    );
  }

  const list = el("ol", "install-steps");
  steps.forEach((step, i) => {
    const item = el("li", "install-step");
    item.append(el("span", "install-step-n", String(i + 1)), withGlyph("install-step-text", step));
    list.append(item);
  });
  body.append(list);

  if (ios) body.append(el("p", "install-note", IPHONE_SAVE_NOTE));

  if (kind !== "in-app") {
    body.append(el("p", "install-why-title", "WHY IT'S BETTER"));
    const why = el("ul", "install-why");
    for (const line of ios ? [...WHY, WHY_IPHONE] : WHY) why.append(el("li", "", line));
    body.append(why);
  }
  screen.append(body);

  if (kind === "prompt" || kind === "desktop") {
    const add = el("button", "btn btn--primary", kind === "desktop" ? "INSTALL" : "ADD IT");
    add.addEventListener("click", handlers.onAdd);
    screen.append(add);
  } else if (kind !== "in-app") {
    // Only Android says when it's done. Everywhere else the player tells us,
    // so the offer stops for a phone that already has it.
    const added = el("button", "btn", "I'VE ADDED IT");
    added.addEventListener("click", handlers.onAdded);
    screen.append(added);
  }

  const back = el("button", "btn btn--ghost", "BACK");
  back.addEventListener("click", handlers.onBack);
  screen.append(back);

  // On an iPhone the Share button is below the page, in Safari's own bar.
  if (kind === "ios-safari" && !ipad) {
    const hint = el("div", "install-pointer", "Safari's buttons are down here");
    hint.setAttribute("aria-hidden", "true");
    hint.append(el("span", "install-pointer-arrow", "↓"));
    screen.append(hint);
  }
  return screen;
}
