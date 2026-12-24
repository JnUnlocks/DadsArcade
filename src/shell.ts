/**
 * The arcade shell.
 *
 * Owns the loop, pause, audio, scoring and every screen that isn't gameplay.
 * Games plug in through GameModule and never worry about any of it.
 */

import { asHomePicks, fetchHomePicks, flushQueue, reportPlay, submitScore } from "./core/api";
import { AudioEngine, type SoundName } from "./core/audio";
import type { Track } from "./core/music";
import type { GameHost, GameInstance, GameModule, RunSummary } from "./core/game";
import { buzz, type BuzzPattern } from "./core/haptics";
import { Input } from "./core/input";
import { offlineBadge } from "./core/offline";
import { GameLoop } from "./core/loop";
import { dailyKey } from "./core/rng";
import {
  challengeText,
  isDaily,
  isExpired,
  judge,
  readChallenge,
  senderName,
  type Challenge,
} from "./core/challenge";
import { shareButton } from "./ui/shareButton";
import { loadCrewCard, reportCrewDay } from "./core/crew";
import { buildCrewScreen, buildCrewStrip } from "./ui/crew";
import partyBanner from "./ui/holiday-party.svg";
import {
  countPlay,
  createDeviceId,
  initFirstSeen,
  loadDailySeen,
  loadDayLog,
  loadInstallNudge,
  loadHomePicks,
  loadPlayCounts,
  loadPlayer,
  loadRecent,
  loadSeenVersion,
  loadSettings,
  loadReminderOffer,
  loadStreakCheered,
  recordBest,
  saveHomePicks,
  saveInstallNudge,
  savePlayer,
  saveSeenVersion,
  saveSettings,
  saveReminderOffer,
  saveStreakCheered,
  type Player,
  type QueuedScore,
  type Settings,
} from "./core/storage";
import { View } from "./core/view";
import { streakState } from "./core/streak";
import { shouldOfferReminder } from "./core/reminderOffer";
import { remindersOnHere } from "./core/reminders";
import { buildReminderOffer } from "./ui/reminders";
import { inSeason, PARTY } from "./core/seasons";
import { WakeLock } from "./core/wakelock";
import { drawCrtOverlay, drawHud } from "./ui/hud";
import { buildAboutScreen } from "./ui/about";
import { buildReleaseNotesScreen } from "./ui/releases";
import { LATEST_RELEASE, unseenReleases } from "./releases";
import { buildInitialsPrompt, buildLeaderboardScreen } from "./ui/leaderboard";
import { separateBoardIds, standaloneBoardIds, standaloneKey } from "./ui/boardFilter";
import { buildFeedbackScreen, focusFeedback, type FeedbackGame } from "./ui/feedback";
import { buildHowToScreen, buildSettingsScreen } from "./ui/settings";
import { catalogEntry, continueIds, shelfOrder, SHELVES, type ShelfId } from "./ui/catalog";
import { NOT_IN_TOP, pickTopFour, weekKey } from "./core/homePicks";
import { buildStreakScreen, buildStreakStrip } from "./ui/streak";
import { installKind, isNewcomer, suggestGames, triedCount } from "./core/welcome";
import {
  canPromptInstall,
  isIos,
  isIpad,
  isStandalone,
  onInstallChange,
  promptInstall,
} from "./core/install";
import { closeNudge, shouldShowCard, shouldShowMenuLine } from "./core/installNudge";
import { buildTryAnother } from "./ui/welcome";
import { buildInstallCard, buildInstallScreen } from "./ui/install";
import { buildReminderSection } from "./ui/reminders";

type ScreenName = "menu" | "playing" | "paused" | "resuming" | "gameover";

/** How long each "3... 2... 1..." beat lasts before play resumes. */
const COUNTDOWN_BEAT_MS = 700;

export class Shell implements GameHost {
  readonly view: View;

  private readonly audio = new AudioEngine();
  private readonly input: Input;
  private readonly loop: GameLoop;
  private readonly ui: HTMLElement;
  private readonly wakeLock = new WakeLock();

  private _settings: Settings;
  private _score = 0;
  private player: Player | null = loadPlayer();
  /** The day this phone first opened the arcade, or "existing" (core/welcome.ts). */
  private readonly firstSeen: string;

  private games: GameModule[] = [];
  private module: GameModule | null = null;
  private instance: GameInstance | null = null;

  private screen: ScreenName = "menu";
  private shakeAmount = 0;
  private shakeDecay = 0;
  private hitStopRemaining = 0;
  /** The score as the HUD is showing it, for games that roll it up. */
  private shownScore = 0;
  private shownScoreAt = 0;
  private countdownTimer: number | null = null;
  private elapsedMs = 0;
  /** A score someone dared this player to beat, until it's beaten or turned down. */
  private challenge: Challenge | null = null;
  /** The home screen's mood chip, kept while the app is open. */
  private homeFilter: "all" | ShelfId = "all";

  constructor(canvas: HTMLCanvasElement, ui: HTMLElement) {
    this.view = new View(canvas);
    this.ui = ui;
    // First, before anything writes to storage, or a new phone would look
    // like one that had the arcade already.
    this.firstSeen = initFirstSeen(dailyKey());
    onInstallChange((change) => this.refreshInstallPieces(change));
    this._settings = loadSettings();

    this.input = new Input(canvas, this.view);
    this.input.autofire = this._settings.autofire;
    this.input.sensitivity = this._settings.sensitivity;

    this.audio.muted = this._settings.muted;
    this.audio.volume = this._settings.volume;
    this.audio.musicMuted = !this._settings.music;

    this.loop = new GameLoop(this.step, this.draw);
    this.applyAccessibilitySettings();
    this.attachLifecycleHandlers();

    // While a game isn't running -- paused, writing a note from the pause
    // screen, entering initials -- keys typed on the arcade's own screens stop
    // here and never reach the game. Many games listen to the whole window,
    // so a note typed from the pause screen would otherwise have been typed
    // into Letter Lock, or flipped Marble Switch's switches. The key still
    // does its usual job where it was pressed (a letter in the box, a press
    // of a button); only the game behind doesn't hear it.
    const quiet = (event: KeyboardEvent) => {
      if (this.instance && this.screen !== "playing" && this.screen !== "resuming") event.stopPropagation();
    };
    this.ui.addEventListener("keydown", quiet);
    this.ui.addEventListener("keyup", quiet);
  }

  // ----- GameHost -----

  get settings(): Readonly<Settings> {
    return this._settings;
  }

  get score(): number {
    return this._score;
  }

  sfx(name: SoundName): void {
    this.audio.play(name);
  }

  playMusic(track: Track): void {
    this.audio.playMusic(track);
  }

  stopMusic(): void {
    this.audio.stopMusic();
  }

  setMusicTempo(scale: number): void {
    this.audio.setMusicTempo(scale);
  }

  addScore(points: number): void {
    this._score += points;
  }

  shake(strength: number): void {
    if (this._settings.reducedMotion) return;
    this.shakeAmount = Math.max(this.shakeAmount, strength);
    this.shakeDecay = Math.max(this.shakeDecay, strength);
  }

  hitStop(seconds: number): void {
    if (this._settings.reducedMotion) return;
    this.hitStopRemaining = Math.max(this.hitStopRemaining, seconds);
  }

  buzz(pattern: BuzzPattern): void {
    if (!this._settings.haptics) return;
    buzz(pattern);
  }

  get initials(): string | null {
    return this.player?.initials ?? null;
  }

  initialsPrompt(buttonLabel: string, onSaved: (initials: string) => void): HTMLElement {
    return buildInitialsPrompt((initials) => {
      const player: Player = {
        initials,
        deviceId: this.player?.deviceId ?? createDeviceId(),
      };
      this.player = player;
      savePlayer(player);
      this.audio.play("uiSelect");
      onSaved(initials);
    }, buttonLabel);
  }

  exitToArcade(): void {
    this.showMenu();
  }

  audioOutput(): { ctx: AudioContext; out: AudioNode } | null {
    return this.audio.output();
  }

  restart(): void {
    if (this.module) this.startGame(this.module, true);
  }

  gameOver(summary: RunSummary): void {
    if (this.screen === "gameover") return;
    this.screen = "gameover";
    this.loop.pause();
    this.input.reset();
    this.wakeLock.release();
    this.audio.stopMusic();
    // An unranked run is practice: it shouldn't touch the personal best any
    // more than it should reach the server.
    const ranked = summary.ranked !== false;
    // A run filed on a game's extra board (Snake's CLASSIC) has its own best:
    // the two modes score on different scales, and a Hyper score would
    // otherwise stop a Classic one ever being a personal best.
    const onExtraBoard =
      summary.boardId !== undefined &&
      this.module !== null &&
      separateBoardIds(this.module).includes(summary.boardId);
    const bestKey = onExtraBoard ? `${this.module?.id}:${summary.boardId}` : this.module?.id;
    const isBest = ranked && bestKey ? recordBest(bestKey, this._score) : false;
    this.renderGameOver(summary, isBest);
  }

  // ----- Lifecycle -----

  register(games: GameModule[]): void {
    this.games = games;
  }

  boot(): void {
    this.loop.start();
    this.showMenu();
    this.openLinkedGame();
    this.openLinkedCrew();
    // Anything recorded while offline gets another chance on every launch and
    // whenever the connection comes back.
    if (this.player) void flushQueue(this.player);
    window.addEventListener("online", () => {
      if (this.player) void flushQueue(this.player);
    });
  }

  /**
   * `?play=<game id>` opens that game straight away -- the link on a shared
   * result, so a tap from the family chat lands on today's puzzle rather than
   * on a menu of ten cabinets. The menu is already drawn underneath, so
   * QUIT TO ARCADE behaves as usual, and the query is stripped so a reload
   * (or the home-screen icon later) doesn't keep reopening it.
   */
  private openLinkedGame(): void {
    let id: string | null = null;
    let challenge: Challenge | null = null;
    try {
      const url = new URL(location.href);
      id = url.searchParams.get("play");
      if (id === null) return;
      challenge = readChallenge(url.searchParams);
      for (const key of ["play", "beat", "by", "on"]) url.searchParams.delete(key);
      history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    } catch {
      return;
    }
    const game = this.games.find((g) => g.id === id);
    if (!game) return;
    if (challenge) {
      this.showChallenge(game, challenge);
      return;
    }

    // Nobody has tapped anything yet, so audio can't have been unlocked;
    // the first touch inside the game does it instead.
    window.addEventListener("pointerdown", () => this.audio.unlock(), { once: true });
    countPlay(game.id);
    this.startGame(game);
  }

  /** `?crew=<code>`: an invitation to a Family Crew. */
  private openLinkedCrew(): void {
    const url = new URL(location.href);
    const code = url.searchParams.get("crew")?.toUpperCase().replace(/[^0-9A-Z]/g, "") ?? "";
    if (!url.searchParams.has("crew")) return;
    url.searchParams.delete("crew");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    if (code.length === 8) this.showCrew(code);
  }

  showCrew(invite: string | null = null): void {
    this.clearUi();
    this.ui.append(
      buildCrewScreen({
        invite,
        onBack: () => this.showMenu(),
        onTap: () => {
          this.audio.unlock();
          this.audio.play("uiSelect");
        },
        onInitials: (initials) => {
          // Their first initials anywhere in the arcade become their initials everywhere.
          if (this.player) return;
          this.player = { initials, deviceId: createDeviceId() };
          savePlayer(this.player);
        },
      }),
    );
  }

  /** What a score's board is called, when it isn't the game's only one. */
  private boardName(game: GameModule, boardId: string | undefined): string {
    if (isDaily({ boardId })) return "Today's challenge";
    if (!boardId) return game.modeBoards?.main.title ?? "";
    const mode = game.modeBoards?.others.find((board) => board.id === boardId);
    if (mode) return mode.title;
    return game.extraBoard?.id === boardId ? (game.extraBoard.standalone?.title ?? game.extraBoard.label) : "";
  }

  /** The dare itself, before the game: who sent it, and the score to beat. */
  private showChallenge(game: GameModule, challenge: Challenge): void {
    this.clearUi();
    const over = isExpired(challenge, dailyKey());
    const screen = el("div", "screen screen--challenge");
    screen.style.setProperty("--cabinet-accent", game.accent);
    const art = this.cabinetArt(game, 96);
    art.classList.add("challenge-art");
    const board = over ? "" : this.boardName(game, challenge.boardId);
    screen.append(
      art,
      el("h2", "", over ? "THAT DAILY IS OVER" : `${senderName(challenge).toUpperCase()} DARES YOU`),
      el("p", "challenge-game", board ? `${game.title} · ${board}` : game.title),
      el("p", "challenge-score", challenge.score.toLocaleString("en-US")),
      el("p", "", over ? "It was a one-day puzzle, but there's a new one today." : "That's the score to beat. Can you do it?"),
    );
    const go = el("button", "btn btn--primary", over ? "PLAY TODAY'S" : "I CAN BEAT THAT");
    go.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.play("uiSelect");
      this.challenge = over ? null : challenge;
      countPlay(game.id);
      this.startGame(game);
    });
    const menu = el("button", "btn btn--ghost", "LOOK AROUND THE ARCADE");
    menu.addEventListener("click", () => this.showMenu());
    screen.append(go, menu);
    this.ui.append(screen);
  }

  /** The score to beat, for a few seconds as the game opens. */
  private showChallengeChip(): void {
    const dare = this.challenge;
    if (!dare || dare.gameId !== this.module?.id) return;
    const chip = el("div", "challenge-chip", `BEAT ${dare.by || "THEM"}: ${dare.score.toLocaleString("en-US")}`);
    chip.addEventListener("animationend", () => chip.remove());
    this.ui.append(chip);
  }

  /** How the run did against the dare, for the results card. */
  private challengeResult(summary: RunSummary): { line: HTMLElement; beaten: Challenge | null } | null {
    const dare = this.challenge;
    if (!dare || dare.gameId !== this.module?.id) return null;
    const verdict = judge(dare, this._score, summary.boardId);
    const who = senderName(dare);
    if (verdict === "other-board") {
      const board = this.boardName(this.module, dare.boardId) || "the main game";
      return { line: el("p", "challenge-result", `${who}'s score is on ${board}. Play that to beat it.`), beaten: null };
    }
    const short = dare.score - this._score;
    const text =
      verdict === "beat"
        ? `🏆 YOU BEAT ${who.toUpperCase()}!`
        : verdict === "tied"
          ? `A tie with ${who}! One more point wins it.`
          : `${short.toLocaleString("en-US")} more to catch ${who}.`;
    const line = el("p", `challenge-result${verdict === "beat" ? " challenge-result--beat" : ""}`, text);
    if (verdict === "beat") {
      this.challenge = null;
      return { line, beaten: dare };
    }
    return { line, beaten: null };
  }

  /** BEAT MY SCORE, for a run worth daring someone with. */
  private buildDareButton(summary: RunSummary, beaten: Challenge | null): HTMLElement | null {
    const module = this.module;
    if (!module || module.noLeaderboard || this._score < 1) return null;
    const score = this._score;
    const board = this.boardName(module, summary.boardId);
    const title = board ? `${module.title} (${board})` : module.title;
    return shareButton(
      "btn btn--dare",
      () =>
        challengeText(
          { gameId: module.id, score, by: this.player?.initials ?? "", ...(summary.boardId ? { boardId: summary.boardId } : {}) },
          title,
          location.origin,
          beaten,
        ),
      beaten ? "DARE THEM BACK" : "BEAT MY SCORE",
      "Dare someone to beat this score",
    );
  }

  private attachLifecycleHandlers(): void {
    window.addEventListener("resize", () => this.view.resize());
    window.addEventListener("orientationchange", () => this.view.resize());

    // The pause that actually matters on a phone: an incoming call, a
    // notification pulled down, or switching apps. Without this the game keeps
    // simulating in the background and he comes back to a dead ship.
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.autoPause();
    });

    window.addEventListener("blur", () => this.autoPause());
  }

  /** The pause the app does for itself, which a game can wave off (pausesWhenHidden). */
  private autoPause(): void {
    if (this.instance?.pausesWhenHidden?.() === false) return;
    this.pause();
  }

  // ----- Loop callbacks -----

  private step = (dt: number): void => {
    if (!this.instance) return;
    this.elapsedMs += dt * 1000;

    // Hit-stop freezes the world but not the timer. We deliberately don't
    // consume input here, so a drag during the freeze still lands afterwards.
    if (this.hitStopRemaining > 0) {
      this.hitStopRemaining -= dt;
      return;
    }

    this.instance.update(dt, this.input.consume());

    if (this.shakeAmount > 0) {
      this.shakeAmount = Math.max(0, this.shakeAmount - this.shakeDecay * dt * 4);
    }
  };

  private draw = (alpha: number): void => {
    const { ctx, w, h } = this.view;

    // Wipe the whole canvas, not just the playfield. On a screen wider than
    // the phone-shaped playfield (an iPad) the playfield is centred with a
    // strip each side, and nothing else ever painted those strips: whatever a
    // game drew past its edge stayed there for good, so Highway Hop's logs
    // and cars smeared down both sides and the last game's picture showed
    // round the next one (iPad, November 2026).
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#05070f";
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();

    ctx.save();
    // Games draw inside the playfield only; lanes that run past the edge
    // (cars driving in, logs drifting out) are cut off at it.
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.clip();

    if (this.instance) {
      // Shake the world, not the HUD -- a jittering score readout reads as a
      // rendering bug rather than as impact.
      ctx.save();
      if (this.shakeAmount > 0) {
        const dx = (Math.random() * 2 - 1) * this.shakeAmount;
        const dy = (Math.random() * 2 - 1) * this.shakeAmount;
        ctx.translate(dx, dy);
      }
      this.instance.render(ctx, alpha);
      ctx.restore();

      const hud = this.instance.hud();
      const shown = hud.rollScore ? this.rollScore() : this._score;
      if (!hud.hidden) {
        drawHud(ctx, this.view, shown, hud, this._settings, this.module, shown < this._score);
      }
    }

    ctx.restore();

    if (this._settings.crt) drawCrtOverlay(ctx, this.view);
  };

  /**
   * Step the displayed score toward the real one.
   *
   * Closes a fixed share of the gap each frame, so a 40-point single and a
   * 9,000-point four-row both finish counting in about the same half second
   * -- long enough to watch, never long enough to still be counting when the
   * next piece needs attention. Display only: the real score is never behind.
   */
  private rollScore(): number {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.shownScoreAt) / 1000);
    this.shownScoreAt = now;
    const gap = this._score - this.shownScore;
    if (gap <= 0) this.shownScore = this._score;
    else this.shownScore += Math.min(gap, Math.max(1, Math.ceil(gap * dt * 7)));
    return this.shownScore;
  }

  // ----- Screens -----

  private clearUi(): void {
    this.ui.replaceChildren();
  }

  showMenu(): void {
    this.screen = "menu";
    this.instance?.destroy?.();
    this.audio.stopMusic();
    this.module = null;
    this.instance = null;
    this.wakeLock.release();
    this.clearUi();

    const screen = el("div", "screen");
    // The streak strip stands where "Pick your machine." used to, so the menu
    // is no taller for it. It cheers once, the first time the menu is seen
    // after the day's second daily.
    const today = dailyKey();
    const streak = streakState(loadDayLog(), today);
    const cheer = streak.litToday && loadStreakCheered() !== today;
    if (cheer) {
      saveStreakCheered(today);
      this.audio.play("voltCharge");
    }
    const surprise = el("button", "btn home-surprise", "🎲 SURPRISE ME");
    surprise.setAttribute("aria-label", "Surprise me: open a random game.");
    surprise.addEventListener("click", () => this.surpriseMe());
    const header = el("header", "home-header");
    header.append(el("h1", "", "DAD'S ARCADE"), surprise);
    screen.classList.add("screen--home");
    screen.append(
      header,
      buildStreakStrip(streak, cheer && !this._settings.reducedMotion, () => {
        this.audio.unlock();
        this.audio.play("uiSelect");
        this.showStreak();
      }),
    );

    // The crew's streak under their own. Offered once they've played something.
    if (loadCrewCard() || triedCount(loadPlayCounts()) > 0) {
      screen.append(
        buildCrewStrip(() => {
          this.audio.unlock();
          this.audio.play("uiSelect");
          this.showCrew();
        }),
      );
    }

    // Someone back for another day who has just finished a daily: offer the
    // reminder, once (core/reminderOffer.ts). Most players never open the
    // streak screen, where the switch lives.
    const offer = loadReminderOffer();
    const offeringReminder = shouldOfferReminder(loadDayLog(), today, offer, remindersOnHere());
    if (offeringReminder) {
      screen.append(
        buildReminderOffer(
          () => {
            this.audio.unlock();
            this.audio.play("uiSelect");
          },
          () => saveReminderOffer({ ...loadReminderOffer(), shownOn: today }),
          () => {
            const now = loadReminderOffer();
            saveReminderOffer({ ...now, declines: now.declines + 1 });
          },
        ),
      );
    }

    // HOLIDAY PARTY: the games for a room full of people, first thing on the
    // screen while everyone is in one (core/seasons.ts).
    const party = inSeason(PARTY)
      ? [...this.games.filter((game) => game.section === "host"), ...this.shelfGames("multiplayer")]
      : [];
    if (party.length > 0) {
      const card = el("section", "home-party");
      const row = el("div", "home-row home-row--whole");
      row.append(...party.map((game) => this.buildTile(game, "shelf")));
      const banner = el("div", "home-party-banner");
      const scene = document.createElement("img");
      scene.src = partyBanner;
      scene.alt = "";
      banner.append(scene);
      if (!this._settings.reducedMotion) {
        const snow = el("div", "home-party-snow");
        snow.append(...Array.from({ length: 14 }, () => el("i")));
        banner.append(snow);
      }
      banner.append(el("h2", "", "HOLIDAY PARTY"));
      card.append(banner, el("p", "", "Games for everyone in the room."), row);
      screen.append(card);
    }

    // PICK UP WHERE YOU LEFT OFF: the last few this phone opened. Nothing
    // for a phone that has never played.
    const known = new Set(this.games.map((game) => game.id));
    const recent = continueIds(loadRecent(), known);
    if (recent.length > 0) {
      const row = el("div", "home-continue");
      for (const id of recent) {
        const game = this.games.find((g) => g.id === id);
        if (game) row.append(this.buildTile(game, "continue"));
      }
      screen.append(this.homeHeading("PICK UP WHERE YOU LEFT OFF"), row);
    }

    // TOP 4 THIS WEEK. Drawn at once from the last answer this phone had (or
    // worked out here with no answer at all), then brought up to date from
    // /api/home in place, so the screen doesn't replay its entrance.
    const topGrid = el("div", "home-top");
    const shelves = el("div", "home-shelves");
    let shown = asHomePicks(loadHomePicks());
    const drawPicks = () => {
      topGrid.replaceChildren(...this.topFour(shown).map((game, i) => this.buildTile(game, i === 0 ? "featured" : "top")));
      this.fillShelves(shelves, shown ? new Set(shown.active) : null);
    };
    drawPicks();
    void fetchHomePicks().then((fresh) => {
      if (!fresh) return;
      saveHomePicks(fresh);
      if (JSON.stringify(fresh) === JSON.stringify(shown)) return;
      shown = fresh;
      if (topGrid.isConnected) drawPicks();
    });
    screen.append(this.homeHeading("TOP 4 THIS WEEK"), topGrid);

    // Anyone playing in a browser, once they've played a game: the offer to
    // keep the arcade as an app. Under the games rather than over them, and
    // never beside the reminder offer, so the screen asks one thing at a time
    // (core/installNudge.ts).
    if (!offeringReminder) {
      const card = this.buildMenuInstallCard();
      if (card) screen.append(card);
    }

    // Mood chips: one tap shows just that shelf, laid out whole.
    const chips = el("div", "home-chips");
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", "Show games by mood");
    const chipList: { id: "all" | ShelfId; label: string }[] = [
      { id: "all", label: "All" },
      ...SHELVES.map((shelf) => ({ id: shelf.id, label: shelf.chip })),
    ];
    const markChips = () => {
      for (const chip of chips.querySelectorAll<HTMLElement>(".home-chip")) {
        const on = chip.dataset.chip === this.homeFilter;
        chip.classList.toggle("home-chip--on", on);
        chip.setAttribute("aria-pressed", String(on));
      }
    };
    for (const { id, label } of chipList) {
      const chip = el("button", "home-chip", label);
      chip.dataset.chip = id;
      chip.addEventListener("click", () => {
        this.audio.unlock();
        this.audio.play("uiMove");
        this.homeFilter = id;
        markChips();
        this.fillShelves(shelves, shown ? new Set(shown.active) : null);
      });
      chips.append(chip);
    }
    markChips();
    shelves.addEventListener("home-filter", () => markChips());
    screen.append(chips, shelves);

    // LEARN AND PLAY: one card at the bottom, holding the learning cabinets
    // as they have always been, on wide tiles that lead with the character.
    const learn = this.games.filter((game) => game.section === "learn");
    if (learn.length > 0) {
      const card = el("section", "home-learn");
      card.append(el("h2", "menu-section", "LEARN AND PLAY"));
      const tiles = el("div", "cabinets cabinets--learn");
      tiles.append(...learn.map((game) => this.buildCabinet(game)));
      card.append(tiles);
      screen.append(card);
    }

    // GAMES FOR HOSTS: the last card, for whoever is running the party.
    const hosting = this.games.filter((game) => game.section === "host" || game.alsoHosted === true)
      // The ones that live only here lead.
      .sort((a, b) => Number(b.section === "host") - Number(a.section === "host"));
    if (hosting.length > 0) {
      const card = el("section", "home-learn home-host");
      card.append(el("h2", "menu-section", "GAMES FOR HOSTS"), el("p", "", "You run the show, from an iPad or a laptop."));
      const tiles = el("div", "cabinets cabinets--learn");
      tiles.append(...hosting.map((game) => {
        const cabinet = this.buildCabinet(game, true);
        if (game.bannerImage) {
          cabinet.classList.add("cabinet--poster");
          const poster = cabinet.querySelector<HTMLImageElement>("img.cabinet-art")!;
          poster.src = game.bannerImage;
          poster.className = "cabinet-poster";
        }
        return cabinet;
      }));
      card.append(tiles);
      screen.append(card);
    }

    const board = el("button", "btn btn--ghost", "HIGH SCORES");
    board.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.play("uiSelect");
      this.showLeaderboard(null);
    });

    const settings = el("button", "btn btn--ghost", "SETTINGS");
    settings.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.play("uiSelect");
      this.showSettings();
    });

    const actions = el("div", "menu-actions");
    actions.append(board, settings);

    const about = el("button", "btn btn--quiet", "ⓘ  THE STORY");
    about.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.play("uiMove");
      this.showAbout();
    });

    const whatsNew = el("button", "btn btn--quiet", "WHAT'S NEW");
    if (unseenReleases(loadSeenVersion()).length > 0) {
      // The badge is the only reason anyone opens release notes, and it only
      // shows until they have.
      whatsNew.append(el("span", "badge-new", "NEW"));
    }
    whatsNew.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.play("uiMove");
      this.showReleaseNotes(() => this.showMenu());
    });

    // GET THE APP stays here for anyone who closed the card and changed their
    // mind. Hidden, not left out, so Android's late install offer can show it.
    const getApp = el("button", "btn btn--quiet", "GET THE APP");
    getApp.dataset.install = "line";
    getApp.hidden = !shouldShowMenuLine(loadInstallNudge(today), this.homeScreenKind());
    getApp.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.play("uiMove");
      this.showInstallHelp();
    });

    const footer = el("div", "menu-footer");
    footer.append(about, whatsNew, getApp);

    screen.append(actions, footer);
    this.ui.append(screen, offlineBadge());
  }

  // ----- The home screen's pieces -----

  private homeHeading(text: string, seeAll?: () => void): HTMLElement {
    const heading = el("div", "home-heading");
    heading.append(el("h2", "", text));
    if (seeAll) {
      const button = el("button", "home-see-all", "See all");
      button.setAttribute("aria-label", `See all ${text.toLowerCase()} games`);
      button.addEventListener("click", seeAll);
      heading.append(button);
    }
    return heading;
  }

  /**
   * This week's four, as games. Spot 1 falls back to the rotation when the
   * pinned game isn't on this phone yet (pinned ahead of its launch), and
   * the row is filled from the arcade's order when the server's answer is
   * short or hasn't arrived.
   */
  private topFour(picks: ReturnType<typeof asHomePicks>): GameModule[] {
    const byId = (id: string) => this.games.find((game) => game.id === id);
    const order = this.games.map((game) => game.id);
    const week = weekKey(Date.now());
    const current = picks && picks.week === week ? picks : null;
    const ids =
      current && byId(current.top[0] ?? "")
        ? current.top
        : pickTopFour({ week, ranked: current ? current.top.slice(1) : [], fallback: order }).top;
    const games: GameModule[] = [];
    for (const id of [...ids, ...order]) {
      const game = byId(id);
      if (game && !game.section && !NOT_IN_TOP.has(id) && !games.includes(game)) games.push(game);
      if (games.length === 4) break;
    }
    return games;
  }

  private shelfGames(shelf: ShelfId): GameModule[] {
    return this.games.filter((game) => !game.section && catalogEntry(game.id).shelf === shelf);
  }

  /** The shelves, or the one the chip picked, laid out whole. */
  private fillShelves(container: HTMLElement, active: ReadonlySet<string> | null): void {
    const filter = this.homeFilter;
    const sections: HTMLElement[] = [];
    for (const shelf of SHELVES) {
      if (filter !== "all" && filter !== shelf.id) continue;
      // Already at the top of the screen, as the HOLIDAY PARTY card.
      if (filter === "all" && shelf.id === "multiplayer" && inSeason(PARTY)) continue;
      const games = shelfOrder(this.shelfGames(shelf.id), active);
      if (games.length === 0) continue;
      const section = el("section", "home-shelf");
      const whole = filter !== "all";
      section.append(
        this.homeHeading(
          shelf.title,
          whole
            ? undefined
            : () => {
                this.audio.unlock();
                this.audio.play("uiMove");
                this.homeFilter = shelf.id;
                this.fillShelves(container, active);
                container.dispatchEvent(new Event("home-filter"));
              },
        ),
      );
      const row = el("div", whole ? "home-row home-row--whole" : "home-row");
      row.append(...games.map((game) => this.buildTile(game, "shelf")));
      section.append(row);
      sections.push(section);
    }
    container.replaceChildren(...sections);
  }

  /** SURPRISE ME: any arcade game but the last one played and the ones that aren't solo games. */
  private surpriseMe(): void {
    const last = loadRecent()[0];
    const skip = new Set(["word-finder", "black-disc", "corner-clash", "sketch-pass", "music-stops", "emoji-party", last]);
    const pool = this.games.filter((game) => !game.section && !skip.has(game.id));
    const game = pool[Math.floor(Math.random() * pool.length)];
    if (!game) return;
    this.audio.unlock();
    this.audio.play("uiSelect");
    countPlay(game.id);
    this.startGame(game);
  }

  /** A tile on the home screen: art, name, what it is and how long it takes. */
  private buildTile(game: GameModule, kind: "continue" | "featured" | "top" | "shelf"): HTMLElement {
    const entry = catalogEntry(game.id);
    const button = el("button", `tile tile--${kind === "featured" ? "top tile--featured" : kind}`);
    button.style.setProperty("--cabinet-accent", game.accent);
    const fresh = this.hasFreshDaily(game);
    button.setAttribute(
      "aria-label",
      `${game.title}. ${entry.line || game.blurb}.` +
        (entry.time ? ` About ${entry.time}.` : "") +
        (kind === "featured" ? " Featured this week." : "") +
        (game.beta ? " Still being tested." : "") +
        (fresh ? " Today's challenge is up." : ""),
    );
    const art = this.cabinetArt(game, kind === "continue" ? 40 : kind === "shelf" ? 56 : 64);
    art.classList.add("tile-art");
    const name = el("span", "tile-name", kind === "continue" ? (game.shortTitle ?? game.title) : game.title);
    button.append(art, name);
    if (kind !== "continue") {
      if (entry.line) button.append(el("span", "tile-line", entry.line));
      if (entry.time) button.append(el("span", "tile-time", `⏱ ${entry.time}`));
    }
    if (kind === "featured") button.append(el("span", "tile-ribbon", "★ FEATURED"));
    if (kind !== "continue") {
      if (game.beta) {
        button.append(el("span", "cabinet-badge cabinet-badge--beta", "BETA"));
      } else if (game.newUntil && dailyKey() <= game.newUntil) {
        button.append(el("span", "cabinet-badge cabinet-badge--new", "NEW"));
      }
    }
    if (fresh) button.append(el("span", "cabinet-badge", "TODAY"));
    button.addEventListener("click", () => {
      this.audio.unlock(); // must happen inside a real gesture
      this.audio.play("uiSelect");
      countPlay(game.id);
      this.startGame(game);
    });
    return button;
  }

  /** Today's challenge exists whether or not anyone opens the cabinet to find it. */
  private hasFreshDaily(game: GameModule): boolean {
    return (
      (game.hasDailyChallenge === true || game.dailyWithoutBoard === true) &&
      loadDailySeen()[game.id] !== dailyKey()
    );
  }

  /** A cabinet's picture: its painted icon, or its drawn marquee. */
  private cabinetArt(game: GameModule, size: number): HTMLElement {
    if (game.iconImage) {
      const img = document.createElement("img");
      img.className = "cabinet-art--icon";
      img.src = game.iconImage;
      img.alt = "";
      img.decoding = "async";
      img.setAttribute("aria-hidden", "true");
      return img;
    }
    const canvas = document.createElement("canvas");
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(dpr, dpr);
      game.drawIcon(ctx, size);
    }
    canvas.setAttribute("aria-hidden", "true");
    return canvas;
  }

  /** One cabinet tile: marquee art, name, and the game's accent colour. */
  private buildCabinet(game: GameModule, wide = game.section !== undefined): HTMLElement {
    const button = el("button", "cabinet");
    button.style.setProperty("--cabinet-accent", game.accent);

    // Today's challenge exists whether or not anyone ever opens this cabinet
    // to find it -- the badge is what tells them it's there.
    const hasFreshDaily =
      (game.hasDailyChallenge === true || game.dailyWithoutBoard === true) &&
      loadDailySeen()[game.id] !== dailyKey();

    // The blurb is the accessible description; sighted players get the art.
    button.setAttribute(
      "aria-label",
      `${game.title}. ${game.blurb}` +
        (game.beta ? " Still being tested." : "") +
        (hasFreshDaily ? " Today's challenge is up." : ""),
    );

    let art: HTMLElement;
    if (game.tileImage) {
      const img = document.createElement("img");
      img.className = "cabinet-art cabinet-art--image";
      img.src = game.tileImage;
      img.alt = "";
      img.decoding = "async";
      art = img;
    } else if (game.iconImage) {
      const img = document.createElement("img");
      img.className = "cabinet-art cabinet-art--icon";
      img.src = game.iconImage;
      img.alt = "";
      img.decoding = "async";
      art = img;
    } else {
      const canvas = document.createElement("canvas");
      canvas.className = "cabinet-art";
      // Drawn at device resolution so the vector art stays crisp; drawIcon
      // works in a 0..size box, so the context is scaled rather than the art.
      const size = 64;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(dpr, dpr);
        game.drawIcon(ctx, size);
      }
      art = canvas;
    }
    art.setAttribute("aria-hidden", "true");

    const name = el("span", "cabinet-name", game.title);

    /*
     * The blurb has to be ON the tile, not just in the aria-label.
     *
     * The previous menu printed it under each button and the first draft of
     * this grid moved it to the label only, reasoning that sighted players get
     * the art instead. They don't: a 56px marquee cannot say "Tap to hop" or
     * "tap with a second finger". That quietly removed the control
     * instructions for every game at once, and the only fallback --
     * buildHowToScreen -- is Starfighter-specific AND gated on `seenHowTo`,
     * which is already true on every device this family owns. Nobody would
     * ever have been told how to play the new cabinet.
     */
    const hint = el("span", "cabinet-hint", game.blurb);

    if (wide) {
      button.classList.add("cabinet--wide");
      const words = el("span", "cabinet-words");
      words.append(name, hint);
      button.append(art, words);
    } else {
      button.append(art, name, hint);
    }
    if (game.beta) {
      button.append(el("span", "cabinet-badge cabinet-badge--beta", "BETA"));
    } else if (game.newUntil && dailyKey() <= game.newUntil) {
      button.append(el("span", "cabinet-badge cabinet-badge--new", "NEW"));
    }
    if (hasFreshDaily) {
      button.append(el("span", "cabinet-badge", "TODAY"));
    }
    button.addEventListener("click", () => {
      this.audio.unlock(); // must happen inside a real gesture
      this.audio.play("uiSelect");
      // Counted here, not in startGame: PLAY AGAIN and RESTART go through
      // that too, and one sitting shouldn't count as a dozen plays.
      countPlay(game.id);
      this.startGame(game);
    });
    return button;
  }

  /** The daily streak screen, reached from the strip on the menu. */
  showStreak(): void {
    this.clearUi();
    const log = loadDayLog();
    const dailies = this.games.filter(
      (game) => game.hasDailyChallenge === true || game.dailyWithoutBoard === true,
    );
    this.ui.append(
      buildStreakScreen(
        streakState(log),
        log,
        dailies,
        (game) => {
          this.audio.unlock();
          this.audio.play("uiSelect");
          countPlay(game.id);
          this.startGame(game);
        },
        () => this.showMenu(),
        buildReminderSection(() => {
          this.audio.unlock();
          this.audio.play("uiSelect");
        }),
      ),
    );
  }

  /** Release notes. Marks the latest as seen once they've been shown. */
  showReleaseNotes(onBack: () => void): void {
    this.clearUi();
    // Read before saving, so this visit still badges what was new to them.
    const lastSeen = loadSeenVersion();
    this.ui.append(buildReleaseNotesScreen(lastSeen, onBack));
    saveSeenVersion(LATEST_RELEASE.version);
  }

  showAbout(): void {
    this.clearUi();
    this.ui.append(
      buildAboutScreen(
        () => this.showMenu(),
        () => this.showFeedback(() => this.showAbout()),
      ),
    );
  }

  /**
   * `null` opens the all-games view; a game id opens that game's board, and a
   * standalone board's key (see standaloneKey) opens that.
   */
  showLeaderboard(gameId: string | null): void {
    this.clearUi();
    this.ui.append(
      buildLeaderboardScreen(this.games, gameId, this.player, () => this.showMenu()),
    );
  }


  showSettings(): void {
    this.clearUi();
    this.ui.append(
      buildSettingsScreen(
        this._settings,
        (patch) => this.updateSettings(patch),
        () => this.showMenu(),
        () => this.showFeedback(() => this.showSettings()),
        () => this.showReleaseNotes(() => this.showSettings()),
      ),
    );
  }

  /** The note box. `onBack` returns to whichever screen it was opened from. */
  showFeedback(onBack: () => void, game: FeedbackGame | null = null): void {
    this.clearUi();
    const screen = buildFeedbackScreen(this.player, onBack, game);
    this.ui.append(screen);
    focusFeedback(screen);
  }

  /**
   * `again` is true for another go of the game just played (PLAY AGAIN,
   * RESTART), false when the cabinet is opened from the menu.
   */
  startGame(module: GameModule, again = false): void {
    // First time anyone plays Starfighter on this device: explain the controls
    // once, then start. The screen is Starfighter's own instructions, so it
    // only goes in front of Starfighter -- a new phone whose first pick was
    // the tower was being told how to fly a spaceship. Every other game's
    // controls are on its cabinet.
    if (module.id === "starfighter" && !this._settings.seenHowTo) {
      this.clearUi();
      this.ui.append(
        buildHowToScreen(() => {
          this.updateSettings({ seenHowTo: true });
          this.audio.play("uiSelect");
          this.startGame(module, again);
        }),
      );
      return;
    }

    this.instance?.destroy?.();
    this.audio.stopMusic();
    this.module = module;
    this._score = 0;
    this.shownScore = 0;
    this.elapsedMs = 0;
    this.shakeAmount = 0;
    this.hitStopRemaining = 0;
    this.instance = module.create(this, { again });
    reportPlay(module.id);
    void reportCrewDay();
    this.input.reset();
    this.screen = "playing";
    this.clearUi();
    this.ui.append(this.buildPauseButton());
    const extra = this.instance.extraControls?.();
    if (extra) this.ui.append(extra);
    this.showChallengeChip();
    void this.wakeLock.acquire();
    this.loop.resume();
  }

  private buildPauseButton(): HTMLElement {
    const button = el("button", "pause-btn");
    button.setAttribute("aria-label", "Pause");
    button.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
    button.addEventListener("click", () => this.pause());
    return button;
  }

  pause(): void {
    if (this.screen !== "playing" && this.screen !== "resuming") return;
    this.cancelCountdown();
    this.screen = "paused";
    this.loop.pause();
    this.input.reset();
    this.audio.suspend();
    this.instance?.onPause?.();
    this.renderPauseMenu();
  }

  private renderPauseMenu(): void {
    this.clearUi();
    const screen = el("div", "screen");
    screen.append(el("h2", "", "PAUSED"));

    const resume = el("button", "btn btn--primary", "RESUME");
    resume.addEventListener("click", () => this.requestResume());

    const restart = el("button", "btn", "RESTART");
    restart.addEventListener("click", () => {
      if (this.module) this.startGame(this.module, true);
    });

    const quit = el("button", "btn btn--danger", "QUIT TO ARCADE");
    quit.addEventListener("click", () => this.showMenu());

    // A note about this game, from inside it: where a bug or an idea occurs
    // to someone, rather than three screens away in Settings. It sits under
    // the three that run the game, quieter, so RESUME stays where a thumb
    // expects it. The game stays paused while the note is written, and BACK
    // comes back here.
    const feedback = el("button", "btn btn--quiet pause-feedback", "✎  SEND FEEDBACK");
    feedback.setAttribute("aria-label", `Send feedback about ${this.module?.title ?? "this game"}`);
    feedback.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.play("uiMove");
      const module = this.module;
      let at: string | undefined;
      try {
        at = this.instance?.feedbackContext?.() || undefined;
      } catch {
        at = undefined;
      }
      this.showFeedback(
        () => this.renderPauseMenu(),
        module ? { id: module.id, title: module.title, ...(at ? { at } : {}) } : null,
      );
    });

    screen.append(resume, restart, quit, feedback);

    // Under the buttons, so RESUME stays where a thumb expects it.
    const lines = this.module?.howToPlay;
    if (lines?.length) {
      const howTo = el("div", "pause-howto");
      howTo.append(el("h3", "", "HOW TO PLAY"));
      const list = el("ul", "");
      for (const line of lines) list.append(el("li", "", line));
      howTo.append(list);
      screen.append(howTo);
    }
    this.ui.append(screen);
    const extras = this.instance?.pauseExtras?.();
    if (extras) this.ui.append(extras);
  }

  /**
   * Resume behind a 3-2-1 countdown. Dropping straight back into a bullet
   * pattern after a pause is how you lose a life to the pause button itself.
   */
  private requestResume(): void {
    if (this.screen !== "paused") return;
    this.screen = "resuming";
    this.clearUi();
    this.ui.append(this.buildPauseButton());
    // clearUi() just tore out every child of #ui, including whatever DOM a
    // game mounted through extraControls() -- its D-pad, its whole panel,
    // whatever. Without re-mounting it here, resuming from pause would leave
    // that control surface gone for the rest of the run.
    const extra = this.instance?.extraControls?.();
    if (extra) this.ui.append(extra);

    // A game that counts itself back in (Beat Bolt, in time with its song)
    // goes straight back; audio is resumed here, inside the tap.
    if (this.instance?.countsInItself?.()) {
      this.audio.resume();
      this.screen = "playing";
      this.input.reset();
      this.instance.onResume?.();
      this.loop.resume();
      return;
    }

    const overlay = el("div", "countdown");
    const label = el("span", "", "3");
    overlay.append(label);
    this.ui.append(overlay);

    this.audio.resume();
    let remaining = 3;

    const tick = () => {
      remaining -= 1;
      // Backgrounded mid-countdown -- fall back to the pause menu.
      if (document.hidden) {
        this.pause();
        return;
      }
      if (remaining > 0) {
        label.textContent = String(remaining);
        // Retrigger the pop animation.
        label.style.animation = "none";
        void label.offsetWidth;
        label.style.animation = "";
        this.audio.play("uiMove");
        this.countdownTimer = window.setTimeout(tick, COUNTDOWN_BEAT_MS);
        return;
      }
      overlay.remove();
      this.countdownTimer = null;
      this.screen = "playing";
      this.input.reset();
      this.instance?.onResume?.();
      this.loop.resume();
      this.audio.play("uiSelect");
    };

    this.audio.play("uiMove");
    this.countdownTimer = window.setTimeout(tick, COUNTDOWN_BEAT_MS);
  }

  private cancelCountdown(): void {
    if (this.countdownTimer !== null) {
      clearTimeout(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  // ----- Newcomer help (core/welcome.ts) -----

  private isNewcomer(): boolean {
    return isNewcomer(this.firstSeen, dailyKey(), loadPlayCounts());
  }

  /** Games a newcomer hasn't tried, or null when there's nothing to show. */
  private buildTryAnotherRow(label: string, current: string | null): HTMLElement | null {
    if (!this.isNewcomer()) return null;
    const games = suggestGames(this.games, loadPlayCounts(), current);
    if (games.length === 0) return null;
    return buildTryAnother(label, games, (game) => {
      this.audio.unlock();
      this.audio.play("uiSelect");
      countPlay(game.id);
      this.startGame(game);
    });
  }

  // ----- The home-screen offer (core/installNudge.ts, ui/install.ts) -----

  /** How this phone adds the arcade to its home screen, or null. */
  private homeScreenKind() {
    return installKind({
      userAgent: navigator.userAgent,
      standalone: isStandalone(),
      canPrompt: canPromptInstall(),
      ios: isIos(),
    });
  }

  /** The menu card, or null when it isn't this phone's day for it. */
  private buildMenuInstallCard(): HTMLElement | null {
    const today = dailyKey();
    const kind = this.homeScreenKind();
    const playedAny = triedCount(loadPlayCounts()) > 0;
    if (!kind || kind === "desktop" || !shouldShowCard(loadInstallNudge(today), kind, today, playedAny)) {
      return null;
    }
    return buildInstallCard(kind, {
      onAdd: () => {
        this.audio.unlock();
        this.audio.play("uiSelect");
        this.addToHomeScreen(() => this.showMenu());
      },
      onHow: () => {
        this.audio.unlock();
        this.audio.play("uiSelect");
        this.showInstallHelp();
      },
      onClose: () => {
        this.audio.unlock();
        this.audio.play("uiMove");
        saveInstallNudge(closeNudge(loadInstallNudge(dailyKey()), dailyKey()));
      },
    });
  }

  /** Android's own install dialog; `then` redraws whatever screen asked. */
  private addToHomeScreen(then: () => void): void {
    void promptInstall().then((accepted) => {
      if (accepted) this.markInstalled();
      then();
    });
  }

  private markInstalled(): void {
    saveInstallNudge({ ...loadInstallNudge(dailyKey()), added: true });
  }

  /** GET THE APP: why, and what to tap on this phone. */
  showInstallHelp(): void {
    const kind = this.homeScreenKind();
    if (!kind) {
      // Added since the menu was drawn: nothing left to explain.
      this.showMenu();
      return;
    }
    this.clearUi();
    const screen = buildInstallScreen(kind, isIpad(), {
        onAdd: () => {
          this.audio.unlock();
          this.audio.play("uiSelect");
          this.addToHomeScreen(() => this.showMenu());
        },
        onAdded: () => {
          this.audio.unlock();
          this.audio.play("uiSelect");
          this.markInstalled();
          this.showMenu();
        },
        onBack: () => {
          this.audio.unlock();
          this.audio.play("uiMove");
          this.showMenu();
        },
      });
    // The Settings switch as well as the phone's own (style.css).
    if (this._settings.reducedMotion) screen.classList.add("screen--still");
    this.ui.append(screen);
  }

  /**
   * Android offers its install dialog a moment after the page loads, often
   * after the menu is drawn, and says when the arcade has been installed.
   * Bring whatever install pieces are on screen up to date, in place, so the
   * menu doesn't replay its entrance.
   */
  private refreshInstallPieces(change: "ready" | "installed"): void {
    if (change === "installed") this.markInstalled();
    const kind = this.homeScreenKind();
    const nudge = loadInstallNudge(dailyKey());
    const line = this.ui.querySelector<HTMLElement>('[data-install="line"]');
    if (line) line.hidden = !shouldShowMenuLine(nudge, kind);
    const card = this.ui.querySelector('[data-install="card"]');
    if (card) {
      const fresh = this.buildMenuInstallCard();
      if (fresh) card.replaceWith(fresh);
      else card.remove();
    }
    if (this.ui.querySelector('[data-install="help"]')) this.showInstallHelp();
  }

  private renderGameOver(summary: RunSummary, isBest: boolean): void {
    this.clearUi();
    const ranked = summary.ranked !== false;
    const screen = el("div", "screen");
    screen.append(el("h2", "", summary.headline ?? "GAME OVER"));
    if (ranked) {
      screen.append(el("h1", "", String(this._score).padStart(6, "0")));
    }
    if (isBest) {
      const badge = el("p", "", "NEW PERSONAL BEST");
      badge.style.color = "var(--accent-warm)";
      screen.append(badge);
    }
    const durationMs = summary.durationMs ?? this.elapsedMs;
    const seconds = Math.round(durationMs / 1000);
    screen.append(
      el(
        "p",
        "",
        `${summary.progressLabel} ${summary.progress}   ·   ${formatDuration(seconds)}`,
      ),
    );

    const dare = ranked ? this.challengeResult(summary) : null;
    if (dare) screen.append(dare.line);

    const extra = summary.extra?.();
    if (extra) screen.append(extra);

    // Where the submission result lands once we know it.
    const status = el("p", "board-status", "");
    screen.append(status);

    const again = el("button", "btn btn--primary", summary.againLabel ?? "PLAY AGAIN");
    again.addEventListener("click", () => {
      if (this.module) this.startGame(this.module, true);
    });
    // PLAY AGAIN goes straight back in, so a game with a title card worth
    // returning to names a second button that opens it.
    const afterAgain: HTMLElement[] = [];
    const own = summary.extraButton?.();
    if (own) afterAgain.push(own);
    const send = ranked ? this.buildDareButton(summary, dare?.beaten ?? null) : null;
    if (send) afterAgain.push(send);
    if (summary.changeLabel) {
      const change = el("button", "btn", summary.changeLabel);
      change.addEventListener("click", () => {
        if (this.module) this.startGame(this.module);
      });
      afterAgain.push(change);
    }

    const board = el("button", "btn", "HIGH SCORES");
    board.addEventListener("click", () => {
      if (!this.module) return;
      // After a run of a mode with a board of its own, open that board, not
      // the cabinet's main one: the score just set is the one to go and see.
      const own =
        summary.boardId !== undefined &&
        standaloneBoardIds(this.module).includes(summary.boardId);
      this.showLeaderboard(
        own && summary.boardId ? standaloneKey(this.module.id, summary.boardId) : this.module.id,
      );
    });

    const menu = el("button", "btn btn--ghost", "ARCADE");
    menu.addEventListener("click", () => this.showMenu());

    // A newcomer's next game, right under PLAY AGAIN. Most people who leave
    // after one game leave from here.
    const tryAnother = this.buildTryAnotherRow("TRY ANOTHER", this.module?.id ?? null);
    if (tryAnother) afterAgain.push(tryAnother);

    const run: QueuedScore = {
      gameId: this.module?.id ?? "unknown",
      score: this._score,
      wave: summary.progress,
      durationMs: Math.round(durationMs),
      playedAt: Date.now(),
      ...(summary.boardId ? { boardId: summary.boardId } : {}),
    };

    // A sandbox run ends here: no upload, and no initials prompt, because
    // there is nothing to put a name to.
    if (!ranked) {
      screen.append(again, ...afterAgain, board, menu);
      this.ui.append(screen);
      return;
    }

    if (this.player) {
      screen.append(again, ...afterAgain, board, menu);
      void this.uploadRun(run, this.player, status);
    } else {
      // First ever run on this device: ask for initials the way the machine
      // would have, then submit.
      const prompt = buildInitialsPrompt((initials) => {
        const player: Player = { initials, deviceId: createDeviceId() };
        this.player = player;
        savePlayer(player);
        prompt.remove();
        screen.insertBefore(again, status.nextSibling);
        screen.append(...afterAgain, board, menu);
        this.audio.play("uiSelect");
        void this.uploadRun(run, player, status);
      });
      screen.append(prompt);
    }

    this.ui.append(screen);
  }

  private async uploadRun(
    run: QueuedScore,
    player: Player,
    status: HTMLElement,
  ): Promise<void> {
    status.textContent = "Sending to the scoreboard…";
    const result = await submitScore(run, player);

    if (result.status === "submitted") {
      status.textContent =
        result.rank === null
          ? "Score saved to the scoreboard."
          : `#${result.rank} on the scoreboard.`;
      status.style.color = "var(--accent)";
    } else if (result.status === "queued") {
      status.textContent = "Offline — saved, will upload automatically.";
      status.style.color = "var(--dim)";
    } else {
      // Be honest rather than pretending it worked.
      status.textContent = "Scoreboard rejected this run.";
      status.style.color = "var(--danger)";
    }
  }

  // ----- Settings -----

  updateSettings(patch: Partial<Settings>): void {
    this._settings = { ...this._settings, ...patch };
    saveSettings(this._settings);
    this.input.autofire = this._settings.autofire;
    this.input.sensitivity = this._settings.sensitivity;
    this.audio.muted = this._settings.muted;
    this.audio.volume = this._settings.volume;
    this.audio.musicMuted = !this._settings.music;
    this.applyAccessibilitySettings();
  }

  private applyAccessibilitySettings(): void {
    // The OS preferences are read once, at first launch, in loadSettings().
    // From then on the player's own choice is authoritative.
    document.documentElement.style.setProperty(
      "--ui-scale",
      this._settings.largeText ? "1.25" : "1",
    );
  }
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Tiny element helper -- avoids a pile of createElement boilerplate. */
function el(tag: string, className = "", text = ""): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
