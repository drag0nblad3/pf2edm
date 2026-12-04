import type { BackgroundOption } from './types';

export const BUILDER_BACKGROUNDS: BackgroundOption[] = [
  { name: 'Pathfinder Hopeful', boostOptions: ['str', 'dex', 'con', 'int', 'wis', 'cha'], trainedSkill: 'society', loreName: 'Pathfinder Society Lore', bonusFeat: 'Additional Lore', summary: 'Trained at the Grand Lodge for field expeditions.' },
  { name: 'Field Medic', boostOptions: ['con', 'wis'], trainedSkill: 'medicine', loreName: 'Warfare Lore', bonusFeat: 'Battle Medicine', summary: 'Veteran healer skilled at patching wounds mid-fight.' },
  { name: 'Warrior', boostOptions: ['str', 'con'], trainedSkill: 'intimidation', loreName: 'Warfare Lore', bonusFeat: 'Intimidating Glare', summary: 'Hardened frontline fighter who commands the field.' },
  { name: 'Scholar', boostOptions: ['int', 'wis'], trainedSkill: 'arcana', loreName: 'Academia Lore', bonusFeat: 'Assurance', summary: 'Archivist and researcher of ancient Golarion lore.' },
  { name: 'Scout', boostOptions: ['dex', 'wis'], trainedSkill: 'survival', loreName: 'Terrain Lore', bonusFeat: 'Forager', summary: 'Wilderness tracker and expedition pathfinder.' },
  { name: 'Acolyte', boostOptions: ['int', 'wis'], trainedSkill: 'religion', loreName: 'Scribing Lore', bonusFeat: 'Student of the Canon', summary: 'Devoted keeper of temple rites and divine texts.' },
  { name: 'Criminal', boostOptions: ['dex', 'int'], trainedSkill: 'stealth', loreName: 'Underworld Lore', bonusFeat: 'Experienced Smuggler', summary: 'Sharp-eyed infiltrator familiar with back-alley plots.' },
  { name: 'Acrobat', boostOptions: ['str', 'dex'], trainedSkill: 'acrobatics', loreName: 'Circus Lore', bonusFeat: 'Cat Fall', summary: 'Agile performer comfortable on ledges and rooftops.' },
  { name: 'Noble', boostOptions: ['int', 'cha'], trainedSkill: 'society', loreName: 'Heraldry Lore', bonusFeat: 'Courtly Graces', summary: 'Well-connected diplomat versed in Absalom politics.' },
  { name: 'Animal Whisperer', boostOptions: ['wis', 'cha'], trainedSkill: 'nature', loreName: 'Plains Lore', bonusFeat: 'Train Animal', summary: 'Natural bond with beasts and loyal companions.' },
  { name: 'Entertainer', boostOptions: ['dex', 'cha'], trainedSkill: 'performance', loreName: 'Theater Lore', bonusFeat: 'Fascinating Performance', summary: 'Charismatic storyteller who sways crowds.' },
  { name: 'Herbalist', boostOptions: ['con', 'wis'], trainedSkill: 'nature', loreName: 'Herbalism Lore', bonusFeat: 'Natural Medicine', summary: 'Forager of poultices, remedies, and botanical cures.' },
];
