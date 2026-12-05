/**
 * Canvas HUD and CRT overlay.
 *
 * The HUD is drawn rather than DOM because it has to sit inside the letterboxed
 * playfield and stay pixel-consistent with the game. Interactive chrome (the
 * pause button, menus) stays in the DOM where it gets real tap targets.
 */

import type { GameModule, HudState } from "../core/game";
import type { Settings } from "../core/storage";
import type { View } from "../core/view";

const FONT_STACK = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export function drawHud(
  ctx: CanvasRenderingContext2D,
  view: View,
  score: number,
  hud: HudState,
  settings: Settings,
  module: GameModule | null,
  /** True while a rolling score is still counting up: it glows until it lands. */
  scoreClimbing = false,
): void {
  const top = view.insetTop + 14;
  const scale = settings.largeText ? 1.2 : 1;
  const labelSize = 9 * scale;
  const valueSize = 17 * scale;

  ctx.save();
  ctx.textBaseline = "top";

  // Score, top-left.
  ctx.font = `${labelSize}px ${FONT_STACK}`;
  ctx.fillStyle = "rgba(142,163,200,0.75)";
  ctx.textAlign = "left";
  ctx.fillText("SCORE", 14, top);

  ctx.font = `700 ${scoreClimbing ? valueSize * 1.12 : valueSize}px ${FONT_STACK}`;
  ctx.fillStyle = scoreClimbing ? "#ffc14d" : settings.highContrast ? "#ffffff" : "#e8f0ff";
  ctx.fillText(String(score).padStart(6, "0"), 14, top + labelSize + 4);

  // Progress, centred -- but nudged left of the 56px pause button.
  ctx.textAlign = "center";
  ctx.font = `${labelSize}px ${FONT_STACK}`;
  ctx.fillStyle = "rgba(142,163,200,0.75)";
  ctx.fillText(hud.progressLabel.toUpperCase(), view.w / 2 - 26, top);

  ctx.font = `700 ${valueSize}px ${FONT_STACK}`;
  ctx.fillStyle = settings.highContrast ? "#ffffff" : "#46e0ff";
  ctx.fillText(String(hud.progress), view.w / 2 - 26, top + labelSize + 4);

  // The best to beat, top right, just left of the pause button. Past it, the
  // score being played is the new best, and it says so in gold.
  if (hud.best !== undefined && hud.best > 0) {
    const passed = score > hud.best;
    const right = view.w - 76;
    ctx.textAlign = "right";
    ctx.font = `${passed ? "700 " : ""}${labelSize}px ${FONT_STACK}`;
    ctx.fillStyle = passed ? "#ffc14d" : "rgba(142,163,200,0.75)";
    ctx.fillText(passed ? "NEW BEST" : "BEST", right, top);
    ctx.font = `700 ${valueSize}px ${FONT_STACK}`;
    ctx.fillStyle = passed ? "#ffc14d" : settings.highContrast ? "#ffffff" : "#c9b8ff";
    ctx.fillText(String(passed ? score : hud.best), right, top + labelSize + 4);
  }

  // Lives, bottom-left. Each game can supply its own pip shape; falls back
  // to the ship glyph for games that don't (Starfighter never needs to know
  // this hook exists).
  const lifeY = view.h - view.insetBottom - 22;
  const icon = module?.drawLifeIcon?.bind(module) ?? drawShipLifeGlyph;
  for (let i = 0; i < hud.lives; i += 1) {
    ctx.save();
    ctx.translate(16 + i * 18, lifeY);
    icon(ctx, settings.highContrast);
    ctx.restore();
  }

  ctx.restore();
}

function drawShipLifeGlyph(
  ctx: CanvasRenderingContext2D,
  highContrast: boolean,
): void {
  ctx.fillStyle = highContrast ? "#ffffff" : "#46e0ff";
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
}

/**
 * Scanline + vignette pass. Regenerated only when the playfield resizes --
 * rebuilding ~200 lines every frame is a real cost on a mid-range phone.
 */
let crtCache: HTMLCanvasElement | null = null;
let crtCacheKey = "";

export function drawCrtOverlay(ctx: CanvasRenderingContext2D, view: View): void {
  // No size yet (see View.resize): nothing to overlay, and a vignette from a
  // NaN or zero size throws.
  if (!(view.w > 0 && view.h > 0 && Number.isFinite(view.w) && Number.isFinite(view.h))) return;
  const key = `${view.w}x${view.h}`;
  if (crtCacheKey !== key || !crtCache) {
    crtCache = buildCrtTexture(view.w, view.h);
    crtCacheKey = key;
  }
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.drawImage(crtCache, 0, 0, view.w, view.h);
  ctx.restore();
}

function buildCrtTexture(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  // 2x so the scanlines survive being scaled up on a high-DPI screen.
  canvas.width = Math.round(w * 2);
  canvas.height = Math.round(h * 2);
  const c = canvas.getContext("2d");
  if (!c) return canvas;

  c.scale(2, 2);
  c.fillStyle = "rgba(0, 0, 0, 0.22)";
  for (let y = 0; y < h; y += 3) {
    c.fillRect(0, y, w, 1);
  }

  const vignette = c.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.35,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.75,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.55)");
  c.fillStyle = vignette;
  c.fillRect(0, 0, w, h);

  return canvas;
}
