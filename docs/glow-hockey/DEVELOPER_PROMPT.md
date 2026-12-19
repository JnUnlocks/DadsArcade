# Glow Hockey | Dad’s Arcade developer prompt

Build Glow Hockey inside the existing Dad’s Arcade PWA. The primary experience is a portrait iPhone match against the CPU with one-thumb drag controls. Add a solo Bank Shots challenge and local two-player on a shared iPad. Use the existing app shell, routing, tile conventions, settings, and service worker. Open Classic first in the mode list and keep its start path short.

## Modes and scoring

| Mode | Rules | Records |
|---|---|---|
| Classic | Player vs. CPU, first to five. Each goal is one point with no win-by-two rule. Offer Standard and Expert CPU settings with the same rink and player physics. | Local wins, losses, and best winning streak by difficulty. |
| Bank Shots | Five fixed trick shots per run. Each begins from a known puck and mallet position. Hit that shot’s marked wall segment, then score in the far goal. | Local best out of 500 for the five-shot set. Track Aim Guide On and Off separately. |
| Local Two Player | Two people play at opposite ends of one iPad. Both move freely within their own half. First to five. | Match result and a Rematch button. |

### Match rules

After a goal, freeze game input during a brief score animation, then reset the puck and mallets. Opening serve uses a random side. After each goal, serve gently toward the side that conceded. Award a point when the whole puck crosses the goal plane within the posts. A collision with a post stays in play. An own goal awards the other side one point. Freeze and show the result immediately at five. Provide single-tap rematch. Only completed Classic matches affect local stats. A loss resets the streak for that difficulty.

### Bank Shots rules

Each shot has one launch, a fixed puck position, one valid side-rail segment, and a far goal. A first mallet strike above the minimum launch threshold commits the attempt and disables subsequent strikes. Count the first side-wall contact only. A legal bank requires that contact to be inside the marked segment, followed by a goal with no additional wall or post contacts. A wrong bank, straight goal, return through the near goal, stalled puck, or eight-second flight timeout scores zero. Show why the attempt scored or missed, then let the player start the next shot. A bank that qualifies scores 100. Each run therefore scores 0–500 in 100-point increments. Use “300 / 500” and “3 of 5 made” in the result. Show current shot position separately from made-shot count.

Author one starter set and verify all shots using the actual physics. Start with a broad near-side zone and progress through left and right banks and tighter segments. Keep shot IDs, initial positions, target ranges, and legal sample launches in level data. The optional Aim Guide displays an example path derived from the shot data. Lock the guide setting when a run begins. Store completed runs by challenge set ID, scoring rules version, and guide setting. Retrying restarts all five attempts, keeping the personal best.

### Record and leaderboard decision

Ship with on-device records through the arcade’s existing persistence pattern. Keep play available when storage is blocked. Local bests are device-specific. Classic’s win streak is the match record. Bank Shots is the high-score mode because everyone can play the same five setups. The five-shot score is intentionally coarse for the first release.

If an online leaderboard is approved later, use a Daily Bank Shots set with a fixed challenge ID, identical inputs and physics version, and Aim Guide Off. Add a verified precision tiebreak before launching public competition. A possible tiebreak is summed distance from the center of each target segment on legal goals, with lower distance winning. Keep raw score primary, and share placement for equal results. Submit to existing arcade services only if they support a fair run verification path. Use no public player names or accounts by default. A local best should never imply global placement.

## iPhone controls and layout

- Use a portrait overhead rink centered between the safe-area HUD and the bottom safe area. Keep the score and pause above the table, with room for the puck and mallets and no buttons over live play.
- Start drag anywhere on the lower half. Anchor at touch-down without teleporting the mallet. Apply pointer deltas to the mallet target while preserving a small visual gap between thumb and mallet where possible. Use pointer capture during the gesture, clamp to the player half and rails, and cap mallet speed. Allow the player to lift and regrip without a jump. Tune the initial position and gain on a real phone.
- On desktop, offer mouse drag and Arrow/WASD movement. Keep mouse, keyboard, and pointer cancellation consistent. Prevent rink gestures from scrolling the page while leaving normal menu navigation available.
- On iPad, use one touch pointer ID per half, assign ownership at pointer-down, and retain it until release or cancellation. Allow both touches at once. Show each score upright to its player, with pause reachable from either end. Adapt the tabletop orientation with the short goals at opposite ends.

## Rink, puck and CPU

Use a single logical rink shared by gameplay and rendering, with consistent aspect ratio across screens. Give the puck a circular collider, solid side rails, rounded corners, and actual open goal mouths. Use fixed-step simulation and swept puck tests or bounded collision substeps. Exchange momentum with moving mallets and reflect off rails. Separate overlaps without double hits and cap extreme puck velocity. Confirm slow puck behavior and recover persistent stalls with a neutral re-serve in Classic and local play.

Make the CPU defend and intercept from its own half with capped speed and a reaction delay. Standard should occasionally misread angled shots. Expert may predict one rail bounce and react sooner. Render the mallet moving to each interception rather than jumping to the puck. Keep values configurable and test for defendable shots, useful banks, and rallies that feel good at phone scale.

## Art and sound

Use the accompanying Classic portrait, Bank Shots portrait, and mode selection / iPad mockups as visual direction. Draw the live rink, hit geometry, score, rails, mallets and controls in code. Use deep navy enamel, cyan player accents, hot pink opponent accents, white puck, and amber marked rail. Keep the puck readable against the trail. Distinguish sides with labels and configuration as well as color. Use short original audio cues for rail, strike and score. Honor existing mute and reduced motion settings. Preserve route feedback without requiring effects. The built-in mockup score is illustrative. The scoring spec above governs the game.

## Acceptance checks

- Run a full first-to-five Classic match in the installed iPhone PWA and Safari. Verify the drag offset, regrip, rail reach, readability, pause, and fast rematch.
- Verify swept goal and post contact, a high-speed bank, own goals, stalled puck, and max velocity.
- Finish all five bank setups with their documented sample shots. Verify direct shots, unmarked segments, extra wall contacts, guide-separated records, and score persistence.
- Test simultaneous two-player touches, pointer cancel, rotation, app switch, and stable round resumption. Pause when the app hides and require explicit resume.
- Verify offline reopening after the existing service worker has cached the game. Run project checks and report device coverage, the game route, and tuning values.
