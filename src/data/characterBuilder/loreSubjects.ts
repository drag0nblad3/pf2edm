import type { SkillKey } from '../../types/pf2e';

export const LORE_GROUPS = ['Creatures', 'Undead', 'Work', 'Studies', 'Terrain', 'Places', 'Planes', 'Groups', 'Faiths'] as const;
export type LoreGroup = typeof LORE_GROUPS[number];
export interface LoreSubject {
  name: string;
  group: LoreGroup;
  /** Words in a task, besides the name itself, that show it is about this subject. */
  terms?: string;
  /** The name is too ordinary a word to show that. */
  quiet?: true;
  /** Practical skills this subject is also expertise in. Every subject can Recall Knowledge. */
  skills?: SkillKey[];
  /** Published creature names it covers, where no creature trait does. */
  foes?: string;
  coastal?: true;
}
type Extra = Omit<LoreSubject, 'name' | 'group'>;
const plain = (group: LoreGroup, names: string): LoreSubject[] => names.split(', ').map((name) => ({ name, group }));
const of = (group: LoreGroup, rows: Record<string, Extra>): LoreSubject[] => Object.entries(rows).map(([name, extra]) => ({ name, group, ...extra }));
const CRAFT: SkillKey[] = ['crafting'], WILD: SkillKey[] = ['survival'], CARE: SkillKey[] = ['medicine'];

/** Every Lore a player can pick, apart from the deities. One subject is about as wide as Undead or Engineering.
 * A Lore that a background, feat or written adventure names belongs here too. */
export const LORE_SUBJECTS: readonly LoreSubject[] = [
  ...plain('Creatures', 'Aberration, Aeon, Alghollthu, Angel, Archon, Azata, Boggard, Catfolk, Celestial, Changeling, Construct, Daemon, Demon, Dero, Devil, Dinosaur, Dragon, Drow, Duskwalker, Elemental, Fetchling, Fleshwarp, Genie, Giant, Gnome, Goblin, Golem, Gremlin, Hag, Halfling, Hobgoblin, Kitsune, Kobold, Leshy, Lizardfolk, Merfolk, Nagaji, Nephilim, Ooze, Orc, Ostilli, Protean, Psychopomp, Ratfolk, Serpentfolk, Sprite, Tengu, Tripkee, Troll, Velstrac, Werecreature, Xulgath'),
  ...of('Creatures', {
    Beast: { quiet: true }, Clockwork: { skills: CRAFT, terms: 'clockworks|automaton' }, Dwarf: { terms: 'dwarves|dwarven' }, Elf: { terms: 'elves|elven' },
    Fey: { terms: 'faerie|fairy|fairies' }, Fiend: { terms: 'fiendish' }, Fungus: { terms: 'fungi|fungal|mushroom' }, Plant: { quiet: true, terms: 'carnivorous plants?|flora' },
    Avian: { terms: 'bird|owl|eagle|falcon|raven|hawk', foes: 'bird|owl|eagle|falcon|raven|hawk|vulture|ostrich' },
    Canine: { terms: 'hound|dog|wolf|wolves|jackal', foes: 'hound|dog|wolf|wolves|jackal|hyena|fox' },
    Equine: { terms: 'horse|pony|ponies|zebra', foes: 'horse|pony|zebra' },
    Feline: { terms: 'lion|leopard|panther|tiger', foes: 'cat|lion|leopard|panther|tiger|smilodon' },
    Insect: { terms: 'beetle|wasp|locust|mantis|ant', foes: 'beetle|wasp|locust|mantis|ant|centipede|fly|mosquito|moth' },
    Primate: { terms: 'ape|monkey|gorilla|baboon', foes: 'ape|monkey|gorilla|baboon' },
    Ursine: { terms: 'bear', foes: 'bear' },
  }),
  ...plain('Undead', 'Ghost, Ghoul, Haunt, Lich, Mummy, Skeleton, Spirit, Vampire, Wight, Wraith, Zombie'),
  ...of('Undead', { Undead: { terms: 'undeath|necromancer|necromantic|necromancy' } }),
  ...of('Work', {
    Anatomy: { terms: 'anatomical|cadaver', skills: CARE }, Accounting: { terms: 'ledger|bookkeeping|invoice|tally' }, Alcohol: { terms: 'ale|beer|wine|brewery|distillery|liquor' }, Art: { quiet: true, terms: 'artwork|painting|portrait|sculpture|mural|fresco|mosaic' },
    'Basket Weaving': { terms: 'basket', skills: CRAFT }, Circus: { terms: 'acrobat' }, Cooking: { terms: 'recipe|stew', skills: [...CRAFT, ...WILD] },
    Driving: { quiet: true, terms: 'wagon|carriage|airship' }, Farming: { terms: 'farm|crop|harvest|irrigation|orchard|livestock', skills: WILD }, Fishing: { terms: 'fisher|fishery|fisherfolk', skills: WILD },
    'Fortune-Telling': { terms: 'fortune telling|harrow|divination' }, Games: { quiet: true, terms: 'gambling|dice|board game|card game' }, Gladiatorial: { terms: 'gladiator|arena' },
    Funeral: { terms: 'burial|undertaker|embalming|interment' }, Gem: { terms: 'gemstone|jewel|jewelry', skills: CRAFT }, Guild: {}, Herbalism: { terms: 'herb|herbal|salve|poultice|medicinal', skills: [...CARE, ...WILD] }, Hunting: { terms: 'hunt|hunter|quarry|snare|game trail', skills: WILD },
    Labor: { quiet: true, terms: 'laborer|dockhand|stevedore|workforce' }, Library: { terms: 'librarian|archive|archivist' }, Mercantile: { terms: 'merchant|trade|trader|cargo|shipment|market|wares|shipping' },
    Mercenary: { terms: 'mercenaries|sellsword' }, Mining: { terms: 'mine|miner|ore|mineshaft', skills: CRAFT }, Music: { terms: 'musical|melody|melodies|song|hymn|verse|chorus' }, Piloting: { quiet: true, terms: 'airship|helm' }, Poetry: { terms: 'poem|poet' }, Prison: { terms: 'prisoner|jail|dungeon cell' }, Rope: { terms: 'knot|rigging', skills: CRAFT },
    Sailing: { terms: 'sail|sailor|ship|boat|rigging|rudder|helm|mast|vessel|harbor', skills: WILD }, Scouting: { terms: 'scout|patrol|ambush site|vantage', skills: WILD },
    Scribing: { terms: 'scribe|manuscript|handwriting|calligraphy|penmanship' }, Smithing: { terms: 'blacksmith|forge|anvil|smith', skills: CRAFT }, Smelting: { terms: 'smelter|foundry|molten', skills: CRAFT },
    Surgery: { terms: 'surgeon|surgical|injury|injuries|incision', skills: CARE }, Tanning: { terms: 'leather|tanner', skills: CRAFT }, Tapestry: { terms: 'tapestries|loom', skills: CRAFT },
    Tea: {}, Textile: { terms: 'cloth|fabric|weaver|weaving', skills: CRAFT }, Theater: { terms: 'theatre|theatrical|playwright|actor' }, Tracking: { terms: 'track|footprint|bootprint|spoor', skills: WILD },
  }),
  ...of('Studies', {
    Academia: { terms: 'academic|scholar|scholarly|university|curriculum' }, Alchemy: { terms: 'alchemical|alchemist|elixir|reagent|residue', skills: CRAFT }, Architecture: { terms: 'architect|architectural|masonry|mason|vault ceiling|foundation|load-bearing', skills: CRAFT },
    Astrology: { terms: 'horoscope|zodiac|constellation|astrological' }, Astronomy: { terms: 'star chart|constellation|astronomer|astrolabe|eclipse|celestial chart' }, Azlanti: { terms: 'azlant|first age' }, Cartography: { terms: 'map|cartographer|chart|sightline' },
    Cryptography: { terms: 'cipher|cypher|coded' }, Curse: { terms: 'cursed|hex|hexed' }, Dueling: { terms: 'duel|duelist' }, Engineering: { terms: 'engineer|mechanism|machine|machinery|gear|boiler|steam|sluice|winch|conduit|structural', skills: CRAFT },
    Explosive: { terms: 'explosives|black powder|black-powder|bomb|fuse', skills: CRAFT }, Firearm: { terms: 'gun|pistol|musket|rifle', skills: CRAFT }, Fireworks: { terms: 'firework|pyrotechnic', skills: CRAFT },
    Genealogy: { terms: 'bloodline|lineage|ancestor|family tree|noble house' }, Harrow: {}, Heraldry: { terms: 'heraldic|coat of arms|crest|signet|insignia' }, Legal: { terms: 'laws|lawyer|court case|tribunal|contract|statute|barrister|magistrate|probate|treaty|deed' },
    'Ley Line': { terms: 'ley-line' }, Necromancy: { terms: 'necromantic|necromancer' }, Piracy: { terms: 'pirate|corsair|buccaneer|privateer' }, Poison: { terms: 'poisoned|venom|toxin|antidote', skills: [...CRAFT, ...CARE] },
    Portal: {}, Politics: { terms: 'political|politician|election|senate|embassy|diplomatic|faction' }, Siege: { terms: 'ballista|catapult|trebuchet|fortification', skills: CRAFT }, Thassilon: { terms: 'thassilonian|runelord' },
    Trap: { terms: 'tripwire|pressure plate|deadfall', skills: CRAFT }, Underworld: { terms: 'smuggler|smuggling|thieves|gang|crime|criminal|black market|contraband' }, Warfare: { terms: 'war|military|battlefield|soldier|regiment|battalion|army|armies|siege|garrison' }, Weather: { terms: 'storm|squall|monsoon', skills: WILD },
  }),
  ...of('Terrain', {
    Badlands: { skills: WILD }, Cave: { terms: 'cavern|stalactite|grotto', skills: WILD }, Desert: { terms: 'dune|oasis', skills: WILD }, Forest: { terms: 'woodland|woods', skills: WILD }, Hills: { terms: 'hill|foothill', skills: WILD },
    Jungle: { terms: 'rainforest', skills: WILD }, Mountain: { terms: 'alpine|cliffside|summit', skills: WILD }, Ocean: { terms: 'sea|tide|reef|kelp|undersea|tidal', skills: WILD }, Plains: { terms: 'grassland|savanna|savannah|prairie', skills: WILD },
    River: { terms: 'riverbank|riverbed', skills: WILD }, Swamp: { terms: 'marsh|bog|mire|wetland|reed bed', skills: WILD }, Tundra: { terms: 'glacier|permafrost|ice floe|arctic', skills: WILD }, Underground: { terms: 'darklands', skills: WILD },
  }),
  ...of('Places', {
    Absalom: { coastal: true }, Belkzen: {}, Highhelm: {}, Isger: {}, Otari: { coastal: true }, Ravounel: { coastal: true }, Alkenstar: {}, Andoran: { terms: 'andoren' }, Augustana: { coastal: true }, Bloodcove: { coastal: true }, Bloodsalt: {}, Breachill: {}, Cairnlands: {}, Cheliax: { terms: 'chelaxian|chelish' }, Corentyn: { coastal: true },
    Diobel: { coastal: true }, Escadar: { coastal: true }, Galt: {}, Goka: { coastal: true }, 'Hermea': {}, Irrisen: {}, Jalmeray: { coastal: true }, Katapesh: { coastal: true }, Kintargo: { coastal: true }, Korvosa: { coastal: true }, Lastwall: {}, Magnimar: { coastal: true },
    'Mana Wastes': {}, Mendev: {}, 'Mwangi Expanse': { terms: 'mwangi' }, Mzali: {}, Nantambu: {}, Nex: { terms: 'nexian' }, Nidal: {}, Numeria: {}, Oppara: { coastal: true }, Osirion: { terms: 'osirian' }, Osibu: {}, Ostenso: { coastal: true }, 'Port Peril': { coastal: true }, Quantium: { coastal: true },
    'River Kingdoms': {}, Riddleport: { coastal: true }, Riverlands: {}, Sandpoint: { coastal: true }, 'Sodden Lands': {}, Sothis: { coastal: true }, Taldor: { terms: 'taldan' }, 'Tian Xia': {}, Ustalav: {}, Varisia: { terms: 'varisian' }, Vigil: { quiet: true }, Westcrown: { coastal: true }, 'Whitethrone': {},
  }),
  ...plain('Planes', 'Boneyard, Dreamlands, Elysium, Ethereal Plane, First World, Plane of Air, Plane of Earth, Plane of Fire, Plane of Metal, Plane of Water, Plane of Wood, Shadow Plane'),
  ...of('Planes', { Abyss: { terms: 'outer rifts' }, Abaddon: {}, Axis: { quiet: true }, Heaven: { quiet: true }, Hell: { terms: 'infernal' }, 'Astral Plane': { terms: 'astral' }, Nirvana: {}, Maelstrom: { quiet: true } }),
  ...plain('Groups', 'Aspis Consortium, Collegium, Eagle Knight, Firebrand, Hellknight, Knights of Lastwall, Magaambya, Magic Warrior, Red Mantis, Whispering Way, Witch Cult'),
  ...of('Groups', { Cult: { terms: 'cultist' }, 'Pathfinder Society': { terms: 'pathfinder|pathfinders|venture-captain|grand lodge' } }),
];

/** Names that would answer nearly any question, each with narrower subjects to offer instead. */
export const BROAD_LORES: Readonly<Record<string, string>> = {
  ...Object.fromEntries('monster, creature, enemy, foe, beast and monster, adventuring, adventure, dungeon, monster hunting'.split(', ').map((n) => [n, 'Undead, Dragon or Goblin'])),
  ...Object.fromEntries('animal, wildlife, pet'.split(', ').map((n) => [n, 'Canine, Insect or Avian'])),
  ...Object.fromEntries('humanoid, people, person, ancestry, human, race'.split(', ').map((n) => [n, 'Goblin, Dwarf or a city'])),
  ...Object.fromEntries('magic, magical, arcane, occult, divine, primal, spell, spellcasting, magic item, artifact, relic'.split(', ').map((n) => [n, 'Curse, Alchemy or Astrology'])),
  ...Object.fromEntries('religion, religious, god, deity, faith, mythology'.split(', ').map((n) => [n, 'one deity, such as Sarenrae'])),
  ...Object.fromEntries('history, ancient history, culture, legend, myth, folklore, story'.split(', ').map((n) => [n, 'Azlanti, Heraldry or a city'])),
  ...Object.fromEntries('combat, fighting, battle, weapon, tactic'.split(', ').map((n) => [n, 'Warfare, Siege or Dueling'])),
  ...Object.fromEntries('world, golarion, geography, travel, place, city, settlement, region, country, inner sea, avistan, garund'.split(', ').map((n) => [n, 'one place, such as Absalom'])),
  ...Object.fromEntries('terrain, wilderness, outdoors, environment, nature'.split(', ').map((n) => [n, 'Forest, Swamp or Desert'])),
  ...Object.fromEntries('plane, planar, the planes, multiverse, universe'.split(', ').map((n) => [n, 'one plane, such as Plane of Fire'])),
  ...Object.fromEntries('everything, anything, all, any, general, general knowledge, knowledge, trivia, lore, common knowledge, secret, mystery, science, skill, profession, job, trade, craft, object, item, treasure, equipment'.split(', ').map((n) => [n, 'Engineering, Sailing or Undead'])),
};
