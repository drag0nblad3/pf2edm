import {simulateHazard} from '../scripts/campaign-sim/hazards';
import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {areaApproachChoices,planAreaApproach} from '../src/lib/campaigns/publishedAreaCampaign';
import {explorationCheckpointIssue} from '../src/lib/campaigns/explorationAttempts';
import {hazardDetectionArea} from '../src/lib/campaigns/hazardSearch';
import type {SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';
import type {CharacterSheet,ExplorationScene} from '../src/types/pf2e';
import {newRestClock} from '../src/lib/restTracking';
const campaign=createCampaignState(),template=campaign.roster[0];
const makeParty=(level:number)=>['a','b','c'].map(id=>({...template,id:'area-'+id,level,ancestry:'Human',heritage:'Versatile Human',currentHp:100,maxHp:100,tempHp:0,companions:[],persistentConditions:[],explorationActivity:'Search',saves:{fortitude:0,reflex:0,will:0},perception:20,speedFt:25} as CharacterSheet));
const progressFor=(node:string,party:CharacterSheet[])=>({currentNodeId:node,partyIds:party.map(pc=>pc.id),partyHp:Object.fromEntries(party.map(pc=>[pc.id,100])),partyConditions:Object.fromEntries(party.map(pc=>[pc.id,[]])),partyCasters:Object.fromEntries(party.map(pc=>[pc.id,pc.spellcasters??[]])),partyFocus:Object.fromEntries(party.map(pc=>[pc.id,0])),partyHeroPoints:Object.fromEntries(party.map(pc=>[pc.id,1])),sessionFlags:[],simpleHazardStates:{},simpleHazardReceipts:{},restClock:newRestClock(),xpLedger:[],hotspotResults:{},squeezeProgress:{}} as unknown as SavedSessionProgress);
for(const [sceneId,placementId,level,dc,rank,damage] of [
 ['node-s4-stake-study','hazard-s4-hollow-deadfall',3,23,0,4],
 ['node-s5-customs-walkin','hazard-s5-customs-steam',4,22,2,12],
] as const){
 const session=campaign.sessions.find(s=>s.nodes[sceneId])!,scene=session.nodes[sceneId] as ExplorationScene,party=makeParty(level),base=progressFor(sceneId,party);
 const run=simulateHazard(session,scene,placementId,party,42);
 assert.equal(run.status,"resolved",run.reason);
 assert.ok(run.xp>0);
 const evidence=hazardDetectionArea(scene);
 assert.equal(evidence?.hazard.detection.dc,dc);
 assert.equal(evidence?.hazard.detection.minimumRank,rank);
 assert.equal(areaApproachChoices(scene,base,party).length,6);
 const actorId=party[0].id;
 const solo=planAreaApproach(session,base,party,{actorId,formation:'scout'},'solo-'+placementId,{next:()=>0})!;
 assert.ok(solo,'Native solo approach must settle');
 assert.deepEqual(solo.receipt.request.targetIds,['comb-pc-'+actorId]);
 assert.deepEqual(Object.values(solo.progress.partyHp),[100-damage,100,100]);
 assert.equal(solo.receipts[0].request.actionId,'basic:step');
 const close=planAreaApproach(session,base,party,{actorId,formation:'close'},'close-'+placementId,{next:()=>0})!;
 assert.ok(close,'Native close approach must settle');
 assert.equal(close.receipt.request.targetIds.length,3);
 assert.deepEqual(Object.values(close.progress.partyHp),[100-damage,100-damage,100-damage]);
 assert.equal(close.progress.simpleHazardStates?.[placementId].phase,'spent');
 assert.equal(close.progress.xpLedger?.length,1);
 assert.equal(close.progress.xpLedger?.[0].xp,8);
 if(level===4){
  assert.equal(close.receipts.filter(r=>r.request.actionId==='basic:stand').length,3);
  assert.ok(Object.values(close.progress.partyConditions??{}).every(c=>!c.some(k=>k.name==='Prone')));
 }
 const restored=JSON.parse(JSON.stringify(close.progress)) as SavedSessionProgress;
 assert.equal(explorationCheckpointIssue(session,restored,party.map(pc=>pc.id)),undefined);
 assert.equal(areaApproachChoices(scene,restored,party).length,0);
 assert.equal(planAreaApproach(session,restored,party,{actorId,formation:'close'},'retry',{next:()=>{throw Error('Spent hazard rolled');}}),undefined);
 assert.deepEqual(Object.values(base.partyHp),[100,100,100]);
 assert.equal(base.xpLedger?.length,0);
 const altered=structuredClone(restored);
 altered.simpleHazardReceipts![placementId]={...close.receipt,request:{...close.receipt.request,targetIds:['foreign',...close.receipt.request.targetIds.slice(1)]}};
 assert.equal(explorationCheckpointIssue(session,altered,party.map(pc=>pc.id)),'Invalid hazard receipt');
}
console.log('Live published area approaches: actual Starstone scenes, native paid Step, solo/close area, Stand, durable receipts and one-time XP.');

import {publishedAreaDisableChecks} from '../src/lib/rules/exploration/publishedAreaDisable';
for(const [sceneId,placementId,skill,level,dc,rank] of [
 ['node-s4-stake-study','hazard-s4-hollow-deadfall','survival',3,20,2],
 ['node-s5-customs-walkin','hazard-s5-customs-steam','crafting',4,24,4],
] as const){
 const session=campaign.sessions.find(s=>s.nodes[sceneId])!,scene=session.nodes[sceneId] as ExplorationScene;
 const placement=scene.hazardPlacements!.find(h=>h.id===placementId)!;
 assert.ok(publishedAreaDisableChecks(placement.sourceId).some(e=>e.statistic===skill&&e.dc===dc&&e.minimumRank===rank));
 const party=makeParty(level).map(pc=>({...pc,skills:{...pc.skills,[skill]:{modifier:30,profRank:rank}},weapons:[],equipment:[],inventory:[]}));
 const base=progressFor(sceneId,party);
 base.simpleHazardStates={[placementId]:{placementId,sourceId:placement.sourceId,phase:'discovered'}};
 const choice={actorId:party[0].id,formation:'scout' as const,disable:skill};
 assert.ok(areaApproachChoices(scene,base,party).some(c=>c.action.disable===skill));
 const success=planAreaApproach(session,base,party,choice,'disable-'+placementId,{next:()=>.99})!;
 assert.ok(success);assert.equal(success.progress.simpleHazardStates?.[placementId].phase,'disabled');assert.equal(success.progress.xpLedger?.[0].xp,8);
 const weak=party.map(pc=>({...pc,skills:{...pc.skills,[skill]:{modifier:0,profRank:rank}}}));
 const failure=planAreaApproach(session,base,weak,choice,'bad-disable-'+placementId,{next:()=>0})!;
 assert.ok(failure);assert.equal(failure.progress.simpleHazardStates?.[placementId].phase,'spent');
 assert.deepEqual(failure.receipt.request.targetIds,['comb-pc-'+party[0].id]);
 assert.ok(failure.progress.partyHp[party[0].id]<100);
 assert.equal(explorationCheckpointIssue(session,failure.progress,party.map(pc=>pc.id)),undefined);
}
console.log('Published area disabling: alternative skills, source rank/DC, ordinary disable reward and critical failure area settlement.');

// Thievery is a separate published disable option on both area hazards.
// A critical failure must produce a loadable spent checkpoint, not retain
// the pending-only Wary Disarmament eligibility flag after settlement.
for(const [sceneId,placementId,level] of [
 ['node-s4-stake-study','hazard-s4-hollow-deadfall',3],
 ['node-s5-customs-walkin','hazard-s5-customs-steam',4],
] as const){
 const session=campaign.sessions.find(s=>s.nodes[sceneId])!,scene=session.nodes[sceneId] as ExplorationScene;
 const placement=scene.hazardPlacements!.find(h=>h.id===placementId)!;
 const party=makeParty(level).map(pc=>({...pc,shield:undefined,weapons:[],consumables:[],equipment:["Thieves' Toolkit"],inventory:[],skills:{...pc.skills,thievery:{modifier:-20,profRank:4 as const}}}));
 const base=progressFor(sceneId,party);
 base.simpleHazardStates={[placementId]:{placementId,sourceId:placement.sourceId,phase:'discovered'}};
 const choice={actorId:party[0].id,formation:'scout' as const,disable:'thievery' as const};
 assert.ok(areaApproachChoices(scene,base,party).some(c=>c.action.disable==='thievery'&&c.action.actorId===choice.actorId));
 const result=planAreaApproach(session,base,party,choice,'thievery-failure-'+placementId,{next:()=>0})!;
 assert.ok(result);
 assert.equal(result.receipts[0].events[0].data.degree,'criticalFailure');
 assert.equal(result.progress.simpleHazardStates?.[placementId].phase,'spent');
 assert.equal('failedThieveryDisable' in result.progress.simpleHazardStates![placementId],false);
 assert.equal(result.progress.partyHp[party[0].id]<100,true);
 assert.equal(result.progress.partyHp[party[1].id],100);
 assert.equal(result.progress.xpLedger?.length,1);
 const restored=JSON.parse(JSON.stringify(result.progress)) as SavedSessionProgress;
 assert.equal(explorationCheckpointIssue(session,restored,party.map(pc=>pc.id)),undefined);
 assert.equal(areaApproachChoices(scene,restored,party).length,0);
}
console.log('Critical Thievery failure settles both campaign area hazards and restores a valid spent checkpoint.');

// The isolated approach explicitly leaves independent companions outside the
// affected chamber. Neither their HP nor another owner's HP is rewritten.
import {createAnimalCompanion,createFamiliar} from '../src/lib/pf2eCompanions';
import {companionVitality} from '../src/lib/campaigns/companionVitality';
import {projectHazardCampaignActors} from '../src/lib/campaigns/hazardCampaignActors';
import type {CompanionProfile} from '../src/types/pf2e';
for(const [sceneId,placementId,level,skill] of [
 ['node-s4-stake-study','hazard-s4-hollow-deadfall',3,'survival'],
 ['node-s5-customs-walkin','hazard-s5-customs-steam',4,'crafting'],
] as const){
 const session=campaign.sessions.find(s=>s.nodes[sceneId])!,scene=session.nodes[sceneId] as ExplorationScene;
 const placement=scene.hazardPlacements!.find(h=>h.id===placementId)!;
 const party=makeParty(level).map(pc=>({...pc,skills:{...pc.skills,[skill]:{modifier:30,profRank:4}},weapons:[],equipment:[],inventory:[]}));
 const animal={...createAnimalCompanion('Wolf',level),id:'area-wolf',currentHp:2};
 const familiar={...createFamiliar(level,party[1].ac,'Pip'),id:'area-familiar',currentHp:1};
 party[0]={...party[0],companions:[animal]};party[1]={...party[1],companions:[familiar]};
 const p=progressFor(sceneId,party);p.partyCompanionHp=companionVitality(party);
 const saved=structuredClone(p.partyCompanionHp);
 const options=areaApproachChoices(scene,p,party);
 assert.equal(options.length,3);
 assert.ok(options.every(o=>o.action.formation==='scout'&&o.label.includes('companions wait outside')));
 assert.equal(projectHazardCampaignActors(p,party,(_pc,i)=>({x:8,y:i+1,zFt:0})),undefined,'other hazard owners retain full-roster restriction');
 assert.equal(planAreaApproach(session,p,party,{actorId:party[0].id,formation:'close'},'invalid-close-'+placementId,{next:()=>{throw Error('Close formation must not roll');}}),undefined);
 for(const pc of party){
  const result=planAreaApproach(session,p,party,{actorId:pc.id,formation:'scout'},'companion-scout-'+pc.id+'-'+placementId,{next:()=>0});
  assert.ok(result);assert.deepEqual(result.receipt.request.targetIds,['comb-pc-'+pc.id]);
  assert.deepEqual(result.progress.partyCompanionHp,saved);
  assert.ok(result.progress.partyHp[pc.id]<100);
  assert.ok(party.filter(a=>a.id!==pc.id).every(a=>result.progress.partyHp[a.id]===100));
  assert.equal(explorationCheckpointIssue(session,JSON.parse(JSON.stringify(result.progress)),party.map(a=>a.id)),undefined);
  assert.equal(result.progress.xpLedger?.length,1);
 }
 const discovered={...p,simpleHazardStates:{[placementId]:{placementId,sourceId:placement.sourceId,phase:'discovered' as const}}};
 const choice={actorId:party[0].id,formation:'scout' as const,disable:skill};
 assert.ok(areaApproachChoices(scene,discovered,party).some(o=>o.action.disable===skill&&o.label.includes('companions wait outside')));
 const disabled=planAreaApproach(session,discovered,party,choice,'companion-disable-'+placementId,{next:()=>.99});
 assert.ok(disabled);assert.equal(disabled.progress.simpleHazardStates?.[placementId].phase,'disabled');assert.deepEqual(disabled.progress.partyCompanionHp,saved);
 const linked=party.map((pc,i)=>i===1?{...pc,companions:[{...animal,kind:'eidolon',id:'area-eidolon'} as CompanionProfile]}:pc);
 assert.equal(areaApproachChoices(scene,p,linked).length,0);
 assert.equal(planAreaApproach(session,p,linked,{actorId:party[0].id,formation:'scout'},'linked-'+placementId,{next:()=>{throw Error('Shared pool requires authority');}}),undefined);
 assert.deepEqual(p.partyCompanionHp,saved);
}
