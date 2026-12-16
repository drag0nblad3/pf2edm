import './campaign-noose-live.cases';
import './campaign-area-hazard-live.cases';
import './campaign-hazard-compilation.cases';
import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {complexHazardChoices,complexHazardCheckpointIssue,planComplexHazardAction} from '../src/lib/campaigns/complexHazardCampaign';
import type {SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';
import type {CharacterSheet,ExplorationScene} from '../src/types/pf2e';
import {newRestClock} from '../src/lib/restTracking';

const campaign=createCampaignState(),template=campaign.roster[0];
const partyFor=(level:number,fortitude:number)=>['a','b','c'].map(id=>({...template,id:'complex-'+id,level,ancestry:'Human',heritage:'Versatile Human',currentHp:500,maxHp:500,tempHp:0,companions:[],persistentConditions:[],explorationActivity:'Search',saves:{fortitude,reflex:50,will:50},perception:60,speedFt:25,skills:{...template.skills,religion:{modifier:50,profRank:4}}} as CharacterSheet));
const stateFor=(node:string,party:CharacterSheet[])=>({currentNodeId:node,partyIds:party.map(pc=>pc.id),partyHp:Object.fromEntries(party.map(pc=>[pc.id,pc.currentHp])),partyConditions:Object.fromEntries(party.map(pc=>[pc.id,[]])),partyCasters:Object.fromEntries(party.map(pc=>[pc.id,pc.spellcasters??[]])),partyFocus:Object.fromEntries(party.map(pc=>[pc.id,0])),partyHeroPoints:Object.fromEntries(party.map(pc=>[pc.id,1])),sessionFlags:[],simpleHazardStates:{},restClock:newRestClock(),xpLedger:[]} as unknown as SavedSessionProgress);
const bladesScene='node-s14-buried-court-explore',bladesSession=campaign.sessions.find(s=>s.nodes[bladesScene])!,bladesNode=bladesSession.nodes[bladesScene] as ExplorationScene;
const bladesParty=partyFor(12,50),bladesBase=stateFor(bladesScene,bladesParty);
assert.ok(complexHazardChoices(bladesNode,bladesBase,bladesParty).some(c=>c.action.kind==='enter'));
let p=planComplexHazardAction(bladesSession,bladesBase,bladesParty,{kind:'enter'},'blades-entry',{next:()=>.5})!;
assert.ok(p?.complexHazardEncounter);
assert.equal(complexHazardCheckpointIssue(bladesSession,p,bladesParty.map(a=>a.id)),undefined);
// The hazard does not own a second implementation of ordinary movement.
const stride=complexHazardChoices(bladesNode,p,bladesParty).find(c=>c.action.kind==='stride');
assert.ok(stride);
const strideState=planComplexHazardAction(bladesSession,p,bladesParty,stride.action,'native-stride',{next:()=>{throw Error('Ordinary Stride must not roll');}})!;
assert.ok(strideState?.complexHazardEncounter);
const before=p.complexHazardEncounter.snapshot,after=strideState.complexHazardEncounter.snapshot;
assert.equal(after.revision,before.revision+1);
assert.equal(after.receipts.at(-1)?.request.actionId,'basic:stride');
const movedId=after.receipts.at(-1)!.request.actorId;
assert.equal(after.state.combatants.find(a=>a.id===movedId)!.actionsRemaining,before.state.combatants.find(a=>a.id===movedId)!.actionsRemaining-1);
let serial=0;
for(let i=0;i<2;i++){
 const choices=complexHazardChoices(bladesNode,p,bladesParty);
 const disable=choices.find(c=>c.action.kind==='disable'&&c.action.stat==='religion');
 assert.ok(disable);
 p=planComplexHazardAction(bladesSession,p,bladesParty,disable.action,'blades-action-'+(++serial),{next:()=>.5})!;
 assert.ok(p);
 if(i<1){
  const routine=p.complexHazardEncounter?.snapshot.state.routine;
  assert.ok(routine?.kind==='moving');
  assert.equal(routine.value.successes,2);
  const end=complexHazardChoices(bladesNode,p,bladesParty).find(c=>c.action.kind==='end')!;
  p=planComplexHazardAction(bladesSession,p,bladesParty,end.action,'blades-action-'+(++serial),{next:()=>.99})!;
  assert.ok(p?.complexHazardEncounter);
  assert.equal(complexHazardCheckpointIssue(bladesSession,p,bladesParty.map(a=>a.id)),undefined);
 }
}
assert.equal(p.complexHazardEncounter,undefined);
assert.equal(p.xpLedger?.length,1);
assert.equal(complexHazardChoices(bladesNode,p,bladesParty).length,0);
assert.equal(bladesBase.xpLedger?.length,0);
const echoScene='node-s22-maze-sanctum-explore',echoSession=campaign.sessions.find(s=>s.nodes[echoScene])!,echoNode=echoSession.nodes[echoScene] as ExplorationScene;
const echoParty=partyFor(18,30),echoBase=stateFor(echoScene,echoParty);
let q=planComplexHazardAction(echoSession,echoBase,echoParty,{kind:'enter'},'echo-entry',{next:()=>.1})!;
assert.ok(q?.complexHazardEncounter);
assert.equal(q.complexHazardEncounter.snapshot.state.routine?.kind,'echo');
assert.ok(echoParty.every(a=>q.partyHp[a.id]<a.currentHp));
assert.equal(complexHazardCheckpointIssue(echoSession,q,echoParty.map(a=>a.id)),undefined);
for(let i=0;i<3&&q.complexHazardEncounter;i++){
 q=planComplexHazardAction(echoSession,q,echoParty,{kind:'end'},'echo-turn-'+i,{next:()=>.99})!;
 assert.ok(q);
}
assert.equal(q.complexHazardEncounter,undefined);
assert.equal(q.xpLedger?.length,1);
assert.ok(echoParty.every(a=>q.partyConditions?.[a.id].some(c=>c.name==='Drained')));
assert.equal(complexHazardChoices(echoNode,q,echoParty).length,0);
assert.equal(echoBase.partyHp[echoParty[0].id],500);
console.log('Complex hazards campaign: two critical disable checks across turns, six-second echo trigger, recurring wail ends on critical successes, one XP reward each.');

import {advanceMinutes} from '../src/lib/restTracking';
import {settleOutcomeTargets,selectOutcomeTarget} from '../src/lib/rules/resolution/outcomeTargets';
const history=settleOutcomeTargets({lastEligible:['a'],excluded:[]},[{actorId:'a',degree:'criticalSuccess'},{actorId:'b',degree:'failure'}],{eligible:['failure','criticalFailure'],exclude:['criticalSuccess']})!;
assert.deepEqual(history,{lastEligible:['b'],excluded:['a']});
const later=settleOutcomeTargets(history,[{actorId:'a',degree:'failure'},{actorId:'b',degree:'success'},{actorId:'c',degree:'failure'}],{eligible:['failure','criticalFailure'],exclude:['criticalSuccess']})!;
assert.equal(selectOutcomeTarget(later,()=>{throw Error('single emitter rolled');}),'c');
const cooldown=q.simpleHazardStates?.['hazard-s22-memorial-symphony'];
assert.equal(cooldown?.phase,'cooldown');
assert.ok(cooldown?.phase==='cooldown'&&cooldown.readyAtSeconds-cooldown.endedAtSeconds===86400);
const early={...q,restClock:advanceMinutes(q.restClock!,1439)};
assert.equal(complexHazardChoices(echoNode,early,echoParty).length,0);
const ready={...q,restClock:advanceMinutes(q.restClock!,1440)};
assert.ok(complexHazardChoices(echoNode,ready,echoParty).some(c=>c.action.kind==='enter'));
const again=planComplexHazardAction(echoSession,ready,echoParty,{kind:'enter'},'echo-rearmed',{next:()=>.99})!;
assert.ok(again);assert.equal(again.xpLedger?.length,1);
console.log('Outcome selection and reset: permanent emitter exclusion, natural recharge and no duplicate XP.');

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
// The exact same paid Religion check falls just short without the feat.
for(const owned of [false,true]){
 const party=partyFor(12,50).map(pc=>({...pc,heritage:'Duskwalker',feats:owned?[{...classifyImportedFeat('Spirit Soother','Ancestry',5),slot:'Ancestry Feat 5'}]:[],skills:{...pc.skills,religion:{modifier:27,profRank:4 as const}}}));
 const entered=planComplexHazardAction(bladesSession,stateFor(bladesScene,party),party,{kind:'enter'},'spirit-enter-'+owned,{next:()=>.5})!;
 const disable=complexHazardChoices(bladesNode,entered,party).find(c=>c.action.kind==='disable'&&c.action.stat==='religion');
 assert.ok(disable);
 const disabled=planComplexHazardAction(bladesSession,entered,party,disable.action,'spirit-disable-'+owned,{next:()=>.45})!;
 const routine=disabled.complexHazardEncounter?.snapshot.state.routine;
 assert.ok(routine?.kind==='moving');
 assert.equal(routine.value.successes,owned?1:0);
}

import {activateCompiledEffect,emptyCompiledEffects,type CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
{
 const party=partyFor(12,50).map(pc=>({...pc,sessionEffectClock:{sessionStartSeconds:3600}}));
 const base=stateFor(bladesScene,party);
 const recipient=party[0].id,actorId='comb-pc-'+recipient;
 const source={id:'spell:complex-hazard-fixture',kind:'spell' as const,name:'Carried defense',origin:'test'};
 const definition:CompiledEffectDefinition={source,duration:{kind:'origin-start-or-elapsed',rounds:2,seconds:12},members:[{id:source.id+'/rule:0',kind:'modifier',selectors:['fortitude','religion'],type:'status',value:2,predicate:{all:[]},requiresEffectTraits:false}]};
 const effects=activateCompiledEffect(emptyCompiledEffects(),definition,{id:'hazard-carried',originId:actorId,recipientId:actorId,clock:{kind:'elapsed',nowSeconds:3600}});
 base.partyCompiledEffects={[recipient]:{settledAtSeconds:3600,state:effects}};
 let active=planComplexHazardAction(bladesSession,base,party,{kind:'enter'},'carried-enter',{next:()=>.5})!;
 assert.ok(active?.complexHazardEncounter);
 assert.equal(active.complexHazardEncounter.effectNowSeconds,3606);
 assert.equal(active.complexHazardEncounter.snapshot.state.combatants.find(a=>a.id===actorId)?.compiledEffects?.groups[0].id,'hazard-carried');
 assert.equal(complexHazardCheckpointIssue(bladesSession,JSON.parse(JSON.stringify(active)),party.map(pc=>pc.id)),undefined);
 const forged=structuredClone(active);
 delete forged.complexHazardEncounter!.snapshot.state.combatants.find(a=>a.id===actorId)!.compiledEffects;
 assert.ok(complexHazardCheckpointIssue(bladesSession,forged,party.map(pc=>pc.id)));
 for(let i=0;i<5&&active.complexHazardEncounter&&active.complexHazardEncounter.effectNowSeconds!<3612;i++){
  active=planComplexHazardAction(bladesSession,JSON.parse(JSON.stringify(active)),party,{kind:'end'},'carried-turn-'+i,{next:()=>.5})!;
  assert.ok(active);
 }
 assert.ok(active.complexHazardEncounter);
 assert.ok(active.complexHazardEncounter.effectNowSeconds!>=3612);
 assert.equal(active.complexHazardEncounter.snapshot.state.combatants.find(a=>a.id===actorId)?.compiledEffects,undefined);
 assert.equal(complexHazardCheckpointIssue(bladesSession,active,party.map(pc=>pc.id)),undefined);
 assert.deepEqual(active.partyCompiledEffects,base.partyCompiledEffects);
}
