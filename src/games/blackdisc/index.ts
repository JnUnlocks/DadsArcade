/**
 * PASS THE DISC -- pass it, guess it, don't get caught holding it.
 *
 * Called BLACK DISC until v0.27.1. The id is still `black-disc`: it keys the
 * play counts and saved settings, so it never changes.
 *
 * A phone-passing word game for the whole family: one team describes words
 * from a category to their own teammates while the timer runs, tapping GOT IT
 * to pass the disc onward with every correct guess. Whoever is holding it
 * when the buzzer goes loses a point to the other team. First to the target
 * score (seven unless the family picks another) wins.
 *
 * This is the one cabinet in the arcade with no playfield to simulate -- it's
 * entirely a DOM overlay (see GameInstance.extraControls), because the whole
 * game is a phone changing hands around a table. The canvas underneath never
 * gets seen, so render() has nothing to draw and hud() reports nothing the
 * shell would show.
 *
 * No leaderboard: it's Team 1 vs Team 2, not individual players, and there's
 * nothing to rank a "best" run by that a personal high score would mean
 * anything against.
 *
 * The one thing borrowed from the real electronic disc: you're never shown
 * exactly how much time is left. A loading bar stands in for the numeric
 * countdown, and the tick starts slow and quiet-ish and audibly speeds up and
 * gets louder as the buzzer gets close -- close enough to guess, never close
 * enough to count down from.
 *
 * The handover is the delicate moment. After GOT IT the word is covered until
 * the new holder taps the card, so nobody reads it over a shoulder while the
 * phone changes hands. A mistaken GOT IT can be taken back, but only by
 * holding a button, only once a round, only for a few seconds after the pass
 * and never once the buzzer feels close -- otherwise "undo" would be a way to
 * throw the disc back to the other team just before it goes off.
 */

import type { SoundName } from "../../core/audio.ts";
import type { GameHost, GameInstance, GameModule, HudState } from "../../core/game.ts";
import type { InputSnapshot } from "../../core/input.ts";
import { drawDiscIcon } from "./render.ts";
import { STATE_FACTS, STATES } from "./states.ts";
import { CATEGORIES, type DiscCategory } from "./words.ts";

/** Every deck words are drawn from: the themes, then one per state. */
const DECKS: readonly DiscCategory[] = [...CATEGORIES, ...STATES];

/** "Play to" choices: first team to this many points wins the match. */
const TARGETS = [5, 7, 10] as const;
const DEFAULT_TARGET = 7;

const DURATIONS = [45, 60, 90] as const;
const DEFAULT_DURATION = 60;

const TEAM_NAMES: readonly [string, string] = ["Team 1", "Team 2"];
/** Long enough for "The Grandkids", short enough to fit a score card. */
const TEAM_NAME_MAX = 14;

/** Team names, play-to score and buzzer length, remembered on this device. */
const PREFS_KEY = "blackdisc.prefs";
/** Words drawn so far in each category, so a reshuffle waits for the whole list. */
const SEEN_KEY = "blackdisc.seen";

/** Tick cadence at the very start of a round, in milliseconds. */
const TICK_START_MS = 820;
/** Tick cadence right before the buzzer, in milliseconds. */
const TICK_END_MS = 140;
/** >1 keeps most of the round relaxed, then accelerates hard near the end. */
const TICK_CURVE = 1.7;

/** The bar (and its caption) switch to "urgent" inside the last this-much. */
const URGENT_FRACTION = 0.16;

/**
 * Seconds knocked off the clock for every SKIP after the first free one.
 *
 * The first skip in a round is free -- a hard word shouldn't cost you the
 * round -- but unlimited free skips would let a team just cycle past
 * everything until an easy one turns up. Charging the clock instead of
 * capping the count keeps the only rule the game already has ("the clock is
 * the whole tension") rather than adding a second resource to track.
 */
const SKIP_PENALTY_SECONDS = 4;

/**
 * After a GOT IT, further taps are ignored for this long. In the scramble a
 * double tap is easy, and the second one passed the disc straight back to
 * the team that just guessed it.
 */
const PASS_LOCKOUT_MS = 450;

/** How long after a GOT IT the pass can still be undone, in game seconds. */
const UNDO_WINDOW_SECONDS = 5;
/** How long UNDO has to be held down. A brush of the thumb won't do it. */
const UNDO_HOLD_SECONDS = 1;

/** How long a flashed caption (e.g. the skip-cost warning) stays up. */
const CAPTION_FLASH_SECONDS = 1.4;

/**
 * Which flavour of tick to play, by how far through the round we are. Five
 * discrete sounds standing in for a continuous ramp -- the shared audio
 * engine plays named one-shots, not parameterised tones, so cadence does the
 * smooth part and these five steps do the "louder and higher" part.
 */
const TICK_STAGES: ReadonlyArray<{ at: number; sound: SoundName }> = [
  { at: 0, sound: "discTick1" },
  { at: 0.35, sound: "discTick2" },
  { at: 0.6, sound: "discTick3" },
  { at: 0.8, sound: "discTick4" },
  { at: 0.92, sound: "discTick5" },
];

interface TeamRefs {
  card: HTMLElement;
  nameEl: HTMLElement;
  scoreValue: HTMLElement;
  minus: HTMLButtonElement;
  plus: HTMLButtonElement;
}

type Phase = "setup" | "play" | "result";

interface DiscPrefs {
  names: [string, string];
  target: number;
  duration: number;
}

/** The pass a held UNDO would take back. */
interface LastPass {
  /** Who had the disc before GOT IT. */
  team: 0 | 1;
  /** The word they had, which goes back to them. */
  word: string;
  /** this.time at the pass. */
  at: number;
}

export class BlackDisc implements GameInstance {
  private readonly root = document.createElement("div");
  private readonly bodyEl = document.createElement("div");
  private readonly setupSection: HTMLElement;
  private readonly playSection: HTMLElement;
  private readonly resultSection: HTMLElement;
  private readonly rulesDetails: HTMLDetailsElement;
  private readonly celebrationEl: HTMLElement;

  private teamRefs!: [TeamRefs, TeamRefs];
  private readonly categoryButtons: HTMLButtonElement[] = [];
  private readonly stateButtons: HTMLButtonElement[] = [];
  private statePickerEl!: HTMLElement;
  /** The state to go back to when State Facts is picked again. */
  private stateId = STATES[0]!.id;
  private durationSelect!: HTMLSelectElement;
  private targetSelect!: HTMLSelectElement;
  private readonly nameInputs: HTMLInputElement[] = [];
  private starterSelect!: HTMLSelectElement;
  private startButton!: HTMLButtonElement;

  private roundLabelEl!: HTMLElement;
  private turnLabelEl!: HTMLElement;
  private meterWrapEl!: HTMLElement;
  private meterFillEl!: HTMLElement;
  private meterCaptionEl!: HTMLElement;
  private cardEl!: HTMLElement;
  private coverEl!: HTMLButtonElement;
  private coverLabelEl!: HTMLElement;
  private phraseEl!: HTMLElement;
  private factEl!: HTMLElement;
  private categoryTagEl!: HTMLElement;
  private gotItButton!: HTMLButtonElement;
  private ruleBreakButton!: HTMLButtonElement;
  private skipButton!: HTMLButtonElement;
  private cancelButton!: HTMLButtonElement;
  private playHintEl!: HTMLElement;
  private undoButton!: HTMLButtonElement;

  private resultLabelEl!: HTMLElement;
  private resultTitleEl!: HTMLElement;
  private resultTextEl!: HTMLElement;
  private nextButton!: HTMLButtonElement;
  private settingsLinkButton!: HTMLButtonElement;
  private newGameButton!: HTMLButtonElement;

  private phase: Phase = "setup";
  private category = CATEGORIES[0]!.id;
  private durationSeconds: number = DEFAULT_DURATION;
  private target: number = DEFAULT_TARGET;
  private names: [string, string] = [TEAM_NAMES[0], TEAM_NAMES[1]];

  private scores: [number, number] = [0, 0];
  private team: 0 | 1 = 0;
  private round = 1;

  private total = DEFAULT_DURATION;
  private remaining = DEFAULT_DURATION;
  private tickTimer = 0;
  private time = 0;

  /** Skips used this round. The first is free; the rest cost time. */
  private skipsUsed = 0;
  /** Counts down while a flashed caption (e.g. the skip warning) is showing. */
  private captionFlashTimer = 0;
  /** performance.now() of the last GOT IT, for the double-tap guard. */
  private lastPassAt = -Infinity;
  /** True while the word is covered, waiting for the new holder's tap. */
  private concealed = false;
  /** The pass UNDO would reverse, or null once it can't be. */
  private lastPass: LastPass | null = null;
  /** UNDO is once a round. */
  private undoUsed = false;
  /** this.time when the UNDO hold began, or null when it isn't held. */
  private undoHoldStart: number | null = null;

  /** Shuffled draw piles, refilled and reshuffled once a category runs dry. */
  private readonly bag: Record<string, string[]> = {};
  /**
   * Words already drawn, per category, kept on the phone. Without it every
   * visit started a fresh shuffle, so leaving and coming back on the same
   * game night served words the table had just played.
   */
  private readonly seen: Record<string, Set<string>> = loadSeen();

  constructor(private readonly host: GameHost) {
    this.root.className = "disc-root";

    const prefs = loadPrefs();
    this.names = prefs.names;
    this.target = prefs.target;
    this.durationSeconds = prefs.duration;

    this.root.append(this.buildScores());

    // Everything under the scoreboard scrolls on its own, so the scores stay
    // put and nothing slides up under the shell's pause button.
    const body = this.bodyEl;
    body.className = "disc-body";

    const stage = document.createElement("div");
    stage.className = "disc-stage";
    this.setupSection = this.buildSetup();
    this.playSection = this.buildPlay();
    this.resultSection = this.buildResult();
    this.playSection.hidden = true;
    this.resultSection.hidden = true;
    stage.append(this.setupSection, this.playSection, this.resultSection);

    this.rulesDetails = this.buildRules();
    body.append(stage, this.rulesDetails);
    this.root.append(body);

    this.celebrationEl = document.createElement("div");
    this.celebrationEl.className = "disc-celebration";
    this.celebrationEl.setAttribute("aria-hidden", "true");
    this.root.append(this.celebrationEl);
  }

  extraControls(): HTMLElement {
    return this.root;
  }

  // ----- Loop -----

  update(dt: number, _input: InputSnapshot): void {
    this.time += dt;
    if (this.phase !== "play") return;

    if (this.captionFlashTimer > 0) {
      this.captionFlashTimer = Math.max(0, this.captionFlashTimer - dt);
    }

    this.remaining = Math.max(0, this.remaining - dt);
    this.updateMeter();

    this.tickTimer -= dt;
    if (this.tickTimer <= 0) {
      if (this.remaining > 0) this.playTick();
      const frac = this.total > 0 ? 1 - this.remaining / this.total : 1;
      const eased = Math.pow(Math.min(1, Math.max(0, frac)), TICK_CURVE);
      this.tickTimer = (TICK_START_MS + (TICK_END_MS - TICK_START_MS) * eased) / 1000;
    }

    if (this.remaining <= 0) {
      this.finish("buzz");
      return;
    }

    // Driven from the game clock rather than a setTimeout, so a pause in the
    // middle of a hold can't fire it.
    if (this.undoHoldStart !== null && this.time - this.undoHoldStart >= UNDO_HOLD_SECONDS) {
      this.undoPass();
    }
    this.refreshUndo();
  }

  render(_ctx: CanvasRenderingContext2D, _alpha: number): void {
    // Nothing to draw -- the DOM panel covers the whole screen while this
    // game is running.
  }

  hud(): HudState {
    return { lives: 0, progress: this.round, progressLabel: "Round" };
  }

  // ----- Round flow -----

  private beginRound(): void {
    this.total = this.durationSeconds;
    this.remaining = this.total;
    this.tickTimer = TICK_START_MS / 1000;
    this.skipsUsed = 0;
    this.captionFlashTimer = 0;
    this.skipButton.textContent = "SKIP";
    this.lastPass = null;
    this.undoUsed = false;
    this.cancelUndoHold();
    this.pickPhrase();
    // Whoever tapped START or NEXT ROUND is already holding it.
    this.setConcealed(false);
    this.updateTurnLabel();
    this.roundLabelEl.textContent = `ROUND ${this.round} · FIRST TO ${this.target}`;
    this.updateMeter();
    this.setControlsEnabled(false);
    this.showSection("play");
    this.host.sfx("discRoundStart");
  }

  private finish(kind: "buzz" | "rule"): void {
    if (this.phase !== "play") return;
    this.cancelUndoHold();
    this.lastPass = null;
    const loser = this.team;
    const winner = other(this.team);
    this.scores[winner] = Math.min(this.target, this.scores[winner] + 1);
    this.round += 1;
    this.renderScores();
    this.setControlsEnabled(true);
    this.host.sfx(kind === "rule" ? "discRuleBreak" : "discBuzz");
    // The disc buzzes in the hand of whoever's holding it.
    this.host.buzz(kind === "rule" ? [60, 50, 60] : [400]);

    if (this.scores[winner] >= this.target) {
      this.celebrate(winner);
      return;
    }

    this.resultLabelEl.textContent = kind === "rule" ? "RULE BREAK!" : "BUZZ!";
    this.resultTitleEl.textContent = `${this.teamName(winner)} +1`;
    this.resultTextEl.textContent =
      kind === "rule"
        ? `${this.teamName(loser)} broke a rule. ${this.teamName(winner)} gets the point.`
        : `${this.teamName(loser)} was holding the disc when it buzzed.`;
    this.nextButton.hidden = false;
    this.newGameButton.textContent = "NEW GAME";
    this.showSection("result");
  }

  private celebrate(winner: 0 | 1): void {
    this.resultLabelEl.textContent = `FIRST TO ${this.target} · CHAMPIONS`;
    // Not "X wins!": with names like "The Kids" that reads wrong.
    this.resultTitleEl.textContent = `🏆 ${this.teamName(winner)}`;
    this.resultTextEl.textContent =
      `Final score: ${this.teamName(0)} ${this.scores[0]} — ${this.scores[1]} ${this.teamName(1)}. ` +
      "Time for a victory dance!";
    this.nextButton.hidden = true;
    this.newGameButton.textContent = "PLAY AGAIN";
    this.showSection("result");
    this.spawnConfetti();
    this.host.sfx("discWin");
    this.host.buzz([100, 60, 100, 60, 350]);
  }

  private cancelRound(): void {
    if (this.phase !== "play") return;
    if (!window.confirm("End this round without awarding a point?")) return;
    this.cancelUndoHold();
    this.setControlsEnabled(true);
    this.starterSelect.value = String(this.team);
    this.showSection("setup");
    this.host.sfx("uiMove");
  }

  private newGame(): void {
    this.clearCelebration();
    this.scores = [0, 0];
    this.round = 1;
    this.team = 0;
    this.renderScores();
    this.refreshTargetOptions();
    this.nextButton.hidden = false;
    this.newGameButton.textContent = "NEW GAME";
    this.setControlsEnabled(true);
    this.starterSelect.value = "0";
    this.showSection("setup");
    this.host.sfx("uiSelect");
  }

  private adjustScore(index: 0 | 1, delta: number): void {
    if (this.phase === "play") return;
    this.scores[index] = Math.max(0, Math.min(this.target, this.scores[index] + delta));
    this.renderScores();
    this.refreshTargetOptions();
    this.host.sfx("uiMove");
    if (this.scores[index] >= this.target) this.celebrate(index);
    else if (this.phase === "result" && this.nextButton.hidden && !this.isWon()) {
      // The winning point was a slip of the thumb: play on.
      this.clearCelebration();
      this.resultLabelEl.textContent = "SCORE FIXED";
      this.resultTitleEl.textContent = "Game on!";
      this.resultTextEl.textContent = `${this.teamName(0)} ${this.scores[0]} — ${this.scores[1]} ${this.teamName(1)}.`;
      this.nextButton.hidden = false;
      this.newGameButton.textContent = "NEW GAME";
    }
  }

  private isWon(): boolean {
    return Math.max(this.scores[0], this.scores[1]) >= this.target;
  }

  // ----- Phrase draw -----

  private pickPhrase(): void {
    const cat = findCategory(this.category);
    const seen = (this.seen[cat.id] ??= new Set());
    let pile = this.bag[cat.id];
    if (!pile || pile.length === 0) {
      let fresh = cat.words.filter((w) => !seen.has(w));
      if (fresh.length === 0) {
        // Every word has been played: start the deck over, but not with the
        // one that's on the card right now.
        seen.clear();
        const showing = this.phraseEl.textContent ?? "";
        fresh = cat.words.filter((w) => w !== showing);
      }
      pile = shuffled(fresh);
      this.bag[cat.id] = pile;
    }
    const word = pile.pop();
    if (word === undefined) return;
    seen.add(word);
    saveSeen(this.seen);
    this.showWord(word);
  }

  /** Puts a word on the card, with its fact when the deck has them. */
  private showWord(word: string): void {
    const cat = findCategory(this.category);
    this.phraseEl.textContent = word;
    this.factEl.textContent = cat.facts?.[word] ?? "";
    this.factEl.hidden = this.concealed || !this.factEl.textContent;
    this.categoryTagEl.textContent = cat.facts ? `${STATE_FACTS.label} · ${cat.label}` : cat.label;
  }

  // ----- Timer audio/visuals -----

  private playTick(): void {
    const frac = this.total > 0 ? 1 - this.remaining / this.total : 0;
    let sound: SoundName = "discTick1";
    for (const stage of TICK_STAGES) {
      if (frac >= stage.at) sound = stage.sound;
    }
    this.host.sfx(sound);
  }

  private updateMeter(): void {
    const frac = this.total > 0 ? this.remaining / this.total : 0;
    this.meterFillEl.style.width = `${Math.max(0, Math.min(100, frac * 100))}%`;
    const urgent = frac <= URGENT_FRACTION;
    this.meterWrapEl.classList.toggle("is-urgent", urgent);
    // A flashed message (e.g. "that skip cost you time") stands until its own
    // timer runs out, rather than being overwritten the very next frame.
    if (this.captionFlashTimer > 0) return;
    this.meterCaptionEl.classList.remove("is-flash");
    this.meterCaptionEl.textContent = urgent
      ? "FEELS CLOSE — BETTER HURRY"
      : "PASS IT ON — NO PEEKING AT THE CLOCK";
  }

  /** A quick pop on the phrase card so the next holder sees it's a new word. */
  private flashCard(): void {
    if (this.host.settings.reducedMotion) return;
    this.cardEl.classList.remove("is-new");
    void this.cardEl.offsetWidth; // restart the animation
    this.cardEl.classList.add("is-new");
  }

  /** Briefly replace the meter caption, e.g. to call out a skip's cost. */
  private flashCaption(text: string): void {
    this.meterCaptionEl.textContent = text;
    this.meterCaptionEl.classList.add("is-flash");
    this.captionFlashTimer = CAPTION_FLASH_SECONDS;
  }

  // ----- Small helpers -----

  private teamName(index: 0 | 1): string {
    return this.names[index];
  }

  /** A name typed on the setup screen. Blank goes back to "Team 1"/"Team 2". */
  private setTeamName(index: 0 | 1, raw: string): void {
    const name = raw.replace(/\s+/g, " ").trim().slice(0, TEAM_NAME_MAX);
    this.names[index] = name || TEAM_NAMES[index];
    this.teamRefs[index].nameEl.textContent = this.names[index];
    const option = this.starterSelect.options[index];
    if (option) option.textContent = this.names[index];
    this.persist();
  }

  private persist(): void {
    savePrefs({ names: this.names, target: this.target, duration: this.durationSeconds });
  }

  /**
   * A play-to score at or below a score already on the board would end the
   * game the moment it started, so those are greyed out until NEW GAME.
   */
  private refreshTargetOptions(): void {
    const best = Math.max(this.scores[0], this.scores[1]);
    for (const option of Array.from(this.targetSelect.options)) {
      option.disabled = Number(option.value) <= best;
    }
  }

  // ----- Handover: cover the word until the new holder taps -----

  private setConcealed(concealed: boolean): void {
    this.concealed = concealed;
    this.cardEl.classList.toggle("is-concealed", concealed);
    this.coverEl.hidden = !concealed;
    this.phraseEl.hidden = concealed;
    this.factEl.hidden = concealed || !this.factEl.textContent;
    this.categoryTagEl.hidden = concealed;
    this.gotItButton.disabled = concealed;
    this.skipButton.disabled = concealed;
    if (concealed) {
      this.coverLabelEl.textContent = this.teamName(this.team);
      this.coverEl.classList.toggle("is-team-a", this.team === 0);
      this.coverEl.classList.toggle("is-team-b", this.team === 1);
    }
  }

  private reveal(): void {
    if (this.phase !== "play" || !this.concealed) return;
    this.setConcealed(false);
    this.flashCard();
    this.host.sfx("uiSelect");
  }

  // ----- Undo: hold to take back the last GOT IT -----

  /** Whether UNDO may be used right now. See the header for why it's so fussy. */
  private undoAvailable(): boolean {
    if (this.phase !== "play" || this.undoUsed || !this.lastPass) return false;
    if (this.time - this.lastPass.at > UNDO_WINDOW_SECONDS) return false;
    const frac = this.total > 0 ? this.remaining / this.total : 0;
    return frac > URGENT_FRACTION;
  }

  /**
   * Shows UNDO in the hint's place while it can be used. It takes the same
   * room as the hint, so nothing on screen jumps when it appears.
   */
  private refreshUndo(): void {
    const available = this.undoAvailable();
    if (!available && this.undoHoldStart !== null) this.cancelUndoHold();
    this.undoButton.hidden = !available;
    this.playHintEl.hidden = available;
    if (available && this.lastPass) {
      const label = `HOLD TO UNDO · back to ${this.teamName(this.lastPass.team)}`;
      if (this.undoButton.textContent !== label) this.undoButton.textContent = label;
    }
  }

  private startUndoHold(): void {
    if (!this.undoAvailable() || this.undoHoldStart !== null) return;
    this.undoHoldStart = this.time;
    this.undoButton.style.setProperty("--hold", `${UNDO_HOLD_SECONDS}s`);
    this.undoButton.classList.add("is-holding");
  }

  private cancelUndoHold(): void {
    this.undoHoldStart = null;
    this.undoButton?.classList.remove("is-holding");
  }

  private undoPass(): void {
    this.cancelUndoHold();
    const pass = this.lastPass;
    if (!pass || !this.undoAvailable()) return;

    // The word just drawn for the other team goes back on the pile unseen.
    const current = this.phraseEl.textContent ?? "";
    if (current) {
      this.bag[this.category]?.push(current);
      this.seen[this.category]?.delete(current);
      saveSeen(this.seen);
    }

    this.team = pass.team;
    this.showWord(pass.word);
    this.lastPass = null;
    this.undoUsed = true;
    this.updateTurnLabel();
    this.setConcealed(true);
    this.refreshUndo();
    this.flashCaption(`PASS UNDONE — BACK TO ${this.teamName(pass.team).toUpperCase()}`);
    this.host.sfx("uiMove");
    this.host.buzz(30);
  }

  private updateTurnLabel(): void {
    this.turnLabelEl.textContent = `${this.teamName(this.team)} has the disc`;
    this.turnLabelEl.classList.toggle("is-team-a", this.team === 0);
    this.turnLabelEl.classList.toggle("is-team-b", this.team === 1);
  }

  private renderScores(): void {
    this.teamRefs[0].scoreValue.textContent = String(this.scores[0]);
    this.teamRefs[1].scoreValue.textContent = String(this.scores[1]);
  }

  private setControlsEnabled(enabled: boolean): void {
    for (const refs of this.teamRefs) {
      refs.minus.disabled = !enabled;
      refs.plus.disabled = !enabled;
    }
  }

  private showSection(name: Phase): void {
    this.setupSection.hidden = name !== "setup";
    this.playSection.hidden = name !== "play";
    this.resultSection.hidden = name !== "result";
    this.rulesDetails.open = false;
    this.bodyEl.scrollTop = 0;
    this.phase = name;
    if (name === "setup") this.refreshTargetOptions();
  }

  private spawnConfetti(): void {
    this.celebrationEl.replaceChildren();
    if (this.host.settings.reducedMotion) return;
    const colors = ["#dbff73", "#46e0ff", "#ff5fae", "#ffffff"];
    for (let i = 0; i < 48; i += 1) {
      const bit = document.createElement("i");
      bit.style.setProperty("--x", `${Math.random() * 100}%`);
      bit.style.setProperty("--delay", `${Math.random() * 1.5}s`);
      bit.style.setProperty("--spin", `${Math.random() * 1000 - 500}deg`);
      bit.style.background = colors[i % colors.length]!;
      this.celebrationEl.append(bit);
    }
  }

  private clearCelebration(): void {
    this.celebrationEl.replaceChildren();
  }

  // ----- DOM construction -----

  private buildScores(): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "disc-scores";
    wrap.setAttribute("aria-label", "Team scores");
    const a = this.buildTeamCard(0);
    const b = this.buildTeamCard(1);
    this.teamRefs = [a, b];
    wrap.append(a.card, b.card);
    return wrap;
  }

  private buildTeamCard(index: 0 | 1): TeamRefs {
    const card = document.createElement("div");
    card.className = `disc-team disc-team--${index === 0 ? "a" : "b"}`;

    const name = document.createElement("div");
    name.className = "disc-team-name";
    name.textContent = this.teamName(index);

    const row = document.createElement("div");
    row.className = "disc-team-row";

    const minus = document.createElement("button");
    minus.type = "button";
    minus.className = "disc-team-btn";
    minus.textContent = "−";
    minus.setAttribute("aria-label", `Subtract point from team ${index + 1}`);
    minus.addEventListener("click", () => this.adjustScore(index, -1));

    const scoreValue = document.createElement("strong");
    scoreValue.className = "disc-team-score";
    scoreValue.textContent = "0";

    const plus = document.createElement("button");
    plus.type = "button";
    plus.className = "disc-team-btn";
    plus.textContent = "+";
    plus.setAttribute("aria-label", `Add point to team ${index + 1}`);
    plus.addEventListener("click", () => this.adjustScore(index, 1));

    row.append(minus, scoreValue, plus);
    card.append(name, row);

    return { card, nameEl: name, scoreValue, minus, plus };
  }

  private buildSetup(): HTMLElement {
    const panel = document.createElement("div");
    panel.className = "disc-panel disc-setup";

    const title = document.createElement("h1");
    title.className = "disc-title";
    title.append("Pass it. Guess it. ");
    const em = document.createElement("em");
    em.textContent = "Don’t get buzzed.";
    title.append(em);

    const tagline = document.createElement("p");
    tagline.className = "disc-tagline";
    tagline.textContent =
      "One phone, two teams, and a disc that never tells you when it'll buzz.";

    const categoriesWrap = document.createElement("div");
    categoriesWrap.className = "disc-categories";
    for (const cat of CATEGORIES) {
      const button = this.buildCategoryButton(cat, () => this.pickCategory(cat.id));
      this.categoryButtons.push(button);
      categoriesWrap.append(button);
    }
    const statesButton = this.buildCategoryButton(STATE_FACTS, () => {
      this.pickCategory(this.stateId);
      this.statePickerEl.scrollIntoView({ block: "nearest" });
    });
    statesButton.setAttribute("aria-controls", "disc-states");
    this.categoryButtons.push(statesButton);
    this.statePickerEl = this.buildStatePicker();
    categoriesWrap.append(statesButton, this.statePickerEl);
    this.refreshCategories();

    const settingsWrap = document.createElement("div");
    settingsWrap.className = "disc-settings";

    const nameFields = ([0, 1] as const).map((index) => {
      const field = document.createElement("label");
      field.className = `disc-field disc-field--${index === 0 ? "a" : "b"}`;
      const label = document.createElement("span");
      label.className = "disc-field-label";
      label.textContent = `Team ${index + 1} name`;
      const input = document.createElement("input");
      input.type = "text";
      input.className = "disc-select disc-name-input";
      input.maxLength = TEAM_NAME_MAX;
      input.placeholder = TEAM_NAMES[index];
      input.autocomplete = "off";
      input.spellcheck = false;
      input.enterKeyHint = "done";
      // Left blank while it's the default, so the placeholder shows through
      // and there's nothing to delete before typing.
      input.value = this.names[index] === TEAM_NAMES[index] ? "" : this.names[index];
      input.addEventListener("input", () => this.setTeamName(index, input.value));
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") input.blur();
      });
      this.nameInputs.push(input);
      field.append(label, input);
      return field;
    });

    const durationField = document.createElement("label");
    durationField.className = "disc-field";
    const durationLabel = document.createElement("span");
    durationLabel.className = "disc-field-label";
    durationLabel.textContent = "Buzzer length";
    this.durationSelect = document.createElement("select");
    this.durationSelect.className = "disc-select";
    for (const seconds of DURATIONS) {
      const option = document.createElement("option");
      option.value = String(seconds);
      option.textContent = `${seconds} seconds`;
      option.selected = seconds === this.durationSeconds;
      this.durationSelect.append(option);
    }
    this.durationSelect.addEventListener("change", () => {
      this.durationSeconds = Number(this.durationSelect.value);
      this.persist();
    });
    durationField.append(durationLabel, this.durationSelect);

    const targetField = document.createElement("label");
    targetField.className = "disc-field";
    const targetLabel = document.createElement("span");
    targetLabel.className = "disc-field-label";
    targetLabel.textContent = "Play to";
    this.targetSelect = document.createElement("select");
    this.targetSelect.className = "disc-select";
    for (const points of TARGETS) {
      const option = document.createElement("option");
      option.value = String(points);
      option.textContent = `${points} points`;
      option.selected = points === this.target;
      this.targetSelect.append(option);
    }
    this.targetSelect.addEventListener("change", () => {
      this.target = Number(this.targetSelect.value);
      this.persist();
    });
    targetField.append(targetLabel, this.targetSelect);

    const starterField = document.createElement("label");
    starterField.className = "disc-field disc-field--wide";
    const starterLabel = document.createElement("span");
    starterLabel.className = "disc-field-label";
    starterLabel.textContent = "Starts with";
    this.starterSelect = document.createElement("select");
    this.starterSelect.className = "disc-select";
    for (const index of [0, 1] as const) {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = this.teamName(index);
      this.starterSelect.append(option);
    }
    starterField.append(starterLabel, this.starterSelect);

    settingsWrap.append(...nameFields, durationField, targetField, starterField);

    this.startButton = document.createElement("button");
    this.startButton.type = "button";
    this.startButton.className = "disc-btn disc-btn--primary";
    this.startButton.textContent = "START GAME";
    this.startButton.addEventListener("click", () => {
      this.team = Number(this.starterSelect.value) as 0 | 1;
      // CHANGE SETTINGS after a win, then START, is a new match, unless PLAY
      // TO was raised to keep this one going.
      if (this.isWon()) {
        this.scores = [0, 0];
        this.round = 1;
        this.renderScores();
      }
      this.clearCelebration();
      this.beginRound();
    });

    const hint = document.createElement("p");
    hint.className = "disc-hint";
    hint.textContent = "One phone. Two teams. Don't get caught holding it.";

    panel.append(title, tagline, categoriesWrap, settingsWrap, this.startButton, hint);
    return panel;
  }

  private pickCategory(id: string): void {
    this.category = id;
    if (STATES.some((s) => s.id === id)) this.stateId = id;
    this.refreshCategories();
    this.host.sfx("uiMove");
  }

  /** Lights up the picked row, and shows the states only under State Facts. */
  private refreshCategories(): void {
    const inStates = STATES.some((s) => s.id === this.category);
    const row = inStates ? STATE_FACTS.id : this.category;
    for (const btn of [...this.categoryButtons, ...this.stateButtons]) {
      const selected = btn.dataset.cat === row || btn.dataset.cat === this.category;
      btn.classList.toggle("is-selected", selected);
      btn.setAttribute("aria-pressed", String(selected));
    }
    this.statePickerEl.hidden = !inStates;
  }

  private buildStatePicker(): HTMLElement {
    const wrap = document.createElement("div");
    wrap.className = "disc-states";
    wrap.id = "disc-states";
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-label", "Pick a state");
    for (const state of STATES) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "disc-state";
      button.dataset.cat = state.id;
      const emoji = document.createElement("span");
      emoji.textContent = state.emoji;
      emoji.setAttribute("aria-hidden", "true");
      const label = document.createElement("b");
      label.textContent = state.label;
      button.append(emoji, label);
      button.addEventListener("click", () => this.pickCategory(state.id));
      this.stateButtons.push(button);
      wrap.append(button);
    }
    return wrap;
  }

  private buildCategoryButton(
    cat: Pick<DiscCategory, "id" | "label" | "emoji" | "hint">,
    onPick: () => void,
  ): HTMLButtonElement {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "disc-category";
    button.dataset.cat = cat.id;

    const emoji = document.createElement("span");
    emoji.className = "disc-cat-emoji";
    emoji.textContent = cat.emoji;
    emoji.setAttribute("aria-hidden", "true");

    const copy = document.createElement("span");
    copy.className = "disc-cat-copy";
    const label = document.createElement("b");
    label.className = "disc-cat-label";
    label.textContent = cat.label;
    const hint = document.createElement("small");
    hint.className = "disc-cat-hint";
    hint.textContent = cat.hint;
    copy.append(label, hint);

    const check = document.createElement("span");
    check.className = "disc-cat-check";
    check.textContent = "✓";
    check.setAttribute("aria-hidden", "true");

    button.append(emoji, copy, check);
    button.addEventListener("click", onPick);

    return button;
  }

  private buildPlay(): HTMLElement {
    const panel = document.createElement("div");
    panel.className = "disc-panel disc-play";

    this.roundLabelEl = document.createElement("span");
    this.roundLabelEl.className = "disc-round-tag";
    this.roundLabelEl.textContent = "ROUND 1";

    this.turnLabelEl = document.createElement("p");
    this.turnLabelEl.className = "disc-turn";

    this.meterWrapEl = document.createElement("div");
    this.meterWrapEl.className = "disc-meter";
    this.meterFillEl = document.createElement("div");
    this.meterFillEl.className = "disc-meter-fill";
    this.meterWrapEl.append(this.meterFillEl);

    this.meterCaptionEl = document.createElement("p");
    this.meterCaptionEl.className = "disc-meter-caption";
    this.meterCaptionEl.textContent = "PASS IT ON — NO PEEKING AT THE CLOCK";

    const card = document.createElement("div");
    card.className = "disc-card";
    this.cardEl = card;
    this.phraseEl = document.createElement("h1");
    this.phraseEl.className = "disc-phrase";
    this.factEl = document.createElement("p");
    this.factEl.className = "disc-fact";
    this.factEl.hidden = true;
    this.categoryTagEl = document.createElement("span");
    this.categoryTagEl.className = "disc-phrase-tag";

    // Fills the card after a pass. The whole card is the button, so the new
    // holder can't miss it.
    this.coverEl = document.createElement("button");
    this.coverEl.type = "button";
    this.coverEl.className = "disc-cover";
    this.coverEl.hidden = true;
    this.coverLabelEl = document.createElement("strong");
    this.coverLabelEl.className = "disc-cover-team";
    const coverCta = document.createElement("span");
    coverCta.className = "disc-cover-cta";
    coverCta.textContent = "TAP TO SEE YOUR WORD";
    const coverHint = document.createElement("small");
    coverHint.className = "disc-cover-hint";
    coverHint.textContent = "Got the phone? Tap here.";
    this.coverEl.append(this.coverLabelEl, coverCta, coverHint);
    this.coverEl.addEventListener("click", () => this.reveal());

    card.append(this.phraseEl, this.factEl, this.categoryTagEl, this.coverEl);

    this.gotItButton = document.createElement("button");
    this.gotItButton.type = "button";
    this.gotItButton.className = "disc-btn disc-btn--primary";
    this.gotItButton.textContent = "GOT IT! · Pass it on";
    this.gotItButton.addEventListener("click", () => {
      if (this.phase !== "play" || this.concealed) return;
      const now = performance.now();
      if (now - this.lastPassAt < PASS_LOCKOUT_MS) return;
      this.lastPassAt = now;
      this.cancelUndoHold();
      this.lastPass = { team: this.team, word: this.phraseEl.textContent ?? "", at: this.time };
      this.team = other(this.team);
      this.pickPhrase();
      this.updateTurnLabel();
      // Covered until the next holder has the phone and taps the card.
      this.setConcealed(true);
      this.refreshUndo();
      this.host.sfx("discPass");
    });

    this.ruleBreakButton = document.createElement("button");
    this.ruleBreakButton.type = "button";
    this.ruleBreakButton.className = "disc-btn disc-btn--danger";
    this.ruleBreakButton.textContent = "RULE BREAK · end round";
    this.ruleBreakButton.addEventListener("click", () => this.finish("rule"));

    const row = document.createElement("div");
    row.className = "disc-row";

    this.skipButton = document.createElement("button");
    this.skipButton.type = "button";
    this.skipButton.className = "disc-btn disc-btn--ghost";
    this.skipButton.textContent = "SKIP";
    this.skipButton.addEventListener("click", () => {
      if (this.phase !== "play" || this.concealed) return;
      this.skipsUsed += 1;

      if (this.skipsUsed === 1) {
        // The first skip in a round is free -- a hard word shouldn't cost
        // you the round.
        this.host.sfx("uiMove");
        this.skipButton.textContent = `SKIP (−${SKIP_PENALTY_SECONDS}s)`;
      } else {
        this.remaining = Math.max(0, this.remaining - SKIP_PENALTY_SECONDS);
        this.updateMeter();
        this.host.sfx("discSkipCost");
        if (this.remaining <= 0) {
          this.finish("buzz");
          return;
        }
        this.flashCaption("THAT SKIP COST YOU TIME");
      }

      this.pickPhrase();
      this.flashCard();
    });

    this.cancelButton = document.createElement("button");
    this.cancelButton.type = "button";
    this.cancelButton.className = "disc-btn disc-btn--ghost";
    this.cancelButton.textContent = "CANCEL ROUND";
    this.cancelButton.addEventListener("click", () => this.cancelRound());

    row.append(this.skipButton, this.cancelButton);

    const footer = document.createElement("div");
    footer.className = "disc-play-footer";

    this.playHintEl = document.createElement("p");
    this.playHintEl.className = "disc-play-hint";
    this.playHintEl.textContent = "Clue-giver only — keep this screen hidden from your team.";

    this.undoButton = document.createElement("button");
    this.undoButton.type = "button";
    this.undoButton.className = "disc-btn disc-btn--ghost disc-undo";
    this.undoButton.hidden = true;
    this.undoButton.addEventListener("pointerdown", (e) => {
      this.undoButton.setPointerCapture?.(e.pointerId);
      this.startUndoHold();
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      this.undoButton.addEventListener(type, () => this.cancelUndoHold());
    }
    this.undoButton.addEventListener("keydown", (e) => {
      if ((e.key === " " || e.key === "Enter") && !e.repeat) {
        e.preventDefault();
        this.startUndoHold();
      }
    });
    this.undoButton.addEventListener("keyup", () => this.cancelUndoHold());
    this.undoButton.addEventListener("blur", () => this.cancelUndoHold());
    // A long press would otherwise pop the phone's copy/lookup menu.
    this.undoButton.addEventListener("contextmenu", (e) => e.preventDefault());

    footer.append(this.playHintEl, this.undoButton);

    panel.append(
      this.roundLabelEl,
      this.turnLabelEl,
      this.meterWrapEl,
      this.meterCaptionEl,
      card,
      this.gotItButton,
      this.ruleBreakButton,
      row,
      footer,
    );
    return panel;
  }

  private buildResult(): HTMLElement {
    const panel = document.createElement("div");
    panel.className = "disc-panel disc-result";

    this.resultLabelEl = document.createElement("p");
    this.resultLabelEl.className = "disc-eyebrow";

    this.resultTitleEl = document.createElement("h1");
    this.resultTitleEl.className = "disc-result-title";

    this.resultTextEl = document.createElement("p");
    this.resultTextEl.className = "disc-result-text";

    this.nextButton = document.createElement("button");
    this.nextButton.type = "button";
    this.nextButton.className = "disc-btn disc-btn--primary";
    this.nextButton.textContent = "NEXT ROUND";
    this.nextButton.addEventListener("click", () => this.beginRound());

    this.settingsLinkButton = document.createElement("button");
    this.settingsLinkButton.type = "button";
    this.settingsLinkButton.className = "disc-btn disc-btn--ghost";
    this.settingsLinkButton.textContent = "CHANGE SETTINGS";
    this.settingsLinkButton.addEventListener("click", () => {
      this.setControlsEnabled(true);
      this.starterSelect.value = String(this.team);
      this.showSection("setup");
      this.host.sfx("uiMove");
    });

    this.newGameButton = document.createElement("button");
    this.newGameButton.type = "button";
    this.newGameButton.className = "disc-btn disc-btn--ghost";
    this.newGameButton.textContent = "NEW GAME";
    this.newGameButton.addEventListener("click", () => this.newGame());

    panel.append(
      this.resultLabelEl,
      this.resultTitleEl,
      this.resultTextEl,
      this.nextButton,
      this.settingsLinkButton,
      this.newGameButton,
    );
    return panel;
  }

  private buildRules(): HTMLDetailsElement {
    const details = document.createElement("details");
    details.className = "disc-rules";

    const summary = document.createElement("summary");
    summary.textContent = "How to play";
    const plus = document.createElement("span");
    plus.textContent = "+";
    plus.setAttribute("aria-hidden", "true");
    summary.append(plus);
    details.append(summary);

    const ol = document.createElement("ol");
    const steps = [
      "Split into two teams and sit in alternating order.",
      "Describe the word or phrase to your team — no saying part of it, spelling it, or “rhymes with” clues.",
      "They guess it, you tap GOT IT and pass immediately. The disc keeps going.",
      "Got the phone? Tap the card to see your word. In State Facts, the fact under it is yours to read out as a clue.",
      "Holding it when it buzzes? The other team gets a point. First to the PLAY TO score wins (7 unless you pick another).",
    ];
    for (const step of steps) {
      const li = document.createElement("li");
      li.textContent = step;
      ol.append(li);
    }
    details.append(ol);

    const note = document.createElement("p");
    note.textContent =
      "Said the word, or broke another rule? Tap RULE BREAK to end the round on the spot. " +
      `SKIP keeps the disc with your team -- the first one's free, then each one after ` +
      `costs ${SKIP_PENALTY_SECONDS} seconds off the clock. Tapped GOT IT by mistake? ` +
      `Hold UNDO to give the disc back — once a round, within ${UNDO_WINDOW_SECONDS} seconds ` +
      "of the pass, and not once the buzzer feels close. There's no on-screen timer on " +
      "purpose — just listen for the tick and watch the bar.";
    details.append(note);

    return details;
  }
}

function other(team: 0 | 1): 0 | 1 {
  return team === 0 ? 1 : 0;
}

function findCategory(id: string): DiscCategory {
  const found = DECKS.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown Black Disc category: ${id}`);
  return found;
}

function loadPrefs(): DiscPrefs {
  const prefs: DiscPrefs = {
    names: [TEAM_NAMES[0], TEAM_NAMES[1]],
    target: DEFAULT_TARGET,
    duration: DEFAULT_DURATION,
  };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return prefs;
    const saved = JSON.parse(raw) as Partial<DiscPrefs>;
    for (const index of [0, 1] as const) {
      const name = saved.names?.[index];
      if (typeof name === "string" && name.trim()) {
        prefs.names[index] = name.trim().slice(0, TEAM_NAME_MAX);
      }
    }
    if ((TARGETS as readonly number[]).includes(saved.target as number)) {
      prefs.target = saved.target as number;
    }
    if ((DURATIONS as readonly number[]).includes(saved.duration as number)) {
      prefs.duration = saved.duration as number;
    }
  } catch {
    // Unreadable or storage disabled -- start from the defaults.
  }
  return prefs;
}

function savePrefs(prefs: DiscPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Storage disabled -- the names just won't be remembered.
  }
}

function loadSeen(): Record<string, Set<string>> {
  const seen: Record<string, Set<string>> = {};
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return seen;
    const saved = JSON.parse(raw) as Record<string, unknown>;
    for (const cat of DECKS) {
      const list = saved[cat.id];
      if (!Array.isArray(list)) continue;
      // Only words still in the list count, so edits to words.ts never
      // leave a category stuck thinking it's been played through.
      const known = new Set(cat.words);
      seen[cat.id] = new Set(list.filter((w): w is string => typeof w === "string" && known.has(w)));
    }
  } catch {
    // Unreadable or storage disabled -- every word counts as fresh.
  }
  return seen;
}

function saveSeen(seen: Record<string, Set<string>>): void {
  try {
    const out: Record<string, string[]> = {};
    for (const [id, words] of Object.entries(seen)) out[id] = [...words];
    localStorage.setItem(SEEN_KEY, JSON.stringify(out));
  } catch {
    // Storage disabled -- repeats can come back after leaving the game.
  }
}

function shuffled(items: readonly string[]): string[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = arr[i]!;
    const b = arr[j]!;
    arr[i] = b;
    arr[j] = a;
  }
  return arr;
}

export const blackDiscModule: GameModule = {
  id: "black-disc",
  title: "PASS THE DISC",
  shortTitle: "PASS THE DISC",
  noLeaderboard: true,
  progressShort: "RD",
  blurb: "Pass it, guess it, don't get caught holding it at the buzz.",
  howToPlay: [
    "Pick a category (STATE FACTS has six states), name your teams and pick PLAY TO. Sit in alternating order.",
    "Describe the word to your team. No saying part of it, spelling it, or \"rhymes with\" clues.",
    "When they guess it, tap GOT IT and pass. The next player taps the card to see their word.",
    "Holding it when it buzzes gives the other team a point. First to the PLAY TO score wins.",
    "The first SKIP in a round is free; later ones cost time. Hold UNDO to take back a mistaken GOT IT, once a round.",
    "Said the word, or broke another rule? Tap RULE BREAK to end the round on the spot.",
  ],
  accent: "#dbff73",

  drawIcon(ctx, size) {
    drawDiscIcon(ctx, size);
  },

  create(host: GameHost): GameInstance {
    return new BlackDisc(host);
  },
};
