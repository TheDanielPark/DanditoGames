/* Everything a murder is made of. Phones only send each other numbers, so nothing here may change its place once people play: add at the end.

   WORDS      what the victim can say from beyond. The ones after a room, a weapon and so on are those that fit it: some of them
              are always among the words the victim gets to choose from
   WEAPONS    key: [name, how it kills, words]      (drawn in art.js, as are the other keys)
   HIDES      key: [name, words]
   MOTIVES    [key, short name, what the victim is shown, words]
   PLACES     { name, text, c: [sky, light, wall, floor], out: what stands in front of the sky, rooms: [name, window, props, words] x 6, weapons x 6, hides x 6 } */
const WORDS = `Cold Hot Wet Dry Loud Quiet Sharp Heavy Soft Old Modern Green Red Gold Wood Metal Glass Paper High Low Small Huge Dark Bright Sweet Bitter Dusty Clean Food Drink Music Water Fire Animal Sleep Money Love Family Long Round Outside Hidden Fast Slow Broken Fancy Cheap Funny Smelly Empty Crowded Plants Books Machine Toy Royal Secret Promise Lie Work Travel Winter Summer Night Locked Sticky String Stone Fabric Sport Show Body Past Future Famous Danger Holy Electric Art Friend`.split(' ');

const WEAPONS = {
  candlestick: ['Candlestick', 'hit', 'Gold Fire Heavy Old'], poker: ['Fire poker', 'hit', 'Fire Metal Long Hot'], opener: ['Letter opener', 'stab', 'Paper Sharp Small Work'],
  revolver: ['Revolver', 'shoot', 'Loud Metal Fast Danger'], tea: ['Poisoned tea', 'poison', 'Hot Drink Bitter Wet'], rope: ['Rope', 'choke', 'Long String Quiet Cheap'],
  knife: ['Carving knife', 'stab', 'Food Sharp Metal Family'], icicle: ['Icicle', 'stab', 'Cold Winter Wet Sharp'], skipole: ['Ski pole', 'stab', 'Winter Sport Long Cold'],
  ham: ['Frozen ham', 'hit', 'Food Cold Heavy Funny'], trophy: ['Trophy', 'hit', 'Sport Gold Famous Heavy'], bottle: ['Champagne bottle', 'hit', 'Drink Glass Fancy Broken'],
  anchor: ['Anchor', 'drop', 'Heavy Water Metal Low'], harpoon: ['Harpoon', 'shoot', 'Water Sharp Animal Long'], flare: ['Flare gun', 'shoot', 'Bright Fire Red High'],
  oar: ['Oar', 'hit', 'Wood Water Long Sport'], scarf: ['Silk scarf', 'choke', 'Fabric Soft Fancy Long'], cello: ['Cello string', 'choke', 'Music String Quiet Art'],
  sandbag: ['Falling sandbag', 'drop', 'High Heavy Dusty Fast'], sword: ['A very real prop sword', 'stab', 'Show Long Lie Sharp'], chandelier: ['Falling chandelier', 'drop', 'High Glass Bright Fancy'],
  scissors: ['Scissors', 'stab', 'Sharp Paper Small Work'], hatpin: ['Hatpin', 'stab', 'Small Sharp Fabric Old'], pan: ['Frying pan', 'hit', 'Food Metal Round Hot'],
  truffle: ['Poisoned truffle', 'poison', 'Sweet Food Small Bitter'], mallet: ['Croquet mallet', 'hit', 'Sport Wood Summer Outside'], crossbow: ['Crossbow', 'shoot', 'Old Fast String Wood'],
  dagger: ['Ancient dagger', 'stab', 'Past Gold Sharp Royal'], snake: ['Venomous snake', 'poison', 'Animal Long Danger Quiet'], bust: ['Marble bust', 'drop', 'Stone Heavy Art Famous'],
  bandage: ['Mummy bandages', 'choke', 'Past Fabric Dusty Body'], dart: ['Poison dart', 'shoot', 'Small Fast Quiet Sharp'], golf: ['Golf club', 'hit', 'Sport Long Metal Green'],
  shovel: ['Shovel', 'hit', 'Work Plants Metal Low'], corkscrew: ['Corkscrew', 'stab', 'Drink Small Metal Sharp'], club: ['Juggling club', 'hit', 'Funny Show Toy Wood'],
  cannon: ['Circus cannon', 'shoot', 'Loud Huge Show Fire'], wrench: ['Wrench', 'hit', 'Machine Metal Work Heavy'], hose: ['Air hose', 'choke', 'Machine Long Empty Modern'],
  laser: ['Laser cutter', 'shoot', 'Future Bright Hot Electric'], telescope: ['Brass telescope', 'hit', 'Gold High Night Long'], camera: ['Film camera', 'drop', 'Show Machine Heavy Famous'],
  cable: ['Microphone cable', 'choke', 'Loud Electric Long Show'], icepick: ['Ice pick', 'stab', 'Cold Sharp Drink Small'], coconut: ['Falling coconut', 'drop', 'Food High Round Summer'],
  cocktail: ['Poisoned cocktail', 'poison', 'Drink Summer Glass Sweet'], umbrella: ['Sharpened umbrella', 'stab', 'Wet Fabric Outside Long'], suitcase: ['Heavy suitcase', 'drop', 'Travel Heavy Locked High'],
  typewriter: ['Typewriter', 'drop', 'Books Machine Heavy Loud'], toaster: ['Toaster in the bath', 'shock', 'Electric Water Hot Food'], wire: ['Live wire', 'shock', 'Electric Danger Long Bright'],
  caramel: ['Poisoned caramel', 'poison', 'Sticky Sweet Food Gold'], rollingpin: ['Rolling pin', 'hit', 'Wood Food Round Work'], surfboard: ['Surfboard', 'hit', 'Water Sport Summer Long']
};

const HIDES = {
  vase: ['In a vase', 'Plants Round Fancy Broken'], piano: ['Inside the piano', 'Music Loud Wood Huge'], clock: ['Inside the clock', 'Slow Old Machine Future'], painting: ['Behind a painting', 'Art Fancy Famous Hidden'],
  mattress: ['Under a mattress', 'Sleep Soft Night Low'], cake: ['Inside the cake', 'Sweet Food Sticky Soft'], chimney: ['Up the chimney', 'Fire Hot High Dusty'], flowers: ['In a flower bed', 'Plants Outside Green Low'],
  toilet: ['In the toilet tank', 'Water Smelly Funny Clean'], suitcase: ['In a stranger’s suitcase', 'Travel Lie Locked Friend'], snowman: ['Inside a snowman', 'Cold Winter Outside Funny'], overboard: ['Over the side', 'Water Outside Fast Empty'],
  aquarium: ['In the fish tank', 'Animal Water Glass Wet'], barrel: ['In a wine barrel', 'Drink Wood Round Old'], trash: ['In the trash', 'Smelly Cheap Empty Work'], ice: ['In the ice bucket', 'Cold Drink Wet Small'],
  bear: ['Inside a stuffed bear', 'Animal Toy Soft Huge'], rug: ['Under the rug', 'Fabric Low Dusty Hidden'], laundry: ['In the laundry', 'Clean Fabric Smelly Work'], boot: ['In an old boot', 'Smelly Old Small Body'],
  safe: ['In the safe', 'Locked Money Metal Secret'], tomb: ['In a sarcophagus', 'Past Body Stone Royal'], hatbox: ['In a hat box', 'Round Fancy Fabric Paper'], popcorn: ['In the popcorn machine', 'Food Machine Hot Crowded'],
  slot: ['Inside a slot machine', 'Money Electric Loud Bright'], sand: ['Buried in the sand', 'Dry Summer Hidden Hot'], engine: ['In the engine', 'Machine Hot Fast Loud'], airlock: ['Out of the airlock', 'Empty Future Dark Cold'],
  tree: ['In a hollow tree', 'Wood Plants Animal Outside'], freezer: ['In the freezer', 'Cold Food Locked Winter']
};

const MOTIVES = [
  ['will', 'The will', 'A will, with your name crossed out', 'Money Family Paper Promise'], ['photos', 'Blackmail', 'Photographs you swore you had burned', 'Secret Money Art Lie'],
  ['letter', 'Jealousy', 'A love letter that was never meant for you', 'Love Secret Red Friend'], ['debt', 'A debt', 'A very long list of what you owe', 'Money Promise Long Past'],
  ['notebook', 'A stolen idea', 'The notebook you stole your big idea from', 'Work Books Lie Famous'], ['paper', 'Revenge', 'An old newspaper story about what you did', 'Past Old Paper Danger'],
  ['passport', 'A false name', 'A passport with your face and another name', 'Lie Travel Secret Paper'], ['necklace', 'Stolen jewels', 'The diamonds you said were lost at sea', 'Fancy Bright Money Hidden'],
  ['review', 'A cruel review', 'The one star review you wrote', 'Bitter Cheap Work Show'], ['aces', 'Cheating at cards', 'The fifth ace from your sleeve', 'Lie Show Friend Fast'],
  ['plate', 'The last slice', 'An empty plate. You ate the last slice', 'Sweet Food Empty Funny'], ['diary', 'Knowing too much', 'A diary, open at a page you should not have read', 'Books Secret Night Locked']
];

const W = (s) => s.split(' ');
const PLACES = [
  { name: 'Thornwick Hall', text: 'A country house with more doors than guests', c: ['#17314f', '#f2b04a', '#7c2f2b', '#2a1014'], out: 'manor',
    rooms: [['Library', 'tall', 'shelf globe shelf', 'Books Quiet Paper Dusty'], ['Dining room', 'tall', 'candelabra table clock', 'Food Crowded Fancy Family'], ['Conservatory', 'panes', 'palm plant palm', 'Plants Glass Green Bright'], ['Wine cellar', 'none', 'barrel rack barrel', 'Drink Low Dark Cold'], ['Attic', 'round', 'crates mannequin chest', 'High Dusty Old Empty'], ['Ballroom', 'tall', 'piano chandelier curtain', 'Music Huge Fancy Crowded']],
    weapons: W('candlestick poker opener revolver tea rope'), hides: W('vase piano clock chimney flowers bear') },
  { name: 'The 12:15 to Nowhere', text: 'A sleeper train that stopped in the snow', c: ['#0f2a3a', '#ffc861', '#1f4d45', '#0c1a1c'], out: 'train',
    rooms: [['Dining car', 'wide', 'table lamp table', 'Food Drink Crowded Travel'], ['Sleeping cabin', 'wide', 'bunk luggage', 'Sleep Small Night Soft'], ['Engine room', 'none', 'boiler pipes', 'Hot Machine Loud Fire'], ['Baggage car', 'small', 'luggage crates cage', 'Heavy Empty Locked Dusty'], ['Observation deck', 'panes', 'chair telescope', 'Outside Glass Cold High'], ['Smoking lounge', 'wide', 'sofa bottles lamp', 'Smelly Drink Quiet Fancy']],
    weapons: W('suitcase knife scarf umbrella revolver hatpin'), hides: W('suitcase engine mattress hatbox toilet snowman') },
  { name: 'The Second Wife', text: 'A yacht, a storm and nobody at the wheel', c: ['#0b2345', '#ff8f5a', '#245a7a', '#0a1626'], out: 'yacht',
    rooms: [['Bridge', 'panes', 'wheel console', 'High Work Travel Machine'], ['Sun deck', 'open', 'umbrella chair', 'Summer Hot Outside Dry'], ['Galley', 'porthole', 'stove pots', 'Food Hot Work Smelly'], ['Master cabin', 'porthole', 'bed mirror', 'Sleep Love Fancy Soft'], ['Engine hold', 'none', 'pipes boiler', 'Loud Machine Low Dark'], ['Hot tub', 'open', 'tub bottles', 'Hot Wet Round Friend']],
    weapons: W('anchor harpoon flare oar bottle toaster'), hides: W('overboard aquarium ice engine safe laundry') },
  { name: 'Widowmaker Lodge', text: 'Snowed in with no signal and one last fondue', c: ['#1d2f5c', '#ff9f45', '#6a3b24', '#1a1018'], out: 'lodge',
    rooms: [['Ski room', 'small', 'skis skis', 'Winter Sport Cold Wet'], ['Sauna', 'none', 'bench stove', 'Hot Wood Wet Body'], ['Fireside lounge', 'tall', 'antlers fireplace sofa', 'Fire Soft Quiet Love'], ['Cable car', 'panes', 'bench skis', 'High Travel Glass Danger'], ['Fondue kitchen', 'small', 'pots stove', 'Food Sticky Hot Smelly'], ['Ice cave', 'open', 'icicles snowman', 'Cold Hidden Dark Stone']],
    weapons: W('icicle skipole ham trophy poker icepick'), hides: W('snowman bear chimney boot freezer tree') },
  { name: 'The Grand Opera', text: 'Opening night, and somebody’s last', c: ['#2b0f3a', '#ffcf5c', '#8a1f3d', '#1a0718'], out: 'opera',
    rooms: [['Center stage', 'none', 'curtain spotlight curtain', 'Show Bright Famous Crowded'], ['Orchestra pit', 'none', 'cello stands piano', 'Music Low Loud Work'], ['Royal box', 'none', 'curtain seats', 'Royal High Fancy Gold'], ['Dressing room', 'round', 'mirror mannequin', 'Body Fabric Bright Secret'], ['Prop store', 'small', 'crates statue chest', 'Toy Lie Dusty Cheap'], ['Rafters', 'none', 'ropes spotlight', 'High Danger Dark String']],
    weapons: W('sandbag sword cello chandelier scissors cable'), hides: W('piano hatbox laundry painting rug vase') },
  { name: 'Isla Perdida', text: 'A private island with no way off until Monday', c: ['#123c4a', '#ff7a59', '#1f7a6b', '#0d2622'], out: 'island',
    rooms: [['Beach', 'open', 'palm boat', 'Summer Water Dry Outside'], ['Tiki bar', 'open', 'bottles barrel lamp', 'Drink Funny Wood Sweet'], ['Glass villa', 'panes', 'sofa statue', 'Glass Modern Money Bright'], ['Jungle', 'open', 'palm plant tree', 'Plants Animal Green Danger'], ['Boathouse', 'small', 'boat ropes', 'Wood Water Travel Old'], ['Volcano lookout', 'open', 'telescope rocks', 'Fire High Hot Stone']],
    weapons: W('coconut cocktail surfboard snake harpoon rope'), hides: W('sand tree aquarium ice overboard boot') },
  { name: 'Sugarbone Sweets', text: 'A candy factory with one bitter family', c: ['#3a1046', '#ff9ec4', '#a63a72', '#24092c'], out: 'factory',
    rooms: [['Chocolate vats', 'small', 'vat ladder vat', 'Sweet Hot Sticky Huge'], ['Gumdrop lab', 'round', 'bottles machine', 'Green Work Small Secret'], ['Wrapping line', 'small', 'machine crates', 'Paper Fast Machine Loud'], ['Boss’s office', 'tall', 'desk safe lamp', 'Money Work Quiet Royal'], ['Sugar silo', 'none', 'ladder sacks', 'Dry High Empty Sweet'], ['Tasting room', 'tall', 'table cake', 'Food Body Fancy Friend']],
    weapons: W('truffle caramel rollingpin wrench pan wire'), hides: W('cake freezer engine trash safe laundry') },
  { name: 'Museum of Lost Things', text: 'The night watchman saw nothing. He never does', c: ['#0f2433', '#8fe3c8', '#31505a', '#0c161c'], out: 'museum',
    rooms: [['Dinosaur hall', 'tall', 'dino', 'Animal Huge Past Body'], ['Egyptian tomb', 'none', 'sarcophagus column sarcophagus', 'Stone Holy Past Dark'], ['Armor gallery', 'tall', 'armor column armor', 'Metal Royal Sharp Old'], ['Planetarium', 'dome', 'telescope seats', 'Night Round Future High'], ['Gift shop', 'wide', 'shelf bearprop', 'Cheap Toy Money Modern'], ['Storage vault', 'none', 'crates safe crates', 'Locked Hidden Dusty Secret']],
    weapons: W('dagger bandage bust crossbow telescope dart'), hides: W('tomb painting vase bear toilet safe') },
  { name: 'Dandito’s Casino', text: 'The house always wins. Somebody did not', c: ['#1b0f3d', '#ffd23c', '#7a1455', '#160826'], out: 'casino',
    rooms: [['Slot floor', 'none', 'slots slots', 'Electric Loud Bright Crowded'], ['High roller room', 'none', 'roulette lamp', 'Money Round Fancy Quiet'], ['Counting room', 'none', 'safe desk', 'Money Locked Paper Secret'], ['Showgirl stage', 'none', 'curtain spotlight', 'Show Body Music Famous'], ['Penthouse', 'panes', 'sofa piano', 'High Modern Night Gold'], ['Loading dock', 'small', 'crates sacks', 'Outside Cheap Work Empty']],
    weapons: W('bottle golf revolver cable trophy cocktail'), hides: W('slot safe ice trash painting laundry') },
  { name: 'Hotel Andromeda', text: 'Five stars, no air, and a very long way down', c: ['#050d26', '#7ad7ff', '#33407a', '#070a1a'], out: 'space',
    rooms: [['Airlock', 'porthole', 'suit suit', 'Danger Empty Cold Locked'], ['Zero gravity spa', 'porthole', 'tub plant', 'Clean Soft Water Body'], ['Star lounge', 'panes', 'bottles sofa', 'Drink Night Bright Friend'], ['Robot bay', 'none', 'robot console', 'Machine Metal Future Work'], ['Moon garden', 'dome', 'plant rocks palm', 'Plants Green Slow Stone'], ['Escape pod', 'porthole', 'seats console', 'Small Fast Travel Promise']],
    weapons: W('laser hose wrench wire truffle trophy'), hides: W('airlock engine freezer suitcase toilet aquarium') },
  { name: 'Bloodgood Vineyard', text: 'The best year yet, and the worst weekend', c: ['#32204f', '#ff9a4d', '#70304a', '#1c0d1c'], out: 'vineyard',
    rooms: [['Barrel cellar', 'none', 'barrel barrel barrel', 'Wood Low Cold Round'], ['Grape press', 'small', 'vat machine', 'Machine Red Wet Sticky'], ['Tasting terrace', 'open', 'table umbrella', 'Drink Summer Outside Friend'], ['Chapel', 'arch', 'candelabra seats', 'Holy Quiet Love Promise'], ['Stables', 'small', 'hay lantern', 'Animal Smelly Dry Sport'], ['Rows of vines', 'open', 'vines vines', 'Plants Long Green Work']],
    weapons: W('corkscrew shovel bottle mallet poker scarf'), hides: W('barrel flowers tree boot chimney rug') },
  { name: 'Circus Calamari', text: 'The clowns have stopped laughing', c: ['#102a52', '#ffd34f', '#b5302c', '#170c1e'], out: 'circus',
    rooms: [['Center ring', 'tent', 'drum spotlight', 'Show Round Crowded Loud'], ['Lion cage', 'tent', 'cage hay', 'Animal Danger Smelly Locked'], ['Fortune teller’s tent', 'tent', 'crystal lantern', 'Future Secret Lie Fabric'], ['Trapeze', 'tent', 'ropes ladder', 'High String Danger Sport'], ['Hall of mirrors', 'none', 'mirror mirror mirror', 'Glass Lie Funny Body'], ['Clown car', 'open', 'car balloons', 'Small Funny Travel Toy']],
    weapons: W('club cannon sword snake rope sandbag'), hides: W('popcorn bear hatbox trash laundry boot') },
  { name: 'The Cloudbreaker', text: 'An airship over the ocean, one guest lighter', c: ['#5a2b4f', '#ffbe6b', '#8d5a3a', '#1f1020'], out: 'airship',
    rooms: [['Cockpit', 'panes', 'wheel console', 'High Work Glass Machine'], ['Balloon room', 'none', 'balloonbag ladder', 'Huge Empty Danger Soft'], ['Map room', 'porthole', 'desk globe', 'Travel Paper Old Round'], ['Propeller deck', 'open', 'propeller ropes', 'Loud Fast Outside Metal'], ['Tea salon', 'wide', 'table lamp', 'Drink Hot Fancy Quiet'], ['Mail hold', 'porthole', 'sacks crates', 'Paper Love Locked Dusty']],
    weapons: W('flare wrench tea telescope hatpin typewriter'), hides: W('overboard engine clock suitcase vase rug') },
  { name: 'Saint Mercy Abbey', text: 'The monks took a vow of silence. How convenient', c: ['#1c2747', '#e9d27a', '#4a4560', '#131224'], out: 'abbey',
    rooms: [['Bell tower', 'arch', 'bell ropes', 'High Loud Metal String'], ['Scriptorium', 'arch', 'desk shelf', 'Books Paper Work Slow'], ['Crypt', 'none', 'sarcophagus candelabra', 'Body Dark Stone Cold'], ['Herb garden', 'open', 'plant well', 'Plants Green Outside Bitter'], ['Brewery', 'small', 'vat barrel', 'Drink Funny Smelly Bitter'], ['Confession booth', 'arch', 'booth candelabra', 'Secret Small Holy Lie']],
    weapons: W('candlestick rope bust tea opener shovel'), hides: W('tomb barrel clock flowers boot chimney') },
  { name: 'Studio Nine', text: 'They kept filming. They always keep filming', c: ['#10283a', '#ff6f5e', '#3c5f74', '#0d141c'], out: 'studio',
    rooms: [['Sound stage', 'none', 'cameraprop spotlight', 'Show Bright Quiet Machine'], ['Makeup trailer', 'round', 'mirror chair', 'Body Small Clean Lie'], ['Fake Wild West', 'open', 'cactus wagon', 'Lie Past Dry Wood'], ['Costume store', 'small', 'rack2 mannequin', 'Fabric Crowded Old Fancy'], ['Editing room', 'none', 'console shelf', 'Dark Electric Slow Night'], ['Snack table', 'none', 'table cake', 'Food Cheap Crowded Sweet']],
    weapons: W('camera sword wire scissors typewriter cable'), hides: W('cake hatbox popcorn painting trash suitcase') },
  { name: 'Hotel Flamingo Rouge', text: 'Check in Friday. Check out forever', c: ['#3b1450', '#ff8fa3', '#c04a5e', '#260c2a'], out: 'hotel',
    rooms: [['Lobby', 'tall', 'desk luggage palm', 'Travel Crowded Fancy Work'], ['Rooftop pool', 'open', 'tub umbrella', 'Water High Summer Wet'], ['Honeymoon suite', 'round', 'bed candelabra', 'Love Sleep Red Soft'], ['Laundry room', 'small', 'washer washer', 'Clean Fabric Machine Hot'], ['Elevator', 'none', 'booth plant', 'Small Slow High Metal'], ['Room 13', 'small', 'bed clock', 'Danger Old Cheap Night']],
    weapons: W('toaster golf knife scissors cocktail scarf'), hides: W('mattress laundry toilet aquarium ice painting') }
];

/* How it happened: [key, name, the line in the murder, the line when it's told at the end] */
const MOMENTS = [
  ['storm', 'During the thunder', 'The thunder covered every sound.', 'waited for the thunder'], ['dark', 'When the lights went out', 'Then the lights went out.', 'cut the lights'],
  ['toast', 'After a friendly toast', 'They raised a glass to you first.', 'raised a toast first'], ['dance', 'To the last song', 'The record was still playing.', 'let the record play'],
  ['behind', 'From behind the curtain', 'They had been behind the curtain all along.', 'hid behind a curtain'], ['midnight', 'On the stroke of midnight', 'The clock struck twelve.', 'waited for the stroke of midnight']
];

/* What gives a guest away. Every guest has one of each: [name of the trait, the question whose flash shows it, [key, name, sentence] x 3] */
const TRAITS = [
  ['Shoes', [['heels', 'Heels', 'The killer wore heels.'], ['boots', 'Boots', 'The killer wore boots.'], ['slippers', 'Slippers', 'The killer wore slippers.']]],
  ['Sleeve', [['plaid', 'Plaid', 'The killer’s sleeve was plaid.'], ['stripes', 'Stripes', 'The killer’s sleeve was striped.'], ['dots', 'Dots', 'The killer’s sleeve had dots.']]],
  ['Pocket', [['cigar', 'Cigar', 'A cigar fell out of the killer’s pocket.'], ['candy', 'Candy', 'A piece of candy fell out of the killer’s pocket.'], ['card', 'Playing card', 'A playing card fell out of the killer’s pocket.']]],
  ['Hand', [['ring', 'Ring', 'The killer wore a ring.'], ['bandaid', 'Bandage', 'The killer had a bandaged finger.'], ['nails', 'Red nails', 'The killer had red nails.']]]
];

const CAST = ['Countess Crouton', 'Colonel Mumbles', 'Dr. Vex', 'Aunt Calamity', 'Baron von Brunch', 'Miss Fortune', 'Chef Grudge', 'Professor Plot', 'Madame Mink', 'Captain Regret'];
const ROLE = ['Rich by marriage. Four times', 'Won a war nobody can find', 'Lost a license in three countries', 'Every will has changed after a visit', 'Broke since breakfast', 'Lucky. Everyone nearby is not', 'Was never thanked for the soup', 'Has written nine books about this exact crime', 'Knows what you paid for that', 'The only one who swam back'];

/* Scandals a guest can spread about another. {} becomes the name */
const SCANDALS = ['{} sold the family silver and replaced it with spoons from a diner.', '{} has been married to the same person twice by accident.', '{} was seen practicing a surprised face in the mirror.', '{} laughs at funerals, and brings snacks.', '{} owes money to a children’s choir.', '{} faked a limp for eleven years.', '{} wrote an anonymous letter and signed it.', '{} is not allowed back in Belgium.', '{} poisoned a goldfish to win an argument.', '{} claims to be a vegetarian and was caught with a ham.', '{} keeps a list, and we are all on it.', '{} returned a wedding gift to the wedding.', '{} told everyone the boat was insured.', '{} has three birthdays a year and expects gifts.', '{} once blamed the dog, and there was no dog.', '{} asked how deep the lake is. Twice.', '{} lost the company in a game of Go Fish.', '{} has been reading other people’s mail out loud.', '{} digs in the garden at night and calls it yoga.', '{} told the insurance company it was ghosts.', '{} cried at the reading of the will before it was read.', '{} collects keys to houses that belong to other people.', '{} replaced grandmother’s ashes with pancake mix.', '{} put the cat in charge of the money.', '{} has an alibi ready for next Tuesday.', '{} started the fire, and then the fire department.', '{} called dibs on the dead man’s chair.', '{} sells tickets to private arguments.', '{} taught the parrot to lie.', '{} tips in foreign coins.'];
