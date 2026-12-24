/**
 * Procedural arcade audio.
 *
 * Every sound is synthesised from oscillators and filtered noise -- there are
 * no audio files in this project. That keeps the offline cache tiny, sidesteps
 * sample licensing entirely, and honestly gets closer to a real cabinet than
 * downloaded samples would: these chips *were* square waves and noise.
 */

import { MusicPlayer, type Track } from "./music";

export type SoundName =
  | "shoot"
  | "enemyHit"
  | "enemyExplode"
  | "playerExplode"
  | "captureBeam"
  | "rescue"
  | "waveStart"
  | "bossHit"
  | "extraLife"
  | "uiMove"
  | "uiSelect"
  // Mallard Challenge
  | "shotgunBlast"
  | "duckFlush"
  | "duckHit"
  | "dogLaugh"
  | "dogBark"
  | "roundClear"
  | "roundFail"
  // Riley's Slime Shop
  | "slimePour"
  | "slimeStir"
  | "slimeServe"
  | "orderIn"
  | "perfectOrder"
  | "shopClose"
  | "slimeStretch"
  | "slimeSquelch"
  | "prizePop"
  | "prizeRare"
  | "prizeLegendary"
  | "slimePop"
  | "slimeSnap"
  // Highway Hop
  | "frogHop"
  | "frogSplat"
  | "frogHome"
  | "levelClear"
  // Brickfall
  | "pieceMove"
  | "pieceRotate"
  | "pieceLand"
  | "lineClear"
  | "fourLines"
  | "levelUp"
  | "comboUp"
  | "comboHot"
  | "boardClear"
  | "blastBomb"
  | "blastBolt"
  | "blastStar"
  // JB's Tower Trouble
  | "towerJump"
  | "jumpScore"
  | "junkThrow"
  | "junkSmash"
  | "wrenchGet"
  | "towerBonk"
  | "rescue"
  // Black Disc
  | "discRoundStart"
  | "discPass"
  | "discSkipCost"
  | "discTick1"
  | "discTick2"
  | "discTick3"
  | "discTick4"
  | "discTick5"
  | "discBuzz"
  | "discRuleBreak"
  | "discWin"
  // Plasma Sort
  | "plasmaLift"
  | "plasmaDrop"
  | "plasmaPour"
  | "plasmaDeny"
  | "plasmaUndo"
  | "plasmaSeal"
  | "plasmaSolved"
  | "plasmaPerfect"
  // Letter Lock
  | "lockKey"
  | "lockBack"
  | "lockDeny"
  | "lockTurn"
  | "lockOut"
  | "lockClose"
  | "lockLocked"
  | "lockOpen"
  | "lockMiss"
  // Forest Dash
  | "dashJump"
  | "dashBounce"
  | "dashTrip"
  | "dashAcorn"
  | "dashFinish"
  | "dashSlide"
  | "dashBonk"
  // Dad's Prize Drop
  | "dropLetGo"
  | "dropKnock"
  | "dropMerge2"
  | "dropMerge3"
  | "dropMerge4"
  | "dropMerge5"
  | "dropMerge6"
  | "dropMerge7"
  | "dropMerge8"
  | "dropMerge9"
  | "dropGrand"
  | "dropWarn"
  | "dropFull"
  // Word Voltage
  // Word Rumble
  | "cubeShake"
  | "cubeLand"
  | "voltTick1"
  | "voltTick2"
  | "voltTick3"
  | "voltTick4"
  | "voltTick5"
  | "voltTick6"
  | "voltTick7"
  | "voltWord"
  | "voltBonus"
  | "voltCharge"
  | "voltAgain"
  | "voltShuffle"
  | "voltHint"
  | "voltWin"
  // Solitaire
  | "cardDeal"
  | "cardFlick"
  | "cardPlace"
  | "cardHome"
  | "cardDeny"
  | "cardUndo"
  | "cardWin"
  // Reflex Rush
  | "stackPlace"
  | "stackPerfect"
  | "stackBonus"
  | "stackMiss"
  | "flashHit"
  | "flashEarly"
  | "zapHit"
  | "zapBad"
  | "zapFade"
  | "driveTap"
  | "driveMilestone"
  // Circuit Climb
  | "climbBounce"
  | "climbBoost"
  | "climbBreak"
  | "climbRelay"
  | "climbZone"
  | "climbOver"
  // Marble Switch
  | "marbleRoll"
  | "marbleClick"
  | "marbleDrop"
  | "marbleChime"
  | "marbleMiss"
  | "marbleClear"
  | "marbleFlipper"
  | "marbleTurn"
  | "marbleGear"
  | "marbleTrip"
  | "marbleGate"
  | "marbleLights"
  // Fact Frenzy
  | "factGo"
  | "factRight"
  | "factMiss"
  | "factTick"
  | "factTimeUp"
  | "factRecord"
  | "factPrize"
  // Word Workshop
  | "wordTile"
  | "wordStamp";

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private _muted = false;
  private _volume = 0.7;

  /**
   * Music runs through its own scheduler rather than the one-shot path.
   *
   * Effects fire at "now"; a melody has to be scheduled ahead of the clock or
   * it audibly drifts. See core/music.ts.
   */
  private readonly music = new MusicPlayer();
  private pendingTrack: Track | null = null;
  private _musicMuted = false;

  get muted(): boolean {
    return this._muted;
  }

  set muted(value: boolean) {
    this._muted = value;
    if (value) this.music.stop();
    else if (this.pendingTrack && !this._musicMuted) this.music.play(this.pendingTrack);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        value ? 0 : this._volume,
        this.ctx.currentTime,
        0.01,
      );
    }
  }

  get volume(): number {
    return this._volume;
  }

  set volume(value: number) {
    this._volume = Math.max(0, Math.min(1, value));
    this.muted = this._muted; // re-apply through the same clamp
  }

  /**
   * Must be called from inside a real user gesture handler. Mobile Safari and
   * Chrome both refuse to start an AudioContext otherwise, and a context
   * created outside a gesture stays stuck in "suspended" forever.
   */
  unlock(): void {
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return; // no Web Audio: game stays playable, just silent
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this._muted ? 0 : this._volume;
      this.master.connect(this.ctx.destination);
      this.noise = this.buildNoiseBuffer(this.ctx);
    }
    // "interrupted" is iOS after a phone call or Siri: it needs a gesture's
    // resume() just as "suspended" does.
    const state = this.ctx.state as string;
    if (state === "suspended" || state === "interrupted") void this.ctx.resume();

    // A game may have asked for music before the first gesture unlocked
    // audio; start it now that there is somewhere to play it.
    this.music.attach(this.ctx, this.master!);
    if (this.pendingTrack && !this._muted && !this._musicMuted) {
      this.music.play(this.pendingTrack);
    }
  }

  /**
   * The context and master bus, for a game that schedules its own audio
   * (GameHost.audioOutput). Unlocks first, so call it from inside a tap.
   */
  output(): { ctx: AudioContext; out: AudioNode } | null {
    this.unlock();
    return this.ctx && this.master ? { ctx: this.ctx, out: this.master } : null;
  }

  // ----- Music -----

  /** Start (or restart) a looping track. Safe to call before unlock. */
  playMusic(track: Track): void {
    this.pendingTrack = track;
    if (this._muted || this._musicMuted) return;
    if (this.music.attached) this.music.play(track);
  }

  stopMusic(): void {
    this.pendingTrack = null;
    this.music.stop();
  }

  /** Nudge the tempo, e.g. as the level climbs. */
  setMusicTempo(scale: number): void {
    this.music.setTempoScale(scale);
  }

  get musicMuted(): boolean {
    return this._musicMuted;
  }

  /**
   * Music has its own switch, separate from the master mute.
   *
   * A looping tune is the first thing an adult in the room wants to turn off
   * and the last thing a child does, so tying it to the effects mute would
   * mean silencing the whole arcade to stop the melody.
   */
  set musicMuted(value: boolean) {
    this._musicMuted = value;
    if (value) this.music.stop();
    else if (this.pendingTrack && !this._muted) this.music.play(this.pendingTrack);
  }

  /** Silence everything immediately -- used when the game is paused. */
  suspend(): void {
    // The scheduler keeps queueing into a suspended context otherwise, and
    // everything it queued arrives at once on resume.
    this.music.stop();
    if (this.ctx?.state === "running") void this.ctx.suspend();
  }

  resume(): void {
    const state = this.ctx?.state as string | undefined;
    if (state === "suspended" || state === "interrupted") void this.ctx?.resume();
    if (this.pendingTrack && !this._muted && !this._musicMuted) {
      this.music.play(this.pendingTrack);
    }
  }

  play(name: SoundName): void {
    if (!this.ctx || !this.master || this._muted) return;
    if (this.ctx.state !== "running") return;
    const t = this.ctx.currentTime;

    switch (name) {
      case "shoot":
        this.blip(t, "square", 880, 220, 0.09, 0.18);
        break;
      case "enemyHit":
        this.blip(t, "square", 320, 180, 0.05, 0.14);
        break;
      case "enemyExplode":
        this.burst(t, 0.28, 1800, 240, 0.32);
        break;
      case "playerExplode":
        this.burst(t, 0.9, 900, 60, 0.5);
        this.blip(t, "sawtooth", 180, 40, 0.8, 0.28);
        break;
      case "captureBeam":
        // Rising, wavering -- meant to read as "something has hold of you".
        this.blip(t, "sine", 180, 900, 1.1, 0.22, 14);
        break;
      case "rescue":
        this.arpeggio(t, [523, 659, 784, 1047], 0.075, "square", 0.24);
        break;
      case "waveStart":
        this.arpeggio(t, [392, 523], 0.11, "square", 0.2);
        break;
      case "bossHit":
        this.blip(t, "sawtooth", 140, 90, 0.16, 0.3);
        break;
      case "extraLife":
        this.arpeggio(t, [523, 659, 784, 1047, 1319], 0.06, "square", 0.22);
        break;
      case "uiMove":
        this.blip(t, "square", 440, 440, 0.04, 0.12);
        break;
      case "uiSelect":
        this.arpeggio(t, [660, 990], 0.05, "square", 0.16);
        break;

      // ----- Mallard Challenge -----
      case "shotgunBlast":
        // A noise burst gives it weight; the short high blip on top is the
        // transient "crack" that a pure low-pass sweep alone doesn't have.
        this.burst(t, 0.22, 2400, 140, 0.42);
        this.blip(t, "square", 1200, 200, 0.03, 0.16);
        break;
      case "duckFlush":
        // Two quick wobbling blips read as "wak-wak" without needing a
        // sampled quack.
        this.blip(t, "sawtooth", 520, 340, 0.09, 0.17, 26);
        this.blip(t + 0.11, "sawtooth", 480, 320, 0.09, 0.15, 26);
        break;
      case "duckHit":
        // Lighter and airier than enemyExplode -- a poof of feathers, not
        // a metal explosion.
        this.burst(t, 0.16, 2600, 700, 0.2);
        break;
      case "dogLaugh":
        // Three descending, wobbling blips -- the mocking "ha-ha-ha".
        this.blip(t, "square", 500, 400, 0.13, 0.2, 20);
        this.blip(t + 0.16, "square", 430, 340, 0.13, 0.2, 20);
        this.blip(t + 0.32, "square", 360, 280, 0.15, 0.2, 20);
        break;
      case "dogBark":
        this.blip(t, "sawtooth", 260, 160, 0.09, 0.24);
        break;
      case "roundClear":
        this.arpeggio(t, [440, 554, 659, 880], 0.08, "square", 0.22);
        break;
      case "roundFail":
        // A two-note falling sting -- the "aw, missed" beat.
        this.blip(t, "sawtooth", 300, 220, 0.18, 0.22);
        this.blip(t + 0.19, "sawtooth", 220, 120, 0.24, 0.22);
        break;

      // ----- Riley's Slime Shop -----
      case "slimePour":
        // A short *bloop* -- a sine sliding downward is about as close to the
        // sound of thick liquid landing as two oscillators get.
        this.blip(t, "sine", 620, 280, 0.11, 0.2);
        break;
      case "slimeStir":
        // Muted, low noise: a squelch rather than a note.
        this.burst(t, 0.13, 900, 220, 0.16);
        break;
      case "slimeServe":
        this.blip(t, "sine", 400, 720, 0.16, 0.2);
        this.burst(t, 0.14, 1400, 400, 0.14);
        break;
      case "orderIn":
        // The counter bell.
        this.arpeggio(t, [880, 1320], 0.06, "sine", 0.16);
        break;
      case "perfectOrder":
        // Deliberately the brightest sound in the game. It is the only
        // feedback that says "you nailed the colour", and it should be worth
        // chasing.
        this.arpeggio(t, [659, 880, 1047, 1319], 0.07, "square", 0.2);
        this.blip(t + 0.28, "sine", 1568, 1568, 0.22, 0.14);
        break;
      case "shopClose":
        this.arpeggio(t, [784, 659, 523], 0.13, "sine", 0.2);
        break;

      // ----- The squish screen -----
      case "slimeStretch":
        // A slow upward bend with a wobble on it. Pitch rising as the slime
        // is pulled is what sells "this is under tension" -- a flat tone
        // reads as a machine noise instead.
        this.blip(t, "sine", 220, 460, 0.26, 0.1, 9);
        break;
      case "slimeSquelch":
        // Wet and dull: noise swept hard downward, no pitched component. The
        // absence of a note is what makes it read as a substance rather than
        // an instrument.
        this.burst(t, 0.19, 1100, 130, 0.2);
        break;
      case "prizePop":
        // The cork-out-of-a-bottle moment: a very short noise transient with
        // a fast upward blip riding on top.
        this.burst(t, 0.05, 3000, 900, 0.22);
        this.blip(t + 0.01, "sine", 500, 1150, 0.12, 0.2);
        break;
      case "slimePop":
        // An air bubble giving way mid-stretch: tiny, high and quick, so a run
        // of them sounds like the crackle a real slime makes, not a toy gun.
        this.blip(t, "sine", 700, 1500, 0.045, 0.12);
        this.burst(t, 0.03, 4200, 1800, 0.08);
        break;
      case "slimeSnap":
        // Letting go of a long stretch: a low, wobbling *thwop* as it springs
        // back into a ball.
        this.blip(t, "sine", 340, 120, 0.2, 0.2, 12);
        this.burst(t + 0.02, 0.1, 900, 200, 0.12);
        break;
      case "prizeRare":
        this.burst(t, 0.06, 3200, 1000, 0.2);
        this.arpeggio(t + 0.02, [784, 1047, 1319], 0.07, "sine", 0.2);
        break;
      // ----- Highway Hop -----
      case "frogHop":
        // Short upward blip. It fires on every single hop, so it has to be
        // brief and quiet enough to hear forty times a minute without grating.
        this.blip(t, "sine", 320, 620, 0.06, 0.12);
        break;
      case "frogSplat":
        // Dull and downward: a bump, not a crunch. Nothing dies here.
        this.blip(t, "square", 300, 90, 0.16, 0.2);
        this.burst(t, 0.12, 800, 160, 0.16);
        break;
      case "frogHome":
        this.arpeggio(t, [659, 880, 1175], 0.07, "sine", 0.2);
        break;
      case "levelClear":
        this.arpeggio(t, [523, 659, 784, 1047, 1319], 0.08, "square", 0.22);
        break;

      // ----- Brickfall -----
      case "pieceMove":
        // Fires on every sideways nudge, so it has to be almost subliminal.
        this.blip(t, "square", 320, 320, 0.025, 0.07);
        break;
      case "pieceRotate":
        this.blip(t, "square", 520, 660, 0.05, 0.1);
        break;
      case "pieceLand":
        this.blip(t, "square", 200, 120, 0.07, 0.14);
        break;
      case "lineClear":
        this.arpeggio(t, [784, 1047], 0.05, "square", 0.18);
        this.burst(t, 0.16, 2600, 700, 0.14);
        break;
      case "fourLines":
        // Four rows at once is the thing the whole game is built around, so
        // it gets a fanfare rather than a louder version of the single.
        this.arpeggio(t, [523, 659, 784, 1047, 1319, 1568], 0.06, "square", 0.2);
        this.burst(t, 0.3, 3000, 500, 0.18);
        break;
      case "levelUp":
        this.arpeggio(t, [659, 880, 1047], 0.07, "sine", 0.2);
        break;
      case "comboUp":
        // Sits on top of the clear, a step higher, so a second clear in a row
        // sounds like it is going somewhere.
        this.arpeggio(t + 0.1, [1319, 1760], 0.05, "triangle", 0.16);
        break;
      case "comboHot":
        // Three in a row and beyond.
        this.arpeggio(t + 0.1, [1568, 1976, 2637], 0.05, "triangle", 0.17);
        break;
      case "boardClear":
        this.arpeggio(t, [523, 784, 1047, 1568, 2093], 0.08, "sine", 0.22);
        this.burst(t + 0.1, 0.5, 4000, 400, 0.14);
        break;
      // Brick Blast's power bricks (v0.54.0).
      case "blastBomb":
        // A round, friendly boom: low and soft-edged, nothing harsh.
        this.burst(t, 0.45, 1200, 90, 0.36);
        this.blip(t, "sine", 160, 50, 0.35, 0.26);
        break;
      case "blastBolt":
        // A quick electric crackle that rises.
        this.blip(t, "sawtooth", 220, 1760, 0.14, 0.16);
        this.burst(t + 0.02, 0.12, 6000, 2500, 0.14);
        break;
      case "blastStar":
        this.arpeggio(t, [1047, 1319, 1568, 2093], 0.045, "triangle", 0.18);
        break;

      // ----- JB's Tower Trouble -----
      case "towerJump":
        this.blip(t, "square", 330, 620, 0.12, 0.16);
        break;
      case "jumpScore":
        this.blip(t, "square", 880, 1320, 0.07, 0.14);
        break;
      case "junkThrow":
        // A heavy whoosh: the robot heaving something off the top girder.
        this.burst(t, 0.2, 700, 180, 0.16);
        this.blip(t, "triangle", 180, 90, 0.18, 0.16);
        break;
      case "junkSmash":
        this.burst(t, 0.18, 3200, 900, 0.22);
        this.blip(t, "square", 520, 140, 0.14, 0.16);
        break;
      case "wrenchGet":
        this.arpeggio(t, [523, 784, 1047, 1568], 0.05, "square", 0.18);
        break;
      case "towerBonk":
        this.blip(t, "sawtooth", 420, 90, 0.34, 0.24);
        this.burst(t, 0.12, 1200, 300, 0.18);
        break;
      case "rescue":
        this.arpeggio(t, [392, 523, 659, 784, 1047], 0.09, "square", 0.2);
        this.blip(t + 0.5, "sine", 1047, 1047, 0.35, 0.14, 6);
        break;
      // ----- Black Disc -----
      case "discRoundStart":
        this.arpeggio(t, [440, 554, 659], 0.09, "square", 0.2);
        break;
      case "discPass":
        this.blip(t, "square", 700, 1000, 0.06, 0.16);
        break;
      case "discSkipCost":
        // A small downward wince -- distinct from the free skip's silence,
        // so losing time to a skip is felt as well as seen on the bar.
        this.blip(t, "square", 500, 260, 0.09, 0.18);
        break;
      // Five steps standing in for one continuously accelerating, brightening
      // tick -- louder and a little higher each time, so the round feels like
      // it's closing in even though the exact time left is never shown.
      case "discTick1":
        this.blip(t, "square", 560, 560, 0.045, 0.17);
        break;
      case "discTick2":
        this.blip(t, "square", 660, 660, 0.045, 0.2);
        break;
      case "discTick3":
        this.blip(t, "square", 780, 780, 0.04, 0.23);
        break;
      case "discTick4":
        this.blip(t, "square", 900, 900, 0.04, 0.26);
        break;
      case "discTick5":
        this.blip(t, "square", 1080, 1080, 0.035, 0.29);
        break;
      case "discBuzz":
        // A flat, ugly buzz on purpose -- the one sound in the game that
        // should feel like a mistake rather than a reward.
        this.burst(t, 0.4, 1400, 90, 0.3);
        this.blip(t, "sawtooth", 220, 60, 0.4, 0.26);
        break;
      case "discRuleBreak":
        this.blip(t, "square", 520, 260, 0.14, 0.22);
        this.blip(t + 0.13, "square", 400, 180, 0.16, 0.22);
        break;
      case "discWin":
        this.arpeggio(t, [523, 659, 784, 1047, 1319], 0.08, "square", 0.22);
        this.blip(t + 0.42, "sine", 1568, 1568, 0.4, 0.16, 6);
        break;
      // ----- Plasma Sort -----
      // A puzzle is played in a quiet room, one tap at a time, for minutes.
      // Everything here is a soft sine and short: the lift and the pour are
      // heard dozens of times a game and have to stay pleasant on the last.
      case "plasmaLift":
        this.blip(t, "sine", 520, 700, 0.07, 0.1);
        break;
      case "plasmaDrop":
        this.blip(t, "sine", 620, 440, 0.07, 0.08);
        break;
      case "plasmaPour":
        // Rise, then a low "set down" as the run lands in the next tube.
        this.blip(t, "sine", 440, 880, 0.12, 0.11);
        this.blip(t + 0.26, "sine", 300, 220, 0.09, 0.14);
        break;
      case "plasmaDeny":
        // A dull double-tap rather than a buzzer: "not there", not "wrong".
        this.blip(t, "triangle", 190, 170, 0.06, 0.16);
        this.blip(t + 0.08, "triangle", 170, 150, 0.07, 0.14);
        break;
      case "plasmaUndo":
        this.blip(t, "sine", 760, 380, 0.13, 0.1);
        break;
      case "plasmaSeal":
        this.arpeggio(t, [784, 1175], 0.07, "sine", 0.17);
        this.blip(t + 0.14, "sine", 1568, 1568, 0.22, 0.09);
        break;
      case "plasmaSolved":
        this.arpeggio(t, [523, 659, 784, 1047], 0.09, "sine", 0.2);
        break;
      case "plasmaPerfect":
        this.arpeggio(t, [523, 659, 784, 1047, 1319, 1568], 0.08, "sine", 0.2);
        this.blip(t + 0.52, "sine", 2093, 2093, 0.45, 0.13, 6);
        break;
      // ----- Letter Lock -----
      // A combination lock: small mechanical clicks while you type, and one
      // tumbler falling per tile as a guess is read back. The three tumbler
      // sounds climb in pitch with how good the news is, so the row can be
      // followed with your eyes shut.
      case "lockKey":
        // Heard five times a guess, thirty times a game: barely there.
        this.blip(t, "triangle", 560, 500, 0.03, 0.09);
        break;
      case "lockBack":
        this.blip(t, "triangle", 380, 300, 0.04, 0.08);
        break;
      case "lockDeny":
        // The same dull double-tap as a refused pour: "not that", not "wrong".
        this.blip(t, "triangle", 190, 170, 0.06, 0.16);
        this.blip(t + 0.08, "triangle", 170, 150, 0.07, 0.14);
        break;
      case "lockTurn":
        // The dial being spun: a short dry rattle.
        this.burst(t, 0.07, 1600, 500, 0.1);
        this.blip(t, "triangle", 260, 200, 0.06, 0.1);
        break;
      case "lockOut":
        this.blip(t, "triangle", 210, 180, 0.06, 0.12);
        break;
      case "lockClose":
        this.blip(t, "sine", 520, 580, 0.09, 0.12);
        break;
      case "lockLocked":
        this.burst(t, 0.03, 3000, 1200, 0.08);
        this.blip(t, "sine", 880, 880, 0.12, 0.13);
        break;
      case "lockOpen":
        // The shackle springing: a click, then the run up.
        this.burst(t, 0.06, 2600, 700, 0.18);
        this.arpeggio(t + 0.05, [523, 659, 784, 1047, 1319], 0.08, "sine", 0.2);
        this.blip(t + 0.5, "sine", 1568, 1568, 0.4, 0.12, 6);
        break;
      case "lockMiss":
        // Soft and settling rather than a buzzer. A child hears this one, and
        // it should sound like "that's all for today", not like being told off.
        this.arpeggio(t, [523, 440, 392], 0.16, "sine", 0.15);
        break;

      // ----- Forest Dash -----
      case "dashJump":
        // Soft and woody, because it fires every couple of seconds.
        this.blip(t, "triangle", 300, 560, 0.1, 0.13);
        break;
      case "dashBounce":
        // The mushroom cap giving way and springing back: a long rubbery rise.
        this.blip(t, "sine", 140, 720, 0.28, 0.2, 11);
        break;
      case "dashTrip":
        this.blip(t, "triangle", 260, 120, 0.14, 0.16);
        this.burst(t, 0.06, 900, 300, 0.1);
        break;
      case "dashAcorn":
        this.blip(t, "sine", 1046, 1568, 0.06, 0.1);
        break;
      case "dashFinish":
        this.arpeggio(t, [392, 523, 659, 784, 1047], 0.08, "triangle", 0.22);
        this.blip(t + 0.42, "sine", 1047, 1047, 0.36, 0.13, 6);
        break;
      case "dashSlide":
        // Onto the ice: a quick rising swish.
        this.burst(t, 0.22, 2400, 5200, 0.07);
        this.blip(t, "sine", 660, 990, 0.18, 0.06);
        break;
      case "dashBonk":
        // Bumping the icicles: a glassy tinkle, a little down, not a buzzer.
        this.arpeggio(t, [1568, 1319, 1175], 0.05, "triangle", 0.12);
        this.burst(t, 0.05, 3000, 1200, 0.08);
        break;

      // ----- Dad's Prize Drop -----
      case "dropLetGo":
        this.blip(t, "sine", 520, 300, 0.07, 0.1);
        break;
      case "dropKnock":
        // Capsules knocking together. Quiet, because a full tank does it a lot.
        this.blip(t, "triangle", 210, 130, 0.05, 0.08);
        break;
      case "dropMerge2":
      case "dropMerge3":
      case "dropMerge4":
      case "dropMerge5":
      case "dropMerge6":
      case "dropMerge7":
      case "dropMerge8":
      case "dropMerge9": {
        // One note up a major scale for each prize up the ladder, so a chain
        // of merges plays a run and a big prize sounds like one.
        const step = Number(name.slice(-1)) - 2;
        const hz = 392 * 2 ** (([0, 2, 4, 5, 7, 9, 11, 12][step] ?? 0) / 12);
        this.blip(t, "sine", hz * 0.5, hz, 0.05, 0.12);
        this.blip(t + 0.04, "triangle", hz, hz, 0.2, 0.2);
        if (step >= 4) this.blip(t + 0.11, "sine", hz * 1.5, hz * 1.5, 0.22, 0.12);
        break;
      }
      case "dropGrand":
        this.burst(t, 0.07, 3200, 1200, 0.16);
        this.arpeggio(t + 0.02, [523, 659, 784, 1047, 1319], 0.08, "triangle", 0.2);
        this.blip(t + 0.44, "sine", 1568, 1568, 0.4, 0.14, 6);
        break;
      case "dropWarn":
        this.blip(t, "triangle", 330, 294, 0.14, 0.12);
        break;
      case "dropFull":
        // The cabinet is full, which is how every game ends. A sigh, not a siren.
        this.arpeggio(t, [392, 330, 262], 0.17, "sine", 0.16);
        break;

      // ----- Word Voltage -----
      // One note per letter picked up, climbing a major scale, so a long
      // word sounds like it's charging. Short and quiet: a fast swipe plays
      // several in a row.
      case "cubeShake":
        // Wooden cubes rattling in a plastic tray, thinning out as they settle.
        for (let i = 0; i < 22; i += 1) {
          const at = t + i * 0.055 + Math.random() * 0.03;
          this.burst(at, 0.035, 2600 + Math.random() * 1800, 700, 0.12 * (1 - i / 30));
          if (i % 2 === 0) this.blip(at, "triangle", 300 + Math.random() * 260, 170, 0.04, 0.07);
        }
        break;
      case "cubeLand":
        this.burst(t, 0.07, 1600, 300, 0.16);
        this.blip(t, "triangle", 190, 120, 0.09, 0.14);
        this.arpeggio(t + 0.06, [523, 784], 0.07, "sine", 0.12);
        break;
      case "voltTick1":
      case "voltTick2":
      case "voltTick3":
      case "voltTick4":
      case "voltTick5":
      case "voltTick6":
      case "voltTick7": {
        const hz = [523, 587, 659, 698, 784, 880, 988][Number(name.slice(-1)) - 1] ?? 523;
        this.blip(t, "triangle", hz, hz * 1.01, 0.07, 0.11);
        break;
      }
      case "voltWord":
        // The board taking the word: a quick bright chime.
        this.arpeggio(t, [784, 1047, 1319], 0.055, "sine", 0.17);
        this.blip(t + 0.17, "triangle", 1568, 1568, 0.16, 0.08);
        break;
      case "voltBonus":
        // A chirp of its own, so a bonus never sounds like a board word.
        this.blip(t, "square", 1175, 1760, 0.07, 0.08);
        this.blip(t + 0.08, "square", 1397, 2093, 0.08, 0.07);
        break;
      case "voltCharge":
        // Five bonus words: the meter tipping over into a bolt.
        this.blip(t, "sawtooth", 220, 880, 0.18, 0.08);
        this.arpeggio(t + 0.16, [880, 1175, 1568], 0.06, "square", 0.1);
        break;
      case "voltAgain":
        // Already found. A soft double tap, never a buzzer.
        this.blip(t, "sine", 660, 640, 0.05, 0.08);
        this.blip(t + 0.07, "sine", 660, 640, 0.05, 0.06);
        break;
      case "voltShuffle":
        this.burst(t, 0.12, 1800, 600, 0.07);
        this.blip(t, "triangle", 440, 620, 0.12, 0.06);
        break;
      case "voltHint":
        // A ping, for one square lighting up.
        this.blip(t, "sine", 1319, 1319, 0.22, 0.12, 5);
        break;
      case "voltWin":
        // Powered up: a run to the top and a held note. Under a second.
        this.arpeggio(t, [523, 659, 784, 1047, 1319], 0.07, "square", 0.13);
        this.blip(t + 0.36, "sine", 1568, 1568, 0.5, 0.13, 6);
        break;
      // ----- Solitaire -----
      // Paper, not chiptune, for the cards themselves: a flick of filtered
      // noise. Only a card going home gets a note, so a game played by ear
      // sounds like a table until it starts to come out.
      case "cardDeal":
        for (let i = 0; i < 7; i += 1) this.burst(t + i * 0.07, 0.05, 3800, 1400, 0.06);
        break;
      case "cardFlick":
        this.burst(t, 0.05, 4200, 1500, 0.08);
        break;
      case "cardPlace":
        this.burst(t, 0.06, 1800, 400, 0.11);
        this.blip(t, "triangle", 230, 170, 0.05, 0.05);
        break;
      case "cardHome":
        this.burst(t, 0.04, 3000, 1200, 0.06);
        this.blip(t + 0.02, "sine", 988, 1319, 0.1, 0.08);
        break;
      case "cardDeny":
        this.blip(t, "triangle", 200, 175, 0.06, 0.12);
        this.blip(t + 0.08, "triangle", 180, 160, 0.07, 0.1);
        break;
      case "cardUndo":
        this.blip(t, "sine", 700, 420, 0.1, 0.07);
        break;
      case "cardWin":
        this.arpeggio(t, [523, 659, 784, 1047, 1319], 0.08, "square", 0.12);
        this.blip(t + 0.42, "sine", 1568, 1568, 0.55, 0.12, 6);
        break;
      // ----- Reflex Rush -----
      case "stackPlace":
        this.burst(t, 0.05, 2400, 700, 0.1);
        this.blip(t, "square", 260, 200, 0.07, 0.12);
        break;
      case "stackPerfect":
        this.blip(t, "square", 784, 1175, 0.09, 0.14);
        this.blip(t + 0.05, "sine", 1568, 1568, 0.14, 0.08);
        break;
      case "stackBonus":
        this.arpeggio(t, [659, 880, 1175, 1568], 0.05, "square", 0.15);
        break;
      case "stackMiss":
        this.blip(t, "sawtooth", 300, 70, 0.4, 0.2);
        this.burst(t, 0.18, 900, 200, 0.14);
        break;
      case "flashHit":
        this.blip(t, "square", 1047, 1397, 0.08, 0.14);
        break;
      case "flashEarly":
        this.blip(t, "triangle", 220, 150, 0.14, 0.18);
        this.blip(t + 0.12, "triangle", 180, 120, 0.16, 0.16);
        break;
      case "zapHit":
        this.blip(t, "square", 880, 1760, 0.07, 0.13);
        this.burst(t, 0.04, 4000, 2000, 0.06);
        break;
      case "zapBad":
        this.blip(t, "sawtooth", 180, 110, 0.16, 0.16);
        break;
      case "zapFade":
        this.blip(t, "sine", 520, 300, 0.12, 0.06);
        break;
      case "driveTap":
        // Short and quiet: at ten a second, anything longer turns to mush.
        this.blip(t, "square", 300, 420, 0.03, 0.06);
        break;
      case "driveMilestone":
        this.arpeggio(t, [523, 784, 1047], 0.05, "square", 0.16);
        break;
      // ----- Circuit Climb -----
      case "climbBounce":
        // A spring, quietly: it plays on every landing.
        this.blip(t, "sine", 260, 520, 0.08, 0.09);
        break;
      case "climbBoost":
        this.blip(t, "triangle", 300, 1100, 0.22, 0.15);
        this.blip(t + 0.05, "sine", 600, 1600, 0.18, 0.08);
        break;
      case "climbBreak":
        this.burst(t, 0.14, 2200, 400, 0.16);
        this.blip(t, "triangle", 300, 140, 0.1, 0.1);
        break;
      case "climbRelay":
        // Power coming back on: a chime that climbs.
        this.arpeggio(t, [659, 880, 1319], 0.06, "sine", 0.17);
        break;
      case "climbZone":
        this.arpeggio(t, [392, 523, 659, 784], 0.08, "triangle", 0.18);
        break;
      case "climbOver":
        this.blip(t, "sine", 520, 110, 0.6, 0.16);
        break;
      // ----- Marble Switch -----
      case "marbleRoll":
        // Glass on acrylic: a soft, low rumble that repeats while they roll.
        this.burst(t, 0.12, 900, 300, 0.035);
        break;
      case "marbleClick":
        // The brass lever snapping over.
        this.blip(t, "square", 1800, 1200, 0.025, 0.07);
        this.blip(t + 0.02, "triangle", 600, 500, 0.04, 0.06);
        break;
      case "marbleDrop":
        this.blip(t, "triangle", 700, 420, 0.09, 0.1);
        break;
      case "marbleChime":
        // A glass marble settling in its cup.
        this.blip(t, "sine", 1319, 1319, 0.35, 0.12);
        this.blip(t + 0.05, "sine", 1976, 1976, 0.3, 0.06);
        break;
      case "marbleMiss":
        // Soft, never a buzzer.
        this.blip(t, "sine", 330, 247, 0.32, 0.12);
        break;
      case "marbleFlipper":
        // A spring-loaded kick: a sharp snap and a little boing.
        this.blip(t, "square", 2200, 900, 0.03, 0.06);
        this.blip(t + 0.02, "sine", 300, 620, 0.12, 0.08);
        break;
      case "marbleTurn":
        // A ratchet: three quick clicks as the wheel steps round.
        for (let i = 0; i < 3; i += 1) this.blip(t + i * 0.045, "square", 1500 - i * 150, 1100, 0.018, 0.05);
        break;
      case "marbleGear":
        this.blip(t, "triangle", 420, 380, 0.08, 0.08);
        this.blip(t + 0.05, "square", 1600, 1200, 0.02, 0.05);
        break;
      case "marbleTrip":
        // A bulb warming up: a soft hum that rises into a ding.
        this.blip(t, "sine", 180, 360, 0.18, 0.06);
        this.blip(t + 0.12, "sine", 1568, 1568, 0.4, 0.1);
        break;
      case "marbleGate":
        // The gate sliding open: a soft mechanical thunk.
        this.burst(t, 0.08, 1200, 300, 0.08);
        this.blip(t, "triangle", 220, 160, 0.1, 0.09);
        break;
      case "marbleLights":
        // A perfect run: the clear fanfare with the lights running round it.
        this.arpeggio(t, [659, 784, 988, 1319, 1568], 0.07, "sine", 0.16);
        this.arpeggio(t + 0.4, [1319, 1568, 1976], 0.06, "triangle", 0.08);
        break;
      // ----- Fact Frenzy -----
      case "factGo":
        this.arpeggio(t, [523, 784], 0.07, "square", 0.12);
        break;
      case "factRight":
        // Short and bright: it plays twenty times a round and must never tire.
        this.blip(t, "sine", 1047, 1047, 0.07, 0.14);
        this.blip(t + 0.05, "sine", 1568, 1568, 0.1, 0.11);
        break;
      case "factMiss":
        // A soft low boop, never a buzzer: a miss is where the hint starts.
        this.blip(t, "sine", 330, 262, 0.16, 0.12);
        break;
      case "factTick":
        this.blip(t, "square", 1320, 1320, 0.025, 0.05);
        break;
      case "factTimeUp":
        this.arpeggio(t, [784, 659, 523], 0.09, "triangle", 0.14);
        break;
      case "factRecord":
        // Three rising notes, then the sparkle on top.
        this.arpeggio(t, [523, 659, 784], 0.16, "square", 0.15);
        this.arpeggio(t + 0.5, [1047, 1319, 1568, 2093], 0.06, "sine", 0.14);
        this.blip(t + 0.78, "sine", 2093, 2093, 0.4, 0.1, 7);
        break;
      case "factPrize":
        this.burst(t, 0.06, 3200, 1400, 0.12);
        this.arpeggio(t + 0.02, [784, 988, 1175, 1568], 0.07, "triangle", 0.15);
        break;
      // ----- Word Workshop -----
      case "wordTile":
        // A wooden letter block set down: a short knock, not a beep.
        this.burst(t, 0.03, 1800, 600, 0.08);
        this.blip(t, "triangle", 520, 420, 0.05, 0.09);
        break;
      case "wordStamp":
        // The workshop stamp coming down on the card.
        this.burst(t, 0.07, 900, 200, 0.16);
        this.blip(t, "square", 196, 131, 0.12, 0.12);
        this.arpeggio(t + 0.12, [784, 1047], 0.08, "sine", 0.1);
        break;
      case "marbleClear":
        this.arpeggio(t, [659, 784, 988, 1319], 0.08, "sine", 0.16);
        break;
      case "prizeLegendary":
        // Deliberately the longest and brightest sound in the arcade. A child
        // should be able to hear from the next room that something good just
        // came out of the slime.
        this.burst(t, 0.08, 3600, 1200, 0.22);
        this.arpeggio(t + 0.02, [523, 659, 784, 1047, 1319, 1568], 0.075, "square", 0.19);
        this.blip(t + 0.5, "sine", 2093, 2093, 0.42, 0.15, 7);
        break;
    }
  }

  /** A pitched tone that slides from `from` Hz to `to` Hz. */
  private blip(
    startTime: number,
    type: OscillatorType,
    from: number,
    to: number,
    duration: number,
    gain: number,
    vibratoHz = 0,
  ): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, to),
      startTime + duration,
    );

    if (vibratoHz > 0) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = vibratoHz;
      lfoGain.gain.value = from * 0.12;
      lfo.connect(lfoGain).connect(osc.frequency);
      lfo.start(startTime);
      lfo.stop(startTime + duration);
    }

    // Fast attack, exponential decay -- the classic chip envelope.
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.exponentialRampToValueAtTime(gain, startTime + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env).connect(master);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  /** Filtered noise -- explosions. The filter sweep is what gives it weight. */
  private burst(
    startTime: number,
    duration: number,
    filterFrom: number,
    filterTo: number,
    gain: number,
  ): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noise) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterFrom, startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(20, filterTo),
      startTime + duration,
    );

    const env = ctx.createGain();
    env.gain.setValueAtTime(gain, startTime);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter).connect(env).connect(master);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  private arpeggio(
    startTime: number,
    notes: number[],
    noteLength: number,
    type: OscillatorType,
    gain: number,
  ): void {
    notes.forEach((hz, i) => {
      this.blip(startTime + i * noteLength, type, hz, hz, noteLength * 1.6, gain);
    });
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
}
