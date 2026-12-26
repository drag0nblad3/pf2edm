import type { BackgroundOption } from './types';

export const BUILDER_BACKGROUNDS: BackgroundOption[] = [
  { name: 'Pathfinder Hopeful', boostOptions: ['str', 'dex', 'con', 'int', 'wis', 'cha'], trainedSkill: 'society', loreName: 'Pathfinder Society Lore', bonusFeat: 'Additional Lore', summary: 'Trained at the Grand Lodge for field expeditions.' },
  // Pinned Player Core backgrounds used by ordinary builds as well as pregens.
  { name: 'Farmhand', boostOptions: ['con','wis'], trainedSkill: 'athletics', loreName: 'Farming Lore', bonusFeat: 'Assurance (Athletics)', summary: 'Trained in farm work and seasonal cycles.' },
  { name: 'Merchant', boostOptions: ['cha','int'], trainedSkill: 'diplomacy', loreName: 'Mercantile Lore', bonusFeat: 'Bargain Hunter', summary: 'Experienced trader and negotiator.' },
  { name: 'Hunter', boostOptions: ['dex','wis'], trainedSkill: 'survival', loreName: 'Tanning Lore', bonusFeat: 'Survey Wildlife', summary: 'Experienced in stalking and preparing game.' },
  { name:'Street Urchin',boostOptions:['con','dex'],trainedSkill:'thievery',loreName:'Absalom Lore',loreChoice:true,bonusFeat:'',omittedFeat:'Pickpocket',summary:'Survived on the streets of a major city.' },
  { name:'Nomad',boostOptions:['con','wis'],trainedSkill:'survival',loreName:'Hills Lore',loreChoice:true,bonusFeat:'Assurance (Survival)',summary:'Traveled far and learned to survive in the wild.' },
  { name:'Cultist',boostOptions:['cha','int'],trainedSkill:'occultism',loreName:'Cult Lore',loreChoice:true,bonusFeat:'Schooled in Secrets',summary:'Learned the rites and secrets of a cult.' },
  { name:'Martial Disciple',boostOptions:['str','dex'],trainedSkill:'acrobatics',loreName:'Warfare Lore',martialTrainingChoice:true,bonusFeat:'Cat Fall',summary:'Studied martial arts and military disciplines.' },
  { name:'Emissary',boostOptions:['cha','int'],trainedSkill:'society',loreName:'Absalom Lore',loreChoice:true,bonusFeat:'Multilingual',summary:'Traveled as a diplomat or messenger.' },
  { name: 'Field Medic', boostOptions: ['con', 'wis'], trainedSkill: 'medicine', loreName: 'Warfare Lore', bonusFeat: 'Battle Medicine', summary: 'Veteran healer skilled at patching wounds mid-fight.' },
  { name: 'Warrior', boostOptions: ['str', 'con'], trainedSkill: 'intimidation', loreName: 'Warfare Lore', bonusFeat: 'Intimidating Glare', summary: 'Hardened frontline fighter who commands the field.' },
  { name: 'Scholar', boostOptions: ['int', 'wis'], trainedSkill: 'arcana', loreName: 'Academia Lore', bonusFeat: 'Assurance', summary: 'Archivist and researcher of ancient Golarion lore.' },
  { name: 'Scout', boostOptions: ['dex', 'wis'], trainedSkill: 'survival', loreName: 'Terrain Lore', loreChoice:true, bonusFeat: 'Forager', summary: 'Wilderness tracker and expedition pathfinder.' },
  { name: 'Acolyte', boostOptions: ['int', 'wis'], trainedSkill: 'religion', loreName: 'Scribing Lore', bonusFeat: 'Student of the Canon', summary: 'Devoted keeper of temple rites and divine texts.' },
  { name: 'Criminal', boostOptions: ['dex', 'int'], trainedSkill: 'stealth', loreName: 'Underworld Lore', bonusFeat: 'Experienced Smuggler', summary: 'Sharp-eyed infiltrator familiar with back-alley plots.' },
  { name: 'Acrobat', boostOptions: ['str', 'dex'], trainedSkill: 'acrobatics', loreName: 'Circus Lore', bonusFeat: 'Cat Fall', summary: 'Agile performer comfortable on ledges and rooftops.' },
  { name: 'Noble', boostOptions: ['int', 'cha'], trainedSkill: 'society', loreName: 'Heraldry Lore', bonusFeat: 'Courtly Graces', summary: 'Well-connected diplomat versed in Absalom politics.' },
  { name: 'Animal Whisperer', boostOptions: ['wis', 'cha'], trainedSkill: 'nature', loreName: 'Plains Lore', bonusFeat: '', omittedFeat: 'Train Animal', summary: 'Natural bond with beasts and loyal companions.' },
  { name: 'Entertainer', boostOptions: ['dex', 'cha'], trainedSkill: 'performance', loreName: 'Theater Lore', bonusFeat: 'Fascinating Performance', summary: 'Charismatic storyteller who sways crowds.' },
  { name: 'Herbalist', boostOptions: ['con', 'wis'], trainedSkill: 'nature', loreName: 'Herbalism Lore', bonusFeat: 'Natural Medicine', summary: 'Forager of poultices, remedies, and botanical cures.' },
];

/** Resolve the same ordinary background choices for interactive and preset drafts. */
export function resolveBuilderBackground(draft:{backgroundName:string;backgroundLore?:string;backgroundAdditionalLore?:string;backgroundTraining?:'acrobatics'|'athletics'}):BackgroundOption{
 const base=BUILDER_BACKGROUNDS.find(b=>b.name===draft.backgroundName)??BUILDER_BACKGROUNDS[0];
 const lore=draft.backgroundLore?.trim();
 const additional=draft.backgroundAdditionalLore?.trim();
 const skill=base.martialTrainingChoice&&draft.backgroundTraining==='athletics'?'athletics':base.trainedSkill;
 return {...base,loreName:base.loreChoice&&lore&&/^.{1,70} Lore$/i.test(lore)?lore:base.loreName,trainedSkill:skill,
  bonusFeat:base.martialTrainingChoice&&skill==='athletics'?'Quick Jump':base.bonusFeat==='Additional Lore'&&additional&&/^.{1,70} Lore$/i.test(additional)?'Additional Lore ('+additional+')':base.bonusFeat};
}
