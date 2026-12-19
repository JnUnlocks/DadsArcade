import type { GameHost, GameInstance, GameModule, HudState, StartOptions } from "../../core/game";
import type { InputSnapshot } from "../../core/input";
import { W, H, R, M, GOAL_L, GOAL_R, POST, CORNER, MAX_MALLET, SUBSTEP, SHOTS,
  body, clamp, clampTarget, moveMallet, stepPuck, speed, checkBank,
  type Body, type Vec, type Side, type BankState, type Contact } from "./physics.ts";
import { loadRecords, recordMatch, recordBank, saveRecords, bankKey, type Difficulty } from "./records.ts";
import cover from "./cover.webp";
import "./hockey.css";

type Mode = "classic" | "bank" | "local";
type Phase = "menu" | "playing" | "goal" | "attempt" | "result";
type Layout = { x: number; y: number; scale: number };
type Drag = { side: Side; x: number; y: number };
const CYAN = "#54e8ff", PINK = "#ff60ac", AMBER = "#ffc971";
const COLORS = [PINK, CYAN] as const;
const MIN_LAUNCH = 95;
let last: { mode: Mode; difficulty: Difficulty; guide: boolean } = { mode: "classic", difficulty: "standard", guide: true };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, value?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag); node.className = cls;
  if (value !== undefined) node.textContent = value;
  return node;
}
function button(text: string, action: () => void, primary = false): HTMLButtonElement {
  const b = el("button", primary ? "btn gh-primary" : "btn", text); b.type = "button";
  // Do not send game keys into the arcade input while activating a control.
  b.addEventListener("keydown", e => e.stopPropagation());
  b.addEventListener("click", action); return b;
}

class GlowHockey implements GameInstance {
  private phase: Phase = "menu";
  private mode: Mode = "classic";
  private difficulty: Difficulty = "standard";
  private guide = true;
  private puck = body(W / 2, H / 2);
  private mallets: [Body, Body] = [body(W / 2, 65), body(W / 2, H - 65)];
  private targets: [Vec, Vec] = [this.mallets[0], this.mallets[1]];
  private score: [number, number] = [0, 0];
  private records = loadRecords();
  private pointers = new Map<number, Drag>();
  private panelRoot = el("div", "gh-root");
  private paused = false;
  private timer = 0;
  private stall = 0;
  private cpuClock = 0;
  private soundClock = 0;
  private shotNumber = 0;
  private made = 0;
  private committed = false;
  private flight = 0;
  private bank: BankState = { contacts: 0, valid: false };
  private message = "";
  private nextServe: Side = 1;
  private layoutKey = "";
  private eventCleanup: (() => void)[] = [];

  constructor(private readonly host: GameHost, start?: StartOptions) {
    this.difficulty = last.difficulty; this.guide = last.guide;
    this.attach();
    if (start?.again) this.begin(last.mode);
    else this.menu();
  }
  hud(): HudState { return { lives: 0, progress: 0, progressLabel: "", hidden: true }; }
  extraControls(): HTMLElement { return this.panelRoot; }
  pausesWhenHidden(): boolean { return this.phase === "playing" || this.phase === "goal"; }
  onPause(): void { this.paused = true; this.clearPointers(); }
  onResume(): void { this.paused = false; this.clearPointers(); }
  destroy(): void { this.clearPointers(); for (const off of this.eventCleanup) off(); }
  feedbackContext(): string { return this.mode === "bank" ? `Bank shot ${this.shotNumber + 1}` : `${this.mode} ${this.difficulty} ${this.score[1]}-${this.score[0]}`; }

  private layout(): Layout {
    const v = this.host.view;
    const top = v.insetTop + 72, bottom = v.insetBottom + 65;
    const scale = Math.max(0.1, Math.min((v.w - 30) / W, (v.h - top - bottom) / H));
    return { x: (v.w - W * scale) / 2, y: top + (v.h - top - bottom - H * scale) / 2, scale };
  }
  private world(e: PointerEvent): Vec {
    const l = this.layout(), v = this.host.view;
    return { x: (v.toWorldX(e.clientX) - l.x) / l.scale, y: (v.toWorldY(e.clientY) - l.y) / l.scale };
  }
  private clearPointers(): void {
    const canvas = this.host.view.canvas;
    for (const id of this.pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    this.pointers.clear();
    this.targets = this.mallets.map(m => ({ x: m.x, y: m.y })) as [Vec, Vec];
  }
  private attach(): void {
    const canvas = this.host.view.canvas;
    const down = (e: PointerEvent) => {
      if (this.paused || this.phase !== "playing" || this.committed || (e.pointerType === "mouse" && e.button !== 0)) return;
      const p = this.world(e);
      if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) return;
      const side: Side = p.y < H / 2 ? 0 : 1;
      if ((side === 0 && this.mode !== "local") || [...this.pointers.values()].some(d => d.side === side)) return;
      this.targets[side] = { x: this.mallets[side].x, y: this.mallets[side].y };
      this.pointers.set(e.pointerId, { side, ...p });
      canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      const drag = this.pointers.get(e.pointerId);
      if (!drag || this.phase !== "playing" || this.paused || this.committed) return;
      const p = this.world(e), t = this.targets[drag.side];
      this.targets[drag.side] = clampTarget({ x: t.x + (p.x - drag.x) * 1.15, y: t.y + (p.y - drag.y) * 1.15 }, drag.side);
      drag.x = p.x; drag.y = p.y; e.preventDefault();
    };
    const up = (e: PointerEvent) => {
      const drag = this.pointers.get(e.pointerId);
      if (!drag) return;
      this.pointers.delete(e.pointerId);
      // Keep the final drag target on an ordinary lift so a fast flick between
      // two simulation steps still launches the puck. Regrip anchors at the
      // mallet itself; cancelled gestures stop immediately.
      if (e.type !== "pointerup") {
        const m = this.mallets[drag.side]; this.targets[drag.side] = { x: m.x, y: m.y };
      }
    };
    const resize = () => { this.clearPointers(); };
    canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("lostpointercapture", up); window.addEventListener("resize", resize);
    this.eventCleanup.push(() => canvas.removeEventListener("pointerdown", down), () => canvas.removeEventListener("pointermove", move),
      () => canvas.removeEventListener("pointerup", up), () => canvas.removeEventListener("pointercancel", up),
      () => canvas.removeEventListener("lostpointercapture", up), () => window.removeEventListener("resize", resize));
  }

  private menu(): void {
    this.phase = "menu"; this.clearPointers(); this.panelRoot.replaceChildren();
    const panel = el("section", "gh-panel");
    const art = el("img", "gh-cover"); art.src = cover; art.alt = "Glow Hockey — cyan and pink mallets on a neon rink";
    panel.append(art, el("h1", "gh-title", "GLOW HOCKEY"), el("p", "gh-muted", "First to five. Own the rink."));
    const classic = el("div", "gh-mode");
    classic.append(el("h2", "", "Classic"), el("p", "", "Drag your mallet. Beat the computer."));
    for (const d of ["standard", "expert"] as const) {
      const r = this.records[d];
      classic.append(button(`${d === "standard" ? "Standard" : "Expert"} · ${r.wins}W / ${r.losses}L · best streak ${r.best}`, () => {
        this.difficulty = d; this.begin("classic");
      }, d === "standard"));
    }
    const bank = el("div", "gh-mode");
    bank.append(el("h2", "", "Bank Shots"), el("p", "", "Five tricky shots. Bank once on the amber rail."));
    const label = el("label", "gh-check"); const check = el("input", ""); check.type = "checkbox"; check.checked = this.guide;
    const best = el("p", "gh-muted");
    const updateBest = () => { best.textContent = `Local best: ${this.records.bank[bankKey(this.guide)] ?? 0} / 500`; };
    check.addEventListener("change", () => { this.guide = check.checked; updateBest(); });
    label.append(check, document.createTextNode(" Aim guide")); updateBest();
    bank.append(label, best, button("Play Bank Shots", () => this.begin("bank")));
    const local = el("div", "gh-mode");
    local.append(el("h2", "", "Local Two Player"), el("p", "", "Share a tablet. One finger per end."),
      button("Play together", () => this.begin("local")));
    panel.append(classic, bank, local, button("Back to arcade", () => this.host.exitToArcade?.()));
    this.panelRoot.append(panel);
  }

  private begin(mode: Mode): void {
    this.mode = mode; last = { mode, difficulty: this.difficulty, guide: this.guide };
    this.score = [0, 0]; this.made = 0; this.shotNumber = 0;
    this.host.sfx("uiSelect");
    if (mode === "bank") this.resetShot(); else this.serve(Math.random() < 0.5 ? 0 : 1);
  }
  private playControls(): void {
    this.panelRoot.replaceChildren();
    if (this.mode === "local") {
      const b = button("Pause", () => this.host.pause?.()); b.classList.add("gh-bottom-pause");
      this.panelRoot.append(b);
    }
  }
  private serve(toward: Side): void {
    this.phase = "playing"; this.puck = body(W / 2, H / 2, 40 * (Math.random() < .5 ? -1 : 1), toward === 0 ? -160 : 160);
    this.mallets = [body(W / 2, 65), body(W / 2, H - 65)];
    this.clearPointers(); this.timer = this.stall = this.cpuClock = this.soundClock = 0;
    this.committed = false; this.playControls();
  }
  private resetShot(): void {
    const shot = SHOTS[this.shotNumber]!;
    this.phase = "playing"; this.puck = body(shot.puck.x, shot.puck.y);
    this.mallets = [body(W / 2, 65), body(shot.mallet.x, shot.mallet.y)];
    this.clearPointers(); this.committed = false; this.flight = 0;
    this.bank = { contacts: 0, valid: false }; this.playControls();
  }
  private finishAttempt(result: string): void {
    this.phase = "attempt"; this.clearPointers(); this.message = result;
    if (result === "Made!") { this.made++; this.host.sfx("roundClear"); this.host.buzz([25, 30, 25]); }
    else this.host.sfx("roundFail");
    this.panelRoot.replaceChildren();
    const panel = el("section", "gh-dialog");
    panel.append(el("h2", "", result), el("p", "", `Shot ${this.shotNumber + 1} of 5 · ${this.made * 100} / 500`),
      button(this.shotNumber === SHOTS.length - 1 ? "See result" : "Next shot", () => {
        if (++this.shotNumber === SHOTS.length) this.finish(); else this.resetShot();
      }, true));
    this.panelRoot.append(panel);
  }
  private goal(scorer: Side): void {
    this.score[scorer]++; this.phase = "goal"; this.timer = .65;
    this.nextServe = scorer === 0 ? 1 : 0;
    this.message = scorer === 1 ? (this.mode === "local" ? "CYAN SCORES!" : "YOU SCORE!") : (this.mode === "local" ? "PINK SCORES!" : "CPU SCORES!");
    this.clearPointers(); this.host.sfx("roundClear"); this.host.buzz([30, 35, 30]);
    if (this.score[scorer] === 5) this.finish();
  }
  private finish(): void {
    this.phase = "result"; this.clearPointers(); this.panelRoot.replaceChildren();
    const panel = el("section", "gh-panel gh-result");
    let title: string, details: string;
    if (this.mode === "bank") {
      recordBank(this.records, this.guide, this.made * 100);
      title = `${this.made * 100} / 500`;
      details = `${this.made} of 5 made · Local best ${this.records.bank[bankKey(this.guide)] ?? 0} / 500`;
    } else {
      const bottomWon = this.score[1] === 5;
      title = this.mode === "local" ? (bottomWon ? "CYAN WINS!" : "PINK WINS!") : (bottomWon ? "YOU WIN!" : "CPU WINS");
      details = this.mode === "local" ? `Cyan ${this.score[1]} – Pink ${this.score[0]}` : `You ${this.score[1]} – CPU ${this.score[0]}`;
      if (this.mode === "classic") {
        recordMatch(this.records, this.difficulty, bottomWon);
        details += ` · Streak ${this.records[this.difficulty].streak}`;
      }
    }
    saveRecords(this.records);
    panel.append(el("h1", "gh-title", title), el("p", "", details), el("p", "gh-muted", "Records saved on this device."),
      button(this.mode === "bank" ? "Retry all five" : "Rematch", () => this.begin(this.mode), true),
      button("Change mode", () => this.menu()), button("Back to arcade", () => this.host.exitToArcade?.()));
    this.panelRoot.append(panel);
  }

  private updateCpu(dt: number): void {
    this.cpuClock -= dt;
    const expert = this.difficulty === "expert";
    if (this.cpuClock > 0) return;
    this.cpuClock = expert ? .075 : .18;
    let x = this.puck.x;
    if (this.puck.vy < -30 && this.puck.y > 72) {
      x += this.puck.vx * ((72 - this.puck.y) / this.puck.vy);
      if (expert) { const lane = W - 2 * R; const wrap = ((x - R) % (lane * 2) + lane * 2) % (lane * 2); x = R + (wrap > lane ? lane * 2 - wrap : wrap); }
      else x += (Math.random() - .5) * 65;
    }
    const attacking = this.puck.y < H / 2 - 5 && this.puck.vy > -200;
    this.targets[0] = clampTarget({ x: attacking ? this.puck.x : clamp(x, 65, W - 65), y: attacking ? this.puck.y - 26 : 62 }, 0);
  }
  private handleContact(event: Contact): boolean {
    if (event.kind === "strike" || event.kind === "rail" || event.kind === "post" || event.kind === "end" || event.kind === "corner") {
      if (this.soundClock <= 0) { this.host.sfx(event.kind === "strike" ? "dropKnock" : "marbleClick"); this.soundClock = .045; }
    }
    if (this.mode !== "bank") {
      if (event.kind === "goal") { this.goal(event.scorer); return true; }
      return false;
    }
    if (event.kind === "strike" && !this.committed && event.speed >= MIN_LAUNCH) {
      this.committed = true; this.clearPointers(); return false;
    }
    if (this.committed) {
      const result = checkBank(this.bank, SHOTS[this.shotNumber]!, event);
      if (result) { this.finishAttempt(result); return true; }
    }
    return false;
  }
  update(dt: number, input: InputSnapshot): void {
    if (this.paused) return;
    const l = this.layout(), key = `${l.x}/${l.y}/${l.scale}`;
    if (key !== this.layoutKey) { this.layoutKey = key; this.clearPointers(); }
    if (this.phase === "goal") {
      if ((this.timer -= dt) <= 0) this.serve(this.nextServe);
      return;
    }
    if (this.phase !== "playing") return;
    if (!this.committed && (input.axisX || input.axisY)) {
      const m = this.targets[1];
      this.targets[1] = clampTarget({ x: m.x + 490 * input.axisX * dt, y: m.y + 490 * input.axisY * dt }, 1);
    }
    const count = Math.max(1, Math.ceil(dt / SUBSTEP)), step = dt / count;
    for (let i = 0; i < count; i++) {
      this.soundClock -= step;
      if (this.mode === "classic") this.updateCpu(step);
      if (!this.committed) moveMallet(this.mallets[1], this.targets[1], 1, MAX_MALLET, step);
      if (this.mode !== "bank") moveMallet(this.mallets[0], this.targets[0], 0, this.mode === "local" ? MAX_MALLET : this.difficulty === "expert" ? 490 : 350, step);
      const events = stepPuck(this.puck, [this.mode === "bank" ? null : this.mallets[0], this.committed ? null : this.mallets[1]], step);
      for (const event of events) if (this.handleContact(event)) return;
      if (this.mode === "bank") {
        if (!this.committed) { const s = SHOTS[this.shotNumber]!.puck; this.puck = body(s.x, s.y); }
        else {
          this.flight += step;
          if (this.flight >= 8 || speed(this.puck) < 20) { this.finishAttempt("Miss — puck stopped."); return; }
        }
      } else {
        this.stall = speed(this.puck) < 35 ? this.stall + step : 0;
        if (this.stall >= 2.5) {
          this.serve(Math.random() < .5 ? 0 : 1); return;
        }
      }
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    const v = this.host.view, l = this.layout();
    ctx.fillStyle = "#060a1d"; ctx.fillRect(0, 0, v.w, v.h);
    if (this.phase === "menu" || this.phase === "result") return;
    ctx.save(); ctx.translate(l.x, l.y); ctx.scale(l.scale, l.scale);
    ctx.fillStyle = "#0a1630"; ctx.beginPath(); ctx.roundRect(0, 0, W, H, CORNER); ctx.fill();
    ctx.strokeStyle = "#152c49"; ctx.lineWidth = 1;
    for (let x = 20; x < W; x += 20) { ctx.beginPath(); ctx.moveTo(x, 13); ctx.lineTo(x, H - 13); ctx.stroke(); }
    for (let y = 20; y < H; y += 20) { ctx.beginPath(); ctx.moveTo(13, y); ctx.lineTo(W - 13, y); ctx.stroke(); }
    ctx.strokeStyle = "#324f76"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 45, 0, Math.PI * 2); ctx.stroke();
    for (const side of [0, 1] as const) {
      const y = side === 0 ? 0 : H;
      ctx.strokeStyle = COLORS[side]; ctx.lineWidth = 4;
      ctx.shadowColor = COLORS[side]; ctx.shadowBlur = this.host.settings.reducedMotion ? 0 : 9;
      ctx.beginPath(); ctx.moveTo(GOAL_L, y); ctx.lineTo(CORNER, y);
      ctx.quadraticCurveTo(0, y, 0, y + (side === 0 ? CORNER : -CORNER));
      ctx.lineTo(0, H / 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(GOAL_R, y); ctx.lineTo(W - CORNER, y);
      ctx.quadraticCurveTo(W, y, W, y + (side === 0 ? CORNER : -CORNER));
      ctx.lineTo(W, H / 2); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = COLORS[side];
      for (const x of [GOAL_L, GOAL_R]) { ctx.beginPath(); ctx.arc(x, y, POST, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = COLORS[side]; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(W / 2, y, 65, side === 0 ? 0 : Math.PI, side === 0 ? Math.PI : Math.PI * 2); ctx.stroke();
    }
    if (this.mode === "bank") {
      const shot = SHOTS[this.shotNumber]!;
      const x = shot.side === "left" ? 0 : W;
      ctx.strokeStyle = AMBER; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, shot.lo); ctx.lineTo(x, shot.hi); ctx.stroke();
      if (this.guide && !this.committed) {
        const ry = shot.puck.y + (shot.sample.y / shot.sample.x) * ((shot.side === "left" ? R : W - R) - shot.puck.x);
        ctx.strokeStyle = "#ffc971aa"; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(shot.puck.x, shot.puck.y); ctx.lineTo(shot.side === "left" ? R : W - R, ry); ctx.lineTo(W / 2, 0); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    for (const side of [0, 1] as const) {
      if (side === 0 && this.mode === "bank") continue;
      const m = this.mallets[side]; this.drawMallet(ctx, m.x, m.y, M, COLORS[side], side === 0 ? "2" : "1");
    }
    const p = this.puck;
    ctx.shadowColor = "#78e7ff"; ctx.shadowBlur = this.host.settings.reducedMotion ? 0 : 13;
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    if (this.phase === "goal") { ctx.fillStyle = "#05091dcc"; ctx.fillRect(0, H / 2 - 27, W, 54); ctx.fillStyle = "#fff"; ctx.font = "bold 23px system-ui"; ctx.textAlign = "center"; ctx.fillText(this.message, W / 2, H / 2 + 8); }
    ctx.restore();
    const top = l.y - 18, bottom = l.y + H * l.scale + 25;
    if (this.mode !== "local") {
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#f2f8ff"; ctx.font = "bold 18px system-ui";
      ctx.fillText("GLOW HOCKEY", v.w / 2, v.insetTop + 25);
      ctx.fillStyle = CYAN; ctx.font = "11px system-ui";
      if (top > v.insetTop + 62) ctx.fillText(this.mode === "bank" ? "BANK SHOTS" : "CLASSIC · " + this.difficulty.toUpperCase(), v.w / 2, v.insetTop + 44);
    }
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "bold 17px system-ui";
    if (this.mode === "bank") {
      ctx.fillStyle = AMBER; ctx.fillText(`SHOT ${Math.min(5, this.shotNumber + 1)} / 5  ·  ${this.made * 100} / 500`, v.w / 2, top);
      ctx.fillStyle = "#d0dcec"; ctx.font = "13px system-ui"; ctx.fillText(this.committed ? "Watch the puck" : "Aim, then swipe through the puck", v.w / 2, bottom);
    } else {
      const local = this.mode === "local";
      ctx.fillStyle = PINK;
      if (local) { ctx.save(); ctx.translate(v.w / 2, top); ctx.rotate(Math.PI); ctx.fillText(`PINK ${this.score[0]}  /  5`, 0, 0); ctx.restore(); }
      else ctx.fillText(`CPU ${this.score[0]}  /  5`, v.w / 2, top);
      ctx.fillStyle = CYAN; ctx.fillText(`${local ? "CYAN" : "YOU"} ${this.score[1]}  /  5`, v.w / 2, bottom);
    }
    ctx.textBaseline = "alphabetic";
  }
  private drawMallet(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, label: string): void {
    ctx.shadowColor = color; ctx.shadowBlur = this.host.settings.reducedMotion ? 0 : 14;
    ctx.fillStyle = "#132442"; ctx.strokeStyle = color; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r * .58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#081021"; ctx.font = "bold 14px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(label, x, y);
  }
}

export const glowHockeyModule: GameModule = {
  id: "glow-hockey",
  title: "GLOW HOCKEY",
  blurb: "Neon air hockey: take on the CPU, bank trick shots, or challenge a friend.",
  accent: CYAN,
  beta: true,
  noLeaderboard: true,
  iconImage: cover,
  howToPlay: [
    "Drag anywhere on your half to move your mallet. Lift and regrip without jumping.",
    "Classic: score five goals before the CPU. Standard is gentler than Expert.",
    "Bank Shots: strike once, hit the amber rail, and score in the far goal. One hundred points per legal shot.",
    "Local Two Player: each person drags on their own half. First to five wins.",
    "On desktop, move with the mouse drag or Arrow/WASD keys.",
  ],
  drawIcon(ctx, size) {
    ctx.fillStyle = "#08142b"; ctx.fillRect(0, 0, size, size);
    for (const [x, y, color] of [[.27, .72, CYAN], [.72, .27, PINK]] as const) {
      ctx.strokeStyle = color; ctx.lineWidth = size * .05; ctx.beginPath(); ctx.arc(x * size, y * size, size * .18, 0, 2 * Math.PI); ctx.stroke();
    }
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(size / 2, size / 2, size * .075, 0, 2 * Math.PI); ctx.fill();
  },
  create(host, start) { return new GlowHockey(host, start); },
};
