import {campaignStorage} from './indexedSaveStorage';
import type {LeadTimeWindow} from './explorationTime';
import type { CharacterNote, ConditionInstance, ConsumableItem, ConversationScene, DailyResources, SessionModule, SpellcasterProfile, StoryChoiceRecord } from '../../types/pf2e';
import type { SqueezeProgress } from '../rules/exploration/squeeze';
import type { SimpleHazardState } from '../rules/exploration/hazardState';
import type { TransactionReceipt } from '../rules/core/transactions';
import type {SessionTemporaryHpPools} from '../rules/integration/sessionTemporaryHp';
import type { RestClock } from '../restTracking';
import type { DowntimeProgress } from '../../components/DowntimeSceneView';

export interface XpLedgerEntry {
  id: string;
  label: string;
  xp: number;
  category: 'combat' | 'accomplishment' | 'discovery';
}

export interface ConvLogEntry {
  speaker: string;
  speakerRole?: string;
  npcId?: string;
  text: string;
  isSecret?: boolean;
  /** Raw secret roll + DC (DM Mode only) */
  gmDetail?: string;
  isNarrator?: boolean;
  isPc?: boolean;
  hubPrompt?: string;
  /** A step of a hero's tale in a judged contest. */
  tale?: import('./conversationContest').TaleStep;
}

export const buildInitialConvLog = (node: ConversationScene): ConvLogEntry[] => {
  const entries: ConvLogEntry[] = [];
  if (node.introNarration?.trim()) {
    entries.push({ speaker: 'Scene', text: node.introNarration, isNarrator: true });
  }
  const startTurn = node.turns[node.startTurnId];
  if (startTurn) {
    entries.push({
      speaker: startTurn.speakerName,
      speakerRole: startTurn.speakerRole,
      npcId: node.npcId,
      text: startTurn.text,
      hubPrompt: startTurn.isTopicHub ? startTurn.hubPrompt : undefined,
    });
  }
  return entries;
};

export { SESSION_PROGRESS_PREFIX, sessionProgressKey } from './storageKeys';
import { sessionProgressKey, legacySessionProgressKey, readSessionProgressRaw, combatProgressPrefix, combatProgressKey, matchingStorageKeys } from './storageKeys';

export interface SavedSessionProgress {
  schemaVersion?: number;
  /** Frozen entry/last long-rest autosave; never recursively nested. */
  restCheckpoint?: import('./restCheckpoint').RestCheckpoint;
  dailyPrep?: {summary:string[]}|null;
  showRecoveryBar?:boolean;
  /** Party membership at checkpoint creation; older saves infer it from HP. */
  partyIds?:string[];
  trialActiveMs?: number;
  trialTimingPartial?: boolean;
  currentNodeId: string;
  visitedNodes: string[];
  visitedLeadIds: string[];
  timeSegmentsUsed: number;
  activeLeadTime?:LeadTimeWindow|null;
  sessionFlags: string[];
  noticedSeeds: string[];
  adjudicationNotes: string[];
  consumablesUsedByPc: Record<string, string[]>;
  lootFound: import('../../types/pf2e').SessionCompletionExtras['lootFound'];
  partyHp: Record<string, number>;
  partyCompanionHp?: import('./companionVitality').CompanionHpByOwner;
  /** Explicit elapsed, source-owned pools only; absent on older saves. */
  partyTemporaryHp?:SessionTemporaryHpPools;
  partyFocus: Record<string, number>;
  partyCasters?: Record<string, SpellcasterProfile[]>;
  partyDaily?: Record<string, DailyResources>;
  /** Hero Points for this session (everyone starts a session with 1; max 3). */
  partyHeroPoints?: Record<string, number>;
  /** Conditions that outlast an encounter (Wounded, Doomed, Drained, Fatigued). */
  partyConditions?: Record<string, ConditionInstance[]>;
  partyCompiledEffects?:import('../rules/integration/portableCompiledEffects').PartyCompiledEffects;
  /** patient id → medic ids whose Battle Medicine they're immune to until the next daily preparations. */
  battleMedicineImmunity?: Record<string, string[]>;
  /** Current shield HP per PC (shields stay damaged until Repaired). */
  partyShieldPatches?: Record<string, boolean>;
  partyShieldHp?: Record<string, number>;
  /** GM's per-creature Weak/Elite choices, by combat node and enemy id. */
  /** Who the player sent into a fight with a limited number of places. */
  fightersByNode?: Record<string, string[]>;
  creatureTemplatesByNode?: Record<string, Record<string, 'none' | 'weak' | 'elite'>>;
  /** GM's enemy tactics pressure for this session's fights. Unset means each encounter's own setting (standard). */
  enemyDifficulty?: 'forgiving' | 'standard' | 'challenging';
  restClock?: RestClock;
  shortRestsAtNode?: Record<string, number>;
  hotspotResults: Record<string, string>;
  hotspotGmDetails?:Record<string,string>;
  squeezeProgress?:Record<string,SqueezeProgress>;
  /** Per-placement state, including the reserved native effect transaction ID.
   * Validate with restoreSimpleHazardState against the exact source before use. */
  simpleHazardStates?:Record<string,SimpleHazardState>;
  /** Native settlement receipt per spent hazard; checkpoint owner publishes atomically with vitality. */
  simpleHazardReceipts?:Record<string,TransactionReceipt>;
  pitEncounter?:import('./pitCampaign').PitEncounter;
  frozenEncounter?:import('./frozenCampaign').FrozenEncounter;
  nooseEncounter?:import('./nooseCampaign').NooseEncounter;
  complexHazardEncounter?:import('./complexHazardCampaign').ComplexHazardEncounter;
  inlineDialogueResults?: import('./inlineDialogue').InlineDialogueResults;
  convTurnId: string | null;
  convTranscript: ConvLogEntry[];
  convCompleted: boolean;
  askedOptionIds: string[];
  discoveredMarkerIds?: string[];
  xpLedger?: XpLedgerEntry[];
  goldPurseGp?: number;
  purchasedConsumablesByPc?: Record<string, ConsumableItem[]>;
  storyChoices?: StoryChoiceRecord[];
  sessionNotes?: CharacterNote[];
  reflectionAnswers?: Record<string, string>;
  downtimeProgress?: DowntimeProgress;
}

type SessionStorage=Pick<Storage,'length'|'key'|'getItem'|'setItem'|'removeItem'>;
export function loadSessionProgress(campaignId: string, session: SessionModule, storage:SessionStorage=campaignStorage): SavedSessionProgress | null {
  try {
    const raw = readSessionProgressRaw(storage, campaignId, session.id);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSessionProgress;
    if (
      parsed &&
      (parsed.schemaVersion ?? 0) === (session.schemaVersion ?? 0) &&
      parsed.currentNodeId &&
      session.nodes[parsed.currentNodeId]
    ) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function clearSessionProgress(campaignId: string, sessionId: string, storage:SessionStorage=campaignStorage, strict=false) {
  try {
    const scopedKey = sessionProgressKey(campaignId, sessionId);
    storage.removeItem(scopedKey);
    const legacyKey = legacySessionProgressKey(campaignId, sessionId);
    if (legacyKey !== null) storage.removeItem(legacyKey);
    const subPrefix = `${scopedKey}:`;
    const legacyPrefix = legacyKey === null ? null : `${legacyKey}:`;
    const keysToRemove = matchingStorageKeys(storage, key => key.startsWith(subPrefix) || (legacyPrefix !== null && key.startsWith(legacyPrefix)));
    keysToRemove.forEach((k) => storage.removeItem(k));
  } catch(error) {
    if(strict)throw error;
  }
}

export function saveSessionProgress(campaignId: string, session: SessionModule, payload: SavedSessionProgress, storage:SessionStorage=campaignStorage): void {
  storage.setItem(sessionProgressKey(campaignId, session.id), JSON.stringify(payload));
  // Only prune obsolete combat checkpoints after the parent save succeeds.
  const parentKey = sessionProgressKey(campaignId, session.id);
  const combatPrefix = combatProgressPrefix(parentKey);
  const currentKey = combatProgressKey(parentKey, payload.currentNodeId, session.schemaVersion);
  const obsolete = matchingStorageKeys(storage, key => key.startsWith(combatPrefix) && key !== currentKey);
  for (const key of obsolete) storage.removeItem(key);
  // Challenge completion and its parent scene transition share the same
  // queued IndexedDB batch. A crash before transition retains the child.
  const currentChallengeKeys = new Set(['influence','chase','infil'].map(kind=>`${parentKey}:${kind}:${payload.currentNodeId}`));
  const oldChallenges=matchingStorageKeys(storage,key=>key.startsWith(parentKey+':')&&/:(influence|chase|infil):[^:]+$/.test(key)&&!currentChallengeKeys.has(key));
  for(const key of oldChallenges)storage.removeItem(key);
}
