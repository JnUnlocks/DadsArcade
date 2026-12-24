/** Emoji Party's puzzles: what the pictures say. US titles and spellings. */

export interface Puzzle {
  readonly emoji: string;
  readonly answer: string;
}
export type PackId = "holiday" | "movies" | "food" | "sayings";
export interface Pack {
  readonly id: PackId;
  readonly name: string;
  readonly puzzles: readonly Puzzle[];
}

const pack = (id: PackId, name: string, rows: readonly (readonly [string, string])[]): Pack => ({
  id,
  name,
  puzzles: rows.map(([emoji, answer]) => ({ emoji, answer })),
});

export const PACKS: readonly Pack[] = [
  pack("holiday", "🎄 Christmas songs & movies", [
    ["🔔🔔🎵", "Jingle Bells"], ["🤫🌙", "Silent Night"], ["🔴👃🦌", "Rudolph the Red-Nosed Reindeer"],
    ["❄️⛄🎩", "Frosty the Snowman"], ["🏠😱👦", "Home Alone"], ["💚😾🎁🏠", "How the Grinch Stole Christmas"],
    ["🚂❄️🎅", "The Polar Express"], ["🥁👦", "The Little Drummer Boy"], ["👀👩💋🎅", "I Saw Mommy Kissing Santa Claus"],
    ["1️⃣2️⃣📅🎄", "The Twelve Days of Christmas"], ["🌎😀", "Joy to the World"], ["🤍🎄💭", "White Christmas"],
    ["🎅🏘️🔜", "Santa Claus Is Coming to Town"], ["❄️❄️❄️🎶", "Let It Snow"], ["🌨️👸⛄", "Frozen"],
    ["💙🎄", "Blue Christmas"], ["🎅👶", "Santa Baby"], ["👵🦌💥", "Grandma Got Run Over by a Reindeer"],
    ["🔔🪨", "Jingle Bell Rock"], ["🧝‍♂️🍝🗽", "Elf"], ["2️⃣🦷🎄", "All I Want for Christmas Is My Two Front Teeth"],
    ["👻👻👻🎄💰", "A Christmas Carol"], ["💀🎃🎄", "The Nightmare Before Christmas"], ["⛵⛵⛵🎄", "I Saw Three Ships"],
  ]),
  pack("movies", "🍿 Family movies", [
    ["🦁👑", "The Lion King"], ["🐠🔍", "Finding Nemo"], ["🧸🤠🚀", "Toy Story"], ["👴🎈🏠", "Up"],
    ["🐀👨‍🍳", "Ratatouille"], ["👸🐸💋", "The Princess and the Frog"], ["🕷️👦", "Spider-Man"], ["🦖🏞️", "Jurassic Park"],
    ["🧜‍♀️🐚🌊", "The Little Mermaid"], ["👠🎃🕛", "Cinderella"], ["🍎😴7️⃣", "Snow White and the Seven Dwarfs"],
    ["👧🐺👹🌹", "Beauty and the Beast"], ["🧞‍♂️🪔🐒", "Aladdin"], ["👽🚲🌕", "E.T."], ["🚗⚡🏁", "Cars"],
    ["🐼🥋", "Kung Fu Panda"], ["🍫🏭🎫", "Charlie and the Chocolate Factory"], ["🤖🌱🚀", "WALL-E"],
    ["🐉🏫👦", "How to Train Your Dragon"], ["👧🌪️🐕👠", "The Wizard of Oz"], ["⚡👓🧙", "Harry Potter"],
    ["🐶1️⃣0️⃣1️⃣", "101 Dalmatians"], ["🌊⛵👧🌺", "Moana"], ["🚢🧊💔", "Titanic"], ["🦇👨", "Batman"],
    ["👨‍👩‍👧‍👦🔴💪", "The Incredibles"], ["🟢👹🫏🧅", "Shrek"], ["😀😢😡🧠", "Inside Out"],
  ]),
  pack("food", "🍔 Food", [
    ["🌽🐶", "Corn dog"], ["🥜🧈", "Peanut butter"], ["🧀🍔", "Cheeseburger"], ["🔥🐶", "Hot dog"], ["🍎🥧", "Apple pie"],
    ["🍌🍞", "Banana bread"], ["🧊🍦", "Ice cream"], ["🍓🍰", "Strawberry shortcake"],
    ["🐟🍟", "Fish and chips"], ["🍝🏐", "Spaghetti and meatballs"], ["🥓🥚", "Bacon and eggs"], ["🍿🧈", "Buttered popcorn"],
    ["🔥🍫☕", "Hot chocolate"], ["🐔🥣🍜", "Chicken noodle soup"], ["🥛🍪", "Milk and cookies"], ["💧🍈", "Watermelon"],
    ["🎂🎉", "Birthday cake"], ["🧄🍞", "Garlic bread"], ["🥔🥣", "Mashed potatoes"], ["🧀🍰", "Cheesecake"],
  ]),
  pack("sayings", "💬 Sayings & things", [
    ["🌧️🐱🐶", "Raining cats and dogs"], ["1️⃣🍰", "A piece of cake"], ["🐦🐦1️⃣🪨", "Kill two birds with one stone"],
    ["🐘🛋️🏠", "The elephant in the room"], ["⏰✈️", "Time flies"], ["💔", "Broken heart"], ["🧊💥", "Break the ice"],
    ["🐝👑", "Queen bee"], ["🌙🚶", "Moonwalk"], ["🔥🚒👨", "Firefighter"], ["🦋🤢", "Butterflies in your stomach"],
    ["🐴🐴⏸️", "Hold your horses"], ["🍎👁️", "The apple of my eye"], ["🌈🍯💰", "Pot of gold at the end of the rainbow"],
    ["🐺🐑👕", "A wolf in sheep's clothing"], ["🛋️🥔", "Couch potato"], ["🐱👅❓", "Cat got your tongue?"],
    ["👂🐛🎵", "Earworm"], ["⭐🐟", "Starfish"], ["🌞🌻", "Sunflower"], ["🍀4️⃣", "Four-leaf clover"], ["❄️⚾🥊", "Snowball fight"],
    ["🐌✉️", "Snail mail"], ["🐷🏦", "Piggy bank"],
  ]),
];

/** "The Polar Express" -> "_ _ _   _ _ _ _ _   ..." with first letters shown. */
export function hintFor(answer: string): string {
  return answer
    .split(" ")
    .map((word) => {
      let first = true;
      return [...word]
        .map((char) => {
          if (!/[A-Za-z0-9]/.test(char)) return char;
          if (!first) return "_";
          first = false;
          return char.toUpperCase();
        })
        .join("\u2009");
    })
    .join("\u2003");
}

/** `count` puzzles, fresh ones first, then the ones seen longest ago. */
export function deal(packs: readonly PackId[], seen: readonly string[], count: number, random: () => number): Puzzle[] {
  const pool = PACKS.filter((entry) => packs.includes(entry.id)).flatMap((entry) => entry.puzzles);
  const mixed = pool.map((puzzle) => ({ puzzle, order: random(), last: seen.lastIndexOf(puzzle.answer) }));
  mixed.sort((a, b) => a.last - b.last || a.order - b.order);
  const dealt = mixed.slice(0, count);
  dealt.sort((a, b) => a.order - b.order);
  return dealt.map((entry) => entry.puzzle);
}
