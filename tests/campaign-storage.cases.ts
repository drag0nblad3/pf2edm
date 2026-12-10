import './campaign-rest-autosave.cases';
import {buyExpeditionSupply,refundExpeditionSupply} from '../src/lib/campaigns/sessionCommerce';
import {merchantCatalog} from '../src/lib/merchantStock';
import {exactConsumableUse} from '../src/lib/campaigns/sessionConsumables';
import {encounterConsumableInstances} from '../src/lib/rules/integration/encounterSettlement';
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
 assert.equal(milestoneLevel(start),1);
 assert.equal(milestoneLevel(start,0),2);
 assert.equal(campaignLevelReady({...start,completedSessions:[record(0)]},{...pc,level:1,xp:0,pendingLevelUp:false}),true);
 assert.equal(campaignLevelReady(start,pc),false);
 const first={...start,completedSessions:[record(0),record(1)]};
 assert.equal(milestoneLevel(first),2);
 assert.equal(milestoneLevel(first,2),3);
 assert.equal(milestoneLevel(start,2),1);
 const second={...first,completedSessions:[record(0),record(1),record(2)]};
 assert.equal(campaignLevelReady(second,{...pc,xp:0,pendingLevelUp:false}),true);
 assert.equal(campaignLevelReady(second,{...pc,level:3}),false);
 const injured={...pc,currentHp:8,maxHp:20};
 const step=(c:import('../src/types/pf2e').CharacterSheet)=>({...c,level:c.level+1,maxHp:c.maxHp+5,currentHp:c.maxHp+5});
 assert.equal(advanceToCampaignMilestone(start,injured,20,step),injured);
 const advanced=advanceToCampaignMilestone(second,injured,20,step);
 assert.equal(advanced.level,3);
 assert.equal(advanced.currentHp,13);
 assert.equal(advanceToCampaignMilestone(second,injured,3,c=>c),injured);
}

import {sessionInventory,remainingConsumable,refundEligible,vaultConsumable,rewardCashGp,vaultRewardValue} from '../src/lib/campaigns/sessionInventory';
import {ABSALOM_OUTFITTER_CATALOG} from '../src/data/outfitterCatalog';
export function checkSessionInventory(){
 const supply=ABSALOM_OUTFITTER_CATALOG[0];
 const carried={...supply.template,id:'carried',quantity:1,usedThisSession:0};
 const bought={...carried,id:'bought'};
 const pc={id:'hero',consumables:[carried]};
 const drop={id:'found',name:supply.name+' x3',gpValue:30,description:'',assignedToPcId:pc.id};
 const inventory=sessionInventory(pc,[bought],[drop],[carried.name,carried.name,carried.name]);
 assert.deepEqual(inventory.map(row=>remainingConsumable(row.item).quantity),[0,0,2]);
 assert.equal(refundEligible(pc,[bought],[drop],[carried.name],bought.id),true);
 assert.equal(refundEligible(pc,[bought],[drop],[bought.id],bought.id),false);
 const receipt=exactConsumableUse(bought);
 assert.equal(refundEligible(pc,[bought],[drop],[receipt],bought.id),false);
 assert.deepEqual(sessionInventory(pc,[bought],[drop],[carried.name,receipt]).map(r=>remainingConsumable(r.item).quantity),[0,0,3]);
 assert.equal(refundEligible(pc,[bought],[drop],[exactConsumableUse({...bought,name:'different item'})],bought.id),true);
 assert.equal(vaultConsumable({...drop,originSession:1,quantity:2})?.quantity,2);
 const entry=[carried,bought];
 const exit=[carried,{...bought,usedThisSession:1}];
 const exact=encounterConsumableInstances(entry,exit,[bought.name]);
 assert.deepEqual(exact,[bought.id]);
 assert.equal(refundEligible(pc,[bought],[drop],exact!,bought.id),false);
 assert.deepEqual(encounterConsumableInstances(exit,exit,[]),[]);
 assert.equal(encounterConsumableInstances(entry,exit,[]),undefined);
 assert.equal(vaultConsumable({...drop,originSession:1,remainingQuantity:2})?.quantity,2);
 assert.equal(vaultConsumable({...drop,originSession:1,remainingQuantity:0}),null);
 const gold={...drop,id:'drop-old',name:'Pouch (12 gp)',gpValue:12};
 assert.equal(rewardCashGp(gold),12);
 assert.equal(vaultRewardValue(gold),null);
 assert.equal(vaultRewardValue({...gold,id:'hotspot-old'}),12);
 assert.equal(vaultRewardValue({...gold,gpValue:15,creditedGoldGp:12}),3);
 assert.equal(vaultRewardValue({...gold,equipmentSourceId:'gear:1'}),12);
 assert.equal(vaultRewardValue({...gold,name:'Decorative coin',creditedGoldGp:0}),12);
 assert.equal(rewardCashGp({...gold,name:'Purse (2.5 gp)'}),2.5);
}

export function checkExpeditionCommerce(){
 const offer=merchantCatalog().find(i=>i.kind==='supply')!;
 const pc={id:'hero',consumables:[]};
 const start={gold:offer.priceGp,purchases:{},loot:[]};
 const bought=buyExpeditionSupply(start,[offer],offer.id,[pc],pc.id,'purchase')!;
 assert.ok(bought);
 assert.equal(bought.gold,0);
 assert.equal(buyExpeditionSupply(bought,[offer],offer.id,[pc],pc.id,'another'),undefined);
 assert.equal(buyExpeditionSupply(start,[],offer.id,[pc],pc.id,'another'),undefined);
 assert.equal(buyExpeditionSupply(start,[offer],offer.id,[pc],'foreign','another'),undefined);
 const item=bought.purchases[pc.id][0];
 assert.equal(refundExpeditionSupply(bought,[pc],pc.id,item.id,[exactConsumableUse(item)]),undefined);
 const refunded=refundExpeditionSupply(bought,[pc],pc.id,item.id,[])!;
 assert.equal(refunded.gold,start.gold);
 assert.equal(refundExpeditionSupply(refunded,[pc],pc.id,item.id,[]),undefined);
}
checkExpeditionCommerce();

import {sessionResumeIssue} from '../src/lib/campaigns/sessionResume';
import type {SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';
import type {SessionModule,CharacterSheet} from '../src/types/pf2e';
const resumeModule={nodes:{start:{type:'exploration',id:'start'}}} as unknown as SessionModule;
const resumeParty=[{id:'one',maxHp:20,focusPointsMax:1}] as CharacterSheet[];
const checkpoint={currentNodeId:'start',visitedNodes:['start'],visitedLeadIds:[],sessionFlags:[],noticedSeeds:[],adjudicationNotes:[],consumablesUsedByPc:{},lootFound:[],partyHp:{one:12},partyFocus:{one:0},timeSegmentsUsed:0,hotspotResults:{},convTurnId:null,convTranscript:[],convCompleted:false,askedOptionIds:[]} as SavedSessionProgress;
assert.equal(sessionResumeIssue(checkpoint,resumeModule,resumeParty),undefined);
assert.equal(sessionResumeIssue({...checkpoint,partyIds:['one']},resumeModule,resumeParty),undefined);
assert.ok(sessionResumeIssue({...checkpoint,partyIds:['other']},resumeModule,resumeParty));
assert.ok(sessionResumeIssue({...checkpoint,partyHp:{one:21}},resumeModule,resumeParty));
assert.ok(sessionResumeIssue({...checkpoint,partyHp:{one:-1}},resumeModule,resumeParty));
assert.ok(sessionResumeIssue({...checkpoint,partyFocus:{one:2}},resumeModule,resumeParty));
assert.ok(sessionResumeIssue({...checkpoint,partyHeroPoints:{one:4}},resumeModule,resumeParty));
assert.ok(sessionResumeIssue({...checkpoint,goldPurseGp:-0.01},resumeModule,resumeParty));
assert.ok(sessionResumeIssue({...checkpoint,sessionFlags:null} as unknown as SavedSessionProgress,resumeModule,resumeParty));
assert.ok(sessionResumeIssue({...checkpoint,consumablesUsedByPc:{other:['supply']}},resumeModule,resumeParty));

import {challengeProgressKey} from '../src/lib/campaigns/storageKeys';
import {challengeCheckpointValid,challengeResumeIssue,challengeHeroPointsValid} from '../src/lib/campaigns/challengeCheckpoint';
import {offerInfiltrationReroll,settleInfiltrationCheck,type InfiltrationProgress} from '../src/lib/campaigns/infiltrationProgress';
import {buildDeviceBackup,parseDeviceBackup,restoreDeviceBackup} from '../src/lib/deviceBackup';
export function checkChallengeBackup(campaign:CampaignState){
 const slot={...campaign};
 const store={activeCampaignId:slot.id,campaigns:[slot]};
 const values=new Map<string,string>();
 const storage:Storage={get length(){return values.size;},key:i=>[...values.keys()][i]??null,getItem:k=>values.get(k)??null,setItem:(k,v)=>{values.set(k,v);},removeItem:k=>{values.delete(k);},clear:()=>values.clear()};
 const types=new Set<string>();
 for(const session of slot.sessions){
  for(const node of Object.values(session.nodes)){
   const parent=sessionProgressKey(slot.id,session.id),child=challengeProgressKey(parent,node);
   if(!child||types.has(node.type))continue;
   types.add(node.type);values.clear();
   const progress={...checkpoint,schemaVersion:session.schemaVersion,currentNodeId:node.id,visitedNodes:[node.id]};
   const common={logs:[],pendingReroll:null};
   const saved=node.type==='influence'?{...common,round:1,actedThisRound:[],selectedNpcId:node.npcs[0]?.id??'',pointsByNpc:{},discoveredNotes:{},heroPointsByPc:{one:1},finished:false}:node.type==='chase'?{...common,round:1,obstacleIndex:0,chasePoints:0,actedIds:[],heroPoints:{one:1},outcome:'active'}:{...common,vectorId:null,beat:1,awareness:0,infiltrationPoints:0,obstacleProgress:{},clearedObstacleIds:[],actedIds:[],flagsEarned:[],lootEarned:[],heroPoints:{one:1},outcome:'active'};
   assert.ok(challengeCheckpointValid(node,saved,progress));
   const heroKey=node.type==='influence'?'heroPointsByPc':'heroPoints';
   assert.equal(challengeCheckpointValid(node,{...saved,[heroKey]:{one:1,foreign:1}},progress),false);
   assert.equal(challengeCheckpointValid(node,{...saved,[heroKey]:{one:2}},progress),false);
   assert.equal(challengeCheckpointValid(node,{...saved,[heroKey]:{}},progress),false);
   assert.equal(challengeCheckpointValid(node,saved,{...progress,partyIds:['foreign']}),false);
   assert.equal(challengeCheckpointValid(node,saved,{...progress,partyHeroPoints:{one:0}}),false);
   assert.equal(challengeHeroPointsValid({one:0},['one'],{one:1}),true);
   if(node.type==='infiltration'){
    const obstacle=node.obstacles[0],approach=obstacle.approaches[0];
    const state:InfiltrationProgress={beat:1,awareness:node.maxAwareness-1,infiltrationPoints:0,obstacleProgress:{},clearedObstacleIds:[],actedIds:[],flagsEarned:[],lootEarned:[],outcome:'active'};
    assert.equal(offerInfiltrationReroll('failure',1,false),true);
    assert.equal(offerInfiltrationReroll('criticalFailure',1,true),false);
    assert.equal(offerInfiltrationReroll('failure',0,false),false);
    const held={...saved,...state,vectorId:node.entryVectors[0].id,heroPoints:{one:1},pendingReroll:{pcId:'one',obstacleId:obstacle.id,approachId:approach.id,label:approach.label,skill:approach.skill,dc:approach.dc,awarenessDeltaOnCrit:approach.awarenessDeltaOnCrit,originalDegree:'failure',originalTotal:approach.dc-1}};
    const resumed=JSON.parse(JSON.stringify(held));
    assert.equal(challengeCheckpointValid(node,resumed),true);
    assert.equal(challengeCheckpointValid(node,{...resumed,pendingReroll:{...resumed.pendingReroll,dc:999}}),false);
    assert.equal(challengeCheckpointValid(node,{...resumed,actedIds:['one']}),false);
    const kept=settleInfiltrationCheck(node,state,'one',['one'],obstacle.id,'failure');
    assert.equal(kept?.outcome,'blown');assert.equal(kept?.awareness,node.maxAwareness);
    const replacement=settleInfiltrationCheck(node,resumed,'one',['one'],obstacle.id,'success');
    assert.ok(replacement);assert.equal(replacement.awareness,state.awareness);
    assert.equal(replacement.flagsEarned.includes(node.blownCoverFlag),false);
    assert.equal(replacement.infiltrationPoints,1);
    const other=settleInfiltrationCheck(node,state,'one',['one','two'],obstacle.id,'success')!;
    assert.deepEqual(other.actedIds,['one']);
    assert.equal(settleInfiltrationCheck(node,other,'one',['one','two'],obstacle.id,'success'),undefined);
   }
   assert.equal(challengeResumeIssue(parent,node,storage),undefined);
   storage.setItem(child,'{');
   assert.match(challengeResumeIssue(parent,node,storage)??'',/Unreadable saved challenge/);
   storage.setItem(child,'{}');
   assert.match(challengeResumeIssue(parent,node,storage)??'',/Invalid saved challenge/);
   storage.setItem(parent,JSON.stringify(progress));storage.setItem(child,JSON.stringify(saved));
   assert.equal(challengeResumeIssue(parent,node,storage),undefined);
   storage.setItem(child,JSON.stringify({...saved,[heroKey]:{one:1,foreign:1}}));
   assert.match(challengeResumeIssue(parent,node,storage,progress)??'',/Invalid saved challenge/);
   assert.throws(()=>buildDeviceBackup(store,storage),/Invalid challenge checkpoint/);
   storage.setItem(child,JSON.stringify(saved));
   storage.setItem(parent+':chase:stale','{}');
   const backup=parseDeviceBackup(buildDeviceBackup(store,storage));
   assert.deepEqual(backup.progress[child],saved);
   assert.equal(backup.progress[parent+':chase:stale'],undefined);
   values.clear();restoreDeviceBackup(backup,storage);
   assert.deepEqual(JSON.parse(storage.getItem(child)!),saved);
   assert.throws(()=>parseDeviceBackup(JSON.stringify({format:'wayfinder-device-backup-v1',...backup,progress:{...backup.progress,[child]:{}}})),/Invalid challenge checkpoint/);
   assert.throws(()=>parseDeviceBackup(JSON.stringify({format:'wayfinder-device-backup-v1',...backup,progress:{[child]:saved}})),/Unknown expedition progress key/);
  }
 }
 assert.deepEqual([...types].sort(),['chase','infiltration','influence']);
}
