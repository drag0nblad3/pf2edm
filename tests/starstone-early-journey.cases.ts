import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {resolveSceneRoute,sceneExitIssue} from '../src/lib/campaigns/sceneRoutes';
import {buildCompletedSessionRecord} from '../src/lib/campaigns/sessionDebrief';
import {settleCompletedSession,sessionCompletionIssue} from '../src/lib/campaigns/sessionSettlement';
import {sessionLaunchIssue} from '../src/lib/campaigns/sessionLaunch';
import {migrateCampaignState} from '../src/lib/campaigns/stateMigration';
import type {XpLedgerEntry} from '../src/lib/campaigns/sessionProgress';
import {resolveExplorationCheck,resolveExplorationAttempt,requiresExplorationCheck,explorationLock} from '../src/lib/campaignExploration';
import {reserveExplorationResult} from '../src/lib/campaigns/explorationAttempts';
import {reserveChallengeCompletion} from '../src/lib/campaigns/challengeSettlement';
import {combatCompletionFlag} from '../src/lib/campaigns/sceneRoutes';
import {hubLeadAvailable,hubSegmentsSpent} from '../src/lib/campaigns/hubProgress';
import {commitCampaignLevelUp,reviewCampaignLevelUp} from '../src/lib/campaigns/campaignLevelUp';
import type {Combatant,ExplorationHotspot,SessionNode} from '../src/types/pf2e';
import {bestChallengeActor,resolveChallengeCheck} from '../src/lib/campaigns/challengeChecks';
import {infiltrationApproachCheck,rollChaseApproach} from '../src/lib/campaigns/infiltrationSkillChecks';
import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
import {buildTileMap,getPf2eDistanceFt} from '../src/lib/rules/combat/gridGeometry';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {planGroundMovement} from '../src/lib/rules/integration/groundMovement';
import {strikePilotIssues} from '../src/lib/rules/integration/atomicStrike';
import {hazardSearchChoices,attemptHazardSearch} from '../src/lib/campaigns/hazardSearch';
import {sideOfficeChoices,ordinarySideOfficeProjection} from '../src/lib/campaigns/sideOfficeHazard';
import {planHazardAttempt} from '../src/lib/campaigns/hazardAttemptTransaction';
import {pendingHazardStrike} from '../src/lib/campaigns/hazardInteraction';
import {settleReservedHazardStrike} from '../src/lib/rules/exploration/hazardSettlement';
import {projectHazardCheckpoint} from '../src/lib/campaigns/hazardCheckpoint';
import {nooseChoices,planNooseAction,nooseCheckpointIssue} from '../src/lib/campaigns/nooseCampaign';
import {explorationCheckpointIssue} from '../src/lib/campaigns/explorationAttempts';
import {newRestClock} from '../src/lib/restTracking';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {setInventoryItemCarryState} from '../src/lib/inventoryState';
import {ownedToolkit} from '../src/lib/equipmentToolkits';
import type {SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';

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
    const actor:Combatant=snapshot.state.find(a=>a.id===valeros.id)!;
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
   const defeated=strike.snapshot.state.find(a=>a.id===target.id)!;
   assert.equal(defeated.currentHp,0);
   assert.ok(defeated.defeated,'Tutorial victory must come from native damage');
   console.log('Tutorial native action simulation: '+moved+' Strides, one Strike; automaton HP '+target.currentHp+' -> '+defeated.currentHp);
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
    const progress:SavedSessionProgress={
     currentNodeId:sceneId,visitedNodes:[sceneId],visitedLeadIds:[],timeSegmentsUsed:0,sessionFlags:[found.flag],noticedSeeds:[],adjudicationNotes:[],
     partyIds:party.map(pc=>pc.id),partyHp:Object.fromEntries(party.map(pc=>[pc.id,pc.currentHp])),
     partyConditions:Object.fromEntries(party.map(pc=>[pc.id,pc.persistentConditions??[]])),
     partyCasters:Object.fromEntries(party.map(pc=>[pc.id,pc.spellcasters])),
     partyFocus:Object.fromEntries(party.map(pc=>[pc.id,pc.focusPointsCurrent??0])),
     partyHeroPoints:Object.fromEntries(party.map(pc=>[pc.id,1])),
     lootFound:[],consumablesUsedByPc:{},restClock:newRestClock(),xpLedger:[],hotspotResults:{},squeezeProgress:{},
     simpleHazardStates:{[found.placementId]:found.state},simpleHazardReceipts:{},
     convTurnId:null,convTranscript:[],convCompleted:false,askedOptionIds:[],
    };
    if(sceneId==='node-s2-townhouse-entry'){
     // Production side-office availability checks actual accessible toolkit,
     // free hands and defensive projection before offering Disable.
     const initiallyReady=sideOfficeChoices(scene,progress,party).filter(choice=>choice.disable);
     console.log('Spear ready disablers before equipment preparation: '+initiallyReady.length);
     // In exploration, prepare the actual owned tools through the inventory
     // owner. Do not mint a toolkit, raise proficiency, or bypass hand limits.
     const preparedParty=party.map(pc=>{
      if(initiallyReady.some(choice=>choice.id===pc.id))return pc;
      const kit=ownedToolkit([pc],'thievery');
      if(!kit)return pc;
      let prepared=pc;
      for(const item of ensureCharacterInventory(pc).filter(i=>i.carryState==='held'&&i.id!==kit.itemId)){
       const stowed=setInventoryItemCarryState(prepared,item.id,'stowed');
       assert.ok(stowed.ok,pc.name+' cannot stow '+item.name);
       prepared=stowed.sheet;
      }
      const worn=setInventoryItemCarryState(prepared,kit.itemId,'worn');
      assert.ok(worn.ok,pc.name+' cannot ready owned toolkit');
      return worn.sheet;
     });
     const disabler=preparedParty.find(pc=>sideOfficeChoices(scene,progress,preparedParty).some(choice=>choice.id===pc.id&&choice.disable));
     assert.ok(disabler,'No legal spear disable even after legitimate equipment preparation');
     const request={kind:'disable' as const,actor:disabler,authority:{accessAndToolkitReady:true,triggerSettlementReady:true},transactionId:'early-spear-disable'};
     const disabled=planHazardAttempt(session,progress,request,()=>20);
     assert.equal(disabled?.progress.simpleHazardStates?.[found.placementId].phase,'disabled');
     assert.equal(disabled?.progress.restClock?.totalMinutes,.1);
     console.log('Spear native disable: '+disabler.name+', '+disabled?.progress.simpleHazardStates?.[found.placementId].phase);
     assert.equal(planHazardAttempt(session,disabled!.progress,request,()=>{throw Error('Disabled hazard rolled again');}),undefined);
     // A separate branch triggers the same authored spear against a real
     // scout. Reproject the saved reservation rather than inventing AC/HP.
     const entrant=party.find(pc=>sideOfficeChoices(scene,progress,party).some(choice=>choice.id===pc.id));
     assert.ok(entrant,'No legal side-office scout');
     const entry=planHazardAttempt(session,progress,{kind:'entry',actor:entrant,transactionId:'early-spear-entry',pressureConfirmed:true,triggerSettlementReady:true},()=>{throw Error('Pressure entry rolled before reservation');});
     assert.ok(entry);
     const reserved=JSON.parse(JSON.stringify(entry.progress)) as SavedSessionProgress;
     const ready=pendingHazardStrike(session,reserved,party,ordinarySideOfficeProjection);
     assert.ok(ready&&'strike' in ready.native.area.hazard);
     const resolved=settleReservedHazardStrike(ready.snapshot,ready.native.area.hazard,0,()=>ready.native.authority,{next:()=>.5});
     assert.ok(resolved);
     const projected=projectHazardCheckpoint(reserved,ready.native.area.hazard,ready.snapshot,resolved);
     assert.ok(projected,'Spear strike could not project to actual party save');
     assert.equal(projected.progress.simpleHazardStates?.[found.placementId].phase,'spent');
     assert.ok(projected.progress.partyHp[entrant.id]<=reserved.partyHp[entrant.id]);
     assert.equal(pendingHazardStrike(session,projected.progress,party,ordinarySideOfficeProjection),undefined);
     console.log('Spear native pressure entry: '+entrant.name+' HP '+reserved.partyHp[entrant.id]+' -> '+projected.progress.partyHp[entrant.id]);
    }else{
     // The existing noose unit fixture uses inflated HP; this probe uses the
     // actual level-two party, including the scout's real Escape modifier.
     const scout=party.find(pc=>pc.id==='iconic-valeros')!;
     const action={kind:'enter' as const,actorId:scout.id};
     assert.ok(nooseChoices(scene,progress,party).some(c=>c.action.kind==='enter'&&c.action.actorId===scout.id));
     const caught=planNooseAction(session,progress,party,action,'early-noose-enter',{next:()=>.35});
     assert.ok(caught?.nooseEncounter,'Real scout should be caught by ordinary hit');
     assert.ok(caught.partyHp[scout.id]<progress.partyHp[scout.id]);
     assert.ok(caught.partyHp[scout.id]>0,'Scout must survive this ordinary hit');
     const restored=JSON.parse(JSON.stringify(caught)) as SavedSessionProgress;
     assert.equal(nooseCheckpointIssue(session,restored,party.map(pc=>pc.id)),undefined);
     assert.equal(explorationCheckpointIssue(session,restored,party.map(pc=>pc.id)),undefined);
     const escaped=planNooseAction(session,restored,party,{kind:'escape'},'early-noose-escape',{next:()=>.99});
     assert.ok(escaped);
     assert.equal(escaped.nooseEncounter,undefined);
     assert.ok(!escaped.partyConditions?.[scout.id]?.some(c=>c.name==='Grabbed'));
     assert.equal(escaped.xpLedger?.filter(e=>e.id==='xp-hazard-'+found.placementId).length,1);
     assert.equal(nooseChoices(scene,escaped,party).length,0);
     console.log('Noose native trigger and Escape: '+scout.name+' HP '+progress.partyHp[scout.id]+' -> '+escaped.partyHp[scout.id]+', hazard XP '+escaped.xpLedger?.find(e=>e.id==='xp-hazard-'+found.placementId)?.xp);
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
  const record=buildCompletedSessionRecord({campaign:active,session,party,visitedLeadIds:leads,noticedSeeds:[],totalEarnedXp:earned,lootFound:[],purchasedConsumablesByPc:{},consumablesUsedByPc:{},sessionFlags:flags,trialActiveMs:0,trialTimingPartial:false,xpLedger:ledger,visitedNodes:visited,adjudicationNotes:[],storyChoices:[],reflection:{id:'early-journey-fixture',question:'What happened?',reason:'fixture'}},debrief);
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
