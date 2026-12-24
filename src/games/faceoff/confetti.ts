/** Paper from the ceiling, over whichever screen it's asked to fall on. */

const COLORS = ["#ffd23f", "#ff4f8b", "#3fd6e8", "#8f5bff", "#5be37d", "#fff6dc"];
const SECONDS = 4;

export function confetti(over: HTMLElement, pieces = 150): void {
  const view = over.ownerDocument.defaultView;
  const width = over.clientWidth;
  const height = over.clientHeight;
  const canvas = over.ownerDocument.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!view || !ctx || width === 0) return;
  canvas.className = "fo-confetti";
  canvas.width = width;
  canvas.height = height;
  over.append(canvas);
  const unit = Math.min(width, height) / 100;
  // Two cannons, one each side, firing up and in.
  const paper = Array.from({ length: pieces }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const push = 0.6 + Math.random() * 0.9;
    return {
      x: side < 0 ? 0 : width,
      y: height * 0.85,
      vx: -side * push * width * 0.55 * Math.random(),
      vy: -push * height * 1.15,
      size: unit * (1 + Math.random() * 1.3),
      spin: Math.random() * 6,
      turn: (Math.random() - 0.5) * 12,
      color: COLORS[i % COLORS.length]!,
    };
  });
  let last = view.performance.now();
  const start = last;
  // Gone by then even if the window is hidden and never draws another frame.
  view.setTimeout(() => canvas.remove(), SECONDS * 1000 + 500);
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const age = (now - start) / 1000;
    if (age > SECONDS || !canvas.isConnected) return canvas.remove();
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = Math.min(1, (SECONDS - age) * 1.5);
    for (const bit of paper) {
      bit.vy += height * 1.5 * dt;
      bit.vy = Math.min(bit.vy, height * 0.42);
      bit.vx *= 1 - 0.9 * dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.spin += bit.turn * dt;
      ctx.setTransform(Math.cos(bit.spin), Math.sin(bit.spin), -Math.sin(bit.spin) * 0.5, Math.cos(bit.spin) * 0.5, bit.x, bit.y);
      ctx.fillStyle = bit.color;
      ctx.fillRect(-bit.size / 2, -bit.size / 2, bit.size, bit.size * 1.5);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    view.requestAnimationFrame(frame);
  };
  view.requestAnimationFrame(frame);
}
