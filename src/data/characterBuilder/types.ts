import type { AttributeKey, VisionType, SkillKey, SaveKey, ProficiencyRank, CompanionKind, WeaponGroup } from '../../types/pf2e';
import type { WeaponProficiencyCategory } from '../../lib/pf2eClassProgression';

export interface AncestryOption {
  name: string;
  hp: number;
  speedFt: number;
  vision: VisionType;
  fixedBoosts: AttributeKey[];
  flaw?: AttributeKey;
  freeBoosts: number;
  sourceId?: string;
  rarity?: string;
  manualReview?: string[];
  heritages: Array<{ name: string; visionOverride?: VisionType; hpBonus?: number; note: string; sourceId?: string; manualReview?: boolean; rarity?: string }>;
}

export interface BackgroundOption {
  name: string;
  /** Its name in the book, where this game uses another. */
  published?: string;
  /** Where it comes from, as the picker's filter names it. */
  book: 'Player Core books' | 'Strength of Thousands' | 'Other books';
  /** Uncommon and rare backgrounds need the GM's agreement. */
  rarity?: 'uncommon' | 'rare';
  boostOptions: AttributeKey[]; // Pick 1 from this list + 1 Free
  /** Attribute boosts in all when not the usual two: only the listed one, or a second free one. */
  boosts?: 1 | 3;
  /** Skills it always trains. Once resolved for a draft, the chosen skill too. */
  trainedSkills: SkillKey[];
  /** One more trained skill, picked from these. */
  skillChoice?: SkillKey[];
  /** Empty when the background trains no Lore. */
  loreName: string;
  /** What the player's own Lore is about, or the only Lores the book allows. */
  loreChoice?: string | readonly string[];
  /** Skill feat. Empty when it grants none; an option in brackets is part of the feat. */
  bonusFeat: string;
  /** The feat's option follows the chosen skill (Assurance), or is picked from these. */
  featOption?: 'skill' | readonly string[];
  /** The player takes one of these feats instead of `bonusFeat`. */
  featChoice?: readonly string[];
  /** The feat each chosen skill brings instead of `bonusFeat`. */
  featBySkill?: Partial<Record<SkillKey, string>>;
  /** A general feat on top. */
  generalFeat?: string;
  /** Boost, skill and Lore all come from the chosen deity. */
  deityChoice?: true;
  /** What it grants besides feats (backgroundAbilities.ts). */
  ability?: string;
  summary: string;
}

export interface ClassOption {
  name: string;
  hpPerLevel: number;
  keyAbilities: AttributeKey[];
  subclasses: string[];
  /** Builder label for the subclass choice (Hybrid study, Kinetic gate, ...). */
  subclassLabel?: string;
  perceptionRank: ProficiencyRank;
  saves: Record<SaveKey, ProficiencyRank>;
  weaponProfLvl1: ProficiencyRank;
  armorProfLvl1: ProficiencyRank;
  baseTrainedSkills: number;
  autoSkills: SkillKey[];
  tradition?: 'arcane' | 'divine' | 'occult' | 'primal';
  castingType?: 'prepared' | 'spontaneous';
  isBoundedCaster?: boolean;
  /** Spellcasting attribute when it differs from the key attribute (Magus: Int). */
  spellcastingAbility?: AttributeKey;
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
  /** Exact pinned equipment identity for projected base weapons. */
  sourceId?: string;
  itemLevel?: number;
  potency?:1;
  /** Uncommon: a starting choice only for a follower of a deity who favors it. */
  favoredOnly?: true;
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
  sourceId?: string;
  id: string;
  name: string;
  category: 'unarmored' | 'light' | 'medium' | 'heavy';
  acBonus: number;
  dexCap: number;
}

export interface ShieldCatalogItem {
  sourceId?: string;
  id: string;
  name: string;
  acBonus: number;
  hardness: number;
  maxHp: number;
}
