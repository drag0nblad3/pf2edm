import type { CompiledEffectDefinition, CompiledEffectState } from '../lib/rules/effects/compiledEffects';
import type { SourceScopedEffect } from '../lib/rules/effects/sourceScopedEffects';

export type AttributeKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

export type SkillKey =
  | 'acrobatics'
  | 'arcana'
  | 'athletics'
  | 'crafting'
  | 'deception'
  | 'diplomacy'
  | 'intimidation'
  | 'medicine'
  | 'nature'
  | 'occultism'
  | 'performance'
  | 'religion'
  | 'society'
  | 'stealth'
  | 'survival'
  | 'thievery';

export type SaveKey = 'fortitude' | 'reflex' | 'will';

export type ProficiencyRank = 0 | 2 | 4 | 6 | 8; // U / T / E / M / L

export type DegreeOfSuccess = 'criticalFailure' | 'failure' | 'success' | 'criticalSuccess';

export type VisionType = 'normal' | 'low-light' | 'darkvision';

export type LightLevel = 'bright' | 'dim' | 'dark';

export type PfsFaction =
  | "Envoy's Alliance"
  | 'Grand Archive'
  | 'Horizon Hunters'
  | 'Radiant Oath'
  | 'Verdant Wheel'
  | 'Vigilant Seal';

export type ExplorationActivity =
  | 'Scout'
  | 'Avoid Notice'
  | 'Detect Magic'
  | 'Investigate'
  | 'Search'
  | 'Defend'
  | 'Repeat a Spell'
  | 'Follow the Expert';

export type WeaponGroup =
  | 'sword'
  | 'axe'
  | 'hammer'
  | 'flail'
  | 'knife'
  | 'bow'
  | 'spear'
  | 'polearm'
  | 'pick'
  | 'brawling'
  | 'club'
  | 'firearm'
  | 'sling'
  | 'crossbow'
  | 'dart'
  | 'shield'
  | 'bomb'
  | 'other';

export interface DamageComponent { formula: string; type: string; category?: string }
export interface DamagePacket { amount: number; type: string; precision?: number }

/** Actual weapon attempts, not the shared multiple attack penalty counter. */
export interface TurnWeaponAttempt {
 id:string;
 turnId:string;
 weaponId:string;
 targetId:string;
 outcome:'criticalSuccess'|'success'|'failure'|'criticalFailure';
}
export interface WeaponAttack {
  /** Explicitly closed source inventories; absent fields are unknown. */
  damageSourceInventory?: {materials?: string[]; propertyRunesKnown?: true};
  /** Published additional strike damage and on-hit effect names. */
  damageComponents?: DamageComponent[];
  attackEffects?: string[];
  id: string;
  name: string;
  group: WeaponGroup;
  attackBonus: number;
  /** Potency rune item bonus, tracked separately from proficiency and ability. */
  potency?: number;
  /** Explicit striking rune tier, independent of inherent damage dice. */
  striking?: 0|1|2|3;
  attackAttribute?: AttributeKey;
  /** Required hands for holding and attacking (bows occupy one hand but need a second to fire). */
  handsRequired?:0|1|2;
  attackHands?:0|1|2;
  damageDice: number;
  damageDie: number;
  damageBonus: number;
  damageType: string;
  propertyRunes: Array<{ name: string; damageFormula?: string; damageType?: string; onCritCondition?: ConditionName }>;
  isRanged: boolean;
  rangeIncrementFt?: number;
  reachFt: number;
  reload: number; // 0, 1, or 2
  loaded?: boolean;
  traits: string[];
}

/** Explicit outcomes of an actual saving throw, in the defender's degree
 * orientation. Each entry is complete; an empty outcome is intentional. */
export interface SpellSaveOutcomeCondition {
  name: ConditionName;
  value?: number;
  /** Optional rank-scaled value; mutually exclusive with a fixed value. */
  valuePerRank?: number;
  durationRounds?: number;
  expiresOn?: 'caster' | 'target';
  expiresAt?: 'start' | 'end';
}
export interface SpellSaveOutcome {
  damageMultiplier: 0 | 0.5 | 1 | 2;
  conditions: SpellSaveOutcomeCondition[];
  persistent?: {formula:string;type:string}[];
}
export type SpellSaveOutcomes = Record<DegreeOfSuccess,SpellSaveOutcome>;

/** Reviewed temporary immunity to an effect family after specific save degrees. */
export interface SpellSaveImmunity {
  sourceId:string;
  scope:'all-casters'|'same-caster';
  degrees:DegreeOfSuccess[];
  duration: {kind:'turns'; actor:'caster'|'target'; boundary:'start'|'end'; remaining:number} | {kind:'encounter'};
}

/** Reviewed variant data at the actual cast rank. Geometry and effects
 * are resolved from this table, not inferred from action count or prose. */
export interface SpellTargetCount {
  min:number;
  max:number;
  /** Optional maximum separation between any two selected targets. */
  pairwiseWithinFt?:number;
}
export interface SpellCastVariant {
  /** Reviewed effect-only cast at this exact rank/mode. */
  compiledEffect?: CompiledEffectDefinition;
  actions:1|2|3;
  targetType:SpellEntry['targetType'];
  targetCount?:SpellTargetCount;
  rangeFt:number;
  areaRadiusFt?:number;
  saveType?:SaveKey;
  isSpellAttack?:boolean;
  damageFormula?:string;
  damageType?:string;
  damageComponents?:DamageComponent[];
  healFormula?:string;
  persistentDamage?:{formula:string;type:string};
  saveOutcomes?:SpellSaveOutcomes;
  saveImmunity?:SpellSaveImmunity;
  conditionApplied?:SpellEntry['conditionApplied'];
}

/** Complete reviewed mechanics for one effective cast rank. No interpolation. */
export interface SpellRankProfile {
  rank:number;
  mode:'fixed'|'variable';
  variants:SpellCastVariant[];
}

export interface SpellEntry {
  /** Exclusive reviewed effect-only casting path; never execute as a legacy buff. */
  compiledEffect?: CompiledEffectDefinition;
  id: string;
  name: string;
  rank: number; // 0 = cantrip
  actions: 1 | 2 | 3 | 'variable' | 'reaction' | 'free';
  tradition: 'arcane' | 'divine' | 'occult' | 'primal' | 'focus' | 'innate' | 'ritual';
  isFocus?: boolean;
  isCantrip?: boolean;
  isInnate?: boolean;
  /** Explicit daily frequency, if known. Undefined requires manual tracking. */
  innateUsesPerDay?: number;
  targetType:
    | 'singleEnemy'
    | 'singleAlly'
    | 'self'
    | 'aoeBurst'
    | 'aoeCone'
    | 'aoeLine'
    | 'multiEnemy'
    | 'emanation'
    | 'utility';
  /** Reviewed explicit distinct hostile targets at this cast rank. */
  targetCount?:SpellTargetCount;
  rangeFt: number;
  areaRadiusFt?: number;
  saveType?: SaveKey;
  isSpellAttack?: boolean;
  damageFormula?: string;
  damageComponents?: DamageComponent[];
  healFormula?: string;
  damageType?: string;
  persistentDamage?: { formula: string; type: string };
  /** Reviewed explicit four-degree table, replacing legacy generic save effects. */
  saveOutcomes?: SpellSaveOutcomes;
  /** Encounter-local only; elapsed-time windows require a campaign clock. */
  saveImmunity?: SpellSaveImmunity;
  /** Optional complete, rank-specific variant table for variable-action spells. */
  castVariants?: {rank:number;variants:SpellCastVariant[]};
  /** Explicit rank profiles replace generic heightening for this definition. */
  rankProfiles?: SpellRankProfile[];
  conditionApplied?: {
    name: ConditionName;
    value?: number;
    durationRounds?: number;
    onSuccess?: boolean;
    onCriticalFailureOnly?: boolean;
    expiresAt?: 'start' | 'end';
  };
  lightEffect?: { brightRadiusFt: number; dimRadiusFt: number } | 'darkness';
  summonSubtype?: 'animal' | 'elemental' | 'construct' | 'undead' | 'fey';
  description: string;
  sourceBook?: string;
  ruleStatus: 'automated' | 'resolved' | 'custom';
  /** No automatic execution until a faithful handler is implemented. */
  manualOnly?: boolean;
  /** Spell traits from the compendium (fear, incapacitation, manipulate...). */
  traits?: string[];
}

/** One prepared spell slot: the spell placed in it at daily preparations, and whether it's been cast. */
export interface PreparedSlot {
  spellName: string | null;
  expended: boolean;
  /** Cleric Divine Font slot: holds only the font spell (heal or harm). */
  font?: boolean;
  /** Extra school curriculum slot, never an ordinary preparation. */
  curriculum?: boolean;
}

export interface SpellcasterProfile {
  name: string;
  tradition: 'arcane' | 'divine' | 'occult' | 'primal' | 'innate';
  castingType: 'prepared' | 'spontaneous' | 'innate';
  ability: AttributeKey;
  attackBonus: number;
  spellDC: number;
  slotsMax: Record<number, number>;
  slotsUsed: Record<number, number>;
  /**
   * Prepared casters: the spellbook / known list, or the spells they've prepared before.
   * Spontaneous casters: the repertoire. Cantrips are included in both.
   */
  spells: SpellEntry[];
  /** Prepared casters only: the spell in each slot, keyed by slot rank. */
  preparedSlots?: Record<number, PreparedSlot[]>;
  /** Spontaneous casters only: signature spells, castable from any higher slot (heightened). */
  signatureSpells?: string[];
  /** Prepared casters only: the cantrips prepared today (5 normally). Undefined = not set up yet. */
  preparedCantrips?: string[];
  /** Cleric Divine Font: extra slots at the highest rank that can hold only this spell. */
  fontSpell?: 'heal' | 'harm';
  /** Bound permanent Font choice; only an independently authorized acquisition may establish it. */
  fontAcquisition?: {ownerId:string;deityId:string;revision:string;choice:'heal'|'harm'};
  /** Number of Divine Font slots, included in slotsMax at the highest rank. */
  fontSlots?: number;
  /** Exact reviewed school identity; capacity is included in slotsMax at listed ranks.
   * Only the acquisition owner may install this record. */
  curriculum?: {schoolId:string; ownerId:string; revision:string; ranks:number[]; cantripName:string|null};
  /** Rank of the extra slot from the familiar's Spell Battery (included in slotsMax). */
  batterySlotRank?: number;
}

/** Resources set at daily preparations that aren't spell slots. */
export interface DailyResources {
  /** The staff prepared today and its charges. */
  staff?: { name: string; charges: number; maxCharges: number };
  /** Alchemist versatile vials. */
  vials?: { current: number; max: number };
  /** Commander: tactics in the folio. */
  folio?: string[];
  /** Commander: tactics prepared today. */
  preparedTactics?: string[];
  /** Rest-clock day on which the familiar last used Familiar Focus. */
  familiarFocusDay?: number;
  /** Remaining-use tracking for imported ranked innate spells, unless their frequency is explicitly unknown. */
  innateUsed?: Record<string,number>;
}

/** Optional reviewed archive link. Legacy imports may omit it. The runtime
 * validates the link against current approved source evidence before use. */
/** Inert choice hint: independent review must bind this exact occurrence and value. */
export interface FeatRuleChoice {
  occurrenceId:string;
  rawFingerprint:string;
  value:string|number|boolean;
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
    | 'vicious_swing'
    | 'double_slice'
    | 'slam_down'
    | 'intimidating_strike'
    | 'rage'
    | 'hunt_prey'
    | 'hunted_shot'
    | 'flurry_of_blows'
    | 'confident_finisher'
    | 'spellstrike'
    | 'elemental_blast'
    | 'exploit_vulnerability'
    | 'devise_stratagem'
    | 'battle_medicine'
    | 'lay_on_hands'
    | 'reactive_strike'
    | 'shield_block'
    | 'nimble_dodge'
    | 'champions_reaction'
    | 'reach_spell'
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
}

export interface ShieldProfile {
  name: string;
  acBonus: number;
  hardness: number;
  maxHp: number;
  currentHp: number;
  /** Broken Threshold (defaults to half max HP). A broken shield gives no AC bonus. */
  brokenThreshold?: number;
}

export type CompanionKind = 'animal_companion' | 'eidolon' | 'minion' | 'familiar';

export type SupportEffectKey =
  | 'wolf_offguard'
  | 'bear_bonus_damage'
  | 'cat_offguard'
  | 'bird_dazzle_bleed'
  | 'horse_charge_bonus'
  | 'badger_rage_damage'
  | 'generic_support';

export interface CompanionProfile {
  id: string;
  name: string;
  kind: CompanionKind;
  subtype: string;
  size: 'Tiny' | 'Small' | 'Medium' | 'Large';
  isMature?: boolean;
  isMount?: boolean;
  supportBenefit?: string;
  supportEffectKey?: SupportEffectKey;
  /** Known native factory contribution already included in eidolon AC. Not owner authority. */
  eidolonArmorBase?: {version:'native-eidolon-ac-v1';includedPotency:0|1|2|3};
  maxHp: number;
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
  /** Speed and vision before today's familiar abilities, and the HP that Tough currently adds. */
  baseStats?: { speedFt: number; vision: VisionType; hpBonus: number };
  portraitColor: string;
  portraitUrl?: string;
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
export interface CharacterSheet {
  id: string;
  source: 'pathbuilder' | 'iconic' | 'builder';
  pathbuilderId?: string;
  pathbuilderBlueprint?: PathbuilderBlueprint;
  /** Pending half-boosts from native iconic advancement; no effect until paired. */
  iconicPartialBoosts?: AttributeKey[];
  lastUpdatedAt: string;
  name: string;
  ancestry: string;
  heritage: string;
  background: string;
  className: string;
  subclass?: string;
  /** Explicit Fighter Weapon Mastery choice; absent on older or ambiguous imported sheets. */
  fighterWeaponGroup?: WeaponGroup;
  /** Inert builder selection hints; never sufficient to authorize a compiled rule. */
  generalFeatSourceChoices?: {slotLabel:string;documentId:string;revision:string}[];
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
  spellcasters: SpellcasterProfile[];
  focusPointsMax: number;
  focusPointsCurrent: number;
  focusSpells: SpellEntry[];
  rituals: string[];
  feats: ImportedFeat[];
  specials: string[];
  languages: string[];
  equipment: string[];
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
  explorationActivity: ExplorationActivity;
  portraitColor: string;
  portraitUrl?: string;
  /** Durable external art request; cleared by a manual replacement or cancellation. */
  tokenArtRequest?: TokenArtRequest;
  externalRuleRequests?: ExternalRuleRequest[];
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
  downtimeUsage?: { sessionNumber: number; days: number };
  startingWealthStipendGp?: number;
  equipmentResetNote?: string;
  /** Set by the Pathbuilder importer: unsupported or skipped choices the GM should review. */
  importReport?: CharacterImportReport;
  /** Conditions that outlast an encounter (Wounded, Doomed, Drained, Fatigued...), carried by the session. */
  persistentConditions?: ConditionInstance[];
  /** Medics (character ids) whose Battle Medicine this character is immune to until the next daily preparations. */
  battleMedicineImmuneFrom?: string[];
  /** Tracked armor fundamental rune tiers (+0..+3 potency, 0..3 resilient) for PF2e rune transfers. */
  armorPotency?: number;
  armorResilient?: number;
}

export interface CharacterDiffItem {
  field: string;
  before: string;
  after: string;
}

// ---------- Tactical Combat & 24x30 Flip-Mat Types ----------

export type ConditionName =
  | 'Off-Guard'
  | 'Frightened'
  | 'Prone'
  | 'Grabbed'
  | 'Restrained'
  | 'Sickened'
  | 'Slowed'
  | 'Quickened'
  | 'Stunned'
  | 'Clumsy'
  | 'Enfeebled'
  | 'Dazzled'
  | 'Concealed'
  | 'Hidden'
  | 'Blessed'
  | 'Courageous'
  | 'Sure Strike'
  | 'Panache'
  | 'Raging'
  | 'Flying'
  | 'Hunted Prey'
  | 'Exploited Vulnerability'
  | 'Dying'
  | 'Wounded'
  | 'Persistent Damage'
  | 'Shield Raised'
  | 'Taking Cover'
  | 'Immobilized'
  | 'Boosted'
  | 'Disarmed'
  | 'Aided'
  | 'Blinded'
  | 'Confused'
  | 'Controlled'
  | 'Deafened'
  | 'Doomed'
  | 'Drained'
  | 'Fascinated'
  | 'Fatigued'
  | 'Fleeing'
  | 'Paralyzed'
  | 'Petrified'
  | 'Stupefied'
  | 'Unconscious'
  | 'Undetected'
  | 'Unnoticed'
  | 'Encumbered'
  | 'Climbing'
  | 'Lay on Hands AC'
  | 'Lay on Hands Penalty'
  | 'Soothe'
  | 'Frostbite Weakness'
  | 'Chilling Spray'
  | 'Bless Aura'
  | 'Sure Strike Immunity'
  | 'Guidance'
  | 'Guidance Immunity'
  | 'Guidance Armed'
  | 'Runic Weapon'
  | 'Magic Shield'
  | 'Shield Spell Immunity'
  | 'Bane Aura'
  | 'Baned'
  | 'Reinforced';

export interface ConditionInstance {
  name: ConditionName;
  value?: number;
  /**
   * How many turns the condition lasts. It counts down on the turn of `expiresOnId`
   * (default: the creature that has it), at the start or end of that turn (`expiresAt`,
   * default 'end'), and is removed at 0. Leave unset for conditions that last until removed.
   */
  durationRounds?: number;
  expiresOnId?: string;
  expiresAt?: 'start' | 'end';
  /** Creature that caused it (e.g. the grappler for Grabbed). */
  sourceId?: string;
  /** Off-Guard (etc.) that only applies against this creature's attacks. */
  vsId?: string;
  /** Removed after `vsId` makes its next melee attack (Feint). */
  consumeOnAttack?: boolean;
  damageFormula?: string;
  damageType?: string;
  auraRadiusFt?: number;
  sustainedRound?: number;
  weaponId?: string;
  spellDC?: number;
  affectedIds?: string[];
}

export type TerrainType = 'open' | 'difficult' | 'greater_difficult' | 'wall' | 'cover' | 'hazard' | 'water';

export interface GridTile {
  x: number;
  y: number;
  terrain: TerrainType;
  elevationFt?: number; // Multiples of 2.5 ft (e.g., -5, -2.5, 0, 2.5, 5, 7.5, 10)
  lightOverride?: LightLevel; // Explicit unlit alcove or lit tile when differing from ambient
  blocksLight?: boolean; // Only large/tall obstacles block localized point light sources
  label?: string;
  hazardDC?: number;
  hazardDamage?: string;
}

export interface MapLightSource {
  id: string;
  x: number;
  y: number;
  brightRadiusFt: number;
  dimRadiusFt: number;
  label?: string;
  attachedToCombatantId?: string;
}

export interface DarknessZone {
  id: string;
  x: number;
  y: number;
  radiusFt: number;
  level: 'dim' | 'dark';
}

export interface EnemyAbility {
  name: string;
  /** Exact archived passive save-rule source, only on verified compendium abilities. */
  publishedSaveSourceId?: string;
  /** Traits of this ability, not the creature or its damage. Undefined means unknown. */
  traits?: string[];
  actions: 1 | 2 | 3 | 'reaction' | 'free';
  description: string;
  type: 'aoe' | 'debuff' | 'buff' | 'strikePlus' | 'heal' | 'passive' | 'manual' | 'spell';
  spell?: SpellEntry;
  spellAttackBonus?: number;
  areaShape?: 'burst' | 'cone' | 'line' | 'emanation';
  rangeFt?: number;
  areaRadiusFt?: number;
  saveType?: SaveKey;
  dc?: number;
  damageFormula?: string;
  damageType?: string;
  persistentDamage?: { formula: string; type: string };
  conditionApplied?: { name: ConditionName; value?: number };
}

export interface EnemyStatblock {
  /** Set when a Weak or Elite template is already baked into this statblock (it is never applied twice). */
  appliedTemplate?: 'weak' | 'elite';
  compendiumId?: string;
  sourceBook?: string;
  manualReview?: string[];
  id: string;
  name: string;
  level: number;
  traits: string[];
  vision?: VisionType;
  maxHp: number;
  ac: number;
  speedFt: number;
  perception: number;
  saves: Record<SaveKey, number>;
  skills: Partial<Record<SkillKey, number>>;
  weaknesses?: Array<{ type: string; value: number }>;
  resistances?: Array<{ type: string; value: number }>;
  immunities?: string[];
  weapons: WeaponAttack[];
  abilities: EnemyAbility[];
  hasReactiveStrike?: boolean;
  recallKnowledgeDC: number;
  recallKnowledgeSkills: SkillKey[];
  falseRecallFact?: string; // Plausible RAW misinformation on secret Crit Failure!
  tactics: 'melee_flanker' | 'ranged_skirmisher' | 'brute' | 'caster_support';
  spawnX: number;
  spawnY: number;
  spawnElevationFt?: number;
  tokenColor: string;
  portraitUrl?: string;
  conditionalFlag?: string;
  spawnOnlyIfFlag?: boolean;
}

export interface NumericBound {
  min?: number;
  max?: number;
  exact?: number;
}

export type RecallQuestionKey =
  | 'lowest_save'
  | 'highest_save'
  | 'weaknesses'
  | 'resistances_immunities'
  | 'special_abilities'
  | 'defenses_ac'
  | 'attacks_tactics'
  | 'speed_senses';

export interface RecalledFactEntry {
  id: string;
  question: RecallQuestionKey;
  questionLabel: string;
  askedByName: string;
  skillUsed: string;
  text: string;
  /** Internal only — never displayed in player UI */
  isFalse?: boolean;
}

export interface EnemyKnowledge {
  baseAc: NumericBound;
  saves: Record<SaveKey, NumericBound>;
  perception: NumericBound;
  damageTaken: number;
  maxHp: NumericBound;
  observedSpeedFt?: number;
  knownSpeedExact?: boolean;
  observedWeapons: string[];
  observedAbilities: string[];
  knownWeaknesses: Array<{ type: string; value?: number; exact: boolean }>;
  knownResistances: Array<{ type: string; value?: number; exact: boolean }>;
  knownImmunities: string[];
  noWeaknessesKnown?: boolean;
  noResistancesKnown?: boolean;
  knownLowestSave?: SaveKey;
  knownHighestSave?: SaveKey;
  knownTraits?: string[];
  knownVision?: boolean;
  knownLevel?: boolean;
  knownReactiveStrike?: boolean;
  /** PF2e Remastered / PFS escalation stage: 0 (+0), 1 (+2), 2 (+5), 3 (+10), 4+ exhausted */
  rkStage: number;
  /** PCs visibly locked out after a normal Failure */
  rkFailedPcIds: string[];
  /** PCs secretly locked out after a Critical Failure (so they don't know they crit-failed until a retry) */
  rkSecretFailedPcIds: string[];
  rkAskedQuestions: RecallQuestionKey[];
  recalledFacts: RecalledFactEntry[];
}

export interface WornSaveState { resilient:0|1|2|3; sourceIds:string[] }
/** Independent encounter-start acquisition projection, not a claim from a saved rule ID. */
export interface WornSaveAcquisition {
  actorId:string;
  /** Present only for shared Summoner resilient rune ownership. */
  companionId?:string;
  characterId:string;
  revision:string;
  resilient:0|1|2|3;
  sourceIds:string[];
}
/** Verified encounter projection: source identities and the exact item subtotal
 * already included in each projected skill statistic. */
export interface EidolonWeaponLink {characterId:string;companionId:string;weaponId:string;handwraps?:string;potency:0|1|2|3;striking:0|1|2|3;attacks:{id:string;attackBonus:number;damageDice:number}[]}
export interface WornSkillState { sourceIds:string[]; included:Partial<Record<SkillKey|'perception',number>>; sharedOwner?:{characterId:string;companionId:string;revision:string} }

/** Encounter placement-derived proof, distinct from embedded ability IDs. */
export interface MonsterSaveRoot {
  /** Encounter flag suppresses a reviewed construct resistance. */
  resistanceSuppressed?: true;
  parentId: string;
  revision: string;
  placementId: string;
  actorId: string;
}
export interface Combatant {
  id: string;
  /** Encounter-local rule effects, persisted with the combatant snapshot. */
  sourceScopedEffects?: SourceScopedEffect[];
  /** Recipient-owned, exact compiled effect occurrences in encounter state. */
  compiledEffects?: CompiledEffectState;
  /** Optional encounter-local reviewed action use history. */
  abilityResources?: import('../lib/rules/integration/abilityResources').AbilityResourceState;
  sourceCharacterId?: string;
  sourceEnemyId?: string;
  monsterSaveRoot?: MonsterSaveRoot;
  manualReview?: string[];
  name: string;
  side: 'pc' | 'enemy' | 'ally';
  level: number;
  traits?: string[];
  vision: VisionType;
  x: number;
  y: number;
  zFt: number; // Granular 2.5-ft elevation
  maxHp: number;
  currentHp: number;
  tempHp: number;
  ac: number;
  speedFt: number;
  perception: number;
  initiative: number;
  saves: Record<SaveKey, number>;
  /** Encounter-only verified worn item IDs and included resilient tier. */
  wornSaveState?: WornSaveState;
  wornSaveAcquisition?: WornSaveAcquisition;
  wornSkillState?: WornSkillState;
  eidolonWeaponLink?: EidolonWeaponLink;
  skills: Partial<Record<SkillKey, number>>;
  lores?: Array<{ name: string; modifier: number }>;
  weapons: WeaponAttack[];
  shield?: ShieldProfile;
  spellcasters?: SpellcasterProfile[];
  focusPointsMax?: number;
  focusPointsCurrent?: number;
  focusSpells?: SpellEntry[];
  daily?: DailyResources;
  feats?: ImportedFeat[];
  consumables?: ConsumableItem[];
  abilities?: EnemyAbility[];
  weaknesses?: Array<{ type: string; value: number }>;
  resistances?: Array<{ type: string; value: number }>;
  immunities?: string[];
  recallKnowledgeDC?: number;
  recallKnowledgeSkills?: SkillKey[];
  falseRecallFact?: string;
  recalledIntel?: string[]; // Legacy fallback list
  intel?: EnemyKnowledge; // Deduced + Organized Play Recall Knowledge dossier
  hasReactiveStrike: boolean;
  hasShieldBlock: boolean;
  hasNimbleDodge: boolean;
  hasChampionsReaction: boolean;
  hasBattleMedicine: boolean;
  hasGangUp: boolean;
  hasCatFall: boolean;
  hasBravery: boolean;
  battleMedicineUsedOn: string[];
  sneakAttackDice: number;
  sneakAttackDie?: number;
  rangerEdge?: 'flurry' | 'precision' | 'outwit';
  huntedPreyId?: string;
  devisedRoll?: number | null;
  devisedTargetId?: string;
  devisedThisTurn?: boolean;
  devisedRound?: number;
  stratagemMode?: 'pending'|'attack'|'skill';
  stratagemUseInt?: boolean;
  playerAttributes?: Record<AttributeKey,number>;
  playerSpecials?: string[];
  playerSubclass?: string;
  kineticAuraActive?: boolean;
  rageTempHp?: boolean;
  rageTempCooldown?: number;
  rageDamageMode?: 'normal'|'spirit'|'dragon'|'giant';
  rageDamageType?: string;
  heavyArmor?: boolean;
  quickTemperAvailable?: boolean;
  hunterHitRound?: number;
  hunterHits?: number;
  exploitRound?: number;
  exploitedVulnerability?: {targetId:string;amount:number;type:string;mode:'personal'|'mortal'};
  /** A spellshape must be immediately followed by the spell it modifies. */
  reachSpellPending?: boolean;
  actionsRemaining: number;
  /** Extra action from Haste, usable for a basic Stride or Strike only. */
  quickenedAction?: boolean;
  reactionAvailable: boolean;
  /** A player may reserve reactions instead of automatically using Reactive Strike/Aid. */
  reserveReactiveStrike?: boolean;
  reserveAid?: boolean;
  attacksThisTurn: number;
  conditions: ConditionInstance[];
  heroPoints: number;
  tokenColor: string;
  portraitUrl?: string;
  tactics?: EnemyStatblock['tactics'];
  subtitle: string;
  defeated: boolean;
  // Minion, Eidolon & Animal Companion RAW fields
  companionKind?: CompanionKind;
  masterCombatantId?: string;
  size?: 'Tiny' | 'Small' | 'Medium' | 'Large';
  isMature?: boolean;
  isMount?: boolean;
  mountedOnId?: string;
  mountedRiderId?: string;
  commandedThisTurn?: boolean;
  matureFreeActionUsed?: boolean;
  actTogetherUsedThisTurn?: boolean;
  tandemBonusAction?: boolean;
  supportBenefitActive?: boolean;
  supportEffectKey?: SupportEffectKey;
  supportBenefitText?: string;
  isSummoned?: boolean;
  sustainedThisTurn?: boolean;
  explorationActivity?: ExplorationActivity;
  demoralizedTargetIds?: string[];
  escapeLockedThisTurn?: boolean;
  aidBonus?: number;
  /** Proficiency ranks (0/2/4/6/8) used for Aid crits, Cat Fall and similar rank-based rules. */
  skillRanks?: Partial<Record<SkillKey, ProficiencyRank>>;
  attackProfRank?: ProficiencyRank;
  /** Critical specialization effects apply only to creatures that have the feature. */
  hasCritSpecialization?: boolean;
  /** Class DC (for crit specialization saves). */
  classDC?: number;
  /** Constitution modifier (Rage temporary HP). */
  conMod?: number;
  /** Ally this creature has prepared to Aid (Aid reaction fires on that ally's next check). */
  preparedAidForId?: string;
  /** Immune to precision damage (many constructs, oozes, swarms). */
  hasPrecisionImmunity?: boolean;
  /** Free hands available for maneuvers (2 minus hands used by held weapons/shield). */
  freeHands?: number;
  heldWeaponHands?:Record<string,number>;
  shieldHeld?:boolean;
  className?: string;
  /** Thaumaturge personal antithesis: extra damage to this target from that thaumaturge's Strikes. */
  antithesis?: { byId: string; amount: number };
  /** Spellstrike is expended until Recharge Spellstrike. */
  spellstrikeSpent?: boolean;
  flourishUsed?: boolean;
  finisherUsed?: boolean;
  lastStrikeHit?: {targetId:string;weaponId:string};
  innateSlow?: boolean;
  monsterSneakFormula?: string;
  packAttackFormula?: string;
  hasFerocity?: boolean;
  voidHealing?: boolean;
  /** Optional for older saves: no fabricated history from MAP. */
  weaponAttemptsThisTurn?: TurnWeaponAttempt[];
  /** Legacy target history; weapon traits use weaponAttemptsThisTurn. */
  targetsAttackedThisTurn?: string[];
  /** Champion cause (justice, liberation, redemption, grandeur, obedience, desecration, iniquity). */
  championCause?: string;
  /** Languages spoken (Demoralize takes -4 without a shared language). Unknown when unset. */
  languages?: string[];
}

export interface CombatObjective {
  id: string;
  title: string;
  description: string;
  kind: 'interact_check' | 'morale_surrender' | 'survive_rounds';
  /** Optional map coordinates where a PC must stand within rangeFt (default 10 ft) to interact. */
  x?: number;
  y?: number;
  rangeFt?: number;
  /** Skills accepted for the check (PC automatically uses their highest listed skill). */
  skills?: SkillKey[];
  dc?: number;
  /** Action cost (defaults to 1 action). */
  actions?: 1 | 2;
  /** Successes required (Crit Success counts as 2). Defaults to 2 for interact_check, 1 for morale_surrender. */
  requiredSuccesses?: number;
  /** Optional round limit — if exceeded before completion, the objective expires without ending combat. */
  maxRound?: number;
  /** For morale_surrender: unlocks once total remaining enemy HP is at or below this percentage (e.g. 55). */
  unlockWhenEnemyHpPctBelow?: number;
  /** If true, completing this objective ends the battle immediately in victory. */
  endsCombatOnComplete?: boolean;
  /** Immediate tactical payoff applied to the live battlefield when completed. */
  tacticalReward?:
    | 'strip_enemy_resistance'
    | 'enemies_frightened_1'
    | 'pc_blessed'
    | 'disable_hazards'
    | 'enemy_boss_off_guard';
  /** Optional session flag recorded on victory when completed. */
  setsFlagOnComplete?: string;
  /** Optional bonus loot added to encounter drops when completed. */
  bonusLoot?: { name: string; gpValue: number; description: string };
  completionText: string;
}

export interface CombatEncounterData {
  id: string;
  title: string;
  /** GM's per-creature Weak/Elite choices (GM Core), keyed by enemy id. Unset creatures use the session subtier. */
  creatureTemplates?: Record<string, 'none' | 'weak' | 'elite'>;
  /** Enemies lie in wait: they roll Stealth for initiative and start undetected by PCs whose Perception DC they beat. */
  isAmbush?: boolean;
  subtitle: string;
  severity: 'Low' | 'Moderate' | 'Severe' | 'Extreme';
  xpReward: number;
  description: string;
  gridWidth: number; // Standard Paizo Flip-Mat portrait = 24
  gridHeight: number; // Standard Paizo Flip-Mat portrait = 30
  ambientLight: LightLevel;
  lightSources?: MapLightSource[];
  darknessZones?: DarknessZone[];
  backgroundMapUrl?: string;
  terrainTiles: GridTile[];
  pcSpawns: Array<{ x: number; y: number }>;
  enemies: EnemyStatblock[];
  lootDrops?: Array<{ name: string; gpValue: number; description: string }>;
  /** Optional secondary or alternative combat objectives active during this encounter. */
  objectives?: CombatObjective[];
  flagEffects?: Array<{
    flag: string;
    description: string;
    effectType:
      | 'enemies_off_guard_round1'
      | 'pc_bonus_initiative'
      | 'remove_construct_resistance'
      | 'pc_start_blessed'
      | 'enemy_reinforcement_removed';
  }>;
}

export interface CombatLogEntry {
  id: string;
  round: number;
  actorName: string;
  side: 'pc' | 'enemy' | 'ally' | 'system';
  action: string;
  detail: string;
  degree?: DegreeOfSuccess;
  rollSummary?: string;
  isSecret?: boolean;
  /** Behind-the-screen detail (raw roll, DC, true outcome). Shown only in DM Mode. */
  gmDetail?: string;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  tone: 'hit' | 'crit' | 'miss' | 'heal' | 'condition' | 'info';
}

export interface DefensiveReactionChoice {
  type:'shield_block'|'magic_shield_block'|'champions_reaction';
  reactorId:string;
  label:string;
}

export interface PendingReaction {
  choices?:DefensiveReactionChoice[];
  /** Resume a paused attack before any d20 roll or action expenditure. */
  onDecision?:(accept:boolean)=>void;
  type: 'reactive_strike' | 'shield_block' | 'magic_shield_block' | 'nimble_dodge' | 'champions_reaction';
  reactorId: string;
  triggerActorId: string;
  allyProtectedId?: string;
  triggerActionLabel: string;
  incomingDamage?: number;
  damagePackets?: DamagePacket[];
  persistentOnHit?: DamageComponent[];
  damageType?: string;
  attackTotal?: number;
  targetAC?: number;
  isCrit?: boolean;
  degree?: DegreeOfSuccess;
  attackSummary?: string;
  /** Precision part of incomingDamage (ignored by precision-immune targets). */
  precisionDamage?: number;
  magicalDamage?: boolean;
  /** Explicitly confirmed critical attack, not critical save failure. */
  criticalAttack?: boolean;
}

export interface PendingHeroReroll {
  pcId: string;
  pcName: string;
  label: string;
  previousTotal: number;
  previousNat: number;
  dc: number;
  onReroll: () => void;
  /** Called when the player keeps the first roll (deferred checks resolve only after this choice). */
  onKeep?: () => void;
}

// ---------- Role-Play Choices, Character Notes & Reflection ----------

/**
 * A role-play decision authored on a dialogue option or downtime response.
 * Picking it records a StoryChoiceRecord and sets the world flag
 * `choice:<id>:<value>` (see choiceFlag in lib/storyChoices) so later chapters
 * can gate options, vignettes and reflection questions on what the party did.
 */
export interface StoryChoiceSpec {
  /** Decision key, unique across the campaign (e.g. "s1_dalen_secret"). */
  id: string;
  /** Which answer this option represents (e.g. "kept"). */
  value: string;
  /** Past-tense, player-facing line for the chronicle ("Kept Dalen's secret from Tessa."). */
  summary: string;
  /** 'party' = one answer for the whole squad; 'character' = each PC can answer once. */
  scope?: 'party' | 'character';
  /** What the choice says about the speaker (e.g. "loyal", "honest"). */
  traits?: string[];
  /** Character note for the speaker. "{pc}" is replaced with their name. */
  note?: string;
  /** GM-only guidance on how later chapters should pay this off. */
  dmHook?: string;
}

export interface StoryChoiceRecord {
  /** Unique record id */
  id: string;
  choiceId: string;
  value: string;
  summary: string;
  scope: 'party' | 'character';
  traits: string[];
  dmHook?: string;
  characterId?: string;
  characterName?: string;
  sessionNumber: number;
  sessionId: string;
  nodeId: string;
  sceneTitle: string;
  madeAt: string;
}

export type CharacterNoteKind = 'reflection' | 'downtime' | 'choice';

export interface CharacterNote {
  id: string;
  characterId: string;
  characterName: string;
  sessionNumber: number;
  kind: CharacterNoteKind;
  /** The question or scene that prompted the note */
  prompt?: string;
  text: string;
  /** NPC or scene the note came from */
  source?: string;
  createdAt: string;
}

/** Flag conditions shared by gated options, vignettes and reflection questions. */
export interface FlagGate {
  /** Every flag must be set */
  requiresFlag?: string;
  requiresAllFlags?: string[];
  /** At least one must be set */
  requiresAnyFlag?: string[];
  /** Hidden once any of these flags is set */
  hiddenIfAnyFlag?: string[];
}

/**
 * Candidate end-of-session reflection question. The runner picks the highest
 * priority question whose gate matches what happened this session, so the
 * question is driven by the session's events and choices.
 */
export interface ReflectionQuestionSpec extends FlagGate {
  id: string;
  question: string;
  priority?: number;
  /** GM-only note on why this question matters */
  dmNote?: string;
}

export interface DowntimeResponse extends FlagGate {
  id: string;
  label: string;
  tone?: string;
  /** What the NPC says back */
  reply: string;
  setsFlag?: string;
  choice?: StoryChoiceSpec;
}

export interface DowntimeVignette extends FlagGate {
  id: string;
  title: string;
  npcId?: string;
  npcName: string;
  npcRole: string;
  location: string;
  /** Short narration setting the scene */
  setup: string;
  /** The NPC's opening line or question */
  prompt: string;
  responses: DowntimeResponse[];
}

export interface DowntimeScene {
  id: string;
  type: 'downtime';
  title: string;
  location: string;
  backdropUrl?: string;
  narration: string;
  /** Each PC spends the evening with one NPC; a vignette hosts one PC. */
  vignettes: DowntimeVignette[];
  nextNodeId: string;
  nextLabel?: string;
}

// ---------- Non-Linear Branching Session Graph Types ----------

export interface ForeshadowingSeed {
  id: string;
  title: string;
  hintText: string;
  originSession: number;
  status: 'seeded' | 'noticed' | 'missed' | 'paidOff';
  triggerFlag?: string;
}

export interface HubLead {
  id: string;
  title: string;
  location: string;
  category: 'Conversation' | 'Investigation' | 'Influence' | 'Chase' | 'Optional Combat' | 'Climax';
  description: string;
  targetNodeId: string;
  timeCostSegments: number; // e.g., 1 time segment; 0 for free/climax
  requiresFlag?: string;
  hiddenUntilFlag?: string;
  optional?: boolean;
}

export type ExplorationMarkerKind =
  | 'skill_check'
  | 'conversation'
  | 'event'
  | 'loot'
  | 'exit'
  | 'hub_lead'
  | 'climax';

export interface ExplorationInlineDialogueOption extends FlagGate {
  id: string;
  choice?: StoryChoiceSpec;
  label: string;
  topicTag?: string;
  stayOnTurn?: boolean;
  skill?: SkillKey;
  dc?: number;
  isSecret?: boolean;
  setsFlag?: string;
  noticesSeedId?: string;
  lootFound?: { name: string; gpValue: number; description: string };
  outcomes: {
    criticalSuccess?: string;
    success: string;
    failure?: string;
    criticalFailure?: string;
  };
}

export interface ExplorationMapMarker {
  id: string;
  label: string;
  subtitle?: string;
  kind: ExplorationMarkerKind;
  xPct: number; // 0..100 horizontal percentage on map image
  yPct: number; // 0..100 vertical percentage on map image
  triggerRadiusPct?: number;
  /** Starts hidden on the map until discovered by proximity or unlocked via flags */
  hiddenByDefault?: boolean;
  /** Automatically reveals this waypoint once any of these session flags is set */
  hiddenUntilAnyFlag?: string[];
  /** Automatically reveals this waypoint when the party token moves within this % map distance */
  discoverRadiusPct?: number;
  /** Flavor note displayed when this waypoint is discovered or unlocked */
  discoveryNote?: string;
  hotspotId?: string;
  hubLeadId?: string;
  targetNodeId?: string;
  npcId?: string;
  npcName?: string;
  npcRole?: string;
  eventText?: string;
  inlineDialogue?: {
    greeting: string;
    options: ExplorationInlineDialogueOption[];
  };
}

export interface ExplorationMapConfig {
  mapImageUrl: string;
  aspectRatio?: string;
  startXPct: number;
  startYPct: number;
  ambientHint?: string;
  markers: ExplorationMapMarker[];
}

export type RestAvailability = 'full' | 'short_only' | 'none';

export interface NodeRestRules {
  /** Whether an 8-hour Long Rest ('full'), only 10-minute short rests ('short_only'), or no rest ('none') is permitted here. */
  restAvailability?: RestAvailability;
  /** Optional cap on 10-minute short-rest windows at this scene when time pressure is ticking (e.g. 2 = 20 minutes). */
  maxShortRests?: number;
  /** In-fiction explanation shown in the Rest drawer describing time constraints or camp safety. */
  restReason?: string;
  /** Highlights a safe overnight camp & Daily Preparations stop (e.g., right before an Extreme Act Finale). */
  recommendLongRest?: boolean;
}

export interface HubScene extends NodeRestRules {
  id: string;
  type: 'hub';
  title: string;
  location: string;
  backdropUrl?: string;
  narration: string;
  maxTimeSegments: number; // Creates meaningful choice over which surplus leads to pursue!
  minTimeSegmentsRequired?: number; // Minimum leads/segments required before the climax unlocks
  /** In-game minutes elapsed per hub time segment (defaults to 60 min). */
  segmentMinutes?: number;
  leads: HubLead[];
  climaxNodeId: string;
  climaxLabel: string;
  mapConfig?: ExplorationMapConfig;
}

export interface DialogueOption extends FlagGate {
  id: string;
  /** Records a role-play decision; options sharing a choice id are mutually exclusive. */
  choice?: StoryChoiceSpec;
  label: string;
  tone?: string;
  topicTag?: string;
  stayOnTurn?: boolean; // Multi-topic hub option: logs reply & stays on current turn so player can ask more topics
  concludesConversation?: boolean; // Explicitly concludes a multi-topic conversation
  skill?: SkillKey;
  dc?: number;
  isSecret?: boolean; // Behind-the-DM-screen Sense Motive / Recall Knowledge!
  requiresTraitOrBgKeyword?: string; // Highlights if a PC's background/description/class matches!
  setsFlag?: string;
  noticesSeedId?: string;
  nextTurnId?: string; // Multi-turn branching within the conversation
  outcomes: {
    criticalSuccess?: string;
    success: string;
    failure?: string;
    criticalFailure?: string; // Used for plausible misinformation on secret checks!
  };
}

export interface DialogueTurn {
  id: string;
  speakerName: string;
  speakerRole: string;
  text: string;
  isTopicHub?: boolean;
  hubPrompt?: string;
  options: DialogueOption[];
}

export interface ConversationScene extends NodeRestRules {
  id: string;
  type: 'conversation';
  title: string;
  location: string;
  backdropUrl?: string;
  npcId?: string;
  introNarration: string;
  startTurnId: string;
  turns: Record<string, DialogueTurn>;
  returnNodeId: string;
  nextNodeId?: string;
}

export interface ExplorationHotspot {
  /** Mutually exclusive alternative approaches to one obstacle. */
  exclusiveGroup?: string;
  alternateLore?: { names: string[]; dc: number };
  /** Authored scene-specific uses of spells, with ordinary resource accounting. */
  utilitySpell?: { names: string[]; minRank: number; maxTargets?: number; minutes?: number };
  id: string;
  label: string;
  description: string;
  skill?: SkillKey;
  dc?: number;
  isSecret?: boolean;
  setFlagOnSuccess?: string;
  noticesSeedId?: string;
  lootFound?: { name: string; gpValue: number; description: string };
  outcomes: {
    criticalSuccess?: string;
    success: string;
    failure?: string;
    criticalFailure?: string;
  };
}

export type PuzzleMechanic =
  | { kind: 'melody'; notes: { id: string; label: string; hz: number }[]; target: string[] }
  | { kind: 'pressure'; chambers: string[]; initial: number[]; target: number[]; maxMoves: number }
  | { kind: 'triangulation'; size: number; bearings: { name: string; x: number; y: number; dx: number; dy: number; flag: string; direction: string }[] }
  | { kind: 'cipher'; ciphertext: string; shift: number }
  | { kind: 'route'; start: string; cache: string; budget: number; places: { id: string; label: string }[]; passages: { from: string; to: string; cost: number; closesAt: number }[] };

export interface OptionalPuzzle {
  /** Absent for original and imported dial puzzles. */
  mechanic?: PuzzleMechanic;
  /** Revealed only on a normal failure of the one-time bypass check. */
  failureHint?: string;
  id: string;
  title: string;
  subtitle?: string;
  prompt: string;
  /** Clues revealed automatically when the party has earned matching session flags. */
  clueFlags?: Array<{ flag: string; hint: string }>;
  /** Multi-dial deduction slots (e.g. 3 rings, valves, chimes, or cipher wheels). */
  dials: Array<{
    id: string;
    label: string;
    options: string[];
    correctOption: string;
  }>;
  /** Optional character skill bypass if the player prefers rolling instead of deducing the dials. */
  bypassSkill?: SkillKey;
  bypassDc?: number;
  maxAttempts?: number;
  setsFlagOnSolve: string;
  noticesSeedId?: string;
  lootReward?: { name: string; gpValue: number; description: string };
  solveNarration: string;
  failNarration?: string;
}

export interface ExplorationScene extends NodeRestRules {
  /** Elapsed travel time on entry, without automatic recovery. */
  travelMinutes?: number;
  requiredAttemptGroups?: string[];
  derivedFlags?: { requiresAll: string[]; setsFlag: string }[];
  id: string;
  type: 'exploration';
  title: string;
  location: string;
  backdropUrl?: string;
  narration: string;
  allowExplorationActivityPick?: boolean;
  hotspots: ExplorationHotspot[];
  /** Optional non-blocking secret or deduction puzzle (never required for progression). */
  optionalPuzzle?: OptionalPuzzle;
  minHotspotsRequired?: number;
  minHotspotsHint?: string;
  mapConfig?: ExplorationMapConfig;
  returnNodeId?: string;
  nextNodeId: string;
  nextLabel?: string;
}

export interface InfluenceNpc {
  id: string;
  name: string;
  role: string;
  appearance: string;
  portraitUrl?: string;
  perceptionDC: number;
  willDC: number;
  discoverySkills: Array<{ skill: SkillKey; dc: number; reveals: string; falseReveal?: string }>;
  influenceSkills: Array<{ skill: SkillKey; dc: number; note?: string }>;
  biases: string[];
  weaknesses: string[];
  resistances: string[];
  thresholds: Array<{
    points: number;
    rewardTitle: string;
    rewardDescription: string;
    setsFlag: string;
    noticesSeedId?: string;
  }>;
}

export interface InfluenceScene extends NodeRestRules {
  id: string;
  type: 'influence';
  title: string;
  location: string;
  backdropUrl?: string;
  narration: string;
  totalRounds: number;
  /** In-game minutes elapsed for this influence encounter (defaults to 30 min). */
  durationMinutes?: number;
  npcs: InfluenceNpc[];
  nextNodeId: string;
}

export interface ChaseObstacle {
  id: string;
  stageNumber: number;
  title: string;
  description: string;
  chasePointsRequired: number;
  approaches: Array<{
    id: string;
    label: string;
    skill: SkillKey;
    dc: number;
    flavor: string;
  }>;
}

export interface ChaseScene extends NodeRestRules {
  id: string;
  type: 'chase';
  title: string;
  location: string;
  backdropUrl?: string;
  narration: string;
  quarryName: string;
  maxRounds: number;
  quarryLeadStart: number;
  /** In-game minutes elapsed for this chase (defaults to 10 min). */
  durationMinutes?: number;
  obstacles: ChaseObstacle[];
  winFlag: string;
  loseFlag: string;
  winSummary: string;
  loseSummary: string;
  nextNodeId: string;
}

export interface CombatScene extends NodeRestRules {
  id: string;
  type: 'combat';
  title: string;
  location: string;
  encounter: CombatEncounterData;
  victoryFlag: string;
  victoryNarration: string;
  noticesSeedOnVictoryId?: string;
  allowPostCombatRecovery?: boolean;
  nextNodeId: string;
}

export interface DebriefScene {
  id: string;
  type: 'debrief';
  title: string;
  location: string;
  baseSummary: string;
  xpAward: number;
  goldAwardPerPc: number;
  reputationAward: number;
  factionAffected: PfsFaction;
  nextArcTeaser: string;
}

export interface InfiltrationObstacle {
  id: string;
  stageLabel: string;
  title: string;
  description: string;
  wing?: string;
  pointsRequired: number;
  approaches: Array<{
    id: string;
    label: string;
    skill: SkillKey;
    dc: number;
    flavor: string;
    awarenessDeltaOnCrit?: number;
  }>;
  setsFlagOnClear?: string;
  lootFound?: { name: string; gpValue: number; description: string };
}

export interface InfiltrationScene extends NodeRestRules {
  id: string;
  type: 'infiltration';
  title: string;
  location: string;
  backdropUrl?: string;
  narration: string;
  maxAwareness: number;
  awarenessThresholds: Array<{
    points: number;
    title: string;
    effectDescription: string;
    setsFlag?: string;
  }>;
  entryVectors: Array<{
    id: string;
    label: string;
    description: string;
    startingAwareness: number;
    setsFlag?: string;
  }>;
  targetInfiltrationPoints: number;
  obstacles: InfiltrationObstacle[];
  beatMinutes?: number;
  cleanInfiltrationFlag: string;
  cleanBonusFlags?: string[];
  cleanLoot?: { name: string; gpValue: number; description: string };
  blownCoverFlag: string;
  cleanSummary: string;
  blownCoverSummary: string;
  cleanNextNodeId: string;
  blownNextNodeId: string;
}

export type SessionNode =
  | HubScene
  | ConversationScene
  | ExplorationScene
  | InfluenceScene
  | ChaseScene
  | InfiltrationScene
  | CombatScene
  | DowntimeScene
  | DebriefScene;

export interface SessionAlternateRoute {
  fromNodeId: string;
  defaultTargetId: string;
  targetNodeId: string;
  requiresFlag: string;
  label: string;
}

export interface SessionModule {
  advancementXp?: number;
  downtimeDays?: number;
  alternateRoutes?: SessionAlternateRoute[];
  id: string;
  schemaVersion?: number;
  sessionNumber: number;
  title: string;
  subtitle: string;
  golarionRegion: string;
  levelRange: { min: number; max: number }; // Enforced on launch!
  subtierSplit?: number; // e.g., avg level >= subtierSplit uses High Subtier (Elite adjustments)
  ventureCaptain: string;
  summary: string;
  continuityNotes: string;
  foreshadowingSeeds: ForeshadowingSeed[];
  /** End-of-session reflection candidates; one is picked from the session's events. */
  reflectionQuestions?: ReflectionQuestionSpec[];
  startNodeId: string;
  nodes: Record<string, SessionNode>;
  authoredBy: 'builtin' | 'imported';
  createdAt: string;
  tokensPreparedAt?: string;
}

export interface PerCharacterSessionDelta {
  characterId: string;
  characterName: string;
  previousLevel: number;
  newLevel: number;
  leveledUp: boolean;
  xpGained: number;
  goldGained: number;
  lootClaimed: string[];
  consumablesUsed: string[];
  reputationChange: string;
  newNpcTies: string[];
}

export interface KnownNpcRecord {
  id: string;
  name: string;
  role: string;
  faction: string;
  attitude: 'Hostile' | 'Unfriendly' | 'Indifferent' | 'Friendly' | 'Helpful';
  summary: string;
  portraitUrl?: string;
  recognizedCharacters: Record<string, string>;
}

export interface CompletedSessionRecord {
  /** Local playtest data; optional for older completed chronicles. */
  trialMetrics?: { schemaVersion: number; activeSeconds: number; timingPartial: boolean; earnedXp: number; combatsCompleted: number; bypassesCompleted: number };
  sessionId: string;
  sessionNumber: number;
  title: string;
  completedAt: string;
  partyIds: string[];
  partyNames: string[];
  visitedNodes: string[];
  skippedLeads: string[];
  flagsEarned: string[];
  noticedSeeds: string[];
  missedSeeds: string[];
  adjudicationNotes: string[];
  chronicleSummary: string;
  perCharacterDeltas: PerCharacterSessionDelta[];
  storyChoices?: StoryChoiceRecord[];
  reflectionQuestion?: string;
}

export interface CampaignChapterSlot {
  chapterNumber: number;
  sessionNumber: number;
  title: string;
  chapterKind?: 'main' | 'side';
  sideStoryTag?: string;
  levelRange: { min: number; max: number };
  region: string;
  ventureCaptain: string;
  premise: string;
  continuityHooks: string[];
  linkedSessionId?: string;
}

export interface CampaignActPlan {
  actNumber: number;
  title: string;
  levelBand: string;
  region: string;
  summary: string;
  chapters: CampaignChapterSlot[];
}

export interface CampaignVaultItem {
  equipmentSourceId?: string;
  id: string;
  name: string;
  gpValue: number;
  description: string;
  originSession: number;
  assignedToPcId?: string;
  sold?: boolean;
  isConsumable?: boolean;
}

export interface DowntimeActivityRecord {
  id: string;
  timestamp: string;
  afterSessionNumber: number;
  characterId: string;
  characterName: string;
  activityType: 'earn_income' | 'level_up' | 'lodge_purchase' | 'vault_sale' | 'rune_transfer' | 'downtime_project';
  daysSpent?: number;
  summary: string;
  goldDeltaGp?: number;
}

export interface WorldFlagMetadata {
  flag: string;
  title: string;
  category: 'alliance' | 'faction' | 'intel' | 'combat' | 'relic';
  summary: string;
  rippleEffect: string;
  npcUpdates?: Array<{
    npcId: string;
    newAttitude?: KnownNpcRecord['attitude'];
    note?: string;
    addNpcIfMissing?: Omit<KnownNpcRecord, 'recognizedCharacters'>;
  }>;
}

export interface SessionValidationReport {
  valid: boolean;
  errors: string[];
  warnings: string[];
  stats: {
    nodeCount: number;
    reachableNodes: number;
    combatCount: number;
    challengeCount: number;
    debriefFound: boolean;
    estimatedXp: number;
  };
}

export interface SessionCompletionExtras {
  remainingGoldGp: number;
  debriefGoldAwardPerPc: number;
  lootFound: Array<{
    equipmentSourceId?: string;
    id: string;
    name: string;
    gpValue: number;
    description: string;
    assignedToPcId: string;
  }>;
  purchasedConsumablesByPc: Record<string, ConsumableItem[]>;
  consumablesUsedByPc: Record<string, string[]>;
  storyChoices?: StoryChoiceRecord[];
  characterNotes?: CharacterNote[];
}

export interface CampaignState {
  id: string;
  /** Content pack identity; absent on legacy Starstone Echoes saves. */
  campaignDefinitionId?: string;
  campaignTitle: string;
  arcTitle: string;
  currentAct: number;
  lodgeName: string;
  ventureCaptain: string;
  overarchingPlot: string;
  worldFlags: string[];
  foreshadowingLedger: ForeshadowingSeed[];
  factionReputation: Record<PfsFaction, number>;
  knownNpcs: KnownNpcRecord[];
  roster: CharacterSheet[];
  /** Separate native-builder acquisition journals. */
  reviewedGeneralAcquisitions?: import('../lib/rules/integration/campaignGeneralAcquisitions').CampaignGeneralAcquisition[];
  restrictedSpellJournal?: import('../lib/rules/integration/restrictedSpellJournal').RestrictedSpellJournal;
  activePartyIds: string[]; // Strictly 4 characters required for mission launch
  sessions: SessionModule[];
  completedSessions: CompletedSessionRecord[];
  activeSessionId: string | null;
  treasuryGp?: number;
  vaultItems?: CampaignVaultItem[];
  downtimeLog?: DowntimeActivityRecord[];
  campaignArc?: CampaignActPlan[];
  /** Every role-play decision the party has made, oldest first */
  choiceLog?: StoryChoiceRecord[];
  /** Reflection answers, downtime moments and choice notes per character */
  characterNotes?: CharacterNote[];
  partyName?: string;
  lastPlayedAt?: string;
  /** Optional PF2e variant rules chosen when the campaign was started. */
  variantRules?: CampaignVariantRules;
}

export interface CampaignVariantRules {
  /** Free Archetype (GM Core): an extra archetype feat at every even level, starting at 2nd. */
  freeArchetype?: boolean;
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
