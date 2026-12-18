/**
 * The newcomer help: a row of games to try next. Who sees it, and which
 * games, is decided in core/welcome.ts. The home-screen offer that used to
 * sit beside it is in ui/install.ts, for every browser player.
 */

import type { GameModule } from "../core/game";

function el(tag: string, className = "", text = ""): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** A game's marquee art, small, at device resolution. */
function smallArt(game: GameModule, size: number): HTMLElement {
  if (game.iconImage) {
    const img = document.createElement("img");
    img.className = "try-art try-art--icon";
    img.src = game.iconImage;
    img.alt = "";
    img.setAttribute("aria-hidden", "true");
    return img;
  }
  const art = document.createElement("canvas");
  art.className = "try-art";
  art.setAttribute("aria-hidden", "true");
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  art.width = size * dpr;
  art.height = size * dpr;
  const ctx = art.getContext("2d");
  if (ctx) {
    ctx.scale(dpr, dpr);
    game.drawIcon(ctx, size);
  }
  return art;
}

/**
 * "TRY ANOTHER" and a button per suggested game, art and name. Small enough to
 * sit under PLAY AGAIN without pushing the other buttons off a phone.
 */
export function buildTryAnother(
  label: string,
  games: readonly GameModule[],
  onPick: (game: GameModule) => void,
): HTMLElement {
  const box = el("div", "try-another");
  box.append(el("p", "try-label", label));
  const row = el("div", "try-row");
  for (const game of games) {
    const button = el("button", "try-game");
    button.style.setProperty("--cabinet-accent", game.accent);
    button.setAttribute("aria-label", `Play ${game.title}. ${game.blurb}`);
    button.append(smallArt(game, 32), el("span", "try-name", game.title));
    button.addEventListener("click", () => onPick(game));
    row.append(button);
  }
  box.append(row);
  return box;
}
