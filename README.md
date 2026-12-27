# Dad's Arcade

A mobile-first PWA arcade, built for Dad. Twelve games, a shared online
leaderboard, a real pause button, and it plays with no signal.

**[play.hyperdrive-arcade.workers.dev](https://play.hyperdrive-arcade.workers.dev)**
— open it on a phone and Add to Home Screen.

> **Why does the code still say `hyperdrive`?** The arcade was called Hyperdrive
> when it was one game, and the name stuck to a few things that are *identifiers
> rather than branding*: the deployed URL, the D1 database name, and the
> `hyperdrive.*` localStorage keys. Those were left alone deliberately — renaming
> them would change the URL people have on their home screens, point the worker
> at a new empty database, and wipe every saved setting, personal best and Prize
> Jar on every device. The name on the screen is what matters; those strings are
> just keys.

| Game | Owes its rules to | What it keeps |
| --- | --- | --- |
| **Starfighter** | Galaga | Bezier entry flights, dive attacks, only two shots on screen at once, and a cruiser that steals your fighter — shoot it down and you fly two abreast |
| **Nathan's Mallard Challenge** | Duck Hunt | The dog's whole routine: walks the field, sniffs, flushes the birds, and rears up laughing when you miss |
| **Miss Riley's Reef** | Ms. Pac-Man | Tile-snapped movement with buffered turns, scatter/chase waves, and four pursuers that each hunt differently, through four reefs that take turns |
| **Highway Hop** | Frogger | Stepped movement you commit to, a river half where the rule inverts — empty water kills and the logs that save you also carry you off the edge — and five burrows to fill rather than one crossing |
| **Brickfall** | Falling-block puzzles | A shuffled bag so you never wait twenty pieces for a straight one, a lock delay so a piece that lands beside a gap can still be slid into it, and twenty-five levels that are each measurably faster than the last. Its second game, BRICK BLAST, has nothing falling at all: three pieces wait under an eight-by-eight board, you tap to turn them and drag them on, a hint shows a spot if you wait, and full rows and columns shatter. From v0.54.0 some pieces carry a power brick (a bomb clears the squares around it, a bolt its row and column, a star doubles the points) and the levels go to 30, with a power brick gifted every fifth. It keeps its own board |
| **JB's Tower Trouble** | Donkey Kong | Junk that rolls downhill, drops off the open end of each girder and sometimes takes a ladder down instead; jumps you commit to at take-off; and a wrench that smashes junk but stops you climbing while you hold it. Three towers take turns |
| **Riley's Slime Shop** | Slime-mixing toys, by way of a diner order queue | Bottles that mix like paint rather than like pixels, so blue and yellow make green — plus a painted stall, slime that stretches toward your finger and snaps back, MAGIC finishes, and prizes you have to physically squish out of the slime |
| **Plasma Sort** | Colour-sort (water-sort) puzzles | One puzzle a day, the same for everyone, with a par found by search — so the day's board ranks who saw the solution, not who got a kind shuffle. Plus a weekly three-rack challenge and a hundred levels |
| **Letter Lock** | Five-letter word-guessing games | Six tries, three answers per letter — right spot, wrong spot, not in the word — and one word a day that's the same for everyone, so a grid of coloured squares in the family chat means something |
| **Pass the Disc** (was Black Disc) | Electronic pass-the-disc party games | A category pick, a disc that never shows you the clock — just a bar and a tick that speeds up and gets louder as it closes in — rule breaks that end a round on the spot, two named teams playing to 5, 7 or 10 with no leaderboard entry at all |
| **JB's Hyper Snake** | The snake on a late-90s phone | Two games on one cabinet. CLASSIC is the original on its green screen: one life, solid walls, a snake that moves a square at a time. HYPER opens the edges so you leave by one side and return by the other, and adds stages, crates, lasers that warn before they fire, and a BOOST that doubles what you eat. Both keep the two things that made it fair — turns are buffered two deep, and you can follow your tail into the square it's leaving |
| **Mom Mom's Crossword** | The quick crossword in a newspaper | One puzzle a day, the same for everyone, on a lattice grid filled from a hand-written clue bank, so every answer is a word a family knows. Hints cost time and never the solve. With it, the **Word Finder**: a pattern and anagram helper for any crossword |
| **Forest Dash** | Endless-runner platformers | One button: tap to jump, hold to glide. A race rather than a survival run — falls and trips cost time, never the race — against a computer racer who is a recording of a bot running the same course on the same physics, so he can't do anything you can't. Five courses and a new one every day built from the date, four animals to race as, and the family's fastest runs (and your own) replayed beside you from their saved button presses. From v0.55.0 the start screen has painted course cards with your best time on each, painted runners, a one-line RACE AGAINST picker, and a results card that says the gap in words (`standing.ts`) with RACE AGAIN. From v0.57.0 a fifth course, SNOWY PINES, adds ice (a speed boost that carries through a jump) and icicles (which only catch a racer still gliding), on a snow theme; from Dec 1 to Feb 28 the daily course is snowy with those pieces in the mix (`WINTER` in `seasons.ts`); and every course has bronze, silver and gold times worked out from the computer's clean run (`medals.ts`). Courses without ice keep their old course keys, so saved runs still count |
| **Uncle Potato Head Number Game** | The number puzzle in a newspaper | It's Sudoku, with a potato in a bow tie to cheer you on. One puzzle a day, the same for everyone, one play of it, and a week that climbs from easy on Monday to the hard one on Sunday. Difficulty is graded by the technique a puzzle needs, not by how many squares are given. Built for one thumb: tap a number, then every square it goes in |
| **Dad's Prize Drop** | Drop-and-merge games | Slide to aim, let go to drop. Two toys the same become the next prize up a ladder of ten, and the run ends when the pile won't stay under the line. The physics is written by hand and every prize is a circle, whatever toy is drawn inside it, so a pile sits still and a merge is never a surprise. A DAILY DROP hands everyone the same seeded run of prizes, with the attempt saved as it goes so only the first go counts. From v0.54.0 it wears a Christmas look in season (ornaments, Santa hats, snow and lights; `src/core/seasons.ts` sets the dates, Nov 15 to Jan 31), which a player can switch off on the start screen |
| **Word Voltage** | Letter-wheel crossword games | Drag across a wheel of letters to spell words that fill a small crossword, where crossing words share their squares. 100 Family and 500 Challenge levels (plus 501-1000 as two downloads for players who get that far), themed sets (Christmas, Winter Wonderland, Halloween, Dad's Garage, Bible Stories), a shared Daily Charge, hints that are free and only ever cost stars, and no timer. Every board is made offline and checked by a strict validator before it ships |
| **Solitaire** | Klondike, the one on every office PC around 2001 | Draw one or draw three, the PC's standard scoring (points per move, two off every ten seconds, a bonus for a fast win), unlimited undo, and the cards bouncing off the table when you win. Laid out for a phone on its side, and a phone that won't rotate gets the table turned for it |
| **Gin Rummy** | Two-player Gin Rummy, the kitchen-table card game | One player against the computer, held upright. Standard rules: ten cards, take the up-card or pass on the first turn, knock at 10 or less, 25 for gin, 25 for an undercut, laying off, a draw when two cards are left in the deck, first to 100. The hand sorts itself into its best melds (underlined in color) with the deadwood counted beside it; HINT suggests a draw or a discard and says why. The computer (`ai.ts`) is handed only what a player in its seat could see, never the other hand or the deck, and now and then throws its second-best card so it can be beaten. A match is saved after every move. The high-score board takes your match points plus 100 for winning. Cards are Solitaire's art (`solitaire/render.ts`) with the neon Arcade back |
| **Circuit Climb** | Upward-bouncing platformers | JESSIE COIL, a spring robot, bounces by himself; you only steer. Landings are swept, so no speed falls through a pad, and pads are solid from above only. The level is generated from a seed with a guaranteed route of still, solid pads, each step checked against how far JESSIE can actually move sideways from the worst landing, and a test bot climbs many seeds past the hardest settings to prove it. Relays light the city behind them; JUNIOR has wider pads and its own scores. From v0.56.0 a fourth zone, OUTER SPACE, starts at 2,500 height (helmet, planets, moon), and the HUD shows your BEST top right (`HudState.best`, any game can use it) |
| **Marble Switch** | Desktop marble-run toys | Clear rails, brass-lever switches and glass marbles into shape-matched cups. The track is a directed graph with no loops; marbles roll on simulation time and read a switch as they cross it, with a tap at the same instant counting first. Twenty checked-in boards in two packs (the Workshop adds flippers, turntables, geared switches and light gates), each proved solvable in tests: Junior by a search for the fewest flips (which sets the three-star target), Classic by playing it with a fair window for every flip |
| **Fact Frenzy!** | Timed math-fact drills | Two-minute rounds where only a correct first tap scores, so a guess-until-it-works never counts. A miss stops the clock for a few seconds while Digit shows something to count (ten-frames, tens rods, arrays, fraction bars), and the missed fact comes back a few facts later. Fifteen decks from Kindergarten to Grade 5, each dealing wrong answers that are wrong the way children are wrong. Per-child profiles on the device with a best for every deck, and a closet of outfits and fur colours won by playing. The first game in LEARN & PLAY |
| **Word Workshop** | Second-grade spelling and grammar | Two untimed modes of five: Build a Word (hear a word and a sentence, set lowercase letter blocks in a row, then Check) and Fix a Sentence (tap the one wrong part, including a missing end mark, and choose its fix). Only a right first Check without a hint scores; Show me builds the word together after two misses, and helped words come back in a later round. Twenty-two spelling decks, shelved by phonics pattern (each wears its pattern, like sh · ch, so a child can match the class word wall; a grown-up can pin this week's class pattern, and `?play=word-workshop&deck=aror` opens and pins one), and six sentence decks, a Word Wall of stars (three on your own and a word is learned; unlearned words are dealt first, with one learned word kept for review), the pattern letters lit up on each finished word, streaks, a cap-to-cape lesson on the quiet e, a Pencil Bonus for writing on paper, and Digit's voice from the device's own speech. Shares Fact Frenzy's players and Digit's closet; its own records stay separate |
| **Beat Bolt** | Falling-note rhythm games | Four lanes for two thumbs, notes judged by the audio clock rather than by frames (`judge.ts`: Perfect 55 ms, Good 105, Close 150, wider on Easy), holds that score at their tail (Easy has gentle one-thumb holds; Normal and Expert have HOLD & TAP in the breakdown, a chord held under the tune), Expert pairs, and a score out of 1,000,000 that a miss never ends. Six songs, picked by cover art, each with a ten-second LISTEN preview (`preview.ts`). Four are scores rather than recordings (`score.ts` says how one is written; ROOFTOP RUSH is `song.ts`, the others are in `tracks/`): ROOFTOP RUSH and WISHING STAR are Beat Bolt originals, WHEN THE SAINTS (traditional) and THE ENTERTAINER (Joplin, 1902) are public domain. `synth.ts` renders each once into an AudioBuffer, and `chart.ts` cuts every chart from the same score; tests check each one is valid, has its exact note count, and scores exactly 1,000,000 played perfectly. Two are original recordings, free play only: BOOTS & BASS and NEON OVERDRIVE (`tracks/*.mp3`, decoded on the arcade's audio context), with hand-built charts placed on measured beat times and the same validity and note-count tests. A 25 combo lights a cosmetic FEVER. CROWD ECHO previews four beats on the rooftop lights and asks you to play them back; two in a run unlock a cosmetic gold spark trail. The DAILY CHALLENGE (`daily.ts`) is one song on Normal with one twist (MIRROR, TURBO or LANE SWAP), the same for everyone, filed on `daily-YYYY-MM-DD`; the worker keeps Beat Bolt dailies off its main (Easy) board. PASS & PLAY hands a second player the identical chart. A 12-click TIMING calibration and a first-time practice are on the title card. Add a song only with the rights to it: an original, or music in the public domain, never a film or chart hit |

Every theme is original — no trademarked names, art or audio anywhere — so it's
safe to share with anyone. All art is vector paths drawn at runtime and every
sound is synthesised from oscillators and noise. There isn't a single image or
audio asset in the project, which is why the whole arcade is a ~110 KB
download — music and a dictionary of 8,600 words included.

---

## Running it locally

```bash
npm install
npm run dev          # game at http://localhost:5173
```

For the leaderboard as well, run the API in a second terminal:

```bash
npm run db:local     # once, to create the local database
npm run cf:dev       # worker + API at http://localhost:8787
```

The Vite dev server proxies `/api` to the worker, so `localhost:5173` gets both
live-reloading game code and a working scoreboard.

To try it on your actual phone while developing, `npm run dev` prints a
`Network:` URL — open that on a device on the same Wi-Fi.

```bash
npm run typecheck    # app + worker
npm test             # pause/resume, reef maze, slime colour + daily seeding,
                     # crossing solvability + hop rules, brickfall board + music
                     # snake turn queue + stages with no dead ends
                     # Word Voltage: the validator, every shipped puzzle,
                     # the wheel, saves and rewards, Daily Charge dates
npm run build        # typecheck, then production bundle into dist/
```

---

## Deploying

Two commands:

```bash
npx wrangler login    # opens a browser — free account, no card
npm run deploy
```

`npm run deploy` finds or creates the D1 database, writes its id into
`wrangler.jsonc`, creates the tables, builds, and ships. It's safe to re-run —
every step checks for existing state first, so later runs are updates rather
than duplicates. Use it for all subsequent deploys too.

A deploy replaces the whole site with what's in the folder, so the script first
checks that this copy contains everything on GitHub's `main` and stops if it
doesn't. A branch cut before the last release would otherwise ship without it.
If it stops, `git rebase origin/main`, renumber the release, and deploy again.

<details>
<summary>Doing it by hand instead</summary>

```bash
npx wrangler login
npx wrangler d1 create hyperdrive-arcade   # prints a database_id
# paste that id into wrangler.jsonc, replacing REPLACE_WITH_DATABASE_ID
npm run db:remote                          # creates the tables
npm run cf:deploy
```

</details>

No database migration is needed to pick up the daily board — `board_id` has
been in `worker/schema.sql` since the first release and the slime shop only
started writing to it. `npm run db:remote` is idempotent (`CREATE TABLE IF NOT
EXISTS`), so re-running it on an existing deployment is safe and a no-op.

Wrangler prints the live URL. Open it on the phone → Share → **Add to Home
Screen**. It then launches full-screen with no browser chrome, and works with no
signal.

Optional, to enable deleting a bogus score:

```bash
npx wrangler secret put ADMIN_TOKEN
# then: curl -X DELETE https://<your-url>/api/scores/<id> -H "X-Admin-Token: <token>"
```

Without that secret set, the delete endpoint is disabled entirely rather than
left open.

---

## Reading feedback

**SEND A NOTE** on the Settings screen (and at the end of The Story) opens a
note box on its own screen. **SEND FEEDBACK** on every game's pause screen opens
the same box with the game attached: the note's context records the game id, an
optional kind the player picks (bug / idea / love) and, for games that implement
`feedbackContext()`, where they were ("level 12 Spiral, Classic"). The game
stays paused underneath, and keys typed into the note never reach it. Notes go
into the same D1 database as the scores, tagged with the sender's initials
plus app version, screen size and whether they'd installed it — enough to act on
a report without having to ask non-technical questions. `/admin` shows the
game, place and kind in its own column.

`/admin` also keeps a **content runway** (v0.51.0): anything that ends on a
date and needs a release to go on. Today that's Word Voltage's Daily Charge,
whose calendar lives in a frozen pack. `worker/runway.ts` reads its last date
from `src/games/wordvoltage/calendar.ts`, a two-line file the generator
writes beside the pack (so the Worker never loads the whole pack;
`pack.test.ts` fails if the two disagree). Overview shows a warning from 30
days out (red from 7), and Ops lists everything tracked. Another dated
content source goes in `TRACKED` there.

**On a phone** (v0.71.0) `/admin` works like an app: tabs along the bottom,
every table a stack of cards, and each feedback note in full. The Feedback
badge counts notes this device hasn't opened the tab for since they came in.

**Alerts when a note comes in** (v0.70.0): the switch on `/admin`'s Feedback
tab signs that phone or computer up (`worker/alerts.ts`, table
`note_alerts`). Saving a note sends it an empty web push, signed with the
same VAPID keys as the daily reminders, and `public/admin-sw.js` writes the
words, so the note itself never leaves the database. After an alert there are
ten quiet minutes; the hourly run catches whatever came in during them. An
iPhone only allows this from the Home Screen, so `/admin` has a manifest of
its own (`public/admin.webmanifest`) and installs as "Arcade Admin", apart
from the arcade and its reminders.

To read what's come in:

```bash
npm run feedback           # live
npm run feedback:local     # your local dev database
```

There's deliberately no read endpoint on the API — reading goes through your
existing Wrangler login, so there's no admin token to leak.

## Check on a real phone

Emulators can't tell you how the controls feel. Worth doing once:

- [ ] In the browser, play one game and go back to the menu: the PLAY IT AS AN
      APP card shows, SHOW ME HOW has the right steps for the phone, and ✕
      hides it (GET THE APP at the bottom still opens the steps).
- [ ] Add to Home Screen, then launch from the icon — no browser bars.
- [ ] Dragging feels right. Adjust **Settings → Steering speed** to taste.
- [ ] Tap pause mid-wave; confirm the 3-2-1 countdown before it resumes.
- [ ] Switch apps mid-wave (or take a call) — it should pause on its own.
- [ ] Turn on airplane mode, play a run, and confirm the score says it'll upload
      later. Turn Wi-Fi back on and check it lands on the board.
- [ ] Screen shouldn't dim during a long run.
- [ ] Slime Shop: the counter is reachable one-handed, and dragging anywhere
      squishes the slime.
- [ ] Play **Today's Special** on two devices and confirm both get the same six
      orders, and that both land on the **TODAY** board.
- [ ] Squish a slime until every prize is out, then open the **Prize Jar** and
      confirm they're still there after a reload.
- [ ] Highway Hop: tap-to-hop feels right under a thumb, and the burrow row is
      readable — it should be obvious you aim for a ring, not the bank.
- [ ] Every cabinet tile on the menu shows its control hint. That line is the
      only place the controls are explained.
- [ ] Tower Trouble: the D-pad walks and climbs under the left thumb, rolling
      from RIGHT to UP without lifting, while the right thumb reaches JUMP; and
      junk coming down a ladder is visible in time.
- [ ] Brickfall: the music starts, and **Settings → Music** silences it without
      silencing the sound effects. Leaving the game stops it.
- [ ] Pass the Disc: STATE FACTS opens six states under it, each card shows a
      fact under the word, and the fact is covered on every pass
- [ ] Pass the Disc: pause mid-round and resume — the phrase, timer and score are
      exactly where you left them. There's no numeral for time left anywhere
      on screen, only the bar.
- [ ] Pass the Disc: type both team names, leave and come back — they're
      still there. After **GOT IT** the word stays covered until the card is
      tapped. A quick tap on **UNDO** does nothing; holding it a second gives
      the disc back, and it doesn't come back a second time that round.
- [ ] Letter Lock: every key is easy to hit with a thumb, with **Settings →
      Large text** on as well, and the whole grid and keyboard fit without
      scrolling. Make two guesses in **Today's Word**, quit to the arcade, and
      go back in — both guesses are still there. Finish it and tap **SHARE**:
      the phone's share sheet opens, and what it sends has squares but no
      letters.
- [ ] Hyper Snake: in **CLASSIC**, a fast up-then-left with one thumb makes
      both turns, without lifting; level 1 is slow enough to learn on. Switch
      **CONTROLS** to **KEYPAD** on the title card: the 2-4-6-8 keys fit under
      a thumb, the board shrinks to make room, and nothing overlaps. In **HYPER**, hold **BOOST** with the right
      thumb and steer with the left at the same time; a laser shows its
      flickering line before it fires; and losing a life keeps the apples
      already eaten. Finish a run in each and confirm they land on different
      boards — **HIGH SCORES → SNAKE** has a **CLASSIC** tab.
- [ ] Word Voltage: a swipe round the wheel with one thumb picks up every
      letter it crosses, even fast, and going back one letter takes it off.
      Lift off outside the wheel and the word still goes in. A second finger
      on the wheel mid-swipe does nothing. Switch the wheel to **TAP** and the
      ⌫ and ✓ buttons appear. With **Settings → Large text** on, nothing is
      cut off on the smallest phone in the family.
- [ ] Word Voltage: solve two words in a level, close the app completely,
      reopen it: **CONTINUE** goes back to that level with the same words,
      hints and wheel order. Finish it and the bolt is counted once, however
      many times you tap.
- [ ] Word Voltage: play **DAILY CHARGE** on two phones in different time
      zones (or one phone with its clock zone changed) and confirm both show
      the same date and board. **SHARE** sends stars, hints and bonus count,
      never a word. Then turn on airplane mode, reload, and play a level and
      the Daily Charge.

- [ ] Daily streak: finish one daily and the menu strip says **1 OF 2
      TODAY**; finish a second, different one (a lost Letter Lock counts) and
      it lights, celebrates once, and stays lit after a reload. Tap it: both
      games are ticked and today glows on the calendar.

---

## The daily streak

Every daily game kept a streak of its own, and none of them could see the
others. The daily streak sits above them and asks for less than all of them:
**any two different dailies, won or lost**, lights the day
([`core/streak.ts`](src/core/streak.ts)).

- **Only the dailies count.** They're the same puzzle for everyone that day,
  which is what makes a streak mean something in the family chat.
- **Turning up is what counts.** A lost Letter Lock lights the day just as a
  solved one does; it still ends Letter Lock's own streak.
- **Shields, earned and never bought.** Every seventh day in a row earns one,
  up to two, and a missed day spends one by itself. A covered day keeps the
  streak but doesn't add to it.
- **Worked out, not counted.** The phone keeps a log of which dailies were
  finished on which day (`hyperdrive.streak.days`, about 20 KB a year) and the
  streak is recomputed from it every time. A puzzle started at 23:58 and
  finished at 00:03 is filed under the day it started, so it can complete a
  day that has already gone, and a shield spent on that day comes back.
- **Finished, not opened.** Each game calls `markDailyDone()` at the moment
  its daily ends. `markDailySeen()` couldn't be reused: it's written on the way
  in, to clear the TODAY badge, and opening a puzzle isn't playing it.
- **On the menu without making it taller.** The strip replaces the old "Pick
  your machine." line. It cheers once, the first time the menu is seen after
  the day's second daily. Everything else is on the screen behind it.
- **Kept on the phone.** A phone and a tablet keep separate streaks. History
  before this release isn't known to it, so everyone started from the day it
  shipped.

## Riley's Slime Shop

The other three cabinets are arcade classics. This one is a toy, and toys are
awkward to score: there is nothing to lose at, which is exactly why slime apps
have no high-score table. Bolting a timer onto a creative toy would have
spoiled the toy without producing a real skill to rank.

So the scoreable skill is **colour matching**. The five bottles mix in RYB
paint space ([`color.ts`](src/games/slimeshop/color.ts)), so blue and yellow
make green the way a child expects and not the muddy grey that averaging RGB
would give. A customer asks for a specific colour; how close you got is
measurable, practisable, and quietly teaches colour theory.

Orders are generated **backwards from a recipe** rather than by picking a
random colour, so every ticket is provably mixable. Losing points to an
impossible order is the fastest way to make a game feel unfair, and there is a
test over 400 seeds asserting it can't happen.

The toy rules survive intact: you cannot lose, wrong mix-ins cost nothing (they
just earn nothing), the speed bonus only ever adds, and **Slime Lab** is a pure
sandbox with no score at all.

### How you play it

Pick a mode, then work the counter at the bottom of the screen:

| Control | What it does |
| --- | --- |
| **Bottles** (red / yellow / blue / white / black) | Tap to pour. The badge shows how many parts are in the bowl. |
| **Texture** | Cloud, butter, clear, crunchy, fluffy — changes how the slime looks and jiggles. |
| **Mix-ins** | Glitter, beads, boba, and star / heart / taco charms, shown as their painted pictures. Toggle on and off freely. |
| **MAGIC** | Holo, glow, rainbow swirl and birthday sprinkles. Looks only: never on an order, never scored. |
| **DUMP** | Empties the bowl. Free, unlimited, no penalty. |
| **PLAY WITH IT** / **SERVE** | Takes the slime to the squish screen (lab), or hands it to the customer (shop). Disabled while the bowl is empty. |
| **Drag anywhere** | Stretches the slime out toward your finger, popping its air bubbles as it goes. Hold still and it stays stretched; let go and it snaps back. You don't have to touch the blob. |

Two modes:

- **SLIME LAB** — free play. No score, no timer, no orders. DONE leaves.
- **SHOP DAY** — six random customers, ranked on the all-time board.

There was a third, **TODAY'S SPECIAL** (six seeded customers on a daily
board). It came out in v0.49.0, Riley's birthday upgrade, along with the TODAY
badge it put on the cabinet: the shop is for making slime, not a daily chore.

The stall and the six mix-ins are painted art
([`art/`](src/games/slimeshop/art), loaded by
[`art.ts`](src/games/slimeshop/art.ts)), like the pictures the learning
cabinets use. Everything falls back to the old drawn version until they
load. For Riley's birthday week (26 November to 3 December) the shop opens
with a banner and confetti ([`birthday.ts`](src/games/slimeshop/birthday.ts)).

Each order scores on colour accuracy (worth more than everything else
combined), texture match, mix-ins, and a speed bonus, with a streak multiplier
on consecutive perfect orders.

### The squish screen, and prizes

Every finished slime has prizes buried in it, and the only way to get them out
is to actually stretch and squash the thing.

That's the point. A prize that appeared the moment the slime was finished would
be a loot box — one tap, read the result, done. Making them surface only as you
work the slime means **the playing is the opening**, which is the whole reason
to have a squish screen rather than a results screen.

- **Nothing is on a timer and nothing can be missed.** Keep squishing and
  everything comes out. There's no way to lose a prize, only to not have found
  it yet.
- Prizes surface **one at a time**, shallowest first, so a child never misses
  two because they popped together. `buryPrizes()` makes the depths strictly
  increasing by construction rather than by arithmetic that can invert — a test
  holds that line.
- A vague lump shows through the slime before a prize breaks the surface. Fully
  hidden gives you nothing to aim at; fully visible removes the reason to dig.
- **Rarity** runs common → uncommon → rare → legendary, each with its own
  colour and its own fanfare. A legendary is deliberately the loudest sound in
  the arcade.
- Mixing well **tilts the odds** toward better prizes (a Shop Day's colour
  accuracy becomes the `luck` argument), but never gates them. A badly mixed
  slime still hides prizes, because the toy is not something you can fail.

Shop Day now ends on a reward slime — the day's takings, one last thing to pull
apart — instead of going straight to a score card.

### The Prize Jar

Everything ever dug out is kept in **`hyperdrive.slimeshop.prizes`**, so the jar
survives between sessions and every future slime is progress toward completing
it. Undiscovered prizes show as silhouettes, so the jar doubles as a want-list;
duplicates show a count.

Deliberately local-only — it never touches the leaderboard API. There's nothing
to cheat at, and nothing about a child's play habits leaves the device.

Emoji are the one exception to the project's no-assets rule. They're font
glyphs rather than files, so they cost nothing to download and still honour
"every asset is drawn at runtime" — and they buy ~33 instantly recognisable
collectables that would otherwise be ~33 hand-written path functions.

### Three boards, not one

`board_id` had been in the schema since day one, and `weeklySeed()` had been
sitting in `core/rng.ts` unused with a comment explaining the feature it was
waiting for. This is that feature.

| Tab | What it ranks |
| --- | --- |
| **ALL TIME** | Every ranked run, as before |
| **THIS WEEK** | Same board, last seven days |
| **TODAY** | The daily challenge — its own board, per day |

**Today's Special** seeds the day's six orders from the local date, so everyone
playing on a given day gets the *identical* six orders. That is what makes the
scores on that board genuinely comparable rather than luck-of-the-draw, and it
turns the leaderboard from a wall of unrelated numbers into a head-to-head on
the same challenge — which is a far better reason for a seven-year-old to come
back tomorrow than an abstract number.

Runs are filed under `daily-YYYY-MM-DD`. The seed and the board id come from
the same local date, so they always roll over together — deliberately local
rather than UTC, because a challenge that changes at 3pm is a bug however
correct the clock is.

Any future game gets the same treatment by setting `hasDailyChallenge` and
returning a `boardId` from its `RunSummary`.

---

## Plasma Sort, and what "par" means

Tap a tube, tap another, and the run of one colour on top pours across. Six
colours, eight tubes, four cells each. It's the arcade's second daily board,
and the first game built around one.

- **TODAY'S PUZZLE** is dealt from the date
  ([`puzzle.ts`](src/games/plasmasort/puzzle.ts)), so every device gets the same
  tubes. Deals are thrown back until one is solvable, isn't half-sorted
  already, and takes a respectable number of pours.
- **Par is real.** A breadth-first search finds the fewest pours that solve the
  deal, on the phone, in a few milliseconds. Scoring is 1,000 for solving, minus
  50 for each pour over par (never below 100), plus up to 200 for speed. A pour
  taken back with UNDO still counts.
- **The first solve is the ranked one.** The puzzle is identical on a second
  go, so a board of best attempts would be a board of replays. The attempt is
  saved after every pour ([`progress.ts`](src/games/plasmasort/progress.ts)), so
  quitting or RESTART resumes it rather than wiping the counter. That rule is
  kept by the device, not the server — the right amount for a family board.
- **Nobody can lose.** No lives, no clock running out, and UNDO and RESET
  always work. Finishing is safe; only the score is strict.

FREE PLAY deals a random six-colour puzzle onto the all-time board, WARM-UP is
four colours and unranked, and a solved daily on consecutive days keeps a
streak in `hyperdrive.plasmasort.streak`.

The speed bonus is `400 × 100 / (100 + seconds)`: it never goes flat, so two
solves at the same number of pours only tie if they took the same time to
within a second or so.

[`levels.ts`](src/games/plasmasort/levels.ts) deals the other two games from
fixed seeds. The **weekly triple** is three racks (6, 7 and 8 colors) added into
one score on the board `weekly-<Monday>`; first solves count, and the racks are
kept in `hyperdrive.plasmasort.week`. The hundred **levels** aren't ranked:
stars and best times are in `hyperdrive.plasmasort.levels`. Racks of seven and
eight colors get their par from `solveBig()`, an A* search; the daily deal keeps
the plain search, because which deals it rejects decides what a date is dealt.

### Sharing a result

The TODAY badge and the streak only work on someone who already opened the
app. A result dropped into the family chat is the one thing that reaches the
people who haven't, so the day's first solve can be shared:

```
Dad's Arcade · Plasma Sort · Oct 1
🟥🟧🟨🟩🟦🟪⬛⬛⬛
⭐⭐ 17 pours, par 14 · 2:41
🔥 5-day streak
https://play.hyperdrive-arcade.workers.dev/?play=plasma-sort
```

- **Spoiler-free by construction.** Everyone has the same deal, so nothing
  about colours or order is sent. The six squares are the six sorted tubes —
  identical for everyone — and each ⬛ is one pour over par (capped at ten).
  A perfect solve is a clean rainbow; the comparison is the length of the tail.
- **Where it lives.** SHARE and DONE replace the result card's "tap to
  continue" for the ranked daily, and the card waits rather than timing out.
  It's also a square beside TODAY'S PUZZLE for the rest of the day, because
  the moment you solve it is rarely the moment the chat is open. Practice
  replays and Free Play don't offer it: they aren't the puzzle anyone else saw.
- **How it sends.** The phone's own share sheet (`navigator.share`), text only
  with the link inside it. Without one, it copies to the clipboard and the
  button says to paste it ([`core/share.ts`](src/core/share.ts)).
- **The link opens the game.** `?play=<game id>` starts that cabinet on boot
  and is then stripped from the address bar, so a reload goes back to the menu.
- **No pause over a finished puzzle.** Opening the share sheet blurs the page,
  which used to trip the automatic pause. A game can now return `false` from
  `pausesWhenHidden()`; Plasma Sort does whenever no puzzle is in progress.

---

## Letter Lock, and a word nobody gets twice

A five-letter word and six tries. After each guess every tile says one of
three things, and each is a different *shape* as well as a different colour, so
the grid reads the same to someone who can't tell the colours apart:

| Tile | Means |
| --- | --- |
| Solid cyan block | Right letter, right spot |
| Amber ring | In the word, but somewhere else |
| Flat, unlit tile | Not in the word |

The on-screen keys take on the same three shapes, each showing the best thing
learned about its letter so far.

- **TODAY'S WORD** is the same for everyone, on its own board for the day.
  Only the first attempt counts, and it's saved after every guess
  ([`progress.ts`](src/games/letterlock/progress.ts)), so quitting or RESTART
  resumes it rather than handing back six fresh tries. Once it's over, opening
  it again that day shows the finished board: there's nothing to practise on a
  word you now know, and PRACTICE is one button down.
- **The word comes from a shuffle, not a dice roll.** Picking at random from
  the day's seed repeats a word within weeks — 1,200 words is not many once
  the birthday problem gets hold of it. Instead the answer list is shuffled
  once, with this game's own salt, and the day indexes into it
  ([`rules.ts`](src/games/letterlock/rules.ts)): no word comes back until
  every word has had its day, which is more than three years. The day is the
  local date, like every other daily here.
- **Repeated letters are marked the way a person would.** LLAMA against HELLO
  lights up both Ls, because HELLO has two; a third would stay dark. A letter
  in the right spot has first claim. There are tests for the awkward cases.
- **Scoring** is 1,500 for a first-guess solve, 200 less for each guess after
  it, plus up to 200 for speed — so a saved guess always beats any amount of
  hurrying.
- **Nobody loses.** Running out of tries shows the word, says so kindly, and
  sends nothing to the board. It costs the streak
  (`hyperdrive.letterlock.streak`) and nothing else.
- **A word that isn't a word isn't a guess.** The row shakes, says NOT IN THE
  LIST, and the try isn't used.

FREE PLAY is a random word on the all-time board, and PRACTICE is a random
word with no score. Neither will ever pick the day's word.

### Two word lists

[`words.ts`](src/games/letterlock/words.ts) holds both. The **answers** — about
1,200 — were written by hand for this arcade, and the bar is "a seven-year-old
could meet this word in a reading book": no swears, nothing rude, no fighting,
drinking or body parts, and the common words that are spelled differently on
either side of the Atlantic are left out. The **allowed guesses** are the public-domain ENABLE word list
filtered to five letters, minus a few dozen swears and slurs, so typing one
gets NOT IN THE LIST instead of a row of tiles.

The long list is packed: sorted words share their first two letters so often
that storing each pair once, followed by every three-letter ending, takes the
list from 17 KB to 11 KB gzipped. The whole game — both lists and the code —
added about 25 KB to the download.

### Sharing a result

The share button is the reason this game exists, and it's the same one Plasma
Sort uses ([`ui/shareButton.ts`](src/ui/shareButton.ts)), in the same two
places: SHARE and DONE under the day's result, and a square beside TODAY'S
WORD for the rest of the day.

```
Dad's Arcade · Letter Lock · Oct 2 · 4/6
⬛🟧⬛⬛⬛
⬛⬛🟦🟧⬛
🟦⬛🟦⬛🟦
🟦🟦🟦🟦🟦
🔥 3-day streak
https://play.hyperdrive-arcade.workers.dev/?play=letter-lock
```

One row per guess, and a miss says `X/6`. It's spoiler-free by construction:
the function that builds the text ([`share.ts`](src/games/letterlock/share.ts))
is handed the marks and never the letters, so it has nothing to leak.

### A word on this genre, too

The same care Brickfall takes (below) applies here. Guessing a hidden word
from per-letter feedback is decades older than any app and free to use. One
well-known game's name, its green, yellow and grey, and its particular look
are not, so Letter Lock has its own name, the arcade's own cyan and amber, a
ring where that game has a second colour of square, and a lock where it has
nothing at all.

---

## Word Voltage, and puzzles that are checked before they ship

Drag from letter to letter round a wheel, let go, and the word fills its
place on a small crossword. Crossing words share a square, so every word
gives you letters of the next. Fill every word and the level is Powered Up.

- **Two paths, independent saves.** FAMILY is four to six letters and three
  to seven words on boards up to 8x8; CHALLENGE is five to eight letters and
  five to fourteen words, up to 11x11. Circuits are 20 levels each: Family
  has five, Challenge has 25. Challenge grew after its first player raced
  through it: levels 101-200 in v0.32.0 (seven letters, 9 to 12 words, no
  three-letter words from 141), and 201-500 in v0.33.0 (seven letters and 12
  words to 300; eight-letter wheels from 301, 10 to 14 words; boards up to
  11x11 from 401; every word five letters or more from 470). Levels 501-760
  (v0.50.0, 13 more circuits) and 761-1000 (v0.73.0, 12 more) are
  downloads, below. Levels open one at a
  time, and any finished one can be replayed.
- **Nobody loses.** There's no timer and no failure. A wrong word says "Try
  another word" and costs nothing. HINT lights up one square, is free and
  never runs out, and stars only count hints: three with none, two with one
  or two, one with three or more. Every finish unlocks the next level.
- **Bonus words** are real words that aren't on the board. Each puzzle's list
  is worked out from the lexicon when the pack is made, so "7 of 23 found" is
  a real count. Every five found on a puzzle earns a bolt, once.
- **Daily Charge** is one board a day on each path, the same for everyone,
  dated by the **New York** calendar rather than the phone's own. That's
  deliberate and different from every other daily here: the family is spread
  across time zones and the point is the same board on the same day. The
  pack covers 100 days from 2026-10-21; once a date has no puzzle the card
  says so rather than repeating an old one.
- **No leaderboard.** There's no score to rank, so it's `noLeaderboard` like
  Pass the Disc. Progress, stars, bolts, badges and wheel styles are kept on
  the phone in `hyperdrive.wordvoltage`.

### Themes

THEMES on the home screen are short sets of levels on one subject, open to
everyone from the start: Halloween, Dad's Garage and Bible Stories, 20 levels
each (v0.34.0), then Christmas (25, one for each day of December up to the
25th, though none waits for its date) and Winter Wonderland (20) in v0.50.0. From v0.51.0 the shelf turns with the
seasons: a holiday theme carries a `season` (`MM-DD` to `MM-DD`, which may run
over New Year) and `themeShelf()` in `rewards.ts` puts themes in season first,
year-round ones next, and holidays out of season last. Every theme stays open
all year; `THEMES` itself never reorders, because the generator reads it. Each level is a scene with a name ("Witch's Hat", "Under the
Hood", "Noah's Ark"); its own theme words glow when found, and finishing every
level of a theme earns its badge.

A theme is a file in `scripts/word-voltage/data/themes/`: scenes, each a
title and that scene's words, themed words only. The generator builds each
level on a wheel word from its scene (WITCHES, PISTONS, RAINBOW), lays the
scene's words on first and fills the crossings with everyday words. A board
must be built on a scene word or carry three, so a level is always about its
scene; any scene that can't make a good board is left out and named in
`generation-report.txt`. Theme words may be outside the everyday list (they
must still be in ENABLE and pass the deny list), and a theme can list a few
names it needs (Bible Stories: NOAH, MOSES, JONAH and the like), accepted on
that theme's levels only.

Two choices worth knowing. Dad's Garage gets its classic-car feel from
ordinary dictionary words (CORVETTE, IMPALA, BLAZER are a ship, an antelope
and a jacket there); no car maker's name or logo appears, because the arcade
keeps no trademarks, and `pack.test.ts` checks that. Bible Stories keeps to
the gentle stories, since the deny list blocks battle words anyway.

To add a theme: add it to `THEMES` in `rewards.ts`, write its file, freeze
the current pack (`RELEASED` in `generate.ts`), bump `PACK_VERSION`, and run
`npm run wv:generate`. A theme already released is kept exactly as it is.

### More levels, as a download (add-ons)

Challenge levels past 500 aren't in the pack, so a phone whose player is on
level 40 never carries them. They come as **add-ons**: files of their own
beside the pack (`ADDONS` in `pack.ts`):
`public/word-voltage/challenge-501-760.json`, 260 levels, about 80 KB over
the wire, and `challenge-761-1000.json`, 240 levels, about 70 KB.

- **Earned, then asked for.** Once level 500 is finished, the home screen's
  big button reads NEW LEVELS · 501–760, the result card for level 500 offers
  GET LEVELS 501–760, and the LEVELS list says so at the bottom. Before that,
  the LEVELS list only says they're coming. Nothing is fetched until the
  player taps.
- **Remembered.** A download writes `addon:challenge-501` to the save's
  ledger, which only ever grows. On every later open the game loads the pack,
  then that add-on, and the levels simply carry on from 500.
- **Offline after the first time.** The service worker keeps add-ons in a
  cache of their own (`word-voltage-addons`) that a release doesn't clear. If
  one can't be had (a new phone, no signal), the path stops at 500 and the
  button offers to load it again; nothing in the save is lost, because
  progress is keyed on level ids (`c-501`), never on position.
- **Circuits, badges, wheel styles.** Each add-on's circuits are in
  `CIRCUITS`, and `ADDON_CIRCUITS` in `rewards.ts` says which add-on brings
  them; the COLLECTION keeps their badges and styles out of sight until those
  levels are on the phone.
- **Frozen like a pack.** Once released, an add-on file is never edited: list
  its id in `RELEASED_ADDONS` in `generate.ts`, and the next add-on (1001 and
  up, after listing `challenge-761`) gets a new file, a new `ADDONS` entry starting where it ends, and new
  circuits. `pack.test.ts` checks the chain: each starts on the level after
  the last, validates together with the pack (no wheel twice), and its button
  states its size honestly.

### Where the puzzles come from

Not from a seed on the phone. `npm run wv:generate` makes the puzzles
offline, from the arcade's own family word lists for the board words and the
public-domain ENABLE list for bonus words, and writes them to
`public/word-voltage/pack-v6.json`: 1,636 puzzles (a practice board, 100
Family and 500 Challenge levels, 105 themed levels, and 465 days x 2
dailies), about 265 KB over the wire, downloaded once. It's
deterministic, and it won't write a pack the validator rejects. The service worker caches that file when the
arcade installs, so every level and every daily plays with no signal, even
if Word Voltage was never opened while online.

The validator (`validate.ts`) is the rule, for generated and hand-made boards
alike: every target spellable from the wheel's letters, counting repeats;
crossings that agree and only cross at right angles; every run of two or
more letters, across or down, exactly a declared word, so nothing touches by
accident; one connected board, trimmed, within its path's size and not a thin
strip; no two puzzles the same board or the same wheel; no neighbouring
levels too alike; and a daily calendar with no gaps. `pack.test.ts` runs it
over the whole shipped pack on every `npm test`.

A released pack is never regenerated: saves are keyed on its puzzle ids. The
generator starts from the newest released pack file (`RELEASED` in
`generate.ts`), keeps every puzzle, level and daily in it exactly as it is,
and only adds what's new (`EXTENSIONS`, and `DAILY_MORE` for more days of
Daily Charge); `pack.test.ts` fails if anything
from v1 changed. A level half-done under one pack carries on under the next,
because saved attempts are looked up by puzzle id whatever pack they were
saved under. Older pack files stay in `public/` for any phone still running
an older build. When the word lists can't fill a level at its planned
difficulty, the generator steps it down one notch and says so in
`generation-report.txt`; v3 needed none. Sources,
licences, filters and limits are in
[`scripts/word-voltage/LEXICON.md`](scripts/word-voltage/LEXICON.md).

```
src/games/wordvoltage/
  types.ts letters.ts board.ts   the puzzle model: wheels, placements, squares
  validate.ts                    the strict validator
  play.ts                        a level's rules as a pure reducer
  wheel.ts                       token paths, hit testing, keyboard, shuffle
  rewards.ts                     circuits, badges, bolts, wheel styles, the ledger
  save.ts                        the versioned save, merging tabs, idempotent rewards
  daily.ts                       Daily Charge's New York date, the share text
  pack.ts                        reading the pack
  levelview.ts                   a level on screen: board, wheel, swipe/tap/keys
  index.ts                       the cabinet's screens
  art.ts  wordvoltage.css        marquee, icons, badges; the neon look
scripts/word-voltage/
  generate.ts lexicon.ts         the offline generator and its word lists
  data/                          extra target words, the deny list
  generation-report.txt          what the last run made and rejected
```

## Mom Mom's Crossword, and the Word Finder

Made for Mom Mom Stec. A crossword a day, the same grid for everyone, printed
as THE STEC GAZETTE; QUICK (9x9) and CLASSIC (11x11) make a fresh one on
demand. It was built for a tablet first: both cabinets are DOM from edge to
edge rather than drawn on the shell's phone-shaped canvas, so on an iPad held
sideways the grid and the clue lists sit side by side.

### Where the puzzles come from

Nothing is downloaded and nothing is stored: `generate.ts` makes the puzzle
from a seed, so the day's seed gives every phone the same grid.

The grid is the lattice kind a newspaper's quick crossword uses. Words run
along every other row and column, and about half of each word's letters are
crossed. A grid where every letter is crossed needs tens of thousands of words
to fill, most of them obscure; a lattice fills from the 1,200 or so in
`clues.ts`, each written by hand with a clue a family can get. That file is
the place to add words, fix a clue, or take one out. A grid is cut at random
(mirrored, so it looks the same upside down), checked, and filled by a
backtracking search that drops a grid that won't fill and tries the next.
`generate.test.ts` makes the next two years of daily puzzles and checks every
one.

Changing the clue bank changes future puzzles, so a puzzle in progress is
saved whole, not re-made from its seed.

### Hints, and the score

CHECK (+10s), LETTER (+20s), WORD (+60s) and FINDER (+20s) add seconds to the
clock. There is no way to lose. The score is a curve on the total time
(`scoreSolve` in `rules.ts`): half the top score at par, never zero. The
daily is filed under `daily-YYYY-MM-DD` like the other dailies and counts the
first solve.

### The Word Finder

A cabinet of its own (`games/wordfinder`) and the FINDER button inside the
crossword are the same panel (`crossword/finder.ts`). PATTERN and ANAGRAM
search the public-domain ENABLE word list; CLUE searches the arcade's own
clues, because the databases of published newspaper clues that the big lookup
sites use aren't ours to ship. Inside the crossword the panel leaves out
everything that knows those clues, or it would simply be the answer.

The dictionary is `public/crossword-words.txt`: 168,000 words, 1.6 MB, about
440 KB over the wire. It is fetched the first time the finder opens and cached
by the service worker, so it costs nothing to anyone who never opens it. Until
it arrives the finder answers from the words already in the app. To rebuild it
(the rude words are filtered out there):

```bash
curl -o enable1.txt https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt
node scripts/build-wordlist.mjs enable1.txt
```

```
src/games/crossword/
  clues.ts        the clue bank: every word a puzzle can contain
  generate.ts     the grid, the fill, the numbering, from a seed
  rules.ts        the fill, hints and their prices, scoring, the day's seed
  lookup.ts       the finder's searches: pattern, anagram, clue
  progress.ts     the saved puzzle for each mode, and the daily streak
  share.ts        the spoiler-free text a result sends
  finder.ts       the Word Finder panel, and its dictionary
  render.ts       the two cabinets' marquee art
  crossword.css   the newspaper, the arcade look, the three layouts
  index.ts        the GameModule: typing, hints, modes, the DOM
src/games/wordfinder/
  index.ts        the finder as a cabinet of its own
```

---

## Solitaire, and a table that turns itself sideways

Solitaire wants a wide screen: seven columns of cards are too narrow on an
upright phone. The arcade's manifest asks for portrait, and an iPhone with
rotation lock on won't turn the page whatever the game wants, so the cabinet
doesn't rely on the phone rotating.

- On a phone held upright it turns **all of `#ui`** a quarter turn
  (`.sol-sideways`, sized and transformed in px from `index.ts`), so the
  pause screen and the game-over screen turn with the table. Hold the phone
  with its top to the left. **GAME → Turn the table sideways** switches it
  off, and it's never used without a touch screen, so a narrow desktop
  window isn't turned on its side.
- Where the browser allows it (an installed Android app) it also asks for
  landscape with `screen.orientation.lock`, and lets go when you leave.
- The table is its own canvas over the whole cabinet. The shared pause
  button would sit on the foundations, so the cabinet hides it and draws its
  own in the right-hand rail, which calls the new optional
  `GameHost.pause()`.

Only won games are scored. A run sends the final score (moves, clock and
bonus together) once the cards have finished bouncing; tap to skip them.
Draw One files on its own board (`solitaire-draw1`), because it is the
easier game. The rules and scoring are in `rules.ts`, tested by
`rules.test.ts`.

---

## Pass the Disc, and skipping the leaderboard on purpose

Every other cabinet is one player against a machine, so a personal best means
something. Pass the Disc is two teams and a clock neither of them can
see — there's no solo run to rank, and no player identity involved at all. So
it never calls `gameOver()`: there's no leaderboard entry for a party game,
only the match itself, which just keeps going — NEXT ROUND, CHANGE SETTINGS,
NEW GAME — until someone quits to the arcade.

It's also the one cabinet with no playfield to simulate. `render()` is
genuinely empty; the whole game is a DOM panel
([`extraControls()`](src/games/blackdisc/index.ts)) that covers the screen,
because the game itself is a phone changing hands around a table. That
exposed a real bug: `Shell.requestResume()` cleared `#ui` for the 3-2-1
countdown and never put a game's `extraControls()` back afterward, so any
paused-then-resumed run of this game — or Tower Trouble's D-pad, or Slime
Shop's counter — would come back with its controls gone. Fixed once, in the
shell, for every game that uses `extraControls()`.

The one thing borrowed from the real disc: the round timer is never shown as
a number. `PASS IT ON — NO PEEKING AT THE CLOCK` and a draining bar stand in
for a countdown, and the tick that plays underneath starts slow and quiet-ish
and eases toward fast and loud over the *whole* round — not just the last few
seconds — so the buzzer stays a surprise to whoever's holding the disc, the
way it is on the real thing.

---

## Brickfall, and where the music comes from

**The tune is "Korobeiniki", a Russian folk melody from 1861, and it is in the
public domain.** What is *not* public domain is any particular arrangement of
it, so `src/core/music.ts` contains our own: the melody transcribed into
note/beat pairs and voiced on a square lead over a triangle bass, synthesised
at runtime like every other sound in this project. No audio file was added.

Music needed a new piece of the audio engine. Effects are one-shots fired at
"now"; a melody scheduled that way audibly wanders, because `setTimeout` drifts
by tens of milliseconds. `MusicPlayer` instead keeps a cursor in AudioContext
time and schedules every note inside a short lookahead window, topping it up on
a coarse timer — so the timer can be late without any note being late. The
tempo lifts as the level climbs.

Music has its own switch in Settings, separate from the effects mute. A looping
tune is the first thing an adult in the room wants off and the last thing a
child does.

### A word on this genre specifically

Everywhere else in this arcade, "game mechanics aren't copyrightable" is the
whole story. This is the one genre where it isn't. In **Tetris Holding v. Xio
Interactive (2012)** the court agreed the rules were free to use and then found
against the clone anyway, because it had copied protectable *expression* — the
distinctive piece colours and the overall look.

So Brickfall takes the rules and none of the look: its own name, its own
palette drawn from this arcade's existing accents, its own art, its own music.
The seven shapes themselves are simply the complete set of four-cell
polyominoes, which is a mathematical fact rather than anyone's creative choice.

---

## JB's Tower Trouble

A climbing game built from an AI mock-up: JB in his cap and flannel, a crowned
scrap robot throwing junk, and the family dog waiting on the roof. The art was
redrawn as runtime vector paths like everything else here, so the mock-up
itself isn't in the project.

It keeps the genre's rules: junk rolls downhill and zig-zags down the tower,
sometimes taking a ladder instead, jumps are committed at take-off, and the
power-up that smashes junk also stops you climbing. None of the look is
borrowed: no ape, no plumber, no hammer, no damsel.

It plays on an on-screen D-pad (bottom-left) and a JUMP button (bottom-right).
The first version walked by dragging anywhere, like Starfighter steers, and the
first playtest found it odd: a drag re-centres wherever the thumb lands, which
is right for aiming a ship and wrong for walking a girder to a ladder. The pad
is one element read from the thumb's position, so a thumb can roll from RIGHT
to UP at the foot of a ladder without lifting. Dragging on the tower still
works as a fallback, and the arrow keys and Space work on a keyboard.

It is kinder than the original in three places, all deliberate:

- **A hit doesn't send you back to the bottom.** JB restarts on the girder he'd
  reached, at the foot of the ladder he came up, with the junk cleared and two
  seconds of safety. Losing a whole climb to one tyre is the part of the genre
  most likely to make a child put the phone down.
- **You can't walk off a girder**, and the bonus timer only drains points. The
  only thing that ends a run is running out of hearts.
- **Every rescue gives a heart back**, up to five.

The tower's geometry is pure data in `src/games/tower/level.ts`, and
`level.test.ts` checks the things that fail silently: every girder's open end
has a girder below it to catch the junk, every ladder sits fully on both
girders, the roof can be reached, junk always makes it to the bin, and a jump
clears the fastest junk the game ever throws.

---

## The party games, and Beat My Score

Corner Clash, Sketch Pass, Music Stops and Emoji Party are for people in the
same room with one device. They build their screens in the DOM on a full-window
stage (`src/ui/party.ts`), not in the phone-shaped playfield, so the same
screen works in a hand, flat on a table, and mirrored to a TV. They run off the
shell's `update(dt)`, never timers, so pausing stops everything. None keeps a
leaderboard. The home screen's HOLIDAY PARTY card is the Multiplayer shelf,
moved to the top between the dates of `PARTY` in `src/core/seasons.ts`.

BEAT MY SCORE (`src/core/challenge.ts`) puts the whole dare in the link:
`?play=<game>&beat=<score>&by=<initials>&on=<board>`. Nothing is stored on the
server, so a dare is a friendly claim, not a record.

## Games for hosts, and Family Face-Off

GAMES FOR HOSTS is the last card on the home screen: games one person runs for
a room, from an iPad or a laptop. A module joins it with `section: "host"`.

Family Face-Off (`src/games/faceoff`) is a survey-style game show. `rules.ts`
is the whole game as pure functions from one state to the next, which is what
makes UNDO and resuming after a reload simple. `board.ts` draws it.

The host has to see the answers when nobody else can. An iPad mirrors its whole
screen, so the answers go to the host's phone as a link or a QR code (`qr.ts`);
a laptop can put the board in a second window for the TV (`tv.ts`). The answer
sheet and shared question packs ride in the link after the `#`, which never
reaches the server, and are checked on the way in like any stranger's
(`codec.ts`). A host's own packs live only on their device.

The pictures in `art/` are the show's set and sign, with Digit from Fact Frenzy
in front. Its lettering is Lilita One, an open font whose license is beside it.
The applause, bell and buzzer are made in code (`sound.ts`), like every other
sound in the arcade.

Our questions are in `builtin.ts`. Add new ones to the end of a pack: a
question's place is its id, and answer sheet links carry ids. The points are
made up, so nothing on screen may claim a survey was taken.

Emoji Party (`src/games/emojiparty`) borrows that studio: the stage styles, Digit,
the sounds and the TV window. Its set is its own (`emojiparty.css`, `art/`). It
sits on the Multiplayer shelf and, with `alsoHosted: true`, on the hosts card.

## Family Crew

A private group with one shared streak (`worker/crew.ts`, `src/core/crew.ts`,
`src/ui/crew.ts`). A day counts once two members have opened any game. There
are no accounts: the 8-character code in the invite link (`?crew=<code>`) is
the only key. The server keeps initials and the days they played, never a
device id, and the last member to leave deletes the crew.

## Versions and release notes

Every release is recorded in [`src/releases.ts`](src/releases.ts), which feeds
the in-app **What's new** screen (menu footer, and *Settings → Release notes*).
The menu shows a **NEW** badge until a player has opened the latest notes.

To ship a release:

1. Add an entry at the **top** of `RELEASES` — version, date, a title, and
   notes written for the family (what someone will *notice*, not which file
   changed).
2. Set the same version in `package.json`.
3. `npm test` — `releases.test.ts` fails if the two disagree or the history is
   out of order.

That test exists because the version sat at `0.1.0` from August through eight
releases. It's stamped into every feedback note so a report can be tied to a
build, and for six weeks every report said the same thing. Versions 0.2.0–0.8.0
were assigned afterwards from the git history, using the real dates.

Bump `CACHE_VERSION` in `public/sw.js` too whenever the shell changes, or an
installed phone keeps serving the old one.

### Brickfall's levels

The first three levels take **4** cleared lines each, every level after that
takes **8**, and reaching level 25 takes **180** lines in all. The side panel
counts down to the next level. The early levels are short on purpose: the
first playtest ran 3:39 without a single level-up.

---

## Adding another game

The shell owns the loop, pause, audio, scoring, HUD and leaderboard. A game
implements [`GameModule`](src/core/game.ts) — `update`, `render`, `hud` — and
gets all of that for free.

1. Write `src/games/<name>/index.ts` exporting a `GameModule`.
2. Add it to the array in [`src/games/index.ts`](src/games/index.ts).

Its cabinet appears on the arcade floor automatically, drawing the marquee art
from the module's own `drawIcon`.

That's the whole integration. Its scores are keyed on the module's `id`, so it
gets its own leaderboard automatically. Don't change an `id` once it's live —
that's the leaderboard key.

A few optional hooks, all of which default to the old behaviour:

- `drawLifeIcon` reskins the HUD's life pips (Slime Shop draws jars still to
  fill, because a slime counter has no lives).
- `extraControls()` mounts DOM chrome for games that need real tap targets
  rather than canvas hit-testing — Slime Shop's whole counter is DOM for the
  same reason the leaderboard is: real targets, real focus rings, and it grows
  with the large-text setting.
- `RunSummary.ranked: false` marks a run as practice, so the shell skips
  submission and the personal best instead of posting a zero.
- `GameHost.pause()` opens the pause screen, for a cabinet that hides the
  shared pause button to put its own somewhere else (Solitaire).
- `GameHost.exitToArcade()` and `GameHost.updateSettings()` are for a DOM
  cabinet with its own menus (Word Voltage): a BACK TO ARCADE button that
  doesn't go through the pause screen, and the arcade-wide sound and
  vibration switches inside its own settings. Both are optional on the
  interface, so no other game had to change.
- `RunSummary.boardId` files a run on a specific board (see the daily board
  above); `RunSummary.headline` replaces "GAME OVER" for modes where losing
  isn't a concept.

---

## Layout

```
src/core/     loop, input, audio, storage, api, view, wakelock, game contract
src/ui/       hud, leaderboard, settings
src/games/    one folder per game
worker/       leaderboard API + D1 schema
```

The arcade menu is a grid of cabinet tiles, each rendering its game's
`drawIcon` marquee into a small canvas. Five machines as a column of
full-width buttons no longer fitted a phone.

Slime Shop is the one game split across several files, because its rules are
worth testing away from the DOM:

```
src/games/slimeshop/
  color.ts       RYB paint mixing, colour matching, colour naming
  orders.ts      seeded order generation (pure, so the daily seed is testable)
  prizes.ts      the prize table, rarity rolls, and how deep each one is buried
  collection.ts  the Prize Jar, persisted to localStorage
  render.ts      the springy blob, the cast, the counter, the ticket, the prizes
  types.ts       textures, mix-ins, order and verdict shapes
  index.ts       the GameModule: modes, scoring, digging, the DOM panels
```

Highway Hop is split the same way, and for the same reason:

```
src/games/crossing/
  types.ts       the board, and traffic as a pure function of the clock
  lanes.ts       seeded level generation, with the crossability clamps
  render.ts      frog, cars, trucks, logs, turtles, road, river
  index.ts       the GameModule: hopping, riding, scoring
```

And Plasma Sort:

```
src/games/plasmasort/
  puzzle.ts       pouring rules, the seeded deal, the par solver, scoring
  progress.ts     today's saved attempt and the daily streak
  render.ts       tubes, cells, the rack, the title art
  plasmasort.css  the mode chooser and the UNDO / RESET bar
  index.ts        the GameModule: taps, pour animation, modes, the result card
```

And Letter Lock:

```
src/games/letterlock/
  rules.ts        marking a guess, the day's word, scoring
  words.ts        the answers, and the packed list of allowed guesses
  progress.ts     today's saved attempt and the daily streak
  share.ts        the spoiler-free text a result sends
  render.ts       tiles, the title card, the cabinet art
  letterlock.css  the mode chooser, the keyboard, the result card
  index.ts        the GameModule: typing, the reveal, modes, the DOM panels
```

The rule of thumb across all of them: anything whose *rules* can be got wrong lives in
a DOM-free module with a test beside it. `color.ts`, `orders.ts`, `prizes.ts`,
`lanes.ts` and the reef's `maze.ts` all qualify. Note that every module a test
can reach needs real `.ts` extensions on its relative imports, and must avoid
TypeScript parameter properties (`constructor(private x: T)`) — Node's
strip-only mode supports neither.
Note that both use explicit `.ts` extensions on their relative imports — Node's
type stripping requires it for anything reachable from a test.

## Notes on scores

Anyone determined can forge a score POST — this is a browser game with no
server-side simulation, and it would be dishonest to claim otherwise. The
server does validate shape and ranges, reject physically implausible
score/time/wave combinations, and rate-limit submissions, which handles casual
tampering. For a board shared between family and friends that's the right
amount; the `ADMIN_TOKEN` delete is there for anything that slips through.
