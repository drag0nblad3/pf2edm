import type { AttributeKey, SkillKey } from '../../types/pf2e';
import { ALL_SKILLS } from '../../lib/pf2eRules';
import { CRAFT_SPECIALTIES } from './craftSpecialties';
import { backgroundDeity } from './backgroundDeities';
import type { BackgroundOption } from './types';

const ANY: AttributeKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SPECIALTIES = CRAFT_SPECIALTIES.map((s) => s[0].toUpperCase() + s.slice(1));
const SNEAKING_GROUND = ['Rubble', 'Snow', 'Underbrush'];
const TERRAIN = 'a terrain', CITY = 'a city or settlement', DEITY = 'a deity';

const from = (book: BackgroundOption['book'], rows: Omit<BackgroundOption, 'book'>[]): BackgroundOption[] => rows.map((row) => ({ ...row, book }));

/** Player Core and Player Core 2, except those the Do Not Implement list rules out, the Strength of Thousands ones under this
 * game's names, and from other books one for each pairing of boosts and skill that no row above it has.
 * tests/backgrounds.test.ts holds every row to the pinned source. */
export const BUILDER_BACKGROUNDS: BackgroundOption[] = [
  ...from('Other books', [
  { name: 'Pathfinder Hopeful', boostOptions: ANY, trainedSkills: ['society'], loreName: 'Pathfinder Society Lore', bonusFeat: 'Additional Lore', summary: 'Trained at the Grand Lodge for field expeditions.' },
  { name: 'War Orphan', boostOptions: ['con', 'dex'], trainedSkills: ['thievery'], loreName: 'Underworld Lore', bonusFeat: 'Dirty Trick', summary: 'Lost family to war and survived outside the law.' },
  ]),
  ...from('Player Core books', [
  { name: 'Acolyte', boostOptions: ['int', 'wis'], trainedSkills: ['religion'], loreName: 'Scribing Lore', bonusFeat: 'Student of the Canon', summary: 'Devoted keeper of temple rites and divine texts.' },
  { name: 'Acrobat', boostOptions: ['str', 'dex'], trainedSkills: ['acrobatics'], loreName: 'Circus Lore', bonusFeat: 'Steady Balance', summary: 'Agile performer comfortable on ledges and rooftops.' },
  { name: 'Artisan', boostOptions: ['str', 'int'], trainedSkills: ['crafting'], loreName: 'Guild Lore', bonusFeat: 'Specialty Crafting', featOption: SPECIALTIES, summary: 'Learned a trade as an apprentice in a workshop.' },
  { name: 'Artist', boostOptions: ['dex', 'cha'], trainedSkills: ['crafting'], loreName: 'Art Lore', bonusFeat: 'Specialty Crafting', featOption: SPECIALTIES, summary: 'Makes beauty by hand and wants the world to see it.' },
  { name: 'Barkeep', boostOptions: ['con', 'cha'], trainedSkills: ['diplomacy'], loreName: 'Alcohol Lore', bonusFeat: 'Hobnobber', summary: 'Hauled barrels, poured drinks and heard every rumor.' },
  { name: 'Bounty Hunter', boostOptions: ['str', 'wis'], trainedSkills: ['survival'], loreName: 'Legal Lore', bonusFeat: 'Experienced Tracker', summary: 'Brought in lawbreakers for pay.' },
  { name: 'Cook', boostOptions: ['con', 'int'], trainedSkills: ['survival'], loreName: 'Cooking Lore', bonusFeat: 'Seasoned', summary: 'Grew up in the kitchen of a tavern, a camp or a great house.' },
  { name: 'Criminal', boostOptions: ['dex', 'int'], trainedSkills: ['stealth'], loreName: 'Underworld Lore', bonusFeat: 'Experienced Smuggler', summary: 'Sharp-eyed infiltrator familiar with back-alley plots.' },
  { name: 'Cultist', boostOptions: ['int', 'cha'], trainedSkills: ['occultism'], loreName: 'Cult Lore', loreChoice: 'your deity or cult', bonusFeat: 'Schooled in Secrets', summary: 'Learned the rites and secrets of a cult.' },
  { name: 'Detective', boostOptions: ['int', 'wis'], trainedSkills: ['society'], loreName: 'Underworld Lore', bonusFeat: 'Streetwise', summary: 'Solved crimes for the watch or for private clients.' },
  { name: 'Emissary', boostOptions: ['int', 'cha'], trainedSkills: ['society'], loreName: 'Absalom Lore', loreChoice: CITY, bonusFeat: 'Multilingual', summary: 'Traveled as a diplomat or messenger.' },
  { name: 'Entertainer', boostOptions: ['dex', 'cha'], trainedSkills: ['performance'], loreName: 'Theater Lore', bonusFeat: 'Fascinating Performance', summary: 'Charismatic storyteller who sways crowds.' },
  { name: 'Farmhand', boostOptions: ['con', 'wis'], trainedSkills: ['athletics'], loreName: 'Farming Lore', bonusFeat: 'Assurance (Athletics)', summary: 'Trained in farm work and seasonal cycles.' },
  { name: 'Field Medic', boostOptions: ['con', 'wis'], trainedSkills: ['medicine'], loreName: 'Warfare Lore', bonusFeat: 'Battle Medicine', summary: 'Veteran healer skilled at patching wounds mid-fight.' },
  { name: 'Fortune Teller', boostOptions: ['int', 'cha'], trainedSkills: ['occultism'], loreName: 'Fortune-Telling Lore', bonusFeat: 'Oddity Identification', summary: 'Read the strands of fate, or told people what they paid to hear.' },
  { name: 'Gladiator', boostOptions: ['str', 'cha'], trainedSkills: ['performance'], loreName: 'Gladiatorial Lore', bonusFeat: 'Impressive Performance', summary: 'Fought in the arena and learned to win a crowd.' },
  { name: 'Guard', boostOptions: ['str', 'cha'], trainedSkills: ['intimidation'], loreName: 'Legal Lore', loreChoice: ['Legal Lore', 'Warfare Lore'], bonusFeat: 'Quick Coercion', summary: 'Kept the peace on a wall, at a gate or beside a patron.' },
  { name: 'Herbalist', boostOptions: ['con', 'wis'], trainedSkills: ['nature'], loreName: 'Herbalism Lore', bonusFeat: 'Natural Medicine', summary: 'Forager of poultices, remedies, and botanical cures.' },
  { name: 'Hermit', boostOptions: ['con', 'int'], trainedSkills: [], skillChoice: ['nature', 'occultism'], loreName: 'Cave Lore', loreChoice: TERRAIN, bonusFeat: 'Dubious Knowledge', summary: 'Lived alone, far from others, and learned odd things there.' },
  { name: 'Hunter', boostOptions: ['dex', 'wis'], trainedSkills: ['survival'], loreName: 'Tanning Lore', bonusFeat: 'Survey Wildlife', summary: 'Experienced in stalking and preparing game.' },
  { name: 'Laborer', boostOptions: ['str', 'con'], trainedSkills: ['athletics'], loreName: 'Labor Lore', bonusFeat: 'Hefty Hauler', summary: 'Spent years at hard physical work.' },
  { name: 'Martial Disciple', boostOptions: ['str', 'dex'], trainedSkills: [], skillChoice: ['acrobatics', 'athletics'], loreName: 'Warfare Lore', bonusFeat: 'Cat Fall', featBySkill: { acrobatics: 'Cat Fall', athletics: 'Quick Jump' }, summary: 'Studied martial arts and military disciplines.' },
  { name: 'Merchant', boostOptions: ['int', 'cha'], trainedSkills: ['diplomacy'], loreName: 'Mercantile Lore', bonusFeat: 'Bargain Hunter', summary: 'Experienced trader and negotiator.' },
  { name: 'Miner', boostOptions: ['str', 'wis'], trainedSkills: ['survival'], loreName: 'Mining Lore', bonusFeat: 'Terrain Expertise (Underground)', summary: 'Earned a living in the dark below the earth.' },
  { name: 'Noble', boostOptions: ['int', 'cha'], trainedSkills: ['society'], loreName: 'Heraldry Lore', loreChoice: ['Genealogy Lore', 'Heraldry Lore'], bonusFeat: 'Courtly Graces', summary: 'Born to a family with a title and the manners to match.' },
  { name: 'Nomad', boostOptions: ['con', 'wis'], trainedSkills: ['survival'], loreName: 'Hills Lore', loreChoice: TERRAIN, bonusFeat: 'Assurance (Survival)', summary: 'Traveled far and learned to survive in the wild.' },
  { name: 'Prisoner', boostOptions: ['str', 'con'], trainedSkills: ['stealth'], loreName: 'Underworld Lore', bonusFeat: 'Experienced Smuggler', summary: 'Did time, for a crime or for no good reason.' },
  { name: 'Raised by Belief', boostOptions: ANY, trainedSkills: [], loreName: '', bonusFeat: 'Assurance', featOption: 'skill', deityChoice: true, summary: 'Brought up in the traditions of one deity.' },
  { name: 'Sailor', boostOptions: ['str', 'dex'], trainedSkills: ['athletics'], loreName: 'Sailing Lore', bonusFeat: 'Underwater Marauder', summary: 'Went to sea young, under a lawful flag or a black one.' },
  { name: 'Scholar', boostOptions: ['int', 'wis'], trainedSkills: [], skillChoice: ['arcana', 'nature', 'occultism', 'religion'], loreName: 'Academia Lore', bonusFeat: 'Assurance', featOption: 'skill', summary: 'Spent years among books, teachers and students.' },
  { name: 'Scout', boostOptions: ['dex', 'wis'], trainedSkills: ['survival'], loreName: 'Forest Lore', loreChoice: TERRAIN, bonusFeat: 'Forager', summary: 'Wilderness tracker and expedition pathfinder.' },
  { name: 'Teacher', boostOptions: ['int', 'wis'], trainedSkills: [], skillChoice: ['performance', 'society'], loreName: 'Academia Lore', bonusFeat: 'Experienced Professional', summary: 'Taught children or students before taking to the road.' },
  { name: 'Tinker', boostOptions: ['dex', 'int'], trainedSkills: ['crafting'], loreName: 'Engineering Lore', bonusFeat: 'Specialty Crafting', featOption: SPECIALTIES, summary: 'Builds small inventions to solve small problems.' },
  { name: 'Warrior', boostOptions: ['str', 'con'], trainedSkills: ['intimidation'], loreName: 'Warfare Lore', bonusFeat: 'Intimidating Glare', summary: 'Hardened frontline fighter who commands the field.' },
  // Player Core 2
  { name: 'Astrologer', boostOptions: ['int', 'wis'], trainedSkills: ['occultism'], loreName: 'Astrology Lore', bonusFeat: 'Oddity Identification', summary: 'Looks for meaning in the movements of the stars.' },
  { name: 'Barber', boostOptions: ['dex', 'wis'], trainedSkills: ['medicine'], loreName: 'Surgery Lore', bonusFeat: 'Risky Surgery', summary: 'Cut hair, pulled teeth and stitched wounds.' },
  { name: 'Bookkeeper', boostOptions: ['int', 'wis'], trainedSkills: ['society'], loreName: 'Accounting Lore', bonusFeat: 'Eye for Numbers', summary: 'Ran the accounts of a farm, a shop or something shadier.' },
  { name: 'Courier', boostOptions: ['dex', 'int'], trainedSkills: ['society'], loreName: 'Absalom Lore', loreChoice: CITY, bonusFeat: 'Glean Contents', summary: 'Carried messages through the streets, sealed or not.' },
  { name: 'Insurgent', boostOptions: ['str', 'wis'], trainedSkills: ['deception'], loreName: 'Warfare Lore', bonusFeat: 'Lengthy Diversion', summary: 'Fought against an oppressor from the shadows.' },
  { name: 'Pilgrim', boostOptions: ['wis', 'cha'], trainedSkills: ['religion'], loreName: 'Sarenrae Lore', loreChoice: DEITY, bonusFeat: 'Pilgrim\'s Token', summary: 'Walked to a holy site and brought back a token.' },
  { name: 'Refugee', boostOptions: ['con', 'wis'], trainedSkills: ['society'], loreName: 'Absalom Lore', loreChoice: CITY, bonusFeat: 'Streetwise', summary: 'Left a lost home behind and started again.' },
  { name: 'Root Worker', boostOptions: ['int', 'wis'], trainedSkills: ['occultism'], loreName: 'Herbalism Lore', bonusFeat: 'Root Magic', summary: 'Makes remedies and charms from roots and herbs.' },
  { name: 'Saboteur', boostOptions: ['str', 'dex'], trainedSkills: ['thievery'], loreName: 'Engineering Lore', bonusFeat: 'Concealing Legerdemain', summary: 'Breaks the things an enemy depends on.' },
  { name: 'Scavenger', boostOptions: ['int', 'wis'], trainedSkills: ['survival'], loreName: 'Absalom Lore', loreChoice: CITY, bonusFeat: 'Forager', summary: 'Lived on what others threw away.' },
  { name: 'Tax Collector', boostOptions: ['str', 'cha'], trainedSkills: ['intimidation'], loreName: 'Absalom Lore', loreChoice: CITY, bonusFeat: 'Quick Coercion', summary: 'Made sure that people paid what they owed.' },
  { name: 'Ward', boostOptions: ['con', 'cha'], trainedSkills: ['performance'], loreName: 'Genealogy Lore', bonusFeat: 'Fascinating Performance', summary: 'Raised by a family that was not your own.' },
  // Player Core 2, rare
  { name: 'Amnesiac', rarity: 'rare', boostOptions: ANY, boosts: 3, trainedSkills: [], loreName: '', bonusFeat: '', ability: 'Three free boosts. You pick two and your GM picks the third.', summary: 'Remembers nothing of who they were.' },
  { name: 'Blessed', rarity: 'rare', boostOptions: ['wis', 'cha'], trainedSkills: [], loreName: 'Shelyn Lore', loreChoice: DEITY, bonusFeat: '', ability: 'Casts Guidance as a divine innate spell at will.', summary: 'Carries the favor of a deity, asked for or not.' },
  { name: 'Cursed', rarity: 'rare', boostOptions: ['int', 'cha'], trainedSkills: ['occultism'], loreName: 'Curse Lore', bonusFeat: '', ability: 'Warding Sign: a reaction for +2 to a save against magic, or +3 against a curse, once per minute.', summary: 'Keeps a curse at bay with a personal sign of protection.' },
  { name: 'Feral Child', rarity: 'rare', boostOptions: ['str', 'dex', 'con'], boosts: 1, trainedSkills: ['nature', 'survival'], loreName: '', bonusFeat: 'Forager', ability: 'Low-light vision, or darkvision for an ancestry that sees in low light, and a sense of smell out to 30 feet.', summary: 'Raised in the wild by animals.' },
  { name: 'Feybound', rarity: 'rare', boostOptions: ['dex', 'cha'], trainedSkills: [], loreName: 'Fey Lore', bonusFeat: '', ability: 'Fey’s Fortune: once per day, roll a skill check twice and use the better result.', summary: 'Made a bargain with the fey.' },
  { name: 'Haunted', rarity: 'rare', boostOptions: ['wis', 'cha'], trainedSkills: ['occultism'], skillChoice: ALL_SKILLS.map((s) => s.key).filter((k) => k !== 'occultism'), loreName: '', bonusFeat: '', ability: 'Your GM can offer +1 on checks with the entity’s skill. If you accept and fail, you are frightened 2, or 4 on a critical failure.', summary: 'Followed by an entity that knows a skill of its own.' },
  { name: 'Returned', rarity: 'rare', boostOptions: ['con', 'wis'], trainedSkills: [], loreName: '', bonusFeat: 'Additional Lore (Boneyard Lore)', generalFeat: 'Diehard', summary: 'Died, and came back.' },
  { name: 'Royalty', rarity: 'rare', boostOptions: ['int', 'cha'], trainedSkills: ['society'], loreName: '', bonusFeat: 'Courtly Graces', ability: 'You have influence with commoners in your family’s territory, and with nobility anywhere.', summary: 'Heir to a throne, near or far.' },
  ]),
  ...from('Strength of Thousands', [
  { name: 'Sponsored by Family', rarity: 'uncommon', boostOptions: ['int', 'cha'], trainedSkills: [], skillChoice: ['diplomacy', 'society'], loreName: 'Magaambya Lore', bonusFeat: 'Hobnobber', featBySkill: { diplomacy: 'Hobnobber', society: 'Eye for Numbers' }, summary: 'Relatives studied at the academy, and now it is your turn.' },
  { name: 'Sponsored by a Village', rarity: 'uncommon', boostOptions: ['int', 'wis'], trainedSkills: [], skillChoice: ['crafting', 'survival'], loreName: 'Forest Lore', loreChoice: TERRAIN, bonusFeat: 'Crafter\'s Appraisal', featBySkill: { crafting: 'Crafter\'s Appraisal', survival: 'Forager' }, summary: 'The best student of a remote village, sent off by its elders.' },
  { name: 'Sponsored by a Stranger', rarity: 'uncommon', boostOptions: ['int', 'wis'], trainedSkills: [], skillChoice: ['nature', 'occultism'], loreName: 'Insect Lore', bonusFeat: 'Dubious Knowledge', featChoice: ['Dubious Knowledge', 'Quick Identification'], summary: 'Answered a stranger’s odd questions and was told to enroll.' },
  { name: 'Sponsored by Teacher Osei', published: 'Sponsored by Teacher Ot', rarity: 'uncommon', boostOptions: ['wis', 'cha'], trainedSkills: [], skillChoice: ['performance', 'survival'], loreName: 'Nantambu Lore', bonusFeat: 'Impressive Performance', featBySkill: { performance: 'Impressive Performance', survival: 'Survey Wildlife' }, summary: 'Shared a hobby with a teacher, who saw a student in you.' },
  // Its other option, Diplomacy, comes with Group Impression, which is on the Do Not Implement list.
  { name: 'Unsponsored', rarity: 'uncommon', boostOptions: ['con', 'cha'], trainedSkills: ['intimidation'], loreName: 'Academia Lore', bonusFeat: 'Intimidating Glare', summary: 'Nobody spoke for you. You made the journey to the academy anyway.' },
  { name: 'Magaambya Academic', boostOptions: ['int', 'cha'], trainedSkills: [], skillChoice: ['arcana', 'nature'], loreName: 'Academia Lore', bonusFeat: 'Recognize Spell', summary: 'Learned the academy’s old blend of arcane and primal magic.' },
  ]),
  ...from('Other books', [
  { name: 'Eidolon Contact', boostOptions: ['con', 'cha'], trainedSkills: [], skillChoice: ['arcana', 'nature', 'occultism', 'religion'], loreName: 'Dragon Lore', loreChoice: 'the kind of creature your eidolon is', bonusFeat: 'Dubious Knowledge', summary: 'Touched by a being of pure magical essence.' },
  { name: 'Local Scion', boostOptions: ['con', 'cha'], trainedSkills: ['crafting'], loreName: 'Breachill Lore', bonusFeat: 'Specialty Crafting', featOption: SPECIALTIES, summary: 'Born to a family that everyone in town knows.' },
  { name: 'Aerialist', boostOptions: ['dex', 'cha'], trainedSkills: ['acrobatics'], loreName: 'Rope Lore', bonusFeat: 'Cat Fall', summary: 'Flew on trapeze and silk high above the crowd.' },
  { name: 'Undercover Contender', boostOptions: ['dex', 'cha'], trainedSkills: ['deception'], loreName: 'Underworld Lore', bonusFeat: 'Lengthy Diversion', summary: 'Entered a contest to catch the people who rig it.' },
  { name: 'Vidrian Reformer', boostOptions: ['dex', 'cha'], trainedSkills: ['diplomacy'], loreName: 'Politics Lore', bonusFeat: 'Hobnobber', summary: 'Works to hold a young, free nation together.' },
  { name: 'Onyx Trader', boostOptions: ['dex', 'cha'], trainedSkills: ['society'], loreName: 'Mercantile Lore', bonusFeat: 'Multilingual', summary: 'Trades where few outsiders are allowed.' },
  { name: 'Bellflower Agent', boostOptions: ['dex', 'cha'], trainedSkills: ['stealth'], loreName: 'Underworld Lore', bonusFeat: 'Experienced Smuggler', summary: 'Smuggled people out of bondage to freedom.' },
  { name: 'Legacy of the Hammer', rarity: 'uncommon', boostOptions: ['dex', 'cha'], trainedSkills: ['thievery'], loreName: 'Engineering Lore', bonusFeat: 'Concealing Legerdemain', summary: 'A strange hammer gave you ideas, most of them illegal.' },
  { name: 'Toymaker', boostOptions: ['int', 'cha'], trainedSkills: ['crafting'], loreName: 'Mercantile Lore', bonusFeat: 'Specialty Crafting', featOption: ['Artistry', 'Blacksmithing', 'Glassmaking', 'Leatherworking', 'Tailoring', 'Woodworking'], summary: 'Makes small wonders for children of all ages.' },
  { name: 'Quartermaster', boostOptions: ['int', 'cha'], trainedSkills: ['intimidation'], loreName: 'Legal Lore', bonusFeat: 'Intimidating Glare', summary: 'Kept an army fed and supplied, and nobody argued.' },
  { name: 'Fireworks Performer', boostOptions: ['int', 'cha'], trainedSkills: ['performance'], loreName: 'Fireworks Lore', bonusFeat: 'Fascinating Performance', summary: 'Lights up the sky and the faces below it.' },
  { name: 'Archdevil Apostate', rarity: 'uncommon', boostOptions: ['int', 'cha'], trainedSkills: ['religion'], loreName: 'Devil Lore', bonusFeat: 'Student of the Canon', summary: 'Turned away from the worship of an archdevil.' },
  { name: 'Fogfen Tale-Teller', boostOptions: ['str', 'cha'], trainedSkills: ['athletics'], loreName: 'Swamp Lore', bonusFeat: 'Titan Wrestler', summary: 'Saw monsters in the swamp, and tells everyone.' },
  { name: 'Foreign Aid', rarity: 'uncommon', boostOptions: ['str', 'cha'], trainedSkills: ['diplomacy'], loreName: 'Absalom Lore', loreChoice: 'the place you come from', bonusFeat: 'No Cause for Alarm', summary: 'Came from abroad to fight someone else’s battle.' },
  { name: 'Defiant Noble', rarity: 'uncommon', boostOptions: ['str', 'cha'], trainedSkills: ['society'], loreName: 'Legal Lore', loreChoice: ['Cheliax Lore', 'Legal Lore'], bonusFeat: 'Courtly Graces', summary: 'An aristocrat who refused to praise the crown.' },
  { name: 'Diobel Pearl Diver', boostOptions: ['dex', 'con'], trainedSkills: ['athletics'], loreName: 'Ocean Lore', bonusFeat: 'Underwater Marauder', summary: 'Dove for pearls as a child.' },
  { name: 'Framed in Ferrous Quarter', rarity: 'uncommon', boostOptions: ['dex', 'con'], trainedSkills: ['crafting'], loreName: 'Engineering Lore', bonusFeat: 'Specialty Crafting', featOption: SPECIALTIES, summary: 'A worker blamed for a crime in a rough district.' },
  { name: 'Newcomer In Need', boostOptions: ['dex', 'con'], trainedSkills: ['society'], loreName: 'Goka Lore', bonusFeat: 'Streetwise', summary: 'In deep trouble, and looking for a miracle.' },
  { name: 'Goblinblood Survivor', rarity: 'uncommon', boostOptions: ['dex', 'con'], trainedSkills: ['survival'], loreName: 'Goblin Lore', bonusFeat: 'Forager', summary: 'Lost a family to war and lived off the land.' },
  { name: 'Necromancer\'s Apprentice', boostOptions: ['con', 'int'], trainedSkills: ['arcana'], loreName: 'Necromancy Lore', bonusFeat: 'Quick Identification', summary: 'Studied where the cadavers sometimes got up.' },
  { name: 'Out-Of-Towner', boostOptions: ['con', 'int'], trainedSkills: ['diplomacy'], loreName: 'Dwarf Lore', loreChoice: ['Dwarf Lore', 'Elf Lore', 'Gnome Lore', 'Goblin Lore', 'Halfling Lore'], bonusFeat: 'Hobnobber', summary: 'New in town, and friendly about it.' },
  { name: 'Food Trader', rarity: 'uncommon', boostOptions: ['con', 'int'], trainedSkills: [], skillChoice: ['crafting', 'society'], loreName: 'Mercantile Lore', bonusFeat: 'Seasoned', featBySkill: { crafting: 'Seasoned', society: 'Streetwise' }, summary: 'Hauled food by caravan and ship.' },
  { name: 'Unfettered Exploration', boostOptions: ['str', 'con'], trainedSkills: ['diplomacy'], loreName: 'Sailing Lore', bonusFeat: 'Hobnobber', summary: 'Recruited far from home by explorers passing through.' },
  { name: 'Conscript', boostOptions: ['str', 'con'], trainedSkills: ['society'], loreName: 'Warfare Lore', bonusFeat: 'Dubious Knowledge', summary: 'Served in the army because it was your turn.' },
  { name: 'Battle\'s Spark', boostOptions: ['str', 'con'], trainedSkills: ['survival'], loreName: 'Warfare Lore', bonusFeat: 'Experienced Tracker', summary: 'Saw heroes at work in a war and signed up on the spot.' },
  { name: 'Archival Assistant', boostOptions: ['con', 'wis'], trainedSkills: ['arcana'], loreName: 'Library Lore', bonusFeat: 'Assured Identification', summary: 'Does the heavy research in great archives.' },
  { name: 'Radiant Oath', boostOptions: ['con', 'wis'], trainedSkills: ['diplomacy'], loreName: 'Spirit Lore', bonusFeat: 'No Cause for Alarm', summary: 'Sworn to protect what kindness remains.' },
  { name: 'Lived Through Hell', boostOptions: ['con', 'wis'], trainedSkills: ['occultism'], loreName: 'Devil Lore', bonusFeat: 'Schooled in Secrets', summary: 'Lived through the war that turned a nation into Hell.' },
  { name: 'Wandering Preacher', boostOptions: ['con', 'wis'], trainedSkills: ['religion'], loreName: 'Sarenrae Lore', loreChoice: DEITY, bonusFeat: 'Pilgrim\'s Token', summary: 'Lost a church, and carries its word on the road.' },
  { name: 'Child of the Puddles', boostOptions: ['dex', 'int'], trainedSkills: ['acrobatics'], loreName: 'Absalom Lore', bonusFeat: 'Steady Balance', summary: 'Grew up in a flooded, crowded quarter.' },
  { name: 'Magical Misfit', boostOptions: ['dex', 'int'], trainedSkills: ['arcana'], loreName: 'Underworld Lore', bonusFeat: 'Trick Magic Item', summary: 'Uses magic to cause trouble and to get out of it.' },
  { name: 'Lesser Scion', boostOptions: ['dex', 'int'], trainedSkills: ['diplomacy'], loreName: 'Heraldry Lore', bonusFeat: 'Hobnobber', summary: 'The youngest of a noble house, with nothing to inherit.' },
  { name: 'Witch Wary', boostOptions: ['dex', 'int'], trainedSkills: ['occultism'], loreName: 'Curse Lore', bonusFeat: 'Oddity Identification', summary: 'Distrusts magic, and is good at spotting it.' },
  { name: 'Traveling Gourmand', rarity: 'uncommon', boostOptions: ['dex', 'int'], trainedSkills: ['survival'], loreName: 'Cooking Lore', bonusFeat: 'Forager', summary: 'Cooks well with whatever the road offers.' },
  { name: 'Streetfood Vendor', boostOptions: ['str', 'dex'], trainedSkills: [], skillChoice: ['crafting', 'society'], loreName: 'Cooking Lore', bonusFeat: 'Seasoned', summary: 'Runs a kitchen out of a cart.' },
  { name: 'Hired Killer', boostOptions: ['str', 'dex'], trainedSkills: ['stealth'], loreName: 'Underworld Lore', bonusFeat: 'Terrain Stalker', featOption: SNEAKING_GROUND, summary: 'Killed for pay, and learned to do it unseen.' },
  { name: 'Horizon Hunters', boostOptions: ['str', 'dex'], trainedSkills: ['survival'], loreName: 'Hunting Lore', bonusFeat: 'Survey Wildlife', summary: 'Always off to the next horizon.' },
  { name: 'Sky Rider', boostOptions: ['dex', 'wis'], trainedSkills: ['acrobatics'], loreName: 'Plane of Air Lore', bonusFeat: 'Cat Fall', summary: 'Takes to the sky by any means at hand.' },
  { name: 'Weaver', boostOptions: ['dex', 'wis'], trainedSkills: ['crafting'], loreName: 'Textile Lore', loreChoice: ['Basket Weaving Lore', 'Tapestry Lore', 'Textile Lore'], bonusFeat: 'Specialty Crafting', featOption: SPECIALTIES, summary: 'Works by hand or at the loom.' },
  { name: 'Verdant Wheel', boostOptions: ['dex', 'wis'], trainedSkills: ['nature'], loreName: 'Herbalism Lore', bonusFeat: 'Natural Medicine', summary: 'Studies the natural world and keeps it from harm.' },
  { name: 'Spotter', boostOptions: ['dex', 'wis'], trainedSkills: ['stealth'], loreName: 'Scouting Lore', bonusFeat: 'Terrain Stalker', featOption: SNEAKING_GROUND, summary: 'The eyes beside a sharpshooter.' },
  { name: 'Runner', boostOptions: ['str', 'int'], trainedSkills: ['athletics'], loreName: 'Absalom Lore', loreChoice: CITY, bonusFeat: 'Quick Jump', summary: 'Carried urgent messages by the fastest way there was.' },
  { name: 'Construction Occultist', rarity: 'uncommon', boostOptions: ['str', 'int'], trainedSkills: [], skillChoice: ['athletics', 'occultism'], loreName: 'Architecture Lore', bonusFeat: 'Hefty Hauler', featBySkill: { athletics: 'Hefty Hauler', occultism: 'Oddity Identification' }, summary: 'Raises buildings with muscle and the occult.' },
  { name: 'Working Student', rarity: 'uncommon', boostOptions: ['str', 'int'], trainedSkills: ['society'], loreName: 'Labor Lore', loreChoice: 'labor or your school', bonusFeat: 'Streetwise', summary: 'Juggles lessons with a job.' },
  { name: 'Shadow Haunted', boostOptions: ['int', 'wis'], trainedSkills: ['intimidation'], loreName: 'Shadow Plane Lore', bonusFeat: 'Quick Coercion', summary: 'Born to a land with a pact with the dark.' },
  { name: 'Undertaker', boostOptions: ['int', 'wis'], trainedSkills: ['medicine'], loreName: 'Zombie Lore', loreChoice: 'a kind of undead found nearby', bonusFeat: 'Forensic Acumen', summary: 'Cares for the dead, and knows when they will not stay put.' },
  { name: 'Junker', boostOptions: ['str', 'wis'], trainedSkills: ['athletics'], loreName: 'Plains Lore', loreChoice: TERRAIN, bonusFeat: 'Hefty Hauler', summary: 'Combs through what civilization throws out.' },
  { name: 'Breachill Survivor', rarity: 'uncommon', boostOptions: ['str', 'wis'], trainedSkills: ['medicine'], loreName: 'Warfare Lore', bonusFeat: 'Battle Medicine', summary: 'An ordinary civilian until the knights came to town.' },
  { name: 'Press-Ganged', published: 'Press-Ganged (LOWG)', boostOptions: ['str', 'wis'], trainedSkills: ['society'], loreName: 'Sailing Lore', bonusFeat: 'Experienced Professional', summary: 'Forced to serve aboard a ship.' },
  ]),
];

/** The choices a background can ask for, as the draft keeps them. */
export interface BackgroundChoices {
  backgroundName: string;
  backgroundLore?: string;
  backgroundAdditionalLore?: string;
  backgroundTraining?: SkillKey;
  backgroundFeatOption?: string;
  backgroundDeityId?: string;
}
const isLore = (name: string | undefined): name is string => !!name && /^.{1,70} Lore$/i.test(name);
const skillLabel = (skill: SkillKey) => ALL_SKILLS.find((s) => s.key === skill)!.label;

/** The background with the draft's choices filled in. An open choice previews as its first option;
 * `backgroundIssue` keeps the character from being created that way. */
export function resolveBuilderBackground(draft: BackgroundChoices): BackgroundOption {
  const base = BUILDER_BACKGROUNDS.find((b) => b.name === draft.backgroundName) ?? BUILDER_BACKGROUNDS[0];
  const lore = draft.backgroundLore?.trim(), additional = draft.backgroundAdditionalLore?.trim();
  const deity = base.deityChoice ? backgroundDeity(draft.backgroundDeityId) : undefined;
  const choices = base.deityChoice ? deity?.skills : base.skillChoice;
  const skill = choices?.find((s) => s === draft.backgroundTraining) ?? choices?.[0];
  const ownLore = base.loreChoice && isLore(lore) && (typeof base.loreChoice === 'string' || base.loreChoice.includes(lore));
  const option = base.featOption === 'skill' ? skill && skillLabel(skill)
    : base.featOption?.find((o) => o === draft.backgroundFeatOption)
    ?? (base.bonusFeat === 'Additional Lore' && isLore(additional) ? additional : undefined);
  return {
    ...base,
    ...(deity ? { boostOptions: [...deity.attributes], skillChoice: [...deity.skills] } : {}),
    trainedSkills: [...base.trainedSkills, ...(skill ? [skill] : [])],
    loreName: deity ? deity.name + ' Lore' : ownLore ? lore : base.loreName,
    bonusFeat: (skill && base.featBySkill?.[skill]) ?? base.featChoice?.find((f) => f === draft.backgroundFeatOption) ?? base.bonusFeat + (option ? ` (${option})` : ''),
  };
}
/** What the options of a background's feat are. */
export const featOptionLabel = (b: BackgroundOption) => b.bonusFeat.startsWith('Terrain Stalker') ? 'Difficult terrain' : 'Crafting specialty';
/** The first choice the background still needs, in words for the player. */
export function backgroundIssue(draft: BackgroundChoices): string | undefined {
  const bg = resolveBuilderBackground(draft), lore = draft.backgroundLore?.trim();
  if (bg.deityChoice && !backgroundDeity(draft.backgroundDeityId)) return 'Choose the deity you were raised to follow.';
  if (bg.skillChoice && bg.skillChoice.length > 1 && !bg.skillChoice.some((s) => s === draft.backgroundTraining)) return `Choose the trained skill from ${bg.name}.`;
  if (bg.loreChoice && !(isLore(lore) && bg.loreName === lore)) return `Choose the Lore from ${bg.name}.`;
  if (Array.isArray(bg.featOption) && !bg.featOption.includes(draft.backgroundFeatOption)) return `Choose the ${featOptionLabel(bg).toLowerCase()} from ${bg.name}.`;
  if (bg.featChoice && !bg.featChoice.some((f) => f === draft.backgroundFeatOption)) return `Choose the skill feat from ${bg.name}.`;
  return undefined;
}
/** The draft's background boosts: two, unless the background says otherwise. */
export function backgroundBoosts(draft: BackgroundChoices & { backgroundFixedBoost: AttributeKey; backgroundFreeBoost: AttributeKey; backgroundThirdBoost?: AttributeKey }): AttributeKey[] {
  const count = resolveBuilderBackground(draft).boosts ?? 2;
  return [...new Set([draft.backgroundFixedBoost, draft.backgroundFreeBoost, draft.backgroundThirdBoost].slice(0, count))].filter((k) => k !== undefined);
}
/** A common background that leaves nothing to choose, for feats that grant one whole. */
export const isPlainBackground = (b: BackgroundOption) => !b.rarity && !b.loreChoice && !b.skillChoice && !b.featOption && !b.featChoice;
