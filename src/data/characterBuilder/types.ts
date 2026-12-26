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
  boostOptions: AttributeKey[]; // Pick 1 from this list + 1 Free
  trainedSkill: SkillKey;
  loreName: string;
  /** Published background allows an explicit Lore specialty or training choice. */
  loreChoice?:boolean;
  martialTrainingChoice?:boolean;
  /** Empty when the published feat is DNI. */
  bonusFeat: string;
  /** The published feat that is DNI, so the background grants none. */
  omittedFeat?: string;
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
