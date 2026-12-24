/** Drawing strokes onto a canvas, and catching them from fingers. */

import type { Stroke } from "./chain";

export function paint(
  ctx: CanvasRenderingContext2D,
  strokes: readonly Stroke[],
  size: number,
  /** How much of the picture to show, 0 to 1, for playing it back. */
  share = 1,
): void {
  ctx.fillStyle = "#fffdf6";
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = ctx.lineJoin = "round";
  let left = Math.ceil(strokes.reduce((sum, stroke) => sum + stroke.points.length / 2, 0) * share);
  for (const { color, width, points } of strokes) {
    if (left <= 0) return;
    const count = Math.min(left, points.length / 2);
    left -= count;
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = width * size;
    ctx.beginPath();
    if (count === 1) {
      ctx.arc(points[0]! * size, points[1]! * size, (width * size) / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.moveTo(points[0]! * size, points[1]! * size);
    for (let i = 1; i < count; i += 1) ctx.lineTo(points[i * 2]! * size, points[i * 2 + 1]! * size);
    ctx.stroke();
  }
}

export class Paper {
  readonly canvas = document.createElement("canvas");
  strokes: Stroke[] = [];
  color = "#1b1b2b";
  width = 0.014;
  private readonly ctx = this.canvas.getContext("2d")!;
  private finger: number | null = null;

  constructor(private readonly onChange: () => void) {
    this.canvas.width = this.canvas.height = 1000;
    this.canvas.className = "sp-paper";
    this.redraw();
    const at = (event: PointerEvent): [number, number] => {
      const box = this.canvas.getBoundingClientRect();
      const clean = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 1000) / 1000;
      return [clean((event.clientX - box.left) / box.width), clean((event.clientY - box.top) / box.height)];
    };
    this.canvas.addEventListener("pointerdown", (event) => {
      if (this.finger !== null) return;
      event.preventDefault();
      this.finger = event.pointerId;
      this.canvas.setPointerCapture(event.pointerId);
      this.strokes.push({ color: this.color, width: this.width, points: at(event) });
      this.redraw();
      this.onChange();
    });
    this.canvas.addEventListener("pointermove", (event) => {
      if (event.pointerId !== this.finger) return;
      const points = this.strokes.at(-1)?.points;
      if (!points) return;
      const [x, y] = at(event);
      if (Math.hypot(x - points.at(-2)!, y - points.at(-1)!) < 0.004) return;
      points.push(x, y);
      this.redraw();
    });
    const lift = (event: PointerEvent) => {
      if (event.pointerId === this.finger) this.finger = null;
    };
    this.canvas.addEventListener("pointerup", lift);
    this.canvas.addEventListener("pointercancel", lift);
  }

  undo(): void {
    this.strokes.pop();
    this.redraw();
    this.onChange();
  }

  private redraw(): void {
    paint(this.ctx, this.strokes, 1000);
  }
}
