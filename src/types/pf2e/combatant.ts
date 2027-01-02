import type {ConstructBreakage} from '../../lib/rules/integration/constructVitality';
import type {ConstructPrototypeChoice} from '../../lib/rules/integration/constructCompanion';
import type { CompiledEffectState } from '../../lib/rules/effects/compiledEffects';
import type { SourceScopedEffect } from '../../lib/rules/effects/sourceScopedEffects';
import type { AttributeKey, SkillKey, SaveKey, ProficiencyRank, VisionType, ExplorationActivity, RangerTerrain } from './core';
import type { TurnWeaponAttempt, WeaponAttack } from './equipment';
import type { SpellEntry, SpellcasterProfile, DailyResources } from './spells';
import type { ImportedFeat, ConsumableItem, ShieldProfile, CompanionKind, SupportEffectKey, ChampionBlessing } from './characters';
import type { ConditionName, ConditionInstance, EnemyAbility, EnemyStatblock, EnemyKnowledge, WornSaveState, WornSaveAcquisition, EidolonWeaponLink, WornSkillState, MonsterSaveRoot, DiehardAcquisition } from './combat';

export interface Combatant {
  /** What a route being measured climbs. Set only on a copy while reach is computed, never stored. */
  climbRoute?: 'natural-stone'|'other';
  id: string;
  /** Encounter-only shared stance state, with actor-local turn sequence. */
  stanceState?: import('../../lib/rules/effects/stances').StanceState;
  stanceTurnSequence?: number;
  /** Enemy-specific, one-Swing openings from a landed melee Strike. */
  stumblingOpenings?: readonly {targetId:string;throughTurn:number}[];
  /** Encounter-local rule effects, persisted with the combatant snapshot. */
  sourceScopedEffects?: SourceScopedEffect[];
  /** Recipient-owned, exact compiled effect occurrences in encounter state. */
  compiledEffects?: CompiledEffectState;
  /** Fixed encounter terrain applications owned by this cast origin, even if defeated. */
  /** Owner-held, encounter-local thralls; never independent initiative actors. */
  thralls?: import('../../lib/rules/integration/thrallLifecycle').ThrallEntity[];
  /** Summoner/eidolon shared Hit Points: the greatest damage one effect has dealt the pair so far,
   * so a second hit from the same effect only adds the excess (the effect applies once). */
  sharedPoolDamage?: {effect:string;amount:number};
  /** Snares this creature set in the current encounter that nothing has sprung. */
  snares?: import('../../lib/rules/integration/snares').PlacedSnare[];
  temporaryTerrain?: import('../../lib/rules/integration/temporaryBattlefieldTerrain').TemporaryTerrainGrant[];
  /** Optional encounter-local reviewed action use history. */
  abilityResources?: import('../../lib/rules/integration/abilityResources').AbilityResourceState;
  /** Reviewed encounter physiology; unknown is deliberately not air-breathing authority. */
  aquaticBreathing?:'air'|'water'|'amphibious'|'none';
  aquaticBreath?:import('../../lib/rules/effects/breath').BreathState;
  aquaticCastThisTurn?:boolean;
  /** Creatures whose latest turn ended before it last cast a spell (recentCasts.ts). */
  castSinceTurnOf?:readonly string[];
  regenerationState?: import('../../lib/rules/integration/regeneration').RegenerationActorState;
  ownedResources?: import('../../lib/rules/integration/ownedSpecialResources').OwnedResourceEntry[];
  sourceCharacterId?: string;
  /** Character ancestry identity projected at encounter initialization. */
  playerAncestry?: string;
  playerHeritage?: string;
  /** Transaction-local selected Ferocity response, cleared by damage settlement. */
  /** An accepted survival response, until its damage settles. */
  orcFerocityChoice?: true|string;
  /** Transaction-local selected Cringe damage penalty, cleared by damage settlement. */
  cringePenaltyAmount?: number;
  /** Deprecated compatibility field; current weapon modes use sourceScopedEffects. */
  graspingReachWeaponId?: string;
  beastkinForm?:'hybrid'|'humanoid';
  versatileChoices?: import('../../lib/versatileHeritageChoices').VersatileChoices;
  heritageDiehard?: import('../../lib/rules/integration/ancestryAuthority').HeritageDiehardAcquisition;
  hasPublishedSpells?:true;
  recallCreatureId?:string;
  priorCreatureReports?:string[];
  sourceEnemyId?: string;
  linkedCombatant?: import('../../lib/rules/integration/linkedCombatants').LinkedCombatant;
  /** Immutable effective template chosen at encounter spawn (including session subtier). */
  effectiveCreatureTemplate?: import('../../lib/rules/core/creatureTemplate').CreatureTemplate;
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
  temporaryHpTurnDuration?: Extract<import('../../lib/rules/effects/durations').EffectDuration,{kind:'turns'}>;
  temporaryHpExpiresWith?: {name:ConditionName;sourceId?:string;applicationId?:string};
  hymnTempHpSourceId?:string;
  ac: number;
  speedFt: number;
  perception: number;
  initiative: number;
  /** Actual initiative statistic and encounter-local first-round lifecycle. Missing on old snapshots means unknown. */
  initiativeStatistic?: 'perception' | 'stealth' | 'deception' | 'performance' | 'survival' | 'warfare-lore' | 'other';
  firstRoundActive?: boolean;
  firstTurnStarted?: boolean;
  saves: Record<SaveKey, number>;
  /** Encounter-only verified worn item IDs and included resilient tier. */
  wornSaveState?: WornSaveState;
  wornSaveAcquisition?: WornSaveAcquisition;
  wornSkillState?: WornSkillState;
  eidolonWeaponLink?: EidolonWeaponLink;
  /** Verified native subtype feature, bound to the linked owner at encounter start. */
  eidolonFeatureSourceId?: string;
  dragonBreathChoice?: import('../../lib/rules/integration/eidolonBreathChoice').DragonBreathChoice;
  skills: Partial<Record<SkillKey, number>>;
  lores?: Array<{ name: string; modifier: number; profRank?: ProficiencyRank; fromApparition?: true }>;
  weapons: WeaponAttack[];
  shield?: ShieldProfile;
  spellcasters?: SpellcasterProfile[];
  focusPointsMax?: number;
  focusPointsCurrent?: number;
  focusSpells?: SpellEntry[];
  /** Authorized attuned set; first source ID is the live primary. */
  animistApparitions?:string[];
  /** Encounter-local Unleash Psyche opportunity and recovery clocks. */
  psychicPsyche?: import('../../lib/rules/integration/psychicPsyche').PsychicPsycheState;
  daily?: DailyResources;
  feats?: ImportedFeat[];
  consumables?: ConsumableItem[];
  /** Alchemist formula book (Quick Alchemy choices). */
  formulaBook?: string[];
  abilities?: EnemyAbility[];
  /** See EnemyStatblock; `settled` once its fall has healed the others. */
  rivalry?: { healing: number; settled?: true };
  turnEndVolley?: import('./combat').TurnEndVolley;
  oldNemesis?: import('./combat').OldNemesis;
  boundTo?: string;
  /** Round of this creature's last attempt in each once-per-round objective group. */
  objectiveRounds?: Record<string, number>;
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
  /** Source ids of abilities with a 10-minute (or longer, non-daily) frequency
   * already used in this encounter. Encounters are shorter than 10 minutes. */
  encounterSourceUses?: string[];
  /** Source ids used under a "once per turn/round" frequency; cleared when this creature's turn starts. */
  turnSourceUses?: string[];
  /** One-hour immunity by patient combat id, separate from daily immunity. */
  battleMedicineUntilRound?: Record<string, number>;
  sneakAttackDice: number;
  sneakAttackDie?: number;
  rangerEdge?: 'flurry' | 'precision' | 'outwit';
  rangerFavoredTerrain?: RangerTerrain;
  /** Projected from the current encounter's explicitly authored natural location. */
  naturalRegion?: RangerTerrain;
  huntedPreyId?: string;
  /** Individual creature IDs already assessed for Monster Hunter in this encounter. */
  monsterHunterGrantedIds?: string[];
  /** Provisional campaign policy: one pre-investigated enemy per non-ambush encounter. */
  investigationTargetId?: string;
  devisedRoll?: number | null;
  devisedTargetId?: string;
  devisedThisTurn?: boolean;
  devisedRound?: number;
  /** Creature you Devised a Stratagem against on your most recent turn (kept after the roll is used; cleared when your next turn starts). */
  stratagemTargetId?: string;
  stratagemMode?: 'pending'|'attack'|'skill';
  stratagemUseInt?: boolean;
  playerAttributes?: Record<AttributeKey,number>;
  /** Encounter projection of recorded NPC attribute modifiers; missing means unknown. */
  enemyAttributes?: Partial<Record<AttributeKey,number>>;
  playerSpecials?: string[];
  playerSubclass?: string;
  kineticAuraActive?: boolean;
  rageTempHp?: boolean;
  rageTempCooldown?: number;
  rageSecondWind?:boolean;
  witnessedSpellcasters?:Record<string,number>;
  superstitionHealCooldown?:number;
  rageDamageMode?: 'normal'|'spirit'|'dragon'|'giant'|'elemental'|'wooden'|'rotting';
  rageDamageType?: string;
  heavyArmor?: boolean;
  /** Wearing armor (not unarmored or explorer's clothing); unknown on older snapshots. */
  wearingArmor?: boolean;
  /** Encounter-start published armor check facts; skills retain their unpenalized baselines. */
  armorCheck?: import('../../lib/armorCheckRules').ArmorCheckProfile;
  /** Independently verified, encounter-start ordinary AC decomposition. */
  armorClassBasis?: import('../../lib/rules/resolution/armorClass').ArmorClassBasis;
  /** Single verified worn armor category projected from encounter inventory. */
  wornArmorCategory?: 'unarmored'|'light'|'medium'|'heavy';
  /** Verified property rune tokens etched on the actor's single worn armor carrier. */
  wornArmorPropertyRunes?: readonly string[];
  /** Verified worn chain armor specialization; separate from IWR. */
  chainSpecializationReduction?:number;
  /** Native builder Speed excludes class status modifiers. Imported or opaque totals do not authorize this adjustment. */
  nativeClassLandSpeed?: 'unarmored-monk' | 'barbarian' | 'swashbuckler';
  /** Builder base Speed excludes live archetype status bonuses. Imported or older opaque totals do not authorize another bonus. */
  nativeArchetypeSpeedBaseline?: true;
  hunterHitRound?: number;
  hunterHits?: number;
  /** First implement selection and its held equipment identity. */
  thaumaturgeImplement?: import('../../lib/rules/integration/thaumaturge').ImplementKind;
  thaumaturgeFirstImplement?: import('../../lib/rules/integration/thaumaturge').ImplementKind;
  thaumaturgeFirstWandType?: 'cold'|'electricity'|'fire';
  secondImplement?: import('./characters').SecondImplementSelection;
  thaumaturgeImplementWeaponId?: string;
  thaumaturgeWandType?: 'cold'|'electricity'|'fire';
  lanternLit?: boolean;
  diverseLorePending?: {targetId:string;occurrenceId:string};
  exploitPending?: {targetId:string;creatureKey?:string;choices:import('../../lib/rules/integration/thaumaturge').VulnerabilitySelection[]};
  exploitedVulnerability?: {targetId:string;amount:number;type:string;mode:'personal'|'mortal'|'breach';creatureKey?:string};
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
  /** Foes whose spaces this creature may move through until its current activity ends (Barreling Charge). */
  barrelsThroughIds?: string[];
  /** Foes whose reactions this creature's movement does not trigger until its current activity ends (Vexing Tumble). */
  unprovokedIds?: string[];
  /** Crosses enemies' spaces without Tumbling Through; it still cannot stop in one. */
  passesThroughEnemies?: true;
  /** How far the jump now being made goes (Explosive Leap, Black Powder Boost). */
  activityLeap?: {readonly setFt?:number;readonly bonusFt?:number;readonly intoWater?:true};
  /** What the activity now being played lends its moves and its Strike (moveActivities.ts). */
  activityGrant?: {readonly speed?:{readonly type:'circumstance'|'status';readonly value:number};readonly speedTimes?:number;readonly onWater?:true;readonly reachFt?:number};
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
  senseRanges?: Partial<Record<'scent'|'wavesense'|'tremorsense'|'lifesense'|'echolocation',number>>;
  familiarFocus?:boolean;
  medicRank?:number;
  threatDisplay?:boolean;
  accompanist?:boolean;
  valet?:boolean;
  valetThisTurn?:boolean;
  valetRetrieved?:string[];
  itemDelivery?:boolean;
  deliveringItem?:string;
  /** `sent`: teleported by a spell. `dose`: one unit of a stack, by order. `at`: it lies in that square. */
  gearLoans?:{item:string;to:string;sent?:true;dose?:number;at?:{x:number;y:number}}[];
  reservedDose?:string;
  innateSurge?:boolean;
  familiarAid?:string[];
  familiarSkilled?:SkillKey[];
  preparedFamiliarAid?:string;
  spentFamiliarAid?:string[];
  spellDelivery?:boolean;
  lifelink?:boolean;
  leapDistanceFt?:number;
  mergedFamiliar?:boolean;
  familiarFireLight?:boolean;
  familiarEarthResistance?:number;
  familiarMetalResistance?:number;
  maskFreeze?:boolean;
  familiarLight?:'lit'|'suppressed';
  extraVial?:boolean;
  recallFamiliar?:boolean;
  labAssistant?:boolean;
  restorativeFamiliarDice?:number;
  independentFamiliar?: boolean;
  damageAvoidance?: SaveKey;
  /** Shallow subterranean layer, distinct from terrain elevation. */
  burrowDepthFt?:5;
  alternateSpeeds?: Partial<Record<'fly' | 'climb' | 'swim', number>>;
  companionKind?: CompanionKind;
  /** Provenance of the acquired companion profile, if any. */
  companionGrantSourceId?: string;
  constructPrototype?: ConstructPrototypeChoice;
  constructAdvanced?:boolean;
  constructStage?:import('../../lib/rules/integration/constructCompanion').ConstructStage;
  constructBreakthrough?:import('../../lib/rules/integration/constructCompanion').ConstructBreakthrough;
  constructRevolutionary?:boolean;
  constructRevolution?:import('../../lib/rules/integration/constructCompanion').ConstructRevolution;
  constructBreakage?: ConstructBreakage;
  masterCombatantId?: string;
  size?: 'Tiny' | 'Small' | 'Medium' | 'Large' | 'Huge' | 'Gargantuan';
  spaceSquares?: number;
  isMature?: boolean;
  isMount?: boolean;
  creatureForm?: 'equine' | 'humanoid';
  /** The battle form this creature has taken, and the statistics to give back. */
  battleForm?: import('../../lib/rules/integration/battleFormState').BattleFormState;
  mountedWidth?:number;
  galloping?:boolean;
  chargeStrides?:boolean;
  chargeStrike?:string;
  purchasedMount?:import('./characters').CompanionProfile['purchasedMount'];
  commandOutcome?:string;
  carriedDistanceFt?:number;
  lastRideFt?:number;
  /** The latest fall, counted, so the board can tell of each one once however it came about. */
  lastFall?:{feet:number;damage:number;count:number;/** The reaction that spared it. */saved?:'edge'|'arrest';/** The check it tried with a reaction. */check?:{natural:number;total:number;dc:number;statistic:'Acrobatics'|'Reflex'|'Athletics'}};
  mountedOnId?: string;
  mountedRiderId?: string;
  commandedThisTurn?: boolean;
  matureFreeActionUsed?: boolean;
  actTogetherUsedThisTurn?: boolean;
  tandemBonusAction?: boolean;
  supportBenefitActive?: boolean;
  screechTargetIds?: string[];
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
  /** A Recall Knowledge check that is part of another action. `stratagem` is the
   * investigator's Known Weaknesses: Devise a Stratagem rolls its d20 afterwards. */
  combatAssessmentOffer?: {id:string;targetId:string;bonus:number;stratagem?:true;/** What grants the check, when it isn't Combat Assessment. */grantedBy?:string;/** Diabolic Certitude: a success is critical and a critical failure is a failure. */certain?:true};
  /** Last positively identified paid Raise a Shield action, not a reactive raise. */
  lastRaiseShieldAction?: boolean;
  /** The Strike that was this creature's most recent action; any later paid action clears it. */
  lastActionStrike?: {readonly targetId:string;readonly weaponId:string;readonly hit:boolean;/** It hit a creature that was off-guard to it. */readonly offGuard?:true;readonly doubleSlice?:{readonly round:number;readonly bothHit:boolean;readonly maxDamageDice:number}};
  /** What lastActionStrike held when the current action was paid for. */
  strikeBeforeThisAction?: Combatant['lastActionStrike'];
  /** Deprecated compatibility field; current shield mode is source-owned. */
  shieldAgileGrip?: boolean;
  /** Distinct explicitly attributed damage sources since this creature's last turn ended. */
  damageSourceIdsSinceTurnEnd?: string[];
  /** Enemies this creature has seen hurt an ally with a Strike or spell since its last turn ended. Kept only for a feat that asks. */
  witnessedHarmBy?: string[];
  /** Encounter-local explicitly attributed damage history for reviewed retaliation rules. */
  damageSourceIdsThisEncounter?: string[];
  heldWeaponHands?:Record<string,number>;
  /** Occupied hands of nonweapon inventory instances at encounter start. */
  heldItemHands?:Record<string,number>;
  /** Exact initially packed items retrieved during this encounter. Stow does not repack. */
  unpackedItemIds?:string[];
  packedEquipmentLinks?:import('../../lib/combatCarriedItems').PackedEquipmentLink[];
  carriedItems?:import('../../lib/combatCarriedItems').CombatCarriedItem[];
  weaponInnovation?:import('../../lib/rules/integration/inventorInnovation').WeaponInnovation;
  commanderBanner?:import('../../lib/rules/integration/commanderBanner').CommanderBanner;
  arcaneBondItem?:import('../../lib/rules/spellcasting/wizardArcaneBond').ArcaneBondItem|null;
  /** Verified immutable inventory facts for supported live quantity changes. */
  combatBulkBasis?:import('../../lib/inventoryEncumbrance').CombatBulkBasis;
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
  /** Facts about this creature's most recent action, for "your most recent
   * action was..." requirements. Set by the action's settlement; cleared when
   * the next paid action starts and at turn boundaries. */
  mostRecentAction?: {readonly kind:'spell-cast';/** Cast through Drain Bonded Item. */readonly drained?:true;readonly spellRank:number;/** The wand it was cast from. */readonly wandItemId?:string;readonly casterIndex:number;readonly cantrip:boolean;readonly spellName?:string;readonly grantedSelfBloodMagic:boolean;readonly composition?:true;/** Cast from a spell slot, not a focus or innate spell. */readonly fromSlot?:true;/** A divine spell that affected only its caster: the actions it took. */readonly divineSelfActions?:1|2|3;readonly damageTypes?:readonly string[]};
  /** What mostRecentAction was when the action now being taken was paid for, for feats that ask what came just before. */
  castBeforeThisAction?: Combatant['mostRecentAction'];
  /** Out of the flow of time (Time Shield Potion): absent from the fight, with what affected them waiting. */
  outOfTime?: {readonly turns:number;readonly conditions:ConditionInstance[];readonly compiledEffects?:Combatant['compiledEffects']};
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
  /** Encounter-projected exact owned favored weapon instances eligible for Deific Weapon. */
  deificWeaponIds?: string[];
  championAuraSuppressed?: boolean;
  /** Languages spoken (Demoralize takes -4 without a shared language). Unknown when unset. */
  languages?: string[];
}
