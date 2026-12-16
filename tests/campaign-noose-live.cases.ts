import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {nooseChoices,nooseCheckpointIssue,planNooseAction} from '../src/lib/campaigns/nooseCampaign';
import {explorationCheckpointIssue} from '../src/lib/campaigns/explorationAttempts';
import {hazardDetectionArea} from '../src/lib/campaigns/hazardSearch';
import type {SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';
import type {CharacterSheet,ExplorationScene} from '../src/types/pf2e';
import {newRestClock} from '../src/lib/restTracking';
const campaign=createCampaignState(),sceneId='node-s2-sewer-culvert',session=campaign.sessions.find(s=>s.nodes[sceneId])!,scene=session.nodes[sceneId] as ExplorationScene;
const pc={...campaign.roster[0],id:'noose-scout',level:2,ancestry:'Human',heritage:'Versatile Human',currentHp:100,maxHp:100,tempHp:0,companions:[],persistentConditions:[],explorationActivity:'Search',ac:18,skills:{...campaign.roster[0].skills,athletics:{modifier:10,profRank:2},acrobatics:{modifier:10,profRank:2}},speedFt:25} as CharacterSheet;
const party=[pc],base={currentNodeId:sceneId,partyIds:[pc.id],partyHp:{[pc.id]:100},partyConditions:{[pc.id]:[]},partyCasters:{[pc.id]:pc.spellcasters??[]},partyFocus:{[pc.id]:0},partyHeroPoints:{[pc.id]:1},sessionFlags:[],simpleHazardStates:{},simpleHazardReceipts:{},restClock:newRestClock(),xpLedger:[],hotspotResults:{},squeezeProgress:{}} as unknown as SavedSessionProgress;
assert.equal(hazardDetectionArea(scene)?.hazard.detection.dc,22);
const enter={kind:'enter' as const,actorId:pc.id};
assert.ok(nooseChoices(scene,base,party).some(c=>c.action.kind==='enter'));
const caught=planNooseAction(session,base,party,enter,'enter-noose',{next:()=>.5})!;
assert.ok(caught?.nooseEncounter);
const actor=caught.nooseEncounter.snapshot.state[0];
assert.equal(actor.zFt,2.5);assert.equal(actor.currentHp,88);assert.equal(actor.actionsRemaining,2);
assert.equal(nooseCheckpointIssue(session,caught,[pc.id]),undefined);
assert.equal(explorationCheckpointIssue(session,caught,[pc.id]),undefined);
const restored=JSON.parse(JSON.stringify(caught)) as SavedSessionProgress;
const ended=planNooseAction(session,restored,party,{kind:'end'},'noose-end',{next:()=>0})!;
assert.ok(ended?.nooseEncounter);assert.equal(ended.partyHp[pc.id],87);assert.equal(ended.nooseEncounter.round,2);
assert.equal(ended.nooseEncounter.snapshot.state[0].actionsRemaining,3);
const escaped=planNooseAction(session,ended,party,{kind:'escape'},'escape-noose',{next:()=>.99})!;
assert.ok(escaped);assert.equal(escaped.nooseEncounter,undefined);
assert.equal(escaped.partyConditions?.[pc.id]?.some(c=>c.name==='Grabbed'),false);
assert.equal(escaped.xpLedger?.[0].xp,8);
assert.equal(nooseChoices(scene,escaped,party).length,0);
assert.equal(explorationCheckpointIssue(session,escaped,[pc.id]),undefined);
console.log('Live noose: actual campaign scene, native paid Step and Strike, restored active hold, turn damage and paid Escape.');

import {bindPublishedRestraintObject} from '../src/lib/rules/integration/publishedRestraintObject';
const mechanism=bindPublishedRestraintObject('hazards:Or0jjL8xS3GyiMq0')!;
assert.equal(mechanism.ac,18);assert.equal(mechanism.maxHp,10);assert.equal(mechanism.hardness,0);
import {ordinaryHazardActor} from '../src/lib/campaigns/sideOfficeHazard';
import {objectStrikeWeapon} from '../src/lib/rules/integration/objectStrike';
// Choose a genuinely usable ordinary weapon, not merely the first attack
// whose printed traits look suitable (stance/grip/history may reject it).
const candidateBase={...base,partyHp:{...base.partyHp,'noose-ally':100},partyConditions:{...base.partyConditions,'noose-ally':[]}};
const ally=campaign.roster.flatMap(owner=>owner.weapons.map(w=>({...pc,id:'noose-ally',name:'Rescuer',weapons:[{...w,attackBonus:12,damageBonus:20}],inventory:[],shield:undefined} as CharacterSheet))).find(candidate=>{
 const ready=ordinaryHazardActor(candidateBase,candidate);
 return !!ready&&!!objectStrikeWeapon({...ready.actor,size:'Medium'},candidate.weapons[0].id,5);
})!;
assert.ok(ally,'Actual campaign roster must contain an ordinary, ready melee weapon');
const duo=[pc,ally],duoBase={...base,partyIds:duo.map(a=>a.id),partyHp:{[pc.id]:100,[ally.id]:100},partyConditions:{[pc.id]:[],[ally.id]:[]},partyCasters:{[pc.id]:pc.spellcasters??[],[ally.id]:ally.spellcasters??[]},partyHeroPoints:{[pc.id]:1,[ally.id]:1},partyFocus:{[pc.id]:0,[ally.id]:0}};
const snared=planNooseAction(session,duoBase,duo,enter,'duo-enter',{next:()=>.5})!;
assert.ok(snared?.nooseEncounter);assert.equal(snared.nooseEncounter.objectHp,10);
const rescueTurn=planNooseAction(session,snared,duo,{kind:'end'},'duo-end',{next:()=>0})!;
assert.ok(rescueTurn?.nooseEncounter);assert.equal(rescueTurn.nooseEncounter.turnOwnerId,'comb-pc-'+ally.id);
assert.equal(rescueTurn.partyHp[pc.id],87);
const strike=nooseChoices(scene,rescueTurn,duo).find(c=>c.action.kind==='strike-object')!.action;
assert.ok(strike,'Adjacent ally can Strike the actual web anchor');
const missed=planNooseAction(session,rescueTurn,duo,strike,'rescue-miss',{next:()=>0})!;
assert.ok(missed?.nooseEncounter);assert.equal(missed.nooseEncounter.objectHp,10);
const paidAlly=missed.nooseEncounter.snapshot.state.find(a=>a.id==='comb-pc-'+ally.id)!;
assert.equal(paidAlly.actionsRemaining,2);assert.equal(paidAlly.attacksThisTurn,1);
assert.equal(nooseCheckpointIssue(session,missed,duo.map(a=>a.id)),undefined);
const rescued=planNooseAction(session,JSON.parse(JSON.stringify(missed)),duo,strike,'rescue-hit',{next:()=>.99})!;
assert.ok(rescued);assert.equal(rescued.nooseEncounter,undefined);assert.equal(rescued.partyHp[pc.id],87);
assert.ok(!rescued.partyConditions?.[pc.id]?.some(c=>c.name==='Grabbed'));
assert.equal(rescued.xpLedger?.length,1);
console.log('Live ally rescue: native turn handoff, paid object Strike with MAP, source HP, saved damage receipts and destruction releases the hold.');


// An active saved noose cannot silently replace a daily pool from the
// session owner. Existing spent daily state is written back on each turn.
{
 const daily=actor.daily;
 if(daily){
  const withDaily={...base,partyDaily:{[pc.id]:daily}};
  const snared=planNooseAction(session,withDaily,party,enter,'daily-noose',{next:()=>.5})!;
  assert.ok(snared.nooseEncounter);
  assert.deepEqual(snared.partyDaily?.[pc.id],snared.nooseEncounter.snapshot.state[0].daily);
  const mismatch={...snared,partyDaily:{[pc.id]:{...daily,ownedPools:[]}}};
  if(JSON.stringify(mismatch.partyDaily[pc.id])!==JSON.stringify(snared.partyDaily?.[pc.id]))assert.ok(nooseCheckpointIssue(session,mismatch,[pc.id]));
 }
}

// Discovered noose: ordinary Survival, failed attempt, and native critical-failure reaction.
const discovered={...base,simpleHazardStates:{'hazard-s2-culvert-noose':{placementId:'hazard-s2-culvert-noose',sourceId:'hazards:Or0jjL8xS3GyiMq0',phase:'discovered' as const}}};
const trained={...pc,weapons:[],shield:undefined,inventory:[],skills:{...pc.skills,survival:{modifier:8,profRank:2}}} as CharacterSheet;
const disable={kind:'disable' as const,actorId:pc.id,skill:'survival' as const};
assert.ok(!nooseChoices(scene,base,[trained]).some(c=>c.action.kind==='disable'));
assert.ok(nooseChoices(scene,discovered,[trained]).some(c=>c.action.kind==='disable'&&c.action.skill==='survival'));
const disabled=planNooseAction(session,discovered,[trained],disable,'disable-noose',{next:()=>.99})!;
assert.equal(disabled.simpleHazardStates?.['hazard-s2-culvert-noose'].phase,'disabled');
assert.equal(disabled.partyHp[pc.id],100);assert.equal(disabled.xpLedger?.length,1);
assert.equal(nooseChoices(scene,disabled,[trained]).length,0);
const fail=planNooseAction(session,discovered,[trained],disable,'fail-noose',{next:()=>.25})!;
assert.equal(fail.simpleHazardStates?.['hazard-s2-culvert-noose'].phase,'discovered');
assert.equal(fail.partyHp[pc.id],100);assert.equal(fail.xpLedger?.length,0);
let first=true;
const triggered=planNooseAction(session,discovered,[trained],disable,'crit-fail-noose',{next:()=>{if(first){first=false;return 0;}return .5;}})!;
assert.ok(triggered.nooseEncounter);assert.equal(triggered.nooseEncounter.snapshot.state[0].actionsRemaining,1);
assert.equal(nooseCheckpointIssue(session,triggered,[pc.id]),undefined);
assert.equal(explorationCheckpointIssue(session,triggered,[pc.id]),undefined);

// Isolated Noose approach shares the independent-companion waiting policy
// with the Deadfall and Steam Vents. Companion vitality remains untouched.
import {createAnimalCompanion,createFamiliar} from '../src/lib/pf2eCompanions';
import {companionVitality} from '../src/lib/campaigns/companionVitality';
import type {CompanionProfile} from '../src/types/pf2e';
{
 const animal={...createAnimalCompanion('Wolf',2),id:'noose-wolf',currentHp:2};
 const familiar={...createFamiliar(2,ally.ac,'Pip'),id:'noose-familiar',currentHp:1};
 const owners=[{...trained,companions:[animal]},{...ally,companions:[familiar]}];
 const p={...duoBase,partyCompanionHp:companionVitality(owners),simpleHazardStates:discovered.simpleHazardStates};
 const saved=structuredClone(p.partyCompanionHp);
 assert.ok(nooseChoices(scene,p,owners).some(c=>c.action.kind==='disable'&&c.action.actorId===pc.id&&c.label.includes('companions wait outside')));
 const disarmed=planNooseAction(session,p,owners,disable,'companion-noose-disable',{next:()=>.99})!;
 assert.equal(disarmed.simpleHazardStates?.['hazard-s2-culvert-noose'].phase,'disabled');
 assert.deepEqual(disarmed.partyCompanionHp,saved);
 const hit=planNooseAction(session,p,owners,enter,'companion-noose-enter',{next:()=>.5})!;
 assert.ok(hit.nooseEncounter);
 assert.deepEqual(hit.nooseEncounter.snapshot.state.map(a=>a.sourceCharacterId),owners.map(a=>a.id));
 assert.deepEqual(hit.partyCompanionHp,saved);
 const end=planNooseAction(session,hit,owners,{kind:'end'},'companion-noose-end',{next:()=>0})!;
 assert.equal(end.nooseEncounter?.turnOwnerId,'comb-pc-'+ally.id);
 const strike=nooseChoices(scene,end,owners).find(c=>c.action.kind==='strike-object')!.action;
 const rescue=planNooseAction(session,end,owners,strike,'companion-noose-rescue',{next:()=>.99})!;
 assert.equal(rescue.nooseEncounter,undefined);
 assert.deepEqual(rescue.partyCompanionHp,saved);
 const linked=[owners[0],{...owners[1],companions:[{...animal,kind:'eidolon',id:'linked-noose'} as CompanionProfile]}];
 assert.equal(nooseChoices(scene,p,linked).length,0);
 assert.equal(planNooseAction(session,p,linked,enter,'linked-noose',{next:()=>{throw Error('Shared pool must remain unsupported');}}),undefined);
}

import {activateCompiledEffect,emptyCompiledEffects,type CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
{
 const owner={...pc,sessionEffectClock:{sessionStartSeconds:3600}},id='comb-pc-'+pc.id;
 const source={id:'spell:carried-noose-defense',kind:'spell' as const,name:'Carried resistance',origin:'test'};
 const definition:CompiledEffectDefinition={source,duration:{kind:'origin-start-or-elapsed',rounds:1,seconds:6},members:[{kind:'damage-defense',id:source.id+'/rule:0',defense:'resistance',damageType:'bludgeoning',value:5}]};
 const effects=activateCompiledEffect(emptyCompiledEffects(),definition,{id:'noose-resistance',originId:id,recipientId:id,clock:{kind:'elapsed',nowSeconds:3600}});
 const saved={...base,partyCompiledEffects:{[pc.id]:{settledAtSeconds:3600,state:effects}}};
 const protectedEntry=planNooseAction(session,saved,[owner],enter,'protected-entry',{next:()=>.5})!;
 assert.ok(protectedEntry?.nooseEncounter);
 assert.equal(protectedEntry.partyHp[pc.id],93);
 assert.equal(nooseCheckpointIssue(session,JSON.parse(JSON.stringify(protectedEntry)),[pc.id]),undefined);
 const next=planNooseAction(session,JSON.parse(JSON.stringify(protectedEntry)),[owner],{kind:'end'},'protected-end',{next:()=>0})!;
 assert.ok(next?.nooseEncounter);
 assert.equal(next.nooseEncounter.effectNowSeconds,3606);
 assert.equal(next.nooseEncounter.snapshot.state[0].compiledEffects,undefined);
 assert.equal(nooseCheckpointIssue(session,next,[pc.id]),undefined);
}
