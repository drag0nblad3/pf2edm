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
import { createAnimalCompanion, acquireNativeEidolon, createFamiliar } from './pf2eCompanions';
import { getClassProgressionProfile, getReviewedEarlyClericRanks, getClassWeaponRank, getWeaponSpecializationBonus, isFighterWeaponGroup, type WeaponProficiencyCategory } from './pf2eClassProgression';
import { auditClassFeatSlots, classFeatSlots, subclassFeatGrants, reviewedDoctrineShieldGrant } from './classFeatSlots';
import { classGrantsShieldBlock } from './rules/imports/actionGrants';
import { auditGeneralFeatSlots } from './generalFeatSlots';
import { observeBuilderLandSpeed, type NativeBuilderLandSpeedObservation } from './rules/integration/reviewedDerivedSpeed';
import { applyClassSpellRules } from './spellcasting';
import { lookupCompendiumFeat } from './pf2eRulesCompendium';
import { canonicalFeatName, featKind } from './rulesFilter';

export interface AncestryOption {
  name: string;
  hp: number;
  speedFt: number;
  vision: VisionType;
  fixedBoosts: AttributeKey[];
  flaw?: AttributeKey;
  freeBoosts: number;
  heritages: Array<{ name: string; visionOverride?: VisionType; hpBonus?: number; note: string }>;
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
  category: WeaponProficiencyCategory;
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

export const BUILDER_ANCESTRIES: AncestryOption[] = [
  {
    name: 'Human',
    hp: 8,
    speedFt: 25,
    vision: 'normal',
    fixedBoosts: [],
    freeBoosts: 2,
    heritages: [
      { name: 'Versatile Human', note: 'Gain a bonus 1st-level General Feat.' },
      { name: 'Skilled Human', note: 'Become Trained in one extra skill.' },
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
      { name: 'Nine Lives Catfolk', note: 'Die at Dying 5 instead of Dying 4.' },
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
      { name: 'Spellscale Kobold', note: 'Innate Arcane cantrip.' },
      { name: 'Caveclimber Kobold', note: '+1 to Athletics checks to Climb.' },
      { name: 'Strongjaw Kobold', note: '1d6 Finesse Jaws unarmed Strike.' },
    ],
  },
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
  { id: 'longsword', category: 'martial', name: 'Longsword', group: 'sword', die: 8, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Versatile P'], hands: 1 },
  { id: 'greatsword', category: 'martial', name: 'Greatsword', group: 'sword', die: 12, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Versatile P'], hands: 2 },
  { id: 'rapier', category: 'martial', name: 'Rapier', group: 'sword', die: 6, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Deadly d8', 'Disarm', 'Finesse'], hands: 1 },
  { id: 'scimitar', category: 'martial', name: 'Scimitar', group: 'sword', die: 6, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Forceful', 'Sweep'], hands: 1 },
  { id: 'shortsword', category: 'martial', name: 'Shortsword', group: 'sword', die: 6, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Versatile S'], hands: 1 },
  { id: 'halberd', category: 'martial', name: 'Halberd', group: 'polearm', die: 10, damageType: 'piercing', isRanged: false, reachFt: 10, reload: 0, traits: ['Reach', 'Versatile S'], hands: 2 },
  { id: 'battleaxe', category: 'martial', name: 'Battle Axe', group: 'axe', die: 8, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Sweep'], hands: 1 },
  { id: 'warhammer', category: 'martial', name: 'Warhammer', group: 'hammer', die: 8, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Shove'], hands: 1 },
  { id: 'dagger', category: 'simple', name: 'Dagger', group: 'knife', die: 4, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Thrown 10 ft', 'Versatile S'], hands: 1 },
  { id: 'staff', category: 'simple', name: 'Staff', group: 'club', die: 4, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Two-Hand d8'], hands: 1 },
  { id: 'fist', category: 'unarmed', name: 'Unarmed Strike', group: 'brawling', die: 6, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Unarmed'], hands: 1 },
  { id: 'shortbow', category: 'martial', name: 'Shortbow', group: 'bow', die: 6, damageType: 'piercing', isRanged: true, rangeIncrementFt: 60, reachFt: 5, reload: 0, traits: ['Deadly d10'], hands: 2 },
  { id: 'longbow', category: 'martial', name: 'Longbow', group: 'bow', die: 8, damageType: 'piercing', isRanged: true, rangeIncrementFt: 100, reachFt: 5, reload: 0, traits: ['Deadly d10', 'Volley 30 ft'], hands: 2 },
  { id: 'crossbow', category: 'simple', name: 'Crossbow', group: 'crossbow', die: 8, damageType: 'piercing', isRanged: true, rangeIncrementFt: 120, reachFt: 5, reload: 1, traits: ['Reload 1'], hands: 2 },
];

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
  /** Explicit archive source selections occupying an actual general-feat slot. */
  reviewedGeneralChoices?: {slotLabel:string;documentId:string}[];
  /** Feats taken with Free Archetype slots, in slot order (2nd, 4th, 6th ... level). */
  freeArchetypeFeats?: string[];
  /** Explicit Fighter Weapon Mastery selection, independent of equipped weapon. */
  fighterWeaponGroup?: WeaponGroup;
  primaryWeaponId: string;
  secondaryWeaponId: string;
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
    for (const k of draft.ancestryFreeBoosts.slice(0, 2)) mods[k] += 1;
  } else {
    for (const k of anc.fixedBoosts) mods[k] += 1;
    if (anc.flaw) mods[anc.flaw] -= 1;
    for (const k of draft.ancestryFreeBoosts.slice(0, anc.freeBoosts)) mods[k] += 1;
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
    selectedFeats: cls.recommendedFeats.filter(name => {
      const feat = lookupCompendiumFeat(name);
      return feat && featKind(feat) === 'class' && feat.l <= level && feat.t.includes(cls.name.toLowerCase()) && !feat.pre;
    }).filter(name => !subclassFeatGrants(cls.name, cls.subclasses[0]).some(g => canonicalFeatName(g) === canonicalFeatName(name)))
      .slice(0, Math.min(2, classFeatSlots({className:cls.name,subclassName:cls.subclasses[0],ancestryName:anc.name,level,selectedFeats:[]}).filter(s => s.restriction !== 'impulse').length)),
    fighterWeaponGroup: cls.name === 'Fighter' ? 'sword' : undefined,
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

export function buildCharacterSheetFromDraft(draft: CharacterBuilderDraft,
  onLandSpeed?: (observation: NativeBuilderLandSpeedObservation)=>void): CharacterSheet {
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

  const vision: VisionType = heritage.visionOverride ?? anc.vision;

  // Feats
  const feats: ImportedFeat[] = [];
  const seen = new Set<string>();
  const addFeat = (name: string, category: ImportedFeat['category'], level: number, slot?: string) => {
    if (!name) return;
    const key = canonicalFeatName(name);
    if (seen.has(key)) return;
    seen.add(key);
    feats.push({...classifyImportedFeat(name, category, level), ...(slot ? {slot} : {})});
  };
  const directShieldGrant = classGrantsShieldBlock(cls.name,lvl);
  const doctrineShieldGrant = reviewedDoctrineShieldGrant(draft.className,draft.subclassName,lvl);
  for (const name of cls.autoFeats) {
    if (name === 'Shield Block') continue;
    const featureLevel = name === 'Bravery' ? 3 : 1;
    if (featureLevel <= lvl) addFeat(name, 'Feature', featureLevel);
  }
  if (directShieldGrant) addFeat('Shield Block','Feature',1);
  if (doctrineShieldGrant) addFeat(doctrineShieldGrant.name,'Feature',doctrineShieldGrant.minLevel,'Subclass grant');
  for (const name of subclassFeatGrants(cls.name,draft.subclassName)) addFeat(name, 'Feature', 1, 'Subclass grant');
  addFeat(bg.bonusFeat, 'Skill', 1);
  const slotAudit = auditClassFeatSlots(draft);
  const generalAudit = auditGeneralFeatSlots(draft,feats.map(f=>f.name));
  for(const choice of generalAudit.exact) addFeat(choice.source.name,'General',choice.slot.level,choice.slot.label);
  for (const [index,name] of draft.selectedFeats.entries()) {
    const hit = lookupCompendiumFeat(name);
    if (!hit) { addFeat(name, 'Class', lvl); continue; }
    const kind = featKind(hit);
    // Until the draft records actual per-slot choices, preserve the published
    // minimum level, never an invented level 1 or 2 for a higher-level feat.
    if (hit.l > lvl || kind === 'class' && !hit.t.includes(cls.name.toLowerCase()) && hit.t.some(t => BUILDER_CLASSES.some(c => c.name.toLowerCase() === t))) continue;
    const category: ImportedFeat['category'] = kind === 'class' ? 'Class' : kind === 'ancestry' ? 'Ancestry' : kind === 'skill' ? 'Skill' : kind === 'general' ? 'General' : kind === 'archetype' ? 'Archetype' : 'Feature';
    const assigned = kind==='general' ? generalAudit.assigned.get(index) : slotAudit.assigned.get(index);
    if(kind==='general'&&!assigned)continue;
    addFeat(name, category, assigned?.level ?? hit.l, assigned?.label);
  }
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
  const fighterWeaponGroup = cls.name === 'Fighter' && isFighterWeaponGroup(draft.fighterWeaponGroup)
    ? draft.fighterWeaponGroup : undefined;
  const doctrineRanks = getReviewedEarlyClericRanks(draft.className,lvl,draft.subclassName);
  const percProf = rankAt(cls.perceptionRank as ProficiencyRank, prog.perceptionBumpLevels);
  const perception = mods.wis + lvl + percProf;

  const saves: Record<SaveKey, number> = {
    fortitude: mods.con + lvl + (doctrineRanks?.fortitude ?? rankAt(cls.saves.fortitude as ProficiencyRank, prog.fortBumpLevels)),
    reflex: mods.dex + lvl + rankAt(cls.saves.reflex as ProficiencyRank, prog.refBumpLevels),
    will: mods.wis + lvl + rankAt(cls.saves.will as ProficiencyRank, prog.willBumpLevels),
  };

  // Armor & AC
  const armor = ARMOR_CATALOG.find((a) => a.id === draft.armorId) ?? ARMOR_CATALOG[0];
  const armorPotency = lvl >= 5 ? 1 : 0;
  const armorProf = doctrineRanks?.armor[armor.category] ?? rankAt(cls.armorProfLvl1 as ProficiencyRank, prog.armorBumpLevels);
  const ac = 10 + Math.min(mods.dex, armor.dexCap) + armor.acBonus + (armorProf > 0 ? lvl + armorProf : 0) + armorPotency;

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

  // Weapons with auto-scaling Potency & Striking Runes for higher levels
  const wpnPotency = lvl >= 10 ? 2 : lvl >= 2 ? 1 : 0;
  const wpnDice = lvl >= 4 ? 2 : 1;
  // Weapon specialization: +2 at expert, +3 master, +4 legendary (doubled at greater specialization).
  const isThief = cls.name === 'Rogue' && draft.subclassName.toLowerCase().includes('thief');

  const makeWeapon = (wpnId: string): WeaponAttack | null => {
    const item = WEAPON_CATALOG.find((w) => w.id === wpnId);
    if (!item) return null;
    const weaponProf = getClassWeaponRank(cls.name, lvl, item.category, item.group, fighterWeaponGroup, draft.subclassName);
    const weaponSpecBonus = getWeaponSpecializationBonus(cls.name, lvl, weaponProf);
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
      name: `${wpnPotency > 0 ? `+${wpnPotency} ` : ''}${wpnDice > 1 ? 'Striking ' : ''}${item.name}`,
      group: item.group,
      attackBonus: atkAttr + (weaponProf > 0 ? lvl + weaponProf : 0) + wpnPotency,
      potency:wpnPotency,
      striking:wpnDice===2?1:0,
      damageSourceInventory:{materials:[],propertyRunesKnown:true},
      attackAttribute:item.isRanged||isFinesse&&mods.dex>mods.str?'dex':'str',
      handsRequired:item.traits.some(t=>t.toLowerCase()==='unarmed')?0:item.group==='bow'?1:item.hands,
      attackHands:item.traits.some(t=>t.toLowerCase()==='unarmed')?0:item.hands,
      damageDice: wpnDice,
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

  // Skills
  const trainedSet = new Set<SkillKey>([...cls.autoSkills, bg.trainedSkill, ...draft.trainedSkills]);
  const skills = {} as Record<SkillKey, { modifier: number; profRank: ProficiencyRank }>;
  for (const sk of ALL_SKILLS) {
    const isTrained = trainedSet.has(sk.key);
    const prof: ProficiencyRank = isTrained ? (lvl >= 3 && cls.autoSkills.includes(sk.key) ? 4 : 2) : 0;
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

    const spells: SpellEntry[] = [
      ...draft.selectedCantrips.map((n) => resolveSpellEntry(n, 0, tradition, lvl)),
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

  // Companion / Eidolon / Familiar
  const companions: CompanionProfile[] = [];
  if (draft.attachCompanion) {
    if (draft.companionKind === 'eidolon') {
      // The class choice is authoritative; the companion form cannot select a second eidolon type.
      const eidolon=acquireNativeEidolon(draft.className,draft.subclassName,lvl,maxHp,companions,draft.companionName);
      if(eidolon) companions.push(eidolon);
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
    ...weapons.map((w) => w.name),
    ...(armor && armor.name !== 'Unarmored' ? [armor.name] : []),
    ...(shield ? [shield.name] : []),
    'Wayfinder',
    "Adventurer's Pack",
    ...(featLower.has('battle medicine') ? ["Healer's Toolkit"] : []),
  ];

  const specials: string[] = [
    ...(draft.subclassName ? [draft.subclassName] : []),
    ...(cls.name === 'Rogue' ? [`Sneak Attack ${sneakAttackDice}d6`] : []),
    ...(cls.name === 'Ranger' && rangerEdge ? [`Hunter's Edge (${rangerEdge})`] : []),
    ...(cls.name === 'Champion' ? ["Champion's Reaction"] : []),
    ...(cls.name === 'Fighter' ? ['Reactive Strike', 'Bravery'] : []),
    ...(cls.name === 'Barbarian' ? ['Rage'] : []),
    ...(cls.name === 'Summoner' ? ['Act Together', 'Share Senses'] : []),
  ];

  const sheet: CharacterSheet = applyClassSpellRules({
    id: `pc-b-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    source: 'builder',
    lastUpdatedAt: new Date().toISOString(),
    name: cleanName,
    ancestry: anc.name,
    heritage: heritage.name,
    background: bg.name,
    className: cls.name,
    subclass: draft.subclassName,
    fighterWeaponGroup: lvl >= 5 ? fighterWeaponGroup : undefined,
    generalFeatSourceChoices: generalAudit.exact.map(({slot,source})=>({slotLabel:slot.label,documentId:source.documentId,revision:source.revision})),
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
    armorPotency: cls.name === 'Summoner' ? armorPotency : undefined,
    speedFt: anc.speedFt + (hasFleet ? 5 : 0),
    perception,
    classDC,
    saves,
    skills,
    lores: [{ name: bg.loreName, modifier: mods.int + lvl + 2, profRank: 2 }],
    weapons,
    shield,
    spellcasters,
    focusPointsMax: focusSpells.length > 0 ? 1 : 0,
    focusPointsCurrent: focusSpells.length > 0 ? 1 : 0,
    focusSpells,
    rituals: [],
    feats,
    specials,
    languages: ['Common', ...(anc.name !== 'Human' ? [anc.name] : [])],
    equipment,
    consumables,
    companions,
    hasReactiveStrike: cls.name === 'Fighter' || featLower.has('reactive strike') || featLower.has('attack of opportunity'),
    hasShieldBlock: directShieldGrant || featLower.has('shield block'),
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
  });
  onLandSpeed?.(observeBuilderLandSpeed(sheet.id,anc.name,anc.speedFt,feats,sheet.speedFt));
  return sheet;
}
