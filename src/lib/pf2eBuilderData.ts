import {
  AttributeKey,
  CharacterSheet,
  CompanionKind,
  CompanionProfile,
  ConsumableItem,
  ImportedFeat,
  PfsFaction,
  ProficiencyRank,
  SaveKey,
  ShieldProfile,
  SkillKey,
  SpellEntry,
  SpellcasterProfile,
  VisionType,
  WeaponAttack,
  WeaponGroup,
} from '../types/pf2e';
import { ALL_SKILLS } from './pf2eRules';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { createAnimalCompanion, createEidolon, createFamiliar } from './pf2eCompanions';
import { getClassProgressionProfile, getWeaponSpecializationBonus } from './pf2eClassProgression';
import { nativeWeaponRank, nativeWeaponAccess, nativeWeaponProficiencyBonus, type WeaponCategory } from './ancestryWeapons';
import { chosenAncestryLanguages, resolveAncestryVision, validAncestryBoosts } from './ancestryRules';
import { lookupCompendiumFeat } from './pf2eRulesCompendium';
import { ancestrySourceEntries, sourceAncestry, sourceAncestryHpOverride, sourceBoostProfile, sourceHeritages, sourceRuleText, sourceVision } from './ancestrySource';
import { ancestryKey } from './ancestryRules';
import { buildHeritageCaster, type InnateTradition } from './ancestryEffects';
import { ancestryMovement, ancestrySpecialSenses, hasVoidHealing } from './ancestryPhysical';
import { ancestryLoreGrants, naturalSkillGrants, adaptedCantripPlan, validObsessionLore, ancestryTrainingPlan, ancestryChoiceKinds, ancestryChoiceTradition, resolveBonusFeat, buildAncestryCaster, ancestryMagicOptions, ancestrySpeedBonus, buildAncestryFeatWeapons, hasAncestryFeat, type AncestryChoices } from './ancestryFeats';
import { assignAncestryFeats, adoptedAccess, ancientElfDedication, buildHeritageWeapons, heritageGrantedFeats, heritageSkillRanks, isVersatileHuman, validHeritageGeneralFeat } from './ancestryProgression';

export interface AncestryOption {
  name: string;
  hp: number;
  speedFt: number;
  vision: VisionType;
  fixedBoosts: AttributeKey[];
  flaw?: AttributeKey;
  freeBoosts: number;
  rarity?: string;
  heritages: Array<{ name: string; visionOverride?: VisionType; hpBonus?: number; note: string; rarity?: string }>;
}

export interface BackgroundOption {
  name: string;
  boostOptions: AttributeKey[]; // Pick 1 from this list + 1 Free
  trainedSkill: SkillKey;
  loreName: string;
  bonusFeat: string;
  summary: string;
}

export interface ClassOption {
  name: string;
  hpPerLevel: number;
  keyAbilities: AttributeKey[];
  subclasses: string[];
  perceptionRank: ProficiencyRank;
  saves: Record<SaveKey, ProficiencyRank>;
  weaponProfLvl1: ProficiencyRank;
  armorProfLvl1: ProficiencyRank;
  baseTrainedSkills: number;
  autoSkills: SkillKey[];
  tradition?: 'arcane' | 'divine' | 'occult' | 'primal';
  castingType?: 'prepared' | 'spontaneous';
  isBoundedCaster?: boolean;
  defaultFocusSpells?: string[];
  autoFeats: string[];
  recommendedFeats: string[];
  defaultWeaponId: string;
  defaultSecondaryWeaponId?: string;
  defaultArmorId: string;
  defaultShieldId: string;
  defaultCompanionKind?: CompanionKind;
  portraitColor: string;
  roleSummary: string;
}

export interface WeaponCatalogItem {
  id: string;
  name: string;
  group: WeaponGroup;
  die: number;
  damageType: string;
  isRanged: boolean;
  rangeIncrementFt?: number;
  reachFt: number;
  reload: number;
  traits: string[];
  hands: 1 | 2;
  category?: WeaponCategory;
  rarity?: 'common'|'uncommon';
}

export interface ArmorCatalogItem {
  id: string;
  name: string;
  category: 'unarmored' | 'light' | 'medium' | 'heavy';
  acBonus: number;
  dexCap: number;
}

export interface ShieldCatalogItem {
  id: string;
  name: string;
  acBonus: number;
  hardness: number;
  maxHp: number;
}

const LEGACY_BUILDER_ANCESTRIES: AncestryOption[] = [
  {
    name: 'Human',
    hp: 8,
    speedFt: 25,
    vision: 'normal',
    fixedBoosts: [],
    freeBoosts: 2,
    heritages: [
      { name: 'Versatile Human', note: 'Gain a bonus 1st-level General Feat.' },
      { name: 'Skilled Human', note: 'Train in one chosen skill; become expert in that skill at level 5 (expert upgrade still requires manual adjudication).' },
      { name: 'Aiuvarin (Half-Elf)', visionOverride: 'low-light', note: 'Low-Light Vision and Elf ancestry access.' },
      { name: 'Dromaar (Half-Orc)', visionOverride: 'low-light', note: 'Low-Light Vision and Orc ancestry access.' },
    ],
  },
  {
    name: 'Elf',
    hp: 6,
    speedFt: 30,
    vision: 'low-light',
    fixedBoosts: ['dex', 'int'],
    flaw: 'con',
    freeBoosts: 1,
    heritages: [
      { name: 'Cavern Elf', visionOverride: 'darkvision', note: 'Upgrade vision to full Darkvision.' },
      { name: 'Woodland Elf', note: 'Stride smoothly through forest terrain & Climb.' },
      { name: 'Seer Elf', note: 'Innate Detect Magic cantrip and +1 to Identify Magic.' },
      { name: 'Whisper Elf', note: 'Keen hearing (+2 to Seek hidden creatures).' },
    ],
  },
  {
    name: 'Dwarf',
    hp: 10,
    speedFt: 20,
    vision: 'darkvision',
    fixedBoosts: ['con', 'wis'],
    flaw: 'cha',
    freeBoosts: 1,
    heritages: [
      { name: 'Rock Dwarf', note: '+2 circumstance bonus vs Shove and Trip.' },
      { name: 'Strong-Blooded Dwarf', note: 'Poison resistance and faster poison recovery.' },
      { name: 'Forge Dwarf', note: 'Fire resistance equal to half your level.' },
      { name: 'Ancient-Blooded Dwarf', note: 'Reaction to gain +1 vs magical saving throws.' },
    ],
  },
  {
    name: 'Gnome',
    hp: 8,
    speedFt: 25,
    vision: 'low-light',
    fixedBoosts: ['con', 'cha'],
    flaw: 'str',
    freeBoosts: 1,
    heritages: [
      { name: 'Fey-Touched Gnome', note: 'Gain an innate Primal cantrip.' },
      { name: 'Umbral Gnome', visionOverride: 'darkvision', note: 'Upgrade vision to full Darkvision.' },
      { name: 'Sensate Gnome', note: 'Imprecise scent 30 ft and +2 to Seek hidden foes.' },
      { name: 'Wellspring Gnome', note: 'Gain an innate Arcane, Divine, or Occult cantrip.' },
    ],
  },
  {
    name: 'Goblin',
    hp: 6,
    speedFt: 25,
    vision: 'darkvision',
    fixedBoosts: ['dex', 'cha'],
    flaw: 'wis',
    freeBoosts: 1,
    heritages: [
      { name: 'Unbreakable Goblin', hpBonus: 4, note: '10 Ancestry HP and halved falling damage.' },
      { name: 'Charhide Goblin', note: 'Fire resistance and easier fire persistent recovery.' },
      { name: 'Razortooth Goblin', note: '1d6 Finesse Jaws unarmed Strike.' },
      { name: 'Snow Goblin', note: 'Cold resistance equal to half your level.' },
    ],
  },
  {
    name: 'Halfling',
    hp: 6,
    speedFt: 25,
    vision: 'normal',
    fixedBoosts: ['dex', 'wis'],
    flaw: 'str',
    freeBoosts: 1,
    heritages: [
      { name: 'Gutsy Halfling', note: 'Upgrade successes against emotion/fear effects to critical successes.' },
      { name: 'Twilight Halfling', visionOverride: 'low-light', note: 'Low-Light Vision.' },
      { name: 'Hillock Halfling', note: 'Recover extra HP during 10-minute Treat Wounds.' },
      { name: 'Wildwood Halfling', note: 'Ignore difficult terrain from foliage and undergrowth.' },
    ],
  },
  {
    name: 'Leshy',
    hp: 8,
    speedFt: 25,
    vision: 'low-light',
    fixedBoosts: ['con', 'wis'],
    flaw: 'int',
    freeBoosts: 1,
    heritages: [
      { name: 'Leaf Leshy', note: 'Take zero falling damage as you glide softly down.' },
      { name: 'Fungus Leshy', visionOverride: 'darkvision', note: 'Darkvision adapted to subterranean vaults.' },
      { name: 'Vine Leshy', note: 'Climb without needing free hands.' },
      { name: 'Cactus Leshy', note: '1d6 Finesse Spine unarmed attack.' },
    ],
  },
  {
    name: 'Orc',
    hp: 10,
    speedFt: 25,
    vision: 'darkvision',
    fixedBoosts: [],
    freeBoosts: 2,
    heritages: [
      { name: 'Hold-Scarred Orc', hpBonus: 2, note: '12 Ancestry HP and Diehard feat.' },
      { name: 'Battle-Ready Orc', note: 'Trained in Intimidation and Intimidating Glare.' },
      { name: 'Badlands Orc', note: 'Ignore harsh heat and Hustle twice as long.' },
      { name: 'Rainfall Orc', note: 'Swim proficiency and +1 vs disease.' },
    ],
  },
  {
    name: 'Catfolk',
    hp: 8,
    speedFt: 25,
    vision: 'low-light',
    fixedBoosts: ['dex', 'cha'],
    flaw: 'wis',
    freeBoosts: 1,
    heritages: [
      { name: 'Hunting Catfolk', note: 'Imprecise scent 30 ft and Track bonus.' },
      { name: 'Clawed Catfolk', note: '1d6 Agile Finesse Claw unarmed attacks.' },
      { name: 'Liminal Catfolk', note: 'Innate Detect Magic and +1 vs occult effects.' },
      { name: 'Nine Lives Catfolk', note: 'Gain Diehard; recovery checks do not add your dying value to the DC. Recovery benefit requires manual adjudication.' },
    ],
  },
  {
    name: 'Kobold',
    hp: 6,
    speedFt: 25,
    vision: 'darkvision',
    fixedBoosts: ['dex', 'cha'],
    flaw: 'con',
    freeBoosts: 1,
    heritages: [
      { name: 'Dragonscaled Kobold', note: 'Energy resistance matching your draconic exemplar.' },
      { name: 'Spellhorn Kobold', note: 'Choose a common arcane innate cantrip.' },
      { name: 'Caveclimber Kobold', note: '+1 to Athletics checks to Climb.' },
      { name: 'Strongjaw Kobold', note: '1d6 Finesse Jaws unarmed Strike.' },
    ],
  },
];

// Only expose native ancestry options with a representable boost profile and a native
// heritage. Retain existing legacy choices while the source snapshot is bootstrapped.
function sourceBackedAncestry(legacy:AncestryOption):AncestryOption {
  const record=sourceAncestry(legacy.name);
  if(!record)return legacy;
  const profile=sourceBoostProfile(record);
  const hp=record.system.hp??legacy.hp;
  const heritages=[...legacy.heritages];
  for(const h of sourceHeritages(record.name)){
    const index=heritages.findIndex(x=>ancestryKey(x.name)===ancestryKey(h.name));
    const override=sourceAncestryHpOverride(h);
    const entry={name:index>=0?heritages[index].name:h.name,rarity:h.system.traits.rarity,
      hpBonus:override===undefined?undefined:override-hp,
      note:sourceRuleText(h)+' (Other effects may require manual adjudication.)'};
    if(index>=0)heritages[index]=entry;else heritages.push(entry);
  }
  return {...legacy,...profile,hp,speedFt:record.system.speed??legacy.speedFt,
    vision:sourceVision(record.system.vision)??legacy.vision,rarity:record.system.traits.rarity,heritages};
}
export const BUILDER_ANCESTRIES:AncestryOption[]=[
  ...LEGACY_BUILDER_ANCESTRIES.map(sourceBackedAncestry),
  ...ancestrySourceEntries.flatMap(e=>{
    if(e.type!=='ancestry'||LEGACY_BUILDER_ANCESTRIES.some(a=>ancestryKey(a.name)===ancestryKey(e.name)))return [];
    const profile=sourceBoostProfile(e),vision=sourceVision(e.system.vision);
    if(!profile||!vision||e.system.hp===undefined||e.system.speed===undefined||!sourceHeritages(e.name).some(h=>h.system.ancestry!==null))return [];
    return [sourceBackedAncestry({name:e.name,hp:e.system.hp,speedFt:e.system.speed,vision,...profile,heritages:[]})];
  }),
];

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

export const BUILDER_CLASSES: ClassOption[] = [
  {
    name: 'Fighter',
    hpPerLevel: 10,
    keyAbilities: ['str', 'dex'],
    subclasses: ['Weapon Master', 'Sword & Board', 'Two-Handed Striker', 'Archer'],
    perceptionRank: 4,
    saves: { fortitude: 4, reflex: 4, will: 2 },
    weaponProfLvl1: 4,
    armorProfLvl1: 2,
    baseTrainedSkills: 3,
    autoSkills: ['athletics'],
    autoFeats: ['Reactive Strike', 'Shield Block', 'Bravery'],
    recommendedFeats: ['Sudden Charge', 'Vicious Swing', 'Double Slice', 'Slam Down', 'Intimidating Strike', 'Toughness'],
    defaultWeaponId: 'longsword',
    defaultSecondaryWeaponId: 'shortbow',
    defaultArmorId: 'breastplate',
    defaultShieldId: 'steel_shield',
    portraitColor: '#C96D5A',
    roleSummary: 'Expert weapon accuracy (+2 over other martials) and Reactive Strike control.',
  },
  {
    name: 'Cleric',
    hpPerLevel: 8,
    keyAbilities: ['wis'],
    subclasses: ['Warpriest', 'Cloistered Cleric'],
    perceptionRank: 2,
    saves: { fortitude: 2, reflex: 2, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 2,
    autoSkills: ['religion', 'medicine'],
    tradition: 'divine',
    castingType: 'prepared',
    defaultFocusSpells: ['Fire Ray'],
    autoFeats: ['Shield Block'],
    recommendedFeats: ['Healing Hands', 'Battle Medicine', 'Reach Spell', 'Toughness', 'Familiar'],
    defaultWeaponId: 'scimitar',
    defaultArmorId: 'breastplate',
    defaultShieldId: 'steel_shield',
    portraitColor: '#D8AD5C',
    roleSummary: 'Divine prepared spellcaster with Healing Font and strong Will saves.',
  },
  {
    name: 'Rogue',
    hpPerLevel: 8,
    keyAbilities: ['dex', 'str', 'cha', 'int'],
    subclasses: ['Thief Racket', 'Ruffian Racket', 'Scoundrel Racket', 'Mastermind Racket'],
    perceptionRank: 4,
    saves: { fortitude: 2, reflex: 4, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 7,
    autoSkills: ['stealth', 'thievery', 'acrobatics'],
    autoFeats: ['Surprise Attack'],
    recommendedFeats: ['Nimble Dodge', 'Tumble Behind', 'Mobility', 'Gang Up', 'Quick Draw', 'Cat Fall'],
    defaultWeaponId: 'rapier',
    defaultSecondaryWeaponId: 'shortbow',
    defaultArmorId: 'studded_leather',
    defaultShieldId: 'none',
    portraitColor: '#69B387',
    roleSummary: 'Skill master with Sneak Attack precision damage against Off-Guard foes.',
  },
  {
    name: 'Wizard',
    hpPerLevel: 6,
    keyAbilities: ['int'],
    subclasses: ['School of Battle Magic', 'School of Ars Grammatica', 'School of Unified Magical Theory'],
    perceptionRank: 2,
    saves: { fortitude: 2, reflex: 2, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 2,
    autoSkills: ['arcana'],
    tradition: 'arcane',
    castingType: 'prepared',
    defaultFocusSpells: ['Force Bolt'],
    autoFeats: [],
    recommendedFeats: ['Reach Spell', 'Familiar', 'Toughness', 'Battle Medicine'],
    defaultWeaponId: 'staff',
    defaultArmorId: 'explorers_clothing',
    defaultShieldId: 'none',
    portraitColor: '#6D8FD4',
    roleSummary: 'Arcane prepared caster with unmatched AoE, utility, and Summon versatility.',
  },
  {
    name: 'Ranger',
    hpPerLevel: 10,
    keyAbilities: ['dex', 'str'],
    subclasses: ['Precision Edge', 'Flurry Edge', 'Outwit Edge'],
    perceptionRank: 4,
    saves: { fortitude: 4, reflex: 4, will: 2 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 4,
    autoSkills: ['nature', 'survival'],
    autoFeats: ['Hunt Prey'],
    recommendedFeats: ['Hunted Shot', 'Animal Companion', 'Mature Animal Companion', 'Quick Draw', 'Twin Takedown', 'Toughness'],
    defaultWeaponId: 'longbow',
    defaultSecondaryWeaponId: 'shortsword',
    defaultArmorId: 'studded_leather',
    defaultShieldId: 'none',
    portraitColor: '#8B9A62',
    roleSummary: 'Relentless hunter with Hunt Prey, multi-shot volleys, or loyal Animal Companion.',
  },
  {
    name: 'Barbarian',
    hpPerLevel: 12,
    keyAbilities: ['str'],
    subclasses: ['Fury Instinct', 'Dragon Instinct', 'Giant Instinct', 'Spirit Instinct'],
    perceptionRank: 4,
    saves: { fortitude: 4, reflex: 2, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 3,
    autoSkills: ['athletics'],
    autoFeats: ['Rage'],
    recommendedFeats: ['Sudden Charge', 'Vicious Swing', 'Intimidating Glare', 'Toughness', 'Cat Fall'],
    defaultWeaponId: 'greatsword',
    defaultArmorId: 'hide',
    defaultShieldId: 'none',
    portraitColor: '#C4594B',
    roleSummary: '12 HP/level bruiser with Remastered Free-Action Rage and massive melee damage.',
  },
  {
    name: 'Bard',
    hpPerLevel: 8,
    keyAbilities: ['cha'],
    subclasses: ['Maestro Muse', 'Polymath Muse', 'Warrior Muse', 'Enigma Muse'],
    perceptionRank: 4,
    saves: { fortitude: 2, reflex: 2, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 4,
    autoSkills: ['occultism', 'performance'],
    tradition: 'occult',
    castingType: 'spontaneous',
    defaultFocusSpells: ['Courageous Anthem'],
    autoFeats: [],
    recommendedFeats: ['Reach Spell', 'Familiar', 'Battle Medicine', 'Toughness', 'Intimidating Glare'],
    defaultWeaponId: 'rapier',
    defaultSecondaryWeaponId: 'shortbow',
    defaultArmorId: 'studded_leather',
    defaultShieldId: 'none',
    portraitColor: '#B57BC7',
    roleSummary: 'Occult spontaneous caster elevating the whole party with Courageous Anthem.',
  },
  {
    name: 'Champion',
    hpPerLevel: 10,
    keyAbilities: ['str', 'dex'],
    subclasses: ['Justice Cause', 'Redemption Cause', 'Liberation Cause'],
    perceptionRank: 2,
    saves: { fortitude: 4, reflex: 2, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 2,
    autoSkills: ['religion', 'athletics'],
    defaultFocusSpells: ['Lay on Hands'],
    autoFeats: ['Shield Block', 'Retributive Strike'],
    recommendedFeats: ['Cavalier Dedication', 'Sudden Charge', 'Battle Medicine', 'Toughness'],
    defaultWeaponId: 'longsword',
    defaultArmorId: 'half_plate',
    defaultShieldId: 'steel_shield',
    portraitColor: '#E0B85A',
    roleSummary: 'Heavy-armor defender with Champion’s Reaction damage reduction and Lay on Hands.',
  },
  {
    name: 'Druid',
    hpPerLevel: 8,
    keyAbilities: ['wis'],
    subclasses: ['Animal Order', 'Storm Order', 'Leaf Order', 'Untamed Order'],
    perceptionRank: 2,
    saves: { fortitude: 2, reflex: 2, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 2,
    autoSkills: ['nature'],
    tradition: 'primal',
    castingType: 'prepared',
    autoFeats: ['Shield Block'],
    recommendedFeats: ['Animal Companion', 'Mature Animal Companion', 'Reach Spell', 'Battle Medicine', 'Familiar'],
    defaultWeaponId: 'staff',
    defaultArmorId: 'hide',
    defaultShieldId: 'wooden_shield',
    portraitColor: '#5B9E74',
    roleSummary: 'Primal prepared caster commanding nature magic, healing, and Animal Companions.',
  },
  {
    name: 'Monk',
    hpPerLevel: 10,
    keyAbilities: ['dex', 'str'],
    subclasses: ['Mountain Stance', 'Tiger Stance', 'Crane Stance', 'Dragon Stance'],
    perceptionRank: 2,
    saves: { fortitude: 4, reflex: 4, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 4,
    baseTrainedSkills: 4,
    autoSkills: ['acrobatics', 'athletics'],
    autoFeats: ['Flurry of Blows'],
    recommendedFeats: ['Mobility', 'Cat Fall', 'Toughness', 'Battle Medicine'],
    defaultWeaponId: 'fist',
    defaultArmorId: 'unarmored',
    defaultShieldId: 'none',
    portraitColor: '#5DA6A8',
    roleSummary: 'Unarmored Expert AC, all Expert saves, and 1-action Flurry of Blows.',
  },
  {
    name: 'Sorcerer',
    hpPerLevel: 6,
    keyAbilities: ['cha'],
    subclasses: ['Draconic (Arcane)', 'Angelic (Divine)', 'Elemental (Primal)', 'Aberrant (Occult)'],
    perceptionRank: 2,
    saves: { fortitude: 2, reflex: 2, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 2,
    autoSkills: ['intimidation'],
    tradition: 'arcane',
    castingType: 'spontaneous',
    autoFeats: [],
    recommendedFeats: ['Reach Spell', 'Familiar', 'Toughness', 'Intimidating Glare'],
    defaultWeaponId: 'staff',
    defaultArmorId: 'explorers_clothing',
    defaultShieldId: 'none',
    portraitColor: '#C97B55',
    roleSummary: 'Flexible spontaneous spellcaster with deep slot pools and bloodline magic.',
  },
  {
    name: 'Summoner',
    hpPerLevel: 10,
    keyAbilities: ['cha'],
    subclasses: ['Dragon Eidolon', 'Beast Eidolon', 'Angel Eidolon', 'Devotion Phantom', 'Construct Eidolon'],
    perceptionRank: 2,
    saves: { fortitude: 4, reflex: 2, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 3,
    autoSkills: ['arcana', 'intimidation'],
    tradition: 'arcane',
    castingType: 'spontaneous',
    isBoundedCaster: true,
    defaultFocusSpells: ['Boost Eidolon', 'Reinforce Eidolon'],
    autoFeats: ['Act Together'],
    recommendedFeats: ['Reach Spell', 'Battle Medicine', 'Toughness'],
    defaultWeaponId: 'dagger',
    defaultArmorId: 'explorers_clothing',
    defaultShieldId: 'none',
    defaultCompanionKind: 'eidolon',
    portraitColor: '#9A78C8',
    roleSummary: 'Fights in tandem with a bonded Eidolon sharing HP, MAP, and Act Together.',
  },
  {
    name: 'Magus',
    hpPerLevel: 8,
    keyAbilities: ['str', 'dex'],
    subclasses: ['Inexorable Iron', 'Sparkling Targe', 'Laughing Shadow', 'Starlit Span'],
    perceptionRank: 2,
    saves: { fortitude: 4, reflex: 2, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 2,
    autoSkills: ['arcana', 'athletics'],
    tradition: 'arcane',
    castingType: 'prepared',
    isBoundedCaster: true,
    autoFeats: ['Spellstrike'],
    recommendedFeats: ['Sudden Charge', 'Shield Block', 'Reach Spell', 'Toughness'],
    defaultWeaponId: 'longsword',
    defaultArmorId: 'breastplate',
    defaultShieldId: 'none',
    portraitColor: '#5B84B8',
    roleSummary: 'Arcane sword-and-spell striker channeling spells directly through Spellstrike.',
  },
  {
    name: 'Swashbuckler',
    hpPerLevel: 10,
    keyAbilities: ['dex'],
    subclasses: ['Braggart', 'Fencer', 'Gymnast', 'Wit'],
    perceptionRank: 4,
    saves: { fortitude: 2, reflex: 4, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 4,
    autoSkills: ['acrobatics'],
    autoFeats: ['Confident Finisher'],
    recommendedFeats: ['Nimble Dodge', 'Tumble Behind', 'Mobility', 'Intimidating Glare'],
    defaultWeaponId: 'rapier',
    defaultArmorId: 'studded_leather',
    defaultShieldId: 'buckler',
    portraitColor: '#D1788C',
    roleSummary: 'Daring skirmisher dealing precision Finisher damage even on failed rolls.',
  },
  {
    name: 'Investigator',
    hpPerLevel: 8,
    keyAbilities: ['int'],
    subclasses: ['Empiricism', 'Forensic Medicine', 'Alchemical Sciences', 'Interrogation'],
    perceptionRank: 4,
    saves: { fortitude: 2, reflex: 4, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 5,
    autoSkills: ['society', 'medicine'],
    autoFeats: ['Devise a Stratagem'],
    recommendedFeats: ['Battle Medicine', 'Quick Draw', 'Cat Fall', 'Toughness'],
    defaultWeaponId: 'rapier',
    defaultSecondaryWeaponId: 'shortbow',
    defaultArmorId: 'studded_leather',
    defaultShieldId: 'none',
    portraitColor: '#7A99A8',
    roleSummary: 'Master detective who pre-rolls attacks with Devise a Stratagem.',
  },
  {
    name: 'Thaumaturge',
    hpPerLevel: 8,
    keyAbilities: ['cha'],
    subclasses: ['Weapon Implement', 'Amulet Implement', 'Lantern Implement', 'Tome Implement'],
    perceptionRank: 4,
    saves: { fortitude: 4, reflex: 2, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 3,
    autoSkills: ['arcana', 'occultism', 'religion', 'nature'],
    autoFeats: ['Exploit Vulnerability'],
    recommendedFeats: ['Toughness', 'Shield Block', 'Intimidating Glare', 'Battle Medicine'],
    defaultWeaponId: 'longsword',
    defaultArmorId: 'breastplate',
    defaultShieldId: 'none',
    portraitColor: '#BA8550',
    roleSummary: 'Occult monster-hunter triggering custom weaknesses via Exploit Vulnerability.',
  },
  {
    name: 'Witch',
    hpPerLevel: 6,
    keyAbilities: ['int'],
    subclasses: ['Silence in Snow (Primal)', 'Spinner of Threads (Occult)', 'Faith’s Flamekeeper (Divine)', 'Starless Shadow (Occult)'],
    perceptionRank: 2,
    saves: { fortitude: 2, reflex: 2, will: 4 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 3,
    autoSkills: ['occultism'],
    tradition: 'occult',
    castingType: 'prepared',
    autoFeats: ['Familiar'],
    recommendedFeats: ['Reach Spell', 'Battle Medicine', 'Toughness'],
    defaultWeaponId: 'staff',
    defaultArmorId: 'explorers_clothing',
    defaultShieldId: 'none',
    defaultCompanionKind: 'familiar',
    portraitColor: '#786BA8',
    roleSummary: 'Patron-bound prepared caster accompanied by a magical Familiar minion.',
  },
  {
    name: 'Kineticist',
    hpPerLevel: 8,
    keyAbilities: ['con'],
    subclasses: ['Fire Gate', 'Earth Gate', 'Air Gate', 'Water Gate', 'Wood Gate', 'Metal Gate'],
    perceptionRank: 2,
    saves: { fortitude: 4, reflex: 4, will: 2 },
    weaponProfLvl1: 2,
    armorProfLvl1: 2,
    baseTrainedSkills: 3,
    autoSkills: ['nature'],
    autoFeats: ['Elemental Blast'],
    recommendedFeats: ['Toughness', 'Cat Fall', 'Battle Medicine'],
    defaultWeaponId: 'dagger',
    defaultArmorId: 'studded_leather',
    defaultShieldId: 'none',
    portraitColor: '#4E9DA6',
    roleSummary: 'CON-based elemental channeler unleashing unlimited Elemental Blasts.',
  },
];

export const WEAPON_CATALOG: WeaponCatalogItem[] = [
  { id: 'longsword', name: 'Longsword', group: 'sword', die: 8, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Versatile P'], hands: 1 },
  { id: 'greatsword', name: 'Greatsword', group: 'sword', die: 12, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Versatile P'], hands: 2 },
  { id: 'rapier', name: 'Rapier', group: 'sword', die: 6, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Deadly d8', 'Disarm', 'Finesse'], hands: 1 },
  { id: 'scimitar', name: 'Scimitar', group: 'sword', die: 6, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Forceful', 'Sweep'], hands: 1 },
  { id: 'shortsword', name: 'Shortsword', group: 'sword', die: 6, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Versatile S'], hands: 1 },
  { id: 'halberd', name: 'Halberd', group: 'polearm', die: 10, damageType: 'piercing', isRanged: false, reachFt: 10, reload: 0, traits: ['Reach', 'Versatile S'], hands: 2 },
  { id: 'battleaxe', name: 'Battle Axe', group: 'axe', die: 8, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Sweep'], hands: 1 },
  { id: 'warhammer', name: 'Warhammer', group: 'hammer', die: 8, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Shove'], hands: 1 },
  { id: 'dagger', name: 'Dagger', group: 'knife', die: 4, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Thrown 10 ft', 'Versatile S'], hands: 1 },
  { id: 'staff', name: 'Staff', group: 'club', die: 4, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Two-Hand d8'], hands: 1 },
  { id: 'fist', name: 'Unarmed Strike', group: 'brawling', die: 6, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Unarmed'], hands: 1 },
  { id: 'shortbow', name: 'Shortbow', group: 'bow', die: 6, damageType: 'piercing', isRanged: true, rangeIncrementFt: 60, reachFt: 5, reload: 0, traits: ['Deadly d10'], hands: 2 },
  { id: 'longbow', name: 'Longbow', group: 'bow', die: 8, damageType: 'piercing', isRanged: true, rangeIncrementFt: 100, reachFt: 5, reload: 0, traits: ['Deadly d10', 'Volley 30 ft'], hands: 2 },
  { id: 'crossbow', name: 'Crossbow', group: 'crossbow', die: 8, damageType: 'piercing', isRanged: true, rangeIncrementFt: 120, reachFt: 5, reload: 1, traits: ['Reload 1'], hands: 2 },
  { id:'clan-dagger',name:'Clan Dagger',group:'knife',die:4,damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['Agile','Dwarf','Parry','Versatile B'],hands:1,category:'simple',rarity:'uncommon' },
  { id:'dogslicer',name:'Dogslicer',group:'sword',die:6,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:['Agile','Backstabber','Finesse','Goblin'],hands:1,category:'martial',rarity:'uncommon' },
  { id:'horsechopper',name:'Horsechopper',group:'polearm',die:8,damageType:'slashing',isRanged:false,reachFt:10,reload:0,traits:['Goblin','Reach','Trip','Versatile P'],hands:2,category:'martial',rarity:'uncommon' },
  { id:'gnome-flickmace',name:'Gnome Flickmace',group:'flail',die:6,damageType:'bludgeoning',isRanged:false,reachFt:10,reload:0,traits:['Gnome','Reach','Sweep'],hands:1,category:'advanced',rarity:'uncommon' },
  { id:'halfling-sling-staff',name:'Halfling Sling Staff',group:'sling',die:10,damageType:'bludgeoning',isRanged:true,rangeIncrementFt:80,reachFt:5,reload:1,traits:['Halfling','Propulsive'],hands:2,category:'martial',rarity:'uncommon' },
  { id:'elven-curve-blade',name:'Elven Curve Blade',group:'sword',die:8,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:['Elf','Finesse','Forceful'],hands:2,category:'martial',rarity:'uncommon' },
  { id:'orc-knuckle-dagger',name:'Orc Knuckle Dagger',group:'knife',die:6,damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['Agile','Disarm','Orc'],hands:1,category:'martial',rarity:'uncommon' },
  { id:'pick',name:'Pick',group:'pick',die:6,damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['Fatal d10'],hands:1,category:'martial' },
  { id:'sling',name:'Sling',group:'sling',die:6,damageType:'bludgeoning',isRanged:true,rangeIncrementFt:50,reachFt:5,reload:1,traits:['Propulsive'],hands:1,category:'simple' },
  { id:'glaive',name:'Glaive',group:'polearm',die:8,damageType:'slashing',isRanged:false,reachFt:10,reload:0,traits:['Deadly d8','Forceful','Reach'],hands:2,category:'martial' },
  { id:'kukri',name:'Kukri',group:'knife',die:6,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:['Agile','Finesse','Trip'],hands:1,category:'martial',rarity:'uncommon' },
  { id:'greataxe',name:'Greataxe',group:'axe',die:12,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:['Sweep'],hands:2,category:'martial' },
];
export function builderWeaponCategory(item:WeaponCatalogItem):WeaponCategory{
 return item.category??(item.id==='fist'?'unarmed':['dagger','staff','crossbow'].includes(item.id)?'simple':'martial');
}
export function builderWeaponAccess(item:WeaponCatalogItem,feats:readonly Pick<ImportedFeat,'name'>[],gmAccess=false){
 return nativeWeaponAccess({...item,category:builderWeaponCategory(item)},feats,gmAccess);
}


export const ARMOR_CATALOG: ArmorCatalogItem[] = [
  { id: 'unarmored', name: 'Unarmored', category: 'unarmored', acBonus: 0, dexCap: 10 },
  { id: 'explorers_clothing', name: "Explorer's Clothing", category: 'unarmored', acBonus: 0, dexCap: 5 },
  { id: 'leather', name: 'Leather Armor', category: 'light', acBonus: 1, dexCap: 4 },
  { id: 'studded_leather', name: 'Studded Leather', category: 'light', acBonus: 2, dexCap: 3 },
  { id: 'chain_shirt', name: 'Chain Shirt', category: 'light', acBonus: 2, dexCap: 3 },
  { id: 'hide', name: 'Hide Armor', category: 'medium', acBonus: 3, dexCap: 2 },
  { id: 'breastplate', name: 'Breastplate', category: 'medium', acBonus: 4, dexCap: 1 },
  { id: 'half_plate', name: 'Half Plate', category: 'heavy', acBonus: 5, dexCap: 1 },
  { id: 'full_plate', name: 'Full Plate', category: 'heavy', acBonus: 6, dexCap: 0 },
];

export const SHIELD_CATALOG: ShieldCatalogItem[] = [
  { id: 'none', name: 'No Shield', acBonus: 0, hardness: 0, maxHp: 0 },
  { id: 'buckler', name: 'Buckler', acBonus: 1, hardness: 3, maxHp: 6 },
  { id: 'wooden_shield', name: 'Wooden Shield', acBonus: 2, hardness: 3, maxHp: 12 },
  { id: 'steel_shield', name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20 },
  { id: 'tower_shield', name: 'Tower Shield', acBonus: 2, hardness: 5, maxHp: 20 },
];

export const SPELL_POOL_BY_TRADITION: Record<
  'arcane' | 'divine' | 'occult' | 'primal',
  { cantrips: string[]; rank1: string[]; rank2: string[]; rank3: string[] }
> = {
  arcane: {
    cantrips: ['Electric Arc', 'Ignition', 'Telekinetic Projectile', 'Needle Darts', 'Frostbite', 'Caustic Blast', 'Light', 'Shield'],
    rank1: ['Force Barrage', 'Breathe Fire', 'Fear', 'Grease', 'Sure Strike', 'Runic Weapon', 'Summon Construct', 'Summon Animal'],
    rank2: ['Darkness', 'Acid Grip', 'Hydraulic Push', 'Summon Elemental', 'Summon Construct'],
    rank3: ['Fireball', 'Lightning Bolt', 'Haste', 'Slow', 'Summon Elemental'],
  },
  divine: {
    cantrips: ['Vitality Lash', 'Void Warp', 'Needle Darts', 'Daze', 'Guidance', 'Light', 'Shield'],
    rank1: ['Heal', 'Harm', 'Bless', 'Fear', 'Command', 'Runic Weapon', 'Summon Undead'],
    rank2: ['Darkness', 'Heal', 'Sound Burst', 'Summon Undead'],
    rank3: ['Heal', 'Harm', 'Heroism', 'Fireball'],
  },
  occult: {
    cantrips: ['Telekinetic Projectile', 'Needle Darts', 'Daze', 'Void Warp', 'Guidance', 'Light', 'Shield'],
    rank1: ['Soothe', 'Force Barrage', 'Fear', 'Command', 'Bless', 'Sure Strike', 'Summon Fey'],
    rank2: ['Darkness', 'Soothe', 'Summon Fey', 'Invisibility'],
    rank3: ['Slow', 'Haste', 'Soothe', 'Vampiric Feast'],
  },
  primal: {
    cantrips: ['Electric Arc', 'Ignition', 'Frostbite', 'Caustic Blast', 'Vitality Lash', 'Guidance', 'Light', 'Shield'],
    rank1: ['Heal', 'Breathe Fire', 'Hydraulic Push', 'Grease', 'Fear', 'Summon Animal', 'Summon Fey'],
    rank2: ['Heal', 'Summon Elemental', 'Summon Animal', 'Darkness'],
    rank3: ['Fireball', 'Lightning Bolt', 'Haste', 'Slow', 'Heal', 'Summon Elemental'],
  },
};

export interface CharacterBuilderDraft {
  name: string;
  level: number;
  faction: PfsFaction;
  ancestryName: string;
  heritageName: string;
  heritageSkill?: SkillKey;
  ancientElfDedication?: string;
  naturalSkillChoices?: SkillKey[];
  obsessionLore?: string;
  adaptedCantrip?: string;
  adaptedCantripReplacement?: string;
  heritageGeneralFeat?: string;
  heritageCantrip?: string;
  heritageCantripTradition?: InnateTradition;
  useAlternateAncestryBoosts: boolean;
  ancestryFreeBoosts: AttributeKey[];
  backgroundName: string;
  backgroundFixedBoost: AttributeKey;
  backgroundFreeBoost: AttributeKey;
  className: string;
  subclassName: string;
  keyAbility: AttributeKey;
  freeBoostsLvl1: AttributeKey[];
  freeBoostsLvl5: AttributeKey[];
  /** Boosts at 10, 15 and 20; when unset the level 5 picks are reused. */
  freeBoostsLvl10?: AttributeKey[];
  freeBoostsLvl15?: AttributeKey[];
  freeBoostsLvl20?: AttributeKey[];
  trainedSkills: SkillKey[];
  selectedFeats: string[];
  ancestryFeatChoices?: AncestryChoices;
  ancestryLanguages?: string[];
  /** Explicit GM-approved regional/other language choices, not inferred from ancestry. */
  ancestryOtherLanguages?: string;
  adoptedAncestry?: string;
  adoptedApprovedFeats?: string[];
  culturalBonusFeat?: string;
  /** Feats taken with Free Archetype slots, in slot order (2nd, 4th, 6th ... level). */
  freeArchetypeFeats?: string[];
  primaryWeaponId: string;
  secondaryWeaponId: string;
  fighterWeaponGroup?: WeaponGroup;
  gmWeaponAccess?: boolean;
  armorId: string;
  shieldId: string;
  selectedCantrips: string[];
  selectedRank1Spells: string[];
  selectedRank2Spells: string[];
  selectedRank3Spells: string[];
  selectedRank4Spells?: string[];
  selectedRank5Spells?: string[];
  attachCompanion: boolean;
  companionKind: CompanionKind;
  companionSubtype: string;
  companionName: string;
  companionMature: boolean;
  companionMount: boolean;
  physicalDescription: string;
  backgroundSummary: string;
  personalHooks: string;
}

export function resolveClassTradition(
  cls: ClassOption,
  subclassName: string
): 'arcane' | 'divine' | 'occult' | 'primal' | undefined {
  const sub = subclassName.toLowerCase();
  if (sub.includes('divine')) return 'divine';
  if (sub.includes('primal')) return 'primal';
  if (sub.includes('occult')) return 'occult';
  if (sub.includes('arcane')) return 'arcane';
  if (cls.name === 'Summoner') {
    if (sub.includes('beast')) return 'primal';
    if (sub.includes('angel')) return 'divine';
    if (sub.includes('phantom')) return 'occult';
    return 'arcane';
  }
  return cls.tradition;
}

export function computeDraftAttributes(draft: CharacterBuilderDraft): Record<AttributeKey, number> {
  const mods: Record<AttributeKey, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  const anc = BUILDER_ANCESTRIES.find((a) => a.name === draft.ancestryName) ?? BUILDER_ANCESTRIES[0];

  // Step 1: Ancestry
  if (draft.useAlternateAncestryBoosts) {
    for (const k of validAncestryBoosts(draft.ancestryFreeBoosts, [], 2)) mods[k] += 1;
  } else {
    for (const k of anc.fixedBoosts) mods[k] += 1;
    if (anc.flaw) mods[anc.flaw] -= 1;
    for (const k of validAncestryBoosts(draft.ancestryFreeBoosts, anc.fixedBoosts, anc.freeBoosts)) mods[k] += 1;
  }

  // Step 2: Background (2 unique boosts)
  mods[draft.backgroundFixedBoost] += 1;
  if (draft.backgroundFreeBoost !== draft.backgroundFixedBoost) {
    mods[draft.backgroundFreeBoost] += 1;
  }

  // Step 3: Class Key Ability
  mods[draft.keyAbility] += 1;

  // Step 4: 4 Free Level 1 Boosts (unique)
  for (const k of Array.from(new Set(draft.freeBoostsLvl1)).slice(0, 4)) {
    mods[k] = Math.min(4, mods[k] + 1);
  }

  // Step 5: Boosts at 5, 10, 15 and 20 (4 distinct each). A boost to an attribute already at +4 or more
  // is a partial boost: two partial boosts make +1 (Player Core).
  const partial: Record<AttributeKey, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
  const tiers: Array<[number, AttributeKey[] | undefined]> = [
    [5, draft.freeBoostsLvl5],
    [10, draft.freeBoostsLvl10 ?? draft.freeBoostsLvl5],
    [15, draft.freeBoostsLvl15 ?? draft.freeBoostsLvl5],
    [20, draft.freeBoostsLvl20 ?? draft.freeBoostsLvl5],
  ];
  for (const [tierLevel, picks] of tiers) {
    if (draft.level < tierLevel) continue;
    for (const k of Array.from(new Set(picks ?? [])).slice(0, 4)) {
      if (mods[k] < 4) mods[k] += 1;
      else if (++partial[k] % 2 === 0) mods[k] += 1;
    }
  }

  return mods;
}

export function createRecommendedDraft(className = 'Fighter', level = 2): CharacterBuilderDraft {
  const cls = BUILDER_CLASSES.find((c) => c.name === className) ?? BUILDER_CLASSES[0];
  const key = cls.keyAbilities[0];
  const anc = BUILDER_ANCESTRIES[0]; // Human (2 free)
  const bg =
    BUILDER_BACKGROUNDS.find((b) => b.boostOptions.includes(key)) ?? BUILDER_BACKGROUNDS[0];
  const bgFixed = bg.boostOptions.includes(key) ? key : bg.boostOptions[0];
  const secondaryPriority: AttributeKey[] = (['con', 'dex', 'wis', 'str', 'cha', 'int'] as AttributeKey[]).filter(
    (k) => k !== key && k !== bgFixed
  );
  const bgFree = secondaryPriority[0];
  const ancFree: AttributeKey[] = [key, secondaryPriority[0]];
  const lvl1Boosts: AttributeKey[] = [key, secondaryPriority[0], secondaryPriority[1], secondaryPriority[2]];
  const lvl5Boosts: AttributeKey[] = [key, secondaryPriority[0], secondaryPriority[1], secondaryPriority[2]];

  const trad = resolveClassTradition(cls, cls.subclasses[0]);
  const spellPool = trad ? SPELL_POOL_BY_TRADITION[trad] : null;
  const isSummoner = cls.name === 'Summoner';
  const isWitch = cls.name === 'Witch';

  return {
    name: '',
    level,
    faction: 'Grand Archive',
    ancestryName: anc.name,
    heritageName: anc.heritages[0].name,
    useAlternateAncestryBoosts: false,
    ancestryFreeBoosts: ancFree,
    backgroundName: bg.name,
    backgroundFixedBoost: bgFixed,
    backgroundFreeBoost: bgFree,
    className: cls.name,
    subclassName: cls.subclasses[0],
    keyAbility: key,
    freeBoostsLvl1: lvl1Boosts,
    freeBoostsLvl5: lvl5Boosts,
    trainedSkills: Array.from(new Set([...cls.autoSkills, bg.trainedSkill])),
    selectedFeats: cls.recommendedFeats.slice(0, Math.min(2, level >= 2 ? 2 : 1)),
    primaryWeaponId: cls.defaultWeaponId,
    secondaryWeaponId: cls.defaultSecondaryWeaponId ?? '',
    armorId: cls.defaultArmorId,
    shieldId: cls.defaultShieldId,
    selectedCantrips: spellPool ? spellPool.cantrips.slice(0, 5) : [],
    selectedRank1Spells: spellPool ? spellPool.rank1.slice(0, cls.isBoundedCaster ? 2 : 3) : [],
    selectedRank2Spells: spellPool && level >= 3 ? spellPool.rank2.slice(0, 2) : [],
    selectedRank3Spells: spellPool && level >= 5 ? spellPool.rank3.slice(0, 2) : [],
    attachCompanion: isSummoner || isWitch || cls.subclasses[0].includes('Animal Order'),
    companionKind: isSummoner ? 'eidolon' : isWitch ? 'familiar' : 'animal_companion',
    companionSubtype: isSummoner ? 'Dragon Eidolon' : 'Wolf',
    companionName: isSummoner ? 'Aurex' : isWitch ? 'Pip' : 'Fang',
    companionMature: level >= 4,
    companionMount: false,
    physicalDescription: '',
    backgroundSummary: '',
    personalHooks: '',
  };
}

export function buildCharacterSheetFromDraft(draft: CharacterBuilderDraft): CharacterSheet {
  const lvl = Math.max(1, Math.min(20, draft.level));
  const prog = getClassProgressionProfile(draft.className);
  // Proficiency rank at this level: the starting rank plus one step for each class-feature bump reached.
  const rankAt = (start: ProficiencyRank, bumps: number[]): ProficiencyRank =>
    Math.min(8, start + 2 * bumps.filter((b) => b <= lvl).length) as ProficiencyRank;
  const anc = BUILDER_ANCESTRIES.find((a) => a.name === draft.ancestryName) ?? BUILDER_ANCESTRIES[0];
  const heritage = anc.heritages.find((h) => h.name === draft.heritageName) ?? anc.heritages[0];
  const bg = BUILDER_BACKGROUNDS.find((b) => b.name === draft.backgroundName) ?? BUILDER_BACKGROUNDS[0];
  const cls = BUILDER_CLASSES.find((c) => c.name === draft.className) ?? BUILDER_CLASSES[0];
  const mods = computeDraftAttributes(draft);

  const adopted=adoptedAccess(anc.name,heritage.name,lvl,draft.selectedFeats,draft.adoptedAncestry,draft.adoptedApprovedFeats,draft.heritageGeneralFeat,draft.ancestryFeatChoices?.['General Training']);
  const paragon=lvl>=3&&draft.selectedFeats.some(n=>n.trim().toLowerCase()==='ancestral paragon');
  const ancestryProgress=assignAncestryFeats(draft.selectedFeats,anc.name,heritage.name,lvl,lookupCompendiumFeat,{adopted,paragon,culturalBonus:draft.culturalBonusFeat});
  const legalSelectedFeats = draft.selectedFeats.filter(name=>{const hit=lookupCompendiumFeat(name);if(hit?.c==='ancestry')return ancestryProgress.assigned.some(a=>a.name===name);if(name.toLowerCase()==='ancestral paragon')return paragon;if(name.toLowerCase()==='adopted ancestry')return !!adopted;return true;});
  const granted=heritageGrantedFeats(anc.name,heritage.name);
  const generalChoice=isVersatileHuman(anc.name,heritage.name)?validHeritageGeneralFeat(draft.heritageGeneralFeat):null;
  if(generalChoice)granted.push(generalChoice.n);
  const cultural=ancestryProgress.culturalGrant;
  const effectiveAncestryNames=[...legalSelectedFeats,...(cultural?[cultural.name]:[])];
  const vision: VisionType = resolveAncestryVision(anc.name, heritage.name, effectiveAncestryNames, anc.vision);

  // Feats
  const allFeatNames = Array.from(
    new Set([...cls.autoFeats, bg.bonusFeat, ...granted, ...legalSelectedFeats])
  ).filter(Boolean);
  const feats: ImportedFeat[] = allFeatNames.map(fn => {
    const hit = lookupCompendiumFeat(fn);
    if (cls.autoFeats.includes(fn)) return classifyImportedFeat(fn, 'Feature', 1);
    if (fn === bg.bonusFeat) return classifyImportedFeat(fn, 'Skill', 1);
    if(granted.includes(fn)){
      const feat=classifyImportedFeat(fn,hit?.t.includes('skill')?'Skill':'General',1);
      feat.slot='Heritage: '+heritage.name;
      return feat;
    }
    if (hit?.c === 'ancestry') {
      const slot=ancestryProgress.assigned.find(a=>a.name===fn)?.slotLevel??hit.l;
      const feat=classifyImportedFeat(fn,'Ancestry',slot);
      feat.slot=slot===3?'Ancestral Paragon 3':'Ancestry '+slot;
      return feat;
    }
    if(fn.toLowerCase()==='adopted ancestry'&&adopted)return classifyImportedFeat(fn,'General',adopted.acquiredLevel,adopted.name);
    if(fn.toLowerCase()==='ancestral paragon')return classifyImportedFeat(fn,'General',3);
    return classifyImportedFeat(fn, 'Class', Math.min(lvl, 2));
  });
  if(cultural){const bonus=classifyImportedFeat(cultural.name,'Ancestry',cultural.slotLevel);bonus.slot='Ancestry grant: Cultural Adaptability';feats.push(bonus);
    if(adopted&&!feats.some(f=>f.name.toLowerCase()==='adopted ancestry')){const grant=classifyImportedFeat('Adopted Ancestry','General',cultural.slotLevel,adopted.name);grant.slot='Ancestry grant: Cultural Adaptability';feats.push(grant);}}
  const ancestryPicks=[...ancestryProgress.assigned,...(cultural?[cultural]:[])].map(a=>({name:a.name}));
  const loreGrants=ancestryLoreGrants(ancestryPicks,lvl,mods.int,draft.obsessionLore);
  const obsession=feats.find(f=>f.name.toLowerCase()==='gnome obsession');
  const obsessionName=validObsessionLore(draft.obsessionLore);
  if(obsession&&obsessionName){obsession.extra=obsessionName;const assurance=classifyImportedFeat('Assurance','Skill',1,obsessionName);assurance.id+='-gnome-obsession';assurance.slot='Ancestry grant: Gnome Obsession';feats.push(assurance);}
  const ancient=ancientElfDedication(anc.name,heritage.name,cls.name,draft.ancientElfDedication);
  if(ancient&&!feats.some(f=>f.name.toLowerCase()===ancient.n.toLowerCase())){const feat=classifyImportedFeat(ancient.n,'Archetype',1);feat.slot='Heritage: Ancient Elf';feats.push(feat);}
  for(const kind of ancestryChoiceKinds(ancestryPicks)){
    const hit=resolveBonusFeat(kind,draft.ancestryFeatChoices?.[kind],cls.name);
    if(!hit||feats.some(f=>f.name.toLowerCase()===hit.n.toLowerCase()))continue;
    const feat=classifyImportedFeat(hit.n,kind==='Natural Ambition'?'Class':hit.t.includes('skill')?'Skill':'General',1);
    feat.slot='Ancestry grant: '+kind;feats.push(feat);
  }
  const adoptionFeat=feats.find(f=>f.name.toLowerCase()==='adopted ancestry');if(adoptionFeat&&adopted)adoptionFeat.extra=adopted.name;
  for(const lore of loreGrants){const feat=classifyImportedFeat('Additional Lore','Skill',1,lore.name);feat.id+='-'+lore.name.toLowerCase().replace(/ /g,'-');feat.slot='Ancestry grant: '+lore.source;feats.push(feat);}
  // Free Archetype variant rule: slot N is gained at level 2N.
  (draft.freeArchetypeFeats ?? [])
    .slice(0, Math.floor(lvl / 2))
    .forEach((fn, idx) => {
      const slotLevel = (idx + 1) * 2;
      const feat = classifyImportedFeat(fn, 'Archetype', slotLevel);
      feat.id = `${feat.id}-fa${slotLevel}`;
      feat.slot = `Free Archetype ${slotLevel}`;
      feat.isFreeArchetype = true;
      feats.push(feat);
    });
  const hasToughness = feats.some((f) => f.name.toLowerCase() === 'toughness');
  const hasFleet = feats.some((f) => f.name.toLowerCase() === 'fleet');

  // HP
  const ancHp = anc.hp + (heritage.hpBonus ?? 0);
  const maxHp = Math.max(10, ancHp + (cls.hpPerLevel + mods.con) * lvl + (hasToughness ? lvl : 0));

  // Proficiencies scaled cleanly by level
  const armorProf = rankAt(cls.armorProfLvl1 as ProficiencyRank, prog.armorBumpLevels);
  const percProf = rankAt(cls.perceptionRank as ProficiencyRank, prog.perceptionBumpLevels);
  const perception = mods.wis + lvl + percProf;

  const saves: Record<SaveKey, number> = {
    fortitude: mods.con + lvl + rankAt(cls.saves.fortitude as ProficiencyRank, prog.fortBumpLevels),
    reflex: mods.dex + lvl + rankAt(cls.saves.reflex as ProficiencyRank, prog.refBumpLevels),
    will: mods.wis + lvl + rankAt(cls.saves.will as ProficiencyRank, prog.willBumpLevels),
  };

  // Armor & AC
  const armor = ARMOR_CATALOG.find((a) => a.id === draft.armorId) ?? ARMOR_CATALOG[0];
  const ac = 10 + Math.min(mods.dex, armor.dexCap) + armor.acBonus + lvl + armorProf;

  // Shield
  const shieldDef = SHIELD_CATALOG.find((s) => s.id === draft.shieldId);
  const shield: ShieldProfile | undefined =
    shieldDef && shieldDef.acBonus > 0
      ? {
          name: shieldDef.name,
          acBonus: shieldDef.acBonus,
          hardness: shieldDef.hardness,
          maxHp: shieldDef.maxHp,
          currentHp: shieldDef.maxHp,
        }
      : undefined;

  // Starting weapons have no automatic fundamental runes. Equipment purchases/imports supply those.
  const chosenWeaponGroup=draft.fighterWeaponGroup??WEAPON_CATALOG.find(w=>w.id===draft.primaryWeaponId)?.group??'brawling';
  const isThief = cls.name === 'Rogue' && draft.subclassName.toLowerCase().includes('thief');

  const makeWeapon = (wpnId: string): WeaponAttack | null => {
    const item = WEAPON_CATALOG.find((w) => w.id === wpnId);
    if (!item||!builderWeaponAccess(item,feats,draft.gmWeaponAccess)) return null;
    const category=builderWeaponCategory(item);
    const profRank=nativeWeaponRank(cls.name,draft.subclassName,lvl,{...item,category},feats,chosenWeaponGroup);
    const weaponSpecBonus=getWeaponSpecializationBonus(cls.name,lvl,profRank);
    const isFinesse = item.traits.some((t) => t.toLowerCase().includes('finesse'));
    const atkAttr = item.isRanged ? mods.dex : isFinesse ? Math.max(mods.str, mods.dex) : mods.str;
    const isThrown = item.traits.some((t) => /^thrown/i.test(t));
    const isPropulsive = item.traits.some((t) => /^propulsive/i.test(t));
    // Ranged: thrown adds full Str; propulsive adds half Str if positive (full if negative).
    const dmgAttr = item.isRanged
      ? isThrown
        ? mods.str
        : isPropulsive
        ? mods.str > 0
          ? Math.floor(mods.str / 2)
          : mods.str
        : 0
      : isThief && isFinesse
      ? mods.dex
      : mods.str;
    return {
      id: `wpn-b-${item.id}`,
      name: item.name,
      group: item.group,
      category,profRank,
      attackBonus: atkAttr + nativeWeaponProficiencyBonus(profRank,lvl,feats,category),
      damageDice: 1,
      damageDie: item.die,
      damageBonus: dmgAttr + weaponSpecBonus,
      damageType: item.damageType,
      propertyRunes: [],
      isRanged: item.isRanged,
      rangeIncrementFt: item.rangeIncrementFt,
      reachFt: item.reachFt,
      reload: item.reload,
      loaded: true,
      traits: item.traits,
    };
  };

  const weapons: WeaponAttack[] = [];
  const w1 = makeWeapon(draft.primaryWeaponId);
  if (w1) weapons.push(w1);
  if (draft.secondaryWeaponId && draft.secondaryWeaponId !== draft.primaryWeaponId) {
    const w2 = makeWeapon(draft.secondaryWeaponId);
    if (w2) weapons.push(w2);
  }
  if (weapons.length === 0) {
    weapons.push(makeWeapon('dagger')!);
  }

  // Ancestral natural attacks remain unruned until Handwraps are equipped.
  const unarmedProf=nativeWeaponRank(cls.name,draft.subclassName,lvl,{name:'Fist',traits:['unarmed'],group:'brawling',category:'unarmed'},feats,chosenWeaponGroup);
  const unarmedSpec=getWeaponSpecializationBonus(cls.name,lvl,unarmedProf);
  const heritageWeapons=buildHeritageWeapons(anc.name,heritage.name,lvl,mods,unarmedProf,unarmedSpec,isThief);
  // Fist is always available, without held-weapon runes.
  const fist:WeaponAttack={id:'wpn-b-fist',name:'Fist',group:'brawling',category:'unarmed',profRank:unarmedProf,attackBonus:Math.max(mods.str,mods.dex)+nativeWeaponProficiencyBonus(unarmedProf,lvl),damageDice:1,damageDie:cls.name==='Monk'?6:4,damageBonus:(isThief?mods.dex:mods.str)+unarmedSpec,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,loaded:true,traits:['Agile','Finesse','Unarmed',...(hasAncestryFeat(ancestryPicks,'Iron Fists')?['Shove']:['Nonlethal'])]};
  const fi=weapons.findIndex(w=>w.id===fist.id);if(fi>=0)weapons[fi]=fist;else weapons.push(fist);
  weapons.push(...heritageWeapons.map(w=>({...w,category:'unarmed' as const,profRank:unarmedProf})));
  for(const weapon of buildAncestryFeatWeapons(ancestryPicks,lvl,mods,unarmedProf,unarmedSpec,isThief))if(!weapons.some(w=>w.name===weapon.name&&w.damageDie===weapon.damageDie&&w.damageType===weapon.damageType))weapons.push({...weapon,category:'unarmed',profRank:unarmedProf});

  // Skills
  const heritageRanks=heritageSkillRanks(anc.name,heritage.name,lvl,draft.heritageSkill);
  const training=ancestryTrainingPlan([...cls.autoSkills,bg.trainedSkill],Object.keys(heritageRanks) as SkillKey[],loreGrants.flatMap(l=>l.skills));
  const natural=naturalSkillGrants(ancestryPicks,draft.naturalSkillChoices,[...training.locked,...draft.trainedSkills]);
  const trainedSet = new Set<SkillKey>([...training.locked,...draft.trainedSkills,...natural.skills]);
  const skills = {} as Record<SkillKey, { modifier: number; profRank: ProficiencyRank }>;
  for (const sk of ALL_SKILLS) {
    const isTrained = trainedSet.has(sk.key);
    const prof = Math.max(isTrained ? (lvl >= 3 && cls.autoSkills.includes(sk.key) ? 4 : 2) : 0,heritageRanks[sk.key]??0) as ProficiencyRank;
    skills[sk.key] = {
      profRank: prof,
      modifier: mods[sk.ability] + (prof > 0 ? lvl + prof : 0),
    };
  }

  // Spellcasting
  const tradition = resolveClassTradition(cls, draft.subclassName);
  const spellcasters: SpellcasterProfile[] = [];
  const focusSpells: SpellEntry[] = [];
  const spellProf: ProficiencyRank = rankAt(2, prog.spellBumpLevels);
  const spellMod = mods[draft.keyAbility];

  if (tradition && cls.castingType) {
    const maxRank = Math.min(10, Math.ceil(lvl / 2));
    const slotsMax: Record<number, number> = {};
    const slotsUsed: Record<number, number> = {};
    if (cls.isBoundedCaster) {
      slotsMax[maxRank] = lvl >= 2 ? 2 : 1;
      slotsUsed[maxRank] = 0;
      if (maxRank > 1) {
        slotsMax[maxRank - 1] = 2;
        slotsUsed[maxRank - 1] = 0;
      }
    } else {
      // Sorcerers get 3 slots at a new rank, then 4; other full casters get 2, then 3.
      const isSorcerer = cls.name === 'Sorcerer';
      for (let r = 1; r <= maxRank; r++) {
        const fresh = r === maxRank && lvl % 2 === 1;
        slotsMax[r] = isSorcerer ? (fresh ? 3 : 4) : fresh ? 2 : 3;
        slotsUsed[r] = 0;
      }
    }

    const adapted=adaptedCantripPlan(ancestryPicks,tradition,cls.castingType,draft.selectedCantrips,draft.adaptedCantrip,draft.adaptedCantripReplacement);
    const spells: SpellEntry[] = [
      ...adapted.spells.map((n) => resolveSpellEntry(n, 0, tradition, lvl)),
      ...draft.selectedRank1Spells.map((n) => resolveSpellEntry(n, 1, tradition, lvl)),
      ...(maxRank >= 2 ? draft.selectedRank2Spells.map((n) => resolveSpellEntry(n, 2, tradition, lvl)) : []),
      ...(maxRank >= 3 ? draft.selectedRank3Spells.map((n) => resolveSpellEntry(n, 3, tradition, lvl)) : []),
      ...(maxRank >= 4 ? (draft.selectedRank4Spells ?? []).map((n) => resolveSpellEntry(n, 4, tradition, lvl)) : []),
      ...(maxRank >= 5 ? (draft.selectedRank5Spells ?? []).map((n) => resolveSpellEntry(n, 5, tradition, lvl)) : []),
    ];

    spellcasters.push({
      name: `${cls.name} (${tradition[0].toUpperCase()}${tradition.slice(1)})`,
      tradition,
      castingType: cls.castingType,
      ability: draft.keyAbility,
      attackBonus: spellMod + lvl + spellProf,
      spellDC: 10 + spellMod + lvl + spellProf,
      slotsMax,
      slotsUsed,
      spells,
    });
  }

  if (cls.defaultFocusSpells?.length) {
    for (const fs of cls.defaultFocusSpells) {
      focusSpells.push(resolveSpellEntry(fs, Math.ceil(lvl / 2), tradition ?? 'focus', lvl, true));
    }
  }

  const heritageCaster=buildHeritageCaster(anc.name,heritage.name,lvl,mods,tradition&&cls.castingType?spellProf:2,draft.heritageCantripTradition,draft.heritageCantrip);
  if(heritageCaster)spellcasters.push(heritageCaster);
  for(const kind of ancestryChoiceKinds(ancestryPicks)){const trad=ancestryChoiceTradition(kind,ancestryKey(heritage.name)==='wellspring gnome'?draft.heritageCantripTradition:undefined);const choice=draft.ancestryFeatChoices?.[kind];if(trad&&choice&&ancestryMagicOptions(kind,trad).some(s=>s.n===choice))spellcasters.push(buildAncestryCaster(kind,choice,trad,lvl,mods.cha,tradition&&cls.castingType?spellProf:2));}

  // Companion / Eidolon / Familiar
  const companions: CompanionProfile[] = [];
  if (draft.attachCompanion) {
    if (draft.companionKind === 'eidolon') {
      companions.push(createEidolon(draft.companionSubtype, lvl, maxHp, draft.companionName));
    } else if (draft.companionKind === 'familiar') {
      companions.push(createFamiliar(lvl, ac, draft.companionName || 'Pip'));
    } else {
      companions.push(
        createAnimalCompanion(draft.companionSubtype, lvl, {
          name: draft.companionName,
          isMature: draft.companionMature,
          isMount: draft.companionMount,
        })
      );
    }
  }

  // Animal Accomplice grants a familiar independently of other companion choices.
  if(hasAncestryFeat(feats,'Animal Accomplice')&&!companions.some(c=>c.kind==='familiar')){
    companions.push(createFamiliar(lvl,ac,'Ancestry Familiar'));
  }

  const consumables: ConsumableItem[] = [
    {
      id: `cons-heal-${Date.now()}`,
      name: lvl >= 3 ? 'Lesser Healing Potion' : 'Minor Healing Potion',
      quantity: 2,
      usedThisSession: 0,
      category: 'potion',
      healFormula: lvl >= 3 ? '2d8+5' : '1d8',
    },
  ];

  const cleanName = draft.name.trim() || `${anc.name} ${cls.name}`;
  const featLower = new Set(feats.map((f) => f.name.toLowerCase()));
  const classDCProf = lvl >= 9 ? 4 : 2;
  const classDC = 10 + lvl + classDCProf + mods[draft.keyAbility];

  const rangerEdge: CharacterSheet['rangerEdge'] =
    cls.name === 'Ranger'
      ? draft.subclassName.toLowerCase().includes('flurry')
        ? 'flurry'
        : draft.subclassName.toLowerCase().includes('outwit')
        ? 'outwit'
        : 'precision'
      : undefined;

  const sneakAttackDice =
    cls.name === 'Rogue' ? (lvl >= 5 ? 2 : 1) : 0;

  const equipment: string[] = [
    ...weapons.filter(w=>!w.traits.some(t=>t.toLowerCase()==='unarmed')).map((w) => w.name),
    ...(armor && armor.name !== 'Unarmored' ? [armor.name] : []),
    ...(shield ? [shield.name] : []),
    'Wayfinder',
    "Adventurer's Pack",
    ...(featLower.has('battle medicine') ? ["Healer's Toolkit"] : []),
  ];

  const movement=ancestryMovement(anc.name,heritage.name);
  const senses=ancestrySpecialSenses(anc.name,heritage.name);
  const specials: string[] = [
    ...(ancient?['Ancient Elf: '+ancient.n+' (dedication-granted features require normal archetype handling)']:[]),
    ...(hasVoidHealing(anc.name,heritage.name)?['Void Healing']:[]),
    ...(['swim','climb','fly','burrow'] as const).flatMap(mode=>movement[mode]?[mode.charAt(0).toUpperCase()+mode.slice(1)+' Speed '+movement[mode]+' ft (alternate movement requires adjudication)']:[]),
    ...senses.map(s=>s.type+' ('+s.acuity+', '+s.rangeFt+' ft)'),
    ...(draft.subclassName ? [draft.subclassName] : []),
    ...(cls.name === 'Rogue' ? [`Sneak Attack ${sneakAttackDice}d6`] : []),
    ...(cls.name === 'Ranger' && rangerEdge ? [`Hunter's Edge (${rangerEdge})`] : []),
    ...(cls.name === 'Champion' ? ["Champion's Reaction"] : []),
    ...(cls.name === 'Fighter' ? ['Reactive Strike', 'Bravery'] : []),
    ...(cls.name === 'Barbarian' ? ['Rage'] : []),
    ...(cls.name === 'Summoner' ? ['Act Together', 'Share Senses'] : []),
  ];

  return {
    id: `pc-b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source: 'builder',
    lastUpdatedAt: new Date().toISOString(),
    name: cleanName,
    ancestry: anc.name,
    heritage: heritage.name,
    background: bg.name,
    className: cls.name,
    subclass: draft.subclassName,
    level: lvl,
    xp: 0,
    faction: draft.faction,
    vision,
    keyAbility: draft.keyAbility,
    attributes: mods,
    maxHp,
    currentHp: maxHp,
    tempHp: 0,
    ac,
    speedFt: Math.max(0,anc.speedFt + movement.landAdjustment + ancestrySpeedBonus(ancestryPicks) + (hasFleet ? 5 : 0)),
    perception,
    classDC,
    saves,
    skills,
    lores: [...(loreGrants.some(l=>l.name.toLowerCase()===bg.loreName.toLowerCase())?[]:[{name:bg.loreName,modifier:mods.int+lvl+2,profRank:2 as ProficiencyRank}]),...loreGrants.map(({name,modifier,profRank})=>({name,modifier,profRank}))],
    weapons,
    ...(cls.name==='Fighter'?{fighterWeaponGroup:chosenWeaponGroup}:{}),
    shield,
    spellcasters,
    focusPointsMax: focusSpells.length > 0 ? 1 : 0,
    focusPointsCurrent: focusSpells.length > 0 ? 1 : 0,
    focusSpells,
    rituals: [],
    feats,
    specials,
    languages: chosenAncestryLanguages(anc.name,mods.int,draft.ancestryLanguages,(draft.ancestryOtherLanguages??'').split(','),heritage.name).languages,
    equipment,
    consumables,
    companions,
    hasReactiveStrike: cls.name === 'Fighter' || featLower.has('reactive strike') || featLower.has('attack of opportunity'),
    hasShieldBlock: Boolean(shield) && (cls.name === 'Fighter' || cls.name === 'Champion' || featLower.has('shield block')),
    hasNimbleDodge: featLower.has('nimble dodge'),
    hasChampionsReaction: cls.name === 'Champion',
    hasBattleMedicine: featLower.has('battle medicine'),
    hasGangUp: featLower.has('gang up'),
    hasCatFall: featLower.has('cat fall'),
    hasBravery: cls.name === 'Fighter' && lvl >= 3,
    sneakAttackDice,
    rangerEdge,
    explorationActivity: cls.name === 'Rogue' ? 'Avoid Notice' : cls.name === 'Wizard' ? 'Detect Magic' : 'Scout',
    heroPoints: 1,
    physicalDescription:
      draft.physicalDescription.trim() ||
      `A ${anc.name.toLowerCase()} ${cls.name.toLowerCase()} bearing a polished bronze Pathfinder Wayfinder.`,
    backgroundSummary:
      draft.backgroundSummary.trim() ||
      `${bg.summary} Recently inducted into the ${draft.faction} faction in Absalom.`,
    personalHooks: draft.personalHooks.trim(),
    portraitColor: cls.portraitColor,
    sessionsPlayed: [],
  };
}
