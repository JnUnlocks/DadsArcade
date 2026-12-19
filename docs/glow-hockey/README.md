# Glow Hockey — beta release handoff

**Status:** proposed Dad’s Arcade cabinet, awaiting developer review and real-device acceptance. This PR must not deploy automatically. Originally cut from main at `b69c73b`; updated with Gin Rummy release `444156c` before review.

## What ships
- Classic: portrait CPU match, first to five, Standard and Expert, one-thumb relative drag, mouse and Arrow/WASD.
- Bank Shots: five authored setups, one launch per shot, optional Aim Guide, 100 points per valid bank. Guides and no-guide bests are separate.
- Local Two Player: opposite ends of the same screen, independent pointer capture/ownership, first to five. Portrait tablet is the primary tabletop layout; landscape is letterboxed by the shared arcade View, not a full-width horizontal-table design.
- Local-only records; no initials prompt, public ranking or new backend/schema requirements. The existing arcade play-open event still applies.
- Shared settings, pause/resume, procedural audio, reduced motion, BETA tile, accessible menu buttons, version and cache bump.
- Direct link after deployment: `https://play.hyperdrive-arcade.workers.dev/?play=glow-hockey`.

## Art and assets

The runtime tile is [cover.webp](../../src/games/glowhockey/cover.webp), 512 × 512, original generated neon pixel-art, with Canvas fallback. This is cabinet/album artwork, not an audio album. Sound uses the existing arcade's synthesized sound effects; there are no external music, fonts, logos, photo assets or new packages needed. The rink and hit geometry are rendered in code.

Original design references, optimized for this handoff (not loaded by the game; mockup scores/text are illustrative):
- [Classic portrait](concepts/classic.webp)
- [Bank Shots portrait](concepts/bank-shots.webp)
- [Local match and mode selection](concepts/local-two-player.webp)
- [Earlier overview](concepts/overview.webp)

The [original developer prompt](DEVELOPER_PROMPT.md) is preserved as the gameplay/design authority. The mockups' full-width landscape tablet treatment is a future polish item; it does not override the current shared portrait View.

## Implementation map

| File | Responsibility |
|---|---|
| `src/games/glowhockey/index.ts` | Mode menu, match loop, drag/keyboard input, CPU, visuals, score and rematch |
| `physics.ts` in the game directory | Logical 320×480 rink; 240Hz bounded substeps, rounded rails/posts, capped velocities, authored bank shots, qualifying contact rules |
| `records.ts` | Versioned local records; storage failure tolerated |
| `physics.test.ts`, `records.test.ts` | Physics, qualifying samples, local best and streak tests |
| `hockey.css`, `cover.webp` | In-game UI and cabinet art |
| `src/games/index.ts`, `src/ui/catalog.ts` | Registry and Action shelf |
| `src/releases.ts`, `package*.json`, `public/sw.js` | Proposed 0.64.0 and cache version |
| `public/sw.js`, existing Vite/Worker config | Existing offline and delivery pipeline; no new secrets |

Core tuning constants: puck 10 radius / 1150 units per second max, mallet 25 radius / 680 player max, CPU 350 Standard / 490 Expert, CPU reaction 180 ms / 75 ms. Goal width 110 logical units (post geometry narrows effective opening). Physics sample swipes use 565 units/second; all five are tested through actual mallet collisions and the same bank validator.

## Gate before merge

Run on the latest main after rebasing (resolve any release/cache version collisions; unrelated concurrent arcade work must not be reverted).

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run preview
```

Use `/?play=glow-hockey` in the preview. CI already runs typecheck, all tests and production build on PRs. With the existing local Worker available, optionally use `npm run cf:dev` to also exercise play-open events. Do not run a production deploy merely to test this PR.

Manual QA required prior to merge or production promotion:
- [ ] iPhone Safari and installed home-screen PWA: full first-to-five Standard and Expert, both win/loss, own-goal, rematch, one-thumb drift/regrip, rail reach and pause/resume. Make sure menu scrolls on short phones and score is not under the notch.
- [ ] Verify a foul/direct or extra-wall bank misses; score all five on a device; retry guide On and Off and verify separate persisted bests after refresh. Confirm sample paths are achievable by real touch.
- [ ] iPad: simultaneous touches in opposite halves, cancel/lost capture, rotate, app switch/resume and full local match. Review portrait layout with two players; assess landscape letterbox usability.
- [ ] Desktop Chromium, Safari if available: mouse and keyboard, new-game/quit and feedback paths.
- [ ] With the built PWA served from a test Worker, open once online and reopen airplane-mode/offline. Verify tile image, game bundle, local records, and no public leaderboard for this cabinet.
- [ ] Mute / reduced motion / storage-blocked use. Confirm all other cabinets open and API behavior stays intact.

## Production promotion (developer only)

After approved review, passing CI and device QA, merge the PR, update local main and use Dad's Arcade's existing authenticated release process (`npm run deploy`). It checks main freshness, builds and deploys the existing Cloudflare Worker, applying the existing schema. No new database, migration, secret, or hosting account is necessary for Glow Hockey. Follow the repository's normal production account and deployment safeguards; do not create a new Worker or run an unauthorized production deploy.

Post-release: open the direct link, play all three modes, check the home tile and What's New, confirm offline reopening. Collect family feedback via the shared pause screen. In an emergency, use the existing Cloudflare rollback process or revert the PR on main, bump cache version consistently, and redeploy the known-good build.

## Known limitations / follow-ups
- This is a BETA implementation, not a finished game release. Real-device touch feel, CPU difficulty, landscape tabletop polish, audio feel and offline PWA checks are release review items.
- Bank score and Classic records are device-local by design; a competitive public daily bank board is explicitly deferred until fair verification and precision tiebreaks exist.
- Existing Vite build may report a large bundle warning; no extra runtime dependency or large media was added by this cabinet.
