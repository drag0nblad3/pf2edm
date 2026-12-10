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
