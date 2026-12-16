import assert from 'node:assert/strict';
import { createStarterRoster } from '../src/lib/pathbuilderParser';
import { INITIAL_SESSION_ZERO } from '../src/data/campaigns/starstone/sessionZero';
import { validateSessionModule } from '../src/lib/campaigns/sessionValidation';

// Published Paizo pregen front-page facts (HP, AC, Perception, Fort, Ref, Will).
const expected: Record<string,number[]> = {
  valeros:[20,18,5,7,7,3], kyra:[16,16,7,3,4,9],
  ezren:[16,15,4,5,5,6], merisiel:[15,18,7,4,9,7],
  harsk:[22,18,7,7,8,5], amiri:[22,18,5,7,5,5],
  seelah:[20,17,3,7,4,5], lem:[15,17,6,4,6,6],
  lini:[18,16,7,5,5,9], seoni:[15,15,4,4,5,6],
  sajan:[19,19,5,6,9,7], fumbus:[15,17,3,6,8,3],
  feiya:[15,15,5,4,5,7],
};
const roster=createStarterRoster(1);
assert.ok(createStarterRoster(2).every(pc=>pc.level===2));
assert.equal(roster.length,14);
for(const pc of roster){
  assert.equal(pc.level,1,pc.name);
  assert.equal(pc.currentHp,pc.maxHp);
  assert.ok(pc.feats.every(f=>f.level<=1),pc.name);
  assert.ok(pc.weapons.every(w=>!w.potency&&!w.striking),pc.name);
  assert.ok(pc.spellcasters.every(sc=>sc.spells.every(s=>s.rank<=1)),pc.name);
  const row=expected[pc.id.replace('iconic-','')];
  if(row)assert.deepEqual([pc.maxHp,pc.ac,pc.perception,pc.saves.fortitude,pc.saves.reflex,pc.saves.will],row,pc.name);
}
const hero=(name:string)=>roster.find(pc=>pc.id==='iconic-'+name)!;
assert.equal(hero('valeros').weapons.find(w=>w.name==='Longsword')?.attackBonus,9);
assert.equal(hero('kyra').shield,undefined);
assert.match(hero('kyra').subclass??'',/Cloistered/);
assert.equal(hero('merisiel').vision,'low-light');
assert.equal(hero('harsk').companions?.length??0,0,'Harsk has no companion, regardless of sheet representation');
assert.equal(hero('ezren').wizardThesis,'Experimental Spellshaping');
assert.equal(hero('lini').shield?.name,'Buckler');
assert.equal(hero('sajan').subclass,'Tiger Stance');
// Native preset uses the canonical patron choice including its tradition.
assert.equal(hero('feiya').subclass,'The Resentment (Occult)');
const tutorial=INITIAL_SESSION_ZERO;
assert.equal(tutorial.sessionNumber,0);
assert.deepEqual(tutorial.levelRange,{min:1,max:1});
const report=validateSessionModule(tutorial);
assert.equal(report.valid,true,report.errors.join('; '));
assert.equal(report.stats.reachableNodes,Object.keys(tutorial.nodes).length);
assert.equal(report.stats.combatCount,1);
const first=tutorial.nodes[tutorial.startNodeId];
assert.equal(first.type,'conversation');
if(first.type==='conversation'){
  const opening=first.turns[first.startTurnId];
  for(const topic of ['slavery','forced labor','children in danger','disease','undead','fiends','bound souls','minds','drowning','swarms']){
    assert.ok(opening.text.includes(topic),topic);
  }
  assert.deepEqual(opening.options.map(o=>o.id),['s0-tutorial','s0-skip']);
  assert.deepEqual(Object.keys(first.turns),[first.startTurnId]);
  assert.ok(opening.options.some(o=>o.id==='s0-tutorial'&&o.concludesConversation));
  const skip=opening.options.find(o=>o.id==='s0-skip');
  assert.ok(skip?.concludesConversation);
  const route=tutorial.alternateRoutes?.find(r=>r.requiresFlag===skip?.setsFlag);
  assert.equal(route?.xpReward,0);
  assert.equal(tutorial.nodes[route!.targetNodeId].type,'debrief');
}
assert.equal(tutorial.advancementXp,0);

import {createCampaignState} from '../src/data/campaigns/factory';
import {resolveSceneRoute,sceneExitIssue} from '../src/lib/campaigns/sceneRoutes';
import {buildCompletedSessionRecord} from '../src/lib/campaigns/sessionDebrief';
import {settleCompletedSession,sessionCompletionIssue} from '../src/lib/campaigns/sessionSettlement';
import {campaignLevelReady,milestoneLevel,advanceToCampaignMilestone} from '../src/lib/campaigns/milestoneAdvancement';
import {sessionLaunchIssue} from '../src/lib/campaigns/sessionLaunch';
import {findNextRoadmapSessionInfo} from '../src/lib/roadmapSessionBuilder';
import {migrateCampaignState,DEFAULT_STARTING_TREASURY_GP} from '../src/lib/campaigns/stateMigration';
import type {XpLedgerEntry} from '../src/lib/campaigns/sessionProgress';

// Exercise the production routing/debrief/settlement boundary for both tutorial
// routes. Combat victory is an explicit fixture, not a simulated engine test.
for(const skipped of [true,false]){
 const fresh=createCampaignState();
 const party=fresh.roster.filter(pc=>fresh.activePartyIds.includes(pc.id));
 const session=fresh.sessions.find(s=>s.sessionNumber===0)!;
 const next=fresh.sessions.find(s=>s.sessionNumber===1)!;
 assert.equal(party.length,4);
 assert.equal(sessionLaunchIssue({...fresh,activeSessionId:null},session,party),undefined);
 const active={...fresh,activeSessionId:session.id};
 const initial=session.nodes[session.startNodeId];
 if(initial.type!=='conversation')throw Error('Missing tutorial opening');
 const routeFlags=skipped?['s0_orientation_skipped']:[];
 const exit={flags:routeFlags,visitedLeadIds:[],discoveredMarkerIds:[],hotspotResults:{}};
 assert.equal(sceneExitIssue(session,initial.id,initial.nextNodeId!,exit),undefined);
 const selected=resolveSceneRoute(session,initial.id,initial.nextNodeId!,routeFlags);
 const debrief=session.nodes['node-s0-debrief'];
 if(debrief.type!=='debrief')throw Error('Missing tutorial debrief');
 const visited=[initial.id,selected.targetId];
 const ledger:XpLedgerEntry[]=[];
 if(skipped){
  assert.equal(selected.targetId,debrief.id);
  assert.equal(selected.alternate?.xpReward,0);
 }else{
  assert.equal(selected.targetId,'node-s0-arrival');
  let id=selected.targetId;
  for(let i=0;i<Object.keys(session.nodes).length&&id!==debrief.id;i++){
   const node: (typeof session.nodes)[string]=session.nodes[id];
   if(node.type==='debrief'||node.type==='hub'||node.type==='infiltration')throw Error('Unexpected tutorial route');
   if(node.type==='combat'){
    ledger.push({id:'xp-combat-'+node.id,label:node.title,xp:node.encounter.xpReward??0,category:'combat'});
    routeFlags.push('s0_training_complete');
   }
   const target:string=node.nextNodeId!;
   assert.equal(sceneExitIssue(session,id,target,{...exit,xpLedger:ledger}),undefined);
   id=resolveSceneRoute(session,id,target,routeFlags).targetId;
   visited.push(id);
  }
  assert.equal(id,debrief.id);
  assert.equal(ledger.length,1);
 }
 const earned=ledger.reduce((sum,item)=>sum+item.xp,0);
 const record=buildCompletedSessionRecord({campaign:active,session,party,visitedLeadIds:[],noticedSeeds:[],totalEarnedXp:earned,lootFound:[],purchasedConsumablesByPc:{},consumablesUsedByPc:{},sessionFlags:routeFlags,trialActiveMs:0,trialTimingPartial:false,xpLedger:ledger,visitedNodes:visited,adjudicationNotes:[],storyChoices:[],reflection:{id:'tutorial',question:'What did you learn?',reason:'fixture'}},debrief);
 assert.ok(record.perCharacterDeltas.every(d=>d.previousLevel===1&&d.newLevel===2&&d.leveledUp&&d.xpGained===earned));
 assert.equal(sessionCompletionIssue(active,record),undefined);
 assert.match(sessionCompletionIssue(active,{...record,sessionNumber:1})??'',/active expedition/);
 assert.match(sessionCompletionIssue(active,{...record,partyIds:record.partyIds.slice(1)})??'',/party/);
 assert.match(sessionCompletionIssue(active,{...record,perCharacterDeltas:record.perCharacterDeltas.slice(1)})??'',/party/);
 assert.match(sessionCompletionIssue(active,{...record,visitedNodes:[session.startNodeId]})??'',/debrief/);
 const hp=Object.fromEntries(party.map(pc=>[pc.id,skipped?pc.currentHp:Math.max(1,pc.currentHp-1)]));
 const gain={faction:debrief.factionAffected,amount:debrief.reputationAward};
 const settled=settleCompletedSession(active,record,routeFlags,[],gain,hp);
 const settledParty=settled.roster.filter(pc=>settled.activePartyIds.includes(pc.id));
 assert.equal(settled.activeSessionId,null);
 assert.equal(settled.completedSessions.length,1);
 assert.equal(milestoneLevel(settled),2);
 assert.ok(settledParty.every(pc=>pc.level===1&&pc.currentHp===hp[pc.id]&&campaignLevelReady(settled,pc)));
 assert.equal(settleCompletedSession(settled,record,routeFlags,[],gain,hp),settled);
 assert.match(sessionLaunchIssue(settled,next,settledParty)??'',/required level-up/);
 const restored=migrateCampaignState(JSON.parse(JSON.stringify(settled)));
 assert.equal(findNextRoadmapSessionInfo(restored)?.sessionNumber,1);
 assert.ok(restored.roster.filter(pc=>restored.activePartyIds.includes(pc.id)).every(pc=>pc.level===1&&pc.pendingLevelUp));
}

// All authored milestones, including the finale, exercise the same production
// admission and settlement functions. This is a boundary fixture: scene
// outcomes and level-up selections are supplied, not a combat/UI playthrough.
{
 let state=createCampaignState();
 const untouched=createCampaignState();
 const sessions=[...state.sessions].sort((a,b)=>a.sessionNumber-b.sessionNumber);
 assert.equal(sessions.length,27);
 for(const [index,session] of sessions.entries()){
  const party=state.roster.filter(pc=>state.activePartyIds.includes(pc.id));
  assert.equal(milestoneLevel(state),session.levelRange.min);
  assert.equal(sessionLaunchIssue(state,session,party),undefined,session.title);
  assert.equal(findNextRoadmapSessionInfo(state)?.sessionNumber,session.sessionNumber);
  const active={...state,activeSessionId:session.id};
  const debrief=Object.values(session.nodes).find(node=>node.type==='debrief');
  if(!debrief||debrief.type!=='debrief')throw Error('Missing debrief: '+session.title);
  const next=sessions[index+1];
  const earned=index%2===0?0:1200;
  const record=buildCompletedSessionRecord({campaign:active,session,party,visitedLeadIds:[],noticedSeeds:[],totalEarnedXp:earned,lootFound:[],purchasedConsumablesByPc:{},consumablesUsedByPc:{},sessionFlags:[],trialActiveMs:0,trialTimingPartial:false,xpLedger:[],visitedNodes:[session.startNodeId,debrief.id],adjudicationNotes:[],storyChoices:[],reflection:{id:'milestone-fixture',question:'What happened?',reason:'fixture'}},debrief);
  assert.equal(sessionCompletionIssue(active,record),undefined);
  const expectedLevel=next?.levelRange.min??session.levelRange.min;
  assert.ok(record.perCharacterDeltas.every(d=>d.newLevel===expectedLevel&&d.xpGained===earned));
  const gain={faction:debrief.factionAffected,amount:debrief.reputationAward};
  const hp=Object.fromEntries(party.map(pc=>[pc.id,pc.currentHp]));
  const settled=settleCompletedSession(active,record,[],[],gain,hp);
  assert.equal(settled.completedSessions.length,index+1);
  assert.equal(settled.treasuryGp,Math.round(((active.treasuryGp??DEFAULT_STARTING_TREASURY_GP)+debrief.goldAwardPerPc*party.length)*100)/100);
  assert.equal(settleCompletedSession(settled,record,[],[],gain,hp),settled);
  assert.equal(milestoneLevel(settled),expectedLevel);
  assert.ok(settled.roster.filter(pc=>settled.activePartyIds.includes(pc.id)).every(pc=>pc.level===session.levelRange.min&&pc.xp===0));
  // Explicitly supplied level-up outcome for the test, never used in runtime.
  const roster=settled.roster.map(pc=>settled.activePartyIds.includes(pc.id)?advanceToCampaignMilestone(settled,pc,expectedLevel,c=>({...c,level:c.level+1})):pc);
  state=JSON.parse(JSON.stringify({...settled,roster}));
 }
 assert.equal(state.completedSessions.length,27);
 assert.equal(findNextRoadmapSessionInfo(state),null);
 assert.ok(state.roster.filter(pc=>state.activePartyIds.includes(pc.id)).every(pc=>pc.level===20&&!campaignLevelReady(state,pc)));
 assert.ok(sessionLaunchIssue(state,sessions[0],state.roster.filter(pc=>state.activePartyIds.includes(pc.id))));
 assert.equal(untouched.completedSessions.length,0);
 assert.equal(milestoneLevel(untouched),1);
}

// Finish the tutorial enemy as a whole placement, not just a PC attack
// fixture. Use the actual map, production enemy AI and checkpoint settlement.
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {buildTileMap} from '../src/lib/rules/combat/gridGeometry';
import {enemyEncounterTurnIssues,enemyTurnIssues,statblockIssues} from '../src/lib/rules/integration/enemyGreenlight';
import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
{
 const node=tutorial.nodes['node-s0-training'];
 if(node.type!=='combat')throw Error('Missing training encounter');
 const enc=node.encounter,tiles=buildTileMap(enc.terrainTiles??[]);
 const actors=initializeCombatants([],enc,[]).filter(a=>a.side==='enemy');
 assert.equal(actors.length,1);
 const actor=actors[0],placed=enc.enemies[0];
 assert.equal(actor.sourceEnemyId,'s0-training-automaton');
 assert.deepEqual(statblockIssues(placed,actor),[]);
 assert.equal(actor.abilities?.length??0,0,'Tutorial automaton has no separate special activities');
 assert.ok(actor.weapons.length);
 for(const weapon of actor.weapons)assert.deepEqual(strikeGreenlightIssues(actor,weapon.id,enc),[],weapon.name);
 assert.deepEqual(enemyTurnIssues(actor,enc,tiles),{ai:[],persistence:[]},'Session 0 isolated native turn');
 assert.deepEqual(enemyEncounterTurnIssues(actors,enc,tiles).get(actor.id),{ai:[],persistence:[]},'Session 0 actual encounter native turn');
}
console.log('Session 0: training automaton whole-enemy native execution.');

import './starstone-early-journey.cases';
