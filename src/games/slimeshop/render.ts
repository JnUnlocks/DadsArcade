/**
 * The slime-shop art. The stall and the mix-ins are painted (see art.ts); the
 * slime itself, the customers and the tickets are drawn as paths at runtime
 * like the rest of the arcade.
 *
 * Two art problems worth explaining, because both drove real decisions:
 *
 * 1. The shop has to live inside a neon CRT cabinet. A pastel toy aesthetic
 *    dropped onto a #05070f background with scanlines over it looks washed out
 *    and slightly broken. So the shop is a *late-night neon slime counter*:
 *    dark room, glowing signage, and candy colours that pop against it. The
 *    painted stall Riley got for her birthday is that same idea, done properly.
 *
 * 2. The blob is the entire point of the genre. A static circle filled with
 *    the mixed colour would technically show the answer and feel like nothing.
 *    So it's a ring of spring-loaded points that breathes at rest and rings
 *    when poked, plus a *pull*: drag and the slime stretches out toward your
 *    finger, thinning in the middle the way real slime does, and stays there
 *    while you hold it. Let go and the pull itself is a spring, so it snaps
 *    back past round and jiggles before settling. Everything inside the slime
 *    -- glitter, beads, bubbles, charms -- goes through the same stretch, so
 *    it looks like one substance rather than stickers on a balloon.
 */

import { shift, toCss, type Rgb } from "./color";
import { drawMixInSprite, shopImage, SHOP_ART } from "./art";
import {
  TEXTURE_FEEL,
  type Magic,
  type MixIn,
  type Texture,
} from "./types";

/** Number of points around the blob's rim. */
const RIM_POINTS = 36;

/** How far the slime can be pulled out, as a multiple of its radius. */
const MAX_STRETCH = 1.0;

/** Air bubbles trapped in the slime, popped by stretching it. */
const BUBBLES = 8;

export const SHOP_PALETTE = {
  wall: "#120b1f",
  wallGlow: "#2a1247",
  counter: "#1d1030",
  counterEdge: "#ff5fae",
  neon: "#ff5fae",
  neonCool: "#54e0ff",
  ticket: "#f6f0ff",
  ticketInk: "#2a1a3d",
  dim: "rgba(198,178,224,0.75)",
} as const;

const NO_MAGIC: ReadonlySet<Magic> = new Set<Magic>();

const BEAD_COLOURS = ["#ffb3d1", "#b9e6ff", "#fff3a3", "#d9c2ff", "#bff5d8", "#ffffff"];
const GLITTER_COLOURS = ["#ffffff", "#ffe6a8", "#ff9be0", "#9ef3ff", "#d6b3ff"];
const SPRINKLE_COLOURS = ["#ff5fae", "#54e0ff", "#ffd84d", "#7dff8a", "#c58cff", "#ffffff", "#ff8a4d"];

interface Point {
  x: number;
  y: number;
}

interface Bubble {
  /** Position in the resting blob, as a fraction of the radius. */
  u: number;
  v: number;
  /** Size as a fraction of the radius. */
  r: number;
  alive: boolean;
  /** Seconds until a popped bubble is replaced. */
  respawn: number;
}

function newBubble(): Bubble {
  const a = Math.random() * Math.PI * 2;
  const d = Math.sqrt(Math.random()) * 0.66;
  return {
    u: Math.cos(a) * d,
    v: Math.sin(a) * d * 0.9,
    r: 0.035 + Math.random() * 0.05,
    alive: true,
    respawn: 0,
  };
}

/**
 * A blob of slime with spring-loaded edges and a stretch.
 *
 * Each rim point owns a radial offset and a velocity, pulled back toward rest
 * by a spring whose stiffness and damping come from the texture. That covers
 * the idle breathing, the squash when you pour or stir, and the ring after a
 * poke -- "fluffy jiggles more than butter" falls out of the constants. The
 * stretch is a second spring on top: a pull vector the finger sets directly
 * while it's down, which springs (and overshoots) back to nothing on release.
 */
export class SlimeBlob {
  private readonly offsets = new Float32Array(RIM_POINTS);
  private readonly velocities = new Float32Array(RIM_POINTS);
  private phase = Math.random() * Math.PI * 2;

  /** Current stretch, in virtual units, and its velocity once let go. */
  private pullX = 0;
  private pullY = 0;
  private pullVX = 0;
  private pullVY = 0;
  /** Whether a finger is stretching it right now. */
  private holding = false;

  /** Radius at the last draw. The stretch is capped relative to it. */
  private lastRadius = 90;
  /** How far from its centre the slime may reach before leaving the screen. */
  private reach = Infinity;
  private bubbles: Bubble[] = [];

  /**
   * Maps a point of the resting blob (as an offset from its centre) to where
   * it's drawn after the stretch. Set on every draw, so a popped bubble can be
   * placed where the player actually saw it.
   */
  private deformer: ((x: number, y: number) => Point) | null = null;

  constructor() {
    this.seedBubbles();
  }

  private seedBubbles(): void {
    this.bubbles = [];
    for (let i = 0; i < BUBBLES; i += 1) this.bubbles.push(newBubble());
  }

  /** Reset to a calm sphere -- used when the bowl is emptied. */
  reset(): void {
    this.offsets.fill(0);
    this.velocities.fill(0);
    this.pullX = 0;
    this.pullY = 0;
    this.pullVX = 0;
    this.pullVY = 0;
    this.holding = false;
    this.seedBubbles();
  }

  /**
   * Drag the slime. Deltas are relative (the arcade's input never reports an
   * absolute position), which suits this perfectly: dragging anywhere on the
   * screen stretches the blob, so a thumb never has to cover the thing it's
   * squishing.
   */
  pull(dx: number, dy: number, texture: Texture): void {
    const feel = TEXTURE_FEEL[texture];
    this.holding = true;
    this.pullVX = 0;
    this.pullVY = 0;

    let px = this.pullX + dx * feel.stretch;
    let py = this.pullY + dy * feel.stretch;
    // Butter is meant to resist, so it doesn't reach as far either.
    const max = this.maxPull() * Math.min(1, feel.stretch);
    const mag = Math.hypot(px, py);
    if (mag > max) {
      px *= max / mag;
      py *= max / mag;
    }
    this.pullX = px;
    this.pullY = py;

    // A ripple through the rim in the direction of motion, so even a pull
    // that's already at full stretch still feels alive under the finger.
    const angle = Math.atan2(dy, dx);
    const strength = Math.hypot(dx, dy) * feel.stretch;
    for (let i = 0; i < RIM_POINTS; i += 1) {
      const a = (i / RIM_POINTS) * Math.PI * 2;
      this.velocities[i]! += Math.cos(a - angle) * strength * 1.4;
    }
  }

  /**
   * Let go. Returns how stretched it was at that moment (0..1), so the game
   * can make a big snap-back sound like one. Safe to call every frame the
   * finger is up: only the first call after a pull reports anything.
   */
  release(): number {
    if (!this.holding) return 0;
    this.holding = false;
    return this.stretch();
  }

  /** How stretched the slime is right now, 0 (round) to 1 (all the way). */
  stretch(): number {
    const max = this.maxPull();
    return max > 0 ? clamp(Math.hypot(this.pullX, this.pullY) / max, 0, 1) : 0;
  }

  /**
   * Tell the slime how far it can reach from its centre, so a full stretch
   * ends at the edge of the screen rather than past it. The tip of a pull
   * sits about one radius plus the pull from the centre.
   */
  setReach(units: number): void {
    this.reach = units;
  }

  private maxPull(): number {
    const r = this.lastRadius;
    return Math.min(r * MAX_STRETCH, Math.max(r * 0.5, this.reach - r));
  }

  /** Squash from the inside -- a stir, a poured bottle, a served order. */
  splash(strength: number): void {
    for (let i = 0; i < RIM_POINTS; i += 1) {
      this.velocities[i]! += (Math.random() * 2 - 1) * strength;
    }
  }

  /**
   * Pop one of the trapped air bubbles, if there's one left. Returns where it
   * was on screen, for the sparkle, or null if there was nothing to pop.
   * Popped bubbles come back after a few seconds, so there's always more.
   */
  popBubble(): Point | null {
    const alive = this.bubbles.filter((b) => b.alive);
    if (alive.length === 0) return null;
    const bubble = alive[Math.floor(Math.random() * alive.length)]!;
    bubble.alive = false;
    bubble.respawn = 1.5 + Math.random() * 2.5;
    this.splash(4);
    if (!this.deformer) return null;
    return this.deformer(bubble.u * this.lastRadius, bubble.v * this.lastRadius);
  }

  /**
   * `held` is whether the player's finger is still down right now, distinct
   * from whether it moved *this* frame. A finger that stops moving but stays
   * down leaves the slime stretched -- the difference between a toy you can
   * hold in a pulled shape and one that recoils out of your hand the instant
   * you pause. Only an actual release lets the stretch spring back.
   */
  update(dt: number, texture: Texture, held: boolean): void {
    const feel = TEXTURE_FEEL[texture];
    this.phase += dt * 1.7;

    // Clamp the step: a backgrounded tab can hand us a huge dt, and an
    // explicit spring integrated over 400ms goes unstable and turns the blob
    // inside out.
    const step = Math.min(dt, 1 / 30);

    for (let i = 0; i < RIM_POINTS; i += 1) {
      const offset = this.offsets[i]!;
      const velocity = this.velocities[i]!;
      const accel = -feel.stiffness * offset - feel.damping * velocity;
      const nextVelocity = velocity + accel * step;
      this.offsets[i] = clamp(offset + nextVelocity * step, -24, 24);
      this.velocities[i] = nextVelocity;
    }

    if (!held || !this.holding) {
      // Snap back as a spring rather than easing out, so it overshoots past
      // round and wobbles -- the most satisfying half-second in the game.
      const k = feel.stiffness * 1.6;
      const c = feel.damping * 0.8;
      this.pullVX += (-k * this.pullX - c * this.pullVX) * step;
      this.pullVY += (-k * this.pullY - c * this.pullVY) * step;
      this.pullX += this.pullVX * step;
      this.pullY += this.pullVY * step;
      if (Math.hypot(this.pullX, this.pullY) < 0.05 && Math.hypot(this.pullVX, this.pullVY) < 0.5) {
        this.pullX = 0;
        this.pullY = 0;
        this.pullVX = 0;
        this.pullVY = 0;
      }
    }

    for (let i = 0; i < this.bubbles.length; i += 1) {
      const b = this.bubbles[i]!;
      if (b.alive) continue;
      b.respawn -= dt;
      if (b.respawn <= 0) this.bubbles[i] = newBubble();
    }
  }

  /**
   * Draw the blob. `seed` keeps glitter and beads pinned in place between
   * frames -- re-randomising them every frame reads as television static
   * rather than as sparkle.
   */
  render(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    colour: Rgb,
    texture: Texture,
    mixIns: ReadonlySet<MixIn>,
    seed: number,
    reducedMotion: boolean,
    /**
     * Overall opacity, multiplied into every layer. A caller cannot simply set
     * ctx.globalAlpha before calling: canvas alpha is absolute, so the first
     * assignment in here would discard it.
     */
    alphaScale = 1,
    magic: ReadonlySet<Magic> = NO_MAGIC,
  ): void {
    if (!(radius > 0)) return;
    this.lastRadius = radius;
    const feel = TEXTURE_FEEL[texture];
    const t = this.phase;

    // ----- The stretch, as a mapping from the resting blob -----
    const px = this.pullX;
    const py = this.pullY;
    const m = Math.hypot(px, py);
    const nx = m > 0.01 ? px / m : 1;
    const ny = m > 0.01 ? py / m : 0;
    // Thinner across the middle the further it's pulled: slime doesn't make
    // more of itself when you stretch it.
    const thin = 1 / (1 + (m / radius) * 0.42);
    const ox = cx + px * 0.2;
    const oy = cy + py * 0.2;
    const deform = (lx: number, ly: number): Point => {
      if (m < 0.5) return { x: cx + lx, y: cy + ly };
      const along = lx * nx + ly * ny;
      const qx = lx - along * nx;
      const qy = ly - along * ny;
      // Only the side facing the pull reaches out, and the far edge of it
      // most of all, which is what turns a ball into a pulled-out lobe.
      const reach = along > 0 ? m * Math.pow(along / radius, 2.2) * 0.8 : 0;
      const a = along + reach;
      return { x: ox + nx * a + qx * thin, y: oy + ny * a + qy * thin };
    };
    this.deformer = deform;

    const breathe = reducedMotion ? 0 : Math.sin(t) * 1.4;
    const points: Point[] = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < RIM_POINTS; i += 1) {
      const a = (i / RIM_POINTS) * Math.PI * 2;
      // A second, slower sine at a different frequency keeps the idle wobble
      // from looking like a pulsing circle.
      const idle = reducedMotion ? 0 : breathe + Math.sin(t * 0.7 + i * 0.9) * 1.1;
      const r = radius + this.offsets[i]! + idle;
      const p = deform(Math.cos(a) * r, Math.sin(a) * r * 0.92);
      points.push(p);
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const centre = deform(0, 0);
    const span = Math.max(maxX - minX, maxY - minY) / 2;

    ctx.save();

    // ----- On the counter: a coloured reflection in the glass, and a shadow -----
    this.drawGround(ctx, (minX + maxX) / 2, cy + radius * 0.86, (maxX - minX) / 2, colour, alphaScale);

    // ----- Glow -----
    if (magic.has("glow")) {
      const pulse = reducedMotion ? 1 : 0.85 + 0.15 * Math.sin(t * 2.4);
      const scale = Math.abs(ctx.getTransform().a) || 1;
      ctx.save();
      ctx.shadowColor = toCss(shift(colour, 0.45));
      ctx.shadowBlur = radius * 0.5 * pulse * scale;
      ctx.globalAlpha = 0.95 * alphaScale;
      ctx.fillStyle = toCss(colour);
      traceBlob(ctx, points, 0);
      ctx.fill();
      ctx.restore();
    }

    // Cloud slime gets a soft halo so it reads as matte and airy.
    if (texture === "cloud") {
      ctx.globalAlpha = 0.22 * alphaScale;
      ctx.fillStyle = toCss(shift(colour, 0.25));
      traceBlob(ctx, points, 5);
      ctx.fill();
    }

    // ----- Body: lit from the upper left, so it reads as a round, wet volume -----
    const light = deform(-radius * 0.35, -radius * 0.45);
    const body = ctx.createRadialGradient(
      light.x,
      light.y,
      radius * 0.08,
      centre.x,
      centre.y,
      Math.max(radius, span) * 1.15,
    );
    body.addColorStop(0, toCss(shift(colour, texture === "clear" ? 0.5 : 0.36)));
    body.addColorStop(0.5, toCss(colour));
    body.addColorStop(1, toCss(shift(colour, -0.4)));
    ctx.globalAlpha = feel.alpha * alphaScale;
    ctx.fillStyle = body;
    traceBlob(ctx, points, 0);
    ctx.fill();

    // ----- Everything inside, clipped to the slime and stretched with it -----
    ctx.save();
    traceBlob(ctx, points, 0);
    ctx.clip();
    if (magic.has("rainbow")) this.drawRainbow(ctx, deform, radius, alphaScale, reducedMotion);
    this.drawContents(ctx, deform, radius, mixIns, magic, seed, texture, alphaScale, reducedMotion);
    if (magic.has("holo")) this.drawHolo(ctx, centre, span, minX, minY, maxX, maxY, alphaScale, reducedMotion);
    // A little shade along the bottom, inside the edge, for weight.
    const shade = ctx.createLinearGradient(0, minY, 0, maxY);
    shade.addColorStop(0, "rgba(20,0,30,0)");
    shade.addColorStop(0.62, "rgba(20,0,30,0)");
    shade.addColorStop(1, "rgba(20,0,30,0.3)");
    ctx.globalAlpha = alphaScale;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = shade;
    ctx.fillRect(minX - 2, minY - 2, maxX - minX + 4, maxY - minY + 4);
    ctx.restore();

    // Charms ride on top, unclipped, so one near the edge isn't cut in half.
    this.drawCharms(ctx, deform, radius, mixIns, seed, alphaScale, reducedMotion);

    // ----- Rim -----
    ctx.globalAlpha = feel.alpha * 0.9 * alphaScale;
    ctx.strokeStyle = toCss(shift(colour, -0.35), 0.85);
    ctx.lineWidth = 1.8;
    traceBlob(ctx, points, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;

    this.drawGloss(ctx, deform, radius, thin, colour, feel.gloss * alphaScale);

    ctx.restore();
  }

  private drawGround(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    halfWidth: number,
    colour: Rgb,
    alphaScale: number,
  ): void {
    const w = Math.max(halfWidth, 20);
    // The counter is glass, so the slime's colour shows in it.
    ctx.save();
    ctx.translate(x, baseY + w * 0.12);
    ctx.scale(1, 0.26);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 1.25);
    glow.addColorStop(0, toCss(shift(colour, 0.2), 0.42 * alphaScale));
    glow.addColorStop(1, toCss(colour, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(-w * 1.3, -w * 1.3, w * 2.6, w * 2.6);
    ctx.restore();

    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(1, 0.2);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.95);
    shadow.addColorStop(0, `rgba(10,0,20,${0.55 * alphaScale})`);
    shadow.addColorStop(1, "rgba(10,0,20,0)");
    ctx.fillStyle = shadow;
    ctx.fillRect(-w, -w, w * 2, w * 2);
    ctx.restore();
  }

  private drawGloss(
    ctx: CanvasRenderingContext2D,
    deform: (x: number, y: number) => Point,
    radius: number,
    thin: number,
    colour: Rgb,
    strength: number,
  ): void {
    if (strength <= 0) return;
    const tint = toCss(shift(colour, 0.8));
    ctx.save();

    const main = deform(-radius * 0.3, -radius * 0.42);
    ctx.globalAlpha = strength * 0.75;
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.ellipse(main.x, main.y, radius * 0.3 * thin, radius * 0.16 * thin, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // A second, tighter catchlight. One highlight looks like a smudge; two
    // at different sizes is what makes a surface look wet.
    const spot = deform(-radius * 0.46, -radius * 0.28);
    ctx.globalAlpha = strength;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(spot.x, spot.y, radius * 0.09 * thin, radius * 0.055 * thin, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // And a long shine along the upper-left edge, which follows the stretch.
    ctx.globalAlpha = strength * 0.55;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(1.5, radius * 0.045);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i <= 10; i += 1) {
      const a = Math.PI * (1.08 + (i / 10) * 0.32);
      const p = deform(Math.cos(a) * radius * 0.8, Math.sin(a) * radius * 0.74);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawContents(
    ctx: CanvasRenderingContext2D,
    deform: (x: number, y: number) => Point,
    radius: number,
    mixIns: ReadonlySet<MixIn>,
    magic: ReadonlySet<Magic>,
    seed: number,
    texture: Texture,
    alphaScale: number,
    reducedMotion: boolean,
  ): void {
    const rand = makeScatter(seed);
    const inside = (i: number, spread = 0.72): Point => {
      const a = rand(i * 2) * Math.PI * 2;
      const d = Math.sqrt(rand(i * 2 + 1)) * radius * spread;
      return deform(Math.cos(a) * d, Math.sin(a) * d * 0.9);
    };
    const unit = radius / 92;

    ctx.save();
    ctx.globalCompositeOperation = "source-over";

    // Air bubbles: faint in most slimes, the star of a clear one.
    const bubbleAlpha = (texture === "clear" ? 0.6 : 0.3) * alphaScale;
    ctx.lineWidth = 1;
    for (const b of this.bubbles) {
      if (!b.alive) continue;
      const p = deform(b.u * radius, b.v * radius);
      const r = b.r * radius;
      ctx.globalAlpha = bubbleAlpha;
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fill();
      ctx.globalAlpha = bubbleAlpha * 1.4;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(p.x - r * 0.35, p.y - r * 0.35, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    if (mixIns.has("beads")) {
      // Pastel foam beads, every colour at once, like the jar on the shelf.
      for (let i = 0; i < 34; i += 1) {
        const p = inside(i + 40, 0.8);
        const r = 2.6 * unit;
        ctx.globalAlpha = 0.95 * alphaScale;
        ctx.fillStyle = BEAD_COLOURS[i % BEAD_COLOURS.length]!;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.7 * alphaScale;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(p.x - r * 0.35, p.y - r * 0.35, r * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (mixIns.has("boba")) {
      // Glossy grape pearls.
      for (let i = 0; i < 11; i += 1) {
        const p = inside(i + 90, 0.66);
        const r = 4.6 * unit;
        ctx.globalAlpha = 0.9 * alphaScale;
        ctx.fillStyle = "#7a2bb0";
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(190,120,255,0.55)";
        ctx.beginPath();
        ctx.arc(p.x + r * 0.15, p.y + r * 0.2, r * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.85 * alphaScale;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.ellipse(p.x - r * 0.38, p.y - r * 0.42, r * 0.28, r * 0.17, -0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (magic.has("sprinkles")) {
      // Birthday-cake sprinkles.
      ctx.lineCap = "round";
      ctx.lineWidth = 1.9 * unit;
      for (let i = 0; i < 44; i += 1) {
        const p = inside(i + 500, 0.82);
        const a = rand(i + 700) * Math.PI;
        const len = 3.2 * unit;
        ctx.globalAlpha = 0.95 * alphaScale;
        ctx.strokeStyle = SPRINKLE_COLOURS[i % SPRINKLE_COLOURS.length]!;
        ctx.beginPath();
        ctx.moveTo(p.x - Math.cos(a) * len, p.y - Math.sin(a) * len);
        ctx.lineTo(p.x + Math.cos(a) * len, p.y + Math.sin(a) * len);
        ctx.stroke();
      }
    }

    if (mixIns.has("glitter")) {
      // Holographic flecks that each twinkle to their own rhythm, rather than
      // the whole field flickering at once.
      for (let i = 0; i < 46; i += 1) {
        const p = inside(i + 140, 0.86);
        const twinkle = reducedMotion
          ? 0.75
          : 0.3 + 0.7 * Math.abs(Math.sin(this.phase * 2.2 + i * 1.7));
        ctx.globalAlpha = twinkle * alphaScale;
        ctx.fillStyle = GLITTER_COLOURS[i % GLITTER_COLOURS.length]!;
        const s = (1.2 + rand(i + 300) * 1.6) * unit;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - s);
        ctx.lineTo(p.x + s * 0.6, p.y);
        ctx.lineTo(p.x, p.y + s);
        ctx.lineTo(p.x - s * 0.6, p.y);
        ctx.closePath();
        ctx.fill();
        // Now and then a fleck catches the light properly.
        if (i % 6 === 0 && twinkle > 0.85) {
          drawSparkle(ctx, p.x, p.y, s * 2.6, "#ffffff");
        }
      }
    }

    ctx.restore();
  }

  /** The star, heart and taco charms, painted, three of each. */
  private drawCharms(
    ctx: CanvasRenderingContext2D,
    deform: (x: number, y: number) => Point,
    radius: number,
    mixIns: ReadonlySet<MixIn>,
    seed: number,
    alphaScale: number,
    reducedMotion: boolean,
  ): void {
    const rand = makeScatter(seed);
    const size = radius * 0.3;
    const charms = (["star", "heart", "taco"] as const).filter((c) => mixIns.has(c));
    const count = charms.length * 3;
    // Every charm gets its own slot on a sunflower spiral (golden-angle
    // spacing), so they spread through the slime instead of landing in a
    // pile the way independent random spots do. The seed only turns the
    // spiral, so each slime still looks a little different.
    const turn = rand(1) * Math.PI * 2;
    let charmIndex = 0;
    ctx.save();
    ctx.globalAlpha = alphaScale;
    for (const charm of charms) {
      for (let i = 0; i < 3; i += 1) {
        const slot = i * charms.length + charmIndex;
        const a = turn + slot * 2.39996;
        const d = radius * (0.2 + 0.42 * Math.sqrt((slot + 0.5) / count));
        const p = deform(Math.cos(a) * d, Math.sin(a) * d * 0.9);
        const bob = reducedMotion ? 0 : Math.sin(this.phase * 1.3 + charmIndex + i) * 1.5;
        ctx.save();
        ctx.translate(p.x, p.y + bob);
        ctx.rotate(rand(charmIndex * 31 + i) * 0.9 - 0.45);
        if (!drawMixInSprite(ctx, charm, 0, 0, size)) {
          if (charm === "star") drawStar(ctx, size * 0.32);
          else if (charm === "heart") drawHeart(ctx, size * 0.32);
          else drawTaco(ctx, size * 0.36);
        }
        ctx.restore();
      }
      charmIndex += 1;
    }
    ctx.restore();
  }

  /** Three rainbow arms swirled through the slime, turning slowly. */
  private drawRainbow(
    ctx: CanvasRenderingContext2D,
    deform: (x: number, y: number) => Point,
    radius: number,
    alphaScale: number,
    reducedMotion: boolean,
  ): void {
    const spin = reducedMotion ? 0 : this.phase * 0.35;
    const segments = 26;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineWidth = radius * 0.17;
    ctx.globalAlpha = 0.34 * alphaScale;
    for (let arm = 0; arm < 3; arm += 1) {
      for (let k = 0; k < segments; k += 1) {
        const point = (s: number): Point => {
          const theta = (s / segments) * Math.PI * 3 + (arm * Math.PI * 2) / 3 + spin;
          const r = (s / segments) * radius * 1.05;
          return deform(Math.cos(theta) * r, Math.sin(theta) * r * 0.92);
        };
        const a = point(k);
        const b = point(k + 1);
        const hue = (k * 14 + arm * 120 + (reducedMotion ? 0 : this.phase * 40)) % 360;
        ctx.strokeStyle = `hsl(${hue.toFixed(0)} 95% 62%)`;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** An iridescent sheen that slides across the surface. */
  private drawHolo(
    ctx: CanvasRenderingContext2D,
    centre: Point,
    span: number,
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    alphaScale: number,
    reducedMotion: boolean,
  ): void {
    const angle = reducedMotion ? 0.6 : this.phase * 0.55;
    const dx = Math.cos(angle) * span;
    const dy = Math.sin(angle) * span;
    const sheen = ctx.createLinearGradient(centre.x - dx, centre.y - dy, centre.x + dx, centre.y + dy);
    sheen.addColorStop(0, "#ff9be0");
    sheen.addColorStop(0.2, "#ffe68a");
    sheen.addColorStop(0.4, "#9effc8");
    sheen.addColorStop(0.6, "#8fd8ff");
    sheen.addColorStop(0.8, "#c9a8ff");
    sheen.addColorStop(1, "#ff9be0");
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = 0.7 * alphaScale;
    ctx.fillStyle = sheen;
    ctx.fillRect(minX - 2, minY - 2, maxX - minX + 4, maxY - minY + 4);

    // A bright band sweeping across, like tilting a holographic sticker.
    const sweep = reducedMotion ? 0.3 : ((this.phase * 0.25) % 1.6) - 0.3;
    const x = minX + (maxX - minX) * sweep;
    const band = ctx.createLinearGradient(x - span * 0.3, minY, x + span * 0.3, maxY);
    band.addColorStop(0, "rgba(255,255,255,0)");
    band.addColorStop(0.5, "rgba(255,255,255,0.5)");
    band.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 0.5 * alphaScale;
    ctx.fillStyle = band;
    ctx.fillRect(minX - 2, minY - 2, maxX - minX + 4, maxY - minY + 4);
    ctx.restore();
  }
}

/** A four-pointed twinkle. */
function drawSparkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string): void {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.restore();
}

/**
 * Trace a closed loop through the rim points.
 *
 * Curves through the *midpoints* between successive points, with each point
 * as a control handle. Joining the points directly with lines shows every
 * facet; this gives a continuous blobby edge with no seam at the wrap-around.
 */
function traceBlob(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<Point>,
  grow: number,
): void {
  const n = points.length;

  // Hoisted: the centroid is the same for every point, and pt() is called
  // ~2n times per frame. Recomputing it inside made the halo O(n^2).
  let cx = 0;
  let cy = 0;
  if (grow !== 0) {
    for (const q of points) {
      cx += q.x;
      cy += q.y;
    }
    cx /= n;
    cy /= n;
  }

  const pt = (i: number) => {
    const p = points[((i % n) + n) % n]!;
    if (grow === 0) return p;
    // Expanding for the halo: push each point out along its own normal.
    const dx = p.x - cx;
    const dy = p.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / len) * grow, y: p.y + (dy / len) * grow };
  };

  const first = pt(0);
  const last = pt(n - 1);
  ctx.beginPath();
  ctx.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
  for (let i = 0; i < n; i += 1) {
    const current = pt(i);
    const next = pt(i + 1);
    ctx.quadraticCurveTo(
      current.x,
      current.y,
      (current.x + next.x) / 2,
      (current.y + next.y) / 2,
    );
  }
  ctx.closePath();
}

/** Cheap deterministic hash -> 0..1. Keeps scatter stable across frames. */
function makeScatter(seed: number): (i: number) => number {
  return (i: number) => {
    let t = (seed * 374761393 + i * 668265263) >>> 0;
    t = Math.imul(t ^ (t >>> 13), 1274126177) >>> 0;
    return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
  };
}

// ----- Charms -----

/**
 * Charms carry a dark outline because they have to stay legible on *any*
 * slime colour. Without it, pink hearts disappear into a pink slime and the
 * player is docked points for a mix-in they can see they added.
 */
function outlineCharm(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = "rgba(30,14,40,0.75)";
  ctx.lineWidth = 1.1;
  ctx.lineJoin = "round";
  ctx.stroke();
}

function drawStar(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.fillStyle = "#ffd84d";
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const radius = i % 2 === 0 ? r : r * 0.45;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  outlineCharm(ctx);
}

function drawHeart(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.fillStyle = "#ff5f8d";
  ctx.beginPath();
  ctx.moveTo(0, r * 0.85);
  ctx.bezierCurveTo(-r * 1.4, -r * 0.15, -r * 0.55, -r * 1.2, 0, -r * 0.42);
  ctx.bezierCurveTo(r * 0.55, -r * 1.2, r * 1.4, -r * 0.15, 0, r * 0.85);
  ctx.closePath();
  ctx.fill();
  outlineCharm(ctx);
}

/**
 * The taco charm. Riley asked for tacos, so there are tacos -- and a charm is
 * the one place a joke can live without affecting how anything scores.
 */
function drawTaco(ctx: CanvasRenderingContext2D, r: number): void {
  // Shell.
  ctx.fillStyle = "#f2b736";
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  // Filling peeking over the top edge.
  ctx.fillStyle = "#8fd14f";
  ctx.fillRect(-r * 0.78, -r * 0.16, r * 1.56, r * 0.2);
  ctx.fillStyle = "#e2574c";
  ctx.fillRect(-r * 0.6, -r * 0.3, r * 1.2, r * 0.18);
  // Shell rim, which also separates it from the filling.
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0);
  ctx.closePath();
  outlineCharm(ctx);
}

// ----- The shop -----

/**
 * The shop behind everything: Riley's painted stall, with the slime set down
 * on its glass counter.
 *
 * `baseY` is where the bottom of the slime rests. The painting is scaled and
 * placed so its counter top lands exactly there at any screen shape, wide
 * enough to cover the screen and, where it can, narrow enough that the sign
 * isn't cut off on a phone held upright. Whatever the painting doesn't reach is
 * filled with its own dusk purple and faded in, so there's no hard edge.
 *
 * `spotY` is where the slime is drawn. Lighting the room just behind it puts
 * the brightest thing on screen exactly where the player should be looking.
 *
 * Until the painting has loaded this draws the old neon room, so the shop is
 * never a blank screen on a slow connection.
 */
export function drawShop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  counterY: number,
  spotY: number,
  time: number,
  reducedMotion: boolean,
  baseY = spotY,
): void {
  const img = shopImage();
  if (!img) {
    drawNeonRoom(ctx, w, h, counterY, spotY, time, reducedMotion);
    return;
  }

  ctx.save();
  const sky = "#2a0d33";
  const wood = "#3a0f33";
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const signWidth = SHOP_ART.signRight - SHOP_ART.signLeft;
  const scale = Math.max(
    w / SHOP_ART.w,
    Math.min(baseY / SHOP_ART.counterY, (w * 0.98) / signWidth),
  );
  const drawW = SHOP_ART.w * scale;
  const drawH = SHOP_ART.h * scale;
  const x = w / 2 - drawW / 2;
  const y = baseY - SHOP_ART.counterY * scale;
  ctx.drawImage(img, x, y, drawW, drawH);

  // Fade the painting's top and bottom edges into the fill, when they show.
  const fade = 28;
  if (y > 0) {
    const top = ctx.createLinearGradient(0, y, 0, y + fade);
    top.addColorStop(0, sky);
    top.addColorStop(1, "rgba(42,13,51,0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, y - 1, w, fade + 1);
  }
  const bottom = y + drawH;
  if (bottom < h) {
    const edge = ctx.createLinearGradient(0, bottom - fade, 0, bottom);
    edge.addColorStop(0, "rgba(58,15,51,0)");
    edge.addColorStop(1, wood);
    ctx.fillStyle = edge;
    ctx.fillRect(0, bottom - fade, w, fade);
    ctx.fillStyle = wood;
    ctx.fillRect(0, bottom, w, h - bottom);
  }

  // Dim the room a touch so the slime, the ticket and the words on top are
  // what pops, then light the spot the slime sits in.
  ctx.fillStyle = "rgba(14,4,24,0.28)";
  ctx.fillRect(0, 0, w, h);
  const spot = ctx.createRadialGradient(w / 2, spotY, 10, w / 2, spotY, Math.max(60, w * 0.6));
  const pulse = reducedMotion ? 1 : 0.85 + 0.15 * Math.sin(time * 1.6);
  spot.addColorStop(0, `rgba(255,214,250,${0.16 * pulse})`);
  spot.addColorStop(1, "rgba(255,214,250,0)");
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();
}

/** The original neon back wall and counter, for before the painting loads. */
function drawNeonRoom(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  counterY: number,
  spotY: number,
  time: number,
  reducedMotion: boolean,
): void {
  ctx.save();

  ctx.fillStyle = SHOP_PALETTE.wall;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w / 2, spotY, 10, w / 2, spotY, Math.max(20, w * 0.85));
  glow.addColorStop(0, SHOP_PALETTE.wallGlow);
  glow.addColorStop(1, SHOP_PALETTE.wall);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = SHOP_PALETTE.counter;
  ctx.fillRect(0, counterY, w, h - counterY);

  const pulse = reducedMotion ? 1 : 0.75 + 0.25 * Math.sin(time * 2.2);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = SHOP_PALETTE.counterEdge;
  ctx.fillRect(0, counterY - 2, w, 2);
  ctx.globalAlpha = 1;

  ctx.restore();
}

/**
 * The cast.
 *
 * Chunky, flat, big-headed and original -- the look the genre trades in, drawn
 * from scratch so there's no trademarked character anywhere near it. Each
 * customer is a palette index plus a couple of shape switches, which is enough
 * for them to read as different people without needing a sprite each.
 */
const CUSTOMER_COLOURS: ReadonlyArray<{ skin: string; hair: string; top: string }> = [
  { skin: "#f7c9a3", hair: "#3b2a4d", top: "#ff8fc6" },
  { skin: "#8d5a3b", hair: "#1d1526", top: "#6ee7c8" },
  { skin: "#f2d7bb", hair: "#d94f3d", top: "#7cb8ff" },
  { skin: "#c98c5e", hair: "#f5c542", top: "#c58cff" },
  { skin: "#fbe0c8", hair: "#5b8ef7", top: "#ffd166" },
  { skin: "#6f4630", hair: "#e8e3ff", top: "#ff6b6b" },
];

export type Mood = "waiting" | "happy" | "delighted" | "unsure";

export function drawCustomer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  index: number,
  mood: Mood,
  time: number,
  reducedMotion: boolean,
  scale = 1,
): void {
  const skin = CUSTOMER_COLOURS[index % CUSTOMER_COLOURS.length]!;
  const bounce = reducedMotion
    ? 0
    : Math.sin(time * (mood === "delighted" ? 7 : 2.4)) *
      (mood === "delighted" ? 2.4 : 0.9);

  ctx.save();
  ctx.translate(x, y + bounce);
  ctx.scale(scale, scale);

  // Body.
  ctx.fillStyle = skin.top;
  ctx.beginPath();
  ctx.roundRect(-14, 2, 28, 26, 9);
  ctx.fill();

  // Head.
  ctx.fillStyle = skin.skin;
  ctx.beginPath();
  ctx.roundRect(-13, -24, 26, 27, 11);
  ctx.fill();

  // Hair, as a cap over the top of the head. Two silhouettes across the cast
  // so they don't all read as the same person in different colours.
  ctx.fillStyle = skin.hair;
  ctx.beginPath();
  if (index % 2 === 0) {
    ctx.roundRect(-14, -27, 28, 15, 8);
  } else {
    ctx.roundRect(-15, -27, 30, 21, 9);
  }
  ctx.fill();
  // Re-cut the face below the fringe.
  ctx.fillStyle = skin.skin;
  ctx.beginPath();
  ctx.roundRect(-11, -16, 22, 18, 8);
  ctx.fill();

  drawFace(ctx, mood, time, reducedMotion);
  ctx.restore();
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  mood: Mood,
  time: number,
  reducedMotion: boolean,
): void {
  ctx.fillStyle = "#2a1a3d";

  // A slow blink. Tiny detail, but a face with permanently open eyes looks
  // dead in a way people notice without being able to say why.
  const blink = !reducedMotion && Math.sin(time * 0.9) > 0.97;

  if (mood === "delighted") {
    // Happy closed arcs.
    ctx.strokeStyle = "#2a1a3d";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-5, -12, 3, Math.PI, 0);
    ctx.arc(5, -12, 3, Math.PI, 0);
    ctx.stroke();
  } else if (blink) {
    ctx.fillRect(-7, -12, 4, 1.4);
    ctx.fillRect(3, -12, 4, 1.4);
  } else {
    ctx.beginPath();
    ctx.arc(-5, -11, 2.3, 0, Math.PI * 2);
    ctx.arc(5, -11, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "#2a1a3d";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  switch (mood) {
    case "delighted":
      ctx.arc(0, -5, 5, 0.15, Math.PI - 0.15);
      break;
    case "happy":
      ctx.arc(0, -6, 4, 0.25, Math.PI - 0.25);
      break;
    case "unsure":
      // A flat, slightly wavy line -- "hmm" rather than "you failed".
      ctx.moveTo(-4, -4);
      ctx.lineTo(0, -5);
      ctx.lineTo(4, -4);
      break;
    default:
      ctx.moveTo(-3.5, -4.5);
      ctx.lineTo(3.5, -4.5);
  }
  ctx.stroke();
}

/** The order ticket the customer is holding. */
export function drawTicket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  colour: Rgb,
  colourLabel: string,
  textureLabel: string,
  mixIns: readonly MixIn[],
  mixInLabels: readonly string[],
  largeText: boolean,
): void {
  const scale = largeText ? 1.18 : 1;
  const icon = 18 * scale;
  const h = (26 + 2 * 12) * scale + (mixIns.length > 0 ? icon + 4 : 0);

  ctx.save();
  ctx.translate(x, y);

  // Paper.
  ctx.fillStyle = SHOP_PALETTE.ticket;
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 5);
  ctx.fill();

  // Torn top edge, so it reads as a till receipt.
  ctx.fillStyle = SHOP_PALETTE.wall;
  for (let i = 0; i < w; i += 6) {
    ctx.beginPath();
    ctx.arc(i + 3, 0, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  const pad = 7;
  let cursor = 9 * scale;

  ctx.fillStyle = SHOP_PALETTE.ticketInk;
  ctx.font = `700 ${8 * scale}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("ORDER", pad, cursor);
  cursor += 12 * scale;

  // Swatch first: the colour itself is the instruction, and the name is the
  // caption. That ordering is deliberate -- it works before you can read.
  const swatch = 11 * scale;
  ctx.fillStyle = toCss(colour);
  ctx.beginPath();
  ctx.roundRect(pad, cursor - 1, swatch, swatch, 3);
  ctx.fill();
  ctx.strokeStyle = "rgba(42,26,61,0.35)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = SHOP_PALETTE.ticketInk;
  ctx.font = `700 ${9 * scale}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.fillText(colourLabel.toUpperCase(), pad + swatch + 5, cursor + 1);
  cursor += 14 * scale;

  ctx.font = `${8 * scale}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.fillStyle = "rgba(42,26,61,0.8)";
  ctx.fillText(textureLabel, pad, cursor);
  cursor += 11 * scale;

  if (mixIns.length > 0) {
    // The painted mix-ins rather than their names: a picture of a taco is an
    // instruction a child can follow before they can read the word.
    let ix = pad;
    const iy = cursor + icon / 2 - 2 * scale;
    for (let i = 0; i < mixIns.length; i += 1) {
      ctx.fillStyle = "rgba(42,26,61,0.8)";
      ctx.font = `700 ${10 * scale}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.textBaseline = "middle";
      ctx.fillText("+", ix, iy);
      ix += 8 * scale;
      if (drawMixInSprite(ctx, mixIns[i]!, ix + icon / 2, iy, icon)) {
        ix += icon + 4 * scale;
      } else {
        ctx.font = `${8 * scale}px ui-monospace, Menlo, Consolas, monospace`;
        const label = mixInLabels[i] ?? "";
        ctx.fillText(label, ix, iy);
        ix += ctx.measureText(label).width + 6 * scale;
      }
    }
  }

  ctx.restore();
}

/** Cabinet marquee art for the arcade menu. */
export function drawShopIcon(ctx: CanvasRenderingContext2D, size: number): void {
  const scale = size / 32;
  ctx.save();
  ctx.scale(scale, scale);

  // A jar with a fat blob of slime in it.
  ctx.fillStyle = "#3ddc97";
  ctx.beginPath();
  ctx.ellipse(16, 20, 10, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // A drip over the rim, which is what makes it read as slime and not a ball.
  ctx.beginPath();
  ctx.moveTo(9, 20);
  ctx.quadraticCurveTo(7, 26, 10, 27);
  ctx.quadraticCurveTo(12, 25, 11, 20);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(12, 17, 3, 1.6, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(22, 12);
  drawStar(ctx, 4);
  ctx.restore();

  ctx.save();
  ctx.translate(9, 11);
  drawTaco(ctx, 4.5);
  ctx.restore();

  ctx.restore();
}

/**
 * The "lives" pip. There are no lives in a slime shop, so the shell's pip row
 * is reskinned as jars still to fill -- the contract explicitly allows a game
 * to redefine this one piece of chrome, and orders-remaining is the honest
 * equivalent here.
 */
export function drawJarIcon(
  ctx: CanvasRenderingContext2D,
  highContrast: boolean,
): void {
  ctx.fillStyle = highContrast ? "#ffffff" : "#3ddc97";
  ctx.beginPath();
  ctx.roundRect(-4, -4, 8, 9, 2);
  ctx.fill();
  ctx.fillStyle = highContrast ? "#ffffff" : "rgba(255,255,255,0.6)";
  ctx.fillRect(-5, -6, 10, 2);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// ----- Prizes in the slime -----

/**
 * Something still buried, seen through the slime.
 *
 * Drawn as a soft lump that sharpens as it works loose, rather than popping
 * into existence at the end. Seeing a vague shape you can't identify yet is
 * what makes the next stretch worth doing -- an invisible prize gives you
 * nothing to aim at, and a fully visible one removes the reason to dig.
 */
export function drawBuriedPrize(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  emoji: string,
  progress: number,
  slimeColour: Rgb,
  time: number,
  reducedMotion: boolean,
): void {
  const t = Math.max(0, Math.min(1, progress));
  const bob = reducedMotion ? 0 : Math.sin(time * 2 + x) * 1.2;

  ctx.save();
  ctx.translate(x, y + bob);

  // The lump pressing up through the surface.
  ctx.globalAlpha = 0.35 + t * 0.35;
  ctx.fillStyle = toCss(shift(slimeColour, 0.4));
  ctx.beginPath();
  ctx.ellipse(0, 0, 9 + t * 3, 7 + t * 3, 0, 0, Math.PI * 2);
  ctx.fill();

  // The prize itself, fading up from a silhouette.
  ctx.globalAlpha = 0.18 + t * 0.82;
  ctx.font = `${13 + t * 5}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji, 0, 0);

  ctx.restore();
}

/** A prize that has just broken the surface, on its way to the tray. */
export function drawPoppedPrize(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  emoji: string,
  age: number,
  accent: string,
): void {
  // Scale overshoots then settles -- the pop is the payoff, so it gets the
  // most exaggerated easing in the game.
  const t = Math.min(1, age / 0.45);
  const scale = t < 0.5 ? 1 + t * 1.6 : 1.8 - (t - 0.5) * 1.0;
  const rise = t * 26;

  ctx.save();
  ctx.translate(x, y - rise);
  ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 0.7) / 0.3);

  // A burst ring behind it, sized off the same curve.
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.globalAlpha *= 1 - t;
  ctx.beginPath();
  ctx.arc(0, 0, 10 + t * 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 0.7) / 0.3);
  ctx.font = `${20 * scale}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji, 0, 0);
  ctx.restore();
}

/** How much digging is left, as a ring under the slime. */
export function drawDigMeter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  found: number,
  total: number,
): void {
  const gap = 13;
  const startX = cx - ((total - 1) * gap) / 2;

  ctx.save();
  for (let i = 0; i < total; i += 1) {
    ctx.beginPath();
    ctx.arc(startX + i * gap, cy, 4, 0, Math.PI * 2);
    if (i < found) {
      ctx.fillStyle = SHOP_PALETTE.neon;
      ctx.fill();
    } else {
      ctx.strokeStyle = "rgba(198,178,224,0.5)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
  ctx.restore();
}
