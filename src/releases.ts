/**
 * Release notes -- the single record of what changed and when.
 *
 * This file is the source of truth for both the in-app "What's new" screen and
 * the version number. `package.json` must match the newest entry, and
 * releases.test.ts fails the build if it doesn't, so a version can't be bumped
 * without a note or a note added without a bump.
 *
 * Why that guard exists: the app reported v0.1.0 from the first build in August
 * through eight releases. The version is stamped into every feedback note so a
 * report can be tied to a build, and for six weeks every report said the same
 * thing. Versions 0.2.0-0.8.0 below were assigned afterwards from the git
 * history, with the real dates.
 *
 * HOW TO ADD A RELEASE
 *   1. Add an entry at the TOP of RELEASES.
 *   2. Set the same version in package.json.
 *   3. `npm test` checks the two agree and the history is in order.
 *
 * Notes are written for the family, not for developers: say what someone will
 * notice when they open the app, not which file changed.
 */

export interface Release {
  /** Semantic version, e.g. "0.9.0". */
  version: string;
  /** ISO date, YYYY-MM-DD. */
  date: string;
  /** One line: the headline of this release. */
  title: string;
  /** What someone opening the app will notice. */
  notes: readonly string[];
}

export const RELEASES: readonly Release[] = [
  {
    version: "0.75.0",
    date: "2026-12-30",
    title: "Brick Blast: twelve worlds, with something for everyone",
    notes: [
      "BRICK BLAST goes from eight worlds to TWELVE. New to find: DINO VALLEY, NIGHT SPEEDWAY, ROBOT WORKS and SUNSET COVE.",
      "Each new world has its own bricks and its own version of the tune, from an easygoing sunset to the fastest one yet at the speedway.",
      "The worlds come in a new order, so loud ones and quiet ones take turns all the way up.",
      "A saved game carries right on, and scores work just as before.",
    ],
  },
  {
    version: "0.74.0",
    date: "2026-12-30",
    title: "Brick Blast, made new for Riley",
    notes: [
      "BRICK BLAST has eight WORLDS to find, from Neon City to Rainbow Sky. A new one opens every 18 lines, with its own sky, its own bricks and its own version of the tune.",
      "All new sound, with music of its own. The band joins in as your COMBO grows, each blast plays higher than the last, and every brick lands in tune.",
      "The pieces have faces. They blink while they wait, gasp when you pick them up, grin when they land, and look worried when there's nowhere left to go.",
      "Your game is saved after every piece. Close the arcade, come back tomorrow, and tap KEEP BLASTING.",
      "Easier to aim: a piece slides into the nearest spot that fits, and the bricks you're about to blast light up first. Dots beside your COMBO show how many pieces you have left to keep it going.",
      "The rules and the points haven't changed, so every high score still stands.",
    ],
  },
  {
    version: "0.73.0",
    date: "2026-12-26",
    title: "Word Voltage: Challenge goes to level 1,000",
    notes: [
      "Finished all 760 WORD VOLTAGE CHALLENGE levels? There are 240 more. Tap NEW LEVELS on the Word Voltage home screen for a free download of levels 761 to 1,000.",
      "They come in 12 new circuits, from Meteor Mile to Kilovolt, each with its own badge and wheel style. Level 1,000 finishes Kilovolt, because a kilovolt is a thousand volts.",
      "No letter wheel is a repeat, and more than 700 of the words have never been on a Word Voltage board before.",
      "Only players who've finished level 760 download them. Once you have them, they play with no signal like the rest.",
    ],
  },
  {
    version: "0.72.0",
    date: "2026-12-24",
    title: "More Plasma Sort, and two games made new",
    notes: [
      "PLASMA SORT has 100 LEVELS, from three colors up to eight, with stars to collect. On the ? levels, colors stay hidden until you uncover them.",
      "PLASMA SORT also has a WEEKLY TRIPLE: three racks added into one score, the same for everyone, new every Monday. Find it under TRIPLE on the high scores.",
      "Quicker Plasma Sort solves now score more, up to 400 bonus points that drop every second, so ties are rare. There's a clock while you play.",
      "MISS RILEY'S REEF has four reefs, new treasures, extra lives and a gentler start. Riley turns around the moment you swipe, and jellyfish only bump her when they really touch.",
      "JB'S TOWER TROUBLE has three towers: Night Shift, Snow Day and Sunrise. JB walks and climbs faster, and there are dog bones to find on the way up.",
    ],
  },
  {
    version: "0.71.0",
    date: "2026-12-24",
    title: "State Facts in Pass the Disc",
    notes: [
      "PASS THE DISC has a new category: STATE FACTS. Tap it, then pick Pennsylvania, Delaware, New Jersey, Maryland, Texas or Colorado.",
      "Every State Facts card has a true fact under the word that you can read out as a clue. Pennsylvania is big on Philly, Spring-Ford and Owen J. Roberts.",
      "Added a winning point by mistake? Take it back and the game carries on. Changing settings after a win now starts a fresh 0-0 game.",
    ],
  },
  {
    version: "0.70.0",
    date: "2026-12-24",
    title: "Another year of Daily Charge",
    notes: [
      "Word Voltage has 365 new Daily Charge days, on Family and on Challenge. There's a fresh one every day through January 28, 2028.",
      "Notes you send from SEND A NOTE or a game's pause screen can now ping Dad right away.",
    ],
  },
  {
    version: "0.69.1",
    date: "2026-12-24",
    title: "Smoother updates",
    notes: ["Opening the arcade at the very moment an update goes out can't leave it stuck any more."],
  },
  {
    version: "0.69.0",
    date: "2026-12-24",
    title: "Ready for the party, even offline",
    notes: [
      "The whole arcade now saves itself for offline play, even the games you haven't opened. The first time, a bar on the home screen shows how it's going.",
      "On a slow connection, the arcade tells you it's setting up instead of showing an empty screen.",
      "FAMILY FACE-OFF helps you add questions about your own family, with ideas to get you started.",
      "FAMILY FACE-OFF is on the HOLIDAY PARTY card, right at the top.",
    ],
  },
  {
    version: "0.68.0",
    date: "2026-12-24",
    title: "EMOJI PARTY gets its own show",
    notes: [
      "EMOJI PARTY joins GAMES FOR HOSTS, with a new stage, a sign full of lights, Digit cheering you on, applause and confetti. It's still on the Multiplayer shelf too.",
      "Name your own teams, or tap the dice for a silly one.",
      "Play 5, 10 or 15 puzzles, and tap HINT when everyone is stuck.",
      "Gave the point to the wrong team? Tap the right one before you go on.",
      "On a laptop, put the pictures on the TV in their own window and keep the answers to yourself.",
    ],
  },
  {
    version: "0.67.0",
    date: "2026-12-24",
    title: "GAMES FOR HOSTS, starting with FAMILY FACE-OFF",
    notes: [
      "GAMES FOR HOSTS is a new card at the bottom of the arcade, for games one person runs for the whole room from an iPad or a laptop.",
      "It's a real show: Digit is your sidekick, with a marquee full of lights, applause, a drumroll and confetti for the champions.",
      "BUZZERS: the whole screen turns into two giant buttons for the face-off, and the first slap wins. On a laptop it's Q and P.",
      "FAMILY FACE-OFF: be the host of your own game show. Two teams guess the most popular answers, three strikes and the other team can steal, and the last rounds are worth more.",
      "Eight packs of questions are ready to go: Holiday Party, New Year's Eve, Around the House, Food and Drinks, Movies and TV, Kids and School, Sports and Games, and Work and Grown-Ups.",
      "WRITE YOUR OWN QUESTIONS, or change a copy of ours. Send a pack to another device, so you can type on a laptop and play on an iPad.",
      "Keep the answers to yourself: point your phone at the code for an answer sheet, or on a laptop, put the board on the TV in its own window.",
      "Finish with a LIGHTNING ROUND: two players, five questions each against the clock, 200 points to win.",
    ],
  },
  {
    version: "0.66.0",
    date: "2026-12-24",
    title: "New game: WORD RUMBLE",
    notes: [
      "WORD RUMBLE: shake the tray of letter cubes and find as many words as you can in three minutes. Swipe, tap or type.",
      "TODAY'S TRAY is the same for everyone, with its own scoreboard. RANDOM TRAY is new every time, for the all-time high score.",
      "PEN & PAPER: lay the phone or tablet on the table as the tray while everyone writes a list, then check any word and see all the ones you missed.",
      "The WORD FINDER's pattern and letter searches find everyday words like CAT again.",
    ],
  },
  {
    version: "0.65.1",
    date: "2026-12-24",
    title: "The HOLIDAY PARTY gets dressed up",
    notes: [
      "New pictures for CORNER CLASH, SKETCH PASS, MUSIC STOPS and EMOJI PARTY, and a snowy Christmas Eve scene on the HOLIDAY PARTY card.",
      "MUSIC STOPS now plays its music on an iPhone even when the silent switch is on.",
      "A quick double tap no longer skips past a screen in the party games.",
      "If you leave a FAMILY CREW on one device, your other devices now ask if you want to join again.",
    ],
  },
  {
    version: "0.65.0",
    date: "2026-12-24",
    title: "HOLIDAY PARTY, BEAT MY SCORE and FAMILY CREW",
    notes: [
      "A HOLIDAY PARTY card is at the top of the arcade until January 3, with games for everyone in the room on one device.",
      "CORNER CLASH: lay a phone or tablet flat on the table and 2 to 4 people play at once, each in their own corner. Six quick games, first to five stars.",
      "SKETCH PASS: draw a secret word, pass it on, and the next person guesses your drawing. Then someone draws their guess! Watch it all back at the end and share the pictures.",
      "MUSIC STOPS: pass the present around the circle and unwrap a layer when the music stops, or put FREEZE DANCE on the TV and get everyone up.",
      "EMOJI PARTY: a team quiz made for the TV. What do the pictures say? Christmas songs, movies, food and sayings.",
      "PUT IT ON THE TV, inside the games, has the steps for your device.",
      "BEAT MY SCORE: after a game with high scores, send your score as a dare. The link opens the same game with your score to beat, and they can dare you back.",
      "FAMILY CREW: start a crew, send the link, and keep a streak going together. Any day two of you play, it grows.",
    ],
  },
  {
    version: "0.64.0",
    date: "2026-12-19",
    title: "GLOW HOCKEY: neon air hockey (BETA)",
    notes: [
      "Challenge the computer in Classic, or share a tablet in Local Two Player. First to five goals wins.",
      "Try five Bank Shots: hit the amber rail once, then score in the far goal. Use the optional Aim Guide to learn the angles.",
      "Classic streaks and Bank Shots bests stay on this device. The game is in BETA: send feedback from the pause screen.",
    ],
  },
  {
    version: "0.63.0",
    date: "2026-12-19",
    title: "New card game: GIN RUMMY",
    notes: [
      "GIN RUMMY is on the Cards shelf: you against the computer, first to 100 wins the match.",
      "Tap the deck or the discard pile to draw, then tap a card to discard it. Your hand sorts itself, underlines your melds in color, and counts your deadwood.",
      "Get down to 10 or less and the game asks if you want to knock. No deadwood at all is GIN, worth 25 extra. Knock too soon and the computer can undercut you for 25.",
      "Stuck? HINT suggests what to draw or discard, and tells you why. The ? button has the rules with pictures.",
      "The computer plays fair: it never sees your cards or the deck. Leave in the middle of a match and it's still there when you come back.",
      "Your match points go on the high scores, plus 100 when you win the match.",
    ],
  },
  {
    version: "0.62.0",
    date: "2026-12-19",
    title: "A new home screen",
    notes: [
      "The front page is easier to find your way around. PICK UP WHERE YOU LEFT OFF has the games you played last, and TOP 4 THIS WEEK has the four everyone's playing, with one FEATURED game that changes every Monday.",
      "Can't decide? SURPRISE ME at the top opens a game at random.",
      "Tap Puzzles, Action, Cards or Multiplayer to see just those games. Each row scrolls sideways, and SEE ALL shows the whole row at once.",
      "Every game now says what it is and about how long it takes.",
      "Fact Frenzy and Word Workshop are together in LEARN AND PLAY at the bottom.",
      "The SORT button is gone: the rows do that job now.",
    ],
  },
  {
    version: "0.61.0",
    date: "2026-12-19",
    title: "BEAT BOLT: two new songs, song previews and FEVER",
    notes: [
      "Two new Beat Bolt songs with real recordings: BOOTS & BASS, a stomping country tune, and NEON OVERDRIVE, a festival dance track. Each has Easy, Normal and Expert, and two Crowd Echoes.",
      "Pick a song by tapping its cover on the start screen. LISTEN plays ten seconds of it first.",
      "Keep 25 notes in a row and the rooftop lights up with FEVER confetti. It's just for show: your score works the same.",
      "The Daily Challenge still picks from the original four songs.",
    ],
  },
  {
    version: "0.60.0",
    date: "2026-12-17",
    title: "Play the arcade as an app",
    notes: [
      "Playing in a browser? After your first game, the menu offers to put the arcade on your home screen. It opens full screen with no address bar in the way, and plays with no signal.",
      "SHOW ME HOW gives the steps for your phone: iPhone Safari, iPhone Chrome, Android Chrome, Firefox and Samsung. Android phones that can do it in one tap get an ADD IT button.",
      "Not now? Tap the ✕. It stays away for a week, then a month, and after the third time it's gone for good.",
      "GET THE APP at the bottom of the menu has the steps whenever you want them.",
      "On an iPhone the home-screen app keeps its own save, so the steps say so before you add it: your streak and personal bests start fresh there. Scores on the high-score boards stay where they are.",
    ],
  },
  {
    version: "0.59.0",
    date: "2026-12-15",
    title: "BEAT BOLT: three new songs and a Daily Challenge",
    notes: [
      "Beat Bolt has four songs now. Pick one with the arrows on the start screen: each has its own sky over the rooftop.",
      "WISHING STAR is a brand-new storybook song: a music box, a flute, a big chorus, and a key change for the finale.",
      "WHEN THE SAINTS is the New Orleans brass-band classic, with trumpet, trombone and tuba. It's full of long notes to hold.",
      "THE ENTERTAINER is Scott Joplin's famous 1902 ragtime tune on an old piano, quick and bouncy.",
      "DAILY CHALLENGE: one song and one twist each day, the same for everyone, on Normal. MIRROR flips the lanes, TURBO makes the notes fall faster, and LANE SWAP mixes them up. Play as often as you like: your best counts on TODAY's high scores.",
      "On the Daily Challenge, PASS & PLAY gives Player 2 the same song with the same twist.",
      "Your Rooftop Rush scores are all still there.",
    ],
  },
  {
    version: "0.58.0",
    date: "2026-12-15",
    title: "BEAT BOLT: the arcade's first rhythm game",
    notes: [
      "NEW CABINET: BEAT BOLT. Four neon lanes on a city rooftop. Tap in a lane when its shape reaches the line, hold the long notes, and on Expert play pairs with both thumbs.",
      "The first song is ROOFTOP RUSH, a minute of rooftop party music. EASY is taps and a few long notes to hold, NORMAL and EXPERT get faster, and EXPERT adds pairs for both thumbs.",
      "LONG NOTES have a tail: press and keep holding until it ends. Sparks fly while you hold, a ring shows how much is left, and you get a PERFECT HOLD for seeing it through. In the quiet middle of the song, NORMAL and EXPERT have HOLD & TAP: hold one note down while your other thumb plays the tune.",
      "Missing a note never stops the song, so everyone gets to the end. Your combo lights up neon signs across the skyline and gets the crowd jumping.",
      "CROWD ECHO: twice in the song the rooftop lights count out four beats. Watch, then play them back, and the crowd cheers. Do it both times in one song to unlock a gold spark trail.",
      "PASS & PLAY: after your song, hand the phone over and Player 2 plays exactly the same notes. Both scores show side by side.",
      "First time on a difficulty, a quick practice shows you how. If notes ever feel early or late, TIMING on the start screen lines the game up with your thumbs.",
      "It's marked BETA while the family tries it. Tell us how it feels with SEND FEEDBACK on the pause screen.",
    ],
  },
  {
    version: "0.57.0",
    date: "2026-12-15",
    title: "Forest Dash: SNOWY PINES, a snowy daily course, and medals",
    notes: [
      "FOREST DASH has a fifth course, SNOWY PINES: snow on the ground, pine trees strung with lights, and two new things to learn.",
      "ICE speeds you up. Run across it and you go faster than you can anywhere else, and a jump off the end of it carries the speed with you.",
      "ICICLES hang over the path. Run under them or tap to jump and you're fine, but if you're still holding on and gliding, you bump into them and slow down. Here a quick tap beats holding on.",
      "Snowdrifts slow you down, just like puddles do.",
      "From tomorrow until the end of February, TODAY'S COURSE is a snowy one too, with ice and icicles mixed in.",
      "Every course has MEDALS now. BRONZE for finishing in good time, SILVER for beating Pip, and GOLD for a run as clean as the computer's. Your medal is on each course card, and the finish tells you how far off the next one you were.",
    ],
  },
  {
    version: "0.56.0",
    date: "2026-12-15",
    title: "Circuit Climb: OUTER SPACE, and your best score in the corner",
    notes: [
      "CIRCUIT CLIMB has a new level, just for Riley: climb past the orbital station to 2,500 and you reach OUTER SPACE. There's a ringed planet, a moon, shooting stars and Earth far below, and JESSIE COIL puts on his space helmet.",
      "Your best score now sits in the top right corner while you play, so you can see how close you are. Beat it and it turns gold and says NEW BEST.",
    ],
  },
  {
    version: "0.55.0",
    date: "2026-12-02",
    title: "Forest Dash: painted courses, one-tap rivals, and RACE AGAIN",
    notes: [
      "FOREST DASH has a new look on its start screen: painted cards for Mossy Floor, Glowcap Grove, Root Tangle and Moonlit Ridge, with your best time on each one.",
      "RUN TODAY'S COURSE is the big card in the middle, right under your thumb.",
      "The fox, bunny, raccoon and fawn are painted runners now. The animal you picked last is still picked.",
      "RACE AGAINST is one line: tap it to choose the fastest racers, the ones near your time, or anyone in the family.",
      "At the finish it tells you how close it was, like 0.4 seconds behind JSR, and how you did against your own best. RACE AGAIN runs the same course against the same racers.",
    ],
  },
  {
    version: "0.54.0",
    date: "2026-12-02",
    title: "Prize Drop dresses up for Christmas, and Brick Blast gets power bricks",
    notes: [
      "DAD'S PRIZE DROP has a Christmas look through January: the little balls are tree ornaments, the toys wear Santa hats, it snows in the tank and the glass is strung with lights. Same prizes, same scores. Switch it off with CHRISTMAS LOOK on the start screen.",
      "BRICK BLAST has POWER BRICKS. Some pieces carry one: clear a line with a BOMB in it and the squares around it go too, a BOLT takes its whole row and column, and a STAR doubles the points. Bombs and bolts set off any other power brick they reach.",
      "While you're holding a piece that would set off a bomb or bolt, the extra squares it would take light up first.",
      "Five more levels: Brick Blast now climbs to level 30. Every fifth level brings a POWER GIFT, a power brick in the very next hand.",
    ],
  },
  {
    version: "0.53.0",
    date: "2026-11-30",
    title: "Class patterns, ten new spelling decks, and new cabinet art",
    notes: [
      "Pin your class pattern: in Pick your pattern, tap Set our class pattern and choose what your class is learning this week. It sits at the top of the list and the Word Wall, and home always has a way back to it.",
      "Ten new spelling decks: long a (ai, ay), long e (ee, ea), long o (oa, ow), long i (igh, y), oi and oy, ou and ow, silent k and w (kn, wr), soft c and soft g, -dge and -tch, and -le at the end.",
      "The old Vowel teams deck is now a Vowel teams mix, for practicing them all together. Its stars are kept.",
      "A link can open one pattern: add &deck= and the pattern, like &deck=aror, and that becomes the class pattern.",
      "New painted cabinet art for Riley's Slime Shop, Forest Dash and Starfighter.",
      "Starfighter's fighter is the new painted ship, in play too.",
      "Circuit Climb's hero goes by his full name now: JESSIE COIL.",
    ],
  },
  {
    version: "0.52.0",
    date: "2026-11-29",
    title: "Word Workshop: a Word Wall, nine new decks, and streaks",
    notes: [
      "Pick your pattern: spelling decks sit on shelves (digraphs, blends, vowel teams, Bossy R and more) with the pattern on each one, so you can practice the one your class is working on.",
      "Six new spelling decks: blends, ar and or, er/ir/ur, ng and nk, adding s or es, and tricky words like said and they.",
      "Three new sentence decks: yesterday's words (walked, went), more than one (cats, boxes), and contractions (can't, it's).",
      "The Word Wall: every word you build on your own earns a star. Three stars and you've learned it, and learning a whole deck earns a ribbon. Tap any word on the wall to hear Digit say it.",
      "Words you haven't learned yet come up first, with one learned word mixed in so you don't forget it.",
      "When you finish a word, the letters that make the sound light up: the sh in ship, the a and the quiet e in cape.",
      "Get a few right in a row for a streak, and see your best streak when the round ends.",
    ],
  },
  {
    version: "0.51.0",
    date: "2026-11-29",
    title: "Word Voltage themes turn with the seasons, and a cleaner screen on iPad",
    notes: [
      "WORD VOLTAGE THEMES now follow the calendar. Christmas leads the list from mid-November, Winter Wonderland through the snowy months, and Halloween in October. Out of season they move to the bottom, still there to play any time.",
      "On an iPad, the dark strips down each side of a game now stay clean. Pictures used to pile up there: Highway Hop's logs and cars smeared down both sides, and the last game you played showed round the next one.",
      "Fixed a hidden hiccup where the arcade's screen-glow effect could trip when the screen changed size, like when you switch apps or turn your phone.",
    ],
  },
  {
    version: "0.50.0",
    date: "2026-11-29",
    title: "Word Voltage: Christmas, Winter Wonderland, and levels 501 to 760",
    notes: [
      "WORD VOLTAGE has a CHRISTMAS theme: 25 levels, one for every day of December up to Christmas morning, and there's no waiting for the date: play them as fast as you like. Santa's workshop, reindeer games, cookies for Santa, carolers, stockings, the sleigh ride, and presents under the tree.",
      "And WINTER WONDERLAND: 20 snow-day levels, from the first snowflakes and a snowman to sledding, ice skating, a penguin parade and the northern lights.",
      "Their theme words glow when you find them. Finish all of Christmas to earn Santa's Helper, and all of Winter Wonderland for Snow Day Champ.",
      "Finished all 500 CHALLENGE levels? There are 260 more. Tap NEW LEVELS on the Word Voltage home screen for a free download of levels 501 to 760, in 13 new circuits from Aurora Drive to Supernova, each with its own badge and wheel style.",
      "Only players who've finished level 500 ever download them, so Word Voltage stays just as quick to open for everyone else. Once you have them, they play with no signal like the rest.",
    ],
  },
  {
    version: "0.49.0",
    date: "2026-11-26",
    title: "Riley's Slime Shop: the birthday upgrade",
    notes: [
      "Happy birthday, Riley! The shop has a brand-new painted stall, with your slime sitting on the glass counter.",
      "Slime stretches way more now. Drag and it pulls out toward your finger, and stays stretched while you hold it. Let go and it snaps back and jiggles.",
      "Stretching pops the little air bubbles inside, and the slime looks glossier and rounder, with a shine that follows it as it stretches.",
      "New MAGIC row: HOLO, GLOW, RAINBOW swirl and birthday SPRINKLES. They're just for looks and never change your score.",
      "The mix-in buttons and the order tickets show pictures now: the glitter jar, beads, boba, star, heart and taco.",
      "A new legendary prize to dig for: the Birthday Cake.",
      "TODAY'S SPECIAL is gone, and so is the TODAY tag on the shop. It's Slime Lab and Shop Day now.",
    ],
  },
  {
    version: "0.48.0",
    date: "2026-11-26",
    title: "Pass the Disc: hundreds more words and two new categories",
    notes: [
      "Every category has a lot more to describe now: over 100 words each, and most have close to 200.",
      "Two new categories: Sports & Games, and Around the World.",
      "No more repeats on the same night. The game remembers which words you've already played, even if you leave and come back, and only starts a category over once you've been through all of it.",
    ],
  },
  {
    version: "0.47.0",
    date: "2026-11-25",
    title: "Word Workshop: spelling and sentences with Digit",
    notes: [
      "A new LEARN & PLAY game. Build a Word: Digit says a word and a sentence, and you set wooden letter blocks in a row. Fix a Sentence: find the one thing that's wrong and choose what it should be.",
      "No timer. Getting it right on your own the first time scores a point, and Hint and Show me are always there when you're stuck. Words you needed help with come back in a later round.",
      "Six spelling decks and three sentence decks for second grade, starting with Digit's cap-to-cape lesson on the quiet e.",
      "Every round earns a workshop stamp. Your first stamp wins the Red Cap and your third wins the Red Cape, and Digit can wear them in Fact Frenzy too.",
      "Players are shared: a child set up in Fact Frenzy is ready to go in Word Workshop, with their own scores in each.",
      "After a round, try the Pencil Bonus: Digit reads a sentence and you write it on paper.",
    ],
  },
  {
    version: "0.46.0",
    date: "2026-11-25",
    title: "Fact Frenzy: three new outfits for Digit",
    notes: [
      "Three new outfits in Digit's closet. Rocket Pilot: set a best on 3 different decks. Math Wizard: get 10 or more right with no misses in one round. Arcade Champion: beat your best 5 times.",
      "Digit now celebrates and thinks in whatever you've dressed them in, so the Star Jacket stays on when you beat your best.",
    ],
  },
  {
    version: "0.45.1",
    date: "2026-11-25",
    title: "American spelling everywhere",
    notes: [
      "Every game now spells the American way: Fact Frenzy says \"Practice these\" and \"Digit's color\", Plasma Sort and Slime Shop say color, Highway Hop says curb, and Slime Shop's gray is Storm Gray.",
    ],
  },
  {
    version: "0.45.0",
    date: "2026-11-25",
    title: "Fact Frenzy! Two-minute math facts with Digit the raccoon",
    notes: [
      "A new LEARN & PLAY section at the bottom of the arcade, and its first game: Fact Frenzy! Scroll down and look for Digit, the purple raccoon with teal goggles.",
      "Answer as many math facts as you can in two minutes. A right answer on your first tap scores a point. Miss one and Digit shows you a picture to count, then you carry on.",
      "Facts for every grade from Kindergarten to Grade 5: picture sums, adding and taking away, two-digit sums, times tables, division, decimals and fractions.",
      "Every child on the phone gets their own player, with their own best scores, their own Digit and their own closet. Beat your best and Digit goes wild.",
      "Win Digit's Teal Goggles on your first round and the Star Jacket the first time you beat your best. Finish more rounds to unlock new fur colors.",
    ],
  },
  {
    version: "0.44.0",
    date: "2026-11-18",
    title: "Tell us what you think, right from the pause screen",
    notes: [
      "Pause any game and there's a new SEND FEEDBACK button under QUIT TO ARCADE. Spotted a bug, have an idea, or just love a game? Tell us there and then.",
      "Your note already knows which game you were playing, and for some games where you were in it, like the Marble Switch level or the Brickfall level, so you don't have to explain.",
      "Pick SOMETHING'S WRONG, AN IDEA or I LOVE IT if you like. It's optional, but it helps us sort the notes.",
      "The game stays paused while you write, and BACK TO THE GAME takes you straight back to the pause menu.",
    ],
  },
  {
    version: "0.43.0",
    date: "2026-11-16",
    title: "Marble Switch: The Workshop, ten new boards with moving parts. And a Brickfall fix",
    notes: [
      "MARBLE SWITCH has ten new boards: THE WORKSHOP. It opens when you clear level 10, in either JUNIOR or CLASSIC.",
      "New pieces that move by themselves. Orange FLIPPERS flip after every marble. TURNTABLES turn one notch per marble, or per tap. GEARED switches flip together on one tap. A LIGHT GATE stays shut until a marble rolls over the light it is wired to, and marbles wait at it until then.",
      "The whole machine lights up, on all twenty boards. Rails glow where a marble has just rolled, each cup has bulbs that light up as it fills, and the cabinet runs its marquee lights when you clear a board. Three stars runs a brighter double chase. A wrong cup makes the lights flicker and dim.",
      "Your taps are counted on a little mechanical counter at the top. Fewer taps, more stars, and three stars is always possible.",
      "HINT in JUNIOR now works out the next tap from wherever you are, not just from the start.",
      "Fixed: on some iPhones, with the arcade on the home screen, BRICKFALL's DROP button sat over the bottom rows of the board and hid where your piece would land. The layer the buttons sit in now always matches the screen exactly, which keeps every game's bottom buttons where they belong. Thank you to the player who sent a screenshot.",
    ],
  },
  {
    version: "0.42.0",
    date: "2026-11-15",
    title: "Marble Switch: flip the switches, roll each marble home",
    notes: [
      "A new cabinet at the end of the row: MARBLE SWITCH. Glass marbles roll down clear rails. Tap a switch to flip its brass lever, and send each marble into the cup with the same shape: circle, triangle or diamond.",
      "Ten boards to start, from one switch and two cups up to The Marble Machine. Clearing a board unlocks the next.",
      "JUNIOR plays one marble at a time, shows the route the next one will take, and has a HINT. CLASSIC sends the whole queue, spaced out, and you flip switches while the marbles roll.",
      "Every board earns up to three stars: one for clearing it, more for doing it in fewer flips. Three stars is always possible.",
      "It wears a BETA tag while the family tries it out. Tell us which boards are too easy or too tricky.",
    ],
  },
  {
    version: "0.41.0",
    date: "2026-11-15",
    title: "Daily Drop, a reminder that asks nicely, and a new running order",
    notes: [
      "DAD'S PRIZE DROP has a DAILY DROP: the same prizes in the same order for everyone, every day. Your first go counts for TODAY on the high scores and for your daily streak. It's saved as you play, so a phone call or closing the app carries on where you were.",
      "After your daily go, play it again for practice (same prizes, no score kept), or pick ENDLESS for a fresh tank any time. A finished daily can be shared to the family chat without giving the prizes away.",
      "If you've been back on another day and just finished a daily puzzle, the menu now offers a reminder: one nudge in the evening, only on days you haven't played. Say NOT NOW and it won't ask again today.",
      "A new running order on the menu, from what the family actually comes back to: the three daily puzzles first, then PRIZE DROP, CIRCUIT CLIMB and BRICKFALL.",
    ],
  },
  {
    version: "0.40.0",
    date: "2026-11-14",
    title: "Circuit Climb: bounce JESSIE COIL up the city",
    notes: [
      "A new cabinet: CIRCUIT CLIMB. JESSIE COIL is a little spring robot who never stops bouncing. Hold the left or right side of the screen to steer him onto higher pads.",
      "Land on a relay, the pad with a socket hanging underneath, and part of the city lights back up: 50 points, once each. Every 10 units you climb is another point.",
      "The climb goes from the rooftops to the antenna district to an orbital station in space. Violet pads with arrows bounce you higher, some pads slide on rails, and cracked ones break after one bounce.",
      "There is always a way up: the pads you need are solid and never move. The tricky ones are shortcuts and bonuses.",
      "JUNIOR has wider pads and smaller jumps, with its own high scores.",
      "It wears a BETA tag while the family tries it out. Thank you to the player who asked for a jumping game.",
    ],
  },
  {
    version: "0.39.0",
    date: "2026-11-06",
    title: "Thumb Storm: who has the fastest thumbs?",
    notes: [
      "NEW IN REFLEX RUSH: THUMB STORM, a 30-second typing test. Type the sentences on screen as fast as you can; the clock starts on your first letter.",
      "Letter by letter only: swipe typing, suggestions, autocorrect and pasting don't count, so everyone is on the same footing.",
      "Your score is words a minute, less any mistakes you leave unfixed. Backspace to fix one; your accuracy shows at the end.",
      "It has its own high scores: look for THUMBS on the high-score screen. A phone keyboard and a computer keyboard are very different, so compare on the same kind.",
    ],
  },
  {
    version: "0.38.0",
    date: "2026-11-02",
    title: "Reflex Rush is complete: Zap Dash and Overdrive",
    notes: [
      "ZAP DASH: 30 seconds on a grid of nine tiles. Tap each cyan orb before it fades, and they fade faster as the clock runs down.",
      "Hits in a row build a combo worth more each time. Pink X tiles cost 150 points and an empty tile costs 25, so aim before you tap. On a keyboard, Q W E / A S D / Z X C are the nine tiles.",
      "OVERDRIVE: tap the reactor as fast as you can for 10 seconds and watch the city light up at every 20 taps. It shows your speed as you go, and your best one-second burst at the end.",
      "Overdrive counts one finger at a time, so drumming two fingers doesn't help, and a round that gets interrupted starts over.",
      "Both have their own high scores: look for ZAP and OVERDRIVE on the high-score screen.",
    ],
  },
  {
    version: "0.37.0",
    date: "2026-11-02",
    title: "New: REFLEX RUSH, with Neon Skyline and Flash Point. And four games out of BETA",
    notes: [
      "NEW CABINET: REFLEX RUSH, quick skill games for the whole family. Two are ready today, and two more are on the way.",
      "NEON SKYLINE: a block slides back and forth over your tower. Tap when it lines up. Whatever hangs over is cut off, so the tower gets narrower unless you're spot on.",
      "Land a block dead on for a PERFECT. Perfects in a row score more, and every third one in a row wins some width back.",
      "FLASH POINT: wait for the yellow GO, then tap as fast as you can. Five tries. Tap during WAIT and that try is a false start.",
      "Each GO is worth 1,000 points, less one for every millisecond you take, and you see your median and fastest times at the end.",
      "Both have their own high scores: look for SKYLINE and FLASH on the high-score screen. Coming next: ZAP DASH and OVERDRIVE.",
      "Reflex Rush wears a NEW badge on its tile for its first two weeks.",
      "Out of BETA: DAD'S PRIZE DROP, WORD FINDER, WORD VOLTAGE and SOLITAIRE are finished. Thanks to everyone who tried them and sent notes.",
    ],
  },
  {
    version: "0.36.0",
    date: "2026-10-29",
    title: "A hand for newcomers, and daily reminders if you want them",
    notes: [
      "New to the arcade? For your first week, the end of a game suggests two games you haven't tried yet, and the arcade offers to go on your home screen. If you've played before, you won't see any of this.",
      "Daily reminders, if you'd like them: open the daily streak and tap REMIND ME for one nudge at 7 PM on days you haven't played yet. On an iPhone the arcade needs to be on your home screen first. Turn it off on the same screen.",
    ],
  },
  {
    version: "0.35.0",
    date: "2026-10-28",
    title: "JB's Tower Trouble: a jump that works, and a new cabinet picture",
    notes: [
      "JB'S TOWER TROUBLE: JB jumps higher and hangs in the air longer. Standing still and tapping JUMP as junk rolls up to you now clears it. Before, a cable spool hit you every time.",
      "Cable spools roll a little faster, so they're easier to hop. They're still the slowest junk.",
      "Press up or down near a ladder and JB walks over and grabs it. You don't have to stop exactly on it any more.",
      "Tap JUMP a moment before JB lands or steps off a ladder and he jumps as soon as he can, instead of the tap getting lost.",
      "Fixed JB's legs coming loose from his shirt in mid-air.",
      "A new picture on the Tower Trouble cabinet: JB hopping a tire, with the good boy waiting on the roof.",
      "RILEY'S SLIME SHOP moves to the end of the arcade.",
    ],
  },
  {
    version: "0.34.0",
    date: "2026-10-25",
    title: "Word Voltage: THEMES, starting with Halloween, Dad's Garage and Bible Stories",
    notes: [
      "WORD VOLTAGE has THEMES: short sets of levels on one subject, on the home screen under Daily Charge. Three to start, 20 levels each, open to everyone from the first day.",
      "HALLOWEEN: friendly ghosts, witches, lanterns, cobwebs, a werewolf and a hay ride, just in time for the 31st.",
      "DAD'S GARAGE: pistons, spark plugs, wrenches and tires, a pickup, a car wash, and the classic cruisers: a Corvette, an Impala and a Blazer.",
      "BIBLE STORIES: the ark and the rainbow, Joseph's coat, David's harp, Jonah and the whale, the manger, the wise men and the loaves and fishes.",
      "Every level is a scene with its own name, and its theme words glow when you find them. Finish all 20 of a theme to earn its badge: Pumpkin King, Head Mechanic or Good Shepherd.",
    ],
  },
  {
    version: "0.33.0",
    date: "2026-10-25",
    title: "Word Voltage: Challenge goes to 500 levels, with eight-letter wheels",
    notes: [
      "WORD VOLTAGE CHALLENGE now has 500 levels. Levels 201 to 500 pick up straight after 200, in 15 new circuits from Neon Nights to Ultra Voltage, each with its own badge and wheel style.",
      "Levels 201 to 300: seven letters and 12 words on every board, none shorter than four letters.",
      "From level 301 the wheel has EIGHT letters. Boards grow from 10 words to 14, and from level 401 they can be a little bigger.",
      "The last 31 levels are the hardest in the arcade: every word on the board is five letters or more.",
      "Over 700 more everyday words can now be board words, which is what made room for all these new boards.",
      "Everything you've done is kept: levels, stars, bolts, badges, and any board you were halfway through.",
    ],
  },
  {
    version: "0.32.0",
    date: "2026-10-24",
    title: "Word Voltage: 100 more Challenge levels",
    notes: [
      "WORD VOLTAGE has 100 new CHALLENGE levels, 101 to 200, for anyone who has finished the first hundred. They pick up straight after level 100.",
      "They get harder as they go: every wheel has seven letters, boards grow from 9 words to 12, and from level 141 there are no three-letter words at all.",
      "Five new circuits to work through: Laser Lanes, Hyper Grid, Thunder Core, Overdrive and Max Voltage. Each one finished earns its own badge and a new wheel style.",
      "Everything you've already done is kept: levels finished, stars, bolts, badges, and any board you were halfway through.",
    ],
  },
  {
    version: "0.31.0",
    date: "2026-10-22",
    title: "The daily streak",
    notes: [
      "NEW: THE DAILY STREAK, at the top of the arcade. Finish any two of the daily puzzles in a day and the day lights up. Keep lighting days in a row and the flame grows.",
      "Only the dailies count: Letter Lock, Plasma Sort, the Crossword, the Number Game, Word Voltage's Daily Charge, Today's Special in the Slime Shop and Forest Dash's daily course. Won or lost doesn't matter. Turning up is what counts.",
      "Shields: every seven days in a row earns one, and you can hold two. Miss a day and a shield is used by itself, so one busy day doesn't cost you the streak.",
      "Tap the streak to see which dailies you've done today, the last four weeks, and trophies at 3, 7, 14 and 30 days and on up to a whole year.",
      "Each game still keeps its own streak as well. The daily streak is kept on your phone, and it starts today.",
    ],
  },
  {
    version: "0.30.0",
    date: "2026-10-22",
    title: "Solitaire, like the old office computer (BETA)",
    notes: [
      "NEW CABINET: SOLITAIRE, at the bottom of the arcade with a BETA badge while the family tries it out. Tell us what you think with SEND A NOTE. It's the card game from the old office PC: seven columns on green felt, build each suit from ace to king, and when you win the cards bounce off the table just like they used to.",
      "Made for the phone on its side. If your phone won't turn the screen round, the table turns itself: hold the phone sideways with the top to the left. You can switch that off under GAME.",
      "Tap a card and it goes where it fits, or drag it yourself. Tap the deck to turn over more. UNDO takes back as many moves as you like.",
      "Pick DRAW ONE or DRAW THREE, and a card back: blue, red, or one in the arcade's own colors. Each draw has its own high scores, and only won games go on the board.",
      "Scored like the PC: points for every good move, two off every ten seconds, and a big bonus for a quick win. Once every card is face up, FINISH plays the rest out for you.",
    ],
  },
  {
    version: "0.29.0",
    date: "2026-10-21",
    title: "Word Voltage: connect letters, charge up (BETA)",
    notes: [
      "NEW CABINET: WORD VOLTAGE, at the bottom of the arcade with a BETA badge while the family tries it out. Tell us what you think with SEND A NOTE. Drag across a wheel of letters to spell a word, and it fills its place on a little crossword. Crossing words share a square, so every word helps with the next. Fill the board and it's Powered Up!",
      "Two paths of 100 levels each. FAMILY starts with four letters and three words; CHALLENGE runs to seven letters and ten words. Each is five circuits of 20, from Starter Circuit to Voltage Vault, and keeps its own progress.",
      "DAILY CHARGE: one new board a day on each path, the same for the whole family. It changes at midnight New York time, so everyone gets the same puzzle wherever they are. SHARE sends your stars, never the words.",
      "No timer and no way to lose. Wrong words cost nothing, and HINT is free and never runs out. Stars only say how many hints a finish took: three with none.",
      "Real words that aren't on the board are bonus words. Every five you find on a puzzle earns a bolt, and finishing circuits earns badges and new wheel styles. They're for show; nothing needs them.",
      "Prefer tapping? Switch the wheel to TAP. On a keyboard, just type the letters and press Enter. A practice board shows how it works the first time, and HOW TO PLAY has the rest.",
    ],
  },
  {
    version: "0.28.0",
    date: "2026-10-16",
    title: "Pass the Disc: your own team names, pick the winning score, and a fairer handover",
    notes: [
      "PASS THE DISC: give your teams their own names. Type them on the start screen and the phone remembers them for next time.",
      "Pick how long a game lasts with PLAY TO: first to 5, 7 or 10 points. 7 is still the usual.",
      "After GOT IT the word is covered until the next player has the phone and taps the card, so nobody sees it over a shoulder on the way round.",
      "Tapped GOT IT by mistake? Hold UNDO for a second to give the disc back. It only works once a round, for a few seconds after the pass, and not when the buzzer is close, so it can't be used to dodge the buzz.",
      "A quick double tap on GOT IT no longer passes the disc straight back again.",
      "The phone buzzes when the buzzer goes. The START GAME and GOT IT buttons are bright and easy to see again, and the start screen no longer has buttons sitting on top of each other.",
    ],
  },
  {
    version: "0.27.1",
    date: "2026-10-16",
    title: "Tidier high scores, a quicker way out of What's New, and Pass the Disc",
    notes: [
      "WHAT'S NEW has its BACK button at the top, and it stays there while you scroll. It used to be under the very last note, a long way down.",
      "WHAT'S NEW now opens on what is new to you. Everything older folds away under EARLIER UPDATES, one tap to open.",
      "HIGH SCORES has its BACK button at the top too. The row of games along the top is in A to Z order, and so are the boards under ALL GAMES. The game names on that row were being squashed down to a sliver on a phone, with only the tops of the buttons showing. They are full size again.",
      "BLACK DISC is now called PASS THE DISC, which is how it's played. Nothing else about it has changed.",
      "The arcade has a new running order. DAD'S PRIZE DROP is third, after the two daily puzzles, then STARFIGHTER, SNAKE and FOREST DASH, then MOM MOM'S CROSSWORD and the WORD FINDER.",
    ],
  },
  {
    version: "0.27.0",
    date: "2026-10-16",
    title: "Dad's Prize Drop, a new cabinet full of toys",
    notes: [
      "A new cabinet at the end of the row: DAD'S PRIZE DROP. Slide your thumb to aim, lift it to drop a toy into the cabinet, and watch it bounce.",
      "Two toys the same become a bigger prize. Two Pocket Marbles make a Bouncy Ball, two Bouncy Balls make a Star Ball, and so on up a ladder of ten, past the Lucky Duck and Beep Bot, all the way to the Grand Prize Bot.",
      "It ends when the cabinet is full. Keep the pile under the glowing line. If a prize stays over it, you get two seconds to bring the pile back down.",
      "The strip along the bottom shows all ten prizes and lights up each one you make. The dotted line shows where your toy will land.",
      "It wears a BETA tag while the family tries it out. Tell us if it feels too easy, too hard, or if the toys ever do something strange.",
      "MOM MOM'S CROSSWORD and UNCLE POTATO HEAD NUMBER GAME have lost their BETA tags. Thank you for testing them.",
    ],
  },
  {
    version: "0.26.1",
    date: "2026-10-11",
    title: "Very big Brickfall scores are no longer turned away",
    notes: [
      "A long BRICK BLAST or BRICKFALL game that reached level 25 and kept going could finish with \"Scoreboard rejected this run\". The scoreboard judged the score against the level, and the level stops at 25 while the score keeps climbing. It was wrong, and a score over a million was lost to it.",
      "Scores at the top level are now accepted however high they go.",
    ],
  },
  {
    version: "0.26.0",
    date: "2026-10-11",
    title: "High scores that count your daily puzzles",
    notes: [
      "ALL TIME and THIS WEEK now count the daily puzzles. They used to show only free-play scores, so a game you play mostly as its daily looked empty there: Mom Mom's Crossword had scores every day and nobody on its all-time board.",
      "Your place on those boards is now your best score from either a daily puzzle or free play. This covers the crossword, Letter Lock, Plasma Sort, the Slime Shop and Uncle Potato Head Number Game. TODAY is unchanged: it is still just today's puzzle.",
      "FOREST DASH is on the high scores at last, with race times. Choose FOREST and there is a tab for today's course and one for each of the four courses, fastest first. Under ALL GAMES it shows who holds the record on each course.",
      "WORD FINDER and BLACK DISC have left the high scores screen. Neither keeps a score, so their boards could only ever be empty.",
    ],
  },
  {
    version: "0.25.1",
    date: "2026-10-10",
    title: "A new picture when you share the arcade",
    notes: [
      "When you send someone a link to the arcade, or share a puzzle result, the picture that comes with it now says Dad's Arcade and shows the new icon. It used to show the arcade's old name and say it had three games.",
      "Messages you've already sent keep the old picture. New ones get the new one.",
    ],
  },
  {
    version: "0.25.0",
    date: "2026-10-10",
    title: "Uncle Potato Head Number Game. It's Sudoku!",
    notes: [
      "A new cabinet at the end of the row: UNCLE POTATO HEAD NUMBER GAME. It's Sudoku, run by a potato in a bow tie who has something encouraging to say every day.",
      "One puzzle a day, the same grid for the whole family, and one go at it. The week climbs like a newspaper's: easy on Monday, the hard one on Sunday. Free play has EASY, MEDIUM, HARD and EXPERT whenever you like.",
      "Built for one thumb. Tap a number, then every square it goes in. Or tap a square, then its number. Every number has its own color, on the keys and on the board.",
      "Nobody loses. A wrong number shows red and adds 30 seconds, and HINT fills in a square for 60. NOTES is your pencil, and AUTO pencils in everything that still fits.",
      "Every puzzle is saved as you go, and a finished daily can be shared to the family chat without giving anything away.",
      "It wears a BETA tag while the family tries it out. Tell us which puzzles felt too hard or too easy.",
    ],
  },
  {
    version: "0.24.2",
    date: "2026-10-10",
    title: "A cleaner icon",
    notes: [
      "The new icon was a bit busy, so it has been simplified: the cabinet, the name in lights, the joystick and the buttons, and nothing else. It is much easier to read at the size it sits on a home screen.",
      "If the arcade is already on your home screen, remove it and add it again from the browser to get the new icon.",
    ],
  },
  {
    version: "0.24.1",
    date: "2026-10-10",
    title: "A new icon for the home screen",
    notes: [
      "Dad's Arcade has a new icon: a neon arcade cabinet with the name up in lights.",
      "It's made to fit each phone properly. On an iPhone it fills the whole icon, and on Android the cabinet sits inside whatever shape your phone cuts its icons into.",
      "If the arcade is already on your home screen, the old icon may stay. To get the new one, remove it from the home screen and add it again from the browser. Your scores and initials stay if you add it back the same way as before.",
    ],
  },
  {
    version: "0.24.0",
    date: "2026-10-09",
    title: "Something is hidden in STARFIGHTER",
    notes: [
      "There is a secret somewhere in STARFIGHTER. We're not saying where, or what it does. Have a look around.",
      "If you find it and use it, that game stays off the high scores. Fair's fair.",
    ],
  },
  {
    version: "0.23.1",
    date: "2026-10-08",
    title: "BRICK BLAST gets its own place on the high scores",
    notes: [
      "BRICK BLAST now has its own name on the HIGH SCORES screen, next to BRICKFALL, with its own ALL TIME and THIS WEEK. Before, its scores were tucked away behind a tab on Brickfall's board.",
      "It has its own section under ALL GAMES too, with the top three.",
      "After a game of BRICK BLAST, the HIGH SCORES button takes you straight to the BRICK BLAST scores.",
      "BRICKFALL's own board is CLASSIC only, as it always was.",
    ],
  },
  {
    version: "0.23.0",
    date: "2026-10-08",
    title: "BRICK BLAST: turn the pieces, and a hint when you're stuck",
    notes: [
      "You can now turn the pieces in BRICK BLAST. Tap a piece in the tray and it turns a quarter of the way round. Tap again to keep turning. Drag it, as before, to put it on the board.",
      "Stuck? Leave the board alone for five seconds and it shows you somewhere a piece could go: a glowing outline on the board, and the piece it means bobbing underneath. If the piece needs turning first, it says so.",
      "It's a kinder game. The small pieces come more often and the big awkward ones less, and when the board is getting full you're dealt more of the small ones.",
      "New pieces are now dealt so that each of the three has somewhere to go when it arrives, whenever that's possible.",
      "The game only ends when a piece won't fit whichever way you turn it.",
    ],
  },
  {
    version: "0.22.0",
    date: "2026-10-08",
    title: "BRICK BLAST is now a game of its own",
    notes: [
      "Riley said the pieces in BRICK BLAST shouldn't fall from the top: you should be choosing from pieces at the bottom. She was right, so it has been rebuilt.",
      "BRICK BLAST now has a square board and three pieces waiting underneath it. Drag a piece onto the board and let go. It rides above your finger so you can see where it's going.",
      "Fill a row or a column, all the way across or all the way down, and it's blasted away. One piece can take several at once, which scores a lot more.",
      "When all three pieces are down you get three more. Pieces can't be turned. The game is over when none of the pieces you have left will fit.",
      "Clears close together build a COMBO, an empty board is an ALL CLEAR, and every six lines is a new level that scores more and deals bigger pieces.",
      "The board lights up the lines you're about to clear before you let go, and a piece that has nowhere to go is shown faded.",
      "CLASSIC is untouched: pieces still fall, and its high scores are the same as ever.",
    ],
  },
  {
    version: "0.21.0",
    date: "2026-10-08",
    title: "Brickfall gets a second game: BRICK BLAST",
    notes: [
      "Brickfall now asks which game you want when you open it: CLASSIC or BRICK BLAST.",
      "CLASSIC is Brickfall exactly as it has always been, with the same scoring and the same high scores.",
      "BRICK BLAST is the same game with a lot more going on. Clear a row and the bricks break into pieces, the points float up from it, and your score counts up to meet them.",
      "Bigger clears get called out across the well: GREAT! for two rows, AWESOME! for three, and BRICK BLAST! for four.",
      "BRICK BLAST has combos. Clear rows with one piece after another and each one adds a bonus. The COMBO count shows beside the well, and a piece that clears nothing ends it. Empty the whole well and it's an ALL CLEAR, the biggest bonus in the game.",
      "In BRICK BLAST your phone buzzes when you score: a tick for one row, a drum roll for four. Android phones do this; iPhones only allow a light tap, and only on newer versions. Vibration, in Settings, turns it off.",
      "BRICK BLAST keeps its own high scores, under BLAST on the Brickfall high-score screen, because its bonuses make the numbers bigger.",
      "PLAY AGAIN goes straight back into the game you were playing. CHANGE MODE takes you back to the choice.",
    ],
  },
  {
    version: "0.20.1",
    date: "2026-10-08",
    title: "Forest Dash is out of BETA",
    notes: [
      "Forest Dash has lost its BETA tag. Thank you for testing it.",
      "On its title card, the animal you picked was standing behind the buttons, where you couldn't see it. It now stands on top of the card, however many people there are to race.",
    ],
  },
  {
    version: "0.20.0",
    date: "2026-10-05",
    title: "How to play on every pause screen, and a lot more Forest Dash",
    notes: [
      "Every game now explains itself. Pause any game and the rules are under the buttons: how to move, what scores, and what costs you a life.",
      "Forest Dash has a new course every day. TODAY'S COURSE is at the top of its title card, it's the same course for everyone, and the tile on the menu wears a TODAY badge until you've raced it.",
      "FASTEST TIMES, on the Forest Dash title card, lists the best time each of us has set on every course, today's included.",
      "You now race your own best too. The faint racer marked BEST is your fastest run on that course. It's there to chase: it doesn't count against your place.",
      "RACE AGAINST lets you pick who joins your race: the FASTEST runs, the ones NEAR MY TIME, or one person by their initials.",
      "PLAY AGAIN goes straight back to the start line of the course you just ran. CHANGE COURSE takes you back to the title card.",
      "If a phone has never had initials put in, Forest Dash now asks for them on its title card, so you show up in the family's races by name and not as FOX.",
    ],
  },
  {
    version: "0.19.0",
    date: "2026-10-03",
    title: "Forest Dash: pick your animal, race the family, three new courses",
    notes: [
      "Forest Dash now opens on a title card. Pick your racer: the fox, the bunny, the raccoon or the fawn. They all run, jump and glide exactly alike, so pick the one you like the look of.",
      "Three new courses next to the Mossy Floor: GLOWCAP GROVE is the bouncy one, ROOT TANGLE is logs and brambles close together, and MOONLIT RIDGE is the hard one. Tap a course to start. Your animal and your last course are remembered.",
      "You can race the family now. Your fastest run on each course is saved, and it shows up as a racer with your initials in everyone else's next race on that course, next to Pip. You don't have to be playing at the same time. The first race after this update has nobody but Pip in it, because nobody has a saved run yet.",
      "Your best time on each course is shown on its button.",
      "Pause the game and the rules are right there under the buttons: how to jump, glide, bounce and float.",
    ],
  },
  {
    version: "0.18.0",
    date: "2026-10-03",
    title: "Mom Mom's Crossword, and a Word Finder",
    notes: [
      "A new cabinet, made for Mom Mom Stec: MOM MOM'S CROSSWORD. One new crossword every day, the same grid for the whole family, printed like the puzzle page of a newspaper.",
      "Tap a square and type. Tap the same square again to turn from across to down. The clue you're on is always above the grid, and the arrows beside it step through the rest.",
      "It was built for a tablet first. On an iPad held sideways the grid sits on the left with both lists of clues beside it. On a phone the grid takes the top, and the CLUES button swaps the keyboard for the full list.",
      "Stuck? CHECK tells you which letters of a word are wrong, LETTER fills in one square, WORD fills in the whole word. Each adds a little time to your clock, and nobody ever has to give up. The day's board ranks the fastest time, hints included.",
      "QUICK and CLASSIC make a fresh puzzle whenever you want one, small or full-size. Every puzzle is saved as you go, so you can put it down and come back.",
      "Next to it on the menu is the WORD FINDER, a helper for any crossword, including the one in the real paper. Type the letters you have with a ? for each blank, like C?T, and it lists every word that fits. It unscrambles letters too. The first time you open it, it needs a connection to fetch its dictionary.",
      "Both wear a BETA tag while the family tries them out. Tell us which clues were too hard, too easy or just wrong.",
    ],
  },
  {
    version: "0.17.0",
    date: "2026-10-03",
    title: "Forest Dash, a race through the mushroom forest",
    notes: [
      "A new cabinet, the last tile on the menu: FOREST DASH. You're a fox racing Pip the squirrel through a glowing mushroom forest at night.",
      "The fox runs on its own. Tap to jump. Keep holding after the top of a jump and you glide. Bounce on the big red mushrooms, and glide into the glowing spores to float up over the widest gaps.",
      "Nothing knocks you out. Fall in a pit and you pop back a little way behind it; run into a log or a bramble and you trip and lose speed. Every race reaches the finish line.",
      "It wears a BETA tag on its tile while the family tries it out. This early version has one fox, one course and one racer to beat, and it doesn't go on the high-score board yet. More animals, a new course every day and racing the family's best runs are on the way.",
    ],
  },
  {
    version: "0.16.2",
    date: "2026-10-02",
    title: "Snake moves up",
    notes: [
      "JB's Hyper Snake is now the fourth machine on the menu, right next to Starfighter. Everything else is in the same order as before.",
    ],
  },
  {
    version: "0.16.1",
    date: "2026-10-02",
    title: "Snake: a gentler start and a keypad",
    notes: [
      "CLASSIC Snake starts slower now and has levels. Every five bites is a level: the snake gets a step quicker, up to level 9. The level is shown at the top of the green screen.",
      "You can steer Snake with buttons instead of swiping. On its title screen, tap CONTROLS to switch to KEYPAD: the 2, 4, 6 and 8 keys from the old phone, for up, left, right and down. It works in both modes, and swiping still works with the keypad on.",
    ],
  },
  {
    version: "0.16.0",
    date: "2026-10-02",
    title: "Starfighter gets bosses, bonus stages and a wingman",
    notes: [
      "Every fifth wave of STARFIGHTER is now a boss. A dreadnought slides in across the top, fires in fans, and takes a lot of knocking down. There's a bar under the score showing how close it is to going up, and its core beats faster the nearer it gets. Each one you meet is tougher than the last.",
      "Wave 3, and every fourth wave after that, is a bonus stage. Nothing shoots at you and nothing can crash into you -- four squadrons just fly past and you shoot at them. Hit all twenty and a second jet joins you for the rest of the run.",
      "You can fly up to three jets at once. Three jets is three times the guns. You can still earn one the old way too, by shooting down the cruiser that stole your fighter.",
      "While you're flying more than one jet, getting hit costs you a jet instead of a life.",
    ],
  },
  {
    version: "0.15.1",
    date: "2026-10-02",
    title: "Hyper Snake goes through walls",
    notes: [
      "In HYPER, the edges of the board are open now. Go out through one side and you come back in on the other, still heading the same way. The inside of the frame glows blue to show it.",
      "Crates, lasers and your own tail are as solid as ever, and something can be waiting just inside the far edge, so look before you go through.",
      "CLASSIC hasn't changed. Its wall is still a wall.",
    ],
  },
  {
    version: "0.15.0",
    date: "2026-10-02",
    title: "JB's Hyper Snake",
    notes: [
      "A new cabinet, the last tile on the menu: JB's Hyper Snake. It's two games. CLASSIC is the snake from the old phone, on the old phone's green screen: one life, solid walls, and a bonus critter every fifth bite that's worth less the longer you leave it.",
      "HYPER is the same snake in neon. Each stage has a number of apples to eat, crates to steer round, and from stage 2, lasers. A laser always shows a flickering red line for a second before it fires. You get three lives.",
      "In HYPER, hold BOOST to sprint. Anything you eat at a sprint scores double. There are pickups too: a shield that forgives one crash, a magnet that drags apples toward you, and gold nuts for points.",
      "Swipe anywhere to turn. You don't have to lift your thumb between turns, and two quick turns in a row both count.",
      "CLASSIC and HYPER keep separate scores. Pick SNAKE on the high-score screen and there's a CLASSIC tab next to ALL TIME and THIS WEEK.",
    ],
  },
  {
    version: "0.14.2",
    date: "2026-10-02",
    title: "The story catches up",
    notes: [
      "The Story said there were six machines. There are ten now, so its last line no longer counts them -- it just says there's a whole arcade, and room for more.",
      "When you share the arcade's link, the preview now names every game, starting with the newest two: Letter Lock and Plasma Sort.",
    ],
  },
  {
    version: "0.14.1",
    date: "2026-10-01",
    title: "How to play Plasma Sort",
    notes: [
      "There's a HOW TO PLAY link under UNDO and RESET in Plasma Sort. Tap it for the rules: how pouring works, what UNDO and RESET do, and what par and the stars mean.",
      "The clock stops while the rules are open, so reading them doesn't cost you any time.",
    ],
  },
  {
    version: "0.14.0",
    date: "2026-10-01",
    title: "Letter Lock: a new word every day",
    notes: [
      "A new cabinet, the arcade's tenth: Letter Lock. Guess the five-letter word in six tries. After each guess the tiles tell you how close you are: a solid blue tile is the right letter in the right spot, an orange ring is a letter that's in the word but somewhere else, and a dark tile isn't in the word at all.",
      "TODAY'S WORD is the same for everyone, with its own scoreboard for the day. Your first go is the one that counts, and it's saved after every guess, so you can put the phone down and come back to it.",
      "Finish it and tap SHARE to send your grid to the family chat. It shows the colors of each guess but never the letters, so it can't spoil the word for anyone, and the link opens Letter Lock straight to today's word.",
      "Run out of tries and it simply tells you the word. Nothing goes on the scoreboard, and there's a new word tomorrow. FREE PLAY and PRACTICE give you a fresh word whenever you like.",
      "Letter Lock and Plasma Sort now share the top row of the arcade, so both of the day's puzzles are the first thing you see.",
    ],
  },
  {
    version: "0.13.3",
    date: "2026-10-01",
    title: "Share today's puzzle with the family",
    notes: [
      "Solve Today's Puzzle in Plasma Sort and a SHARE button appears under your result. It opens your phone's share sheet, so it's one tap into the family group chat.",
      "What gets sent gives nothing away: a row of six colored squares for the six tubes you sorted, a black square for every pour over par, your stars, your time and your streak. A perfect solve is a clean rainbow.",
      "The link at the bottom opens Plasma Sort straight to today's puzzle, so whoever taps it can have a go and send theirs back.",
      "Missed the moment? Today's result stays shareable all day from the SHARE button next to TODAY'S PUZZLE.",
    ],
  },
  {
    version: "0.13.2",
    date: "2026-09-30",
    title: "Sort the arcade your way",
    notes: [
      "A new SORT button next to SETTINGS. Tap it to switch between the usual arcade order, MOST PLAYED (the games you open most on this phone come first) and A-Z. It remembers your choice.",
      "Every cabinet now has its own color. Starfighter, Plasma Sort and the Reef were all the same blue, and the Mallard Challenge was a muddy brown -- they're now blue, magenta, a deeper ocean blue, and gold.",
    ],
  },
  {
    version: "0.13.1",
    date: "2026-09-30",
    title: "Plasma Sort moves to the front row",
    notes: [
      "Plasma Sort now sits on the top row of the arcade, right next to Starfighter, so the day's puzzle is the first thing you see.",
    ],
  },
  {
    version: "0.13.0",
    date: "2026-09-30",
    title: "Plasma Sort: a new puzzle every day",
    notes: [
      "A new cabinet: Plasma Sort. Tap a tube, tap another, and the color on top pours across. Get every tube down to one color.",
      "TODAY'S PUZZLE is the same for everyone, with its own scoreboard for the day. Your first solve is the one that counts, so take your time -- there's no clock running out, and UNDO always works.",
      "Every puzzle has a PAR: the fewest pours it can be done in. Match it for three stars. A pour you take back still counts, so it pays to look before you pour.",
      "Solve the daily puzzle on back-to-back days and the game keeps your streak. FREE PLAY deals a fresh puzzle whenever you like, and WARM-UP is a smaller one with no score at all.",
    ],
  },
  {
    version: "0.12.8",
    date: "2026-09-30",
    title: "An easier way to send a note",
    notes: [
      "Sending us a note is much easier on a phone. SEND A NOTE now sits right next to BACK in Settings, and opens its own screen with the box and the SEND button at the top, above the keyboard, instead of hiding at the bottom of the list.",
      "If you back out halfway through writing a note, it's still there when you come back.",
      "Settings is tidier: the rows are no longer squashed, so every description has room to breathe.",
    ],
  },
  {
    version: "0.12.7",
    date: "2026-09-30",
    title: "A slime that holds its stretch",
    notes: [
      "Riley's Slime Shop: pulling the slime and then holding still no longer lets it spring back on its own -- it stays stretched until you actually let go, the way real slime does.",
    ],
  },
  {
    version: "0.12.6",
    date: "2026-09-30",
    title: "A sturdier scoreboard",
    notes: [
      "The high score boards load faster and stay quick no matter how many games get played, so the arcade can be shared with more friends without slowing down.",
      "The arcade now counts which games get played, including Black Disc, so we can tell what everyone enjoys most. Nothing personal is sent -- just the game and the day.",
    ],
  },
  {
    version: "0.12.5",
    date: "2026-09-24",
    title: "A bigger squish screen",
    notes: [
      "Riley's Slime Shop: the slime is noticeably bigger once you're squishing it for prizes, and the last customer's order card no longer lingers on screen while you dig.",
    ],
  },
  {
    version: "0.12.4",
    date: "2026-09-23",
    title: "A TODAY badge for the daily challenge",
    notes: [
      "Riley's Slime Shop now flags its cabinet with a TODAY badge whenever the day's special hasn't been played yet, so it's not just hiding behind Shop Day in the mode picker.",
    ],
  },
  {
    version: "0.12.3",
    date: "2026-09-22",
    title: "More Black Disc phrases",
    notes: [
      "Bible Stories and Holidays & Celebrations each grew from 56 phrases to 108, so replaying either category on the same game night means a lot fewer repeats.",
    ],
  },
  {
    version: "0.12.2",
    date: "2026-09-22",
    title: "Two more categories for Black Disc",
    notes: [
      "Black Disc: two new categories to pick from -- Bible Stories and Holidays & Celebrations, alongside Everyday Life, Animals & Nature, Movies & Characters, and Arcade Nights.",
    ],
  },
  {
    version: "0.12.1",
    date: "2026-09-21",
    title: "Skipping a word now costs you",
    notes: [
      "Black Disc: your first SKIP each round is free, but every one after that knocks a few seconds off the clock — so skipping past a hard word is still an option, just not a free one.",
    ],
  },
  {
    version: "0.12.0",
    date: "2026-09-21",
    title: "Black Disc",
    notes: [
      "A new cabinet: Black Disc. Pass the phone, describe the word, and don't get caught holding it when it buzzes.",
      "Team 1 vs Team 2, first to seven wins.",
      "No on-screen timer on purpose — just a loading bar and a tick that starts slow and speeds up (and gets louder) the closer it gets to buzzing, so nobody can count down the seconds.",
      "RULE BREAK ends a round on the spot if someone says the word; SKIP moves on to a new one without losing the disc.",
      "Fixed a bug that could clear a game's own controls (Tower Trouble's D-pad, Slime Shop's counter) after resuming from pause.",
    ],
  },
  {
    version: "0.11.2",
    date: "2026-09-17",
    title: "A bigger tower",
    notes: [
      "Tower Trouble fills the screen again. The D-pad update left a thick black band under the tower and shrank the game to fit it.",
    ],
  },
  {
    version: "0.11.1",
    date: "2026-09-17",
    title: "A D-pad for Tower Trouble",
    notes: [
      "Tower Trouble has a D-pad in the bottom-left corner, like a handheld. Hold a direction to walk or climb, and slide your thumb to change direction without lifting it.",
      "JUMP moved to a big round button under your right thumb.",
      "The first-time \"How to play\" screen only appears before Starfighter now. It was showing Starfighter's instructions in front of whichever game a new phone opened first.",
    ],
  },
  {
    version: "0.11.0",
    date: "2026-09-17",
    title: "JB's Tower Trouble",
    notes: [
      "A new cabinet: JB's Tower Trouble. The Scrap King robot has the good boy stuck on the roof. Climb the tower and rescue him.",
      "Drag anywhere to walk and climb. Tap JUMP to hop over tires, cable spools, paint cans and toolboxes.",
      "Grab a wrench to smash junk for a few seconds. You can't climb while you're holding it.",
      "Three hearts, plus one for every rescue. Getting hit puts you back on the girder you reached, not at the bottom.",
    ],
  },
  {
    version: "0.10.0",
    date: "2026-09-16",
    title: "High scores for every game",
    notes: [
      "HIGH SCORES on the menu now shows every game. It used to show only Starfighter.",
      "Filter by game along the top of the screen, or see every game's top three at once.",
      "Every score shows which game it's from, in that game's color, with SEE ALL to open its full board.",
      "Scores show each game's own progress: LV for level, RD for round, ORD for orders, instead of W for everything.",
    ],
  },
  {
    version: "0.9.0",
    date: "2026-09-16",
    title: "Brickfall levels up sooner",
    notes: [
      "Brickfall's first three levels now take 4 lines each instead of 8, so the first level-up arrives in a minute or two rather than never.",
      "The Brickfall side panel counts down how many lines until the next level.",
      "A \"What's new\" page (this one), reachable from the arcade menu and from Settings.",
      "The version number is correct again. It had said 0.1.0 since August.",
    ],
  },
  {
    version: "0.8.0",
    date: "2026-09-16",
    title: "Brickfall, and music",
    notes: [
      "New machine: Brickfall. Falling blocks across twenty-five levels.",
      "Brickfall plays music: our own arrangement of \"Korobeiniki\", a public-domain folk tune. It speeds up as you climb.",
      "Settings has a separate Music switch, so the tune can go off without silencing everything else.",
    ],
  },
  {
    version: "0.7.0",
    date: "2026-09-15",
    title: "Highway Hop, and a new arcade floor",
    notes: [
      "New machine: Highway Hop. Get the frog across the road and the river and into all five burrows.",
      "The menu is now a floor of cabinets, each with its own artwork and a one-line hint on how to play.",
      "Highway Hop fixes before release: collisions now match where the frog is drawn, swiping sideways works on touch, and you can't lose a life by missing a burrow.",
    ],
  },
  {
    version: "0.6.0",
    date: "2026-09-12",
    title: "Dad's Arcade",
    notes: [
      "The arcade has its proper name. Scores, settings and prizes all carried over.",
      "The menu scrolls on short phone screens instead of cutting off the title.",
    ],
  },
  {
    version: "0.5.0",
    date: "2026-09-07",
    title: "Prizes in the slime",
    notes: [
      "After mixing a slime, play with it: stretch and squish it to dig out hidden prizes.",
      "Prizes come in four rarities, from common candy to legendary dragons.",
      "The Prize Jar keeps everything you've ever found.",
    ],
  },
  {
    version: "0.4.0",
    date: "2026-09-06",
    title: "Riley's Slime Shop",
    notes: [
      "New machine: Riley's Slime Shop. Mix colors like paint to match customers' orders.",
      "Slime Lab for free play, with no score and no timer.",
      "Today's Special: everyone gets the same six orders each day, with its own TODAY high-score board.",
    ],
  },
  {
    version: "0.3.0",
    date: "2026-08-10",
    title: "Miss Riley's Reef",
    notes: [
      "New machine: Miss Riley's Reef. Swim the maze, eat the bubbles, dodge the jellyfish.",
    ],
  },
  {
    version: "0.2.0",
    date: "2026-08-04",
    title: "Nathan's Mallard Challenge",
    notes: [
      "New machine: Nathan's Mallard Challenge, complete with a dog that laughs when you miss.",
    ],
  },
  {
    version: "0.1.0",
    date: "2026-08-04",
    title: "The first machine",
    notes: [
      "Starfighter, a shared high-score board, and an arcade you can add to your home screen.",
      "The Story, and a way to send a note.",
    ],
  },
];

export const LATEST_RELEASE: Release = RELEASES[0]!;

/** Compare two "x.y.z" versions: negative if a < b, positive if a > b. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Releases newer than the one a player last saw.
 *
 * A player who has never opened the notes gets everything flagged, which is
 * the right call for this family: everyone playing today installed before this
 * page existed, and every one of them should see the badge once.
 */
export function unseenReleases(lastSeen: string | null): readonly Release[] {
  if (!lastSeen) return RELEASES;
  return RELEASES.filter((r) => compareVersions(r.version, lastSeen) > 0);
}
