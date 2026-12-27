import {autonomousRequest} from '../../src/lib/rules/integration/autonomousTurn';
import {callCreature} from '../../src/lib/rules/integration/calledCreatures';
import {withoutGuests} from '../../src/lib/campaigns/encounterGuests';
import {deathBlastRequest,pendingDeathBlast} from '../../src/lib/rules/integration/deathBlast';
import {CUT_FREE,containmentRequest,rescueChoices} from '../../src/lib/rules/integration/internalContainmentActions';
import {containedById} from '../../src/lib/rules/effects/internalContainment';
import {planPullFree,stuckWeapon} from '../../src/lib/rules/integration/stuckWeapon';
import {planExpelWater,waterInLungs} from '../../src/lib/rules/integration/waterInLungs';
import {reconcileAquaticBreath} from '../../src/lib/rules/integration/aquaticBreath';
import {nativeSaveAbilityIndices} from '../../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {encounterOutcome} from '../../src/lib/rules/combat/encounterOutcome';
import {defaultHeadlessDecision} from '../../src/lib/rules/core/actionDecision';
import {projectLinkedCombatantEncounter} from '../../src/lib/rules/integration/linkedCombatants';
import {applyObjectiveAttempt,applyObjectiveReward,objectiveAttemptIssue,objectiveRequiredSuccesses,rollObjective,settleSustainedObjectives} from '../../src/lib/combatObjectives';
import {dieRollerFromRandom} from '../../src/lib/rules/resolution/checks';
import {updateLegacyCombatants} from '../../src/lib/rules/integration/basicCombatSnapshots';
import type {CharacterSheet,CombatEncounterData,Combatant,CampaignState} from '../../src/types/pf2e';
import type {ActionRequest,ReactionDecision} from '../../src/lib/rules/core/contracts';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
import {initializeEncounterWithExploration} from '../../src/lib/rules/combat/encounterInitialization';
import {buildTileMap,creatureDistanceFt,getPf2eDistanceFt} from '../../src/lib/rules/combat/gridGeometry';
import {computeReachableCells} from '../../src/lib/rules/combat/reachability';
import {canStandInFootprint} from '../../src/lib/rules/combat/gridGeometry';
import {cannotAct,hasCondition} from '../../src/lib/rules/combat/conditionState';
import {decideEnemyAction} from '../../src/lib/rules/combat/enemyAI';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,moveRequest,strikeRequest,standRequest,previewBasicAction,equipmentRequest,shieldRequest,type CombatantSnapshot} from '../../src/lib/rules/integration/basicCombatActions';
import {planGroundMovement,type GroundGeometry} from '../../src/lib/rules/integration/groundMovement';
import {strikePilotIssues} from '../../src/lib/rules/integration/atomicStrike';
import {nativeEnemyDecisionRequest} from '../../src/lib/rules/integration/enemyDecisionRequest';
import {projectBattlefieldTiles} from '../../src/lib/rules/integration/battlefieldObjects';
import {enemyPickupGeometry} from '../../src/lib/rules/integration/enemyPhysicalPickup';
import {executeEndTurn,resumeEndTurn,endTurnRequest} from '../../src/lib/rules/integration/nativeTurnBoundary';
import {restrictedSpellSessionAuthority} from '../../src/lib/rules/integration/restrictedSpellSession';
import {settleEncounter,type CombatCompletionPayload} from '../../src/lib/rules/integration/encounterSettlement';
import {chooseOffensiveSpell,executeOffensiveSpell} from '../../src/lib/rules/integration/autonomousSpells';
import {isOrdinaryHealingConsumable,healingDoseReadiness,routeNativeHealingConsumable} from '../../src/lib/rules/integration/nativeHealingConsumable';
import {battleMedicineRequest} from '../../src/lib/rules/integration/nativeBattleMedicine';
import {previewBattleMedicine} from '../../src/lib/rules/integration/battleMedicinePlan';
import {chooseNativeEnemyActivity,routeNativeDamageRequest} from '../../src/lib/rules/integration/nativeDamageRequest';

export type EncounterRun={status:'victory'|'defeat'|'blocked'|'limit';seed:number;round:number;actions:number;spellCasts:Record<string,number>;itemUses:Record<string,string[]>;settlement?:CombatCompletionPayload;completedObjectiveIds?:string[];reason?:string;actor?:string;hp:Record<string,number>;enemyHp:Record<string,number>};
const live=(a:Combatant)=>!a.defeated&&a.currentHp>0;
const player=(a:Combatant)=>a.side==='pc'&&!a.masterCombatantId;
const decision=(s:CombatantSnapshot,n:number):ReactionDecision=>defaultHeadlessDecision(s.pending!,n);
const distance=(a:Pick<Combatant,'x'|'y'>,b:Pick<Combatant,'x'|'y'>)=>getPf2eDistanceFt(a.x,a.y,b.x,b.y);
/** Guests fight like any hero, and the settlement forgets them as the session does. */
/** With every enemy down, somebody still inside one has to be cut out: walk there, then cut. */
function cutFreeRequest(state:readonly Combatant[],actor:Combatant,g:GroundGeometry,id:()=>string):ActionRequest|undefined{
 if(state.some(c=>c.side==='enemy'&&!c.defeated)||containedById(actor))return;
 const held=state.find(c=>c.side==='pc'&&!c.defeated&&containedById(c)),body=held&&state.find(c=>c.id===containedById(held));
 if(!held||!body)return;
 const [ready]=rescueChoices(state,actor.id,g.strike);
 if(ready)return containmentRequest(id(),actor.id,ready.id,CUT_FREE);
 const now=creatureDistanceFt(actor,body);
 if(now<=5)return;
 const [to]=[...computeReachableCells(actor,g.encounter,g.tileMap,[...state],'stride').keys()].map(k=>{const [x,y]=k.split(',').map(Number);return {x,y,away:creatureDistanceFt({...actor,x,y},body)};}).filter(p=>p.away<now&&planGroundMovement(state,actor.id,'stride',p.x,p.y,g).route==='resolver').sort((a,b)=>a.away-b.away);
 return to&&moveRequest(id(),actor.id,'stride',to.x,to.y);
}
export function simulateEncounter(campaign:CampaignState,heroes:CharacterSheet[],encounter:CombatEncounterData,flags:string[],seed:number,maxRounds=12,encounterStartSeconds=0):EncounterRun{
 const rng=new SeededRandom(seed),party=[...heroes,...structuredClone(encounter.guests??[])];
 let snapshot:CombatantSnapshot=initialCombatantSnapshot([]),round=1,actions=0,sequence=0,ownerId='';
 const spellCasts:Record<string,number>={},itemUses:Record<string,string[]>={};
 const completedObjectiveIds:string[]=[],objectiveProgress:Record<string,number>={};
 const report=(status:EncounterRun['status'],reason?:string):EncounterRun=>({status,seed,round,actions,spellCasts:{...spellCasts},itemUses:structuredClone(itemUses),...(reason?{reason}:{}),...(ownerId?{actor:ownerId}:{}),...(completedObjectiveIds.length?{completedObjectiveIds:[...completedObjectiveIds]}:{}),hp:Object.fromEntries(snapshot.state.filter(player).map(a=>[a.sourceCharacterId??a.id,a.currentHp])),enemyHp:Object.fromEntries(snapshot.state.filter(a=>a.side==='enemy').map(a=>[a.id,a.currentHp]))});
 try{
  const authority=restrictedSpellSessionAuthority(campaign,heroes);
  if(!authority.ok)return report('blocked','Restricted caster authority: '+authority.reason);
  const initial=initializeEncounterWithExploration(party,encounter,flags,'none',[],rng);
  snapshot=initialCombatantSnapshot(initial.combatants);
  const baseTiles=buildTileMap(encounter.terrainTiles??[]),lightSources=[...(encounter.lightSources??[]),...initial.extraLightSources],darknessZones=encounter.darknessZones??[];
  const first=snapshot.state.find(a=>!a.masterCombatantId&&!a.defeated);
  if(!first||!snapshot.state.some(player)||!snapshot.state.some(a=>a.side==='enemy'))return report('blocked','Encounter has no valid opposing actors');
  ownerId=first.id;
  const encounterLevel=Math.round(heroes.reduce((sum,p)=>sum+p.level,0)/Math.max(1,heroes.length));
  const id=()=>encounter.id+':'+seed+':'+(++sequence);
  const settle=(outcome:'victory'|'defeat')=>{
   const result=settleEncounter({party,combatants:snapshot.state,initialRestrictedAuthority:authority.authority,encounter,completedObjectiveIds,battleOutcome:outcome,round,encounterStartSeconds,consumablesUsedByPc:itemUses,adjudicationNotes:[]});
   return result.ok?{...report(outcome),settlement:withoutGuests(result.payload,(encounter.guests??[]).map(g=>g.id))}:report('blocked','Encounter settlement: '+result.reason);
  };
  while(round<=maxRounds&&sequence<maxRounds* Math.max(1,snapshot.state.length)*12){
   const fallen=pendingDeathBlast(snapshot.state,{encounter}),outcome=fallen?'active':encounterOutcome(snapshot.state,encounter,completedObjectiveIds);
   if(outcome!=='active')return settle(outcome);
   // Secondary objectives, with the battle board's own gates and rewards.
   for(const obj of encounter.objectives??[])if(obj.kind==='survive_rounds'&&!completedObjectiveIds.includes(obj.id)&&round>=objectiveRequiredSuccesses(obj)){
    completedObjectiveIds.push(obj.id);
    if(obj.tacticalReward==='pc_blessed')snapshot=updateLegacyCombatants(snapshot,state=>state.map(c=>c.side==='pc'?applyObjectiveReward(c,obj):c));
    if(encounterOutcome(snapshot.state,encounter,completedObjectiveIds)==='victory')return settle('victory');
   }
   const actor=snapshot.state.find(a=>a.id===ownerId);
   if(!actor)return report('blocked','Turn owner disappeared');
   // Mirror the live board: encounter movement carries hazard, fall and
   // hidden-movement authority (TacticalCombatBoard boardStrikeGeometry).
   // Like the live board: terrain from battlefield objects (thrown crates).
   const tileMap=projectBattlefieldTiles(encounter,snapshot.receipts,snapshot.state,baseTiles);
   const board=projectLinkedCombatantEncounter(encounter,snapshot.state);
   let geometry:GroundGeometry={encounter:board,tileMap,movementConsequences:{encounterLevel,hazardsDisabled:(encounter.objectives??[]).some(o=>o.tacticalReward==='disable_hazards'&&completedObjectiveIds.includes(o.id)),turnOwnerId:ownerId},strike:{encounter:board,tileMap,lightSources,darknessZones,round,turnOwnerId:ownerId,nowSeconds:encounterStartSeconds+(round-1)*6,defensiveWindows:true,outcomeWindows:true}};
   const called=fallen?undefined:callCreature(snapshot.state,encounter,round,tileMap,actor.id);
   if(called){snapshot=updateLegacyCombatants(snapshot,()=>called.state);actions++;continue;}
   if(actor.side==='enemy')geometry=enemyPickupGeometry(snapshot,actor,geometry);
   let request:ActionRequest|undefined;
   if(fallen)request=deathBlastRequest(id(),fallen.id);
   else if(live(actor)&&!cannotAct(actor)&&actor.actionsRemaining>0){
    if(actor.side==='enemy'){
     const activityId=id(),g=geometry.strike!;
     const candidate=chooseNativeEnemyActivity(snapshot,actor.id,activityId,g);
     if(candidate){
      let routed=routeNativeDamageRequest(snapshot,candidate,g,rng)?.route;
      for(let n=0;routed?.kind==='native'&&routed.result.snapshot.pending&&n<12;n++){
       const pending=routed.result.snapshot;
       routed=routeNativeDamageRequest(pending,candidate,g,rng,decision(pending,n))?.route;
      }
      if(routed?.kind!=='native'||!['completed','disrupted'].includes(routed.result.status)||routed.result.snapshot.pending)return report('blocked','Enemy activity '+candidate.actionId+': '+(routed?.kind==='native'?routed.result.status:routed?.reason??'unsupported'));
      snapshot=routed.result.snapshot;actions++;continue;
     }
     const d=decideEnemyAction(actor,snapshot.state,encounter,tileMap,round,lightSources,darknessZones,{...geometry,nativeSaveAbilityIndices:nativeSaveAbilityIndices(actor,geometry.strike!)},()=>rng.next());
     if(d.type==='move'||d.type==='fly'){
      if(d.destX===undefined||d.destY===undefined)return report('blocked','Enemy movement lacks destination');
      const mode=d.type==='fly'?'fly':d.moveMode??'stride';
      const plan=planGroundMovement(snapshot.state,actor.id,mode,d.destX,d.destY,geometry);
      if(plan.route!=='resolver')return report('blocked','Enemy movement: '+plan.reason);
      request=moveRequest(id(),actor.id,mode,d.destX,d.destY);
     }else if(d.type!=='end'){
      request=nativeEnemyDecisionRequest(id(),actor,d);
      if(!request){const ab=d.type==='ability'&&d.abilityIndex!==undefined?actor.abilities?.[d.abilityIndex]:undefined;return report('blocked','Enemy decision lacks native request: '+d.type+(ab?' ('+ab.name+', '+ab.type+')':''));}
     }
    }else if(waterInLungs(actor)){
     const coughed=planExpelWater(snapshot.state,actor.id,ownerId,Math.floor(rng.next()*20)+1,a=>reconcileAquaticBreath(a,tileMap));
     if(!coughed)return report('blocked','A drowning hero cannot save');
     snapshot=updateLegacyCombatants(snapshot,()=>coughed.state);actions++;continue;
    }else if(cutFreeRequest(snapshot.state,actor,geometry,id)){
     request=cutFreeRequest(snapshot.state,actor,geometry,id);
    }else if(stuckWeapon(actor)&&!actor.weapons.some(w=>!w.isRanged&&w.weaponCategory!=='unarmed'&&!stuckWeapon(actor,w.id))&&planPullFree(snapshot.state,actor.id,ownerId,20)){
     // With another weapon to hand it fights on; the stuck one can wait.
     const pulled=planPullFree(snapshot.state,actor.id,ownerId,Math.floor(rng.next()*20)+1)!;
     snapshot=updateLegacyCombatants(snapshot,()=>pulled.state);actions++;continue;
    }else{
     const g=geometry.strike!;
     // Only use actual inventory instances. Draw is a native action; the
     // next turn iteration rechecks readiness before drinking.
     if(actor.currentHp<actor.maxHp*.55){
      const item=actor.consumables?.find(i=>isOrdinaryHealingConsumable(i)&&i.usedThisSession<i.quantity);
      if(item){
       const readiness=healingDoseReadiness(actor,item);
       if(readiness.held){
        const tx=id();
        let route=routeNativeHealingConsumable(snapshot,tx,actor.id,item.id,g,rng);
        if(route.kind==='native'){
         for(let n=0;route.kind==='native'&&route.result.snapshot.pending&&n<12;n++){
          const pending=route.result.snapshot;
          route=routeNativeHealingConsumable(pending,tx,actor.id,item.id,g,rng,decision(pending,n));
         }
         if(route.kind!=='native'||!['completed','disrupted'].includes(route.result.status)||route.result.snapshot.pending)return report('blocked','Healing item '+item.name+' did not settle');
         const after=route.result.snapshot.state.find(a=>a.id===actor.id)?.consumables?.find(i=>i.id===item.id);
         if(after&&after.usedThisSession>item.usedThisSession&&actor.sourceCharacterId&&!item.infused)(itemUses[actor.sourceCharacterId]??=[]).push(item.name);
         snapshot=route.result.snapshot;actions++;continue;
        }
       }else if(readiness.link&&readiness.link.drawAllowed){
        const draw=equipmentRequest(id(),actor.id,'basic:draw',{kind:'item',itemId:readiness.link.id});
        const pre=previewBasicAction(snapshot,draw,geometry);
        if(pre.route==='resolver'&&pre.result.allowed)request=draw;
       }
      }
     }
     if(!request){
      for(const target of snapshot.state.filter(a=>a.side==='pc'&&!a.defeated&&a.currentHp<a.maxHp*.55)){
       const medicine=previewBattleMedicine(actor,target,tileMap,round,g.nowSeconds);
       if(!medicine.ok)continue;
       const req=battleMedicineRequest(id(),actor.id,target.id,medicine.tiers[0].dc);
       const pre=previewBasicAction(snapshot,req,geometry);
       if(pre.route==='resolver'&&pre.result.allowed){request=req;break;}
      }
     }
     const obj=request?undefined:encounter.objectives?.find(o=>!(o.kind==='sustain_rounds'&&objectiveProgress[o.id]===round)&&!objectiveAttemptIssue(o,actor,snapshot.state,round,completedObjectiveIds));
     if(obj){
      const attempt=rollObjective(obj,actor,objectiveProgress[obj.id]??0,dieRollerFromRandom(rng)(20),round);
      objectiveProgress[obj.id]=attempt.progress;
      snapshot=updateLegacyCombatants(snapshot,state=>applyObjectiveAttempt(state,obj,actor.id,attempt.complete,round,attempt.gain));actions++;
      if(attempt.complete){completedObjectiveIds.push(obj.id);if(encounterOutcome(snapshot.state,encounter,completedObjectiveIds)==='victory')return settle('victory');}
      continue;
     }
     const cast=request?undefined:chooseOffensiveSpell(snapshot,actor,geometry.strike!,id());
     if(cast){
      const resolved=executeOffensiveSpell(snapshot,cast,geometry.strike!,rng);
      if(resolved.status!=='completed'&&resolved.status!=='disrupted')return report('blocked','Spell '+cast.name+': '+JSON.stringify('issues' in resolved?resolved.issues:resolved.status).slice(0,500));
      if(resolved.snapshot.pending||resolved.snapshot.revision<=snapshot.revision)return report('blocked','Spell failed to settle: '+cast.name);
      snapshot=resolved.snapshot;actions++;
      const key=cast.name+' (rank '+cast.rank+', '+cast.kind+')';spellCasts[key]=(spellCasts[key]??0)+1;
      continue;
     }
     request??=autonomousRequest(snapshot,actor,geometry,id());
     if(!request&&actor.shield){const raise=shieldRequest(id(),actor.id);const pre=previewBasicAction(snapshot,raise,geometry);if(pre.route==='resolver'&&pre.result.allowed)request=raise;}
    }
   }
   if(request){
    let result=dispatchCombatAction(snapshot,request,snapshot.revision,geometry,rng);
    for(let n=0;result.snapshot.pending&&n<12;n++)result=resumeCombatAction(result.snapshot,decision(result.snapshot,n),result.snapshot.revision,geometry,rng);
    if(result.route.route!=='resolver')return report('blocked',request.actionId+' routed to '+result.route.route);
    if(result.route.result.status!=='completed'&&result.route.result.status!=='disrupted')return report('blocked',request.actionId+" by "+actor.name+" "+JSON.stringify(request.choices)+": "+JSON.stringify('issues' in result.route.result?result.route.result.issues:result.route.result.status).slice(0,500));
    if(result.snapshot.pending||result.snapshot.revision<=snapshot.revision)return report('blocked','Action failed to settle: '+request.actionId);
    snapshot=result.snapshot;actions++;continue;
   }
   const turnGeometry={turnOwnerId:ownerId,round,encounterId:encounter.id,encounterStartSeconds,sizeGeometry:{encounter,tileMap},auraGeometry:{encounter,lightSources,darknessZones}};
   let ended=executeEndTurn(snapshot,endTurnRequest(id(),ownerId,hasCondition(actor,'Dying')?'check':undefined),turnGeometry,snapshot.revision,rng);
   for(let n=0;ended.snapshot.pending&&n<12;n++)ended=resumeEndTurn(ended.snapshot,decision(ended.snapshot,n),turnGeometry,ended.snapshot.revision,rng);
   if(ended.status!=='completed')return report('blocked','End Turn: '+JSON.stringify('issues' in ended?ended.issues:ended.status).slice(0,500));
   const receipt=ended.snapshot.receipts.at(-1)?.changes.find(c=>c.type==='lifecycle.turn-boundary')?.data;
   if(typeof receipt?.nextIndex!=='number'||typeof receipt.nextRound!=='number')return report('blocked','Missing native turn receipt');
   snapshot=ended.snapshot;
   if(receipt.nextRound>round){const over=settleSustainedObjectives(snapshot.state,encounter,round,objectiveProgress,tileMap);if(over.state.length>snapshot.state.length)snapshot=updateLegacyCombatants(snapshot,()=>over.state);}
   round=receipt.nextRound;ownerId=snapshot.state[receipt.nextIndex]?.id??'';
  }
  return report('limit','Bounded ordinary policy did not settle within round/action budget');
 }catch(error){return report('blocked',error instanceof Error?error.message:String(error));}
}
