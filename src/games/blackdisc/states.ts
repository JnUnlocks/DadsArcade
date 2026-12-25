/**
 * State Facts for Pass the Disc: one deck per state.
 *
 * Each line is "word or phrase | a true fact about it". The fact shows small
 * under the word, so a clue-giver who has never heard of a scrapple breakfast
 * still has something to say. It never uses a word from the phrase itself
 * (words.test.ts checks), because reading it out loud has to be a legal clue.
 *
 * Pennsylvania leans on Philly and on home: the Spring-Ford and Owen J.
 * Roberts side of the Schuylkill. Facts are picked to stay true for years, so
 * no records, rosters, prices or "newest" anything.
 */

import type { DiscCategory } from "./words.ts";

/** The setup screen's State Facts row. It opens the state picker, and isn't a deck itself. */
export const STATE_FACTS = {
  id: "states",
  label: "State Facts",
  emoji: "🗺️",
  hint: "Pick a state: PA, DE, NJ, MD, TX or CO",
} as const;

function deck(id: string, label: string, emoji: string, hint: string, lines: string): DiscCategory {
  const words: string[] = [];
  const facts: Record<string, string> = {};
  for (const line of lines.trim().split("\n")) {
    const [word = "", fact = ""] = line.split("|").map((part) => part.trim());
    words.push(word);
    facts[word] = fact;
  }
  return { id, label, emoji, hint, words, facts };
}

export const STATES: readonly DiscCategory[] = [
  deck("state-pa", "Pennsylvania", "🔔", "Philly, Spring-Ford, Owen J & more", `
Liberty Bell | Famous for its big crack
Independence Hall | Where the Declaration was signed in 1776
Philly cheesesteak | Order it "wit" or "witout" onions
Soft pretzel | Twisted, salty, and best with mustard
Rocky Steps | 72 of them, outside the Art Museum
Rocky Balboa | Movie boxer with a statue in the city
Gritty | Fuzzy orange hockey mascot with googly eyes
Phillie Phanatic | Big green mascot who rides a four-wheeler
Philadelphia Eagles | "Fly" is the first word of their song
Swoop | The football team's bird mascot
Philadelphia Flyers | They play hockey in orange and black
Philadelphia 76ers | Basketball team named for a famous year
Citizens Bank Park | Where the Phillies play
Lincoln Financial Field | Fans call it "The Linc"
Philadelphia Union | The pro soccer team, based in Chester
Broad Street Run | A ten-mile race down one long road
Mummers Parade | Feathers, sequins and strutting on New Year's Day
Reading Terminal Market | Indoor food stalls under an old train station
Italian Market | Outdoor food stands on South 9th Street
Benjamin Franklin | He flew a kite and printed newspapers
Betsy Ross | Said to have sewn the first American flag
William Penn | His statue stands on top of City Hall
City Hall | Its tower was the tallest thing in Philly for years
Boathouse Row | Rowing clubs all lit up along the river
Schuylkill River | Hard to spell, and it runs past Pottstown
Delaware River | Washington crossed it on Christmas night
Philadelphia Zoo | Called America's first one
Franklin Institute | Walk through a giant heart here
Please Touch Museum | Made for little kids to play in
Love statue | Four red letters with a tilted O
Elfreth's Alley | One of the oldest streets in the country
Eastern State Penitentiary | Old prison that once held Al Capone
Water ice | Say it "wooder" and eat it with a spoon
Tastykake | Butterscotch Krimpets come from here
Wawa | Hoagies, coffee and a goose on the sign
Hoagie | What other places call a sub
Scrapple | Breakfast meat you slice and fry crisp
Pork roll | Pink breakfast meat, great with egg and cheese
Roast pork sandwich | Sharp provolone and broccoli rabe go on it
Jawn | Philly word that can mean anything
"Yo!" | How Philly says hello
SEPTA | Runs the buses, subways and trains
Schuylkill Expressway | Traffic jams on I-76
Ben Franklin Bridge | Big blue way over to Camden
Kelly Drive | Winding road beside the river, great for bikes
South Street | Funky shops, and a hit song from 1963
Wissahickon | Philly's big wooded park with a creek
Chickie's & Pete's | Home of Crabfries
Will Smith | West Philadelphia, born and raised
Kobe Bryant | He starred at Lower Merion High School
Wilt Chamberlain | He scored 100 points in one game, in Hershey
Philly Special | Trick play where the quarterback caught the touchdown
Spring-Ford | School district named for two river towns
Spring-Ford Rams | Horned mascot, blue and gold colors
Royersford | River town across the bridge from Spring City
Spring City | Small river town facing Royersford
Limerick | Township that shares its name with a funny five-line poem
Limerick cooling towers | You can see their steam for miles
Philadelphia Premium Outlets | Bargain shopping right off 422
Route 422 | The road everybody around here gets stuck on
Owen J. Roberts | School district named for a Supreme Court justice
Owen J. Roberts Wildcats | Growling mascot from Bucktown
Bucktown | Where the Owen J. high school is
Coventry | Name shared by townships north, south and east
Pottstown | Once the home of Mrs. Smith's Pies
Pottstown Carousel | Painted animals that go round by the river
Pottsgrove Falcons | Neighbors with a bird for a mascot
Boyertown Bears | Neighbors with a furry mascot
Phoenixville | Steel town that throws a fiery bird festival
Blobfest | Crowds run screaming out of the Colonial Theatre
Colonial Theatre | The Blob oozed into this Phoenixville movie house
Firebird Festival | Phoenixville builds a giant wooden one in December
Perkiomen Valley Vikings | Rivals with horned helmets
Perkiomen Creek | Good for tubing, with a trail beside it
Collegeville | Ursinus is here, so the name fits
Ursinus College | Its teams are the Bears, in Collegeville
Valley Forge | Washington's army shivered here one winter
King of Prussia Mall | One of the biggest places to shop in the country
French Creek State Park | Two lakes, camping and cabins near Elverson
Hopewell Furnace | Workers made iron stoves here long ago
St. Peter's Village | Climb big creek boulders, then get a treat
Schuylkill River Trail | Bike it from Philly past Valley Forge
Spring Mountain | Small local ski hill near Schwenksville
Friday night football | Bleachers, marching band, Rams or Wildcats
Marching band | Halftime at every local high school game
Snow day off school | Everyone hopes for that early morning call
Linfield | Little river village in Limerick Township
Kimberton | Village with a fair run by its fire company
Hershey | Its street lights are shaped like chocolate Kisses
Hersheypark | Roller coasters in Chocolate Town
Hershey's Kiss | Little chocolate drop with a paper flag
Lancaster | The heart of farm country
Amish buggy | A horse pulls it and lamps light it
Shoofly pie | Sticky molasses dessert
Whoopie pie | Two soft cakes with cream in the middle
Gettysburg | Lincoln gave a short, famous speech here
Harrisburg | The capital
Pittsburgh | Steel City, where three rivers meet
Pittsburgh Steelers | Football team that waves Terrible Towels
Terrible Towel | Yellow cloth fans twirl at football games
Primanti sandwich | The fries and slaw go inside
Heinz ketchup | It says 57 varieties on the bottle
Mister Rogers | He put on a sweater in his Neighborhood
Punxsutawney Phil | Furry weather forecaster who looks for his shadow
Groundhog Day | February 2, at Gobbler's Knob
Penn State | "We are..." shouts the crowd
Nittany Lion | Mascot in State College who wears a scarf
Happy Valley | Nickname for the area around State College
Little League World Series | Kids play for the title in Williamsport
Crayola crayons | Made in Easton, in a big box of 64
Slinky | It walks down stairs, and was invented by accident
Pocono Mountains | Waterparks, skiing and cabins
Jim Thorpe | Mountain town named for an Olympic champion
Lehigh Valley | Allentown, Bethlehem and Easton
Dorney Park | Coasters and water slides in Allentown
Knoebels | Free-to-enter amusement park in the woods
Sesame Place | Theme park where you can hug Elmo
Longwood Gardens | Fountains, flowers and Christmas lights in Kennett Square
Mushroom capital | Kennett Square grows more than anywhere else
Pennsylvania Turnpike | Toll road with tunnels through mountains
Lake Erie | The state's only Great one
Presque Isle | Sandy beaches up in the northwest corner
Utz potato chips | Snack bag with a girl on it, from Hanover
Hanover pretzels | Snyder's makes the hard ones here
Fallingwater | Frank Lloyd Wright house built over a stream
Keystone State | Nickname, after the stone that holds up an arch
Ruffed grouse | The official bird
White-tailed deer | The official animal
Mountain laurel | The official flower, pink and white
Firefly | The official insect, and it glows
Hemlock | The official tree, an evergreen
Centralia | Coal has burned under this town since 1962
Coal miner | Worked underground with a lamp on the hat
Oil well | The first famous one was drilled in Titusville
Conestoga wagon | Covered, horse-drawn, named for a Lancaster valley
Pennsylvania Dutch | They're really German
Hex sign | Colorful round star painted on a barn
Covered bridge | Wooden roof over a creek crossing
Sheetz | Gas station with made-to-order food out west
Washington Crossing | Where boats went over the icy river in 1776
Penn's Woods | What the name of the state means
Second state | It joined just after Delaware
Declaration of Independence | Signed in Philly by 56 men
Constitution | "We the People," written in Philly in 1787
Peeps | Marshmallow chicks made in Bethlehem
Pierogi | Potato-stuffed dumplings that race at Pirates games
Birch beer | Fizzy red or brown drink, a cousin of root soda
Potato roll | Martin's makes these soft golden buns
Philly accent | "Wooder" and "Iggles" give it away
Whitetail hunting season | Many schools close the Monday after Thanksgiving for it
The Office | TV comedy about a paper company in Scranton
Scranton | The Electric City
Taylor Swift | She grew up in Berks County
Reading | City with a pagoda on the hill, said like "redding"
`),
  deck("state-de", "Delaware", "🐔", "Beaches, blue hens & the First State", `
The First State | It signed the Constitution before anyone else
Dover | The capital
Wilmington | The biggest city
Newark | Home of the big university, said "new ark"
Rehoboth Beach | Popular sand-and-surf town with a boardwalk
Dewey Beach | Tiny surf town just south of Rehoboth
Bethany Beach | One of the "Quiet Resorts"
Fenwick Island | Beach town at the Maryland line, with a lighthouse
Lewes | "The First Town in the First State"
Cape Henlopen | State park with dunes and old watchtowers
Cape May-Lewes Ferry | Boat ride across the bay to New Jersey
Funland | Old-time rides on the Rehoboth boardwalk
Boardwalk fries | Thrashers sells them with vinegar, no ketchup
Saltwater taffy | Chewy candy in twisted wax paper
Grotto Pizza | Its cheese and sauce make a swirl
Dolle's | Famous taffy and popcorn by the beach
Blue hen | The official bird
University of Delaware | Its mascot is YoUDee
YoUDee | College mascot with blue feathers
Dover Air Force Base | Giant cargo planes land here
Dover Motor Speedway | NASCAR track called the Monster Mile
Miles the Monster | Huge concrete statue holding a race car
NASCAR race | Loud cars turning left in Dover
Punkin Chunkin | Contest to fling an orange gourd the farthest
No sales tax | The price on the tag is what you pay
Christiana Mall | Busy place to shop tax-free
Three counties | New Castle, Kent and Sussex; no state has fewer
Sussex County | The southern one, full of chicken farms
Kent County | The one in the middle
New Castle County | The northern one
Old New Castle | Colonial town with brick streets by the river
Chicken farm | Sussex County raises millions of these birds
Horseshoe crab | The bay has more of these spawning than anywhere
Peach blossom | The official flower
Peach pie | The official dessert
Strawberries | The official fruit
Ladybug | The official insect
American holly | The official tree, with red berries
Weakfish | The official fish
Milk | The official drink
Gray fox | The official wildlife animal
DuPont | Company that began with gunpowder mills
Nylon | Stretchy fabric invented by DuPont
Teflon | Slippery stuff on frying pans
Kevlar | Super strong fiber in bulletproof vests
Gunpowder | It was made in mills on the Brandywine
Hagley Museum | Old gunpowder mills you can tour
Winterthur | Grand mansion and gardens full of antiques
Nemours | Mansion with French gardens, and a children's hospital
Brandywine Creek | It flows through Wilmington
Brandywine Zoo | Small animal park in Wilmington
Joe Biden | He rode the train home to Wilmington
Amtrak | Commuters take it from Wilmington
Caesar Rodney | He rode all night to vote for independence
Midnight ride | Caesar Rodney made one in 1776
Delaware Memorial Bridge | Twin spans to New Jersey
Twin bridges | Two side-by-side spans over the river
C&D Canal | Ships use it as a shortcut to the Chesapeake
Fort Delaware | Civil War prison on Pea Patch Island
Pea Patch Island | Legend says spilled vegetables started it
Lord De La Warr | The state is named after him
Delaware Bay | Ships sail up it toward Philadelphia
Bombay Hook | Wildlife refuge full of snow geese
Snow geese | Thousands of white birds stop here in fall
Prime Hook | A wildlife refuge near Milton
Indian River Inlet | Tall cable bridge with blue lights at the beach
Lighthouse | It warns ships near the shore
Sand dunes | Stay off, the grass holds them together
Ghost crab | Pale beach critter that runs sideways at night
Surf fishing | Casting a line from the beach
Crab feast | Mallets, newspaper and lots of napkins
Scrapple | RAPA makes this breakfast meat in Bridgeville
Apple Scrapple Festival | Bridgeville celebrates a fruit and a breakfast meat
Slippery dumplings | Flat, soft noodles served with chicken
The Bobbie | Thanksgiving on a roll from Capriotti's
Capriotti's | Sandwich shop that started in Wilmington
Delaware State Fair | Rides and animals in Harrington every July
Harrington | Town that hosts the state fair
Milton | Town that shares its name with a board game company
Rehoboth Bandstand | Free summer concerts by the ocean
Sea Witch Festival | Halloween parade at Rehoboth
Lums Pond | Big freshwater lake with a zip line
Trap Pond | Bald cypress trees grow in the water here
Bald cypress | Swamp tree with knobby knees
Diamond State | Nickname: small but valuable
Small Wonder | Nickname for a tiny but great state
Second smallest state | Only Rhode Island is littler
Mason-Dixon Line | Surveyors drew this famous border
Round border | The top edge is a curve, drawn from a courthouse
Ebright Azimuth | One of the lowest "highest points" in the country
Blue Rocks | Minor league baseball team in Wilmington
Rocky Bluewinkle | Wilmington's moose baseball mascot
Mr. Celery | Green vegetable who runs out when Blue Rocks score
Swedish log cabin | Early settlers brought this kind of house
Kalmar Nyckel | Tall ship copy docked in Wilmington
Bob Marley | The reggae star once lived in Wilmington
Credit card company | Many banks have offices in Wilmington
Headquarters | On paper, over a million businesses have one here
Smyrna | Town on the line between Kent and New Castle
Middletown | Fast-growing place between Dover and Wilmington
Milford | Town split by the Mispillion River
Firefly festival | Big music weekend that was held in Dover's woods
Return Day | After an election, rivals ride together and bury a hatchet
Bury the hatchet | Georgetown politicians really do it
`),
  deck("state-nj", "New Jersey", "🏖️", "Down the shore, diners & the Turnpike", `
Down the shore | How locals say they're going to the beach
Garden State | The nickname on the license plate
Trenton | The capital
Newark | The biggest city
Jersey City | It looks right across the Hudson at Manhattan
Atlantic City | Casinos and a very long boardwalk
Boardwalk | Atlantic City built the first one, in 1870
Monopoly | Its streets are named after Atlantic City's
Lucy the Elephant | Six-story animal building in Margate
Ocean City | Family beach town with a music pier
Wildwood | Huge beaches and piers full of rides
Tram car | "Watch the..." says the voice in Wildwood
Cape May | Victorian houses at the southern tip
Cape May Lighthouse | Climb 199 steps to the top
Cape May diamonds | They're really pebbles of quartz
Sea Isle City | Beach town near Avalon
Long Beach Island | Skinny strip with Barnegat at the top
Barnegat Lighthouse | "Old Barney"
Seaside Heights | Boardwalk town from a loud MTV show
Asbury Park | Bruce Springsteen named his first album for it
Bruce Springsteen | "The Boss"
Bon Jovi | "Livin' on a Prayer" rocker
Frank Sinatra | Ol' Blue Eyes from Hoboken
Hoboken | It hosted an early baseball game in 1846
Queen Latifah | Rapper and actress from Newark
Whitney Houston | Singer from Newark with a huge voice
Shaquille O'Neal | Giant basketball star born in Newark
Jersey Devil | Winged monster said to haunt the Pine Barrens
Pine Barrens | Sandy forest that covers the south
New Jersey Devils | Hockey team named for a monster
MetLife Stadium | The Giants and Jets share it
New York Giants | Football team that really plays in East Rutherford
New York Jets | Green football team that shares a stadium
Turnpike | Toll road with stops named for famous people
Garden State Parkway | "What exit?" is about this road
What exit? | Joke about where you live
Jughandle | Turn right to go left
Full-service gas | You can't pump your own here
Traffic circle | Cars go round and round
Diner | Pancakes at midnight, and a menu like a book
Pork roll, egg and cheese | Breakfast sandwich people argue about
Taylor ham | What North Jersey calls pork roll
Disco fries | Topped with gravy and melted cheese
Saltwater taffy | Chewy candy born in Atlantic City
Italian hot dog | Served with peppers and potatoes in Newark
Jersey tomato | Red, juicy and perfect in August
Sweet corn | Sold at farm stands by the dozen
Blueberry | Hammonton calls itself the capital for these
Cranberry bog | Farmers flood it so the fruit floats
Salem Oak | A tree where early settlers made peace
Campbell's Soup | It started in Camden
M&M's | They were first made in Newark
Band-Aid | A Johnson & Johnson worker thought it up
Thomas Edison | The wizard of Menlo Park
Light bulb | Edison's team got it glowing in Menlo Park
Phonograph | Edison's machine that played sound
Movie studio | Edison built an early one called the Black Maria
Drive-in theater | The first opened near Camden in 1933
Albert Einstein | Genius who lived in Princeton
Princeton University | Ivy League school with a tiger
Rutgers | Its teams are the Scarlet Knights
First college football game | Rutgers beat Princeton in 1869
Six Flags Great Adventure | Coasters and a safari in Jackson
Kingda Ka | It was the tallest roller coaster in the world
Safari | See giraffes in Jackson
Adventure Aquarium | Hippos and sharks in Camden
Battleship New Jersey | A floating museum in Camden
Liberty State Park | Great view of a famous green lady
Statue of Liberty | It's closer to Jersey City than to Manhattan
Ellis Island | Most of it belongs to this state, not New York
George Washington Bridge | Double-decker over the Hudson to New York
Lincoln Tunnel | Drive under the Hudson to New York
Holland Tunnel | Underwater way from Jersey City to New York
Hudson River | Water between here and Manhattan
Delaware Water Gap | A river cut right through the mountain
High Point | Tall monument in the northwest corner
Appalachian Trail | Hikers may meet bears on this stretch
Black bear | They raid trash cans up north
Horseshoe crab | Ancient bay animal with a hard shell and a tail
Horse | The official animal
American goldfinch | The official bird, small and yellow
Violet | The official flower
Honeybee | The official insect
Knobbed whelk | The official seashell
Hadrosaurus | A duck-billed dinosaur dug up in Haddonfield
Battle of Trenton | Surprise attack after Christmas, 1776
Molly Pitcher | She carried water at the Battle of Monmouth
Washington Crossing | A park on each side of the icy river
Morristown | Washington's army had a snowy winter here
Alexander Hamilton | He was shot in a duel in Weehawken
Duel | Hamilton and Burr had one in Weehawken
Paterson Great Falls | Rushing water that powered a mill city
Hindenburg | Giant airship that burned at Lakehurst
War of the Worlds | Radio martians landed in Grover's Mill
Beach tag | You need one to sit on the sand
Boogie board | Ride waves on your belly
Ferris wheel | See the whole boardwalk from the top
Skee-Ball | Boardwalk game invented here, roll for tickets
Funnel cake | Fried swirl with powdered sugar
Seagull | It will steal your fries
Sunscreen | Rub it on before the beach
Sandcastle | Built with buckets, gone by high tide
Lifeguard stand | Tall white chair on the beach
American Dream | Giant mall with an indoor ski slope
Jackie Robinson | He broke in with a minor league game in Jersey City
Miss America | Pageant that began in Atlantic City
`),
  deck("state-md", "Maryland", "🦀", "Crabs, the Bay & Baltimore", `
Blue crab | The official crustacean, it turns red when steamed
Old Bay | Yellow tin of spicy seasoning
Crab cake | Lots of lump meat, not much filler
Crab feast | Brown paper on the table and a mallet
Wooden mallet | Hammer you eat dinner with
Chesapeake Bay | The country's largest estuary
Chesapeake Bay Bridge | Four-mile drive toward the Eastern Shore
Annapolis | The capital, full of sailboats
Naval Academy | Midshipmen study in Annapolis
Midshipman | Student at the Naval Academy
Hat toss | Navy graduates throw them in the air
Baltimore | The biggest city, nicknamed Charm City
Inner Harbor | Ships and shops on Baltimore's waterfront
National Aquarium | Sharks and dolphins on Baltimore's harbor
Fort McHenry | Its big flag inspired a song
Star-Spangled Banner | Francis Scott Key wrote it after a battle
Francis Scott Key | He wrote our national anthem
Baltimore Orioles | Baseball team at Camden Yards
Camden Yards | Baseball park beside an old warehouse
Baltimore Ravens | Football team named for a poem
Edgar Allan Poe | Spooky writer buried in Baltimore
The Raven | "Nevermore," says the bird in the poem
Babe Ruth | Home run king born in Baltimore
Cal Ripken Jr. | He played 2,632 games in a row
Michael Phelps | Swimmer with 23 gold medals
Baltimore oriole | The official bird, orange and black
Black-eyed Susan | The official flower
Jousting | The official sport: knights, horses and lances
Lacrosse | Team sport with sticks and nets, huge here
Diamondback terrapin | The official reptile
Testudo | College turtle whose nose you rub for luck
University of Maryland | Terps play in College Park
Smith Island cake | Dessert with eight or more thin layers
Smith Island | You can only reach it by boat
Skipjack | Old sailboat used to dredge oysters
Oyster | It hides in a shell, and might have a pearl
Chesapeake Bay retriever | The official dog, brown and curly
Calico cat | The official feline: orange, black and white
Milk | The official drink
Maryland flag | Black, gold, red and white, and on everything
Ocean City | Beach town with a three-mile boardwalk
Thrasher's fries | Boardwalk bucket with vinegar, never ketchup
Fisher's Popcorn | Caramel treat from the Ocean City boardwalk
Assateague Island | Beach where wild ponies roam
Wild ponies | They'll steal lunch on the beach
Deep Creek Lake | Boats in summer, skis nearby in winter
Wisp | Ski resort out west
Appalachian Mountains | They cross the skinny western part
Hancock | Near here the state is under two miles wide
Antietam | Bloodiest single day of the Civil War
Clara Barton | Nurse who started the American Red Cross
Harriet Tubman | She led people to freedom on the Underground Railroad
Underground Railroad | Secret route with no trains at all
Frederick Douglass | Born enslaved, he became a great speaker
Thurgood Marshall | First Black Supreme Court justice
Benjamin Banneker | He wrote almanacs and studied the stars
Mason-Dixon Line | The border with Pennsylvania
Washington, D.C. | The land for it came from here
Camp David | Where presidents get away to the mountains
Bethesda | Doctors and scientists work here at NIH
Goddard Space Flight Center | NASA works on telescopes in Greenbelt
Rockville | R.E.M. sang "Don't go back to" this suburb
Silver Spring | Suburb with a shiny metal name
Frederick | Town with church steeples and a creek walk
Hagerstown | Western city called Hub City
Cumberland | Mountain city where the C&O Canal ends
C&O Canal | Mules once pulled boats along it
Great Falls | The Potomac crashes over rocks here
Potomac River | It runs by the nation's capital
Susquehanna River | It feeds the top of the bay
Havre de Grace | Town known for carved duck decoys
Duck decoy | Carved wooden bird that fools other birds
Eastern Shore | Farms and small towns across the bay
Salisbury | Biggest city over on the Eastern Shore
St. Michaels | Pretty harbor town full of boats
Tilghman Island | Fishing village past St. Michaels
Watermen | They catch crabs and oysters for a living
Crab pot | Wire trap dropped in the bay
Preakness | Horse race for the second jewel of the Triple Crown
Pimlico | Baltimore track with a famous May race
Horse racing | Jockeys and photo finishes at Pimlico
B&O Railroad | It's a square on the Monopoly board
Steam locomotive | The Tom Thumb raced a horse and lost
Domino Sugar sign | Glowing red letters over Baltimore's harbor
Under Armour | Sportswear company from Baltimore
"Hon" | Baltimore's friendly word for everybody
Berger cookies | They wear a thick cap of fudge
Snowball | Shaved ice with syrup and marshmallow
Pit beef | Baltimore's charcoal-grilled sandwich
Lake trout | Baltimore fried fish that's neither of those words
Utz chips | Crab-flavored ones are popular here
Row house | Skinny home stuck to its neighbors
Marble steps | Baltimore families scrubbed them white
Johns Hopkins | World-famous hospital in Baltimore
Sailboat race | Annapolis has them on Wednesday nights
Sailing capital | What Annapolis calls itself
Old Line State | Nickname from brave soldiers under Washington
Free State | Another nickname
Lord Baltimore | The colony's founder, Cecil Calvert
Queen Henrietta Maria | The state was named for her
St. Mary's City | The first capital, settled in 1634
Calvert Cliffs | Hunt for shark teeth on this beach
Shark tooth fossil | Found on the sand at Calvert Cliffs
Megalodon | Giant ancient shark whose teeth turn up here
Six Flags America | Coaster park that was in Bowie
Billie Holiday | Jazz singer who grew up in Baltimore
Jim Henson | The Muppets man grew up in Hyattsville
Kermit the Frog | A green statue sits at the state university
`),
  deck("state-tx", "Texas", "🤠", "Cowboys, rockets & everything big", `
Lone Star State | The nickname, from the flag
Everything's bigger | What people brag about here
Austin | The capital, known for live music
Houston | The biggest city, where astronauts train
Dallas | The Cowboys' big city
San Antonio | City with the Alamo and a River Walk
Fort Worth | "Where the West begins"
El Paso | Far western city beside Mexico
The Alamo | "Remember" this old mission
Davy Crockett | Frontiersman in a coonskin cap
Sam Houston | He led the army, then the whole republic
Jim Bowie | Alamo fighter known for a big knife
Its own country | It was one for nearly ten years
River Walk | Restaurants and boats in San Antonio
NASA | Mission Control is in Houston
"Houston, we have a problem" | Famous line from Apollo 13
Astronaut | Training happens at Johnson Space Center
Dallas Cowboys | Football team with a blue star
Cowboys Cheerleaders | Boots, white shorts and high kicks
Houston Astros | Baseball team named for space
Texas Rangers | Baseball team, and famous lawmen
San Antonio Spurs | Basketball team in silver and black
Friday night lights | High school football under the stars
Longhorn | Cattle with very wide headgear
Bevo | The live steer mascot at football games
"Hook 'em" | Hand sign with a pinky and pointer up
Texas A&M | Home of the Aggies
Cowboy hat | It's ten gallons, they say
Cowboy boots | Pointy toes, good for stirrups
Belt buckle | Big, shiny and won at a rodeo
Rodeo | Eight seconds on a bucking bull
Bull riding | Hold on with one hand for eight seconds
Lasso | Rope with a loop
Cattle drive | Moving a herd on the Chisholm Trail
Ranch | The King one is bigger than Rhode Island
Barbecue brisket | Smoked low and slow for hours
Tex-Mex | Fajitas, queso and enchiladas
Chili | The official dish, and don't add beans
Queso | Melted cheese for dipping chips
Breakfast taco | Eggs in a tortilla, big in Austin
Chicken-fried steak | Breaded beef with white gravy
Pecan pie | The official one, nutty and sweet
Kolache | Czech pastry sold at road stops
Dr Pepper | Soda invented in Waco
Whataburger | Orange-striped fast food
Buc-ee's | Giant gas station with a beaver
Beaver Nuggets | Sweet corn puffs from Buc-ee's
Blue Bell | Ice cream from Brenham
Corn dog | The State Fair made it famous
Big Tex | Giant talking cowboy at the fair
State Fair | Dallas throws a huge one every fall
Bluebonnet | The official flower, in fields every spring
Armadillo | Little animal in armor
Northern mockingbird | The official bird, it copies songs
Horned lizard | Spiky reptile that can squirt blood from its eyes
Horned Frogs | TCU's mascot, really a lizard
Rattlesnake | Listen for the shaking tail
Jackrabbit | Long-eared runner of the desert
Roadrunner | Fast bird that chases lizards
Prickly pear cactus | The official plant, spiky with sweet fruit
Tumbleweed | It rolls across the road in the wind
Bats under the bridge | They fly out at sunset in Austin
Congress Avenue Bridge | A million and a half bats live there
Big Bend | National park at a curve in the Rio Grande
Rio Grande | River border with Mexico
Guadalupe Peak | The highest point
The Gulf | Warm water off Galveston
Galveston | Island beach city hit by a 1900 hurricane
South Padre Island | Spring break beach near Mexico
Sea turtle release | Baby ones crawl to the water on Padre Island
Hurricane | Big spinning storm from the Gulf
Tornado | Funnel cloud on the plains
Oil well | Spindletop gushed in 1901
Oil derrick | Tall tower over a drilling hole
Wind turbine | Tall white spinner that makes electricity
Panhandle | The square part at the top
Amarillo | City near ten buried cars
Cadillac Ranch | Ten cars stuck nose-down in the dirt
Route 66 | The old highway crossed the Panhandle
Marfa lights | Mystery glow in the desert night
Palo Duro Canyon | The second largest in the country
Enchanted Rock | Big pink granite dome you can climb
Hill Country | Rolling land and wildflowers near Austin
Tubing the Guadalupe | Float a river in an inner ring
Schlitterbahn | Water park with a German name
Two-step | Country dance: quick, quick, slow, slow
Willie Nelson | Country singer with long braids
Selena | "Bidi Bidi Bom Bom" singer from Corpus Christi
Beyoncé | Superstar singer born in Houston
George Strait | "King of Country"
Buddy Holly | Rock and roller with glasses, from Lubbock
Matthew McConaughey | "Alright, alright, alright"
Austin City Limits | Long-running music show on TV
"Keep Austin Weird" | Slogan on lots of T-shirts
"Don't mess with Texas" | It began as an ad against litter
"Howdy" | Friendly hello
"Y'all" | You, and everybody with you
Six flags | How many different ones have flown here
George Bush | A father and a son with the same name were president
Juneteenth | June 19, 1865, in Galveston
Pecos Bill | Tall-tale cowboy who rode a tornado
Chuck wagon | Rolling kitchen on a cattle drive
Bandana | Cloth around a cowboy's neck
Six-shooter | Old West pistol with a spinning part
Stockyards | Fort Worth walks longhorns through them daily
Magnolia Market | Chip and Joanna Gaines's shop in Waco
Dinosaur Valley | See giant footprints in a riverbed
Toll road | Highway you pay for
Truck | Everybody seems to drive a pickup
Second largest state | Only Alaska is bigger
`),
  deck("state-co", "Colorado", "🏔️", "Mountains, snow & a mile-high city", `
Mile High City | Denver's nickname
Denver | The capital
Rocky Mountains | Tall, snowy and full of elk
Pikes Peak | It inspired "America the Beautiful"
America the Beautiful | Song with purple mountain majesties
Fourteener | A mountain at least that many thousand feet tall
Mount Elbert | The highest peak
Rocky Mountain National Park | Elk, lakes and a very high road
Trail Ridge Road | Drive above the trees to 12,000 feet
Garden of the Gods | Red rock towers in Colorado Springs
Red Rocks | Outdoor concerts between giant stones
Colorado Springs | City below Pikes Peak
Boulder | College town by the Flatirons
Flatirons | Slanted rock slabs over Boulder
University of Colorado | A real buffalo runs at its games
Ralphie | Live buffalo who runs on the football field
Fort Collins | College town of the Rams
Aspen | Fancy ski town, and a tree with gold leaves
Vail | Huge ski resort
Breckenridge | Ski town with an old gold rush main street
Steamboat Springs | "Ski Town, U.S.A."
Telluride | Ski town in a box canyon
Winter Park | Ski area you can reach by train
Ski lift | A chair that carries you up
Snowboarding | Ride sideways down a mountain
Black diamond | A hard ski trail
Bunny hill | Where beginners learn to ski
Powder day | Fresh, deep, fluffy snow
Ski goggles | They keep snow out of your eyes
Hot chocolate | Warm treat in the lodge
Snowshoeing | Walking on top of deep snow
Avalanche | Snow rushing down a mountain
Colorado Avalanche | Hockey team named for sliding snow
Denver Broncos | Football team in orange and blue
John Elway | Quarterback who won two Super Bowls
Thunder | White horse who runs after touchdowns
Peyton Manning | Quarterback who yelled "Omaha!"
Denver Nuggets | Basketball team named for gold
Nikola Jokić | Tall Serbian star who loves horses
Colorado Rockies | Baseball team in purple
Dinger | Purple dinosaur baseball mascot
Coors Field | Home runs fly far in this thin air
Thin air | It makes you huff and puff up high
Altitude sickness | Drink water if the height makes you dizzy
Casa Bonita | Pink restaurant with cliff divers
Blue Mustang | Denver airport's horse with glowing red eyes
Denver airport | Its white roof looks like snowy peaks
Union Station | Denver's grand old train stop
Denver Mint | It makes billions of coins
Penny with a D | That letter shows where it was minted
Gold rush | "Pikes Peak or Bust!"
Gold panning | Swirl a dish of river gravel
Ghost town | Empty since the miners left
Leadville | Very high town with a silver mining past
Silver mine | Tunnels that made Leadville rich
Mesa Verde | Ancient homes tucked in a cliff
Cliff dwelling | House under a rock ledge
Great Sand Dunes | Sled down the tallest ones in North America
Sand sledding | Slide down a dune on a board
Black Canyon | Deep, dark and carved by the Gunnison
Dinosaur National Monument | Fossil land shared with Utah
Stegosaurus | The official fossil, with plates on its back
Dinosaur Ridge | Footprints and bones near Morrison
Colorado River | It starts here and carves the Grand Canyon
White-water rafting | Paddle through splashy rapids
Royal Gorge Bridge | Very high walk over the Arkansas River
Arkansas River | Rafters love it near Buena Vista
Durango train | Steam engine ride to Silverton
Silverton | Old mining town where the steam train goes
Pikes Peak Cog Railway | Toothed wheels pull you to the top
Four Corners | Stand in this many states at once
Continental Divide | Water splits to two oceans here
Eisenhower Tunnel | I-70 goes under the mountains in it
Bighorn sheep | The official animal, with curly headgear
Elk | They bugle in the fall
Moose | Big, with droopy nose and wide antlers
Mountain goat | White climber on steep cliffs
Marmot | Chubby animal that whistles on high rocks
Pika | Tiny round relative of the rabbit
Mountain lion | Big quiet cat, also called a cougar
Black bear | Lock your trash and your car
Prairie dog | It pops up and barks
Lark bunting | The official bird, black and white
Columbine | The official flower, blue and white
Blue spruce | The official tree
Greenback cutthroat trout | The official fish
Painted turtle | The official reptile
Fly fishing | Stand in a stream in rubber waders
Hot springs | Soak in Glenwood, even in the snow
Glenwood Springs | Town with a giant warm pool
Stanley Hotel | Spooky place that inspired The Shining
Estes Park | Town where elk walk down the street
Air Force Academy | Cadets train near Colorado Springs
Cadet Chapel | It has 17 shiny spires
NORAD | It tracks Santa every Christmas Eve
Cheyenne Mountain | A bunker hides deep inside it
Olympic training center | Athletes live and practice in Colorado Springs
Green chile | Spicy sauce poured on a burrito
Denver omelet | Eggs with ham, peppers and onion
Palisade peaches | Sweet August fruit from the western side
Olathe sweet corn | Yellow summer ears from out west
Cheeseburger | A Denver drive-in once claimed the name
Celestial Seasonings | Boulder company with a sleepy bear on the tea
Molly Brown | "Unsinkable" Titanic survivor from Denver
Centennial State | It joined when the country turned 100
Rectangle | The shape on the map, almost
John Denver | "Rocky Mountain High" singer
Camping | Tents, s'mores and stars
Hiking boots | Lace them up for the trail
Mountain biking | Ride a dirt trail with fat tires
Balloon ride | Float over the valley at sunrise
Chinook wind | Warm gust that melts snow fast
Hailstorm | Balls of ice that dent cars
Snow in May | It surprises visitors, not locals
`),
];
