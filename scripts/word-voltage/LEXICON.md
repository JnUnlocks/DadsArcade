# Word Voltage: words, puzzles and assets

What Word Voltage's word lists are made from, under what licence, how they're
filtered, and what they can't do. Kept beside the generator because that's
the only thing that reads them. The phone never gets a dictionary: each
puzzle in the pack carries its own list of accepted bonus words.

## Sources

| List | From | Licence |
| --- | --- | --- |
| Bonus words | ENABLE (Enhanced North American Benchmark Lexicon), as the arcade already ships it in `public/crossword-words.txt` | Public domain. Built by `scripts/build-wordlist.mjs` from `enable1.txt` ([dolph/dictionary](https://github.com/dolph/dictionary)) |
| Target words | Letter Lock's answers (`src/games/letterlock/words.ts`) | Written by hand for this arcade |
| | Mom Mom's Crossword clue bank (`src/games/crossword/clues.ts`) | Written by hand for this arcade |
| | `data/extra-targets.txt`, `data/extra-targets-2.txt`, `data/extra-targets-3.txt`, `data/extra-targets-4.txt` | Written by hand for Word Voltage |
| Deny list | `data/bonus-deny.txt` | Written by hand for Word Voltage |

Nothing was taken from another word game's dictionary, levels or art.

## How the lists are built (`lexicon.ts`)

- **Normalised** to upper-case A-Z, three to seven letters. Anything with an
  apostrophe, hyphen, accent, space or digit is dropped; so are one- and
  two-letter words.
- **Bonus words** are ENABLE (already without the swears and slurs that
  `build-wordlist.mjs` removes) minus everything in `bonus-deny.txt`: more
  slurs and insults, bodies, drinking, smoking and drugs, violence and death,
  and a few others. The deny list is exact words only; each form to block is
  listed.
- **Target words** are the three hand-written lists, minus the deny list, and
  only if ENABLE has them too. That last check is how typos get caught: a
  candidate missing from ENABLE is reported and left out (at the time of
  writing: APRIL, JUNE, ONLINE, RAP, SPICY, WEBSITE). Three clue-bank words are
  left out by the deny list (CIDER, KNIFE, WEED).
- Plurals and past tenses count only where a list spells them out. The
  generator never makes a word by adding S, ED or ING.

At the last build: 9,852 target words (343 three-letter, 1,239 four, 2,124
five, 2,300 six, 2,048 seven, 1,798 eight) and 79,814 bonus words.

## Packs

`pack-v1.json` (v0.29.0, Oct 21, 2026) was built from scratch: 401 puzzles.
`pack-v2.json` (v0.32.0, Oct 24, 2026) is v1 unchanged plus Challenge levels
101-200, with the same word lists: seven-letter wheels, 9 to 12 words, and
four letters or more for every board word from level 141.
`pack-v3.json` (v0.33.0, Oct 25, 2026) is v2 unchanged plus Challenge levels
201-500. Words now run to eight letters, and `extra-targets-2.txt` added
about 740 board words (mostly six to eight letters, and plain plurals and
past tenses), taking the target list to 4,537 and the bonus list to 79,814.
None of the earlier puzzles' bonus lists change: their wheels are seven
letters at most, so no eight-letter word fits them.

`pack-v4.json` (v0.34.0, Oct 25, 2026) is v3 unchanged plus three themes of
20 levels: Halloween, Dad's Garage and Bible Stories. Their words are in
`data/themes/`. Theme words must be in ENABLE and pass the deny list, but
needn't be on the everyday target list; Bible Stories also lists eleven names
(NOAH, MOSES, JOSEPH, JONAH, DAVID, DANIEL, PETER, MARY, EDEN, ADAM, RUTH),
accepted on its levels only. A themed level's bonus list is its wheel's
bonus words plus its theme's words.

## How a puzzle's words are chosen (`generate.ts`)

A base word from the target list gives the wheel its letters. Every target
word the wheel spells is a candidate for the board; the generator places as
many as the level asks for, and every other bonus-lexicon word the wheel
spells becomes that puzzle's bonus list. So a target is always a common word,
a bonus can be any accepted word, and the two lists never overlap. The pack
test (`src/games/wordvoltage/pack.test.ts`) recomputes each bonus list from
the lexicon to check it, which is what makes "7 of 23 found" an honest count.

The wheel's starting order is shuffled so that no reading round the circle,
from any letter and either way, is on the deny list, and reading all the way
round never spells one of the puzzle's own words.

## Review, honestly

Each target list was reviewed when it was written, against the bar stated at
the top of its file; the extra list was written and reviewed by the coding
assistant that built Word Voltage. That is a careful read, not a playtest: no
child has yet played these 400 boards. ENABLE's bonus words haven't been read one by one --
51,000 is too many -- so the deny list is a safety net, not a guarantee, and a
word someone finds unsuitable should be added to `bonus-deny.txt` and the pack
regenerated (as a new pack version once v1 is released).

## Known limits

- ENABLE is a word-game list, not a dictionary of current usage. It has
  obscure words (AAL, ETA, TAE) that will count as bonuses, and lacks some
  modern ones (ONLINE, EMAIL) and all proper names, so a real word can be
  refused. The game says "Try another word", never "that's not a word".
- American spellings only, as in the rest of the arcade.
- Word commonness is judged by hand. For `extra-targets-4.txt` a frequency
  list decided the order words were read in, not which ones got in.

## Assets

Everything Word Voltage shows is made in code, like the rest of the arcade:

- The cabinet marquee is canvas paths (`src/games/wordvoltage/art.ts`).
- The bolt, the icons, the badges and the stars are inline SVG written for
  this game (`art.ts`).
- The title lockup is live text styled in CSS (`wordvoltage.css`); there's no
  logo image. The Dad's Arcade identity on its home screen is the arcade's
  own icon (`public/icon-192.png`) and its own wordmark style.
- Every sound is synthesised by the arcade's audio engine (`src/core/audio.ts`,
  the `volt*` sounds). No audio files.
- Fonts are system fonts (Arial Black / Segoe UI Black for titles, the
  platform's sans-serif for letters and controls). None are bundled.

No generated mock-up image is used anywhere in the game.

`pack-v5.json` (v0.50.0, Nov 2026) is v4 unchanged plus two more themes:
Christmas (25 levels) and Winter Wonderland (20). Challenge levels 501-760
are not in it: they're the first add-on, `challenge-501-760.json`, fetched
only by a player who has finished level 500. For those, `extra-targets-3.txt`
adds about 2,100 plain plurals of words already on the target lists
(CANDLES, PLANETS, TRAINS), read by hand with the odd ones struck (ABLES,
MONEYS, ARMIES, KARAOKES). Eight-letter wheels need their four- and
five-letter plurals to carry a 12- to 14-word board; without them the lists
had about 200 good wheels left, with them over 1,000. `generate.ts` also
keeps HATERS, LIARS and SNARES off new boards (`NOT_ON_NEW_BOARDS`); they
stay on the target list only because released levels use them.

`pack-v6.json` (v0.70.0, Dec 2026) is v5 unchanged plus 365 more days of
Daily Charge, January 29, 2027 to January 28, 2028, at the same difficulty as
the first hundred and with no wheel used before. The word lists are the same.

`challenge-761-1000.json` (v0.73.0, Dec 2026) is the second add-on, fetched
only by a player who has finished level 760. No new pack came with it: v6 is
unchanged. The older lists had run out of good eight-letter wheels (forty
"five letters or more" levels came out eased, the last few with 11 words), so
`extra-targets-4.txt` adds about 3,200 everyday words. Candidates were ENABLE
words not yet on a target list, sorted most-used first with the `wordfreq`
Python package and then picked by hand; none of its data is in the arcade.
Every level was then made at its full spec. The 2,036 different words on the
new boards were read through once, and ten odd ones struck
(`NOT_ON_NEW_BOARDS`).
