import type { PfsFaction } from './core';
import type { ConsumableItem, CharacterSheet } from './characters';
import type { SpellcasterProfile } from './spells';
import type { StoryChoiceRecord, CharacterNote, ForeshadowingSeed, SessionModule } from './narrative';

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
  /** Versioned exact expenditure receipts; names remain human-readable. */
  consumableExpenditures?:string[];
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
  /** Committed game clock, independent of real-world trial timing. */
  gameTime?: { elapsedSeconds: number; downtimeDays: number };
  /** End-of-chapter recovery authority; local times are rebased at next entry. */
  recoveryState?: import('../../lib/campaigns/chapterRecovery').ChapterRecoveryState;
  /** Committed finite effects, with absolute campaign deadlines; never permanent roster grants. */
  partyCompiledEffects?:import('../../lib/rules/integration/portableCompiledEffects').PartyCompiledEffects;
  /** Historical physical companion recipient identities, independent of later roster edits. */
  partyCompiledEffectCompanions?:Record<string,string[]>;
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
  /** Explicit current rune inventory; an empty object means no fundamental runes remain. */
  fundamentalRunes?: Partial<Record<'weapon_potency' | 'weapon_striking' | 'armor_potency' | 'armor_resilient', 0 | 1 | 2 | 3>>;
  /** Explicit weapon or armor property rune keys/tokens remaining on this vault item or runestone. */
  propertyRunes?: string[];
  /** Explicit element for a loose Energy-Resistant armor runestone when pre-configured. */
  energyResistantElement?: 'acid' | 'cold' | 'electricity' | 'fire';
  /** Explicit shield reinforcing rune tier remaining on this vault shield or runestone. */
  shieldReinforcingTier?: 'minor' | 'lesser' | 'moderate' | 'greater' | 'major' | 'supreme';
  /** Structured carrier classification for custom or migrated vault items. */
  runeCarrier?: 'weapon' | 'armor' | 'shield' | 'runestone';
  equipmentSourceId?: string;
  /** The spell of a wand, or the form a worn item was made in. */
  madeFor?: string;
  /** What an ordinary weapon is made of, when that matters to its Strikes. */
  material?: 'silver';
  id: string;
  name: string;
  gpValue: number;
  description: string;
  originSession: number;
  assignedToPcId?: string;
  sold?: boolean;
  /** Claimed items leave the shared vault without a sale credit. */
  claimedByPcId?: string;
  quantity?: number;
  isConsumable?: boolean;
  /** Remaining units in a recovered consumable lot after expedition use. */
  remainingQuantity?: number;
}

export interface DowntimeActivityRecord {
  id: string;
  timestamp: string;
  afterSessionNumber: number;
  characterId: string;
  characterName: string;
  activityType: 'earn_income' | 'level_up' | 'lodge_purchase' | 'vault_sale' | 'rune_transfer' | 'downtime_project';
  daysSpent?: number;
  projectKind?: 'Research'|'Crafting'|'Retraining'|'Learn a Spell'|'Faction service'|'Personal goal'|'Recovery'|'Reconstruct Construct'|'Bargain Hunt'|'Invent Formula'|'Reconfigure Innovation'|'Acupuncture';
  summary: string;
  goldDeltaGp?: number;
  personalGoldDeltaGp?:number;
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
  /** Session-owned physical state, before any subsequent recovery. */
  partyConditions?: Record<string,NonNullable<CharacterSheet['persistentConditions']>>;
  partyShieldPatches?: Record<string, boolean>;
  partyShieldHp?: Record<string,number>;
  partyDaily?: Record<string,NonNullable<CharacterSheet['daily']>>;
  partyFocus?: Record<string,number>;
  partyCasters?: Record<string,SpellcasterProfile[]>;
  partyCompanionHp?: import('../../lib/campaigns/companionVitality').CompanionHpByOwner;
  remainingGoldGp: number;
  debriefGoldAwardPerPc: number;
  lootFound: Array<{
    /** Gold from this reward already credited to the expedition purse. */
    creditedGoldGp?: number;
    equipmentSourceId?: string;
    quantity?:number;
    id: string;
    name: string;
    gpValue: number;
    description: string;
    assignedToPcId: string;
    /** Already in the hero's inventory; the row is kept as the record of the find. */
    delivered?: true;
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
  reviewedGeneralAcquisitions?: import('../../lib/rules/integration/campaignGeneralAcquisitions').CampaignGeneralAcquisition[];
  restrictedSpellJournal?: import('../../lib/rules/integration/restrictedSpellJournal').RestrictedSpellJournal;
  activePartyIds: string[]; // Strictly 4 characters required for mission launch
  sessions: SessionModule[];
  completedSessions: CompletedSessionRecord[];
  activeSessionId: string | null;
  /** What the expedition under way has handed to its heroes, and their sheets
   * from before the first of it, so a restart gives and takes nothing. */
  expedition?: {sessionId:string;sheets:CharacterSheet[];deliveredIds:string[]};
  treasuryGp?: number;
  vaultItems?: CampaignVaultItem[];
  downtimeLog?: DowntimeActivityRecord[];
  /** A separately authorized narrative downtime window, not a scripted session. */
  downtimeWindow?: {number:number;days:number;open:boolean};
  /** Durable Lodge purchase receipts, independent of the bounded activity log. */
  merchantPurchaseIds?: string[];
  campaignArc?: CampaignActPlan[];
  /** Every role-play decision the party has made, oldest first */
  choiceLog?: StoryChoiceRecord[];
  /** Reflection answers, downtime moments and choice notes per character */
  characterNotes?: CharacterNote[];
  partyName?: string;
  lastPlayedAt?: string;
  /** Optional PF2e variant rules chosen when the campaign was started. */
  variantRules?: CampaignVariantRules;
  /** Optional JSON-serializable state slice owned by a registered Adventure Path module's custom subsystems. */
  apModuleState?: Record<string, unknown>;
  /** Its characters have been given the kits their trained skills use, which happens once per campaign. */
  skillKitsAdded?: true;
}

export interface CampaignVariantRules {
  /** Free Archetype (GM Core): an extra archetype feat at every even level, starting at 2nd. */
  freeArchetype?: boolean;
  /** Optional slug allowlist restricting which dedication feats may be chosen in Free Archetype slots (e.g. Druid/Wizard multiclass). */
  freeArchetypeAllowedDedications?: string[];
  /** The allowed dedications are mandatory, so characters may take them without meeting their attribute minimums. */
  freeArchetypeWaivesAttributes?: boolean;
  /** Track and spend player ammunition (arrows, bolts, sling bullets) on
   * ranged Strikes. Off or absent: every player ammunition check reports
   * sufficient ammunition and nothing is spent. */
  ammunitionTracking?: boolean;
}
