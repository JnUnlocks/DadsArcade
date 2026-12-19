/** Logical rink shared by the renderer, match and authored bank challenges. */
export const W = 320;
export const H = 480;
export const R = 10;
export const M = 25;
export const GOAL_L = 105;
export const GOAL_R = 215;
export const POST = 4;
export const CORNER = 20;
export const MAX_PUCK = 1150;
export const MAX_MALLET = 680;
export const SUBSTEP = 1 / 240;
export type Side = 0 | 1; // top, bottom
export type Vec = { x: number; y: number };
export type Body = Vec & { vx: number; vy: number };
export type Contact = { kind: "rail"; side: "left" | "right"; y: number } |
  { kind: "end" | "post" | "corner" } | { kind: "strike"; player: Side; speed: number } |
  { kind: "goal"; scorer: Side };
export const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));
export const body = (x: number, y: number, vx = 0, vy = 0): Body => ({ x, y, vx, vy });
export const speed = (p: Body): number => Math.hypot(p.vx, p.vy);
export function clampTarget(v: Vec, player: Side): Vec {
  return { x: clamp(v.x, M, W - M), y: clamp(v.y, player === 0 ? M : H / 2 + M, player === 0 ? H / 2 - M : H - M) };
}
export function moveMallet(p: Body, desired: Vec, player: Side, limit: number, dt: number): void {
  const t = clampTarget(desired, player);
  const dx = t.x - p.x, dy = t.y - p.y;
  const scale = Math.min(1, limit * dt / (Math.hypot(dx, dy) || 1));
  p.vx = dx * scale / dt; p.vy = dy * scale / dt;
  p.x += p.vx * dt; p.y += p.vy * dt;
}
function cap(p: Body): void {
  const v = speed(p);
  if (v > MAX_PUCK) { p.vx *= MAX_PUCK / v; p.vy *= MAX_PUCK / v; }
}
function reflect(p: Body, nx: number, ny: number, restitution = 0.93): void {
  const dot = p.vx * nx + p.vy * ny;
  if (dot < 0) {
    p.vx -= (1 + restitution) * dot * nx; p.vy -= (1 + restitution) * dot * ny;
  }
}
function post(p: Body, x: number, y: number): boolean {
  const dx = p.x - x, dy = p.y - y;
  const d = Math.hypot(dx, dy);
  if (d >= R + POST) return false;
  const nx = d ? dx / d : (x < W / 2 ? 1 : -1), ny = d ? dy / d : 0;
  p.x = x + nx * (R + POST); p.y = y + ny * (R + POST);
  reflect(p, nx, ny);
  return true;
}
function mallet(p: Body, m: Body, player: Side): Contact | undefined {
  const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
  if (d >= M + R) return;
  const nx = d ? dx / d : 0, ny = d ? dy / d : (player === 0 ? 1 : -1);
  p.x = m.x + nx * (M + R); p.y = m.y + ny * (M + R);
  const relative = (p.vx - m.vx) * nx + (p.vy - m.vy) * ny;
  if (relative >= 0) return;
  p.vx -= 1.86 * relative * nx; p.vy -= 1.86 * relative * ny;
  cap(p);
  return { kind: "strike", player, speed: speed(p) };
}
/** Bounded at 240Hz. Max puck displacement < 5 units per step (radius 10). */
export function stepPuck(p: Body, mallets: readonly (Body | null)[] = [], dt = SUBSTEP): Contact[] {
  const events: Contact[] = [];
  cap(p);
  p.x += p.vx * dt; p.y += p.vy * dt;
  const damping = Math.exp(-0.13 * dt);
  p.vx *= damping; p.vy *= damping;
  for (const side of [0, 1] as const) {
    const m = mallets[side];
    if (m) { const hit = mallet(p, m, side); if (hit) events.push(hit); }
  }
  for (const y of [0, H]) for (const x of [GOAL_L, GOAL_R]) {
    if (post(p, x, y)) events.push({ kind: "post" });
  }
  // In a rounded corner, use the inward normal of the inset arc.
  for (const cy of [CORNER, H - CORNER]) for (const cx of [CORNER, W - CORNER]) {
    if ((cx < W / 2 ? p.x < cx : p.x > cx) && (cy < H / 2 ? p.y < cy : p.y > cy)) {
      const dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
      if (d > CORNER - R) {
        const nx = -dx / d, ny = -dy / d;
        p.x = cx - nx * (CORNER - R); p.y = cy - ny * (CORNER - R);
        reflect(p, nx, ny); events.push({ kind: "corner" });
      }
    }
  }
  if (p.x < R) { p.x = R; reflect(p, 1, 0); events.push({ kind: "rail", side: "left", y: p.y }); }
  if (p.x > W - R) { p.x = W - R; reflect(p, -1, 0); events.push({ kind: "rail", side: "right", y: p.y }); }
  const inMouth = p.x > GOAL_L + R && p.x < GOAL_R - R;
  if (!inMouth) {
    if (p.y < R) { p.y = R; reflect(p, 0, 1); events.push({ kind: "end" }); }
    if (p.y > H - R) { p.y = H - R; reflect(p, 0, -1); events.push({ kind: "end" }); }
  } else if (p.y <= -R || p.y >= H + R) {
    events.push({ kind: "goal", scorer: p.y < 0 ? 1 : 0 });
  }
  cap(p);
  return events;
}

export const SET_ID = "starter-1";
export const RULES_VERSION = 1;
export type Shot = { id: string; puck: Vec; mallet: Vec; side: "left" | "right"; lo: number; hi: number; sample: Vec };
/** Mirror the far goal across the rail, compensating for the 0.93 bounce. */
function shot(id: string, x: number, y: number, side: Shot["side"], halfWidth: number): Shot {
  const wall = side === "left" ? R : W - R;
  const dx = (wall - x) + (wall - W / 2) / 0.93;
  const dy = -y;
  const f = (wall - x) / dx;
  const center = y * (1 - f);
  const mag = Math.hypot(dx, dy);
  return { id, puck: { x, y }, mallet: { x: clamp(x - dx / mag * 52, M, W - M), y: y - dy / mag * 52 },
    side, lo: center - halfWidth, hi: center + halfWidth, sample: { x: dx / mag * 1050, y: dy / mag * 1050 } };
}
export const SHOTS: readonly Shot[] = [
  shot("left-wide", 85, 345, "left", 48),
  shot("right-wide", 235, 345, "right", 48),
  shot("left-angle", 170, 365, "left", 32),
  shot("right-angle", 125, 365, "right", 25),
  shot("left-precision", 215, 350, "left", 17),
];
export type BankState = { contacts: number; valid: boolean };
export function checkBank(state: BankState, challenge: Shot, e: Contact): string | null {
  if (e.kind === "strike") return null;
  if (e.kind === "goal") {
    if (e.scorer === 0) return "Near goal — try the far goal.";
    return state.contacts === 1 && state.valid ? "Made!" : "Miss — bank once on the marked rail.";
  }
  state.contacts++;
  if (e.kind !== "rail" || state.contacts !== 1) return "Miss — extra wall or post.";
  state.valid = e.side === challenge.side && e.y >= challenge.lo && e.y <= challenge.hi;
  return state.valid ? null : "Miss — outside the marked rail.";
}
