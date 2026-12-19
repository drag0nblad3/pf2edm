import {combatEffectClock} from './reviewedAuraBoundary';
import {gustingFlightChild} from './gustingSpell';
import {clingingFollowers,clingingStepFits} from './clingingAttachment';
import {reconcileAquaticBreath} from './aquaticBreath';
import {extinguishSubmergedFire} from './persistentDamage';
import {waterSprintLiveStep} from '../combat/waterSprint';
import {thrallOccupants} from './thrallLifecycle';
import {openingMoveProfile} from './gunslingerOpeningMove';
import {TAP_INTO_BLOOD,tapIntoBloodStepFt} from './sorcererTapIntoBlood';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {constructClimbSpeed,ownedConstructClimb} from './constructCompanion';
import {staticRegenerationAuthorityKey,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {jumpCells} from '../combat/jumping';
import type {Combatant} from '../../../types/pf2e';
import type {Json,RuleEvent,ReactionChoice} from '../core/contracts';
import {noEscapeChoices,noEscapeChange,noEscapeCompletionFacts,isNoEscapeChoice} from './noEscape';
import {scuttleChoices,scuttleChange,isScuttleCompletion,teamworkChoices,teamworkCompletionFacts} from './publishedScuttle';
import {createMovementWindowHandler,type MovementPoint} from './movementWindows';
import {movementTurnAllowed,type GroundGeometry} from './groundMovement';
import {actorFor,mutate} from './basicCombatState';
import {movementMode,FLY,SWIM} from './basicCombatRegistry';
import {movementTraversalProfile,movementTraversalStep} from '../combat/movementTraversal';
import {diagonalSteps} from '../combat/gridGeometry';
import {scamperUnderfoot} from '../../ancestryMovement';
import {reviewedFlySpeed,movementAllowanceFt,usesFlightForSneak,flightSneakAllowed,horizontalFlightStepFits} from '../combat/reachability';
import {getTileElevationFt,tileKey,checkCreatureLine,occupiedSquareKeys,canShareFootprint,footprintStepFits,cannotAct,hasCondition} from '../../combatEngine';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates,reactionStrikeDisrupts} from './legacyReactiveStrike';
import {markDisruptingReaction} from './manipulateReactionDriver';
import {strikePilotIssues,STRIKE} from './atomicStrike';
import {beginStrikePhase,resumeStrikePhase,defensiveCandidates,applyDefensiveReaction} from './strikeWindows';
import {resolveMovementEntry} from './movementEntryConsequences';
import {ladderClimbDc} from './transformedObjectItems';
import {beforeTerrainBalance,balanceDifficultCells} from './terrainBalance';
import {blockingMovementEnemies,startSpecialMovement,beforeSpecialMovementStep,finishSpecialMovement,resolveJumpStep} from './specialMovementChecks';

export function createBoardMovementHandler(geometry?:GroundGeometry){
const candidatesFor=(state:readonly Combatant[],actorId:string,event:RuleEvent)=>{
  const actor=actorFor(state,actorId);
  if(!actor||!geometry||cannotAct(actor))return [];
  const candidates=reactiveStrikeCandidates(actor,actor,state,'departure',(r,p)=>!checkCreatureLine(r,{...actor,...p},geometry.tileMap).blocked,geometry.strike);
  if(candidates.length&&!geometry.strike)throw Error('Reactive Strike execution not migrated');
  const rider=state.find(c=>c.id===actor.mountedRiderId&&c.mountedOnId===actor.id&&!c.defeated);
  return candidates.flatMap(({reactor,weapon,actionId})=>{
    if(strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length)throw Error('Unsupported Reactive Strike');
    // Other reaction Strike profiles (Stand Still, Disrupt Prey) name the profile in the id.
    if(actionId!=='reaction:reactive-strike')return [{choice:{id:JSON.stringify([event.id,reactor.id,weapon.id,actor.id,actionId]),eventId:event.id,reactorId:reactor.id,actionId} as ReactionChoice,weapon,targetId:actor.id}];
    const choice:ReactionChoice={id:JSON.stringify([event.id,reactor.id,weapon.id]),eventId:event.id,reactorId:reactor.id,actionId:'reaction:reactive-strike'};
    if(!rider)return [{choice,weapon,targetId:actor.id}];
    const option=(targetId:string)=>({choice:{...choice,id:JSON.stringify([event.id,reactor.id,weapon.id,targetId])},weapon,targetId});
    const choices=[option(actor.id)];
    if(!strikePilotIssues(state,reactor.id,rider.id,weapon.id,geometry.strike!,'reaction',0).length&&
       !checkCreatureLine(reactor,rider,geometry.tileMap).blocked)choices.push(option(rider.id));
    return choices;
  });
};
return createMovementWindowHandler<Combatant[]>({
  completionWindow:!!geometry?.strike,
  completionFacts:(state,i,path,events)=>geometry?{...teamworkCompletionFacts(state,i,path,events,geometry),...noEscapeCompletionFacts(state,i,path,geometry)}:{},
  authorityKey:staticRegenerationAuthorityKey(geometry?.strike?.regeneration),
  validateResume:state=>{const issue=nativeRegenerationIssue(state,geometry?.encounter.id,geometry?.strike?.regeneration);if(issue)throw Error(issue);},
  path:(_state,invocation)=>{
    const f=invocation.action.context.facts,raw=f['movement.path'],cost=f['movement.cost'];
    if(!geometry||f['movement.route']!=='resolver'||!Array.isArray(raw)||typeof cost!=='number')return null;
    const points:MovementPoint[]=[];
    for(const key of raw){
      if(typeof key!=='string')return null;
      const [x,y]=key.split(',').map(Number);
      points.push({x,y,zFt:getTileElevationFt(x,y,geometry.tileMap)});
    }
    const mode=movementMode(invocation.action.definition.id),jumping=mode==='leap'||mode==='quick_jump'||mode==='long_jump';
    return {points:jumping?[points[0],points[points.length-1]]:points,cost,suppressReactions:f['movement.suppressReactions']===true,...(jumping?{kind:'jump' as const}:{})};
  },
  position:(state,id)=>actorFor(state,id),
  canContinue:(state,invocation,next)=>{
    const actor=actorFor(state,invocation.action.context.actorId);
    if(!actor||!geometry||combatActionRestrictions(actor,{id:movementMode(invocation.action.definition.id),traits:['move']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return false;
    if(invocation.action.definition.id===FLY&&((reviewedFlySpeed(actor,geometry.strike?.nowSeconds??geometry.nowSeconds)===undefined&&!gustingFlightChild(actor,invocation))||!movementTurnAllowed(state,actor,geometry,'fly')||
      actor.mountedOnId||actor.mountedRiderId&&!actor.isMount||
      actor.conditions.some(c=>['Flying','Blinded','Controlled'].includes(c.name))))return false;
    if(invocation.action.definition.id===SWIM&&(!movementTurnAllowed(state,actor,geometry,'swim')||actor.mountedOnId||actor.mountedRiderId&&!actor.isMount||hasCondition(actor,'Flying')))return false;
    const mode=movementMode(invocation.action.definition.id);
    const flightSneak=mode==='sneak'&&usesFlightForSneak(actor);
    if(flightSneak&&(!flightSneakAllowed(actor,geometry.tileMap)||!movementTurnAllowed(state,actor,geometry,'fly')||!horizontalFlightStepFits(actor,next.x,next.y,geometry.tileMap)))return false;
    if(mode==='climb'&&constructClimbSpeed(actor)!==undefined&&!ownedConstructClimb(state,actor,geometry.strike?.turnOwnerId))return false;
    if(mode==='leap'||mode==='quick_jump'||mode==='long_jump')return jumpCells(actor,mode,geometry.encounter,geometry.tileMap,state,invocation.action.context.facts['movement.assured']===true,geometry.strike?.nowSeconds??geometry.nowSeconds).has(tileKey(next.x,next.y));
    const followers=new Set(clingingFollowers(actor,state).map(a=>a.id));
    if(!clingingStepFits(actor,actor,next,state,geometry.encounter,geometry.tileMap))return false;
    const projected={...actor,...next};
    if(!footprintStepFits(actor,projected,geometry.encounter,geometry.tileMap)||(invocation.action.definition.id!==FLY&&!geometry.movementConsequences&&occupiedSquareKeys(projected).some(k=>geometry.tileMap.get(k)?.terrain==='hazard')))return false;
    const raw=invocation.action.context.facts['movement.path'];
    const final=Array.isArray(raw)&&raw[raw.length-1]===tileKey(next.x,next.y);
    if(actor.mountedRiderId){const rider=state.find(c=>c.id===actor.mountedRiderId);if(!rider||rider.defeated||rider.mountedOnId!==actor.id||rider.x!==actor.x||rider.y!==actor.y||rider.zFt!==actor.zFt)return false;}
    const thralls=thrallOccupants(state);
    if(thralls.some(t=>t.side!==actor.side&&occupiedSquareKeys(t).some(key=>occupiedSquareKeys(projected).includes(key))))return false;
    const blockers=blockingMovementEnemies(actor,next,state).filter(c=>!followers.has(c.id));
    return (!final||canShareFootprint(projected,[...state,...thralls].filter(c=>!followers.has(c.id))))&&(!blockers.length||(!final&&movementMode(invocation.action.definition.id)==='tumble'&&blockers.length===1&&blockers[0].id===invocation.action.context.facts['movement.passedEnemyId']));
  },
  move:(state,invocation,from,to,index,path)=>[{
    id:invocation.occurrenceId+':square:'+index,type:'ground.move',entityId:invocation.action.context.actorId,source:invocation.action.definition.source,
    data:{...to,fromX:from.x,fromY:from.y,originX:path.points[0].x,originY:path.points[0].y,originZ:path.points[0].zFt,cost:path.cost,mode:movementMode(invocation.action.definition.id),...(path.kind==='jump'?{diagonalTranslations:from.x!==to.x&&from.y!==to.y?Math.abs(to.x-from.x):0}:{})},
  }],
  step:(state,invocation,from,to,progress)=>{
    const actor=actorFor(state,invocation.action.context.actorId);
    if(!actor||!geometry)return null;
    const mode=movementMode(invocation.action.definition.id);
    if(mode==='leap'||mode==='quick_jump'||mode==='long_jump'){
      const cell=jumpCells(actor,mode,geometry.encounter,geometry.tileMap,state,invocation.action.context.facts['movement.assured']===true,geometry.strike?.nowSeconds??geometry.nowSeconds).get(tileKey(to.x,to.y));
      return cell?{spentFt:cell.cost,ruggedUsed:false}:null;
    }
    const baseProfile=movementTraversalProfile(actor,mode==='sneak'&&usesFlightForSneak(actor)?'fly':mode,state,geometry.encounter,geometry.tileMap);
    // A successful Balance treats the surface as difficult terrain for the rest of this move.
    const balanced=balanceDifficultCells(state,geometry,progress);
    const profile=balanced?.size?{...baseProfile,temporaryDifficult:new Set([...baseProfile.temporaryDifficult??[],...balanced])}:baseProfile;
    const followerIds=new Set(clingingFollowers(actor,state).map(a=>a.id));
    const foes=blockingMovementEnemies(actor,to,state).filter(c=>!followerIds.has(c.id));
    const gusting=mode==='fly'&&gustingFlightChild(actor,invocation);
    const ordinaryAllowance=movementAllowanceFt(actor,state,mode,mode==='fly'?(gusting?10:reviewedFlySpeed(actor,geometry.strike?.nowSeconds??geometry.nowSeconds)):undefined,openingMoveProfile(invocation.action.definition.id)?.stepDistance??(invocation.action.definition.id===TAP_INTO_BLOOD?tapIntoBloodStepFt(actor):undefined),geometry.strike?.nowSeconds??geometry.nowSeconds);
    const allowance=gusting||mode==='stride'&&invocation.action.context.instance?.mode==='subordinate'&&invocation.action.context.parentActionId==='activity:fan-dancer-feint'?Math.min(10,ordinaryAllowance):ordinaryAllowance;
    const waived=mode==='tumble'&&(scamperUnderfoot(actor)||!!ownedArchetypeGrant(actor,'acrobat')&&progress.tumbleTerrainWaived!==false);
    const rawRoute=invocation.action.context.facts['movement.path'];
    const sprintSurface=mode==='stride'&&Array.isArray(rawRoute)&&rawRoute.every((k):k is string=>typeof k==='string')&&waterSprintLiveStep(actor,geometry.tileMap,rawRoute,tileKey(to.x,to.y),allowance,diagonalSteps(actor));
    const step=movementTraversalStep(actor,from,to,geometry.tileMap,sprintSurface?{...profile,waterSprintSurface:true}:profile,diagonalSteps(actor),progress.ruggedUsed,foes.length>0&&!waived);
    // A normal success on an optimistic route must afford the entire crossing
    // before entering the foe, including the first unoccupied square.
    if(mode==='tumble'&&foes.length&&!scamperUnderfoot(actor)&&progress.tumbleTerrainWaived===false&&!blockingMovementEnemies(actor,from,state).length){
      const raw=invocation.action.context.facts['movement.path'];
      if(!Array.isArray(raw))return null;
      const index=raw.indexOf(tileKey(to.x,to.y));
      if(index<1)return null;
      let previous=from,spent=progress.spentFt,diag=diagonalSteps(actor),rugged=progress.ruggedUsed,exit=false;
      for(const key of raw.slice(index)){
        if(typeof key!=='string')return null;
        const [x,y]=key.split(',').map(Number);
        const point={x,y,zFt:getTileElevationFt(x,y,geometry.tileMap)};
        const blocked=blockingMovementEnemies(actor,point,state).length>0;
        const part=movementTraversalStep(actor,previous,point,geometry.tileMap,profile,diag,rugged,blocked);
        if(!part||(spent+=part.cost)>allowance)return null;
        previous=point;diag=part.diagonalCount;rugged=part.ruggedUsed;
        if(!blocked){exit=true;break;}
      }
      if(!exit)return null;
    }
    if(!step)return null;
    const spentFt=progress.spentFt+step.cost;
    return spentFt<=allowance?{spentFt,ruggedUsed:step.ruggedUsed}:null;
  },
  start:(state,invocation)=>startSpecialMovement(state,invocation),
  beforeStep:(state,invocation,from,to,index,path,random,progress)=>{
    if(path.kind==='jump'&&geometry)return resolveJumpStep(state,invocation,to,geometry,random);
    const special=beforeSpecialMovementStep(state,invocation,from,to,index,random,ladderClimbDc(path,geometry?.tileMap),()=>geometry?.strike?combatEffectClock(state,geometry.strike):{nowSeconds:geometry?.nowSeconds});
    if(special.status==='disrupted')return special;
    const balance=beforeTerrainBalance(state,invocation,from,to,index,random,geometry,progress,movementMode(invocation.action.definition.id));
    return balance?{...special,...balance,changes:[...special.changes,...balance.changes],events:[...special.events,...balance.events]}:special;
  },
  finish:(state,invocation,path,_status,random)=>{
    const outcome=finishSpecialMovement(state,invocation,path,geometry,random);
    const actor=actorFor(state,invocation.action.context.actorId);
    // Surface sprinting does not establish immersion mid-route. At the
    // actual endpoint (including disruption) apply ordinary immersion.
    if(!actor||extinguishSubmergedFire(actor,geometry?.tileMap)===actor&&reconcileAquaticBreath(actor,geometry?.tileMap)===actor)return outcome;
    return {...outcome,changes:[...outcome.changes,{id:invocation.occurrenceId+':extinguish-fire',type:'movement.reconcile-breath',entityId:actor.id,source:invocation.action.definition.source,data:{}}]};
  },
  enter:(state,invocation,from,to,index,_path,random)=>geometry?.movementConsequences&&invocation.action.definition.id!==FLY?resolveMovementEntry(state,invocation,from,to,index,geometry.tileMap,geometry.movementConsequences,random,geometry.strike?.regeneration,geometry.encounter,geometry.strike?.nowSeconds):{status:'continue',changes:[],events:[],trace:[]},
  candidates:(state,action,event)=>isScuttleCompletion(event)?geometry?[...scuttleChoices(state,event,geometry),...teamworkChoices(state,event,geometry),...noEscapeChoices(state,event,geometry)]:[]:event.type==='movement.leave'?candidatesFor(state,action.context.actorId,event).map(x=>x.choice):
    geometry?.strike?defensiveCandidates(state,event,geometry.strike):[],
  beginReaction:(state,action,choice,event,random)=>{
    if(isScuttleCompletion(event)){
      if(!geometry)throw Error('Missing Scuttle geometry');
      return {status:'finished',changes:[isNoEscapeChoice(choice)?noEscapeChange(state,choice,event,geometry):scuttleChange(state,choice,event,geometry)],events:[],trace:[]};
    }
    if(event.type!=='movement.leave'){
      if(!geometry?.strike)throw Error('Defensive geometry unavailable');
      return applyDefensiveReaction(state,choice,event,geometry.strike,random);
    }
    const selected=candidatesFor(state,action.context.actorId,event).find(x=>x.choice.id===choice.id);
    const parent=action.context.instance;
    if(!selected||!parent||!geometry?.strike)throw Error('Invalid reaction choice');
    const child={id:choice.id,rootId:parent.rootId,parentId:parent.id,actionId:STRIKE,actorId:choice.reactorId,mode:'reaction' as const};
    const phase=beginStrikePhase(state,{instance:child,targetId:selected.targetId,weaponId:selected.weapon.id,parentEventId:event.id,movementReaction:event.type==='movement.leave'},geometry.strike,random);
    return reactionStrikeDisrupts(choice.actionId,'move')?markDisruptingReaction(phase,false,true):phase;
  },
  resumeReaction:(state,_action,choice,continuation,outcome,random)=>{
    if(!geometry?.strike)throw Error('Nested Strike geometry unavailable');
    const disrupting=reactionStrikeDisrupts(choice.actionId,'move');
    const saved=disrupting?continuation as unknown as {kind:string;critical:boolean;inner:Json}:undefined;
    if(saved&&(saved.kind!=='manipulate-strike-v1'||typeof saved.critical!=='boolean'))throw Error('Invalid disrupting reaction continuation');
    if(outcome.disrupted)return {status:'finished',changes:[],events:[],trace:[],...(saved?.critical?{disruptsTrigger:true}:{})};
    return saved?markDisruptingReaction(resumeStrikePhase(state,saved.inner,outcome.event,geometry.strike,random),saved.critical,true):resumeStrikePhase(state,continuation,outcome.event,geometry.strike,random);
  },
  mutate:(state,change)=>mutate(state,change,geometry?.strike?.regeneration,geometry?.strike,geometry?.tileMap,geometry?.encounter),
});
}
