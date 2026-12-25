import {restCheckpointIssue} from './campaigns/restCheckpoint';
import {validMerchantPurchaseIds} from './campaigns/merchantAccounting';
import {challengeProgressKey} from './campaigns/storageKeys';
import {challengeCheckpointValid} from './campaigns/challengeCheckpoint';
import type {SavedSessionProgress} from './campaigns/sessionProgress';
import { decodeEncounterCheckpoint } from './rules/integration/encounterCheckpoint';
import type { CampaignState } from '../types/pf2e';
import { type CampaignSlotStore, SLOT_KEY, LEGACY_KEY, SESSION_PROGRESS_PREFIX as PROGRESS_PREFIX, LEGACY_SESSION_CAMPAIGN_ID, campaignProgressPrefix, sessionProgressKey, legacySessionProgressKey, combatProgressKey, matchingStorageKeys } from './campaigns/storageKeys';
import { isValidBackupApModuleState } from './campaigns/apFramework/registry';
export { type CampaignSlotStore, SLOT_KEY, LEGACY_KEY, SESSION_PROGRESS_PREFIX as PROGRESS_PREFIX } from './campaigns/storageKeys';
const RULE_CACHE_KEY = 'wayfinder_resolved_rules_cache_v1';
const format = 'wayfinder-device-backup-v1';
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const validId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 200 && !v.includes(':');
function fail(message: string): never { throw new Error(message); }
export function validateBackupCampaign(c: unknown): CampaignState {
  if (!record(c) || !validId(c.id) || typeof c.campaignTitle !== 'string' || !Array.isArray(c.roster) || !Array.isArray(c.sessions)) fail('Invalid campaign identity or roster.');
  if (c.campaignDefinitionId !== undefined && !validId(c.campaignDefinitionId)) fail('Invalid campaign definition identity.');
  if (!isValidBackupApModuleState(typeof c.campaignDefinitionId === 'string' ? c.campaignDefinitionId : undefined, c.apModuleState)) fail('Invalid Adventure Path custom module state.');
  for (const field of ['activePartyIds','worldFlags','foreshadowingLedger','knownNpcs','completedSessions']) if (!Array.isArray(c[field])) fail('Missing campaign '+field);
  if (!record(c.factionReputation)) fail('Missing faction reputation');
  if(c.merchantPurchaseIds!==undefined&&!validMerchantPurchaseIds(c.merchantPurchaseIds))fail('Invalid merchant purchase receipts');
  const ids = new Set<string>();
  for (const pc of c.roster) {
    if (!record(pc) || !validId(pc.id) || ids.has(pc.id) || typeof pc.name !== 'string' || typeof pc.level !== 'number' || !record(pc.attributes) || !record(pc.skills) || !record(pc.saves)) fail('Invalid or duplicate character');
    ids.add(pc.id);
    for (const field of ['weapons','feats','spellcasters','focusSpells','consumables','equipment','sessionsPlayed','specials']) if (!Array.isArray(pc[field])) fail('Missing character '+field);
    for (const sc of pc.spellcasters as unknown[]) if (!record(sc) || !Array.isArray(sc.spells) || !record(sc.slotsMax) || !record(sc.slotsUsed)) fail('Invalid caster');
  }
  for (const id of c.activePartyIds as unknown[]) if (typeof id !== 'string' || !ids.has(id)) fail('Active party refers to unknown character');
  const sessionIds = new Set<string>();
  for (const session of c.sessions) {
    if (!record(session) || !validId(session.id) || sessionIds.has(session.id) || !record(session.nodes) || typeof session.startNodeId !== 'string' || !record(session.nodes[session.startNodeId])) fail('Invalid or duplicate session');
    sessionIds.add(session.id);
  }
  if (c.activeSessionId !== null && (typeof c.activeSessionId !== 'string' || !sessionIds.has(c.activeSessionId))) fail('Unknown active session');
  return c as unknown as CampaignState;
}
function progressKeys(store: CampaignSlotStore): Map<string, CampaignState['sessions'][number]> {
  return new Map(store.campaigns.flatMap(c => c.sessions.map(s => [sessionProgressKey(c.id,s.id),s] as const)));
}
function validateProgress(raw: unknown, session: CampaignState['sessions'][number]) {
  if (!record(raw) || typeof raw.currentNodeId !== 'string' || !session.nodes[raw.currentNodeId] || (raw.schemaVersion ?? 0) !== (session.schemaVersion ?? 0)) fail('Session progress is incompatible with its saved session.');
  for (const field of ['visitedNodes','visitedLeadIds','sessionFlags','noticedSeeds','adjudicationNotes','lootFound','convTranscript','askedOptionIds']) if (!Array.isArray(raw[field])) fail('Invalid expedition progress: '+field);
  for (const field of ['partyHp','partyFocus','consumablesUsedByPc','hotspotResults']) if (!record(raw[field])) fail('Invalid expedition progress: '+field);
}
function combatKey(key:string,session:CampaignState['sessions'][number],parent:unknown):{key:string;encounterId:string}|null{
  if(!record(parent)||typeof parent.currentNodeId!=='string')return null;
  const node=session.nodes[parent.currentNodeId];
  if(node?.type!=='combat')return null;
  return {key:combatProgressKey(key,node.id,session.schemaVersion),encounterId:node.encounter.id};
}
function validateCombatCheckpoint(value:unknown,expected:{key:string;encounterId:string}){
  if(!record(value)||typeof value.identity!=='string')fail('Invalid encounter checkpoint');
  const identity:unknown=JSON.parse(value.identity);
  if(!Array.isArray(identity)||identity[0]!==expected.key||identity[1]!==expected.encounterId)fail('Encounter checkpoint does not match its session node');
  decodeEncounterCheckpoint(JSON.stringify(value),value.identity);
}
export function buildDeviceBackup(store: CampaignSlotStore, storage: Storage = localStorage): string {
  const progress: Record<string, unknown> = {};
  for (const [key,session] of progressKeys(store)) {
    const legacy = key.startsWith(campaignProgressPrefix(LEGACY_SESSION_CAMPAIGN_ID)) ? legacySessionProgressKey(LEGACY_SESSION_CAMPAIGN_ID, session.id) : null;
    const raw = storage.getItem(key) ?? (legacy === null ? null : storage.getItem(legacy));
    if (raw) {
      const value: unknown = JSON.parse(raw);
      // Ignore only obsolete schema-version saves, which the app cannot resume either.
      if (record(value) && (value.schemaVersion ?? 0) !== (session.schemaVersion ?? 0)) continue;
      validateProgress(value,session); progress[key] = value;
      const owner=store.campaigns.find(c=>sessionProgressKey(c.id,session.id)===key)!;
      if(record(value)&&value.restCheckpoint!==undefined){const issue=restCheckpointIssue(value.restCheckpoint,owner,session);if(issue)fail(issue);}
      const node=session.nodes[(value as {currentNodeId:string}).currentNodeId];
      const child=challengeProgressKey(key,node);
      if(child){const raw=storage.getItem(child);if(raw!==null){const saved:unknown=JSON.parse(raw);if(!challengeCheckpointValid(node,saved,value as SavedSessionProgress))fail('Invalid challenge checkpoint: '+node.id);progress[child]=saved;}}
      const expected=combatKey(key,session,value);
      if(expected){
        const combat=storage.getItem(expected.key);
        if(combat!==null){const checkpoint:unknown=JSON.parse(combat);validateCombatCheckpoint(checkpoint,expected);progress[expected.key]=checkpoint;}
      }
    }
  }
  const cache = storage.getItem(RULE_CACHE_KEY);
  return JSON.stringify({format, exportedAt: new Date().toISOString(), store, progress, resolvedRules: cache ? JSON.parse(cache) : null},null,2);
}
export function parseDeviceBackup(raw: string) {
  if (raw.length > 50_000_000) fail('Backup exceeds the 50 MB import safety limit.');
  const b: unknown = JSON.parse(raw, (key, value) => {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') fail('Unsafe property in backup');
    return value;
  });
  if (!record(b) || b.format !== format || !record(b.store) || !Array.isArray(b.store.campaigns) || !record(b.progress)) fail('Expected a complete Wayfinder device backup.');
  const campaigns = b.store.campaigns.map(validateBackupCampaign);
  const ids = new Set(campaigns.map(c=>c.id));
  if (!campaigns.length || ids.size !== campaigns.length || typeof b.store.activeCampaignId !== 'string' || !ids.has(b.store.activeCampaignId)) fail('Invalid campaign slots');
  const store: CampaignSlotStore = {campaigns,activeCampaignId:b.store.activeCampaignId};
  const allowed = progressKeys(store);
  const combatAllowed=new Map<string,{key:string;encounterId:string}>();
  const challengeAllowed=new Map<string,{node:CampaignState['sessions'][number]['nodes'][string];parent:SavedSessionProgress}>();
  for(const [key,session] of allowed){
    const value=b.progress[key];
    if(value===undefined)continue;
    validateProgress(value,session);
    const owner=store.campaigns.find(c=>sessionProgressKey(c.id,session.id)===key)!;
    if(record(value)&&value.restCheckpoint!==undefined){const issue=restCheckpointIssue(value.restCheckpoint,owner,session);if(issue)fail(issue);}
    const node=session.nodes[(value as {currentNodeId:string}).currentNodeId];
    const child=challengeProgressKey(key,node);
    if(child)challengeAllowed.set(child,{node,parent:value as SavedSessionProgress});
    const expected=combatKey(key,session,value);
    if(expected)combatAllowed.set(expected.key,expected);
  }
  for(const [key,value] of Object.entries(b.progress)){
    if(allowed.has(key))continue;
    const challenge=challengeAllowed.get(key);
    if(challenge){if(!challengeCheckpointValid(challenge.node,value,challenge.parent))fail('Invalid challenge checkpoint: '+challenge.node.id);continue;}
    const expected=combatAllowed.get(key);
    if(!expected)fail('Unknown expedition progress key');
    validateCombatCheckpoint(value,expected);
  }
  if (b.resolvedRules !== null && (!record(b.resolvedRules) || !record(b.resolvedRules.spells) || !record(b.resolvedRules.feats))) fail('Invalid legacy rules cache');
  return {store,progress:b.progress,resolvedRules:b.resolvedRules};
}
/** Persist only known Wayfinder keys, rolling back on quota or write failure. */
export function restoreDeviceBackup(backup: ReturnType<typeof parseDeviceBackup>, storage: Storage = localStorage) {
  const before = new Map<string,string|null>();
  const changes = new Map<string,string|null>();
  for (const key of matchingStorageKeys(storage, key => key.startsWith(PROGRESS_PREFIX))) changes.set(key,null);
  changes.set(SLOT_KEY,JSON.stringify(backup.store));
  changes.set(LEGACY_KEY,null);
  changes.set(RULE_CACHE_KEY,backup.resolvedRules === null ? null : JSON.stringify(backup.resolvedRules));
  for (const [k,v] of Object.entries(backup.progress)) changes.set(k,JSON.stringify(v));
  for (const k of changes.keys()) before.set(k,storage.getItem(k));
  try {
    // Remove keys first, freeing quota for the replacement.
    for (const k of changes.keys()) storage.removeItem(k);
    for (const [k,v] of changes) if (v !== null) storage.setItem(k,v);
  } catch {
    for (const k of changes.keys()) storage.removeItem(k);
    for (const [k,v] of before) if (v !== null) storage.setItem(k,v);
    throw new Error('Backup could not fit in browser storage. Original data restored.');
  }
}
