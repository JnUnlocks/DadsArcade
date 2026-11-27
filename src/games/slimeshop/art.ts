/**
 * The shop's painted art: the stall itself, and the six mix-ins.
 *
 * Everything else in the arcade is drawn with paths at runtime, and so was this
 * cabinet until Riley's birthday upgrade. The stall and the mix-ins were then
 * painted for it, and they're simply better than anything a path function
 * would give a slime shop, so the shop uses them.
 *
 * Both are tiny next to the rest of the bundle (about 300 KB together) and are
 * loaded lazily the first time the shop opens. Until they arrive every caller
 * falls back to what it drew before, so a slow connection gets the old shop
 * for a second rather than a blank one.
 */

import shopUrl from "./art/shop.webp";
import mixInsUrl from "./art/mixins.webp";
import { MIX_INS, type MixIn } from "./types";

/** Size of the painted stall, and where things sit on it, in its own pixels. */
export const SHOP_ART = {
  w: 1536,
  h: 1024,
  /** The glass counter's top surface, where the slime is set down. */
  counterY: 770,
  /** The sign's left and right edges, which a narrow screen should keep in view. */
  signLeft: 400,
  signRight: 1136,
} as const;

/** The mix-in strip: six square cells, in MIX_INS order. */
const CELL = 192;

let shop: HTMLImageElement | null = null;
let mixIns: HTMLImageElement | null = null;

function ready(img: HTMLImageElement | null): img is HTMLImageElement {
  return img !== null && img.complete && img.naturalWidth > 0;
}

/** Start loading both pictures. Safe to call more than once. */
export function loadShopArt(): void {
  if (typeof Image === "undefined") return;
  if (!shop) {
    shop = new Image();
    shop.decoding = "async";
    shop.src = shopUrl;
  }
  if (!mixIns) {
    mixIns = new Image();
    mixIns.decoding = "async";
    mixIns.src = mixInsUrl;
  }
}

/** The painted stall, or null while it's still on its way. */
export function shopImage(): HTMLImageElement | null {
  return ready(shop) ? shop : null;
}

/** URL of the mix-in strip, for CSS backgrounds on the counter's buttons. */
export const MIX_IN_STRIP_URL: string = mixInsUrl;

/** Where a mix-in's picture sits along the strip, as a CSS background-position. */
export function mixInBackgroundPosition(mixIn: MixIn): string {
  const index = MIX_INS.indexOf(mixIn);
  return `${(index / (MIX_INS.length - 1)) * 100}% 50%`;
}

/**
 * Draw one mix-in, centred on (x, y), `size` units across. Returns false if
 * the art hasn't loaded yet, so the caller can draw its own stand-in.
 */
export function drawMixInSprite(
  ctx: CanvasRenderingContext2D,
  mixIn: MixIn,
  x: number,
  y: number,
  size: number,
): boolean {
  if (!ready(mixIns)) return false;
  const index = MIX_INS.indexOf(mixIn);
  if (index < 0) return false;
  ctx.drawImage(mixIns, index * CELL, 0, CELL, CELL, x - size / 2, y - size / 2, size, size);
  return true;
}
