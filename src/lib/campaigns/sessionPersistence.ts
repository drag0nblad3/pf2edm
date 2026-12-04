import type { CampaignState,CharacterSheet,SessionModule,SpellcasterProfile,DailyResources,ConditionInstance,ConsumableItem,StoryChoiceRecord,CharacterNote,ConversationScene } from '../../types/pf2e';
import type { RestClock } from '../restTracking';
import type { DowntimeProgress } from '../../components/DowntimeSceneView';
import type { XpLedgerEntry } from './sessionProgression';
import { refreshSlots } from '../spellcasting';
import { restoreRestrictedSessionCasters } from '../rules/integration/restrictedSpellSession';
import { hasRestrictedSpellCandidate } from '../rules/integration/restrictedSpellAuthority';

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

/** Fresh casters from the sheet, keeping slot usage and preparations saved for this session. */
function reconcileCasters(fresh: SpellcasterProfile[], saved?: SpellcasterProfile[]): SpellcasterProfile[] {
  return fresh.map((sc, i) => {
    const old = saved?.[i];
    if (!old || old.name !== sc.name) return refreshSlots(sc);
    return { ...sc, slotsUsed: old.slotsUsed, preparedSlots: old.preparedSlots ?? sc.preparedSlots, signatureSpells: old.signatureSpells ?? sc.signatureSpells, preparedCantrips: old.preparedCantrips ?? sc.preparedCantrips };
  });
}

const SESSION_PROGRESS_PREFIX = 'wayfinder_session_progress_v1:';

export interface SavedSessionProgress {
  schemaVersion?: number;
  trialActiveMs?: number;
  trialTimingPartial?: boolean;
  currentNodeId: string;
  visitedNodes: string[];
  visitedLeadIds: string[];
  timeSegmentsUsed: number;
  sessionFlags: string[];
  noticedSeeds: string[];
  adjudicationNotes: string[];
  consumablesUsedByPc: Record<string, string[]>;
  lootFound: Array<{ id: string; name: string; gpValue: number; description: string; assignedToPcId: string; equipmentSourceId?: string; equipmentCompendiumId?: string }>;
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
  restClock?: RestClock;
  shortRestsAtNode?: Record<string, number>;
  hotspotResults: Record<string, string>;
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

export function loadSessionProgress(campaignId: string, session: SessionModule,store?:Storage): SavedSessionProgress | null {
  try {
    const scopedRaw = (store??localStorage).getItem(sessionProgressKey(campaignId, session.id));
    const raw =
      scopedRaw ??
      (campaignId === 'camp-starstone-echoes'
        ? (store??localStorage).getItem(`${SESSION_PROGRESS_PREFIX}${session.id}`)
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

export function clearSessionProgress(campaignId: string, sessionId: string,store?:Storage) {
  try {
    const scopedKey = sessionProgressKey(campaignId, sessionId);
    (store??localStorage).removeItem(scopedKey);
    if (campaignId === 'camp-starstone-echoes') {
      (store??localStorage).removeItem(`${SESSION_PROGRESS_PREFIX}${sessionId}`);
    }
    const subPrefix = `${scopedKey}:`;
    const legacyPrefix = campaignId === 'camp-starstone-echoes' ? `${SESSION_PROGRESS_PREFIX}${sessionId}:` : null;
    const keysToRemove: string[] = [];
    for (let i = 0; i < (store??localStorage).length; i++) {
      const k = (store??localStorage).key(i);
      if (k && (k.startsWith(subPrefix) || (legacyPrefix && k.startsWith(legacyPrefix)))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => (store??localStorage).removeItem(k));
  } catch {
    // ignore storage errors
  }
}


export function initializeSessionProgress(campaign:CampaignState,session:SessionModule,party:CharacterSheet[]){
    const saved=loadSessionProgress(campaign.id,session);
    const hasCandidate=party.some(p=>p.spellcasters.some(hasRestrictedSpellCandidate));
    if(!saved&&hasCandidate){
      try {
        const existing=localStorage.getItem(sessionProgressKey(campaign.id,session.id))!==null||
          (campaign.id==='camp-starstone-echoes'&&localStorage.getItem(`${SESSION_PROGRESS_PREFIX}${session.id}`)!==null);
        if(existing)return {ok:false as const,reason:'unreadable-restricted-session-progress'};
      } catch {return {ok:false as const,reason:'unavailable-session-storage'};}
    }
    const restored=restoreRestrictedSessionCasters(campaign,party,saved?(saved.partyCasters??{}):undefined,saved?'resume':'new-session');
    if(!restored.ok)return restored;
    const casters=Object.fromEntries(restored.party.map(p=>{
      const expected=restored.authority.get('comb-pc-'+p.id);
      const legacy=reconcileCasters(p.spellcasters,saved?.partyCasters?.[p.id]);
      return [p.id,p.spellcasters.map((sc,i)=>expected?.has(i)?sc:legacy[i])];
    }));
    return {ok:true as const,saved,casters};

}

export function saveSessionProgress(campaignId:string,session:SessionModule,payload:SavedSessionProgress,store?:Storage){
 try{
      (store??localStorage).setItem(sessionProgressKey(campaignId, session.id), JSON.stringify(payload));
      // Remove completed/abandoned node checkpoints only after the new
      // parent session progress has actually been written successfully.
      const combatPrefix=sessionProgressKey(campaignId,session.id)+':combat:';
      const currentKey=combatPrefix+encodeURIComponent(payload.currentNodeId)+':v'+(session.schemaVersion??0);
      const obsolete:string[]=[];
      for(let i=0;i<(store??localStorage).length;i++){
        const key=(store??localStorage).key(i);
        if(key&&key.startsWith(combatPrefix)&&key!==currentKey)obsolete.push(key);
      }
      for(const key of obsolete)(store??localStorage).removeItem(key);


 }catch{
  // Preserve the current checkpoint if the parent write failed.
 }
}
