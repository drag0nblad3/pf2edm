import type { AttributeKey, SkillKey } from '../../types/pf2e';
import { ALL_SKILLS } from '../../lib/pf2eRules';
import { CRAFT_SPECIALTIES } from './craftSpecialties';
import { backgroundDeity } from './backgroundDeities';
import type { BackgroundOption } from './types';

const ANY: AttributeKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SPECIALTIES = CRAFT_SPECIALTIES.map((s) => s[0].toUpperCase() + s.slice(1));
const TERRAIN = 'a terrain', CITY = 'a city or settlement', DEITY = 'a deity';

/** Player Core and Player Core 2, except those the Do Not Implement list rules out, plus two from other books.
 * tests/backgrounds.test.ts holds every row to the pinned source. */
export const BUILDER_BACKGROUNDS: BackgroundOption[] = [
  { name: 'Pathfinder Hopeful', boostOptions: ANY, trainedSkills: ['society'], loreName: 'Pathfinder Society Lore', bonusFeat: 'Additional Lore', summary: 'Trained at the Grand Lodge for field expeditions.' },
  { name: 'War Orphan', boostOptions: ['con', 'dex'], trainedSkills: ['thievery'], loreName: 'Underworld Lore', bonusFeat: 'Dirty Trick', summary: 'Lost family to war and survived outside the law.' },
  // Player Core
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
    bonusFeat: (skill && base.featBySkill?.[skill]) ?? base.bonusFeat + (option ? ` (${option})` : ''),
  };
}
/** The first choice the background still needs, in words for the player. */
export function backgroundIssue(draft: BackgroundChoices): string | undefined {
  const bg = resolveBuilderBackground(draft), lore = draft.backgroundLore?.trim();
  if (bg.deityChoice && !backgroundDeity(draft.backgroundDeityId)) return 'Choose the deity you were raised to follow.';
  if (bg.skillChoice && bg.skillChoice.length > 1 && !bg.skillChoice.some((s) => s === draft.backgroundTraining)) return `Choose the trained skill from ${bg.name}.`;
  if (bg.loreChoice && !(isLore(lore) && bg.loreName === lore)) return `Choose the Lore from ${bg.name}.`;
  if (Array.isArray(bg.featOption) && !bg.featOption.includes(draft.backgroundFeatOption)) return `Choose the crafting specialty from ${bg.name}.`;
  return undefined;
}
/** The draft's background boosts: two, unless the background says otherwise. */
export function backgroundBoosts(draft: BackgroundChoices & { backgroundFixedBoost: AttributeKey; backgroundFreeBoost: AttributeKey; backgroundThirdBoost?: AttributeKey }): AttributeKey[] {
  const count = resolveBuilderBackground(draft).boosts ?? 2;
  return [...new Set([draft.backgroundFixedBoost, draft.backgroundFreeBoost, draft.backgroundThirdBoost].slice(0, count))].filter((k) => k !== undefined);
}
/** A common background that leaves nothing to choose, for feats that grant one whole. */
export const isPlainBackground = (b: BackgroundOption) => !b.rarity && !b.loreChoice && !b.skillChoice && !b.featOption;
