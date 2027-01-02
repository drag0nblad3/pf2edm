import type { CompiledEffectDefinition } from '../../lib/rules/effects/compiledEffects';
import type { AttributeKey, SaveKey, DegreeOfSuccess, ProficiencyRank } from './core';
import type { DamageComponent, PersistentDamageComponent } from './equipment';
import type { ConditionName } from './combat';

/** Explicit outcomes of an actual saving throw, in the defender's degree
 * orientation. Each entry is complete; an empty outcome is intentional. */
export interface SpellSaveOutcomeCondition {
  name: ConditionName;
  /** Source-directed approach, using the granting effect as the origin. */
  compelledApproach?: {avoidWater:boolean;endsWhenAttacked?:true};
  /** Only while the creature is inside the aura; `lingersRounds` longer after it leaves. */
  whileInAura?: true;
  lingersRounds?: number;
  /** What it is instead for a creature that already has the condition. */
  ifAlready?: 'Immobilized';
  magicalSleep?:true;
  /** An Escape against the spell's DC ends it early. */
  untilEscape?: true;
  value?: number;
  /** Optional rank-scaled value; mutually exclusive with a fixed value. */
  valuePerRank?: number;
  /** Recasting can explicitly replace a previous value rather than max-stack it. */
  refreshValue?: 'replace' | 'maximum';
  /** Maximum caster-turn sustain clock; the initial two-turn window is refreshed by Sustain. */
  sustainRounds?: number;
  /** Reviewed source permission; currently source-wide sustained groups only. */
  dismissibleBy?: 'source';
  /** At the start of the affected creature's turn, this condition triggers reactions based on the manipulate trait. */
  triggersManipulateOnTurnStart?: true;
  /** Display projection of a native-only exact prior persistent grant. */
  expiresWithPersistentType?:string;
  /** Display-only metadata for native condition-dependent lifetime. */
  expiresWhileCondition?:ConditionName;
  /** Independent irreducible value until the effective parent ends. */
  conditionFloor?:true;
  expiresWithConditionName?:ConditionName;
  durationRounds?: number;
  /** Rounds rolled when the result is known; reviewed nonspell activities only. */
  durationDie?: 4 | 6 | 8 | 10;
  expiresOn?: 'caster' | 'target';
  expiresAt?: 'start' | 'end';
}
/** Fixed radial displacement; arbitrary destination choice is a separate activity. */
export interface SpellForcedMovement { direction:'away'|'toward'; feet:number; /** A caster-chosen grid direction (away only). */ vector?:readonly [number,number]; /** Toward the center of the area instead of the caster. */ center?:true; /** Up to this far instead while it is moved through water. */ waterFeet?:number }
export interface SpellSaveOutcome {
  damageMultiplier: 0 | 0.5 | 1 | 1.5 | 2;
  conditions: SpellSaveOutcomeCondition[];
  persistent?: PersistentDamageComponent[];
  /** Display-only native persistent lifetime, bound to an exact condition occurrence at execution. */
  persistentRequiresCondition?: ConditionName;
  forcedMovement?: SpellForcedMovement;
}
export type SpellSaveOutcomes = Record<DegreeOfSuccess,SpellSaveOutcome>;
/** Typed, target-relative save modifiers. An OR group contributes once. */
export interface SpellSaveModifier {
  type:'status'|'circumstance'|'item';
  value:number;
  whenAny: string[];
}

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
  /** Full reviewed cast-mode traits; only casting traits may differ from the root. */
  traits?:string[];
  targetType:SpellEntry['targetType'];
  targetCount?:SpellTargetCount;
  rangeFt:number;
  areaRadiusFt?:number;
  areaSquare?:true;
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
  /** Exact reviewed published spell root, not the caster-local option ID. */
  publishedSpellSourceId?: string;
  /** Published ID of the wand it is cast from, when that wand adds to the spell. */
  inscribedIn?: string;
  /** Fixed-rank spell produced by a reviewed item activation (not Cast a Spell). */
  itemActivation?: {equipmentId:string;useId:string;carriedItemId:string;activationName:string;rank:number;cost:1|2|3;traits:string[];recipient:'bearer'|'ally'|'enemy'|'area'|'utility';mode?:'innate-cantrip'|'spellheart';seconds?:number};
  /** Warp Space: measured from a square its caster picks. */
  warpSpace?: true;
  /** Any one creature will do, friend or foe. */
  anyCreature?: true;
  /** Safeguard Spell: this casting leaves its caster alone inside the area. */
  sparesCaster?: true;
  /** Repeats a sustained spell already cast, for the Sustain action alone. */
  sustainedRepeat?: {applicationId:string;/** Absent when each Sustain may choose anew. */choice?:string;/** The traits of repeating it, when that is an action of its own and not Sustain. */ownTraits?:readonly string[]};
  /** Exclusive reviewed effect-only casting path; never execute as a legacy buff. */
  compiledEffect?: CompiledEffectDefinition;
  id: string;
  name: string;
  rank: number; // 0 = cantrip
  actions: 1 | 2 | 3 | 'variable' | 'reaction' | 'free';
  tradition: 'arcane' | 'divine' | 'occult' | 'primal' | 'focus' | 'innate' | 'ritual';
  isFocus?: boolean;
  /** Cast this much below the usual rank of a focus spell (Splinter Faith's outside domain). */
  focusRankLower?: 1;
  isCantrip?: boolean;
  isInnate?: boolean;
  /** Explicit daily frequency, if known. Undefined requires manual tracking. */
  /** Conservation of Energy: the damage type this cast deals, and the spell before the change. */
  energyShift?: 'fire' | 'cold';
  shiftedFrom?: SpellEntry;
  innateUsesPerDay?: number;
  /** Explicit published at-will innate casting, distinct from unknown frequency. */
  innateAtWill?:true;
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
  /** The aimed square alone, for something that stands in it. */
  areaSquare?: true;
  /** A burst published as a cylinder: how tall it stands. */
  areaHeightFt?: number;
  saveType?: SaveKey;
  isSpellAttack?: boolean;
  damageFormula?: string;
  damageComponents?: DamageComponent[];
  healFormula?: string;
  damageType?: string;
  persistentDamage?: { formula: string; type: string };
  /** Reviewed explicit four-degree table, replacing legacy generic save effects. */
  saveOutcomes?: SpellSaveOutcomes;
  saveModifiers?: SpellSaveModifier[];
  /** Encounter-local only; elapsed-time windows require a campaign clock. */
  saveImmunity?: SpellSaveImmunity;
  /** Optional complete, rank-specific variant table for variable-action spells. */
  castVariants?: {rank:number;variants:SpellCastVariant[]};
  /** Explicit rank profiles replace generic heightening for this definition. */
  rankProfiles?: SpellRankProfile[];
  conditionApplied?: {
    name: ConditionName;
    extraActions?: readonly string[] | null;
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
  /** Font slot holding the other font spell through Versatile Font. */
  versatileFont?: boolean;
  /** Given up at daily preparations: for a blended slot, for cantrips or to charge a staff. Never cast. */
  dayUse?: 'blend' | 'cantrips' | 'staff';
  /** Spell Blending: this slot holds and casts spells of this higher rank. */
  blendedRank?: number;
}

export interface SpellcasterProfile {
  /** Slot ownership, distinct from shared remastered spell proficiency. */
  castingSource?: 'class' | 'archetype' | 'innate' | 'focus' | 'items';
  /** Casts only from these items, of any tradition; with `traits`, only spells that have one of them. */
  activates?: { readonly items: readonly ('scroll' | 'wand')[]; readonly traits?: readonly string[]; /** Only this one item (Trick Magic Item). */ readonly itemId?: string };
  /** Explicit fresh native Magus slot schedule; absent retains legacy bounded casting. */
  magusSlotModel?: 'impossible-magic';
  /** Published dedication identity for its independently acquired slot pool. */
  archetypeDedicationSourceId?:string;
  /** Source-owned innate pool granted by a feat. */
  grantedByFeatSourceId?:string;
  /** Innate only: one daily use covers every spell here ("cast either A or B once per day"). */
  sharedDailyUse?:true;
  /** Innate only: the feat whose choice at daily preparations says which spell is castable today. */
  preparedDailyBy?:string;
  /** Native advancement opened explicit cantrip acquisition on this pool. */
  archetypeCantripAcquisition?:true;
  /** Explicit source-provided rank; never infer it from the attack modifier or DC. */
  proficiencyRank?: ProficiencyRank;
  name: string;
  tradition: 'arcane' | 'divine' | 'occult' | 'primal' | 'innate';
  castingType: 'prepared' | 'spontaneous' | 'innate';
  /** Acquisition-authorized prepared spell source. Absent only on legacy entries. */
  preparationAccess?: 'tradition' | 'known';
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
  /** Permanent source-backed Divine Access acquisition for native Oracle. */
  oracleDivineAccess?: import('../../lib/campaigns/oracleDivineAccess').OracleAccessRecord;
  /** Esoteric Polymath: separately recorded learned spells, plus one daily choice. */
  polymathBook?:string[];
  polymathPrepared?:{name:string;rank:number};
  /** Arcane Evolution (PC2, feats:qxh4evekG28Gt1vj): learned arcane spells and daily signature/temporary choice. */
  arcaneEvolutionBook?:string[];
  arcaneEvolutionPrepared?:{name:string;rank:number};
  /** Occult Evolution (PC2, feats:lL2fQJ2oRyBgga8Q): 1/day temporary mental occult spell until next daily preparations. */
  occultEvolutionSpell?:{name:string;rank:number};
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
  /** One daily Root Magic gift per owner; recipients store the unspent talismans. */
  rootMagicGifted?:true;
  rootMagicWards?:{ownerId:string;bonus:number}[];
  ancestryPreparationChoices?: Record<string,string>;
  /** Exact bonded Animist archetype apparition attuned during daily preparation. */
  archetypeApparitionAttunedId?:string;
  /** Permanent field notes. Refreshing daily resources preserves this list. */
  reportedCreatureIds?:string[];
  actionReadyAt?: Record<string,number>;
  /** Active authored investigation topics persist; dismissed topics unlock at daily preparation. */
  /** solidLead: Solid Lead's designated topic (kept through daily preparations); solidLeadDesignated: used today. */
  investigationCases?: {active:string[];dismissedToday:string[];solidLead?:string;solidLeadDesignated?:boolean};
  quickStudyLore?: string;
  /** One daily Rivethun bond; target identity is never inferred from its name. */
  rivethunSpiritBond?: {ownerId:string;kind:'creature'|'terrain';targetId:string;day:number;boundAtSeconds:number};
  /** Spent daily uses until daily preparations: a feature's source ID or a compiled
   * entry's pool ID, listed once per use. */
  classFeatureDailyUses?: string[];
  /** One currently unspent Focus Point from Consume Thrall; only grave spells can spend it. */
  graveFocusRestricted?: true;
  /** One Focus Point only spells with this trait can spend (e.g. Desperate Prayer: devotion spells). */
  restrictedFocus?: {spellTrait:string;sourceId:string;expiresAtTurnEnd:true};
  /** The exact innovation item requiring ten minutes of retuning. */
  unstableInnovationItemId?:string;
  /** One actual melee weapon chosen for armor innovation Offensive Boost. */
  inventorBoostWeaponId?:string;
  /** Emblazon Armament: 'weapon:<id>' or 'shield:<name>'; persists across days. */
  emblazonedItemId?:string;
  /** Skin Hard as Horn attunement selected during daily preparation. */
  exemplarSkinDamageType?: 'bludgeoning'|'piercing'|'slashing';
  /** Exact acquisition-owned persistent pools; never refreshed on encounter entry. */
  ownedPools?: import('../../lib/rules/integration/ownedSpecialResources').OwnedResourceEntry[];
  /** Investments spent today, including items no longer invested. Reset only at daily preparation. */
  investmentsUsed?: number;
  /** Once-per-day ancestry abilities, shared across encounters. */
  ancestryUses?: import('../../lib/ancestryReactions').AncestryDailyUse[];
  /** Explicitly selected bonded item; its possession is confirmed by the player/GM. */
  arcaneBond?: { ownerId:string; school:string; itemName:string; itemId?:string; familiarId?:string; usedRanks:number[] };
  /** Individual creatures already awarded Monster Hunter bonuses today. */
  monsterHunterDailyGrants?: string[];
  /** Unconsumed bonuses, keyed by stable individual creature identity. */
  monsterHunterPending?: {creatureKey:string;attack:boolean;defense:boolean}[];
  /** A non-Psychic focus spell was cast since the last Refocus. */
  psychicNonClassFocusSpent?: boolean;
  /** The staff prepared today and its charges. */
  staff?: { name: string; charges: number; maxCharges: number;
    /** Ranks of the spells put into the staff today, for extra charges. */
    expendedRanks?: number[];
    /** Staff Nexus: the makeshift staff's spells, by themselves or merged into another staff. */
    makeshift?: true };
  /** Staff Nexus: the cantrip and 1st-rank spell of the makeshift staff. Lasts across days. */
  makeshiftStaff?: { cantrip: string; spell: string };
  /** Alchemist versatile vials. */
  vials?: { current: number; max: number };
  /** Advanced Alchemy: today's infused items (formula families and how many of each remain). */
  advancedAlchemy?: { formula: string; count: number }[];
  /** Advanced Alchemy: the batch chosen at daily preparations (made again each day). */
  advancedAlchemyPlan?: { formula: string; count: number }[];
  /** Scroll Esoterica: the spell in each of today's temporary scrolls, and whether it has been cast. */
  scrollEsoterica?: { name: string; rank: number; used?: true }[];
  /** Talisman Esoterica: today's temporary talismans, the weapon (or 'armor') each is on, and whether it was used. */
  talismanEsoterica?: { sourceId: string; host: string; used?: true }[];
  /** Improvise Admixture (once per day) was used. */
  improviseAdmixtureUsed?: boolean;
  /** Oracle: use Oracular Warning automatically when rolling initiative. */
  oracularWarning?: boolean;
  /** Oracle (Nudge the Scales): daily preparation alignment ('life' = vitality healing, 'death' = void healing). */
  nudgeScalesAlignment?: 'life' | 'death';
  /** Commander: tactics in the folio. */
  folio?: string[];
  /** Commander: tactics prepared today. */
  preparedTactics?: string[];
  /** Roster IDs drilled alongside the Commander; the Commander counts separately. */
  squadmateIds?: string[];
  /** Stable character IDs explicitly drilled by this commander; self is implicit. */
  commanderSquadmateIds?: string[];
  /** Rest-clock day on which the familiar last used Familiar Focus. */
  familiarFocusDay?: number;
  familiarFocusSpent?: boolean;
  familiarMedicUsed?: boolean;
  restorativeFamiliarUsed?: boolean;
  recallFamiliarUsed?: boolean;
  innateSurgeUsed?:boolean;
  extraVialUsed?: boolean;
  /** Remaining-use tracking for imported ranked innate spells, unless their frequency is explicitly unknown. */
  innateUsed?: Record<string,number>;
  /** Cards drawn from each deck this character owns, by item. They never come back. */
  drawnCards?: Record<string,string[]>;
  /** Medic Dedication: the once-per-day Battle Medicine immunity override is spent. */
  medicOverrideUsed?: boolean;
  /** Absolute campaign seconds when master Medicine's override can be reused. */
  medicOverrideReadyAtSeconds?:number;
  /** Archetype daily items (herbal items, poisons, temporary talismans, prepared snares). */
  archetypeItems?: ArchetypeDailyItem[];
  /** Herbalist: daily preparations were made in the wilderness (otherwise 2 fewer herbal items). */
  preparedInWilderness?: boolean;
}

export interface ArchetypeDailyItem {
  /** Stable key, e.g. 'herbal-items'. */
  key: string;
  label: string;
  /** Granting dedication. */
  source: string;
  current: number;
  max: number;
  note: string;
}

/** Optional reviewed archive link. Legacy imports may omit it. The runtime
 * validates the link against current approved source evidence before use. */
/** Inert choice hint: independent review must bind this exact occurrence and value. */
