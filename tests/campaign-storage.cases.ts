import assert from 'node:assert/strict';
import { SLOT_KEY, LEGACY_KEY, SESSION_PROGRESS_PREFIX, campaignProgressPrefix, sessionProgressKey, legacySessionProgressKey, readSessionProgressRaw, combatProgressKey, matchingStorageKeys } from '../src/lib/campaigns/storageKeys';
import { PROGRESS_PREFIX, SLOT_KEY as backupSlotKey, LEGACY_KEY as backupLegacyKey } from '../src/lib/deviceBackup';
import { sessionProgressKey as sessionFacade } from '../src/lib/campaigns/sessionProgress';
import { clearCampaignScopedSessionStorage, persistCampaignStore } from '../src/lib/campaigns/storageKeys';

export function checkCampaignStorageKeys(): void {
  assert.equal(SLOT_KEY, 'wayfinder_chronicle_slots_v1');
  assert.equal(LEGACY_KEY, 'wayfinder_chronicle_pf2e_v2');
  assert.equal(SESSION_PROGRESS_PREFIX, 'wayfinder_session_progress_v1:');
  assert.equal(backupSlotKey, SLOT_KEY);
  assert.equal(backupLegacyKey, LEGACY_KEY);
  assert.equal(PROGRESS_PREFIX, SESSION_PROGRESS_PREFIX);
  assert.equal(sessionFacade, sessionProgressKey);
  const campaign = 'camp-starstone-echoes', session = 's1';
  const key = sessionProgressKey(campaign, session);
  const legacy = legacySessionProgressKey(campaign, session)!;
  const other = sessionProgressKey(campaign + '-clone', session);
  const checkpoint = combatProgressKey(key, 'node: /', 3);
  assert.equal(key, 'wayfinder_session_progress_v1:camp-starstone-echoes:s1');
  assert.equal(checkpoint, key + ':combat:node%3A%20%2F:v3');
  assert.equal(combatProgressKey(key, 'start'), key + ':combat:start:v0');
  assert.equal(legacySessionProgressKey('custom', session), null);
  const entries = new Map([[legacy, 'legacy'], [other, 'other'], [LEGACY_KEY, 'old-store']]);
  const storage: Storage = {
    get length() { return entries.size; },
    key: i => [...entries.keys()][i] ?? null,
    getItem: k => entries.get(k) ?? null,
    setItem: (k, v) => { entries.set(k, v); },
    removeItem: k => { entries.delete(k); },
    clear: () => entries.clear(),
  };
  assert.equal(readSessionProgressRaw(storage, campaign, session), 'legacy');
  assert.equal(readSessionProgressRaw(storage, 'custom', session), null);
  storage.setItem(key, '');
  assert.equal(readSessionProgressRaw(storage, campaign, session), '');
  storage.setItem(key, 'scoped');
  storage.setItem(checkpoint, 'checkpoint');
  assert.equal(readSessionProgressRaw(storage, campaign, session), 'scoped');
  assert.deepEqual(matchingStorageKeys(storage, k => k.startsWith(campaignProgressPrefix(campaign))), [key, checkpoint]);
  clearCampaignScopedSessionStorage(campaign, storage);
  assert.equal(storage.getItem(key), null);
  assert.equal(storage.getItem(checkpoint), null);
  assert.equal(storage.getItem(other), 'other');
  assert.equal(storage.getItem(legacy), 'legacy');
  const store = { activeCampaignId: campaign, campaigns: [] };
  const failing = { ...storage, setItem: () => { throw Error('quota'); } };
  assert.throws(() => persistCampaignStore(store, failing), /quota/);
  assert.equal(storage.getItem(LEGACY_KEY), 'old-store');
  persistCampaignStore(store, storage);
  assert.deepEqual(JSON.parse(storage.getItem(SLOT_KEY)!), store);
  assert.equal(storage.getItem(LEGACY_KEY), null);
}

import type {CampaignState,CompletedSessionRecord} from '../src/types/pf2e';
import {milestoneLevel,campaignLevelReady,usesMilestoneAdvancement,advanceToCampaignMilestone} from '../src/lib/campaigns/milestoneAdvancement';
export function checkCampaignMilestones(original:CampaignState,custom:CampaignState){
 assert.equal(usesMilestoneAdvancement(original),true);
 assert.equal(usesMilestoneAdvancement(custom),false);
 const pc={...original.roster[0],level:2,xp:99999,pendingLevelUp:true};
 const start={...original,completedSessions:[]};
 const record=(sessionNumber:number)=>({sessionNumber} as CompletedSessionRecord);
 assert.equal(milestoneLevel(start),2);
 assert.equal(campaignLevelReady(start,pc),false);
 const first={...start,completedSessions:[record(1)]};
 assert.equal(milestoneLevel(first),2);
 assert.equal(milestoneLevel(first,2),3);
 assert.equal(milestoneLevel(start,2),2);
 const second={...first,completedSessions:[record(1),record(2)]};
 assert.equal(campaignLevelReady(second,{...pc,xp:0,pendingLevelUp:false}),true);
 assert.equal(campaignLevelReady(second,{...pc,level:3}),false);
 const injured={...pc,currentHp:8,maxHp:20};
 const step=(c:typeof injured)=>({...c,level:c.level+1,maxHp:c.maxHp+5,currentHp:c.maxHp+5});
 assert.equal(advanceToCampaignMilestone(start,injured,20,step),injured);
 const advanced=advanceToCampaignMilestone(second,injured,20,step);
 assert.equal(advanced.level,3);
 assert.equal(advanced.currentHp,13);
 assert.equal(advanceToCampaignMilestone(second,injured,3,c=>c),injured);
}
