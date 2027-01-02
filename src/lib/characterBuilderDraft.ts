import type { FreeArchetypeRule } from './rules/core/campaignArchetypePolicy';
import {type VersatileChoices} from './versatileHeritageChoices';
import {
  AttributeKey,
  CharacterSheet,
  ConsumableItem,
  CompanionKind,
  PfsFaction,
  RangerTerrain,
  SkillKey,
  WeaponGroup,
} from '../types/pf2e';
import { type WitchArmament } from './rules/integration/witchPatrons';
import type { WizardThesis } from '../types/pf2e';
import { type AncestryMagicChoices } from './ancestryFeatEffects';
import { type HeritageMagicChoice } from './ancestryHeritageRules';
import { type DedicationChoices } from './archetypeDedications';
import { type PsychicSubconscious } from '../data/characterBuilder/classes';

export interface CharacterBuilderDraft {
  name: string;
  /** Cosmetic selection only; the rendered portrait is attached at creation. */
  pcSprite?: CharacterSheet['pcSprite'];
  portraitUrl?: string;
  companionSpriteChoices?: Record<string, string>;
  level: number;
  faction: PfsFaction;
  ancestryName: string;
  heritageName: string;
  heritageMagic?: HeritageMagicChoice;
  versatileChoices?: VersatileChoices;
  /** Answers so far to each ancestry feat's choice, keyed by its source. */
  ancestryFeatAnswers?: Record<string,string>;
  ancestryMagicChoices?: AncestryMagicChoices;
  generalTrainingChoice?: string;
  gnomeObsessionLore?: string;
  heritageSkillChoice?: SkillKey;
  naturalSkillChoices?: SkillKey[];
  oldSoulSkillChoices?: SkillKey[];
  ancestrySkillChoices?: Record<string,SkillKey>;
  additionalLanguages?: string[];
  /** Declared regional familiarity / cultural exposure; never grants free languages. */
  languageAccess?:string[];
  useAlternateAncestryBoosts: boolean;
  ancestryFreeBoosts: AttributeKey[];
  backgroundName: string;
  backgroundLore?:string;
  backgroundAdditionalLore?:string;
  monkQiSpell?:'Qi Rush'|'Inner Upheaval';
  championDeity?:{deityId:string;sanctification:NonNullable<CharacterSheet['sanctification']>;skill?:SkillKey};
  championDevotion?:import('./rules/progression/championDeity').ChampionDevotion;
  /** Deity's Domain: one of the champion deity's primary domains. */
  championDomain?:string;
  /** The background's chosen skill, where it offers one. */
  backgroundTraining?:SkillKey;
  /** Option of the background's feat, such as the crafting specialty. */
  backgroundFeatOption?:string;
  backgroundDeityId?:string;
  /** Third boost, for a background that gives three. */
  backgroundThirdBoost?: AttributeKey;
  trainedLores?:string[];
  backgroundFixedBoost: AttributeKey;
  backgroundFreeBoost: AttributeKey;
  className: string;
  subclassName: string;
  /** Kineticist: the Gate's Threshold choice for each level (5, 9, 13, 17) already reached. */
  kineticistThresholds?: Record<number,string>;
  eidolonBuild?: import('./eidolonPresets').EidolonBuild;
  dragonBreathChoice?: import('./rules/integration/eidolonBreathChoice').DragonBreathChoice;
  /** Ordered five initial tactic IDs, then two at level 7. */
  commanderTacticIds?: string[];
  /** Legacy single-acquisition draft choice; repeated choices are ordered by acquisition level. */
  commanderExpansionChoice?: string;
  commanderExpansionChoices?: string[];
  /** Explicit pinned class-feature choices, distinct from elective class feats. */
  /** Ordered attuned apparition IDs; the first is primary. */
  animistApparitions?: string[];
  taggedClassChoices?: import('./taggedClassChoices').TaggedClassChoice[];
  /** Methodology training: Empiricism (Arcana by default) or Palatine Detective (Occultism by default). */
  investigatorMethodologySkill?: 'arcana'|'crafting'|'occultism'|'society'|'religion';
  /** Palatine Detective: its divine and its occult cantrip. */
  palatineCantrips?: import('./palatineDetective').PalatineCantrips;
  wizardThesis?: WizardThesis;
  wizardExperimentalFeat?: string;
  /** Staff Nexus: the two spellbook spells in the makeshift staff. */
  makeshiftStaff?: {cantrip?:string;spell?:string};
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
  /** Skill increases by slot (see builderSkillIncreases). Rogues keep rogueSkillIncreases. Absent on older drafts,
   * which keep their automatic increase; an empty record means none chosen yet. */
  skillIncreases?: Record<string,SkillKey>;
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
  rangerAdvancedWardenSpells?: string[];
  rangerFavoredTerrain?: RangerTerrain;
  /** Explicit archive source selections occupying an actual general-feat slot. */
  reviewedGeneralChoices?: {slotLabel:string;documentId:string}[];
  /** Feats taken with Free Archetype slots, in slot order (2nd, 4th, 6th ... level). */
  freeArchetypeFeats?: string[];
  /** The campaign's Free Archetype entitlement; absent means unrestricted. */
  freeArchetypeRule?: FreeArchetypeRule;
  /** Explicit Fighter Weapon Mastery selection, independent of equipped weapon. */
  fighterWeaponGroup?: WeaponGroup;
  championBlessingChoice?: 'shield'|'armament'|'swiftness';
  championArmamentSlot?: 'primary'|'secondary';
  championArmamentRune?: import('../types/pf2e').ChampionArmamentRune;
  /** Voice of Nature grant, outside class feat slots: Animal or Plant Empathy. */
  druidVoiceOfNature?: string;
  druidExploredOrder?: string;
  /** Name of a second companion when Animal and Leaf orders are combined. */
  druidSecondCompanionName?: string;
  /** The deity of the currently selected Divine Font; it opens that deity's
   * favored weapon as a starting choice and grants nothing by itself. */
  clericDeityId?: string;
  /** A chosen primary deity domain, bound only during approved Font creation. */
  clericDomain?: {deityId:string;domain:string};
  clericSanctification?: {deityId:string;choice:NonNullable<CharacterSheet['sanctification']>;skill?:SkillKey};
  /** Choices made for archetype dedications (option, skills, cantrips), keyed by dedication name. */
  dedicationChoices?: DedicationChoices;
  /** Opt into level-one personal gear purchasing; default gear stays supplied. */
  startingGearFunding?: 'campaign-supplied'|'personal-15-gp';
  primaryWeaponId: string;
  secondaryWeaponId: string;
  /** Additional ordinary purchased/supplied weapons, independent of the two UI quick picks. */
  additionalWeaponIds?: string[];
  /** Authored or otherwise explicitly supplied starting stock, not class-derived stats. */
  startingKit?: {equipment:string[];consumables:ConsumableItem[]};
  /** Kits taken or declined for the trained skills that use them (skillKits.ts); absent means the default. */
  skillKits?: import('./skillKits').SkillKitChoices;
  bondedItemName?:string;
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
  /** Formulas chosen from feat and class feature grants, by grant. */
  grantedFormulas?: Record<string, string[]>;
  bardSignatureChoices?: Record<number,string>;
  /** One additional muse for the level-2 Multifarious Muse selection. */
  bardAdditionalMuse?:string;
  selectedRank3Spells: string[];
  selectedRank4Spells?: string[];
  selectedRank5Spells?: string[];
  selectedRank6Spells?: string[];
  selectedRank7Spells?: string[];
  selectedRank8Spells?: string[];
  selectedRank9Spells?: string[];
  selectedRank10Spells?: string[];

  attachCompanion: boolean;
  companionKind: CompanionKind;
  companionSubtype: string;
  companionName: string;
  companionMature: boolean;
  companionMount: boolean;
  /** What Incredible Companion makes of a druid's mature companion. */
  companionAdvancement?: 'Nimble' | 'Savage';
  physicalDescription: string;
  backgroundSummary: string;
  personalHooks: string;
}
