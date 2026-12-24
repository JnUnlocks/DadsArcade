/**
 * The contract between the arcade shell and an individual game.
 *
 * The shell owns everything that isn't gameplay: the loop, pause, audio,
 * scoring, the leaderboard, the HUD chrome, safe areas. A game implements two
 * methods and reports what it did. Adding Snake -- or a truck game, or a word
 * game -- means writing one file in `src/games/` and adding one line to the
 * registry, with no changes to the shell.
 */

import type { InputSnapshot } from "./input";
import type { SoundName } from "./audio";
import type { BuzzPattern } from "./haptics";
import type { Track } from "./music";
import type { Settings } from "./storage";
import type { View } from "./view";

/** Services the shell provides to a running game. */
export interface GameHost {
  readonly view: View;
  readonly settings: Readonly<Settings>;

  /** Current run's score. */
  readonly score: number;

  /** Play a sound effect (a no-op if audio is muted or unavailable). */
  sfx(name: SoundName): void;

  /**
   * Start a looping track, and stop it. Safe to call before the first user
   * gesture has unlocked audio -- the shell starts it once there's somewhere
   * to play it. A game that starts music owns stopping it in destroy().
   */
  playMusic(track: Track): void;
  stopMusic(): void;
  /** Nudge the tempo without re-pitching, e.g. as the level climbs. */
  setMusicTempo(scale: number): void;

  /** Award points. The shell tracks the running total and personal bests. */
  addScore(points: number): void;

  /**
   * Kick the camera. `strength` is in virtual units of maximum displacement;
   * the shell honours the player's reduced-motion setting.
   */
  shake(strength: number): void;

  /**
   * Freeze the simulation for a few frames on a big impact. This is the single
   * cheapest trick for making hits feel like they landed.
   */
  hitStop(seconds: number): void;

  /**
   * Buzz the phone: on/off milliseconds, as navigator.vibrate takes them. A
   * no-op where the device can't, or with Vibration switched off in Settings.
   */
  buzz(pattern: BuzzPattern): void;

  /** End the run. The shell handles scoring, leaderboard submission and UI. */
  gameOver(summary: RunSummary): void;

  /** This device's initials, or null if nobody has entered any yet. */
  readonly initials: string | null;

  /**
   * The arcade's initials box, for a game that puts names to things without
   * a score to save -- Forest Dash's racers. Saving makes them the device's
   * initials everywhere, exactly as the game-over prompt does.
   */
  initialsPrompt(buttonLabel: string, onSaved: (initials: string) => void): HTMLElement;

  /**
   * Leave for the arcade floor, the same as QUIT TO ARCADE on the pause
   * screen. For a cabinet with its own BACK TO ARCADE button (Word Voltage),
   * so the way out doesn't have to go through a pause.
   */
  exitToArcade?(): void;

  /**
   * Open the pause screen, the same as the shared pause button. For a cabinet
   * that hides that button to lay out its own (Solitaire, whose cards fill
   * the corner it sits in).
   */
  pause?(): void;

  /**
   * Change one of the arcade's own settings from inside a game, for a game
   * whose settings panel offers the arcade-wide ones too (sound, vibration).
   * Saved and applied exactly as the Settings screen does it.
   */
  updateSettings?(patch: Partial<Settings>): void;

  /**
   * The arcade's AudioContext and its master bus, for a game that schedules
   * its own sound against the audio clock rather than firing effects at
   * "now" -- Beat Bolt, whose song is the clock the notes fall on. Call it
   * from inside a tap: it unlocks audio first. Null where the browser has no
   * Web Audio. Whatever is connected to `out` follows the arcade's volume
   * and mute.
   */
  audioOutput?(): { ctx: AudioContext; out: AudioNode } | null;

  /**
   * Start the game again as PLAY AGAIN does, from a button of the game's own
   * on the results card -- Beat Bolt's PASS & PLAY.
   */
  restart?(): void;
}

/** How a game is being started. */
export interface StartOptions {
  /**
   * True when the player asked for another go of what they were just playing
   * (PLAY AGAIN, or RESTART from pause), rather than opening the cabinet. A
   * game with a title card can skip it and go straight back in.
   */
  again: boolean;
}

/** What a game reports when a run ends. */
export interface RunSummary {
  /** How far the player got -- wave, level, length, whatever the game counts. */
  progress: number;
  /** Label for that number in the UI, e.g. "Wave" or "Length". */
  progressLabel: string;

  /**
   * Which leaderboard this run belongs on. Defaults to the game's main board.
   *
   * This is what makes a seeded challenge possible: a run of the same game can
   * be filed under `daily-2026-09-06` so it's only ever compared against other
   * people playing that exact set of orders, rather than muddled in with the
   * all-time board.
   */
  boardId?: string;

  /**
   * False for a run that shouldn't be scored at all -- a sandbox or practice
   * mode. The shell skips submission entirely rather than posting a zero and
   * polluting the board with runs that were never a competition.
   */
  ranked?: boolean;

  /**
   * How long the run took, when the game knows better than the shell's clock
   * -- a race whose countdown and victory lap shouldn't count. Defaults to the
   * time since the game started.
   */
  durationMs?: number;

  /**
   * Something of the game's own for the results card, under the score line:
   * Prize Drop's SHARE button after a daily. Built when the card is.
   */
  extra?: () => HTMLElement;

  /** Replaces "GAME OVER" -- for modes where losing isn't a concept. */
  headline?: string;

  /**
   * Adds a button with this label under PLAY AGAIN that opens the game at its
   * title card. For a game whose PLAY AGAIN skips the card (see StartOptions),
   * so there is still a way back to it -- "CHANGE COURSE".
   */
  changeLabel?: string;

  /** Replaces "PLAY AGAIN" on the results card -- Forest Dash's RACE AGAIN. */
  againLabel?: string;

  /**
   * A button of the game's own, placed right under PLAY AGAIN on the results
   * card: Beat Bolt's PASS & PLAY. Built when the card is.
   */
  extraButton?: () => HTMLElement;
}

/** Values the shell paints into the HUD each frame. */
export interface HudState {
  lives: number;
  progress: number;
  progressLabel: string;
  /**
   * True to have the score count up to its new value instead of jumping, and
   * glow while it does. For a game whose points arrive in big lumps, where the
   * climb is half the reward.
   */
  rollScore?: boolean;
  /**
   * True to leave the score line off altogether, for a game that keeps no
   * score and draws its own header (Marble Switch's level and flips).
   */
  hidden?: boolean;
  /**
   * This player's personal best, shown top right beside the pause button so
   * the score being played is always next to the one to beat. Once the score
   * passes it, it reads NEW BEST in gold. Circuit Climb from v0.56.0.
   */
  best?: number;
}

export interface GameInstance {
  update(dt: number, input: InputSnapshot): void;
  render(ctx: CanvasRenderingContext2D, alpha: number): void;
  hud(): HudState;

  /** Optional hooks for games that need to react to the pause overlay. */
  onPause?(): void;
  onResume?(): void;

  /**
   * False while there is nothing a background pause would protect -- a menu
   * or a result card where nothing moves. The shell then skips its automatic
   * pause when the app loses focus, which matters because opening the phone's
   * share sheet loses focus too: without this, sending a result to the family
   * chat came back to a PAUSED screen and a 3-2-1 countdown over a finished
   * puzzle. The pause button still works regardless. Defaults to true.
   */
  pausesWhenHidden?(): boolean;

  /**
   * True when the game counts itself back in after a pause, so RESUME skips
   * the shell's 3-2-1. Beat Bolt does: its count-in is four clicks in time
   * with the song, and a 3-2-1 on top of that is a second countdown at a
   * different tempo. The shell still resumes audio inside the RESUME tap.
   */
  countsInItself?(): boolean;

  /**
   * Release anything the garbage collector won't -- observers, timers,
   * listeners on nodes outside the game's own subtree. Called when the run
   * ends or the player quits to the arcade.
   */
  destroy?(): void;

  /**
   * Extra DOM control(s) a game needs beyond the shared pause button -- a
   * fire trigger, for instance. Mounted once when the game starts; the game
   * owns the returned element and may mutate it directly from its own
   * update() as state changes (e.g. a shell counter).
   */
  extraControls?(): HTMLElement;

  /**
   * Extra DOM for the pause screen, laid over the pause menu. Built afresh
   * each time the game is paused; the game owns it and what it does.
   */
  pauseExtras?(): HTMLElement;

  /**
   * Where in the game the player is, in a few words, sent with a feedback
   * note made from the pause screen -- "level 12, Classic", "BRICK BLAST".
   * The game's name is sent anyway; this is what it can add.
   */
  feedbackContext?(): string;
}

/** One game's scoreboard in a cabinet of several (see GameModule.modeBoards). */
export interface ModeBoard {
  readonly id: string;
  readonly title: string;
  readonly shortTitle?: string;
  readonly accent: string;
  /** This board's progress abbreviation, e.g. "FL" for floors. */
  readonly progressShort?: string;
}

/** One of a time-ranked game's boards: a course, for Forest Dash. */
export interface TimeBoard {
  readonly id: string;
  /** Short enough for a tab. */
  readonly label: string;
  /** True for the one that changes every day, which is what TODAY shows. */
  readonly daily?: boolean;
}

/** One row of a time board, already worded for the screen. */
export interface TimeBoardRow {
  initials: string;
  /** The time as the game prints it, e.g. "0:42.3". */
  time: string;
  /** A word for the end of the row: who they raced as. */
  note: string;
  isYou: boolean;
}

export interface GameModule {
  /** Stable id -- used as the leaderboard key, so never change it once live. */
  readonly id: string;
  readonly title: string;
  /**
   * A short name for tight spaces -- the game filter on the high-score screen.
   * Defaults to `title`, which is too long for a chip on a phone for most games.
   */
  readonly shortTitle?: string;
  /**
   * Abbreviation for this game's progress number on a score row, e.g. "LV" for
   * Level or "RD" for Round. Defaults to "W". Every row used to say "W6"
   * whatever the game, which is Starfighter's wave and meaningless elsewhere.
   */
  readonly progressShort?: string;
  readonly blurb: string;
  /**
   * A few short lines on how the game is played, shown on the pause screen.
   * Optional: a game without them gets the pause screen it always had.
   */
  readonly howToPlay?: readonly string[];
  /** Accent colour for this game's cabinet in the arcade menu. */
  readonly accent: string;
  /**
   * True when this game files some runs under a per-day board, which tells the
   * leaderboard screen to offer the "TODAY" tab. Games without one never show
   * an empty tab.
   */
  readonly hasDailyChallenge?: boolean;
  /**
   * True when this game has something new every day but files nothing on a
   * per-day score board -- Forest Dash's daily course, which keeps times
   * rather than scores. Its cabinet gets the TODAY badge; the high-score
   * screen does not get a TODAY tab that could only ever be empty.
   */
  readonly dailyWithoutBoard?: boolean;
  /**
   * True while a cabinet is still being tried out by the family. Its tile
   * wears a BETA badge, so anyone who opens it knows to expect rough edges
   * and that feedback is wanted. Remove it when the game is finished.
   */
  readonly beta?: boolean;
  /**
   * The last day (local, YYYY-MM-DD) a newly finished cabinet wears a NEW
   * badge. A date rather than a flag so it comes off by itself, without a
   * release just to take it down.
   */
  readonly newUntil?: string;
  /**
   * True for a cabinet that keeps no scores on purpose -- Black Disc, played
   * between two teams in a room, and the Word Finder, which is a tool. The
   * high-score screen leaves it out, rather than list a board that can only
   * ever say "no scores yet".
   */
  readonly noLeaderboard?: boolean;
  /**
   * "learn" puts the cabinet in the menu's LEARN & PLAY section, under the
   * arcade machines, on a wide tile of its own: games for practising
   * something, where a child should find their game quickly.
   *
   * "host" puts it on the GAMES FOR HOSTS card under that: games one person
   * runs for a room, from an iPad or a laptop.
   */
  readonly section?: "learn" | "host";
  /**
   * A picture for the cabinet's tile, used in place of drawIcon there: a
   * learning cabinet's character, which a child spots before they can read
   * the name.
   */
  readonly tileImage?: string;
  /** A wide picture for a game for hosts, whose place on the menu is a poster. */
  readonly bannerImage?: string;
  /** On the GAMES FOR HOSTS card as well as its own shelf. */
  readonly alsoHosted?: boolean;
  /**
   * A painted picture for an arcade cabinet's square icon, shown on the menu
   * and in TRY ANOTHER in place of drawIcon. drawIcon still has to draw
   * something: it's the fallback, and what any other canvas gets.
   */
  readonly iconImage?: string;
  /**
   * For a game that ranks times rather than scores -- Forest Dash, where the
   * fastest run of a course wins. Its place on the high-score screen is then
   * these boards, one tab each, in place of ALL TIME / THIS WEEK / TODAY,
   * which are all ways of slicing a score board it doesn't have.
   */
  readonly timeBoards?: {
    /** The boards in tab order. Asked for each time the screen is drawn. */
    list(): readonly TimeBoard[];
    /** A board's rows, fastest first. Rejects if the list can't be reached. */
    rows(boardId: string): Promise<TimeBoardRow[]>;
  };
  /**
   * A second, permanent board for a mode whose scores aren't on the same scale
   * as the main one -- Snake's CLASSIC, next to its HYPER. Runs reach it by
   * reporting this id as their `boardId`; the leaderboard screen then offers
   * a tab with this label, and the personal best is kept separately too.
   */
  readonly extraBoard?: {
    readonly id: string;
    readonly label: string;
    /** This board's own progress abbreviation, if it counts something else. */
    readonly progressShort?: string;
    /**
     * Set when the mode is a game in its own right -- Brickfall's BRICK BLAST,
     * which shares a cabinet with CLASSIC and nothing else. The high-score
     * screen then lists it under this name like any other game: its own chip
     * in the filter, its own section under ALL GAMES, its own ALL TIME and
     * THIS WEEK. Without it the board is a tab on its game's board, which is
     * right for a variant and easy to miss for a second game.
     */
    readonly standalone?: {
      readonly title: string;
      readonly shortTitle?: string;
      readonly accent: string;
    };
  };
  /**
   * For a cabinet that holds several games (Reflex Rush): what each game's
   * scoreboard is called. `main` names the cabinet's own board after the
   * game that files there. Each of `others` is a board of its own that runs
   * reach by reporting its id as their `boardId`, with its own personal best,
   * listed on the high-score screen by name like Brickfall's BRICK BLAST.
   */
  readonly modeBoards?: {
    readonly main: Omit<ModeBoard, "id">;
    readonly others: readonly ModeBoard[];
  };
  /** Draw the cabinet's marquee art into a size x size box at the origin. */
  drawIcon(ctx: CanvasRenderingContext2D, size: number): void;
  /**
   * Draw one "lives remaining" pip into a ~10x10 box centered at the origin.
   * Optional -- games that don't supply one get the default ship glyph. A
   * shooter's lives are ships; a shotgun game's are shells, so this is the
   * one piece of chrome the shell lets a game reskin rather than hardcode.
   */
  drawLifeIcon?(ctx: CanvasRenderingContext2D, highContrast: boolean): void;
  create(host: GameHost, start?: StartOptions): GameInstance;
}
