import {resolveVersatileChoices,elfAtavismHeritage,type VersatileChoices} from './versatileHeritageChoices';
import {
  AttributeKey,
  CharacterSheet,
  ChampionBlessing,
  CompanionKind,
  CompanionProfile,
  ConsumableItem,
  ImportedFeat,
  PfsFaction,
  ProficiencyRank,
  RangerTerrain,
  SaveKey,
  ShieldProfile,
  SkillKey,
  SpellEntry,
  SpellcasterProfile,
  WeaponAttack,
  WeaponGroup,
} from '../types/pf2e';
import { witchPatron,witchBasicLesson,witchFocusCapacity,witchArmamentAttack,WITCH_ARMAMENTS,type WitchArmament } from './rules/integration/witchPatrons';
import type { WizardThesis } from '../types/pf2e';
import { ancestryFeatWeapons, nativeAncestryWeaponRank, ancestryTrainingPlan, ancestryFeatBonusGrants, resolveAncestrySkillChoices, mergeAncestryLores, resolveGeneralTraining, resolveGnomeObsession, ancestryFeatInnateCasters, versatileFeatLanguages, type AncestryMagicChoices } from './ancestryFeatEffects';
import { fixedHeritageFeats, fixedHeritageSkills, replaceableHeritageSkills, heritageAncestryHp, heritageNaturalWeapons, heritageInnateCaster, type HeritageMagicChoice } from './ancestryHeritageRules';
import { classArmorCategories, dedicationExtra, familiarCategory, resolveDedications, type DedicationChoices, type DedicationResult } from './archetypeDedications';
import { BUILDER_CLASSES, psychicMind, psychicSubconscious, PSYCHIC_SUBCONSCIOUS, type PsychicSubconscious } from '../data/characterBuilder/classes';

export interface CharacterBuilderDraft {
  name: string;
  level: number;
  faction: PfsFaction;
  ancestryName: string;
  heritageName: string;
  heritageMagic?: HeritageMagicChoice;
  versatileChoices?: VersatileChoices;
  ancestryMagicChoices?: AncestryMagicChoices;
  generalTrainingChoice?: string;
  gnomeObsessionLore?: string;
  heritageSkillChoice?: SkillKey;
  naturalSkillChoices?: SkillKey[];
  additionalLanguages?: string[];
  useAlternateAncestryBoosts: boolean;
  ancestryFreeBoosts: AttributeKey[];
  backgroundName: string;
  backgroundFixedBoost: AttributeKey;
  backgroundFreeBoost: AttributeKey;
  className: string;
  subclassName: string;
  /** Explicit pinned class-feature choices, distinct from elective class feats. */
  /** Ordered attuned apparition IDs; the first is primary. */
  animistApparitions?: string[];
  taggedClassChoices?: import('./taggedClassChoices').TaggedClassChoice[];
  /** Explicit Empiricism methodology training; Arcana is the recommended default. */
  investigatorMethodologySkill?: 'arcana'|'crafting'|'occultism'|'society';
  wizardThesis?: WizardThesis;
  wizardExperimentalFeat?: string;
  psychicSubconscious?: PsychicSubconscious;
  psychicSignatures?: Record<number,string>;
  keyAbility: AttributeKey;
  freeBoostsLvl1: AttributeKey[];
  freeBoostsLvl5: AttributeKey[];
  /** Boosts at 10, 15 and 20; when unset the level 5 picks are reused. */
  freeBoostsLvl10?: AttributeKey[];
  freeBoostsLvl15?: AttributeKey[];
  freeBoostsLvl20?: AttributeKey[];
  trainedSkills: SkillKey[];
  rogueMastermindSkill?: 'arcana'|'nature'|'occultism'|'religion';
  /** Index zero is the level 2 skill increase; blank means not selected. */
  rogueSkillIncreases?: (SkillKey|'')[];
  witchInitialHex?: 'Phase Familiar' | 'Patron’s Puppet';
  witchLesson?: string;
  witchArmament?: WitchArmament;
  witchLessonSpell?: string;
  witchWildingSpell?: 'Summon Animal'|'Summon Plant or Fungus';
  selectedFeats: string[];
  elementalEvolutionDamage?:string;
  /** Ranger level-three skill increase: train an untrained skill or become expert in a trained skill. */
  rangerLevelThreeSkill?: SkillKey;
  /** Distinct initial warden spells, one per allocated Initiate Warden feat. */
  rangerWardenSpells?: string[];
  rangerFavoredTerrain?: RangerTerrain;
  /** Explicit archive source selections occupying an actual general-feat slot. */
  reviewedGeneralChoices?: {slotLabel:string;documentId:string}[];
  /** Feats taken with Free Archetype slots, in slot order (2nd, 4th, 6th ... level). */
  freeArchetypeFeats?: string[];
  /** Explicit Fighter Weapon Mastery selection, independent of equipped weapon. */
  fighterWeaponGroup?: WeaponGroup;
  championBlessingChoice?: 'shield'|'armament'|'swiftness';
  championArmamentSlot?: 'primary'|'secondary';
  /** Voice of Nature grants one of these feats, outside class feat slots. */
  druidVoiceOfNature?: 'Animal Empathy' | 'Plant Empathy';
  druidExploredOrder?: string;
  /** Name of a second companion when Animal and Leaf orders are combined. */
  druidSecondCompanionName?: string;
  /** A chosen primary deity domain, bound only during approved Font creation. */
  clericDomain?: {deityId:string;domain:string};
  clericSanctification?: {deityId:string;choice:NonNullable<CharacterSheet['sanctification']>};
  /** Choices made for archetype dedications (option, skills, cantrips), keyed by dedication name. */
  dedicationChoices?: DedicationChoices;
  /** Opt into level-one personal gear purchasing; default gear stays supplied. */
  startingGearFunding?: 'campaign-supplied'|'personal-15-gp';
  primaryWeaponId: string;
  secondaryWeaponId: string;
  armorId: string;
  shieldId: string;
  selectedCantrips: string[];
  selectedRank1Spells: string[];
  selectedRank2Spells: string[];
  sorcererSignatureChoices?: Record<number, string>;
  oracleSignatureChoices?: Record<number, string>;
  /** Lore mystery: the Lore skill it trains. */
  oracleLore?: string;
  /** Alchemist: formulas chosen for the formula book (beyond the research field's two). */
  alchemistFormulas?: string[];
  bardSignatureChoices?: Record<number,string>;
  /** One additional muse for the level-2 Multifarious Muse selection. */
  bardAdditionalMuse?:string;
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
