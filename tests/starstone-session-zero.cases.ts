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


import {resolveExplorationCheck,resolveExplorationAttempt,requiresExplorationCheck,explorationLock} from '../src/lib/campaignExploration';
import {reserveExplorationResult} from '../src/lib/campaigns/explorationAttempts';
import {reserveChallengeCompletion} from '../src/lib/campaigns/challengeSettlement';
import {combatCompletionFlag} from '../src/lib/campaigns/sceneRoutes';
import {hubLeadAvailable,hubSegmentsSpent} from '../src/lib/campaigns/hubProgress';
import {commitCampaignLevelUp,reviewCampaignLevelUp} from '../src/lib/campaigns/campaignLevelUp';
import type {ExplorationHotspot,SessionNode} from '../src/types/pf2e';
import {bestChallengeActor,resolveChallengeCheck} from '../src/lib/campaigns/challengeChecks';
import {infiltrationApproachCheck,rollChaseApproach} from '../src/lib/campaigns/infiltrationSkillChecks';
import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
import {buildTileMap,getPf2eDistanceFt} from '../src/lib/rules/combat/gridGeometry';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {planGroundMovement} from '../src/lib/rules/integration/groundMovement';
import {strikePilotIssues} from '../src/lib/rules/integration/atomicStrike';
import {hazardSearchChoices,attemptHazardSearch,prepareHazardDisable,attemptCampaignHazardDisable} from '../src/lib/campaigns/hazardSearch';

// One ordinary route through Sessions 0–2 with the actual default roster.
// Combat and social challenge receipts are fixtures, NOT resolver evidence.
{
 let state=createCampaignState();
 const selectedLeads:Record<number,string[]>={1:['lead-masters','lead-apothecary'],2:['lead-s2-sorrina','lead-s2-culvert']};
 for(const number of [0,1,2]){
  const session=state.sessions.find(s=>s.sessionNumber===number)!;
  const party=state.roster.filter(pc=>state.activePartyIds.includes(pc.id));
  assert.equal(party.length,4);
  assert.ok(party.every(pc=>pc.level===session.levelRange.min));
  assert.equal(sessionLaunchIssue(state,session,party),undefined,session.id);
  // Actual tutorial map, actual roster, deterministic ordinary PC turn.
  // No invented statistics, teleported actors, or fabricated damage.
  if(number===0){
   const node=session.nodes['node-s0-training'];
   assert.ok(node.type==='combat');
   const encounter=node.encounter;
   const initialized=initializeEncounterWithExploration(party,encounter,[], 'none',[],{next:()=>.5});
   const tileMap=buildTileMap(encounter.terrainTiles??[]);
   let snapshot=initialCombatantSnapshot(initialized.combatants);
   const valeros=snapshot.state.find(a=>a.sourceCharacterId==='iconic-valeros');
   const target=snapshot.state.find(a=>a.side==='enemy');
   assert.ok(valeros&&target,'Tutorial must spawn the actual fighter and automaton');
   assert.equal(snapshot.state.filter(a=>a.side==='enemy').length,1);
   const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[...(encounter.lightSources??[]),...initialized.extraLightSources],darknessZones:encounter.darknessZones??[],round:1,turnOwnerId:valeros.id,defensiveWindows:true,outcomeWindows:true}};
   let moved=0;
   for(let step=0;step<2;step++){
    const actor=snapshot.state.find(a=>a.id===valeros.id)!;
    const distance=(x:number,y:number)=>getPf2eDistanceFt(x,y,target.x,target.y);
    const weapon=actor.weapons.find(w=>!w.isRanged&&strikePilotIssues(snapshot.state,actor.id,target.id,w.id,geometry.strike,'ordinary',1).length===0);
    if(weapon)break;
    const choices=[...computeReachableCells(actor,encounter,tileMap,snapshot.state,'stride')].flatMap(([key,cell])=>{
     const [x,y]=key.split(',').map(Number);
     if(cell.cost<=0||distance(x,y)>=distance(actor.x,actor.y))return [];
     const plan=planGroundMovement(snapshot.state,actor.id,'stride',x,y,geometry,cell.path);
     return plan.route==='resolver'?[{x,y,path:cell.path}]:[];
    }).sort((a,b)=>distance(a.x,a.y)-distance(b.x,b.y));
    const destination=choices[0];
    assert.ok(destination,'No native approach to the tutorial automaton');
    const result=dispatchCombatAction(snapshot,moveRequest('early-tutorial-move-'+step,actor.id,'stride',destination.x,destination.y,destination.path),snapshot.revision,geometry,{next:()=>.99});
    assert.equal(result.route.route,'resolver');
    if(result.route.route!=='resolver')throw Error('Tutorial Stride not native');
    assert.equal(result.route.result.status,'completed');
    snapshot=result.snapshot;
    const after=snapshot.state.find(a=>a.id===actor.id)!;
    assert.equal(after.actionsRemaining,actor.actionsRemaining-1);
    assert.deepEqual([after.x,after.y],[destination.x,destination.y]);
    moved++;
   }
   const actor=snapshot.state.find(a=>a.id===valeros.id)!;
   const choices=actor.weapons.filter(w=>!w.isRanged);
   const weapon=choices.find(w=>strikePilotIssues(snapshot.state,actor.id,target.id,w.id,geometry.strike,'ordinary',1).length===0);
   assert.ok(moved>0,'Tutorial should demonstrate ordinary movement');
   assert.ok(weapon,'No native melee Strike: '+choices.map(w=>w.name+': '+strikePilotIssues(snapshot.state,actor.id,target.id,w.id,geometry.strike,'ordinary',1).join(', ')).join('; '));
   const strike=dispatchCombatAction(snapshot,strikeRequest('early-tutorial-strike',actor.id,target.id,weapon.id),snapshot.revision,geometry,{next:()=>.99});
   assert.equal(strike.route.route,'resolver');
   if(strike.route.route!=='resolver')throw Error('Tutorial Strike not native');
   assert.equal(strike.route.result.status,'completed');
   assert.equal(strike.snapshot.state.find(a=>a.id===actor.id)?.actionsRemaining,actor.actionsRemaining-1);
   assert.ok(strike.snapshot.state.find(a=>a.id===target.id)!.currentHp<target.currentHp,'Native Strike must damage the automaton');
  }
  // Both real Session 2 hazard search locations; the spear is disarmed using
  // the actual roster's owned toolkit and rank. No fabricated hero stats.
  if(number===2){
   const searchParty=party.map(pc=>({...pc,explorationActivity:'Search' as const}));
   for(const sceneId of ['node-s2-sewer-culvert','node-s2-townhouse-entry']){
    const scene=session.nodes[sceneId];assert.ok(scene.type==='exploration');
    const empty={states:{},flags:[]};
    const choices=hazardSearchChoices(scene,empty,searchParty,{});
    assert.ok(choices?.actors.length,sceneId+' no eligible Search actor');
    const scout=choices.actors[0];
    const found=attemptHazardSearch(scene,empty,searchParty,{},scout.id,()=>20);
    assert.ok(found?.discovered,sceneId+' discovery failed');
    const state={states:{[found.placementId]:found.state},flags:[found.flag]};
    assert.equal(attemptHazardSearch(scene,state,searchParty,{},scout.id,()=>{throw Error('Repeated discovery consumed a die');}),undefined);
    if(sceneId==='node-s2-townhouse-entry'){
     // Trusted access/trigger authority supplied by this boundary fixture.
     const authority={accessAndToolkitReady:true,triggerSettlementReady:true};
     const disabler=party.find(pc=>prepareHazardDisable(scene,state,pc,{},authority));
     assert.ok(disabler,'Default party lacks legal spear disable with toolkit');
     const disabled=attemptCampaignHazardDisable(scene,state,disabler,{},authority,'early-spear-disable',()=>20);
     assert.equal(disabled?.state.phase,'disabled');
     assert.equal(attemptCampaignHazardDisable(scene,{...state,states:{[found.placementId]:disabled!.state}},disabler,{},authority,'early-spear-repeat',()=>{throw Error('Disabled hazard rolled again');}),undefined);
    }
   }
  }
  // Probe real authored social/physical approaches with the same legal
  // levelled roster that is about to launch, independently of the route chosen.
  for(const scene of Object.values(session.nodes)){
   if(scene.type==='influence')for(const npc of scene.npcs){
    for(const options of [npc.discoverySkills,npc.influenceSkills]){
     const available=options.flatMap(option=>{
      const actor=bestChallengeActor(party,option.skill);
      return actor?[{actor,option}]:[];
     });
     assert.ok(available.length,scene.id+'/'+npc.id+' no legal skill option');
     for(const {actor,option} of available){
      const high=resolveChallengeCheck(actor,option.skill,option.dc,()=>20);
      const low=resolveChallengeCheck(actor,option.skill,option.dc,()=>1);
      assert.ok(high&&low,scene.id+'/'+npc.id+' skill resolution failed');
      assert.equal(high.natural,20);
      assert.equal(low.natural,1);
      assert.equal(resolveChallengeCheck({...actor,currentHp:0},option.skill,option.dc,()=>{throw Error('Incapacitated actor consumed a die');}),undefined);
     }
    }
   }
   if(scene.type==='chase')for(const obstacle of scene.obstacles){
    const eligible=party.map(pc=>pc.id);
    const choices=obstacle.approaches.filter(approach=>!approach.ropeClimb).flatMap(approach=>{
     const check=infiltrationApproachCheck(approach,party,eligible);
     return check?[{approach,check}]:[];
    });
    assert.ok(choices.length,scene.id+'/'+obstacle.id+' no legal ordinary approach');
    for(const {approach,check} of choices){
     const result=rollChaseApproach(approach,party,eligible,check.actor.id,()=>20);
     assert.ok(result?.kind==='skill',scene.id+'/'+approach.id+' unresolved check');
     assert.equal(result.natural,20);
     assert.equal(rollChaseApproach(approach,party,[],check.actor.id,()=>{throw Error('Ineligible actor consumed a die');}),undefined);
    }
   }
  }
  // Actual spectral-watch checks must produce the peaceful alternate route
  // only on success. Failure still permits the ordinary combat route.
  if(number===2){
   const scene=session.nodes['node-s2-townhouse-entry'];
   assert.ok(scene.type==='exploration');
   const hotspot=scene.hotspots.find(h=>h.id==='hs-s2-repose')!;
   const check=resolveExplorationCheck(hotspot,party,'auto');
   assert.ok(check,'No legal burial-rite check');
   for(const die of [1,20]){
    const result=resolveExplorationAttempt(hotspot,check,()=>die);
    assert.ok(result?.check);
    assert.equal(result.succeeded,die===20);
    const ref={current:{} as Record<string,string>};
    assert.equal(reserveExplorationResult(ref,scene,hotspot.id,result.narrative),true);
    const flags=result.succeeded?[hotspot.setFlagOnSuccess!]:[];
    const exit={flags,visitedLeadIds:[],discoveredMarkerIds:[],hotspotResults:ref.current};
    assert.equal(sceneExitIssue(session,scene.id,scene.nextNodeId,exit),undefined);
    assert.equal(resolveSceneRoute(session,scene.id,scene.nextNodeId,flags).targetId,die===20?'node-s2-cellar-climax':'node-s2-upper-house-combat');
    assert.equal(reserveExplorationResult(ref,scene,hotspot.id,result.narrative),false);
   }
  }
  const active={...state,activeSessionId:session.id};
  const flags:string[]=[],visited:string[]=[],leads:string[]=[],ledger:XpLedgerEntry[]=[];
  let id=session.startNodeId;
  let actualChecks=0;
  for(let step=0;step<100;step++){
   const node:SessionNode=session.nodes[id];
   assert.ok(node,'Unknown scene: '+id);
   visited.push(id);
   if(node.type==='debrief')break;
   const ref={current:{} as Record<string,string>};
   const exitState=()=>({flags,visitedLeadIds:leads,discoveredMarkerIds:[],hotspotResults:ref.current,xpLedger:ledger});
   let target:string;
   let authorizedLeadId:string|undefined;
   if(node.type==='hub'){
    if(hubSegmentsSpent(node,leads)<(node.minTimeSegmentsRequired??0)){
     assert.ok(sceneExitIssue(session,id,node.climaxNodeId,exitState()),id+' premature climax');
     const lead=node.leads.find(l=>selectedLeads[number]?.includes(l.id)&&!leads.includes(l.id)&&hubLeadAvailable(node,l,leads,flags));
     assert.ok(lead,id+' no available ordinary lead');
     target=lead.targetNodeId;authorizedLeadId=lead.id;
    }else target=node.climaxNodeId;
   }else{
    if(node.type==='infiltration')throw Error('Choose an explicit infiltration fixture: '+id);
    assert.ok(node.nextNodeId,id+' missing next scene');
    target=node.nextNodeId;
    if(node.type==='exploration'){
     const attempt=(hotspot:ExplorationHotspot,die:number)=>{
      if(hotspot.utilitySpell||hotspot.squeeze||hotspot.animalEmpathy||ref.current[hotspot.id])return false;
      const check=resolveExplorationCheck(hotspot,party,'auto');
      if(requiresExplorationCheck(hotspot)&&!check)return false;
      const result=resolveExplorationAttempt(hotspot,check,()=>die);
      if(!result)return false;
      assert.ok(result.narrative,id+'/'+hotspot.id+' missing outcome');
      assert.equal(reserveExplorationResult(ref,node,hotspot.id,result.narrative),true);
      assert.equal(reserveExplorationResult(ref,node,hotspot.id,result.narrative),false);
      if(result.check)actualChecks++;
      if(result.succeeded&&hotspot.setFlagOnSuccess&&!flags.includes(hotspot.setFlagOnSuccess))flags.push(hotspot.setFlagOnSuccess);
      return true;
     };
     if(explorationLock(node,ref.current))assert.ok(sceneExitIssue(session,id,target,exitState()),id+' unattempted gate');
     for(const group of node.requiredAttemptGroups??[]){
      assert.ok(node.hotspots.filter(h=>h.exclusiveGroup===group).some(h=>attempt(h,10)),id+' no legal check for '+group);
     }
     for(const hotspot of node.hotspots){
      if(!explorationLock(node,ref.current)&&Object.keys(ref.current).length>0)break;
      attempt(hotspot,1);
     }
     assert.equal(explorationLock(node,ref.current),null,id+' required investigations cannot be completed');
    }
    if(node.type==='combat'){
     assert.ok(sceneExitIssue(session,id,target,exitState()),id+' unearned victory');
     flags.push(combatCompletionFlag(session.id,id),node.victoryFlag);
     ledger.push({id:'xp-combat-'+id,label:node.title,xp:node.encounter.xpReward??0,category:'combat'});
    }
    if(node.type==='influence'||node.type==='chase'){
     assert.ok(sceneExitIssue(session,id,target,exitState()),id+' unresolved challenge');
     const receipt=reserveChallengeCompletion(node,id,flags);
     assert.ok(receipt,id+' cannot reserve challenge completion');
     flags.push(...receipt);
    }
   }
   assert.equal(sceneExitIssue(session,id,target,exitState(),authorizedLeadId),undefined,id+' -> '+target);
   if(authorizedLeadId)leads.push(authorizedLeadId);
   const route=resolveSceneRoute(session,id,target,flags);
   flags.push(...route.earned);
   id=route.targetId;
  }
  const debrief=session.nodes[id];
  assert.ok(debrief?.type==='debrief',session.id+' never reached debrief');
  assert.ok(actualChecks>0,session.id+' no real skill checks');
  const earned=ledger.reduce((sum,item)=>sum+item.xp,0);
  const record=buildCompletedSessionRecord({campaign:active,session,party,visitedLeadIds:leads,noticedSeeds:[],totalEarnedXp:earned,lootFound:[],purchasedConsumablesByPc:{},consumablesUsedByPc:{},sessionFlags:flags,trialActiveMs:0,trialTimingPartial:false,xpLedger:ledger,visitedNodes:visited,adjudicationNotes:[],storyChoices:[],reflection:{id:'early-journey-fixture',question:'What happened?',reason:'fixture'},debrief});
  assert.equal(sessionCompletionIssue(active,record),undefined);
  const gain={faction:debrief.factionAffected,amount:debrief.reputationAward};
  const hp=Object.fromEntries(party.map(pc=>[pc.id,pc.currentHp]));
  state=settleCompletedSession(active,record,flags,[],gain,hp);
  assert.equal(state.completedSessions.length,number+1);
  assert.equal(settleCompletedSession(state,record,flags,[],gain,hp),state);
  const nextSession=state.sessions.find(s=>s.sessionNumber===number+1)!;
  for(const pcId of state.activePartyIds){
   const pc=state.roster.find(p=>p.id===pcId)!;
   if(pc.level>=nextSession.levelRange.min)continue;
   const review=reviewCampaignLevelUp(state,pc);
   assert.ok(review.ok,pc.name+' level-up: '+(!review.ok?review.reason:''));
   const advanced=commitCampaignLevelUp(state,pcId,undefined,undefined,'2026-12-11T00:00:00Z');
   assert.notEqual(advanced,state,pc.name+' advancement did not settle');
   const updated=advanced.roster.find(p=>p.id===pcId)!;
   assert.equal(updated.level,pc.level+1,pc.name);
   assert.ok(updated.maxHp>pc.maxHp,pc.name+' no HP advancement');
   state=advanced;
  }
  state=migrateCampaignState(JSON.parse(JSON.stringify(state)));
  const upgraded=state.roster.filter(pc=>state.activePartyIds.includes(pc.id));
  assert.equal(sessionLaunchIssue(state,nextSession,upgraded),undefined,nextSession.id);
  console.log('Early campaign route',number,'scenes',visited.length,'real skill checks',actualChecks,'combat outcome fixtures',ledger.length,'level',upgraded[0].level);
 }
}
