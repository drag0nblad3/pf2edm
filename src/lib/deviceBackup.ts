import type { CampaignState } from '../types/pf2e';
export interface CampaignSlotStore { activeCampaignId: string; campaigns: CampaignState[] }
export const SLOT_KEY = 'wayfinder_chronicle_slots_v1';
export const LEGACY_KEY = 'wayfinder_chronicle_pf2e_v2';
export const PROGRESS_PREFIX = 'wayfinder_session_progress_v1:';
const RULE_CACHE_KEY = 'wayfinder_resolved_rules_cache_v1';
const format = 'wayfinder-device-backup-v1';
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const validId = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 200 && !v.includes(':');
function fail(message: string): never { throw new Error(message); }
export function validateBackupCampaign(c: unknown): CampaignState {
  if (!record(c) || !validId(c.id) || typeof c.campaignTitle !== 'string' || !Array.isArray(c.roster) || !Array.isArray(c.sessions)) fail('Invalid campaign identity or roster.');
  for (const field of ['activePartyIds','worldFlags','foreshadowingLedger','knownNpcs','completedSessions']) if (!Array.isArray(c[field])) fail('Missing campaign '+field);
  if (!record(c.factionReputation)) fail('Missing faction reputation');
  const ids = new Set<string>();
  for (const pc of c.roster) {
    if (!record(pc) || !validId(pc.id) || ids.has(pc.id) || typeof pc.name !== 'string' || typeof pc.level !== 'number' || !record(pc.attributes) || !record(pc.skills) || !record(pc.saves)) fail('Invalid or duplicate character');
    ids.add(pc.id);
    for (const field of ['weapons','feats','spellcasters','focusSpells','consumables','equipment','sessionsPlayed','specials']) if (!Array.isArray(pc[field])) fail('Missing character '+field);
    if(pc.inventory!==undefined){
      if(!Array.isArray(pc.inventory))fail('Invalid character inventory');
      const itemIds=new Set<string>();
      for(const item of pc.inventory){
        if(!record(item)||typeof item.id!=='string'||!item.id||itemIds.has(item.id)||typeof item.name!=='string'||typeof item.quantity!=='number'||!Number.isSafeInteger(item.quantity)||item.quantity<1||!['carried','stored'].includes(String(item.location)))fail('Invalid or duplicate inventory item');
        itemIds.add(item.id);
      }
      for(const item of pc.inventory){if(record(item)&&item.containerId!==undefined&&(typeof item.containerId!=='string'||item.containerId===item.id||!itemIds.has(item.containerId)))fail('Invalid inventory container reference');}
    }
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
  return new Map(store.campaigns.flatMap(c => c.sessions.map(s => [PROGRESS_PREFIX+c.id+':'+s.id,s] as const)));
}
function validateProgress(raw: unknown, session: CampaignState['sessions'][number]) {
  if (!record(raw) || typeof raw.currentNodeId !== 'string' || !session.nodes[raw.currentNodeId] || (raw.schemaVersion ?? 0) !== (session.schemaVersion ?? 0)) fail('Session progress is incompatible with its saved session.');
  for (const field of ['visitedNodes','visitedLeadIds','sessionFlags','noticedSeeds','adjudicationNotes','lootFound','convTranscript','askedOptionIds']) if (!Array.isArray(raw[field])) fail('Invalid expedition progress: '+field);
  for (const field of ['partyHp','partyFocus','consumablesUsedByPc','hotspotResults']) if (!record(raw[field])) fail('Invalid expedition progress: '+field);
}
export function buildDeviceBackup(store: CampaignSlotStore, storage: Storage = localStorage): string {
  const progress: Record<string, unknown> = {};
  for (const [key,session] of progressKeys(store)) {
    const raw = storage.getItem(key) ?? (key.startsWith(PROGRESS_PREFIX+'camp-starstone-echoes:') ? storage.getItem(PROGRESS_PREFIX+session.id) : null);
    if (raw) {
      const value: unknown = JSON.parse(raw);
      // Ignore only obsolete schema-version saves, which the app cannot resume either.
      if (record(value) && (value.schemaVersion ?? 0) !== (session.schemaVersion ?? 0)) continue;
      validateProgress(value,session); progress[key] = value;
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
  for (const [key,value] of Object.entries(b.progress)) {
    const session = allowed.get(key);
    if (!session) fail('Unknown expedition progress key');
    validateProgress(value,session);
  }
  if (b.resolvedRules !== null && (!record(b.resolvedRules) || !record(b.resolvedRules.spells) || !record(b.resolvedRules.feats))) fail('Invalid legacy rules cache');
  return {store,progress:b.progress,resolvedRules:b.resolvedRules};
}
/** Persist only known Wayfinder keys, rolling back on quota or write failure. */
export function restoreDeviceBackup(backup: ReturnType<typeof parseDeviceBackup>, storage: Storage = localStorage) {
  const before = new Map<string,string|null>();
  const changes = new Map<string,string|null>();
  for (let i=0;i<storage.length;i++) {
    const k=storage.key(i);
    if (k?.startsWith(PROGRESS_PREFIX)) changes.set(k,null);
  }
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
