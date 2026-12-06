import type {LeadTimeWindow} from './explorationTime';
import type { CharacterNote, ConditionInstance, ConsumableItem, ConversationScene, DailyResources, SessionModule, SpellcasterProfile, StoryChoiceRecord } from '../../types/pf2e';
import type { SqueezeProgress } from '../rules/exploration/squeeze';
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

export const SESSION_PROGRESS_PREFIX = 'wayfinder_session_progress_v1:';

export interface SavedSessionProgress {
  schemaVersion?: number;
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
  lootFound: Array<{ id: string; name: string; gpValue: number; description: string; assignedToPcId: string; equipmentSourceId?: string }>;
  partyHp: Record<string, number>;
  partyFocus: Record<string, number>;
  partyCasters?: Record<string, SpellcasterProfile[]>;
  partyDaily?: Record<string, DailyResources>;
  /** Hero Points for this session (everyone starts a session with 1; max 3). */
  partyHeroPoints?: Record<string, number>;
  /** Conditions that outlast an encounter (Wounded, Doomed, Drained, Fatigued). */
  partyConditions?: Record<string, ConditionInstance[]>;
  /** patient id → medic ids whose Battle Medicine they're immune to until the next daily preparations. */
  battleMedicineImmunity?: Record<string, string[]>;
  /** Current shield HP per PC (shields stay damaged until Repaired). */
  partyShieldHp?: Record<string, number>;
  /** GM's per-creature Weak/Elite choices, by combat node and enemy id. */
  creatureTemplatesByNode?: Record<string, Record<string, 'none' | 'weak' | 'elite'>>;
  /** GM's enemy tactics pressure for this session's fights. Unset means each encounter's own setting (standard). */
  enemyDifficulty?: 'forgiving' | 'standard' | 'challenging';
  restClock?: RestClock;
  shortRestsAtNode?: Record<string, number>;
  hotspotResults: Record<string, string>;
  squeezeProgress?:Record<string,SqueezeProgress>;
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

export function sessionProgressKey(campaignId: string, sessionId: string): string {
  return `${SESSION_PROGRESS_PREFIX}${campaignId}:${sessionId}`;
}

export function loadSessionProgress(campaignId: string, session: SessionModule): SavedSessionProgress | null {
  try {
    const scopedRaw = localStorage.getItem(sessionProgressKey(campaignId, session.id));
    const raw =
      scopedRaw ??
      (campaignId === 'camp-starstone-echoes'
        ? localStorage.getItem(`${SESSION_PROGRESS_PREFIX}${session.id}`)
        : null);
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

export function clearSessionProgress(campaignId: string, sessionId: string) {
  try {
    const scopedKey = sessionProgressKey(campaignId, sessionId);
    localStorage.removeItem(scopedKey);
    if (campaignId === 'camp-starstone-echoes') {
      localStorage.removeItem(`${SESSION_PROGRESS_PREFIX}${sessionId}`);
    }
    const subPrefix = `${scopedKey}:`;
    const legacyPrefix = campaignId === 'camp-starstone-echoes' ? `${SESSION_PROGRESS_PREFIX}${sessionId}:` : null;
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith(subPrefix) || (legacyPrefix && k.startsWith(legacyPrefix)))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore storage errors
  }
}

export function saveSessionProgress(campaignId: string, session: SessionModule, payload: SavedSessionProgress): void {
  localStorage.setItem(sessionProgressKey(campaignId, session.id), JSON.stringify(payload));
  // Only prune obsolete combat checkpoints after the parent save succeeds.
  const combatPrefix = sessionProgressKey(campaignId, session.id) + ':combat:';
  const currentKey = combatPrefix + encodeURIComponent(payload.currentNodeId) + ':v' + (session.schemaVersion ?? 0);
  const obsolete: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(combatPrefix) && key !== currentKey) obsolete.push(key);
  }
  for (const key of obsolete) localStorage.removeItem(key);
}
