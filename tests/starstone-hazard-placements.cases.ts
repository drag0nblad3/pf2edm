import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import archive from '../src/data/compendium/source-databases/hazards-001.json';
import {withStarstoneHazards,STARSTONE_SIMPLE_HAZARD_BINDINGS} from '../src/data/campaigns/starstone/hazardPlacements';

const campaign=createCampaignState();
const sessions=campaign.sessions;
const seen=new Set<string>();
const expected=[2,6,8,14,18,22];
const actual:number[]=[];
const sourceRecords=archive.records as Record<string,{name:string;system:{details:{level:{value:number};isComplex:boolean}}}>;
for(const session of sessions){
  for(const node of Object.values(session.nodes)){
    if(node.type!=='exploration'||!node.hazardPlacements?.length)continue;
    actual.push(session.sessionNumber);
    assert.ok(session.nodes[node.nextNodeId], 'hazards cannot replace progression');
    for(const h of node.hazardPlacements){
      assert.ok(!seen.has(h.id));seen.add(h.id);
      const source=sourceRecords[h.sourceId];
      assert.ok(source,h.sourceId);
      assert.equal(h.name,source.name);
      assert.equal(h.level,source.system.details.level.value);
      assert.equal(h.complex,source.system.details.isComplex);
      assert.equal(h.resolution,'manual');
      assert.ok(h.location&&h.gmGuidance);
    }
    assert.deepEqual(withStarstoneHazards(node).hazardPlacements,node.hazardPlacements);
    assert.equal(withStarstoneHazards({...node,id:'unrelated-custom-node',hazardPlacements:undefined}).hazardPlacements,undefined);
  }
}
assert.deepEqual(actual.sort((a,b)=>a-b),expected);
assert.equal(seen.size,6);
console.log('Starstone: six source-backed standalone manual hazard placements verified');

import {readHazardCheckEvidence,resolveHazardCheck} from '../src/lib/rules/exploration/hazardChecks';
const spearId='hazards:vlMuFskctUvjJe8X',pitId='hazards:OekigjNLNp9XENjx';
const spear=readHazardCheckEvidence(sourceRecords[spearId],spearId)!;
const pit=readHazardCheckEvidence(sourceRecords[pitId],pitId)!;
assert.equal(readHazardCheckEvidence(sourceRecords[spearId],pitId),undefined);
assert.deepEqual([spear.initialDetection?.statistic,spear.initialDetection?.dc,spear.initialDetection?.minimumRank],['perception',20,2]);
assert.deepEqual(spear.disable.map(c=>[c.statistic,c.dc,c.minimumRank]),[['thievery',18,2]]);
assert.equal(spear.additionalDetection.length,0);
assert.deepEqual([pit.initialDetection?.dc,pit.initialDetection?.minimumRank],[20,2]);
assert.deepEqual(pit.additionalDetection.map(c=>[c.statistic,c.dc,c.minimumRank]),[['perception',22,4]]);
assert.deepEqual(pit.disable.map(c=>[c.statistic,c.dc,c.minimumRank]),[['thievery',18,2],['thievery',22,2],['athletics',22,0]]);
assert.match(pit.disable[0].clause,/each water spout/);
assert.match(pit.disable[1].clause,/open the trapdoor/);
assert.match(pit.disable[2].clause,/Force Open/);
const scout={id:'scout',currentHp:10,statistic:'perception' as const,modifier:8,rank:2 as const};
const never=()=>{throw Error('Ineligible hazard check consumed a die');};
assert.equal(resolveHazardCheck(spear.initialDetection!,scout,true,()=>12)?.degree,'success');
assert.equal(resolveHazardCheck(spear.initialDetection!,scout,true,()=>1)?.degree,'criticalFailure');
assert.equal(resolveHazardCheck(spear.initialDetection!,{...scout,rank:0},true,never),undefined);
assert.equal(resolveHazardCheck(pit.additionalDetection[0],scout,true,never),undefined);
assert.equal(resolveHazardCheck(pit.additionalDetection[0],{...scout,rank:4},true,()=>14)?.degree,'success');
assert.equal(resolveHazardCheck(spear.initialDetection!,scout,false,never),undefined);
assert.equal(resolveHazardCheck(spear.initialDetection!,{...scout,currentHp:0},true,never),undefined);
assert.equal(resolveHazardCheck(spear.disable[0],scout,true,never),undefined);
const thief={...scout,statistic:'thievery' as const,modifier:9};
assert.equal(resolveHazardCheck(spear.disable[0],thief,true,()=>9)?.degree,'success');
assert.equal(resolveHazardCheck(pit.disable[1],thief,true,()=>9)?.degree,'failure');
assert.equal(resolveHazardCheck(pit.disable[0],thief,true,()=>1)?.degree,'criticalFailure');
assert.ok(spear.unresolved.length&&pit.unresolved.length);
console.log('Published hazard check evidence: exact identities, detection ranks, distinct disable clauses and native check outcomes; no execution promotion');

import {bindSimpleStrikeHazard,initialSimpleHazardState,detectSimpleHazard,disableSimpleHazard,reserveSimpleHazardTrigger,restoreSimpleHazardState} from '../src/lib/rules/exploration/hazardState';
const spearPlacement=sessions.flatMap(s=>Object.values(s.nodes)).flatMap(n=>n.type==='exploration'?n.hazardPlacements??[]:[]).find(h=>h.sourceId===spearId)!;
const pitPlacement=sessions.flatMap(s=>Object.values(s.nodes)).flatMap(n=>n.type==='exploration'?n.hazardPlacements??[]:[]).find(h=>h.sourceId===pitId)!;
const binding=STARSTONE_SIMPLE_HAZARD_BINDINGS[spearPlacement.id];
assert.ok(binding);
const bound=bindSimpleStrikeHazard(spearPlacement,sourceRecords[spearId],binding)!;
assert.deepEqual(bound.strike,{sourceId:binding.strikeItemId,triggerId:binding.triggerItemId,bonus:14,formula:'2d6+6',damageType:'piercing'});
assert.equal(bindSimpleStrikeHazard(pitPlacement,sourceRecords[pitId],binding),undefined);
assert.equal(bindSimpleStrikeHazard(spearPlacement,sourceRecords[spearId],{...binding,triggerDescription:'Changed'}),undefined);
const hidden=initialSimpleHazardState(bound);
assert.equal(disableSimpleHazard(bound,hidden,thief,true,'disable-1',never),undefined);
assert.equal(detectSimpleHazard(bound,hidden,scout,true,()=>2)?.state.phase,'hidden');
const discovered=detectSimpleHazard(bound,hidden,scout,true,()=>12)!.state;
assert.equal(discovered.phase,'discovered');
assert.equal(detectSimpleHazard(bound,discovered,scout,true,never),undefined);
const disabled=disableSimpleHazard(bound,discovered,thief,true,'disable-1',()=>9)!.state;
assert.equal(disabled.phase,'disabled');
assert.equal(reserveSimpleHazardTrigger(bound,disabled,scout.id,'entry-1',true),undefined);
assert.equal(disableSimpleHazard(bound,discovered,thief,true,'disable-2',()=>2)?.state.phase,'discovered');
const pending=disableSimpleHazard(bound,discovered,thief,true,'disable-3',()=>1)!.state;
assert.equal(pending.phase,'trigger-pending');
assert.deepEqual(pending,{...hidden,phase:'trigger-pending',targetId:thief.id,transactionId:'disable-3'});
const restored=restoreSimpleHazardState(bound,JSON.parse(JSON.stringify(pending)))!;
assert.deepEqual(restored,pending);
assert.equal(reserveSimpleHazardTrigger(bound,restored,scout.id,'entry-2',true),undefined);
assert.equal(disableSimpleHazard(bound,restored,thief,true,'disable-4',never),undefined);
assert.equal(restoreSimpleHazardState(bound,{...pending,sourceId:pitId}),undefined);
assert.equal(restoreSimpleHazardState(bound,{...pending,transactionId:''}),undefined);
assert.equal(reserveSimpleHazardTrigger(bound,hidden,scout.id,'entry-1',false),undefined);
assert.equal(reserveSimpleHazardTrigger(bound,hidden,scout.id,'entry-1',true)?.phase,'trigger-pending');
console.log('Simple published hazard: exact Strike binding, detection/disable transitions and serializable one-use trigger reservation');

import {saveSessionProgress,loadSessionProgress,type SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';
const hazardSession=sessions.find(s=>Object.values(s.nodes).some(n=>n.type==='exploration'&&n.hazardPlacements?.some(h=>h.id===spearPlacement.id)))!;
const hazardNode=Object.values(hazardSession.nodes).find(n=>n.type==='exploration'&&n.hazardPlacements?.some(h=>h.id===spearPlacement.id))!;
const storageMap=new Map<string,string>();
const storage={get length(){return storageMap.size;},key:(i:number)=>[...storageMap.keys()][i]??null,getItem:(k:string)=>storageMap.get(k)??null,setItem:(k:string,v:string)=>{storageMap.set(k,v);},removeItem:(k:string)=>{storageMap.delete(k);}};
const progress={schemaVersion:hazardSession.schemaVersion,currentNodeId:hazardNode.id,simpleHazardStates:{[spearPlacement.id]:pending}} as SavedSessionProgress;
saveSessionProgress('hazard-save-a',hazardSession,progress,storage);
const loaded=loadSessionProgress('hazard-save-a',hazardSession,storage)!;
assert.deepEqual(restoreSimpleHazardState(bound,loaded.simpleHazardStates?.[spearPlacement.id]),pending);
assert.equal(loadSessionProgress('hazard-save-b',hazardSession,storage),null);
assert.equal(reserveSimpleHazardTrigger(bound,restoreSimpleHazardState(bound,loaded.simpleHazardStates?.[spearPlacement.id])!,scout.id,'duplicate',true),undefined);
console.log('Simple hazard pending transaction survives session save/load and stays isolated by campaign');

import {settleReservedHazardStrike,type HazardSettlementState} from '../src/lib/rules/exploration/hazardSettlement';
import type {Combatant} from '../src/types/pf2e';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
const victim={id:thief.id,name:'Victim',side:'pc',currentHp:40,maxHp:40,tempHp:3,actionsRemaining:3,reactionAvailable:false,conditions:[],initiative:15,defeated:false,resistances:[{type:'piercing',value:2}]} as unknown as Combatant;
const snap:RuleSnapshot<HazardSettlementState>={revision:0,state:{hazard:pending,combatants:[victim]},receipts:[]};
const authority=()=>({targetId:victim.id,effectiveAc:20,turnOwnerId:victim.id,ordinarySettlementAuthorized:true as const});
const noRandom={next:()=>{throw Error('Invalid or repeated settlement rolled');}};
assert.equal(settleReservedHazardStrike(snap,bound,1,authority,noRandom),undefined);
assert.equal(settleReservedHazardStrike(snap,bound,0,()=>undefined,noRandom),undefined);
assert.equal(settleReservedHazardStrike(snap,bound,0,()=>({...authority(),targetId:'other'}),noRandom),undefined);
const tape=[0.5,0.5,0.5];let draws=0;
const settled=settleReservedHazardStrike(snap,bound,0,authority,{next:()=>tape[draws++]})!;
assert.equal(draws,3); // 11 to hit, two d6 results of 4, plus 6
assert.equal(settled.snapshot.state.hazard.phase,'spent');
assert.equal(settled.snapshot.state.combatants[0].currentHp,31); // 14 minus resistance 2 and temp HP 3
assert.equal(settled.snapshot.state.combatants[0].tempHp,0);
assert.equal(snap.state.combatants[0].currentHp,40);
assert.deepEqual(settled.receipt.randomDraws,tape);
assert.equal(settled.receipt.events[0].data.degree,'success');
const replay=settleReservedHazardStrike(JSON.parse(JSON.stringify(settled.snapshot)),bound,0,()=>{throw Error('Replayed authority');},noRandom)!;
assert.deepEqual(replay.receipt,settled.receipt);
assert.equal(replay.snapshot.state.combatants[0].currentHp,31);
const miss=settleReservedHazardStrike(snap,bound,0,authority,{next:()=>0})!;
assert.equal(miss.snapshot.state.hazard.phase,'spent');
assert.equal(miss.snapshot.state.combatants[0].currentHp,40);
assert.equal(miss.receipt.randomDraws?.length,1);
const critical=settleReservedHazardStrike(snap,bound,0,authority,{next:()=>0.95})!;
assert.equal(critical.receipt.events[0].data.degree,'criticalSuccess');
assert.equal(critical.receipt.events[1].data.raw,36);
assert.equal(critical.snapshot.state.combatants[0].currentHp,9);
const immuneSnap={...snap,state:{...snap.state,combatants:[{...victim,immunities:['piercing']}]}};
assert.equal(settleReservedHazardStrike(immuneSnap,bound,0,authority,{next:()=>0.5})!.snapshot.state.combatants[0].currentHp,40);
console.log('Reserved hazard Strike: native check/damage, resistance, temporary HP, critical/miss, one atomic receipt, no reroll after reload');

import {hazardPerceptionRank} from '../src/lib/rules/exploration/hazardChecks';
assert.equal(hazardPerceptionRank({source:'builder',className:'Wizard',level:1}),2);
assert.equal(hazardPerceptionRank({source:'iconic',className:'Rogue',level:3}),4);
assert.equal(hazardPerceptionRank({source:'builder',className:'Cleric',level:5}),4);
assert.equal(hazardPerceptionRank({source:'builder',className:'Unknown class',level:1}),undefined);
assert.equal(hazardPerceptionRank({source:'builder',className:'Rogue',level:15}),undefined);
assert.equal(hazardPerceptionRank({source:'pathbuilder',className:'Rogue',level:3}),undefined);
const blueprint={rawBuild:{class:'Wizard',proficiencies:{perception:4}},sourceLevel:11};
assert.equal(hazardPerceptionRank({source:'pathbuilder',className:'Wizard',level:11,pathbuilderBlueprint:blueprint}),4);
assert.equal(hazardPerceptionRank({source:'pathbuilder',className:'Wizard',level:3,pathbuilderBlueprint:blueprint}),2);
assert.equal(hazardPerceptionRank({source:'pathbuilder',className:'Rogue',level:3,pathbuilderBlueprint:blueprint}),undefined);
assert.equal(hazardPerceptionRank({source:'pathbuilder',className:'Wizard',level:11,pathbuilderBlueprint:{...blueprint,rawBuild:{class:'Wizard',proficiencies:{perception:3}}}}),undefined);
console.log('Low-level hazard eligibility: source class rank and explicit Pathbuilder rank, not inferred from modifier');

import {hazardSearchChoices,attemptHazardSearch} from '../src/lib/campaigns/hazardSearch';
import type {CharacterSheet,ExplorationScene} from '../src/types/pf2e';
const searcher={id:'searcher',name:'Searcher',source:'builder',className:'Wizard',level:1,currentHp:12,perception:8,explorationActivity:'Search'} as CharacterSheet;
const searchScene=hazardNode as ExplorationScene;
const emptySearch={states:{},flags:[]};
const choice=hazardSearchChoices(searchScene,emptySearch,[searcher],{})!;
assert.equal(choice.label,'Search the side office threshold');
assert.equal('discoveredName' in choice,false);
assert.equal(choice.actors.length,1);
assert.equal(hazardSearchChoices(searchScene,emptySearch,[{...searcher,explorationActivity:'Defend'}],{})?.actors.length,0);
assert.equal(attemptHazardSearch(searchScene,emptySearch,[{...searcher,currentHp:0}],{},searcher.id,never),undefined);
assert.equal(attemptHazardSearch(searchScene,emptySearch,[searcher],{},'other',never),undefined);
assert.equal(attemptHazardSearch({...searchScene,id:'foreign'},emptySearch,[searcher],{},searcher.id,never),undefined);
const failedSearch=attemptHazardSearch(searchScene,emptySearch,[searcher],{},searcher.id,()=>2)!;
assert.equal(failedSearch.discovered,false);assert.equal(failedSearch.minutes,10);
const failedState={states:{[spearPlacement.id]:failedSearch.state},flags:[failedSearch.flag]};
assert.equal(attemptHazardSearch(searchScene,failedState,[searcher],{},searcher.id,never),undefined);
const secondSearcher={...searcher,id:'second'};
const successfulSearch=attemptHazardSearch(searchScene,failedState,[secondSearcher],{},secondSearcher.id,()=>12)!;
assert.equal(successfulSearch.discovered,true);
const foundState={states:{[spearPlacement.id]:successfulSearch.state},flags:[failedSearch.flag,successfulSearch.flag]};
assert.equal(hazardSearchChoices(searchScene,foundState,[searcher],{})?.discoveredName,'Spear Launcher');
assert.equal(attemptHazardSearch(searchScene,foundState,[searcher],{},searcher.id,never),undefined);
console.log('Campaign side-area Search: secret discovery, current HP/activity/rank gates, persisted attempt and no forced entry');

import {hazardToolkitAvailability,prepareHazardDisable,attemptCampaignHazardDisable} from '../src/lib/campaigns/hazardSearch';
const disabler={...searcher,equipment:["Thieves' Toolkit"],skills:{thievery:{modifier:9,profRank:2}}} as CharacterSheet;
const ready={accessAndToolkitReady:true,triggerSettlementReady:true};
assert.equal(hazardToolkitAvailability(disabler),'ordinary');
assert.equal(hazardToolkitAvailability({equipment:["Thieves' Toolkit (Replacement Picks)"]}),'missing');
assert.equal(hazardToolkitAvailability({equipment:["Thieves' Toolkit (Infiltrator Picks)"]}),'missing');
assert.equal(hazardToolkitAvailability({equipment:["Thieves' Toolkit (Infiltrator)"]}),'infiltrator-unbound');
assert.equal(hazardToolkitAvailability({equipment:["Fake Thieves' Toolkit"]}),'missing');
assert.equal(prepareHazardDisable(searchScene,emptySearch,disabler,{},ready),undefined);
assert.equal(attemptCampaignHazardDisable(searchScene,foundState,disabler,{}, {...ready,triggerSettlementReady:false},'check-1',never),undefined);
assert.equal(attemptCampaignHazardDisable(searchScene,foundState,disabler,{}, {...ready,accessAndToolkitReady:false},'check-1',never),undefined);
assert.equal(attemptCampaignHazardDisable(searchScene,foundState,{...disabler,equipment:[]},{},ready,'check-1',never),undefined);
assert.equal(attemptCampaignHazardDisable(searchScene,foundState,{...disabler,currentHp:0},{},ready,'check-1',never),undefined);
assert.equal(attemptCampaignHazardDisable(searchScene,foundState,{...disabler,skills:{...disabler.skills,thievery:{modifier:99,profRank:0}}},{},ready,'check-1',never),undefined);
const disableSuccess=attemptCampaignHazardDisable(searchScene,foundState,disabler,{},ready,'check-1',()=>9)!;
assert.equal(disableSuccess.state.phase,'disabled');assert.equal(disableSuccess.minutes,0.1);
assert.equal(attemptCampaignHazardDisable(searchScene,foundState,disabler,{},ready,'check-2',()=>2)?.state.phase,'discovered');
const criticalDisable=attemptCampaignHazardDisable(searchScene,foundState,disabler,{},ready,'check-3',()=>1)!;
assert.deepEqual(criticalDisable.state,{placementId:spearPlacement.id,sourceId:spearId,phase:'trigger-pending',targetId:disabler.id,transactionId:'check-3'});
console.log('Campaign Disable a Device preparation: exact tools, rank, access and critical-failure authority, no unsupported UI admission');

import {projectHazardCheckpoint} from '../src/lib/campaigns/hazardCheckpoint';
// A miss is natively settled without changing the actor. The session adapter
// publishes the spent checkpoint and receipt in the same payload, no reroll.
const checkpointProgress={...progress,partyHp:{[victim.id]:40},partyConditions:{[victim.id]:[]}};
const cleanSnap={...snap,state:{...snap.state,combatants:[{...victim,tempHp:0}]}};
const cleanMiss=settleReservedHazardStrike(cleanSnap,bound,0,authority,{next:()=>0})!;
const published=projectHazardCheckpoint(checkpointProgress,bound,cleanSnap,cleanMiss)!;
assert.equal(published.status,'applied');
assert.equal(published.progress.simpleHazardStates?.[spearPlacement.id].phase,'spent');
assert.deepEqual(published.progress.simpleHazardReceipts?.[spearPlacement.id],cleanMiss.receipt);
assert.equal(published.progress.partyHp[victim.id],40);
assert.equal(checkpointProgress.simpleHazardStates?.[spearPlacement.id].phase,'trigger-pending');
const reloaded=JSON.parse(JSON.stringify(published.progress)) as SavedSessionProgress;
assert.equal(projectHazardCheckpoint(reloaded,bound,cleanSnap,cleanMiss)?.status,'replayed');
assert.equal(projectHazardCheckpoint({...checkpointProgress,partyHp:{[victim.id]:39}},bound,cleanSnap,cleanMiss),undefined);
assert.equal(projectHazardCheckpoint(checkpointProgress,bound,snap,settled),undefined); // unknown legacy positive pool cannot be debited
assert.equal(projectHazardCheckpoint(checkpointProgress,bound,cleanSnap,{...cleanMiss,receipt:{...cleanMiss.receipt,request:{...cleanMiss.receipt.request,targetIds:['other']}}}),undefined);
assert.equal(projectHazardCheckpoint(reloaded,bound,snap,critical),undefined);
saveSessionProgress('hazard-checkpoint',hazardSession,published.progress,storage);
assert.deepEqual(loadSessionProgress('hazard-checkpoint',hazardSession,storage)?.simpleHazardReceipts?.[spearPlacement.id],cleanMiss.receipt);
// A miss receipt cannot authorize an arbitrary HP update.
const forged={...cleanMiss,snapshot:{...cleanMiss.snapshot,state:{...cleanMiss.snapshot.state,combatants:[{...victim,tempHp:0,currentHp:35}]}}};
assert.equal(projectHazardCheckpoint(checkpointProgress,bound,cleanSnap,forged),undefined);
// Exercise a real native hit with no temporary HP debit.
const plainSnap={...snap,state:{...snap.state,combatants:[{...victim,tempHp:0}]}};
const plainHit=settleReservedHazardStrike(plainSnap,bound,0,authority,{next:()=>0.5})!;
assert.equal(plainHit.snapshot.state.combatants[0].currentHp,28);
// Some native combatants have additional state changes even on a normal hit;
// those must fail closed rather than lose data. The native receipt always
// authorizes only the exact HP delta, never a forged one.
const projectedHit=projectHazardCheckpoint(checkpointProgress,bound,plainSnap,plainHit);
if(projectedHit)assert.equal(projectedHit.progress.partyHp[victim.id],28);
assert.equal(projectHazardCheckpoint(checkpointProgress,bound,plainSnap,{...plainHit,snapshot:{...plainHit.snapshot,state:{...plainHit.snapshot.state,combatants:[{...plainHit.snapshot.state.combatants[0],currentHp:0}]}}}),undefined);
console.log('Campaign hazard checkpoint: atomic payload and receipt, stale/replay protection and fail-closed unsupported vitality');

import {sessionHazardProgress} from '../src/lib/campaigns/hazardSearch';
assert.deepEqual(sessionHazardProgress(reloaded).simpleHazardReceipts,published.progress.simpleHazardReceipts);
assert.deepEqual(sessionHazardProgress(reloaded).simpleHazardStates,published.progress.simpleHazardStates);
assert.deepEqual(sessionHazardProgress(null),{simpleHazardStates:{},simpleHazardReceipts:{}});
console.log('Session hazard autosave hydration preserves native receipts and placement state; fresh sessions start empty');

import {activeSessionTemporaryHp,selectSessionTemporaryHp,removeSessionTemporaryHp,projectSessionTemporaryHp,type SessionTemporaryHp} from '../src/lib/rules/integration/sessionTemporaryHp';
const pool:SessionTemporaryHp={source:'grant:one',amount:3,duration:{kind:'elapsed',expiresAtSeconds:120}};
const replacement:SessionTemporaryHp={source:'grant:two',amount:2,duration:{kind:'elapsed',expiresAtSeconds:60}};
assert.deepEqual(activeSessionTemporaryHp(pool,119),pool);
assert.equal(activeSessionTemporaryHp(pool,120),undefined);
assert.deepEqual(selectSessionTemporaryHp(pool,replacement,0,false),pool);
assert.deepEqual(selectSessionTemporaryHp(pool,replacement,0,true),replacement);
assert.equal(activeSessionTemporaryHp(selectSessionTemporaryHp(pool,replacement,0,true),60),undefined);
assert.deepEqual(removeSessionTemporaryHp(replacement,pool.source),replacement);
assert.equal(removeSessionTemporaryHp(replacement,replacement.source),undefined);
assert.throws(()=>activeSessionTemporaryHp({...pool,amount:-1},0));
assert.throws(()=>selectSessionTemporaryHp(pool,replacement,60,true));
const ownedVictim={...victim,temporaryHpSource:pool.source,rageTempHp:false};
const partialVictim={...ownedVictim,tempHp:2};
assert.deepEqual(projectSessionTemporaryHp(pool,ownedVictim,partialVictim,1,0),{pool:{...pool,amount:2}});
assert.equal(projectSessionTemporaryHp(pool,ownedVictim,partialVictim,2,0),undefined);
assert.equal(projectSessionTemporaryHp(pool,ownedVictim,partialVictim,1,120),undefined);
assert.equal(projectSessionTemporaryHp(undefined,ownedVictim,partialVictim,1,0),undefined);
assert.equal(projectSessionTemporaryHp(pool,{...ownedVictim,temporaryHpSource:'wrong'},partialVictim,1,0),undefined);
assert.deepEqual(projectSessionTemporaryHp(pool,ownedVictim,{...ownedVictim,tempHp:0,temporaryHpSource:undefined},12,0),{pool:undefined});
const ownedSnap={...snap,state:{...snap.state,combatants:[ownedVictim]}};
const ownedHit=settleReservedHazardStrike(ownedSnap,bound,0,authority,{next:()=>0.5})!;
assert.equal(ownedHit.snapshot.state.combatants[0].currentHp,31);
assert.equal(ownedHit.snapshot.state.combatants[0].tempHp,0);
const poolSave={...checkpointProgress,partyTemporaryHp:{[victim.id]:pool}};
assert.equal(projectHazardCheckpoint(poolSave,bound,ownedSnap,ownedHit),undefined);
assert.equal(projectHazardCheckpoint(poolSave,bound,ownedSnap,ownedHit,120),undefined);
const ownedProjection=projectHazardCheckpoint(poolSave,bound,ownedSnap,ownedHit,0);
if(ownedProjection){assert.equal(ownedProjection.progress.partyHp[victim.id],31);assert.deepEqual(ownedProjection.progress.partyTemporaryHp,{});}
saveSessionProgress('hazard-pool-save',hazardSession,poolSave,storage);
assert.deepEqual(loadSessionProgress('hazard-pool-save',hazardSession,storage)?.partyTemporaryHp?.[victim.id],pool);
console.log('Source-owned session temporary HP: elapsed expiry, replacement, exact native debit and persistence');
