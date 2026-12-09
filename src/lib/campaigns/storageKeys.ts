import type { CampaignState } from '../../types/pf2e';

export interface CampaignSlotStore { activeCampaignId: string; campaigns: CampaignState[] }

/** Stable browser storage namespace. Never change these values without a save migration. */
export const SLOT_KEY = 'wayfinder_chronicle_slots_v1';
export const LEGACY_KEY = 'wayfinder_chronicle_pf2e_v2';
export const SESSION_PROGRESS_PREFIX = 'wayfinder_session_progress_v1:';
export const LEGACY_SESSION_CAMPAIGN_ID = 'camp-starstone-echoes';

export function campaignProgressPrefix(campaignId: string): string {
  return `${SESSION_PROGRESS_PREFIX}${campaignId}:`;
}

export function sessionProgressKey(campaignId: string, sessionId: string): string {
  return campaignProgressPrefix(campaignId) + sessionId;
}

export function legacySessionProgressKey(campaignId: string, sessionId: string): string | null {
  return campaignId === LEGACY_SESSION_CAMPAIGN_ID ? SESSION_PROGRESS_PREFIX + sessionId : null;
}

export function readSessionProgressRaw(storage: Pick<Storage, 'getItem'>, campaignId: string, sessionId: string): string | null {
  const scoped = storage.getItem(sessionProgressKey(campaignId, sessionId));
  const legacy = legacySessionProgressKey(campaignId, sessionId);
  return scoped ?? (legacy === null ? null : storage.getItem(legacy));
}

export function combatProgressPrefix(parentKey: string): string {
  return parentKey + ':combat:';
}

export function combatProgressKey(parentKey: string, nodeId: string, schemaVersion?: number): string {
  return combatProgressPrefix(parentKey) + encodeURIComponent(nodeId) + ':v' + (schemaVersion ?? 0);
}

/** Collect first: deleting while enumerating Storage can skip adjacent keys. */
export function matchingStorageKeys(storage: Pick<Storage, 'length' | 'key'>, matches: (key: string) => boolean): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && matches(key)) keys.push(key);
  }
  return keys;
}

/** Persist the replacement before deleting the legacy save. */
export function persistCampaignStore(store: CampaignSlotStore, storage: Storage = localStorage): void {
  storage.setItem(SLOT_KEY, JSON.stringify(store));
  storage.removeItem(LEGACY_KEY);
}

export function clearCampaignScopedSessionStorage(campaignId: string, storage?: Storage): void {
  try {
    const source = storage ?? localStorage;
    const prefix = campaignProgressPrefix(campaignId);
    for (const key of matchingStorageKeys(source, key => key.startsWith(prefix))) source.removeItem(key);
  } catch {
    // Preserve the existing best-effort cleanup behavior.
  }
}

/** Exact child key for the parent's current challenge scene. */
export function challengeProgressKey(parentKey:string,node:{id:string;type:string}):string|null{
 const kind=node.type==='infiltration'?'infil':node.type==='influence'||node.type==='chase'?node.type:null;
 return kind?parentKey+':'+kind+':'+node.id:null;
}
