import {riverBedChange} from './riverBed';
import {fleeingFrom} from '../combat/compelledMovement';
import {independentPassenger} from '../combat/mountedPair';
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
import {noEscapeChoices,noEscapeChange,noEscapeCompletionFacts,isNoEscapeChoice} from './noEscape';
import {featStepChoices,scuttleChoices,scuttleChange,isScuttleCompletion,teamworkChoices,teamworkCompletionFacts} from './publishedScuttle';
import {createMovementWindowHandler,type MovementPoint} from './movementWindows';
import {movementTurnAllowed,type GroundGeometry} from './groundMovement';
import {actorFor,mutate} from './basicCombatState';
import {movementMode,FLY,SWIM} from './basicCombatRegistry';
import {movementTraversalProfile,movementTraversalStep} from '../combat/movementTraversal';
import {diagonalSteps,footprintFits} from '../combat/gridGeometry';
import {scamperUnderfoot} from '../../ancestryMovement';
import {skateForPath,climbForPath,climbsOnlyStone,reviewedFlySpeed,movementAllowanceFt,usesFlightForSneak,flightSneakAllowed,horizontalFlightStepFits} from '../combat/reachability';
import {getTileElevationFt,tileKey,occupiedSquareKeys,canShareFootprint,footprintStepFits,hasCondition} from '../../combatEngine';
import {combatActionRestrictions} from './combatConditionProjection';
import {isApproachStrikeReaction} from './movementApproachStrikeReaction';
import {departureReactionPorts} from './movementDepartureReactions';
import {resolveMovementEntry} from './movementEntryConsequences';
import {ladderClimbDc} from './transformedObjectItems';
import {mudAtMoveEnd,beforeTerrainBalance,balanceDifficultCells} from './terrainBalance';
import {blockingMovementEnemies,startSpecialMovement,beforeSpecialMovementStep,finishSpecialMovement,resolveJumpStep} from './specialMovementChecks';

export function createBoardMovementHandler(geometry?:GroundGeometry){
const departure=departureReactionPorts(geometry,createBoardMovementHandler);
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
    if(!actor||!geometry||combatActionRestrictions(actor,{id:movementMode(invocation.action.definition.id),traits:['move']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')&&!fleeingFrom(state,actor))return false;
    if(invocation.action.definition.id===FLY&&((reviewedFlySpeed(actor,geometry.strike?.nowSeconds??geometry.nowSeconds)===undefined&&!gustingFlightChild(actor,invocation))||!movementTurnAllowed(state,actor,geometry,'fly')||
      actor.mountedOnId||actor.mountedRiderId&&!actor.isMount||
      actor.conditions.some(c=>['Flying','Blinded','Controlled'].includes(c.name))))return false;
    if(invocation.action.definition.id===SWIM&&(!movementTurnAllowed(state,actor,geometry,'swim')||actor.mountedOnId||actor.mountedRiderId&&!actor.isMount&&!independentPassenger(actor,state)||hasCondition(actor,'Flying')))return false;
    const mode=movementMode(invocation.action.definition.id);
    const flightSneak=mode==='sneak'&&usesFlightForSneak(actor);
    if(flightSneak&&(!flightSneakAllowed(actor,geometry.tileMap)||!movementTurnAllowed(state,actor,geometry,'fly')||!horizontalFlightStepFits(actor,next.x,next.y,geometry.tileMap)))return false;
    if(mode==='climb'&&constructClimbSpeed(actor)!==undefined&&!ownedConstructClimb(state,actor,geometry.strike?.turnOwnerId))return false;
    if(mode==='leap'||mode==='quick_jump'||mode==='long_jump')return jumpCells(actor,mode,geometry.encounter,geometry.tileMap,state,invocation.action.context.facts['movement.assured']===true,geometry.strike?.nowSeconds??geometry.nowSeconds).has(tileKey(next.x,next.y));
    const followers=new Set(clingingFollowers(actor,state).map(a=>a.id));
    if(!clingingStepFits(actor,actor,next,state,geometry.encounter,geometry.tileMap))return false;
    const projected={...actor,...next};
    if(!footprintStepFits(actor,projected,geometry.encounter,geometry.tileMap,mode==='fly',mode==='climb')||(invocation.action.definition.id!==FLY&&!geometry.movementConsequences&&occupiedSquareKeys(projected).some(k=>geometry.tileMap.get(k)?.terrain==='hazard')))return false;
    const raw=invocation.action.context.facts['movement.path'];
    const final=Array.isArray(raw)&&raw[raw.length-1]===tileKey(next.x,next.y);
    if(actor.mountedRiderId){const rider=state.find(c=>c.id===actor.mountedRiderId);if(!rider||rider.defeated||rider.mountedOnId!==actor.id||rider.x!==actor.x||rider.y!==actor.y||rider.zFt!==actor.zFt)return false;}
    const thralls=thrallOccupants(state);
    if(thralls.some(t=>t.side!==actor.side&&occupiedSquareKeys(t).some(key=>occupiedSquareKeys(projected).includes(key))))return false;
    const blockers=blockingMovementEnemies(actor,next,state).filter(c=>!followers.has(c.id));
    return (!final||footprintFits(projected,geometry.encounter,geometry.tileMap))&&(!final||canShareFootprint(projected,[...state,...thralls].filter(c=>!followers.has(c.id))))&&(!blockers.length||(!final&&movementMode(invocation.action.definition.id)==='tumble'&&blockers.length===1&&blockers[0].id===invocation.action.context.facts['movement.passedEnemyId']));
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
    const chosenPath=invocation.action.context.facts['movement.path'];
    const chosenKeys=Array.isArray(chosenPath)?chosenPath.filter((k):k is string=>typeof k==='string'):undefined;
    const ordinaryAllowance=movementAllowanceFt(skateForPath(climbForPath(actor,chosenKeys,mode,geometry.tileMap),chosenKeys,mode,state,geometry.encounter,geometry.tileMap),state,mode,mode==='fly'?(gusting?10:reviewedFlySpeed(actor,geometry.strike?.nowSeconds??geometry.nowSeconds)):undefined,openingMoveProfile(invocation.action.definition.id)?.stepDistance??(invocation.action.definition.id===TAP_INTO_BLOOD?tapIntoBloodStepFt(actor):undefined),geometry.strike?.nowSeconds??geometry.nowSeconds,progress.speedPenaltyFt);
    const allowance=gusting||mode==='stride'&&invocation.action.context.instance?.mode==='subordinate'&&invocation.action.context.parentActionId==='activity:fan-dancer-feint'?Math.min(10,ordinaryAllowance):ordinaryAllowance;
    const waived=mode==='tumble'&&(scamperUnderfoot(actor)||!!ownedArchetypeGrant(actor,'acrobat')&&progress.tumbleTerrainWaived!==false);
    const rawRoute=invocation.action.context.facts['movement.path'];
    const sprintSurface=mode==='stride'&&Array.isArray(rawRoute)&&rawRoute.every((k):k is string=>typeof k==='string')&&waterSprintLiveStep(actor,geometry.tileMap,rawRoute,tileKey(to.x,to.y),allowance,diagonalSteps(actor));
    const step=movementTraversalStep(actor,from,to,geometry.tileMap,sprintSurface?{...profile,waterSprintSurface:true}:profile,diagonalSteps(actor),progress.ruggedUsed,foes.length>0&&!waived,progress.lensUsed);
    // A normal success on an optimistic route must afford the entire crossing
    // before entering the foe, including the first unoccupied square.
    if(mode==='tumble'&&foes.length&&!scamperUnderfoot(actor)&&progress.tumbleTerrainWaived===false&&!blockingMovementEnemies(actor,from,state).length){
      const raw=invocation.action.context.facts['movement.path'];
      if(!Array.isArray(raw))return null;
      const index=raw.indexOf(tileKey(to.x,to.y));
      if(index<1)return null;
      let previous=from,spent=progress.spentFt,diag=diagonalSteps(actor),rugged=progress.ruggedUsed,lens=!!progress.lensUsed,exit=false;
      for(const key of raw.slice(index)){
        if(typeof key!=='string')return null;
        const [x,y]=key.split(',').map(Number);
        const point={x,y,zFt:getTileElevationFt(x,y,geometry.tileMap)};
        const blocked=blockingMovementEnemies(actor,point,state).length>0;
        const part=movementTraversalStep(actor,previous,point,geometry.tileMap,profile,diag,rugged,blocked,lens);
        if(!part||(spent+=part.cost)>allowance)return null;
        previous=point;diag=part.diagonalCount;rugged=part.ruggedUsed;lens=part.lensUsed;
        if(!blocked){exit=true;break;}
      }
      if(!exit)return null;
    }
    if(!step)return null;
    const spentFt=progress.spentFt+step.cost;
    return spentFt<=allowance||progress.speedPenaltyFt?{spentFt,ruggedUsed:step.ruggedUsed,...(progress.speedPenaltyFt?{budgetFt:Math.min(progress.budgetFt??Infinity,allowance)}:{}),...(step.lensUsed?{lensUsed:true as const}:{})}:null;
  },
  start:(state,invocation)=>startSpecialMovement(state,invocation),
  beforeStep:(state,invocation,from,to,index,path,random,progress)=>{
    if(path.kind==='jump'&&geometry)return resolveJumpStep(state,invocation,to,geometry,random,progress?.speedPenaltyFt??0);
    const special=beforeSpecialMovementStep(state,invocation,from,to,index,random,ladderClimbDc(path,geometry?.tileMap),()=>geometry?.strike?combatEffectClock(state,geometry.strike):{nowSeconds:geometry?.nowSeconds},!!geometry&&climbsOnlyStone(path.points.map(p=>tileKey(p.x,p.y)),geometry.tileMap));
    if(special.status==='disrupted')return special;
    const balance=beforeTerrainBalance(state,invocation,from,to,index,random,geometry,progress,movementMode(invocation.action.definition.id));
    return balance?{...special,...balance,changes:[...special.changes,...balance.changes],events:[...special.events,...balance.events]}:special;
  },
  finish:(state,invocation,path,_status,random)=>{
    const special=finishSpecialMovement(state,invocation,path,geometry,random),mover=actorFor(state,invocation.action.context.actorId);
    const mud=mudAtMoveEnd(state,invocation,!!mover&&(mover.x!==path.points[0].x||mover.y!==path.points[0].y),random,geometry,movementMode(invocation.action.definition.id));
    const settled=mud?{...special,changes:[...special.changes,...mud.changes],events:[...special.events,...mud.events]}:special;
    const river=geometry&&riverBedChange(invocation.occurrenceId,actorFor(state,invocation.action.context.actorId),path.points,geometry.encounter,['stride','step'].includes(movementMode(invocation.action.definition.id)));
    const outcome=river?{...settled,changes:[...settled.changes,river]}:settled;
    const actor=actorFor(state,invocation.action.context.actorId);
    // Surface sprinting does not establish immersion mid-route. At the
    // actual endpoint (including disruption) apply ordinary immersion.
    if(!actor||extinguishSubmergedFire(actor,geometry?.tileMap)===actor&&reconcileAquaticBreath(actor,geometry?.tileMap)===actor)return outcome;
    return {...outcome,changes:[...outcome.changes,{id:invocation.occurrenceId+':extinguish-fire',type:'movement.reconcile-breath',entityId:actor.id,source:invocation.action.definition.source,data:{}}]};
  },
  enter:(state,invocation,from,to,index,_path,random)=>geometry?.movementConsequences?resolveMovementEntry(state,invocation,from,to,index,geometry.tileMap,geometry.movementConsequences,random,geometry.strike?.regeneration,geometry.encounter,geometry.strike?.nowSeconds,geometry.strike):{status:'continue',changes:[],events:[],trace:[]},
  ...departure,
  candidates:(state,action,event)=>isScuttleCompletion(event)?geometry?[...scuttleChoices(state,event,geometry),...featStepChoices(state,event,geometry),...teamworkChoices(state,event,geometry),...noEscapeChoices(state,event,geometry),...departure.candidates(state,action,event)]:[]:departure.candidates(state,action,event),
  beginReaction:(state,action,choice,event,random)=>{
    if(isScuttleCompletion(event)&&!isApproachStrikeReaction(choice.actionId)){
      if(!geometry)throw Error('Missing Scuttle geometry');
      return {status:'finished',changes:[isNoEscapeChoice(choice)?noEscapeChange(state,choice,event,geometry):scuttleChange(state,choice,event,geometry)],events:[],trace:[]};
    }
    return departure.beginReaction(state,action,choice,event,random);
  },
  mutate:(state,change)=>mutate(state,change,geometry?.strike?.regeneration,geometry?.strike,geometry?.tileMap,geometry?.encounter),
});
}
