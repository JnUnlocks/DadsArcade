/**
 * Everything Word Workshop teaches: spelling decks for Build a Word and
 * sentence decks for Fix a Sentence.
 *
 * Every item has a stable id, because a child's queue of words to practice
 * and the check that a round is only counted once are kept by id. Never
 * renumber one that has shipped; retire it and add a new id instead.
 *
 * All second grade for now. Each deck carries its grade, the same as Fact
 * Frenzy's decks, so first- and third-grade decks can be added without
 * changing anything else.
 */

import type { Grade } from "../factfrenzy/decks.ts";
import type { Rng } from "../../core/rng.ts";

// ----- Build a Word -----

export interface SpellWord {
  id: string;
  word: string;
  /** Said after the word so it can't be mistaken for another: "The rug is on the floor." */
  sentence: string;
  /** One pattern, taught: "The first sound, /sh/, takes two letters." */
  hint: string;
  /** Sound-alike words the tray must never be able to spell (tail -> tale). */
  not?: readonly string[];
  /** A recording to play instead of the device's voice, when there is one. */
  audio?: string;
}

/** The shelves of the deck list, in teaching order. */
export const PATTERN_GROUPS = [
  { id: "vowels", title: "Short and long vowels" },
  { id: "digraphs", title: "Digraphs: two letters, one sound" },
  { id: "blends", title: "Blends: two sounds side by side" },
  { id: "teams", title: "Vowel teams: two vowels, one sound" },
  { id: "bossy", title: "Bossy R" },
  { id: "letters", title: "Silent letters, soft c and soft g" },
  { id: "endings", title: "Word endings" },
  { id: "tricky", title: "Tricky words" },
] as const;

export type PatternGroup = (typeof PATTERN_GROUPS)[number]["id"];

export interface SpellDeck {
  id: string;
  grade: Grade;
  title: string;
  /** The pattern as a class word wall writes it: "sh · ch", "a_e". */
  pattern: string;
  /** Which shelf of the deck list it sits on. */
  group: PatternGroup;
  /** A few of its words, for the deck button. */
  sample: string;
  /** Letters a child might reach for by mistake: the two spare tiles come from these. */
  spares: string;
  words: readonly SpellWord[];
}

const w = (word: string, sentence: string, hint: string, not?: string[]): SpellWord => ({
  id: word,
  word,
  sentence,
  hint,
  ...(not ? { not } : {}),
});

const SHORT_A = "The middle sound is short a, like in apple.";
const SHORT_E = "The middle sound is short e, like in egg.";
const SHORT_I = "The middle sound is short i, like in itch.";
const SHORT_O = "The middle sound is short o, like in octopus.";
const SHORT_U = "The middle sound is short u, like in up.";

const quietE = (vowel: string) => `The e at the end is quiet. It makes the ${vowel} say its name.`;
const blend = (a: string, b: string) => `It starts with ${a} and ${b} blended together.`;
const AR = "The a and r work together to say /ar/.";
const OR = "The o and r work together to say /or/.";
const ER = (spelling: string) => `The /er/ sound in this word is spelled ${spelling}.`;
const NG = "It ends with ng, like the end of sing.";
const NK = "It ends with nk, like the end of pink.";
const AI = "Long a in the middle of a word is spelled ai.";
const AY = "Long a at the end of a word is spelled ay.";
const EE = "Long e here is spelled with two e's.";
const EA = "Long e here is spelled ea.";
const OA = "Long o in the middle of a word is spelled oa.";
const OW_O = "Long o at the end here is spelled ow, like in snow.";
const IGH = "Long i here is spelled igh. The g and h are quiet.";
const Y_I = "Long i at the end of a short word is spelled y.";
const OI = "The /oy/ sound in the middle of a word is spelled oi.";
const OY = "The /oy/ sound here is spelled oy, like in toy.";
const OU = "The /ow/ sound here is spelled ou, like in out.";
const OW_OW = "The /ow/ sound here is spelled ow, like in cow.";
const KN = "The k is quiet. kn says /n/.";
const WR = "The w is quiet. wr says /r/.";
const SOFT_C = "A c before e, i or y says /s/.";
const SOFT_G = "A g before e, i or y often says /j/.";
const DGE = "After a short vowel, the /j/ at the end is spelled dge.";
const TCH = "After a short vowel, the /ch/ at the end is spelled tch.";
const LE = "The /ul/ sound at the end is spelled le.";

export const SPELL_DECKS: readonly SpellDeck[] = [
  {
    id: "w2-short",
    grade: "2",
    title: "Short vowels",
    pattern: "a · e · i · o · u",
    group: "vowels",
    sample: "cap, bed, sit, hot, rug",
    spares: "aeiou",
    words: [
      w("cap", "Digit wears a red cap.", SHORT_A),
      w("bed", "I sleep in my bed.", SHORT_E),
      w("sit", "Please sit next to me.", SHORT_I),
      w("hot", "The soup is hot.", SHORT_O),
      w("rug", "The rug is on the floor.", SHORT_U),
      w("map", "We read the map.", SHORT_A),
      w("hen", "The hen laid an egg.", SHORT_E),
      w("mud", "The pig rolled in the mud.", SHORT_U),
      w("pig", "The pig says oink.", SHORT_I),
      w("jet", "The jet flew over us.", SHORT_E),
      w("fox", "The fox ran into the woods.", SHORT_O),
      w("bus", "We ride the bus to school.", SHORT_U),
      w("web", "The spider spun a web.", SHORT_E),
      w("lid", "Put the lid on the box.", SHORT_I),
      w("pot", "Soup cooks in a pot.", SHORT_O),
    ],
  },
  {
    id: "w2-shch",
    grade: "2",
    title: "sh and ch",
    pattern: "sh · ch",
    group: "digraphs",
    sample: "ship, fish, chip, lunch",
    spares: "cshtkw",
    words: [
      w("ship", "The ship sailed away.", "The first sound, /sh/, takes two letters."),
      w("shop", "We shop for food.", "The first sound, /sh/, takes two letters."),
      w("shut", "Please shut the door.", "The first sound, /sh/, takes two letters."),
      w("shed", "The rake is in the shed.", "The first sound, /sh/, takes two letters."),
      w("shell", "I found a shell at the beach.", "It starts with /sh/, two letters. It ends with two l's."),
      w("fish", "The fish swims in the tank.", "The last sound, /sh/, takes two letters."),
      w("dish", "Put the dish in the sink.", "The last sound, /sh/, takes two letters."),
      w("cash", "Mom paid with cash.", "The last sound, /sh/, takes two letters."),
      w("chip", "I ate a potato chip.", "The first sound, /ch/, takes two letters."),
      w("chin", "Milk dripped on my chin.", "The first sound, /ch/, takes two letters."),
      w("chat", "Let's chat on the phone.", "The first sound, /ch/, takes two letters."),
      w("chop", "Dad will chop the wood.", "The first sound, /ch/, takes two letters."),
      w("much", "Thank you very much.", "The last sound, /ch/, takes two letters."),
      w("rich", "The king was rich.", "The last sound, /ch/, takes two letters."),
      w("lunch", "We eat lunch at noon.", "The last sound, /ch/, takes two letters. Listen for the n before it."),
    ],
  },
  {
    id: "w2-silente",
    grade: "2",
    title: "Silent e",
    pattern: "a_e · i_e · o_e",
    group: "vowels",
    sample: "cape, kite, home, cube",
    spares: "aeiou",
    words: [
      w("cape", "A cape can flutter behind you.", quietE("a")),
      w("tape", "Fix the page with tape.", quietE("a")),
      w("game", "Let's play a game.", quietE("a")),
      w("cake", "We had cake on my birthday.", quietE("a")),
      w("lake", "We swam in the lake.", quietE("a")),
      w("kite", "My kite flies high.", quietE("i")),
      w("ride", "I ride my bike to the park.", quietE("i")),
      w("bike", "My bike has a bell.", quietE("i")),
      w("five", "I have five toes on each foot.", quietE("i")),
      w("home", "It is time to go home.", quietE("o")),
      w("rope", "Hold on to the rope.", quietE("o")),
      w("nose", "I smell with my nose.", quietE("o")),
      w("bone", "The dog chewed a bone.", quietE("o")),
      w("cube", "An ice cube is cold.", quietE("u")),
      w("mule", "The mule carried the bags.", quietE("u")),
    ],
  },
  {
    id: "w2-thwh",
    grade: "2",
    title: "th and wh",
    pattern: "th · wh",
    group: "digraphs",
    sample: "this, bath, when, whip",
    spares: "ftvwh",
    words: [
      w("thin", "The paper is thin.", "The first sound, /th/, takes two letters."),
      w("then", "First we eat, then we play.", "The first sound, /th/, takes two letters."),
      w("them", "I gave them a snack.", "The first sound, /th/, takes two letters."),
      w("this", "This is my hat.", "The first sound, /th/, takes two letters."),
      w("that", "Look at that bird.", "The first sound, /th/, takes two letters."),
      w("with", "Come with me.", "The last sound, /th/, takes two letters."),
      w("bath", "The dog needs a bath.", "The last sound, /th/, takes two letters."),
      w("math", "I like math class.", "The last sound, /th/, takes two letters."),
      w("path", "Walk on the path.", "The last sound, /th/, takes two letters."),
      w("moth", "A moth flew to the light.", "The last sound, /th/, takes two letters."),
      w("cloth", "Wipe it with a cloth.", "It starts with c and l together. The last sound, /th/, takes two letters."),
      w("when", "When is lunch?", "The first sound, /w/, is spelled wh in this word."),
      w("whip", "We whip the cream.", "The first sound, /w/, is spelled wh in this word."),
      w("whiz", "She is a whiz at puzzles.", "The first sound, /w/, is spelled wh. It ends with z."),
      w("white", "Snow is white.", "It starts with wh. The e at the end makes the i say its name."),
    ],
  },
  {
    id: "w2-ck",
    grade: "2",
    title: "ck at the end",
    pattern: "-ck",
    group: "digraphs",
    sample: "back, duck, rock, truck",
    spares: "aeiouq",
    words: [
      w("back", "I sit in the back seat.", "After a short vowel, the /k/ at the end is spelled ck."),
      w("sock", "I lost my left sock.", "After a short vowel, the /k/ at the end is spelled ck."),
      w("duck", "The duck says quack.", "After a short vowel, the /k/ at the end is spelled ck."),
      w("kick", "Kick the ball to me.", "It starts with k. After a short vowel, the /k/ at the end is spelled ck."),
      w("neck", "A giraffe has a long neck.", "After a short vowel, the /k/ at the end is spelled ck."),
      w("pack", "Pack your bag for school.", "After a short vowel, the /k/ at the end is spelled ck."),
      w("rock", "I sat on a big rock.", "After a short vowel, the /k/ at the end is spelled ck."),
      w("sick", "I stayed home sick.", "After a short vowel, the /k/ at the end is spelled ck."),
      w("lock", "Lock the door.", "After a short vowel, the /k/ at the end is spelled ck."),
      w("luck", "Good luck on your test!", "After a short vowel, the /k/ at the end is spelled ck."),
      w("deck", "We sat out on the deck.", "After a short vowel, the /k/ at the end is spelled ck."),
      w("pick", "Pick a card.", "After a short vowel, the /k/ at the end is spelled ck."),
      w("truck", "The truck is loud.", "It starts with t and r together. The /k/ at the end is spelled ck."),
      w("black", "The cat is black.", "It starts with b and l together. The /k/ at the end is spelled ck."),
      w("clock", "The clock says three.", "It starts with c and l together. The /k/ at the end is spelled ck."),
    ],
  },
  {
    id: "w2-aiay",
    grade: "2",
    title: "Long a: ai and ay",
    pattern: "ai \u00b7 ay",
    group: "teams",
    sample: "rain, train, play, gray",
    spares: "aeiouy",
    words: [
      w("rain", "Rain fell all day.", AI, ["rein"]),
      w("tail", "The dog wags its tail.", AI, ["tale"]),
      w("mail", "A letter came in the mail.", AI, ["male"]),
      w("paint", "We paint a picture.", AI),
      w("snail", "A snail moves very slowly.", AI),
      w("train", "The train goes down the track.", AI),
      w("wait", "Wait for me at the door.", AI),
      w("chain", "The swing hangs on a chain.", AI),
      w("play", "Can you come out to play?", AY),
      w("day", "Today is a sunny day.", AY),
      w("stay", "Stay with me, please.", AY),
      w("tray", "Put the cups on the tray.", AY),
      w("gray", "The sky is gray today.", AY, ["grey"]),
      w("clay", "I made a bowl out of clay.", AY),
      w("spray", "Spray the plants with water.", AY),
    ],
  },
  {
    id: "w2-eeea",
    grade: "2",
    title: "Long e: ee and ea",
    pattern: "ee \u00b7 ea",
    group: "teams",
    sample: "feet, tree, eat, beach",
    spares: "aeiouy",
    words: [
      w("feet", "I have two feet.", EE, ["feat"]),
      w("tree", "A bird is in the tree.", EE),
      w("seed", "Plant the seed in the dirt.", EE),
      w("sleep", "I sleep in a bunk bed.", EE),
      w("green", "Grass is green.", EE),
      w("sheep", "The sheep says baa.", EE),
      w("wheel", "The wheel on my bike is flat.", EE),
      w("eat", "We eat lunch at noon.", EA),
      w("sea", "Fish swim in the sea.", EA, ["see"]),
      w("team", "Our team won the game.", EA, ["teem"]),
      w("leaf", "A red leaf fell down.", EA),
      w("beach", "We dug in the sand at the beach.", EA, ["beech"]),
      w("seat", "Please take a seat.", EA),
      w("clean", "Help me clean the room.", EA),
      w("dream", "I had a funny dream.", EA),
    ],
  },
  {
    id: "w2-oaow",
    grade: "2",
    title: "Long o: oa and ow",
    pattern: "oa \u00b7 ow",
    group: "teams",
    sample: "boat, coat, snow, grow",
    spares: "aeiouw",
    words: [
      w("boat", "The boat floats on the lake.", OA),
      w("road", "Cars drive on the road.", OA, ["rode"]),
      w("coat", "Zip up your coat.", OA),
      w("goat", "The goat ate the grass.", OA),
      w("soap", "Wash your hands with soap.", OA),
      w("toad", "A toad hopped by the pond.", OA),
      w("loaf", "Mom baked a loaf of bread.", OA),
      w("float", "Can a rock float?", OA),
      w("coach", "The coach blew the whistle.", OA),
      w("snow", "We played in the snow.", OW_O),
      w("grow", "Plants grow in the sun.", OW_O),
      w("slow", "A turtle is slow.", OW_O),
      w("show", "Show me your drawing.", OW_O),
      w("bowl", "I ate a bowl of soup.", OW_O),
      w("blow", "Blow out the candles.", OW_O),
    ],
  },
  {
    id: "w2-igh",
    grade: "2",
    title: "Long i: igh and y",
    pattern: "igh \u00b7 y",
    group: "teams",
    sample: "night, light, fly, sky",
    spares: "aeiouy",
    words: [
      w("night", "The moon comes out at night.", IGH),
      w("light", "Turn on the light.", IGH),
      w("right", "Raise your right hand.", IGH),
      w("high", "The kite flew up high.", IGH),
      w("sight", "The ship came into sight.", IGH),
      w("fight", "Brothers should not fight.", IGH),
      w("bright", "The sun is bright.", IGH),
      w("tight", "My shoes are too tight.", IGH),
      w("my", "This is my dog.", Y_I),
      w("fly", "Birds can fly.", Y_I),
      w("sky", "The sky is blue.", Y_I),
      w("cry", "Babies cry when they are hungry.", Y_I),
      w("try", "Try it one more time.", Y_I),
      w("dry", "Dry your hands on the towel.", Y_I),
      w("shy", "The new puppy is shy.", Y_I),
    ],
  },
  {
    id: "w2-oioy",
    grade: "2",
    title: "oi and oy",
    pattern: "oi \u00b7 oy",
    group: "teams",
    sample: "coin, point, boy, toy",
    spares: "aeiouy",
    words: [
      w("oil", "Put oil in the pan.", OI),
      w("boil", "Boil the water for tea.", OI),
      w("coin", "I found a coin on the floor.", OI),
      w("soil", "Seeds grow in soil.", OI),
      w("join", "Come join the game!", OI),
      w("point", "Point to the big tree.", OI),
      w("foil", "Wrap the food in foil.", OI),
      w("spoil", "Milk will spoil if it gets warm.", OI),
      w("noise", "The dog made a loud noise.", OI),
      w("toy", "My best toy is a robot.", OY),
      w("boy", "The boy rode his bike.", OY),
      w("joy", "The puppy jumped for joy.", OY),
      w("enjoy", "I enjoy reading books.", OY),
      w("royal", "The king lives in a royal castle.", OY),
      w("oyster", "An oyster lives in a shell.", OY),
    ],
  },
  {
    id: "w2-ouow",
    grade: "2",
    title: "ou and ow, like in cow",
    pattern: "ou \u00b7 ow",
    group: "teams",
    sample: "out, house, cow, clown",
    spares: "aeiouw",
    words: [
      w("out", "Let the cat out.", OU),
      w("shout", "Do not shout in the library.", OU),
      w("loud", "The music is too loud.", OU),
      w("cloud", "A cloud covered the sun.", OU),
      w("mouth", "Open your mouth wide.", OU),
      w("house", "Our house has a red door.", OU),
      w("round", "A ball is round.", OU),
      w("found", "I found my lost shoe.", OU),
      w("cow", "The cow says moo.", OW_OW),
      w("now", "Let's go now!", OW_OW),
      w("how", "How old are you?", OW_OW),
      w("owl", "The owl hoots at night.", OW_OW),
      w("town", "We live in a small town.", OW_OW),
      w("clown", "The clown has a red nose.", OW_OW),
      w("brown", "The bear is brown.", OW_OW),
    ],
  },
  {
    id: "w2-teams",
    grade: "2",
    title: "Vowel teams mix",
    pattern: "ai · ee · oa · ow",
    group: "teams",
    sample: "rain, play, feet, boat",
    spares: "aeiouwy",
    words: [
      w("rain", "Rain fell all day.", "Long a in the middle is spelled ai.", ["rein"]),
      w("tail", "The dog wags its tail.", "Long a in the middle is spelled ai.", ["tale"]),
      w("mail", "A letter came in the mail.", "Long a in the middle is spelled ai.", ["male"]),
      w("paint", "We paint a picture.", "Long a in the middle is spelled ai."),
      w("play", "Can you come out to play?", "Long a at the end of a word is spelled ay."),
      w("day", "Today is a sunny day.", "Long a at the end of a word is spelled ay."),
      w("feet", "I have two feet.", "Long e here is spelled with two e's.", ["feat"]),
      w("tree", "A bird is in the tree.", "Long e at the end is spelled with two e's."),
      w("seed", "Plant the seed in the dirt.", "Long e here is spelled with two e's."),
      w("leaf", "A red leaf fell down.", "Long e here is spelled ea."),
      w("team", "Our team won the game.", "Long e here is spelled ea.", ["teem"]),
      w("boat", "The boat floats on the lake.", "Long o in the middle is spelled oa."),
      w("road", "Cars drive on the road.", "Long o in the middle is spelled oa.", ["rode"]),
      w("snow", "We played in the snow.", "Long o at the end is spelled ow."),
      w("grow", "Plants grow in the sun.", "Long o at the end is spelled ow."),
    ],
  },
  {
    id: "w2-blends",
    grade: "2",
    title: "Blends",
    pattern: "st · fr · cl",
    group: "blends",
    sample: "stop, frog, clap, swim",
    spares: "aeioulr",
    words: [
      w("stop", "The bus will stop here.", blend("s", "t")),
      w("frog", "The frog sat on a log.", blend("f", "r")),
      w("clap", "Clap your hands to the beat.", blend("c", "l")),
      w("flag", "The flag waves in the wind.", blend("f", "l")),
      w("drum", "I play the drum.", blend("d", "r")),
      w("snap", "Snap your fingers.", blend("s", "n")),
      w("swim", "Fish swim in the pond.", blend("s", "w")),
      w("plan", "We made a plan for the day.", blend("p", "l")),
      w("grab", "Grab your coat.", blend("g", "r")),
      w("step", "Watch your step.", blend("s", "t")),
      w("crab", "A crab walks sideways.", blend("c", "r")),
      w("sled", "We rode the sled down the hill.", blend("s", "l")),
      w("trip", "We took a trip to the zoo.", blend("t", "r")),
      w("spin", "Watch the top spin.", blend("s", "p")),
      w("glad", "I am glad you came.", blend("g", "l")),
    ],
  },
  {
    id: "w2-aror",
    grade: "2",
    title: "ar and or",
    pattern: "ar · or",
    group: "bossy",
    sample: "car, star, corn, fork",
    spares: "aeiouw",
    words: [
      w("car", "Dad washed the car.", AR),
      w("star", "I saw a bright star.", AR),
      w("park", "We play at the park.", AR),
      w("farm", "Cows live on the farm.", AR),
      w("barn", "The horse is in the barn.", AR),
      w("card", "I made Mom a card.", AR),
      w("shark", "A shark has sharp teeth.", "It starts with sh. The a and r say /ar/."),
      w("corn", "We ate corn for dinner.", OR),
      w("fork", "Eat with a fork.", OR),
      w("horn", "The car horn beeped.", OR),
      w("storm", "The storm was loud.", OR),
      w("sport", "Soccer is my favorite sport.", OR),
      w("short", "My hair is short.", "It starts with sh. The o and r say /or/."),
      w("porch", "We sat on the porch.", "The o and r say /or/. It ends with ch."),
      w("north", "Birds fly north in spring.", "The o and r say /or/. It ends with th."),
    ],
  },
  {
    id: "w2-erirur",
    grade: "2",
    title: "er, ir and ur",
    pattern: "er · ir · ur",
    group: "bossy",
    sample: "her, bird, girl, turn",
    spares: "eiuo",
    words: [
      w("her", "I gave her a hug.", ER("er")),
      w("fern", "A fern grows in the shade.", ER("er")),
      w("herd", "A herd of cows ate grass.", ER("er")),
      w("bird", "A bird sang in the tree.", ER("ir")),
      w("girl", "The girl rode her bike.", ER("ir")),
      w("dirt", "The dog dug in the dirt.", ER("ir")),
      w("shirt", "I wore a red shirt.", "It starts with sh. The /er/ sound is spelled ir."),
      w("first", "I was first in line.", ER("ir")),
      w("third", "She came in third.", "It starts with th. The /er/ sound is spelled ir."),
      w("fur", "The cat has soft fur.", ER("ur"), ["fir"]),
      w("burn", "Don't burn the toast.", ER("ur")),
      w("turn", "It is your turn.", ER("ur"), ["tern"]),
      w("hurt", "I hurt my knee.", ER("ur")),
      w("curl", "My hair has a curl.", ER("ur")),
      w("surf", "We watched them surf the waves.", ER("ur"), ["serf"]),
    ],
  },
  {
    id: "w2-ngnk",
    grade: "2",
    title: "ng and nk",
    pattern: "-ng · -nk",
    group: "endings",
    sample: "ring, song, pink, think",
    spares: "aeiou",
    words: [
      w("ring", "The bell will ring.", NG),
      w("sing", "We sing a song.", NG),
      w("king", "The king wore a crown.", NG),
      w("wing", "The bird hurt its wing.", NG),
      w("song", "I like this song.", NG),
      w("long", "A snake is long.", NG),
      w("hang", "Hang your coat up.", NG),
      w("swing", "I go high on the swing.", `It starts with s and w blended. ${NG}`),
      w("sink", "Wash your hands in the sink.", NK),
      w("pink", "My shoes are pink.", NK),
      w("wink", "Can you wink one eye?", NK),
      w("bank", "I put a coin in my bank.", NK),
      w("junk", "The box is full of junk.", NK),
      w("trunk", "An elephant has a trunk.", `It starts with t and r blended. ${NK}`),
      w("think", "I think it will rain.", `It starts with th. ${NK}`),
    ],
  },
  {
    id: "w2-plurals",
    grade: "2",
    title: "Adding s or es",
    pattern: "-s · -es",
    group: "endings",
    sample: "cats, cups, boxes, dishes",
    spares: "eszu",
    words: [
      w("cats", "Two cats sleep on the bed.", "More than one cat: just add s."),
      w("dogs", "The dogs ran in the yard.", "More than one dog: just add s."),
      w("bugs", "Bugs crawl on the leaf.", "More than one bug: just add s."),
      w("hats", "We wore party hats.", "More than one hat: just add s."),
      w("pens", "I have three pens.", "More than one pen: just add s."),
      w("cups", "Put the cups on the table.", "More than one cup: just add s."),
      w("beds", "The beds are made.", "More than one bed: just add s."),
      w("boxes", "We packed the boxes.", "Box ends in x, so we add es."),
      w("foxes", "Two foxes ran past.", "Fox ends in x, so we add es."),
      w("dishes", "I helped wash the dishes.", "Dish ends in sh, so we add es."),
      w("wishes", "Make three wishes.", "Wish ends in sh, so we add es."),
      w("buses", "The buses are yellow.", "Bus ends in s, so we add es."),
      w("bushes", "The ball rolled into the bushes.", "Bush ends in sh, so we add es."),
      w("kisses", "Grandma gave us kisses.", "Kiss ends in s, so we add es."),
      w("inches", "The bug is two inches long.", "Inch ends in ch, so we add es."),
    ],
  },
  {
    id: "w2-dgetch",
    grade: "2",
    title: "-dge and -tch",
    pattern: "-dge \u00b7 -tch",
    group: "endings",
    sample: "badge, bridge, catch, itch",
    spares: "aeiouj",
    words: [
      w("badge", "The police officer has a badge.", DGE),
      w("edge", "Don't sit on the edge of the table.", DGE),
      w("fudge", "We made chocolate fudge.", DGE),
      w("judge", "The judge gave us a ribbon.", DGE),
      w("ledge", "A bird sat on the window ledge.", DGE),
      w("bridge", "We walked over the bridge.", DGE),
      w("hedge", "The ball went over the hedge.", DGE),
      w("catch", "Can you catch the ball?", TCH),
      w("match", "Find the socks that match.", TCH),
      w("patch", "Mom sewed a patch on my jeans.", TCH),
      w("itch", "Bug bites itch.", TCH),
      w("ditch", "The truck got stuck in a ditch.", TCH),
      w("fetch", "My dog likes to fetch sticks.", TCH),
      w("sketch", "I made a sketch of my cat.", TCH),
      w("stitch", "Sew one stitch at a time.", TCH),
    ],
  },
  {
    id: "w2-le",
    grade: "2",
    title: "-le at the end",
    pattern: "-le",
    group: "endings",
    sample: "apple, table, purple, turtle",
    spares: "aiour",
    words: [
      w("apple", "I ate a red apple.", LE),
      w("table", "Set the table for dinner.", LE),
      w("little", "The kitten is little.", LE),
      w("purple", "Grapes can be purple.", LE),
      w("candle", "Light the candle on the cake.", LE),
      w("bubble", "I blew a big bubble.", LE),
      w("puddle", "I jumped in the puddle.", LE),
      w("turtle", "The turtle hides in its shell.", LE),
      w("giggle", "The joke made us giggle.", LE),
      w("circle", "Draw a circle on the page.", LE),
      w("simple", "This puzzle is simple.", LE),
      w("jungle", "Monkeys live in the jungle.", LE),
      w("middle", "Stand in the middle of the line.", LE),
      w("bottle", "Fill your water bottle.", LE),
      w("uncle", "My uncle took us fishing.", LE),
    ],
  },
  {
    id: "w2-knwr",
    grade: "2",
    title: "Silent k and w: kn and wr",
    pattern: "kn \u00b7 wr",
    group: "letters",
    sample: "knee, knot, wrap, write",
    spares: "aeioukw",
    words: [
      w("knee", "I fell and scraped my knee.", KN),
      w("knit", "Grandma likes to knit hats.", KN),
      w("knot", "Tie a knot in the rope.", KN),
      w("know", "I know the answer!", KN),
      w("knob", "Turn the knob to open the door.", KN),
      w("knife", "Cut the bread with a knife.", KN),
      w("knock", "Knock on the door.", KN),
      w("kneel", "Kneel down to pet the cat.", KN),
      w("wrap", "Wrap the present in paper.", WR),
      w("write", "Write your name on the page.", WR),
      w("wrist", "My watch is on my wrist.", WR),
      w("wreck", "The ship was a wreck.", WR),
      w("wren", "A wren is a little bird.", WR),
      w("wrong", "Oops, I went the wrong way.", WR),
      w("wrote", "I wrote a letter to Grandpa.", WR),
    ],
  },
  {
    id: "w2-softcg",
    grade: "2",
    title: "Soft c and soft g",
    pattern: "ce \u00b7 ci \u00b7 ge",
    group: "letters",
    sample: "ice, city, page, giant",
    spares: "aeiousj",
    words: [
      w("ice", "The pond froze into ice.", SOFT_C),
      w("rice", "We had rice for dinner.", SOFT_C),
      w("nice", "It is nice to share.", SOFT_C),
      w("face", "Wash your face.", SOFT_C),
      w("race", "Let's race to the tree!", SOFT_C),
      w("mice", "Two mice ran under the bed.", SOFT_C),
      w("city", "The city has tall buildings.", SOFT_C),
      w("dance", "We dance to the music.", SOFT_C),
      w("page", "Turn the page.", SOFT_G),
      w("cage", "The bird sings in its cage.", SOFT_G),
      w("huge", "An elephant is huge.", SOFT_G),
      w("gem", "The ring has a red gem.", SOFT_G),
      w("giant", "The giant was very tall.", SOFT_G),
      w("large", "That is a large pizza.", SOFT_G),
      w("stage", "The band played on the stage.", SOFT_G),
    ],
  },
  {
    id: "w2-tricky",
    grade: "2",
    title: "Tricky words",
    pattern: "said · was",
    group: "tricky",
    sample: "said, they, was, does",
    spares: "aeiouh",
    words: [
      w("said", "Mom said yes.", "Tricky word! The middle sound is spelled ai."),
      w("was", "It was a fun day.", "Tricky word! It sounds like wuz, but it's spelled with an a and an s."),
      w("they", "They went to the park.", "Tricky word! It starts with th and ends with ey."),
      w("what", "What is your name?", "Tricky word! It starts with wh, and the middle is an a."),
      w("does", "Does your dog bark?", "Tricky word! It sounds like duz, but it's spelled with oe and s."),
      w("were", "We were at home.", "Tricky word! It ends with a quiet e."),
      w("have", "I have a red bike.", "Tricky word! It ends with a quiet e, but the a stays short."),
      w("give", "Please give me the ball.", "Tricky word! It ends with a quiet e, but the i stays short."),
      w("come", "Come and play with me.", "Tricky word! It ends with a quiet e, and the o sounds like u."),
      w("some", "May I have some milk?", "Tricky word! It ends with a quiet e, and the o sounds like u."),
      w("from", "This card is from me.", "Tricky word! The middle sound is spelled with an o."),
      w("your", "Is this your hat?", "Tricky word! The end is spelled our."),
      w("want", "I want a snack.", "Tricky word! The middle sound is spelled with an a."),
      w("been", "I have been to the beach.", "Tricky word! The middle is spelled with two e's.", ["bean"]),
      w("once", "Once upon a time there was a dragon.", "Tricky word! It starts with o and ends with ce."),
    ],
  },
];

/** The words Digit's first lesson is built on. */
export const TUTORIAL = {
  cap: { word: "cap", say: "Cap. Digit wears a red cap." },
  cape: { word: "cape", say: "Now make cape. A cape can flutter behind you." },
  /** Offered beside the cap's tiles: only e makes cape. */
  spares: ["e", "s", "t"],
  done: "Cap. Cape. The e is quiet. Now the a says its name.",
};

// ----- Fix a Sentence -----

export interface FixItem {
  id: string;
  /**
   * The sentence as the child sees it, one part per tap target. The last part
   * is always its ending mark, "" when the mark is missing, so a missing period
   * is a box to tap.
   */
  parts: readonly string[];
  /** Which part is wrong. */
  at: number;
  /** What it should be. */
  fix: string;
  /** Wrong choices offered beside the fix. */
  others: readonly string[];
  /** Why, read with the fixed sentence: "We use are for more than one dog." */
  why: string;
  /** Where to look, for a hint: "Look at the word after dogs." */
  look: string;
}

export interface FixDeck {
  id: string;
  grade: Grade;
  title: string;
  sample: string;
  items: readonly FixItem[];
}

/** "The dogs is wet ." -> parts; the last word is the ending mark, "_" for none. */
const f = (id: string, sentence: string, at: number, fix: string, others: string[], why: string, look: string): FixItem => {
  const parts = sentence.split(" ");
  if (parts[parts.length - 1] === "_") parts[parts.length - 1] = "";
  return { id, parts, at: at < 0 ? parts.length - 1 : at, fix, others, why, look };
};

const END = "Look at the end of the sentence.";
const START = "Look at the first word.";

/**
 * The spelling deck a shared link names: `?play=word-workshop&deck=aror`
 * (or the full id, `w2-aror`). Anything else is ignored.
 */
export function deckFromLink(value: string | null): string | null {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  return SPELL_DECKS.find((d) => d.id === v || d.id === `w2-${v}`)?.id ?? null;
}

/** The spelling decks shelf by shelf, in the order the groups are taught. */
export function spellDecksByGroup(): SpellDeck[] {
  const order: readonly string[] = PATTERN_GROUPS.map((g) => g.id);
  return [...SPELL_DECKS].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
}

export const FIX_DECKS: readonly FixDeck[] = [
  {
    id: "s2-agree",
    grade: "2",
    title: "One or more",
    sample: "is or are, was or were",
    items: [
      f("dogs-is", "The dogs is wet .", 2, "are", ["am", "be"], "We use are for more than one dog.", "Look at the word after dogs."),
      f("cat-are", "The cat are sleepy .", 2, "is", ["am", "be"], "We use is for one cat.", "Look at the word after cat."),
      f("birds-sings", "The birds sings .", 2, "sing", ["singing", "song"], "One bird sings. More than one bird sing.", "Look at what the birds do."),
      f("shoes-is", "My shoes is muddy .", 2, "are", ["am", "be"], "We use are for more than one shoe.", "Look at the word after shoes."),
      f("ducks-was", "The ducks was in the pond .", 2, "were", ["is", "be"], "We use were for more than one duck.", "Look at the word after ducks."),
      f("sam-were", "Sam were late today .", 1, "was", ["are", "be"], "We use was for one person.", "Look at the word after Sam."),
      f("baby-sleep", "The baby sleep in the crib .", 2, "sleeps", ["sleepy", "sleeping"], "One baby sleeps. We add s for one.", "Look at what the baby does."),
      f("friends-is", "My friends is here .", 2, "are", ["am", "be"], "We use are for more than one friend.", "Look at the word after friends."),
      f("frog-jump", "The frog jump high .", 2, "jumps", ["jumping", "jumper"], "One frog jumps. We add s for one.", "Look at what the frog does."),
      f("kids-plays", "The kids plays tag .", 2, "play", ["playing", "player"], "One kid plays. More than one kid play.", "Look at what the kids do."),
      f("apple-are", "This apple are red .", 2, "is", ["am", "be"], "We use is for one apple.", "Look at the word after apple."),
      f("trees-was", "The trees was tall .", 2, "were", ["is", "be"], "We use were for more than one tree.", "Look at the word after trees."),
      f("mom-dad-is", "Mom and Dad is home .", 3, "are", ["am", "be"], "Mom and Dad are two people, so we use are.", "Look at the word after Dad."),
      f("bus-are", "The bus are late .", 2, "is", ["am", "be"], "We use is for one bus.", "Look at the word after bus."),
      f("cats-sleeps", "Two cats sleeps on the bed .", 2, "sleep", ["sleepy", "sleeping"], "One cat sleeps. Two cats sleep.", "Look at what the cats do."),
    ],
  },
  {
    id: "s2-marks",
    grade: "2",
    title: "Capitals and end marks",
    sample: "We, I, names, ? . !",
    items: [
      f("we-play", "we play .", 0, "We", ["WE", "Wee"], "A sentence starts with a capital letter.", START),
      f("where-hat", "Where is my hat .", -1, "?", ["!", ","], "A question ends with a question mark.", END),
      f("see-frog", "I see a frog _", -1, ".", ["?", ","], "A telling sentence ends with a period.", END),
      f("i-pizza", "i like pizza .", 0, "I", ["me", "my"], "The word I is always a capital letter.", START),
      f("my-dog", "my dog is fluffy .", 0, "My", ["MY", "Mi"], "A sentence starts with a capital letter.", START),
      f("dog-max", "My dog is max .", 3, "Max", ["MAX", "mAx"], "Names start with a capital letter.", "Look for a name."),
      f("help-me", "Can you help me .", -1, "?", ["!", ","], "A question ends with a question mark.", END),
      f("look-out", "Look out _", -1, "!", ["?", ","], "We shout Look out! with strong feeling, so it ends with an exclamation mark.", END),
      f("like-cake", "Do you like cake .", -1, "?", ["!", ","], "A question ends with a question mark.", END),
      f("sun-hot", "the sun is hot .", 0, "The", ["THE", "Tha"], "A sentence starts with a capital letter.", START),
      f("live-ohio", "We live in ohio .", 3, "Ohio", ["OHIO", "oHio"], "Names of places start with a capital letter.", "Look for the name of a place."),
      f("what-time", "What time is it _", -1, "?", [".", ","], "A question ends with a question mark.", END),
      f("red-ball", "I have a red ball _", -1, ".", ["?", ","], "A telling sentence ends with a period.", END),
      f("sam-cat", "sam has a cat .", 0, "Sam", ["SAM", "sAm"], "Names start with a capital letter. So does a sentence.", START),
      f("how-old", "How old are you .", -1, "?", ["!", ","], "A question ends with a question mark.", END),
    ],
  },
  {
    id: "s2-words",
    grade: "2",
    title: "Word choice",
    sample: "I or me, a or an, has or have",
    items: [
      f("me-swim", "Me like to swim .", 0, "I", ["My", "Mine"], "We use I when we are the one doing something.", START),
      f("to-i", "Give the ball to I .", 4, "me", ["my", "mine"], "After to, we use me.", "Look at the last word."),
      f("a-apple", "I ate a apple .", 2, "an", ["and", "on"], "Apple starts with a vowel sound, so we use an.", "Look at the word before apple."),
      f("an-dog", "I saw an dog .", 2, "a", ["and", "on"], "Dog starts with a consonant sound, so we use a.", "Look at the word before dog."),
      f("she-have", "She have a kite .", 1, "has", ["haves", "having"], "We use has for one person.", "Look at the word after She."),
      f("we-has", "We has two cats .", 1, "have", ["haves", "having"], "We use have with we.", "Look at the word after We."),
      f("him-brother", "Him is my brother .", 0, "He", ["His", "Them"], "We use he, not him, to start a sentence like this.", START),
      f("her-sister", "Her is my sister .", 0, "She", ["Hers", "They"], "We use she, not her, to start a sentence like this.", START),
      f("i-has", "I has a dog .", 1, "have", ["haves", "having"], "We use have with I.", "Look at the word after I."),
      f("a-egg", "Can I have a egg ?", 3, "an", ["and", "on"], "Egg starts with a vowel sound, so we use an.", "Look at the word before egg."),
      f("them-friends", "Them are my friends .", 0, "They", ["Their", "Then"], "We use they, not them, to start a sentence like this.", START),
      f("gave-i", "Mom gave I a hug .", 2, "me", ["my", "mine"], "After gave, we use me.", "Look at the word after gave."),
      f("he-have", "He have a red hat .", 1, "has", ["haves", "having"], "We use has for one person.", "Look at the word after He."),
      f("a-owl", "I saw a owl .", 2, "an", ["and", "on"], "Owl starts with a vowel sound, so we use an.", "Look at the word before owl."),
    ],
  },
  {
    id: "s2-past",
    grade: "2",
    title: "Yesterday",
    sample: "walk or walked, jump or jumped",
    items: [
      f("walk-ed", "Yesterday I walk to school .", 2, "walked", ["walking", "walks"], "It already happened, so we add ed: walked.", "Look at what I did yesterday."),
      f("jump-ed", "Last night we jump on the bed .", 3, "jumped", ["jumping", "jumps"], "It already happened, so we add ed: jumped.", "Look at what we did last night."),
      f("play-ed", "Yesterday Sam play with me .", 2, "played", ["playing", "plays"], "It already happened, so we add ed: played.", "Look at what Sam did."),
      f("help-ed", "Last week Mom help me read .", 3, "helped", ["helping", "helps"], "It already happened, so we add ed: helped.", "Look at what Mom did."),
      f("kick-ed", "Yesterday Ben kick the ball .", 2, "kicked", ["kicking", "kicks"], "It already happened, so we add ed: kicked.", "Look at what Ben did."),
      f("look-ed", "This morning I look for my shoe .", 3, "looked", ["looking", "looks"], "It already happened, so we add ed: looked.", "Look at what I did this morning."),
      f("rain-ed", "It rain all day yesterday .", 1, "rained", ["raining", "rains"], "It already happened, so we add ed: rained.", "Look at the word after It."),
      f("bake-d", "Yesterday Dad bake a cake .", 2, "baked", ["baking", "bakes"], "Bake already ends in e, so we just add d: baked.", "Look at what Dad did."),
      f("go-went", "Yesterday we goed to the park .", 2, "went", ["goes", "going"], "Go is a tricky one. When it already happened, we say went.", "Look at what we did."),
      f("run-ran", "Last night the dog runned away .", 4, "ran", ["runs", "running"], "Run is a tricky one. When it already happened, we say ran.", "Look at what the dog did."),
      f("eat-ate", "This morning I eated toast .", 3, "ate", ["eats", "eating"], "Eat is a tricky one. When it already happened, we say ate.", "Look at what I did."),
      f("see-saw", "Yesterday I seed a deer .", 2, "saw", ["sees", "seeing"], "See is a tricky one. When it already happened, we say saw.", "Look at what I did."),
      f("sit-sat", "Last night we sitted by the fire .", 3, "sat", ["sits", "sitting"], "Sit is a tricky one. When it already happened, we say sat.", "Look at what we did."),
      f("come-came", "Yesterday Grandma comed to visit .", 2, "came", ["comes", "coming"], "Come is a tricky one. When it already happened, we say came.", "Look at what Grandma did."),
    ],
  },
  {
    id: "s2-plural",
    grade: "2",
    title: "More than one",
    sample: "two cats, three boxes",
    items: [
      f("two-cat", "I have two cat .", 3, "cats", ["cat's", "cates"], "Two means more than one, so we add s: cats.", "Look at the word after two."),
      f("three-dog", "Three dog ran by .", 1, "dogs", ["dog's", "doges"], "Three means more than one, so we add s: dogs.", "Look at the word after Three."),
      f("five-book", "I read five book .", 3, "books", ["book's", "bookes"], "Five means more than one, so we add s: books.", "Look at the word after five."),
      f("two-box", "We have two box .", 3, "boxes", ["boxs", "box's"], "Box ends in x, so we add es: boxes.", "Look at the word after two."),
      f("four-dish", "Wash the four dish .", 3, "dishes", ["dishs", "dish's"], "Dish ends in sh, so we add es: dishes.", "Look at the word after four."),
      f("six-bus", "Six bus went by .", 1, "buses", ["buss", "bus's"], "Bus ends in s, so we add es: buses.", "Look at the word after Six."),
      f("many-fox", "We saw many fox in the woods .", 3, "foxes", ["foxs", "fox's"], "Fox ends in x, so we add es: foxes.", "Look at the word after many."),
      f("two-lunch", "Mom packed two lunch .", 3, "lunches", ["lunchs", "lunch's"], "Lunch ends in ch, so we add es: lunches.", "Look at the word after two."),
      f("ten-bug", "There are ten bug on the log .", 3, "bugs", ["bug's", "buges"], "Ten means more than one, so we add s: bugs.", "Look at the word after ten."),
      f("all-hat", "All the hat are red .", 2, "hats", ["hat's", "hates"], "All the hats means more than one, so we add s.", "Look at the word after the."),
      f("two-wish", "I made two wish .", 3, "wishes", ["wishs", "wish's"], "Wish ends in sh, so we add es: wishes.", "Look at the word after two."),
      f("both-shoe", "Put on both shoe .", 3, "shoes", ["shoe's", "shoees"], "Both means two, so we add s: shoes.", "Look at the word after both."),
      f("three-bench", "The park has three bench .", 4, "benches", ["benchs", "bench's"], "Bench ends in ch, so we add es: benches.", "Look at the word after three."),
      f("some-egg", "I ate some egg .", 3, "eggs", ["egg's", "egges"], "Some eggs means more than one, so we add s.", "Look at the word after some."),
    ],
  },
  {
    id: "s2-contractions",
    grade: "2",
    title: "Contractions",
    sample: "can't, don't, it's",
    items: [
      f("cant", "I cant reach the shelf .", 1, "can't", ["cant'", "ca'nt"], "Can't is short for can not. The apostrophe takes the place of the missing letters.", "Look at the word after I."),
      f("dont", "We dont have school today .", 1, "don't", ["dont'", "do'nt"], "Don't is short for do not. The apostrophe takes the place of the o.", "Look at the word after We."),
      f("its", "Its very cold outside .", 0, "It's", ["Its'", "I'ts"], "It's is short for it is. The apostrophe takes the place of the i.", START),
      f("im", "Im six years old .", 0, "I'm", ["Im'", "Ima"], "I'm is short for I am. The apostrophe takes the place of the a.", START),
      f("isnt", "The dog isnt hungry .", 2, "isn't", ["isnt'", "is'nt"], "Isn't is short for is not. The apostrophe takes the place of the o.", "Look at the word after dog."),
      f("didnt", "I didnt see the bus .", 1, "didn't", ["didnt'", "did'nt"], "Didn't is short for did not. The apostrophe takes the place of the o.", "Look at the word after I."),
      f("youre", "Youre my best friend .", 0, "You're", ["Your", "Youre'"], "You're is short for you are. The apostrophe takes the place of the a.", START),
      f("lets", "Lets go to the park !", 0, "Let's", ["Lets'", "Le'ts"], "Let's is short for let us. The apostrophe takes the place of the u.", START),
      f("thats", "Thats my coat .", 0, "That's", ["Thats'", "Tha'ts"], "That's is short for that is. The apostrophe takes the place of the i.", START),
      f("hes", "Hes my little brother .", 0, "He's", ["Hes'", "His"], "He's is short for he is. The apostrophe takes the place of the i.", START),
      f("shes", "Shes reading a book .", 0, "She's", ["Shes'", "Sh'es"], "She's is short for she is. The apostrophe takes the place of the i.", START),
      f("doesnt", "The cat doesnt like baths .", 2, "doesn't", ["doesnt'", "does'nt"], "Doesn't is short for does not. The apostrophe takes the place of the o.", "Look at the word after cat."),
      f("wont", "The door wont open .", 2, "won't", ["wont'", "wo'nt"], "Won't is short for will not. It's a tricky one!", "Look at the word after door."),
      f("arent", "We arent tired yet .", 1, "aren't", ["arent'", "are'nt"], "Aren't is short for are not. The apostrophe takes the place of the o.", "Look at the word after We."),
    ],
  },
];

export function spellDeck(id: string): SpellDeck | undefined {
  return SPELL_DECKS.find((d) => d.id === id);
}

export function fixDeck(id: string): FixDeck | undefined {
  return FIX_DECKS.find((d) => d.id === id);
}

/** The sentence as written, with its mistake: "The dogs is wet." */
export function sentenceText(parts: readonly string[]): string {
  const words = parts.slice(0, -1).join(" ");
  return `${words}${parts[parts.length - 1] ?? ""}`;
}

/** The sentence put right. */
export function fixedParts(item: FixItem): string[] {
  return item.parts.map((p, i) => (i === item.at ? item.fix : p));
}

/** What Digit says for a word: "Rug. The rug is on the floor." */
export function clue(word: SpellWord): string {
  return `${word.word[0]!.toUpperCase()}${word.word.slice(1)}. ${word.sentence}`;
}

// ----- Dealing -----

export interface Tile {
  /** Unique even when two tiles show the same letter. */
  id: string;
  letter: string;
}

/** A shuffled copy. */
export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = rng.int(0, i);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Could these tiles spell `word`? */
function canSpell(letters: readonly string[], word: string): boolean {
  const left = [...letters];
  for (const ch of word) {
    const i = left.indexOf(ch);
    if (i < 0) return false;
    left.splice(i, 1);
  }
  return true;
}

/**
 * The tray for a word: its letters plus two spares a child might reach for,
 * shuffled so it never already reads as the word. A spare is never a letter
 * the word has, and never one that would let the tray spell a sound-alike.
 */
export function trayFor(word: SpellWord, spares: string, rng: Rng): Tile[] {
  const letters = [...word.word];
  let pool = [...new Set(spares)].filter((ch) => !letters.includes(ch));
  if (pool.length < 2) pool = [...new Set("aeioustnrl")].filter((ch) => !letters.includes(ch));
  const choices: string[][] = [];
  for (let i = 0; i < pool.length; i += 1) {
    for (let j = i + 1; j < pool.length; j += 1) choices.push([pool[i]!, pool[j]!]);
  }
  const safe = choices.filter((pair) => !(word.not ?? []).some((other) => other.length === word.word.length && canSpell([...letters, ...pair], other)));
  const pair = rng.pick(safe.length ? safe : choices);
  const all = [...letters, ...pair];
  let tiles = all.map((letter, i) => ({ id: `t${i}`, letter }));
  for (let tries = 0; tries < 8; tries += 1) {
    tiles = shuffle(rng, tiles);
    if (tiles.slice(0, letters.length).map((t) => t.letter).join("") !== word.word) break;
  }
  return tiles;
}

/**
 * Five different items for a round. Items the child needed help with last
 * time come back first (two at most, so a round is never all old trouble).
 * Then items not yet learned, with one already learned mixed in for review
 * while there are any, so a learned word isn't forgotten. Shuffled.
 */
export function deal<T extends { id: string }>(
  items: readonly T[],
  count: number,
  queued: readonly string[],
  rng: Rng,
  learned: ReadonlySet<string> = new Set(),
): T[] {
  const picked: T[] = [];
  for (const id of queued) {
    const item = items.find((x) => x.id === id);
    if (item && !picked.includes(item) && picked.length < 2) picked.push(item);
  }
  const fresh = shuffle(rng, items.filter((x) => !picked.includes(x) && !learned.has(x.id)));
  const review = shuffle(rng, items.filter((x) => !picked.includes(x) && learned.has(x.id)));
  if (fresh.length && review.length && picked.length < count) picked.push(review.shift()!);
  while (picked.length < count && fresh.length) picked.push(fresh.shift()!);
  while (picked.length < count && review.length) picked.push(review.shift()!);
  return shuffle(rng, picked);
}

/**
 * Which letters of a word show its deck's pattern, to light up once it's
 * built: the sh in ship, the a and quiet e in cape. Empty for a deck
 * without one.
 */
export function patternLetters(deckId: string, word: string): number[] {
  const marks = new Set<number>();
  const mark = (re: RegExp) => {
    for (const m of word.matchAll(re)) for (let i = 0; i < m[0].length; i += 1) marks.add(m.index! + i);
  };
  switch (deckId) {
    case "w2-short":
      mark(/[aeiou]/g);
      break;
    case "w2-silente": {
      const m = /([aeiou])[^aeiou]e$/.exec(word);
      if (m) {
        marks.add(m.index);
        marks.add(word.length - 1);
      }
      break;
    }
    case "w2-shch":
      mark(/sh|ch/g);
      break;
    case "w2-thwh":
      mark(/th|wh/g);
      break;
    case "w2-ck":
      mark(/ck/g);
      break;
    case "w2-teams":
      mark(/ai|ay|ee|ea|oa|ow/g);
      break;
    case "w2-blends":
      mark(/^[bcdfgpst][lrw]|^s[nptw]/g);
      break;
    case "w2-aror":
      mark(/ar|or/g);
      break;
    case "w2-erirur":
      mark(/er|ir|ur/g);
      break;
    case "w2-ngnk":
      mark(/ng|nk/g);
      break;
    case "w2-aiay":
      mark(/ai|ay/g);
      break;
    case "w2-eeea":
      mark(/ee|ea/g);
      break;
    case "w2-oaow":
      mark(/oa|ow/g);
      break;
    case "w2-igh":
      mark(/igh|y$/g);
      break;
    case "w2-oioy":
      mark(/oi|oy/g);
      break;
    case "w2-ouow":
      mark(/ou|ow/g);
      break;
    case "w2-knwr":
      mark(/^kn|^wr/g);
      break;
    case "w2-softcg":
      mark(/[cg](?=[eiy])/g);
      break;
    case "w2-dgetch":
      mark(/dge$|tch$/g);
      break;
    case "w2-le":
      mark(/le$/g);
      break;
    case "w2-plurals":
      mark(/(?<=(?:sh|ch|x|s))es$|s$/g);
      break;
  }
  return [...marks].sort((a, b) => a - b);
}

/** The choices for a fix, shuffled. */
export function choicesFor(item: FixItem, rng: Rng): string[] {
  return shuffle(rng, [item.fix, ...item.others]);
}
