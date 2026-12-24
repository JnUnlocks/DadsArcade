/**
 * The question packs the game comes with.
 *
 * One question a line: the question, then its answers from most to least
 * popular, each ending in its points. "Hugs / Kisses" is one answer said two
 * ways. The points are ours, not a real survey, so nothing on screen may
 * claim that anybody was asked.
 *
 * ADD NEW QUESTIONS TO THE END OF A PACK, and never reorder one. A question's
 * place in its pack is its id, and a host's answer sheet link carries ids.
 *
 * US spelling throughout, and nothing you'd mind a six-year-old reading out.
 */

export interface BuiltInText {
  readonly id: string;
  readonly name: string;
  readonly emoji: string;
  readonly lines: string;
}

export const BUILT_IN_TEXT: readonly BuiltInText[] = [
  {
    id: "holiday",
    name: "Holiday Party",
    emoji: "🎄",
    lines: `
Name something people hang on a Christmas tree. | Ornaments 36 | Lights 27 | Tinsel / Garland 14 | Candy canes 10 | A star or angel 8 | Popcorn string 5
Name something you might leave out for Santa. | Cookies 45 | Milk 28 | A letter / Note 11 | Carrots for reindeer 9 | Hot cocoa 4 | A stocking 3
Name a gift Dad gets every single year. | Socks 30 | A tie 22 | Tools 17 | A mug 12 | Pajamas / Slippers 10 | A gift card 6
Name something families argue about over the holidays. | Politics 26 | Food / Cooking 21 | Whose house to visit 18 | Money / Gifts 14 | What to watch 10 | Board games 7
Besides Rudolph, name one of Santa's reindeer. | Dasher 24 | Dancer 19 | Prancer 17 | Blitzen 14 | Comet 10 | Cupid 8 | Vixen 5 | Donner 3
Name something you do in the snow. | Build a snowman 33 | Go sledding 25 | Snowball fight 18 | Ski / Snowboard 11 | Make snow angels 8 | Shovel 5
Name a food you only see around the holidays. | Fruitcake 25 | Eggnog 22 | Gingerbread 19 | Candy canes 14 | Cranberry sauce 10 | Yule log 6
Name a holiday movie everyone has seen. | Home Alone 28 | Elf 24 | The Grinch 19 | Rudolph 11 | A Christmas Story 9 | The Polar Express 6
Name a reason someone wakes up early on Christmas morning. | To open presents 47 | Excited kids 21 | To cook 14 | To see if Santa came 10 | A noisy new toy 5
Name something that gets tangled during the holidays. | Christmas lights 48 | Ribbon 16 | Hair 12 | Garland / Tinsel 11 | Headphones / Cords 7 | Yarn 4
Name something you'd find at the North Pole. | Santa 32 | Elves 23 | Snow / Ice 17 | Reindeer 13 | A toy workshop 9 | Polar bears 6
Name something people say when they get a gift they don't like. | Thank you! 34 | I love it! 26 | You shouldn't have 17 | It's so... interesting 10 | Do you have the receipt? 8 | I already have one 4
`,
  },
  {
    id: "newyear",
    name: "New Year's Eve",
    emoji: "🎆",
    lines: `
Name a New Year's resolution people give up by February. | Go to the gym 38 | Eat healthier 26 | Save money 14 | Less screen time 9 | Read more 7 | Get organized 5
Name something you do at midnight on New Year's Eve. | Kiss / Hug someone 31 | Cheer / Yell 24 | Watch the ball drop 18 | Toast / Drink 13 | Set off fireworks 9 | Go to sleep 4
Name something you count down to. | New Year's 33 | Birthday 20 | Christmas 17 | A vacation 13 | Last day of school 9 | A rocket launch 6
Name something noisy at a New Year's party. | Noisemakers / Horns 32 | Fireworks 25 | Music 16 | People shouting 13 | Kids 8 | Pots and pans 4
Name something people wear on New Year's Eve. | A party hat 29 | Something sparkly 25 | Silly glasses 18 | A fancy dress 13 | A suit or tie 8 | Pajamas 6
Name a reason someone falls asleep before midnight. | They're too old 27 | They're a little kid 24 | Long day / Tired 19 | Ate too much 13 | Bored 9 | Work tomorrow 7
Name something you'd like to do more of next year. | Travel 28 | Exercise 21 | See family 18 | Sleep 14 | Save money 10 | Read 6
Name something you'd like to do less of next year. | Work 25 | Look at my phone 23 | Eat junk food 20 | Worry 14 | Spend money 11 | Chores 5
Name a snack you'd see at a New Year's party. | Chips and dip 34 | Cheese and crackers 20 | Pizza 15 | Pigs in a blanket 13 | Wings 9 | Cookies 6
Name something you throw out when the year is over. | The old calendar 36 | The Christmas tree 24 | Leftovers 15 | Old clothes 11 | Wrapping paper 9
Name something people take a picture of on New Year's Eve. | Fireworks 34 | Friends / Family 26 | Themselves 17 | The countdown clock 11 | The food 7
Name something you wish lasted longer. | Vacation 31 | The weekend 25 | Summer 16 | Phone battery 12 | Dessert 8 | Childhood 5
`,
  },
  {
    id: "home",
    name: "Around the House",
    emoji: "🏠",
    lines: `
Name something people are always losing at home. | Keys 34 | The remote 24 | Phone 18 | Socks 11 | Glasses 8 | Wallet 4
Name a chore kids try to get out of. | Dishes 29 | Cleaning their room 25 | Taking out the trash 18 | Laundry 11 | Walking the dog 8 | Vacuuming 6
Name something you'd find under a couch cushion. | Coins 37 | Crumbs 23 | The remote 17 | A lost toy 10 | A pen 6 | Hair ties 4
Name something you find in every junk drawer. | Batteries 28 | Pens 21 | Tape 16 | Old keys 13 | Rubber bands 11 | Takeout menus 7
Name something Dad falls asleep in front of. | The TV 55 | The fireplace 14 | The computer 11 | A book 9 | His dinner 6
Name something you hear in the middle of the night. | Snoring 28 | A dog barking 20 | Creaky floor 16 | Rain / Thunder 13 | A siren 9 | The fridge 6 | An owl 4
Name something in the refrigerator that's been there too long. | Leftovers 33 | Milk 21 | Ketchup / Condiments 17 | Lettuce / Veggies 15 | Yogurt 7 | Mystery container 5
Name something people do while they're on the phone. | Walk around 30 | Drive 19 | Cook 16 | Clean 14 | Doodle 11 | Watch TV 8
Name something a parent says every morning. | Wake up! 32 | Hurry up! 26 | Get dressed 15 | Eat your breakfast 11 | Brush your teeth 9 | Where are your shoes? 6
Name something that takes up the most room in a garage. | A car 38 | Boxes / Junk 24 | Tools 14 | Bikes 11 | Lawn mower 8 | Extra fridge 4
Name something you turn off before bed. | Lights 44 | TV 27 | Phone 13 | Heat / AC 8 | The oven 5
Name something the dog gets blamed for. | A bad smell 36 | A mess on the floor 22 | Missing food 17 | Chewed shoes 12 | Missing homework 9
`,
  },
  {
    id: "food",
    name: "Food and Drinks",
    emoji: "🍕",
    lines: `
Name a popular pizza topping. | Pepperoni 41 | Cheese 17 | Mushrooms 13 | Sausage 12 | Pineapple 8 | Olives 5 | Peppers 4
Name something people put on a hot dog. | Ketchup 31 | Mustard 28 | Relish 14 | Onions 11 | Chili 9 | Cheese 5
Name a food that's messy to eat. | Spaghetti 25 | Ribs 21 | Tacos 18 | Wings 14 | Ice cream cone 11 | Sloppy joe 8
Name something you eat with your hands. | Pizza 28 | Burger 22 | Fries 15 | Chicken / Wings 13 | Sandwich 11 | Chips 8
Name something you'd order at the movies. | Popcorn 48 | Soda 21 | Candy 16 | Nachos 8 | Hot dog 4
Name a vegetable kids won't eat. | Broccoli 33 | Brussels sprouts 24 | Spinach 14 | Peas 11 | Asparagus 9 | Cauliflower 6
Name a flavor of ice cream. | Vanilla 28 | Chocolate 27 | Strawberry 14 | Cookies and cream 11 | Mint chip 10 | Cookie dough 7
Name something you dip in ketchup. | French fries 46 | Chicken nuggets 21 | Hot dog / Corn dog 13 | Onion rings 8 | Eggs 6 | Grilled cheese 3
Name a food you'd bring to a cookout. | Hot dogs 24 | Burgers 23 | Potato salad 18 | Chips 13 | Watermelon 10 | Corn 7
Name a breakfast food that's also good for dinner. | Pancakes 32 | Eggs 26 | Bacon 16 | Waffles 12 | Cereal 9 | French toast 4
Name something people put in their coffee. | Milk / Cream 40 | Sugar 31 | Flavored syrup 11 | Whipped cream 7 | Ice 6 | Cinnamon 3
Name something that's better the next day. | Pizza 33 | Chili / Soup 23 | Lasagna / Pasta 16 | Thanksgiving turkey 13 | Chinese food 9
`,
  },
  {
    id: "movies",
    name: "Movies and TV",
    emoji: "🎬",
    lines: `
Name a movie superhero. | Spider-Man 27 | Batman 23 | Superman 19 | Iron Man 11 | Wonder Woman 9 | Black Panther 6 | Hulk 4
Name a Disney princess. | Cinderella 24 | Ariel 19 | Belle 15 | Snow White 14 | Moana 9 | Rapunzel 8 | Jasmine 6 | Mulan 4
Name something people do at the movies that drives you crazy. | Talk 35 | Use their phone 28 | Kick your seat 14 | Chew loudly 10 | Crying baby 7 | Arrive late 5
Name something you'd see in a scary movie. | Ghost 23 | Blood 19 | Haunted house 17 | Monster 14 | Clown 11 | Creepy doll 9 | Zombies 6
Name a movie that makes people cry. | Titanic 27 | Bambi 18 | The Lion King 17 | Up 14 | Old Yeller 10 | Toy Story 3 9
Name something every spy in the movies has. | Gadgets 28 | A fast car 22 | A disguise 17 | A gun 12 | A nice suit 11 | A code name 7
Name a famous movie robot or droid. | R2-D2 29 | WALL-E 23 | C-3PO 17 | The Terminator 13 | Optimus Prime 9 | BB-8 5
Name something a cowboy has in every Western. | A horse 34 | A hat 29 | A gun 14 | Boots 10 | A lasso 8 | A bandana 3
Name a cartoon animal. | Mickey Mouse 28 | Bugs Bunny 20 | Scooby-Doo 17 | Bluey 12 | Tom or Jerry 11 | Garfield 7
Name something you need for movie night at home. | Popcorn 37 | A blanket 20 | A TV 17 | Snacks / Candy 11 | A comfy couch 8 | The remote 5
Name a place where superheroes hang out. | A cave 24 | On a rooftop 22 | Headquarters 18 | The city 14 | Outer space 11 | A mansion 7
Name a kind of show Grandma never misses. | Game show 31 | Soap opera 24 | The news 17 | Cooking show 12 | Baking contest 9 | Detective show 5
`,
  },
  {
    id: "kids",
    name: "Kids and School",
    emoji: "🎒",
    lines: `
Name something you find in a backpack. | Books 29 | Pencils 21 | Homework 17 | Lunch 14 | Folder / Notebook 10 | Water bottle 7
Name a reason kids say they can't do their homework. | The dog ate it 30 | I forgot it 23 | I'm sick 15 | It's too hard 13 | I lost it 10 | No internet 6
Name a favorite thing to do at recess. | Play tag 27 | Swings 21 | Kickball 16 | Slide / Climb 14 | Talk with friends 11 | Basketball 8
Name an animal you'd see at the zoo. | Lion 24 | Elephant 21 | Giraffe 17 | Monkey 14 | Tiger 10 | Bear 7 | Penguin 5
Name something with wheels. | Car 30 | Bike 24 | Skateboard 14 | Truck / Bus 12 | Scooter 9 | Wagon 6 | Shopping cart 3
Name something you'd ask for as a birthday present. | A toy 27 | Video game 23 | Money 16 | A bike 12 | A phone 11 | A pet 8
Name something that's yellow. | The sun 31 | Banana 27 | School bus 16 | Lemon 10 | A duckling 7 | Cheese 5
Name a subject kids study in school. | Math 35 | Reading / English 23 | Science 18 | History 10 | Art 7 | Gym 5
Name something kids collect. | Trading cards 28 | Stuffed animals 20 | Rocks 15 | Stickers 13 | Toy cars 11 | Shells 6 | Coins 4
Name something you'd do if you were invisible. | Prank people 30 | Sneak in somewhere 22 | Spy on people 18 | Take candy / Snacks 14 | Scare someone 11
Name something you're told not to do indoors. | Run 31 | Throw a ball 23 | Yell 20 | Jump on the bed 12 | Ride a bike 6 | Wear muddy shoes 5
Name something a kid might be afraid of. | The dark 33 | Monsters 21 | Spiders / Bugs 15 | Thunder 11 | The doctor / Shots 10 | Clowns 5
`,
  },
  {
    id: "sports",
    name: "Sports and Games",
    emoji: "🏈",
    lines: `
Name a sport you play with a ball. | Basketball 24 | Football 23 | Soccer 19 | Baseball 16 | Tennis 7 | Volleyball 6 | Golf 4
Name a board game every family owns. | Monopoly 36 | Scrabble 17 | Sorry! 13 | Clue 12 | Checkers 10 | Candy Land 7 | Chess 4
Name something fans bring to a football game. | Jersey 24 | Foam finger 20 | Food / Drinks 18 | A sign 15 | Face paint 12 | Blanket 7
Name something you see at a baseball game. | Bats 21 | Hot dogs 20 | Baseball / Glove 18 | Umpire 14 | Peanuts 12 | Mascot 8 | Home run 5
Name a card game. | Go Fish 23 | Poker 21 | Uno 20 | Solitaire 14 | War 10 | Rummy 7
Name a sport in the Winter Olympics. | Skiing 27 | Figure skating 23 | Hockey 18 | Snowboarding 13 | Bobsled 11 | Curling 6
Name something people do when their team loses. | Yell at the TV 32 | Cry 18 | Blame the ref 17 | Turn it off 14 | Eat 10 | Boo 6
Name a reason someone cheats at a board game. | They hate losing 39 | They're losing 22 | It's funny 14 | They're a little kid 12 | They want it to end 9
Name something you need to go camping. | A tent 40 | Sleeping bag 21 | Fire / Matches 14 | Food / S'mores 11 | Flashlight 8 | Bug spray 4
Name something you'd win at a carnival. | Stuffed animal 45 | Goldfish 21 | A ball 11 | Candy 10 | A cheap toy 8
Name a game kids play outside. | Tag 31 | Hide and seek 26 | Hopscotch 13 | Kickball 11 | Jump rope 8 | Capture the flag 7
Name something a coach yells. | Run! / Hustle! 32 | Defense! 20 | Let's go! 17 | Pass it! 12 | Come on, ref! 10 | Time out! 6
`,
  },
  {
    id: "grownups",
    name: "Work and Grown-Ups",
    emoji: "☕",
    lines: `
Name an excuse for being late to work. | Traffic 41 | Overslept 24 | Car trouble 14 | Sick kid 9 | Bad weather 7 | Lost my keys 4
Name something people do in a boring meeting. | Doodle 24 | Check their phone 23 | Daydream 18 | Fall asleep 15 | Snack 9 | Answer email 8
Name something people spend too much money on. | Eating out / Takeout 25 | Clothes / Shoes 21 | Coffee 18 | Cars 13 | Phones / Gadgets 11 | Kids 8
Name something that goes wrong on a road trip. | Flat tire 27 | Getting lost 23 | Traffic 16 | Car sickness 13 | Run out of gas 11 | Arguing 7
Name something you forget to pack for vacation. | Toothbrush 30 | Phone charger 22 | Underwear / Socks 16 | Sunscreen 12 | Swimsuit 10 | Medicine 6
Name something you'd buy first if you won the lottery. | A house 37 | A car 28 | A vacation 14 | A boat 9 | Pay off bills 8
Name a reason to call in sick when you're not sick. | Beach day / Nice weather 24 | Tired 21 | The big game 18 | Job interview 13 | Long weekend 12 | Holiday shopping 7
Name something neighbors complain about. | Loud music 31 | Barking dog 25 | Long grass 14 | Parking 12 | Kids 8 | Trash cans 6
Name something people say they'll fix and never do. | Leaky faucet 27 | Squeaky door 19 | The car 17 | A light / Bulb 14 | The fence 11 | Hole in the wall 7
Name something in a purse. | Wallet 25 | Lipstick / Makeup 20 | Keys 18 | Phone 14 | Tissues 10 | Gum / Mints 8 | Old receipts 4
Name something people lie about. | Their age 32 | Their weight 24 | Money 14 | Being on their way 12 | Being busy 9 | Their height 6
Name a reason people get up in the middle of the night. | Bathroom 43 | Crying baby / Kid 17 | A snack 14 | Glass of water 10 | Strange noise 8 | The dog 5
`,
  },
];
