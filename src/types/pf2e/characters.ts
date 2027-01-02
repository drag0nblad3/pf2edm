import type {ConstructBreakage} from '../../lib/rules/integration/constructVitality';
import type {ConstructPrototypeChoice} from '../../lib/rules/integration/constructCompanion';
import type { AttributeKey, SkillKey, SaveKey, ProficiencyRank, VisionType, PfsFaction, ExplorationActivity, WeaponGroup, RangerTerrain } from './core';
import type { InventoryItemEntry, WeaponAttack } from './equipment';
import type { SpellEntry, SpellcasterProfile, DailyResources } from './spells';
import type { ConditionName, ConditionInstance } from './combat';

export interface FeatRuleChoice {
  occurrenceId:string;
  rawFingerprint:string;
  value:string|number|boolean;
}
export type IntrinsicGrantSlot='class'|'ancestry'|'heritage';
/** Inert, owner-bound ChoiceSet decisions for an exact selected intrinsic
 * source. A saved hint alone never establishes reviewed acquisition. */
export interface IntrinsicGrantChoiceHint {
  ownerId:string;
  slot:IntrinsicGrantSlot;
  selectionKey:string;
  documentId:string;
  revision:string;
  fingerprint:string;
  choices:FeatRuleChoice[];
}
export interface FeatSourceLink {
  acquisitionId:string;
  documentId:string;
  revision:string;
  fingerprint:string;
  selectionKey:string;
  choices?:FeatRuleChoice[];
}
export interface ImportedFeat {
  sourceLink?: FeatSourceLink;
  /** Pinned published identity captured when the feat is acquired from the compact compendium. */
  publishedFeatSourceId?: string;
  id: string;
  name: string;
  category: 'Class' | 'Ancestry' | 'Skill' | 'General' | 'Archetype' | 'Feature';
  level: number;
  extra?: string;
  /** The Pathbuilder slot this feat filled, e.g. "Free Archetype 2" or "Fighter Feat 4". */
  slot?: string;
  /** True when the feat was taken with a Free Archetype variant-rule slot. */
  isFreeArchetype?: boolean;
  /** Set when the feat is a daily choice (e.g. Combat Flexibility); replaced at the next daily preparations. */
  dailyChoice?: string;
  actions?: 1 | 2 | 3 | 'reaction' | 'free' | 'passive';
  summary: string;
  /** Full rules text from the bundled compendium, when known. */
  rulesText?: string;
  traits?: string[];
  prerequisites?: string;
  trigger?: string;
  frequency?: string;
  sourceBook?: string;
  combatActionKey?:
    | 'sudden_charge'
    | 'exacting_strike'
    | 'assisting_shot'
    | 'combat_grab'
    | 'brutish_shove'
    | 'sleek_reposition'
    | 'combat_assessment'
    | 'lightning_swap'
    | 'devoted_guardian'
    | 'anoint_ally'
    | 'person_of_interest'
    | 'desperate_prayer'
    | 'even_the_odds'
    | 'raise_symbol'
    | 'head_stomp'
    | 'incredible_aim'
    | 'snipers_aim'
    | 'archers_aim'
    | 'deadly_aim'
    | 'hell_lancer_shot'
    | 'blessed_sentinel'
    | 'enchanting_shot'
    | 'grudge_strike'
    | 'piercing_doom'
    | 'perfect_finisher'
    | 'dual_handed_assault'
    | 'twirling_throw'
    | 'bespell_strikes'
    | 'sympathetic_strike'
    | 'double_shot'
    | 'swipe'
    | 'impaling_finisher'
    | 'oversized_throw'
    | 'quick_reversal'
    | 'bleed_out'
    | 'everstand_stance'
    | 'agile_shield_grip'
    | 'blessed_spell'
    | 'united_assault'
    | 'dragging_strike'
    | 'snagging_strike'
    | 'lunge_strike'
    | 'point_blank_stance'
    | 'administer_ambient_magic'
    | 'revivifying_mutagen'
    | 'regurgitate_mutagen'
    | 'repel_ambient_magic'
    | 'dueling_parry'
    | 'twin_parry'
    | 'extravagant_parry'
    | 'unbalancing_finisher'
    | 'retreating_finisher'
    | 'vicious_swing'
    | 'double_slice'
    | 'twin_feint'
    | 'slam_down'
    | 'disarming_assault'
    | 'intimidating_strike'
    | 'rage'
    | 'moment_of_clarity'
    | 'furious_finish'
    | 'shake_it_off'
    | 'hunt_prey'
    | 'hunters_aim'
    | 'hunted_shot'
    | 'rebounding_toss'
    | 'flurry_of_blows'
    | 'confident_finisher'
    | 'spellstrike'
    | 'spell_swipe'
    | 'expansive_spellstrike'
    | 'elemental_blast'
    | 'exploit_vulnerability'
    | 'devise_stratagem'
    | 'battle_medicine'
    | 'lay_on_hands'
    | 'reactive_strike'
    | 'shield_block'
    | 'nimble_dodge'
    | 'champions_reaction'
    | 'champion_aura'
    | 'reach_spell'
    | 'knowledge_of_shapes'
    | 'poison_weapon'
    | 'divine_infusion'
    | 'cast_down'
    | 'heroic_recovery'
    | 'defensive_recovery'
    | 'martyr'
    | 'restorative_strike'
    | 'snowdrift_spell'
    | 'in_tune'
    | 'tender_ministrations'
    | 'elemental_defense'
    | 'vampiric_spell'
    | 'safeguard_spell'
    | 'current_spell'
    | 'knockback_spell'
    | 'split_shot'
    | 'elaborate_flourish'
    | 'widen_spell' | 'grasping_spirits_spell'
    | 'conceal_spell'
    | 'melodious_spell'
    | 'nonlethal_spell'
    | 'energy_ablation'
    | 'monk_strike'
    | 'monk_defense'
    | 'class_stance'
    | 'fascinating_performance'
    | 'disturbing_knowledge' | 'bon_mot' | 'dirty_trick' | 'no_cause_for_alarm'
    | 'goblin_song'
    | 'catfolk_dance'
    | 'grasping_reach'
    | 'scamper'
    | 'custom_active';
  customRule?: {
    actions: 1 | 2 | 3 | 'reaction' | 'free';
    rollType: 'none' | 'strike' | 'skill' | 'save';
    skillOrSave?: SkillKey | SaveKey;
    damageFormula?: string;
    damageType?: string;
    healFormula?: string;
    conditionName?: ConditionName;
    conditionValue?: number;
    notes: string;
  };
  ruleStatus: 'automated' | 'resolved' | 'custom';
}

export interface ConsumableItem {
  /** Fixed at creation; exact source and physical dose identity survive transfers/saves. */
  mutagenEnergyChoice?: import('../../lib/rules/integration/energyMutagenProfiles').EnergyChoice;
  mutagenSkillChoice?: import('../../lib/rules/integration/temporaryMutagenSkills').TemporaryMutagenSkillChoice;
  /** The bane creature type this oil was made for; fixed once recorded. */
  baneType?: import('../../lib/rules/integration/propertyRuneCatalog').BaneType;
  /** The damage type this potion was made to resist; fixed once recorded. */
  resists?: string;
  /** Exact published spell and fixed rank inscribed on an owned scroll. */
  scrollSpell?: { sourceId: string; name: string; rank: number };
  /** Stable published equipment identity, independent of display name. */
  equipmentSourceId?: string;
  /** Additive feat (source id) mixed in when Quick Alchemy made this item. */
  additive?: string;
  /** Debilitating Bomb (L6 additive) chosen effect. */
  debilitatingChoice?: 'dazzled' | 'deafened' | 'off-guard' | 'speed-penalty';
  id: string;
  name: string;
  quantity: number;
  usedThisSession: number;
  category: 'potion' | 'elixir' | 'scroll' | 'bomb' | 'talisman' | 'other';
  priceGp?: number;
  healFormula?: string;
  damageFormula?: string;
  damageType?: string;
  splashDamage?: number;
  autoHit?: boolean;
  persistentDamage?: { formula: string; type: string };
  appliesConditionToTarget?: { name: ConditionName; value?: number; durationRounds?: number };
  appliesConditionToSelf?: { name: ConditionName; value?: number; durationRounds?: number };
  partyBuffCondition?: { name: ConditionName; value?: number; durationRounds?: number };
  removesConditions?: ConditionName[];
  effectNote?: string;
  /** Item level (alchemical items: used for Burn It! and formula levels). */
  itemLevel?: number;
  /** Bomb item bonus to attack rolls (moderate +1, greater +2, ...). */
  attackItemBonus?: number;
  /** Bomb range increment (20 ft; Far Lobber makes it 30). */
  rangeIncrementFt?: number;
  /** Archive traits, when known (alchemical, bomb, splash, infused, ...). */
  traits?: string[];
  /** A versatile vial (Quick Vial or one drawn from the daily stock). */
  versatileVial?: boolean;
  /** Quick Alchemy items lose potency: 'end-turn' (quick vial), 'start-next-turn'
   * (created consumable) or 'end-next-turn' (Enduring Alchemy tools/elixirs). */
  quickAlchemyExpiry?: 'end-turn' | 'start-next-turn' | 'end-next-turn';
  /** Round the Quick Alchemy item was made (for 'end-next-turn'). */
  quickAlchemyRound?: number;
  /** Advanced Alchemy infused item: gone at the next daily preparations. */
  infused?: boolean;
  /** Native infused-item creator; legacy/imported items have no verified creator. */
  alchemicalCreatorId?: string;
  /** Bomb rider value on a critical hit (Dread Ampoule: Frightened 2). */
  criticalConditionValue?: number;
  /** Bomb rider lasts until the start of the thrower's next turn (Ghost Charge, Bottled Lightning). */
  riderUntilThrowerTurn?: boolean;
  /** Bomb rider only affects undead and creatures with void healing (vitality damage). */
  riderVitalityOnly?: boolean;
  /** A rider the engine doesn't resolve yet (saves after a bomb hit). */
  riderManual?: string;
}

/** Explicit native Blessing of the Devoted choice. */
export type ChampionArmamentRune='Ghost Touch'|'Fearsome'|'Returning'|'Shifting'|'Vitalizing';
export type ChampionBlessing = {kind:'shield'|'swiftness'} | {kind:'armament';weaponId:string;rune:ChampionArmamentRune;grantTracked?:true};

/** Second implement choices with connected initiate activities. */
export type SecondImplementSelection={kind:'amulet'|'bell'|'chalice'|'lantern'|'mirror'|'regalia'|'tome'|'weapon'}|{kind:'wand';wandType:'cold'|'electricity'|'fire'};

export interface ShieldProfile {
  /** Pinned base equipment identity; authored HP and reinforcing state stay separate. */
  equipmentSourceId?: string;
  name: string;
  acBonus: number;
  hardness: number;
  maxHp: number;
  currentHp: number;
  /** Broken Threshold (defaults to half max HP). A broken shield gives no AC bonus. */
  brokenThreshold?: number;
  /** Temporary functional patch, without restoring HP. */
  temporaryPatch?: true;
  /** Explicit permanent reinforcing rune, when its physical tier is known. */
  reinforcingRuneTier?: 'minor'|'lesser'|'moderate'|'greater'|'major'|'supreme';
  /** The effect that made this shield; it is gone when that effect ends. */
  createdBy?: string;
  /** Scoped hardness on a temporary shield; only the triggering attack type. */
  conditionalHardness?: {bonus:number;types:readonly string[]};
  /** The shield came with Shield Block for a wielder who lacks the feat. */
  lendsShieldBlock?: true;
  /** Projection basis for the temporary Champion blessing; never an owned rune. */
  blessedShieldBase?: {hardness:number;maxHp:number;brokenThreshold?:number;level:number};
}

export type CompanionKind = 'animal_companion' | 'eidolon' | 'minion' | 'familiar';

export type SupportEffectKey =
  | 'wolf_offguard'
  | 'bear_bonus_damage'
  | 'cat_offguard'
  | 'bird_dazzle_bleed'
  | 'horse_charge_bonus'
  | 'badger_rage_damage'
  | 'terror_bird_screech'
  | 'legchair_cover'
  | 'rhino_clumsy'
  | 'triceratops_gore'
  | 'draft_assist'
  | 'companion_fear'
  | 'scorpion_poison'
  | 'antelope_bleed'
  | 'generic_support';

/** Optional sheet projection contract. Missing means unknown, not zero or untrained.
 * These fields do not authorize rule execution; future source adapters will populate them. */
export interface ActorSheetDetails {
  proficiencies?: {
    perception?: ProficiencyRank;
    classDC?: ProficiencyRank;
    saves?: Partial<Record<SaveKey, ProficiencyRank>>;
    armor?: Partial<Record<'unarmored'|'light'|'medium'|'heavy', ProficiencyRank>>;
    weapons?: Partial<Record<'unarmed'|'simple'|'martial'|'advanced', ProficiencyRank>>;
    specializedWeapons?: { name: string; rank: ProficiencyRank }[];
  };
  resistances?: { type: string; value: number; exceptions?: string }[];
  weaknesses?: { type: string; value: number; exceptions?: string }[];
  immunities?: string[];
  senses?: { type: string; acuity?: 'precise'|'imprecise'|'vague'; rangeFt?: number }[];
  alternateSpeeds?: Partial<Record<'climb'|'swim'|'fly'|'burrow', number>>;
  /** Future rule-engine output; the sheet must not sum or apply these entries. */
  statistics?: { selector: string; total?: number; modifiers?: { label: string; value: number; type?: string; sourceId?: string; applied?: boolean }[] }[];
}

export interface CharacterSheetDetails extends ActorSheetDetails {
  currency?: Partial<Record<'pp'|'gp'|'sp'|'cp', number>>;
  bulk?: { carried?: number; encumberedAt?: number; maximum?: number };
  /** Explicit item-instance equipment state, never inferred from a display name. */
  equippedItems?: { itemId: string; name: string; state: 'held'|'worn'|'stowed'; hands?: 0|1|2; invested?: boolean }[];
}

export interface CompanionProfile {
  constructPrototype?: ConstructPrototypeChoice;
  constructAdvanced?:boolean;
  constructStage?:import('../../lib/rules/integration/constructCompanion').ConstructStage;
  constructBreakthrough?:import('../../lib/rules/integration/constructCompanion').ConstructBreakthrough;
  constructRevolutionary?:boolean;
  constructRevolution?:import('../../lib/rules/integration/constructCompanion').ConstructRevolution;
  constructDestroyed?:boolean;
  constructBreakage?:ConstructBreakage;
  constructVitalityAtSeconds?:number;
  sheetDetails?: ActorSheetDetails;
  id: string;
  name: string;
  kind: CompanionKind;
  startMounted?:boolean;
  stabled?:boolean;
  barding?:{owned:string[];equipped?:string};
  purchasedMount?:{source:string;level:number;war:boolean};
  mountSpeeds?:Partial<Record<'fly'|'swim'|'climb',number>>;
  subtype: string;
  size: 'Tiny' | 'Small' | 'Medium' | 'Large' | 'Huge' | 'Gargantuan';
  isMature?: boolean;
  animalAdvancement?: 'Nimble'|'Savage';
  isMount?: boolean;
  supportBenefit?: string;
  supportEffectKey?: SupportEffectKey;
  /** Known native factory contribution already included in eidolon AC. Not owner authority. */
  eidolonArmorBase?: {version:'native-eidolon-ac-v1';includedPotency:0|1|2|3};
  dragonBreathChoice?: import('../../lib/rules/integration/eidolonBreathChoice').DragonBreathChoice;
  /** Key attribute, attacks and other choices made when the eidolon was created. */
  eidolonBuild?: import('../../lib/eidolonPresets').EidolonBuild;
  maxHp: number;
  /** Independent companion vitality; absent on legacy records, eidolons share their owner. */
  currentHp?: number;
  ac: number;
  speedFt: number;
  perception: number;
  vision: VisionType;
  saves: Record<SaveKey, number>;
  skills: Partial<Record<SkillKey, number>>;
  weapons: WeaponAttack[];
  specialAbilities?: string[];
  /** Familiars: abilities chosen at today's daily preparations (familiar and master abilities). */
  dailyAbilities?: string[];
  /** Native class-familiar grant identity; preserves permanent stat projection on rescale. Owner feat remains the authority in combat. */
  familiarGrantSourceId?: string;
  /** Class feat that granted this animal companion (e.g. Faithful Steed). Owner feat remains the authority in combat. */
  companionGrantSourceId?: string;
  /** Speed and vision before today's familiar abilities, and the HP that Tough currently adds. */
  baseStats?: { speedFt: number; vision: VisionType; hpBonus: number };
  portraitColor: string;
  portraitUrl?: string;
  /** Explicit gallery choice, even when it matches the original automatic art. */
  companionSpriteOverride?: boolean;
  tokenArtRequest?: TokenArtRequest;
}

export type ClericDoctrineChoice = 'Warpriest' | 'Cloistered Cleric';

export interface PathbuilderBlueprint {
  rawBuild: Record<string, unknown>;
  /** Explicitly confirmed import choice; not inferred from arbitrary export labels. */
  clericDoctrine?: ClericDoctrineChoice;
  sourceLevel: number;
  autoSyncLevel?: boolean;
  /** User-confirmed group for the source-level Fighter; remains dormant below level 5. */
  fighterWeaponGroup?: WeaponGroup;
}

export interface TokenArtRequest {
  id: string;
  requestedAt: string;
}

export interface ExternalRuleRequest {
  requestId: string;
  kind: 'spell' | 'feat';
  name: string;
  rankOrLevel: number;
  tradition?: SpellEntry['tradition'];
  requestedAt: string;
}
export type WizardThesis = 'Experimental Spellshaping' | 'Improved Familiar Attunement' | 'Spell Blending' | 'Spell Substitution' | 'Staff Nexus';

export interface AttributeBoostLedger {
  useAlternateAncestryBoosts?: boolean;
  ancestryFixed: AttributeKey[];
  ancestryFree: AttributeKey[];
  ancestryFlaws: AttributeKey[];
  backgroundFixed: AttributeKey[];
  backgroundFree: AttributeKey[];
  classKey: AttributeKey;
  initialFree: AttributeKey[];
}

export interface RecordedFeatChoice {
  name: string;
  category: ImportedFeat['category'];
  level: number;
  slot?: string;
  extra?: string;
  isFreeArchetype?: boolean;
}

export interface RecordedSpellChoice {
  name: string;
  rank: number;
  tradition?: string;
  isCantrip?: boolean;
  isFocus?: boolean;
  source?: string;
}

export interface RecordedSkillIncrease {
  skill: string;
  fromRank?: ProficiencyRank;
  toRank: ProficiencyRank;
  source?: string;
}

/** Durable snapshot of exact character creation choices (ancestry, boosts, skills, feats, spells, class picks, gear). */
export interface CharacterCreationRecord {
  recordedAt: string;
  source: 'builder' | 'pathbuilder' | 'iconic';
  startingLevel: number;
  ancestry: string;
  heritage: string;
  background: string;
  className: string;
  subclass?: string;
  keyAbility: AttributeKey;
  attributeBoosts: AttributeBoostLedger;
  lockedSkills?: SkillKey[];
  chosenSkills?: SkillKey[];
  trainedSkills: SkillKey[];
  startingLores: string[];
  languages: string[];
  classChoices?: Record<string, string | string[]>;
  startingFeats: RecordedFeatChoice[];
  startingSpells?: RecordedSpellChoice[];
  startingGear?: {
    weapons: string[];
    armor?: string;
    shield?: string;
    equipment: string[];
  };
  /** Exact CharacterBuilderDraft snapshot when created in the native character builder. */
  builderDraft?: import('../../lib/characterBuilderDraft').CharacterBuilderDraft;
}

/** Per-level progression ledger recording every choice and mechanical unlock at a specific character level. */
export interface CharacterLevelChoiceRecord {
  level: number;
  recordedAt: string;
  source: 'builder' | 'level-up' | 'iconic-plan' | 'pathbuilder-import' | 'blueprint-slice' | 'manual';
  hpGain?: number;
  maxHpAfter?: number;
  attributeBoosts?: AttributeKey[];
  partialBoosts?: AttributeKey[];
  skillIncreases?: RecordedSkillIncrease[];
  featsGained?: RecordedFeatChoice[];
  spellsGained?: RecordedSpellChoice[];
  featuresGained?: string[];
  proficiencyChanges?: string[];
  notes?: string[];
}

export interface CharacterSheet {
  sheetDetails?: CharacterSheetDetails;
  id: string;
  source: 'pathbuilder' | 'iconic' | 'builder';
  /** Presentation and recommended advancement preset, independent of mechanical origin. */
  iconicPresetId?:string;
  pathbuilderId?: string;
  pathbuilderBlueprint?: PathbuilderBlueprint;
  /** Pending half-boosts from native advancement (legacy field name); no effect until paired. */
  iconicPartialBoosts?: AttributeKey[];
  lastUpdatedAt: string;
  name: string;
  ancestry: string;
  /** Source-backed base traits; not a claim that all physiology mechanics are implemented. */
  ancestryTraits?: string[];
  versatileChoices?: import('../../lib/versatileHeritageChoices').VersatileChoices;
  /** Non-executable ancestry review notes, kept out of feat/special inference. */
  ancestryManualReview?: string[];
  size?: 'Tiny'|'Small'|'Medium'|'Large'|'Huge'|'Gargantuan';
  heritage: string;
  background: string;
  className: string;
  subclass?: string;
  /** Exact weapon selected as the first Thaumaturge implement. */
  thaumaturgeImplementWeaponId?: string;
  secondImplement?: SecondImplementSelection;
  championBlessing?: ChampionBlessing;
  wizardThesis?: WizardThesis;
  /** Explicit Fighter Weapon Mastery choice; absent on older or ambiguous imported sheets. */
  fighterWeaponGroup?: WeaponGroup;
  /** Inert builder selection hints; never sufficient to authorize a compiled rule. */
  generalFeatSourceChoices?: {slotLabel:string;documentId:string;revision:string}[];
  intrinsicGrantChoices?: IntrinsicGrantChoiceHint[];
  level: number;
  xp: number;
  faction: PfsFaction;
  sanctification?: 'None' | 'Holy' | 'Unholy';
  vision: VisionType;
  keyAbility: AttributeKey;
  attributes: Record<AttributeKey, number>;
  maxHp: number;
  currentHp: number;
  tempHp: number;
  ac: number;
  speedFt: number;
  perception: number;
  classDC: number;
  saves: Record<SaveKey, number>;
  skills: Record<SkillKey, { modifier: number; profRank: ProficiencyRank }>;
  lores: Array<{ name: string; modifier: number; profRank: ProficiencyRank }>;
  weapons: WeaponAttack[];
  shield?: ShieldProfile;
  /** Ordered source IDs for daily Animist attunement (first is primary). */
  animistApparitions?: string[];
  /** Lores known only through the apparitions attuned to today. */
  apparitionLores?: string[];
  /** The apparition Relinquish Control was learned with, attuned to every day. */
  boundApparitionId?: string;
  spellcasters: SpellcasterProfile[];
  focusPointsMax: number;
  focusPointsCurrent: number;
  focusSpells: SpellEntry[];
  rituals: string[];
  feats: ImportedFeat[];
  specials: string[];
  /** Exact published identity of decorated `specials` labels, keyed by the
   * exact label. Identity and provenance only: grants no rules. */
  specialSourceIds?: Readonly<Record<string, string>>;
  /** Alchemist formula book: formula families (one formula covers every type). */
  formulaBook?: string[];
  /** Equipment source IDs of formulas this character bought and copied into a formula book. Empty by default. */
  knownFormulas?: string[];
  /** Formulas chosen from feat grants, keyed by feat source ID and grant pool. */
  grantedFormulas?: Record<string, string[]>;
  languages: string[];
  equipment: string[];
  /** Exact published identity of display-inventory labels, keyed by the exact
   * `equipment` label. Identity and provenance only: grants no rules. */
  equipmentSourceIds?: Readonly<Record<string, string>>;
  /** Structured PF2e inventory tracking held, worn, stowed, dropped, bulk, and daily invested (attuned) state. */
  inventory?: InventoryItemEntry[];
  /** Already included in max/current HP by a verified worn equipment transaction. */
  wornEquipmentHpBonus?: number;
  /** Exact inventor innovation item; never derived from name or another copy. */
  weaponInnovation?:import('../../lib/rules/integration/inventorInnovation').WeaponInnovation;
  /** Exact granted armor instance; not an inferred equipment label. */
  armorInnovationItemId?:string;
  /** Confirmed worn item source IDs; invested is an explicit daily choice. */
  wornItemRules?: {sourceId:string;invested:boolean}[];
  /** Explicit invested held weapon for the native Summoner eidolon. */
  eidolonInvestedWeaponId?:string;
  /** Explicit confirmation of one owned, worn and invested handwraps inventory entry. */
  eidolonInvestedHandwraps?:string;
  /** Only rebuilt non-item skill and Perception bases are eligible initially. */
  passiveItemBase?: 'pathbuilder-skill-perception-v1';
  /** Save base reconstructed from attribute, proficiency and explicit resilient rune only. */
  passiveSaveBase?: 'pathbuilder-resilient-v1';
  consumables: ConsumableItem[];
  heroPoints: number;
  hasReactiveStrike: boolean;
  hasShieldBlock: boolean;
  hasNimbleDodge: boolean;
  hasChampionsReaction: boolean;
  hasBattleMedicine: boolean;
  hasGangUp: boolean;
  hasCatFall: boolean;
  hasBravery: boolean;
  sneakAttackDice: number;
  /** Sneak attack die size (6 = d6). Archetype Sneak Attacker uses d4 until 6th level. Defaults to 6. */
  sneakAttackDie?: number;
  rangerEdge?: 'flurry' | 'precision' | 'outwit';
  rangerFavoredTerrain?: RangerTerrain;
  explorationActivity: ExplorationActivity;
  /** Free lasting effects kept running between fights (rules/exploration/standingEffects.ts): effect id to its mode, or 'off'. */
  keptUp?: Record<string,string>;
  portraitColor: string;
  portraitUrl?: string;
  /** Selected built-in ancestry/fighting-style/skin-tone sprite configuration. */
  pcSprite?: import('../../lib/pcSpriteMatcher').PcSpriteSelection;
  /** Durable external art request; cleared by a manual replacement or cancellation. */
  tokenArtRequest?: TokenArtRequest;
  externalRuleRequests?: ExternalRuleRequest[];
  /** Player rechoices of Do Not Implement picks; the original name is kept. */
  dniReplacements?: import('../../lib/dniRechoice').DniReplacementRecord[];
  // Player-authored story identity (preserved across Pathbuilder re-imports!)
  physicalDescription: string;
  backgroundSummary: string;
  personalHooks: string;
  companions?: CompanionProfile[];
  /** Staff, vials, tactics and other daily-preparation resources. */
  daily?: DailyResources;
  sessionsPlayed: number[];
  pendingLevelUp?: boolean;
  downtimeCompletedSession?: number;
  downtimeUsage?: { sessionNumber: number; days: number; /** Acupuncturist: the bonus or penalty to downtime skill checks, and the day it ends. */ qi?: { value: number; untilDay: number } };
  /** Published spell source → level at last failed Learn a Spell attempt. */
  failedSpellLearning?: Record<string,number>;
  /** Game-time checkpoint of the last failed Magical Shorthand attempt. */
  failedSpellLearningAtSeconds?: Record<string,number>;
  startingWealthStipendGp?: number;
  equipmentResetNote?: string;
  /** Set by the Pathbuilder importer: unsupported or skipped choices the GM should review. */
  importReport?: CharacterImportReport;
  /** Conditions that outlast an encounter (Wounded, Doomed, Drained, Fatigued...), carried by the session. */
  persistentConditions?: ConditionInstance[];
  /** Native encounter-entry projection, not a permanent character acquisition. */
  encounterCompiledEffects?:import('../../lib/rules/effects/compiledEffects').CompiledEffectState;
  /** Transient encounter projections keyed by physical companion identity. */
  encounterCompanionCompiledEffects?:Record<string,import('../../lib/rules/effects/compiledEffects').CompiledEffectState>;
  /** Transient scoped-effect projections from the same recipient inventory. */
  encounterScopedEffects?:import('../../lib/rules/effects/sourceScopedEffects').SourceScopedEffect[];
  encounterCompanionScopedEffects?:Record<string,import('../../lib/rules/effects/sourceScopedEffects').SourceScopedEffect[]>;
  /** Read-only session projection, not a permanent character acquisition. */
  explorationCompiledEffects?:import('../../lib/rules/integration/portableCompiledEffects').ExplorationCompiledProjection;
  /** Transient campaign clock anchor for native exploration boundaries. */
  sessionEffectClock?:{sessionStartSeconds?:number};
  /** Medics (character ids) whose Battle Medicine this character is immune to until the next daily preparations. */
  battleMedicineImmuneFrom?: string[];
  /** Encounter-local expiry rounds by medic character id, projected from the session clock. */
  battleMedicineImmuneUntilRound?: Record<string, number>;
  /** Tracked armor fundamental rune tiers (+0..+3 potency, 0..3 resilient) for PF2e rune transfers. */
  armorPotency?: number;
  armorResilient?: number;
  /** Durable record of character creation choices so the full character sheet can be inspected completely. */
  creationRecord?: CharacterCreationRecord;
  /** Chronological level-by-level log of attribute boosts, skill increases, feats, spells, and features. */
  levelHistory?: CharacterLevelChoiceRecord[];
  /** Uncommitted level-up intent; validated again against the current actor at settlement. */
  levelAdvancementDraft?: import('../../lib/campaigns/levelAdvancementDraft').LevelAdvancementDraft;
}

export interface CharacterDiffItem {
  field: string;
  before: string;
  after: string;
}

/** What happened to each part of a Pathbuilder export during import. */
export interface CharacterImportReport {
  /** Feats/features with no built-in rule; they import but need Auto-Fill or GM adjudication. */
  needsAdjudication: string[];
  /** Entries that could not be read and were left out. */
  skipped: string[];
  /** Other things the GM should check (e.g. free archetype slot mismatches). */
  warnings: string[];
  /** Feats Pathbuilder placed in free archetype slots. */
  freeArchetypeFeats: string[];
}
