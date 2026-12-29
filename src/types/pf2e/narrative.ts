import type { DegreeOfSuccess, SaveKey, SkillKey, PfsFaction, RangerTerrain } from './core';
import type { CombatEncounterData, RecallQuestionKey } from './combat';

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
  /** The summary describes a success, so a failed check records nothing. */
  onSuccessOnly?: true;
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
  /** Explicit travel minutes by originating node ID, including zero for adjoining rooms. */
  travelFromMinutes?:Record<string,number>;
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
  checkAction?: ExplorationHotspot['checkAction'];
  timeMinutes?:number;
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
  lootFound?: { name: string; gpValue: number; description: string; equipmentSourceId?: string };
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
  /** Physical map extents; absent values use the exploration travel estimate. */
  widthFt?:number;
  heightFt?:number;
  mapImageUrl: string;
  aspectRatio?: string;
  startXPct: number;
  startYPct: number;
  ambientHint?: string;
  markers: ExplorationMapMarker[];
}

export type RestAvailability = 'full' | 'short_only' | 'none';

export interface NodeRestRules {
  /** Authored availability of fresh wilderness remedies for Natural Medicine. */
  freshMedicineIngredients?: true;
  /** Explicit wilderness location for Fresh Ingredients; not inferred from scene prose. */
  wildernessMedicine?: true;
  /** Whether an 8-hour Long Rest ('full'), only 10-minute short rests ('short_only'), or no rest ('none') is permitted here. */
  restAvailability?: RestAvailability;
  /** Optional cap on 10-minute short-rest windows at this scene when time pressure is ticking (e.g. 2 = 20 minutes). */
  maxShortRests?: number;
  /** In-fiction explanation shown in the Rest drawer describing time constraints or camp safety. */
  restReason?: string;
  /** Highlights a safe overnight camp & Daily Preparations stop (e.g., right before an Extreme Act Finale). */
  recommendLongRest?: boolean;
  /** A device each creature may wear here once for the benefit of a full night's rest, without the night. */
  restorative?: {
    name: string;
    /** Minutes one creature wears it, attunement included. */
    minutes: number;
    /** Worn by a creature dead for at most this many hours, it returns them to life as raise dead. */
    revivesWithinHours?: number;
  };
}

export interface HubScene extends NodeRestRules {
  /** Explicit travel minutes by originating node ID, including zero for adjoining rooms. */
  travelFromMinutes?:Record<string,number>;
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

/** Facts supplied by the scene/check owner. Do not infer intent, disguise,
 * target consciousness or visibility from a descriptive label or trait alone. */
export interface AuthoredSocialContext {
  targetRole?:'politician'|'official';
  /** Author establishes that the subject is a military professional. */
  militaryProfessional?:true;
  /** Positive part of the authored Request DC attributable to outrageousness. */
  outrageousRequestDcIncrease?:number;
  settlingDisputeWithPerson?:true;
  visibleActorIds?:string[];
  detectingInfluence?:'enchantment'|'possession';
  /** Author confirms sufficient residence in this exact settlement/district. */
  localResidentActorIds?:string[];
  /** The specified speaker is explicitly lying by claiming ignorance. */
  claimingIgnoranceActorIds?:string[];
  /** Explicitly established contact with a ratfolk enclave in this settlement. */
  ratfolkEnclaveContactActorIds?:string[];
  selfDisguise?:{actorId:string;apparentAncestry:string;apparentTraits?:string[];concealsFeyLineage?:true;concealsElvenLineage?:true;passingAsLocalResident?:true;pretendingTieflingSelf?:true};
}
export interface DialogueOption extends FlagGate {
  socialContext?:AuthoredSocialContext;
  /** Explicit scene facts for source-owned skill feat contributions. */
  sameFaithActorIds?:string[];
  physicallyMenacingActorIds?:string[];
  performanceSpecialty?:'acting'|'comedy'|'dance'|'keyboards'|'oratory'|'percussion'|'singing'|'strings'|'winds';
  /** Explicit DC for scrutinizing a merchant or crafter's wares before Coerce. */
  waresCritiqueDc?:number;
  crimeInvestigation?:true;
  /** Explicit authored question or clue: identical ID establishes relevance across scenes. */
  investigationTopicId?:string;
  /** This interaction reveals a lead or poses a related question. */
  opensInvestigation?:true;
  /** Explicit authored target facts for contextual social checks. */
  targetTraits?:string[];
  /** Explicit scene facts; omission never implies a settlement or target level. */
  inSettlement?:true;
  targetLevel?:number;
  /** Authored permission: the mindless undead will hear this attempt. A request must be simple. */
  undeadEmpathy?:{willingToListen:true;simpleRequest?:true;controllerLevel?:number};
  /** Author permits Channel Elements as preparation for a bounded elemental conversation. */
  elementalEmpathy?:{simpleRequest?:true};
  claimedTerritoryOwnerIds?:string[];
  timeMinutes?:number;
  checkAction?: ExplorationHotspot['checkAction'];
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

/**
 * A conversation judged by points: every check in it is worth 2 on a critical
 * success, 1 on a success and -1 on a critical failure, never below 0. The
 * highest total wins when the conversation ends.
 */
/** One way to build a tale, worth a check each time a hero reaches for it. */
export interface TaleAspect {
  id: string;
  label: string;
  hint: string;
  /** The hero picks one of these for the check. */
  skills: SkillKey[];
  /** A lesson learned earlier makes this approach easier. */
  easier?: { requiresFlag: string; dc: number; note: string };
  /** `{animal}` and `{gift}` stand for what this hero's tale is about. */
  lines: Record<DegreeOfSuccess, [string, ...string[]]>;
}

/**
 * A judged storytelling contest. Each hero tells a tale of their own, one
 * approach at a time, and may stop whenever they like. The scene's opening turn
 * is played once the last tale is told, and its concluding option settles it.
 */
export interface ConversationContest {
  /** What one point is called, such as "Story Point". */
  pointName: string;
  /** Who answers a line in the log. */
  houseName: string;
  dc: number;
  /** How often one hero may use the same approach. */
  aspectLimit: number;
  animals: Array<{ id: string; name: string }>;
  gifts: Array<{ id: string; clause: string }>;
  aspects: TaleAspect[];
  /** Rivals never share a total. */
  rivals: Array<{ name: string; points: number; tale: string; /** DC of the check that breaks a tie with this rival. */ tieDc: number }>;
  tieSkill: SkillKey;
  /** Set when the contest ends, won or lost. */
  finishedFlag: string;
  winFlag: string;
  /** `{winner}` is the hero who came first. */
  winText: string;
  loseText: string;
}

export interface ConversationScene extends NodeRestRules {
  contest?: ConversationContest;
  /** Explicit travel minutes by originating node ID, including zero for adjoining rooms. */
  travelFromMinutes?:Record<string,number>;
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

export interface SqueezePassage {
  /** Explicit authored passage length and Acrobatics DC. The exploration map is not a physical grid. */
  distanceFt:number;
  dc:number;
  minimumRank?:2|6;
  fitsWithoutCheckAtOrBelow?:'Tiny'|'Small'|'Medium'|'Large'|'Huge'|'Gargantuan';
  largestSqueezableSize?:'Tiny'|'Small'|'Medium'|'Large'|'Huge'|'Gargantuan';
}
export interface ExplorationHotspot {
  socialContext?:AuthoredSocialContext;
  /** Explicit scene facts for source-owned skill feat contributions. */
  sameFaithActorIds?:string[];
  physicallyMenacingActorIds?:string[];
  performanceSpecialty?:'acting'|'comedy'|'dance'|'keyboards'|'oratory'|'percussion'|'singing'|'strings'|'winds';
  /** Explicit DC for scrutinizing a merchant or crafter's wares before Coerce. */
  waresCritiqueDc?:number;
  crimeInvestigation?:true;
  /** Explicit authored question or clue: identical ID establishes relevance across scenes. */
  investigationTopicId?:string;
  /** This interaction reveals a lead or poses a related question. */
  opensInvestigation?:true;
  /** Exact actor IDs whose claimed territory contains this interaction. */
  claimedTerritoryOwnerIds?:string[];
  /** Published traits of the specific creature receiving this check. */
  targetTraits?:string[];
  /** Explicit scene facts; omission never implies a settlement or target level. */
  inSettlement?:true;
  targetLevel?:number;
  /** Authored permission: the mindless undead will hear this attempt. A request must be simple. */
  undeadEmpathy?:{willingToListen:true;simpleRequest?:true;controllerLevel?:number};
  /** Author permits Channel Elements as preparation for a bounded elemental conversation. */
  elementalEmpathy?:{simpleRequest?:true};
  /** Explicit environment for terrain-specific Survival contributions. */
  terrain?:'aquatic'|'arctic'|'desert'|'forest'|'mountain'|'plains'|'sky'|'swamp'|'underground';
  timeMinutes?:number;
  /** Explicit native action context for a scene-specific check. Never inferred from prose. */
  checkAction?: 'sense-direction' | 'reorient' | 'climb' | 'force-open-pry' | 'disable-a-device' | 'pick-a-lock' | 'make-impression' | 'make-impression-noble' | 'impersonate-simple' | 'impersonate-noble-simple' | 'gather-information' | 'request' | 'coerce' | 'lie' | 'sense-motive' | 'seek' | 'detect-shapechanged-disguise' | 'perform' | 'identify-magic' | 'identify-magic-item' | 'decipher-writing' | 'track' | 'track-settlement' | 'recall-knowledge-ancient-history' | 'recall-knowledge-creature' | 'impersonate-faith' | 'lie-faith-membership' | 'impersonate-secret-society' | 'gather-information-secret-society' | 'decipher-writing-religious' | 'recall-knowledge-faith-tenets' | 'extinguish-nonmagical-fire' | 'identify-magic-oddity' | 'decipher-writing-glimpsed' | 'recall-knowledge-forensic' | 'recall-knowledge-material-taste' | 'recall-knowledge-oddity' | 'recall-knowledge-local-rumor' | 'track-full-speed' | 'decipher-writing-sealed' | 'survey-wildlife' | 'conceal-object-passive' | 'decipher-writing-numerical' | 'make-impression-negotiation' | 'request-negotiation' | 'subsist' | 'cover-tracks';
  /** Author confirms a magic item/location has cultural significance (not inferred from rarity or name). */
  culturalSignificance?:true;
  /** Author confirms that a Recall Knowledge check concerns cultural practices. */
  culturalPractices?:true;
  /** Authored carried-object size facts for a secret check against passive observers only. */
  concealObject?: {small:boolean;lightBulkOrLess:boolean};
  /** Optional immediate Recall Knowledge follow-up on a successful forensic examination. */
  forensicFollowUp?: {skill:SkillKey;dc:number;outcomes:ExplorationHotspot['outcomes'];setFlagOnSuccess?:string;noticesSeedId?:string};
  /** Authored Recall Knowledge opportunity about the signs found by Survey Wildlife. */
  wildlifeFollowUp?: ExplorationHotspot['forensicFollowUp'];
  /** Unordered authored pair, one true and one false; no truth marker is shown. */
  dubiousFacts?: readonly [string,string];
  /** Explicit published subject and question for generated creature misinformation. */
  creatureRecall?: {sourceId:string;question:RecallQuestionKey};
  /** Explicit generic laborer disguise, never impersonation of a specific individual. */
  genericLaborer?: true;
  /** A deliberately authored Animal Empathy opportunity. Requests must be
   * very simple and the scene must establish that the animal will hear it. */
  /** A deliberately authored creature communication opportunity. Requests must
   * be very simple and the creature must be willing to hear it. Legacy
   * animalEmpathy defaults to animal; plant/fungus scenes explicitly opt in. */
  animalEmpathy?: {action:'make-impression'|'simple-request';minutes:number;kind?:'animal'|'plant'};
  /** One creature scouts through a tight passage; not automatic whole-party travel. */
  squeeze?:SqueezePassage;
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
  /** Lowest proficiency that may attempt the check: 1 trained, 2 expert, 3 master, 4 legendary. */
  requiredRank?: 1|2|3|4;
  /** Offered only once this flag is set. */
  requiresFlag?: string;
  /** Choosing this sets off the scene's trap. */
  springsTrap?: true;
  setFlagOnSuccess?: string;
  extraFlagsOnSuccess?: string[];
  noticesSeedId?: string;
  lootFound?: { name: string; gpValue: number; description: string; equipmentSourceId?: string };
  /** The failure text still hands over the loot; only the flag needs a success. */
  lootOnFailure?: true;
  /** What a failed check does to the party. The option is still used up; it is not a trap to disable and earns no XP. */
  failureTrap?: Omit<SceneTrap,'group'>;
  /** Independent items recovered by the same successful approach. */
  additionalLootFound?: Array<{ name: string; gpValue: number; description: string; equipmentSourceId?: string }>;
  /** Actual currency, not the market value of recovered items. */
  goldFoundGp?: number;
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
  lootReward?: { name: string; gpValue: number; description: string; equipmentSourceId?: string };
  /** Items hidden beside the reward. */
  additionalLootReward?: Array<{ name: string; gpValue: number; description: string; equipmentSourceId?: string }>;
  solveNarration: string;
  failNarration?: string;
}

/** A trap a scene's options set off. The save, damage and lasting effects are
 * played out on everyone it catches. */
export interface SceneTrap {
  name: string;
  level: number;
  /** A complex hazard is worth a creature of its level; a simple one a fifth of that. */
  complex?: true;
  traits: readonly string[];
  /** Options in this exclusive group are the ways to deal with it. */
  group: string;
  /** Everyone, or only the character who was working on it. */
  catches: 'party' | 'opener';
  save: SaveKey;
  dc: number;
  /** Dealt once. A basic save scales it; otherwise a failure takes all of it and a success none. */
  damage?: readonly { formula: string; type: string }[];
  basicSave?: true;
  /** Creatures that fail fall prone. */
  prone?: true;
  /** The character who set it off rolls twice and takes the worse result. */
  openerMisfortune?: true;
  /** Damage that repeats every round, by stage, with a new save each time. */
  course?: {
    maximumRounds?: number;
    stages: readonly (readonly { formula: string; type: string }[])[];
  };
  /** Stays with creatures that fail, long after the trap is behind them. */
  lasting?: {
    name: string;
    minutes: number;
    clumsy?: number;
    saveStatusPenalty?: { save: SaveKey; value: number };
    weakness?: { type: string; value: number };
  };
}

/** Source-backed authored hazard encounter; manual until the shared hazard
 * executor supports detection, disabling, triggers, routines and settlement. */
export interface SceneHazardPlacement {
  id: string;
  sourceId: string;
  name: string;
  level: number;
  complex: boolean;
  resolution: 'manual';
  location: string;
  gmGuidance: string;
  /** Spoiler-free location and explicit scene ownership for an optional Search. */
  searchArea?: {sceneId:string;label:string};
  /** Natural, non-structure location of this trap, explicitly authored. */
  naturalRegion?: RangerTerrain;
}

export interface ExplorationScene extends NodeRestRules {
  /** A trap this scene's options disable or set off. */
  trap?: SceneTrap;
  /** Separate hazard encounters; not automatic tile damage or creature XP. */
  hazardPlacements?: SceneHazardPlacement[];
  /** Explicit travel minutes by originating node ID, including zero for adjoining rooms. */
  travelFromMinutes?:Record<string,number>;
  /** Elapsed travel time on entry, without automatic recovery. */
  travelMinutes?: number;
  /** Explicit uninterrupted first-entry overland journey from this origin. The ordinary travelMinutes is the full walking-time baseline; the party Hustles for its safe limit, then walks. Other exploration activities resume on arrival. */
  hustleFromNodeId?: string;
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
  /** Explicit travel minutes by originating node ID, including zero for adjoining rooms. */
  travelFromMinutes?:Record<string,number>;
  id: string;
  type: 'influence';
  title: string;
  location: string;
  backdropUrl?: string;
  narration: string;
  totalRounds: number;
  xpReward?:number;
  /** In-game minutes elapsed for this influence encounter (defaults to 30 min). */
  durationMinutes?: number;
  npcs: InfluenceNpc[];
  nextNodeId: string;
}

/** Map-owned rope route for an abstract short climb. A larger drop needs
 * the native spatial falling consequence, not only chase-point loss. */
export interface ChaseRopeClimb {
  requiredRopeFt: number;
  maxDropFt: number;
  anchor: {kind:'fixed'} | {kind:'thrown-hook';dc:number};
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
    /** Absent for a Perception check (`checkAction: 'seek'`). */
    skill?: SkillKey;
    /** Offered only once this flag is set. */
    requiresFlag?: string;
    dc: number;
    flavor: string;
    checkAction?: ExplorationHotspot['checkAction'];
    ropeClimb?: ChaseRopeClimb;
  }>;
}

export interface ChaseScene extends NodeRestRules {
  /** Explicit travel minutes by originating node ID, including zero for adjoining rooms. */
  travelFromMinutes?:Record<string,number>;
  id: string;
  type: 'chase';
  title: string;
  location: string;
  backdropUrl?: string;
  narration: string;
  quarryName: string;
  maxRounds: number;
  xpReward?:number;
  quarryLeadStart: number;
  /** The quarry clears one obstacle at the start of every round. It is caught when
   * the party stands at the same obstacle, and gone once it clears the last. */
  quarryPace?: 'one-obstacle-a-round';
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
  /** Explicit travel minutes by originating node ID, including zero for adjoining rooms. */
  travelFromMinutes?:Record<string,number>;
  id: string;
  type: 'combat';
  title: string;
  location: string;
  encounter: CombatEncounterData;
  victoryFlag: string;
  victoryNarration?: string;
  noticesSeedOnVictoryId?: string;
  allowPostCombatRecovery?: boolean;
  nextNodeId: string;
}

export interface DebriefScene {
  /** Explicit travel minutes by originating node ID, including zero for adjoining rooms. */
  travelFromMinutes?:Record<string,number>;
  id: string;
  type: 'debrief';
  title: string;
  location: string;
  baseSummary: string;
  xpAward: number;
  goldAwardPerPc: number;
  /** Campaign flag earned by completing the chapter. */
  setsFlag?: string;
  /** Shorter record for the chronicle; defaults to baseSummary. */
  chronicleSummary?: string;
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
    checkAction?: ExplorationHotspot['checkAction'];
    awarenessDeltaOnCrit?: number;
  }>;
  setsFlagOnClear?: string;
  lootFound?: { name: string; gpValue: number; description: string; equipmentSourceId?: string };
}

export interface InfiltrationScene extends NodeRestRules {
  /** Explicit travel minutes by originating node ID, including zero for adjoining rooms. */
  travelFromMinutes?:Record<string,number>;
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
  cleanXpReward?:number;
  blownXpReward?:number;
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
  /** Optional accomplishment XP override (zero for tutorial skips). */
  xpReward?: number;
  fromNodeId: string;
  defaultTargetId: string;
  targetNodeId: string;
  requiresFlag: string;
  label: string;
}

/** Something people hand the party for what it did, once its gate is met this session. */
export interface SessionGift extends FlagGate {
  id: string;
  /** Who gives it, and why, in one sentence. */
  thanks: string;
  /** Given as soon as the party reaches this scene. */
  atNodeId?: string;
  items: Array<{ name: string; gpValue: number; description: string; equipmentSourceId?: string; /** This many for every hero instead of one for the party. */ perHero?: number }>;
}

export interface SessionModule {
  gifts?: readonly SessionGift[];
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
