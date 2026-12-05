import type { CompiledEffectDefinition, CompiledEffectState } from '../../lib/rules/effects/compiledEffects';
import type { SourceScopedEffect } from '../../lib/rules/effects/sourceScopedEffects';
import type { AttributeKey, SkillKey, SaveKey, ProficiencyRank, DegreeOfSuccess, VisionType, LightLevel, ExplorationActivity, RangerTerrain } from './core';
import type { DamageComponent, DamagePacket, TurnWeaponAttempt, WeaponAttack } from './equipment';
import type { SpellEntry, SpellcasterProfile, DailyResources } from './spells';
import type { ImportedFeat, ConsumableItem, ShieldProfile, CompanionKind, SupportEffectKey, ChampionBlessing } from './characters';

// ---------- Tactical Combat & 24x30 Flip-Mat Types ----------

export type ConditionName =
  | 'Distracting Feint'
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
  | 'Champion Revealing Light'
  | 'Concealed'
  | 'Hidden'
  | 'Blessed'
  | 'Courageous'
  | 'Song of Strength'
  | 'Uplifting Overture'
  | 'Hymn of Healing'
  | 'Sure Strike'
  | 'Panache'
  | 'Raging'
  | 'Moment of Clarity'
  | 'Flying'
  | 'Hunted Prey'
  | 'Exploited Vulnerability'
  | 'Dying'
  | 'Wounded'
  | 'Persistent Damage'
  | 'Shield Raised'
  | 'Dueling Parry'
  | 'Twin Parry'
  | 'Cursebound'
  | 'Whispers of Weakness'
  | 'Whispers of Weakness Immunity'
  | 'Taking Cover'
  | 'Immobilized'
  | 'Boosted'
  | 'Disarmed'
  | 'Aided'
  | 'Assisting Shot'
  | 'Devoted Guardian'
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
  /** Frost Vial: status penalty to Speeds (value in feet). */
  | 'Frost Vial'
  | 'Bless Aura'
  | 'Marshal Aura'
  | 'Sure Strike Immunity'
  | 'Guidance'
  | 'Guidance Immunity'
  | 'Guidance Armed'
  | 'Runic Weapon'
  | 'Magic Shield'
  | 'Shield Spell Immunity'
  | 'Bane Aura'
  | 'Baned'
  | 'Bosun Command Attack'
  | 'Bosun Command Speed'
  | 'Krooth Pain Frenzy'
  | 'Clockwork Defenses'
  | 'Dockhand Swig'
  | 'Wisp Go Dark'
  | 'Diversion Alert'
  | 'Monster Hunter'
  | 'Monster Warden'
  | 'Gravity Weapon'
  | 'Magic Hide'
  | 'Thermal Stasis'
  | 'Daze Weakness'
  | 'Calculate Threats'
  | 'Fade Into Daydreams'
  | 'Recall the Teachings'
  | 'Restore the Mind'
  | 'Restore the Mind Immunity'
  | 'Reinforced'
  | 'Enlarged'
  | 'Shrunken'
  | 'Arcane Cascade'
  | 'Mountain Stance'
  | 'Tiger Stance'
  | 'Crane Stance'
  | 'Dragon Stance'
  | 'Wolf Stance'
  | 'Clinging Ice'
  | 'Evil Eye'
  | 'Stoke the Heart'
  | 'Life Boost'
  | 'Familiar Luck Bonus'
  | 'Familiar Luck Penalty'
  | 'Familiar Flowing Script'
  | 'Familiar Restored Spirit'
  | 'Goblin Song'
  | 'Catfolk Dance'
  | 'Scamper';

export interface ConditionInstance {
  name: ConditionName;
  /** Mechanical contributions authored by the applying effect, not inferred from its label. */
  checkModifiers?: readonly import('../../lib/rules/effects/conditions').EffectCheckModifier[];
  /** Quickened grant: canonical action IDs; null explicitly permits any single action. Missing means unresolved. */
  extraActions?: readonly string[] | null;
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
  /** Stable grant identity within the source actor; distinct grants never overwrite each other. */
  applicationId?: string;
  /** Explicit refresh policy for a repeated application; default keeps the higher value. */
  refreshValue?: 'replace' | 'maximum';
  /** Source-scoped reach condition (Snagging Strike); ends permanently outside the source's hand reach. */
  endsOutsideSourceHandReach?: boolean;
  /** Physical holding grant: range of the specific hand/weapon application. */
  holdingReachFt?: number;
  /** Native Combat Grab occupies one of the source's hands while this record exists. */
  combatGrabHold?: boolean;
  /** Separate one-turn global Off-Guard from Fighter Press failure/hit effects. */
  fighterPressOffGuard?: boolean;
  /** Martial Performance extends each composition casting at most once. */
  compositionExtended?: true;
  /** The specific skill chosen for Uplifting Overture's prepared Aid. */
  aidSkill?: SkillKey;
  hymnRoundsRemaining?:number;
  hymnSustainedThisTurn?:boolean;
  /** Exact Giant Moray Eel hold strengthened by Pharyngeal Jaws. */
  pharyngealJaws?: true;
  /** Off-Guard (etc.) that only applies against this creature's attacks. */
  vsId?: string;
  /** Removed after `vsId` makes its next melee attack (Feint). */
  consumeOnAttack?: boolean;
  damageFormula?: string;
  damageType?: string;
  auraRadiusFt?: number;
  /** Optional fixed-duration aura expansion, independent of duration renewal. */
  auraSustain?: {expandFt:number;save?:'will';frequency?:'once-per-round'|'each-action';maximumRadiusFt?:number};
  sustainedRound?: number;
  /** Source-owned duration for generic sustained effects. */
  sustainClock?: import('../../lib/rules/effects/durations').TurnSustainClock;
  /** How this ongoing effect was created; a free Sustain a Spell is not a
   * generic permission to Sustain a non-spell activity or item activation. */
  sustainSourceKind?: 'spell'|'ability'|'activation';
  /** Explicit permission to end this sustained application early. Source
   * authorization ends the application; recipient authorization ends only
   * that recipient's linked members. No implicit permission. */
  dismissibleBy?: 'source'|'recipient'|'source-or-recipient';
  /** Source declaration: successful renewal triggers the witch hex patron benefit. */
  sustainPatronTrigger?: true;
  /** Optional additional effect resolved by a source adapter, not a plain renewal. */
  sustainBenefit?: 'refresh-temporary-hp';
  /** Existing source-specific projection for witch hexes. */
  hexSustainRemaining?: number;
  hexSustainedThisTurn?: boolean;
  miseryExtended?: boolean;
  weaponId?: string;
  spellDC?: number;
  affectedIds?: string[];
  /** Single temporary size transformation; the natural size is restored on expiry. */
  sizeChange?: { originalSize?: Combatant['size']; originalSpaceSquares?:number; reachBonusFt:number; meleeDamageBonus:number };
}

export type TerrainType = 'open' | 'difficult' | 'greater_difficult' | 'wall' | 'cover' | 'hazard' | 'water';

export interface GridTile {
  x: number;
  y: number;
  terrain: TerrainType;
  /** Explicitly authored nonmagical natural terrain classification. */
  naturalTerrain?: RangerTerrain;
  /** Authored cause of ordinary nonmagical difficult terrain, not map biome. */
  ancestryTerrainCause?: 'stone' | 'foliage';
  /** Explicit single-square liftable battlefield object; never inferred from a label. */
  objectKind?: 'crate';
  elevationFt?: number; // Multiples of 2.5 ft (e.g., -5, -2.5, 0, 2.5, 5, 7.5, 10)
  lightOverride?: LightLevel; // Explicit unlit alcove or lit tile when differing from ambient
  blocksLight?: boolean; // Only large/tall obstacles block localized point light sources
  label?: string;
  /** Authored classification; unlabeled legacy hazards remain unclassified. */
  hazardKind?: 'trap' | 'environmental';
  hazardDC?: number;
  hazardDamage?: string;
}

export interface MapLightSource {
  /** Explicit spell-created illumination; absent means unclassified. */
  magical?: true;
  id: string;
  x: number;
  y: number;
  brightRadiusFt: number;
  /** Magical aura bright light ignores intervening cover. */
  unoccludedBright?: true;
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
  /** Explicit authored encounter resource; never inferred from prose. */
  frequency?: import('../../lib/rules/integration/abilityResources').AbilityFrequency;
  /** The same user cannot target this creature with this ability again this encounter. */
  oncePerTargetPerEncounter?: boolean;
  name: string;
  /** Published or explicitly authored ability rule identity, independent of display name. */
  ruleSlug?: string;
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
  /** Optional stable identity of the same individual across encounters; not a creature type or compendium id. */
  campaignCreatureId?: string;
  size?: 'Tiny'|'Small'|'Medium'|'Large'|'Huge'|'Gargantuan';
  spaceSquares?: number;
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
  /** Authored/reviewed Lore subjects; never inferred from the creature's display name. */
  recallLoreSubjects?: {specific?: string[]; unspecific?: string[]};
  falseRecallFact?: string; // Plausible RAW misinformation on secret Crit Failure!
  tactics: 'melee_flanker' | 'ranged_skirmisher' | 'brute' | 'caster_support';
  /** Published source facts. Alternate movement is not enabled by data alone. */
  attributes?: Record<string,number>;
  alternateSpeeds?: {type:string;value:number;[key:string]:unknown}[];
  languages?: string[];
  /** Published Intelligence modifier; drives enemy cognition (src/lib/rules/combat/enemyCognition.ts). */
  intelligenceMod?: number;
  /** Designer override when traits and Intelligence mislead. */
  sentience?: 'mindless' | 'instinctive' | 'sapient';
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
  /** Encounter-only shared stance state, with actor-local turn sequence. */
  stanceState?: import('../../lib/rules/effects/stances').StanceState;
  stanceTurnSequence?: number;
  /** Encounter-local rule effects, persisted with the combatant snapshot. */
  sourceScopedEffects?: SourceScopedEffect[];
  /** Recipient-owned, exact compiled effect occurrences in encounter state. */
  compiledEffects?: CompiledEffectState;
  /** Optional encounter-local reviewed action use history. */
  abilityResources?: import('../../lib/rules/integration/abilityResources').AbilityResourceState;
  sourceCharacterId?: string;
  /** Character ancestry identity projected at encounter initialization. */
  playerAncestry?: string;
  playerHeritage?: string;
  /** Transaction-local selected Ferocity response, cleared by damage settlement. */
  orcFerocityChoice?: boolean;
  /** Transaction-local selected Cringe damage penalty, cleared by damage settlement. */
  cringePenaltyAmount?: number;
  /** Attackers immune to this creature's Cringe for 24 hours (tracked per encounter). */
  cringeImmuneByActorId?: string[];
  /** Targets temporarily immune to this creature's Goblin Song for 1 hour (tracked per encounter). */
  goblinSongImmuneByActorId?: string[];
  /** Wielded two-handed melee weapon currently extended with Leshy Grasping Reach. */
  graspingReachWeaponId?: string;
  dragonbloodBreathReadyRound?:number;
  beastkinForm?:'hybrid'|'humanoid';
  versatileChoices?: import('../../lib/versatileHeritageChoices').VersatileChoices;
  heritageDiehard?: import('../../lib/rules/integration/ancestryAuthority').HeritageDiehardAcquisition;
  sourceEnemyId?: string;
  /** Stable encounter instance or explicitly authored campaign creature identity. */
  monsterHunterCreatureKey?: string;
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
  /** Stable identity of the currently selected temporary HP grant. */
  temporaryHpSource?: string;
  /** When present, the selected pool expires with this exact live condition application. */
  /** Source turn boundary of the currently selected temporary HP pool. */
  temporaryHpExpiresAtStartOf?: string;
  temporaryHpExpiresWith?: {name:ConditionName;sourceId?:string;applicationId?:string};
  hymnTempHpSourceId?:string;
  ac: number;
  speedFt: number;
  perception: number;
  initiative: number;
  /** Actual initiative statistic and encounter-local first-round lifecycle. Missing on old snapshots means unknown. */
  initiativeStatistic?: 'perception' | 'stealth' | 'deception' | 'other';
  firstRoundActive?: boolean;
  firstTurnStarted?: boolean;
  saves: Record<SaveKey, number>;
  /** Encounter-only verified worn item IDs and included resilient tier. */
  wornSaveState?: WornSaveState;
  wornSaveAcquisition?: WornSaveAcquisition;
  wornSkillState?: WornSkillState;
  eidolonWeaponLink?: EidolonWeaponLink;
  skills: Partial<Record<SkillKey, number>>;
  lores?: Array<{ name: string; modifier: number; profRank?: ProficiencyRank }>;
  weapons: WeaponAttack[];
  shield?: ShieldProfile;
  spellcasters?: SpellcasterProfile[];
  focusPointsMax?: number;
  focusPointsCurrent?: number;
  focusSpells?: SpellEntry[];
  /** Encounter-local Unleash Psyche opportunity and recovery clocks. */
  psychicPsyche?: import('../../lib/rules/integration/psychicPsyche').PsychicPsycheState;
  /** Psi Burst frequency is once per encounter round, not per action. */
  psychicPsiBurstRound?:number;
  daily?: DailyResources;
  feats?: ImportedFeat[];
  consumables?: ConsumableItem[];
  /** Alchemist formula book (Quick Alchemy choices). */
  formulaBook?: string[];
  abilities?: EnemyAbility[];
  weaknesses?: Array<{ type: string; value: number }>;
  resistances?: Array<{ type: string; value: number }>;
  immunities?: string[];
  recallKnowledgeDC?: number;
  recallKnowledgeSkills?: SkillKey[];
  recallLoreSubjects?: {specific?: string[]; unspecific?: string[]};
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
  /** Native encounter-start proof, checked against the source sheet on checkpoint load. */
  diehardAcquisition?: DiehardAcquisition;
  battleMedicineUsedOn: string[];
  /** Medic Dedication's immunity override was used in this encounter. */
  medicOverrideUsedThisEncounter?: boolean;
  /** One-hour immunity by patient combat id, separate from daily immunity. */
  battleMedicineUntilRound?: Record<string, number>;
  sneakAttackDice: number;
  sneakAttackDie?: number;
  rangerEdge?: 'flurry' | 'precision' | 'outwit';
  rangerFavoredTerrain?: RangerTerrain;
  huntedPreyId?: string;
  /** Individual creature IDs already assessed for Monster Hunter in this encounter. */
  monsterHunterGrantedIds?: string[];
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
  rageSecondWind?:boolean;
  witnessedSpellcasters?:Record<string,number>;
  superstitionHealCooldown?:number;
  rageDamageMode?: 'normal'|'spirit'|'dragon'|'giant'|'elemental';
  rageDamageType?: string;
  heavyArmor?: boolean;
  /** Wearing armor (not unarmored or explorer's clothing); unknown on older snapshots. */
  wearingArmor?: boolean;
  /** Native builder Speed excludes class status modifiers. Imported or opaque totals do not authorize this adjustment. */
  nativeClassLandSpeed?: 'unarmored-monk' | 'barbarian' | 'swashbuckler';
  quickTemperAvailable?: boolean;
  hunterHitRound?: number;
  hunterHits?: number;
  /** First implement selection and its held equipment identity. */
  thaumaturgeImplement?: import('../../lib/rules/integration/thaumaturge').ImplementKind;
  thaumaturgeImplementWeaponId?: string;
  thaumaturgeWandType?: 'cold'|'electricity'|'fire';
  wandBoostReadyRound?: number;
  lanternLit?: boolean;
  /** Encounter-local chalice frequency and last successful drink. */
  chaliceUsedRound?: number;
  chaliceLastDrinkRound?: number;
  chaliceDrained?: boolean;
  /** Temporary HP granted by a particular chalice, expiring at its owner's next turn end. */
  chaliceTempHp?: {sourceId:string;turnEndsRemaining:1|2};
  exploitRound?: number;
  diverseLorePending?: {targetId:string;occurrenceId:string};
  exploitPending?: {targetId:string;creatureKey?:string;choices:import('../../lib/rules/integration/thaumaturge').VulnerabilitySelection[]};
  exploitedVulnerability?: {targetId:string;amount:number;type:string;mode:'personal'|'mortal';creatureKey?:string};
  /** A spellshape must be immediately followed by the spell it modifies. */
  reachSpellPending?: boolean;
  actionsRemaining: number;
  /** Unspent extra action, with permission derived from active Quickened grants. */
  quickenedAction?: boolean;
  reactionAvailable: boolean;
  /** A player may reserve reactions instead of automatically using Reactive Strike/Aid. */
  reserveReactiveStrike?: boolean;
  reserveAid?: boolean;
  attacksThisTurn: number;
  /** Voluntary diagonal movement count; reset at the turn boundary. */
  diagonalStepsThisTurn?: number;
  conditions: ConditionInstance[];
  heroPoints: number;
  tokenColor: string;
  portraitUrl?: string;
  tactics?: EnemyStatblock['tactics'];
  intelligenceMod?: EnemyStatblock['intelligenceMod'];
  sentience?: EnemyStatblock['sentience'];
  subtitle: string;
  defeated: boolean;
  // Minion, Eidolon & Animal Companion RAW fields
  companionKind?: CompanionKind;
  masterCombatantId?: string;
  size?: 'Tiny' | 'Small' | 'Medium' | 'Large' | 'Huge' | 'Gargantuan';
  spaceSquares?: number;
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
  /** Source-owned encounter lifetime for a summoned creature. */
  summonSustain?: import('../../lib/rules/effects/durations').TurnSustainClock;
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
  /** New encounters resolve acquired source rules; legacy snapshots retain their old flag. */
  criticalSpecializationFromClass?: true;
  playerFighterWeaponGroup?: import('./core').WeaponGroup;
  /** Class DC (for crit specialization saves). */
  classDC?: number;
  /** Constitution modifier (Rage temporary HP). */
  conMod?: number;
  /** Ally this creature has prepared to Aid (Aid reaction fires on that ally's next check). */
  preparedAidForId?: string;
  /** Explicit fixed-check choice; only fires for the matching supported skill. */
  preparedAidAssuranceSkill?: SkillKey;
  /** Immune to precision damage (many constructs, oozes, swarms). */
  hasPrecisionImmunity?: boolean;
  /** Free hands available for maneuvers (2 minus hands used by held weapons/shield). */
  freeHands?: number;
  /** Cached count derived from live Combat Grab condition records. */
  combatGrabHands?: number;
  /** Single immediate optional Recall Knowledge, granted by a settled Combat Assessment Strike. */
  combatAssessmentOffer?: {id:string;targetId:string;bonus:number};
  /** Encounter-local immunity marker; cross-encounter one-day clock is not yet available. */
  combatAssessmentUsed?: boolean;
  /** Last positively identified paid Raise a Shield action, not a reactive raise. */
  lastRaiseShieldAction?: boolean;
  shieldAgileGrip?: boolean;
  /** Distinct explicitly attributed damage sources since this creature's last turn ended. */
  damageSourceIdsSinceTurnEnd?: string[];
  heldWeaponHands?:Record<string,number>;
  shieldHeld?:boolean;
  className?: string;
  /** Thaumaturge personal antithesis: extra damage to this target from that thaumaturge's Strikes. */
  antithesis?: { byId: string; amount: number };
  /** Spellstrike is expended until Recharge Spellstrike. */
  spellstrikeSpent?: boolean;
  flourishUsed?: boolean;
  /** Cast a composition during this actor's current turn. */
  compositionUsedThisTurn?: boolean;
  finisherUsed?: boolean;
  /** A hex has already been cast on this actor's current turn. */
  hexCastThisTurn?: boolean;
  /** The beginning-of-turn Patron's Puppet trigger is still available. */
  witchPuppetWindow?: boolean;
  witchPatronTriggerRound?: number;
  witchPatronUsedRound?: number;
  lastStrikeHit?: {targetId:string;weaponId:string};
  innateSlow?: boolean;
  monsterSneakFormula?: string;
  packAttackFormula?: string;
  hasFerocity?: boolean;
  voidHealing?: boolean;
  /** Optional for older saves: no fabricated history from MAP. */
  weaponAttemptsThisTurn?: TurnWeaponAttempt[];
  /** First weapon Strike each encounter round, including a miss or reaction. */
  lastWeaponStrikeRound?: number;
  /** Legacy target history; weapon traits use weaponAttemptsThisTurn. */
  targetsAttackedThisTurn?: string[];
  /** Champion cause (justice, liberation, redemption, grandeur, obedience, desecration, iniquity). */
  championCause?: string;
  championBlessing?: ChampionBlessing;
  championAuraSuppressed?: boolean;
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
  /** GM's enemy tactics pressure. Unset means standard. */
  enemyDifficulty?: 'forgiving' | 'standard' | 'challenging';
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
  /** Optional player-selected pre-combat battlefield modifications activated by world flags. */
  terrainModifications?: Array<{
    flag: string;
    label: string;
    description: string;
    tiles?: GridTile[];
    darknessZones?: DarknessZone[];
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
  type:'shield_block'|'magic_shield_block'|'champions_reaction'|'phase_familiar';
  reactorId:string;
  label:string;
}

export interface PendingReaction {
  choices?:DefensiveReactionChoice[];
  /** Resume a paused attack before any d20 roll or action expenditure. */
  onDecision?:(accept:boolean)=>void;
  type: 'reactive_strike' | 'shield_block' | 'magic_shield_block' | 'nimble_dodge' | 'champions_reaction' | 'counter_performance' | 'phase_familiar';
  reactorId: string;
  triggerActorId: string;
  allyProtectedId?: string;
  triggerActionLabel: string;
  incomingDamage?: number;
  damagePackets?: DamagePacket[];
  persistentOnHit?: DamageComponent[];
  /** Exact persistent damage applications awaiting post-damage recovery. */
  persistentRecovery?: readonly ConditionInstance[];
  /** Landing consequences belong to the settled damage, not preview. */
  fallingDamage?: boolean;
  damageType?: string;
  attackTotal?: number;
  targetAC?: number;
  isCrit?: boolean;
  diceCount?: number;
  degree?: DegreeOfSuccess;
  attackSummary?: string;
  /** Precision part of incomingDamage (ignored by precision-immune targets). */
  precisionDamage?: number;
  magicalDamage?: boolean;
  /** Original damage source context, retained through a defensive prompt. */
  phaseFamiliarDamage?: boolean;
  nonlethalDamage?: boolean;
  /** Explicitly confirmed critical attack, not critical save failure. */
  criticalAttack?: boolean;
}

export interface PendingHeroReroll {
  luckOptions?: {name:import('../../lib/ancestryReactions').AncestryLuckName;onUse:()=>void}[];
  heroAvailable?: boolean;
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

export interface DiehardAcquisition {characterId:string;featId:string;slotLabel:string}
