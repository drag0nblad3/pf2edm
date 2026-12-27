import {mudOn} from './impulseAftermath';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {fleeingFrom} from '../combat/compelledMovement';
import {independentPassenger} from '../combat/mountedPair';
import {ownsAstralPounce} from './astralBlink';
import {clingingFollowers} from './clingingAttachment';
import {independentActionActive} from './minionCommand';
import {derivedSpeedFraction} from '../combat/derivedSpeeds';
import {timedConsumableSwimEqualsLand} from './timedConsumableEffects';
import {ancestryFlight} from '../combat/ancestryFlight';
import {roundUseIssue} from './abilityResources';
import {hasMovementTerrain,hasCombatTerrain,combatTerrainRoster,planTemporaryTerrainDamage} from './temporaryBattlefieldTerrain';
import {routeMeetsBalanceSurface} from './terrainBalance';
import {isPrototypeConstruct,constructDebitAllowed,actsOnOwnerTurn,constructClimbSpeed,ownedConstructClimb,ownedConstructFly} from './constructCompanion';
import {reviewedSwimTurn,reviewedSwimSpeed} from '../combat/waterMovement';
import {reviewedClimbSpeed} from '../combat/movementTraversal';
import {jumpCells} from '../combat/jumping';
import {contactsGroundDuringMove} from '../combat/groundContact';
import {assuranceResult} from '../exploration/medicineFeats';
import {snaresSprung} from './snares';
import {movementConsequenceIssue,enteredHazardTiles,type MovementConsequenceAuthority} from './movementEntryConsequences';
import { scoundrelCanStepAfterFeint } from '../../playerRules';
import {reconcileReachBoundConditions} from '../combat/conditionState';
import { applyLegacyMovementPlacement } from '../combat/legacyBoardMovement';
import { checkCreatureLine } from '../combat/visibility';
import { combatActionRestrictions } from './combatConditionProjection';
import { strikePilotIssues, type StrikeGeometry } from './atomicStrike';
import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import { computeReachableCells, getTileElevationFt, tileKey, hasCondition } from '../../combatEngine';
import {springTrapActive} from './gunslingerInitiativeDeeds';
import { reactiveStrikeCandidates, movementSuppressesReactions } from './legacyReactiveStrike';
import {canUseSwim} from '../combat/waterMovement';
import { reviewedHorizontalFlightCells,reviewedFlySpeed,movementAllowanceFt,usesFlightForSneak } from '../combat/reachability';
export type GroundMoveMode='step'|'stride'|'crawl';
export type BoardMoveMode=GroundMoveMode|'fly'|'swim'|'tumble'|'climb'|'sneak'|'leap'|'quick_jump'|'long_jump';
/** Only ordinary ground modes may use the transitional board fallback. */
export function allowsLegacyGroundMovement(mode:BoardMoveMode):mode is GroundMoveMode{
 return mode==='step'||mode==='stride'||mode==='crawl';
}
export interface GroundGeometry { /** Internal activity planning exception, never supplied by an action request. */ preserveHiddenMovementActorId?:string; /** AI planning only: source-bound abilities already offered by native action selection. */ nativeSaveAbilityIndices?:readonly number[]; /** Internal delegated Swim child authority; never a request choice. */ delegatedSwimActorId?:string; encounter:CombatEncounterData; tileMap:Map<string,GridTile>; nowSeconds?:number; strike?:StrikeGeometry; movementConsequences?:MovementConsequenceAuthority; unattendedItemLocations?:readonly import('./unattendedItems').LooseItemLocation[]; physicalGroundCopies?:readonly import('./physicalGroundInventory').ExpendedPhysicalCopy[] }
// Admission and each resumed step use the same live turn authority.
export function movementTurnAllowed(state:readonly Combatant[],actor:Combatant,geometry:GroundGeometry,mode:'fly'|'swim'|'leap'){
  const turn=geometry.strike?.turnOwnerId;
  if(independentPassenger(actor,state))return mode!=='leap'&&turn===actor.id&&!!actor.alternateSpeeds?.[mode];
  if(actor.mountedRiderId)return !!actor.isMount&&actor.companionKind==='animal_companion'&&actor.masterCombatantId===turn&&actor.mountedRiderId===turn&&mode!=='leap'&&!!actor.alternateSpeeds?.[mode]&&!!(actor.commandedThisTurn||actor.matureFreeActionUsed);
  if(actor.companionKind==='familiar'){
    return actor.side==='pc' && (mode==='leap'||!!actor.alternateSpeeds?.[mode]) && (actor.commandedThisTurn===true||independentActionActive(actor)) &&
      actor.masterCombatantId===turn && state.some(c=>c.id===turn && c.side===actor.side && !c.defeated && c.currentHp>0);
  }
  if(actor.companionKind==='eidolon'&&mode==='swim')return actor.side==='pc'&&!!actor.alternateSpeeds?.swim&&actor.masterCombatantId===turn&&state.some(owner=>owner.id===turn&&owner.side==='pc'&&!owner.defeated&&owner.currentHp>0);
  if(mode==='leap')return false;
  if(isPrototypeConstruct(actor))return mode==='fly'?ownedConstructFly(state,actor,turn):reviewedSwimTurn(state,actor,turn);
  if(mode==='fly')return turn===actor.id;
  return canUseSwim(actor) && ((actor.side==='pc'?geometry.movementConsequences?.turnOwnerId:turn)===actor.id||actor.side==='enemy'&&geometry.delegatedSwimActorId===actor.id);
}
export type GroundPlan={route:'rejected';reason:string}|{route:'legacy';reason:string}|{
  route:'resolver';x:number;y:number;zFt:number;fromX:number;fromY:number;cost:number;path:readonly string[];suppressReactions:boolean;passedEnemyId?:string;assured?:boolean;
};
/** Classify before dispatch; supported ground consequences share the movement transaction. */
export function planGroundMovement(state:readonly Combatant[],actorId:string,mode:BoardMoveMode,x:number,y:number,geometry:GroundGeometry,exactPath?:readonly string[],assured=false,paidResolution=false,stepDistanceFt=5,forceSuppressReactions=false):GroundPlan{
 const plan=classifyGroundMovement(state,actorId,mode,x,y,geometry,exactPath,assured,paidResolution,stepDistanceFt,forceSuppressReactions);
 if(plan.route==='legacy'&&state.some(c=>c.id===actorId&&isPrototypeConstruct(c)))return {route:'rejected',reason:'Construct movement requires native settlement'};
 if(plan.route==='legacy'&&geometry.strike?.regeneration?.grants.length)return {route:'rejected',reason:'Regeneration encounter cannot fall back to legacy movement: '+plan.reason};
 return plan;
}
function classifyGroundMovement(state:readonly Combatant[],actorId:string,mode:BoardMoveMode,x:number,y:number,geometry:GroundGeometry,exactPath?:readonly string[],assured=false,paidResolution=false,stepDistanceFt=5,forceSuppressReactions=false):GroundPlan{
  const actor=state.find(c=>c.id===actorId);
  if(!actor||actor.mergedFamiliar||!Number.isInteger(x)||!Number.isInteger(y))return {route:'rejected',reason:'Invalid actor or destination'};
  if(isPrototypeConstruct(actor)&&(!actsOnOwnerTurn(actor,geometry.strike?.turnOwnerId)||!constructDebitAllowed(state,actor,paidResolution?0:mode==='long_jump'?2:1,mode,paidResolution)))return {route:'rejected',reason:'Construct has no eligible movement action'};
  const restrictions=combatActionRestrictions(actor,{id:mode,traits:['move']});
  if(restrictions.length)return {route:'rejected',reason:restrictions.map(r=>r.reason).join('; ')};
  if(actor.side==='enemy'&&actor.mountedRiderId&&!independentPassenger(actor,state)&&actor.mountedRiderId!==(geometry.strike?.turnOwnerId??geometry.movementConsequences?.turnOwnerId))return {route:'rejected',reason:'Requires the enemy rider’s turn'};
  if((actor.galloping||actor.chargeStrides)&&mode!=='stride')return {route:'rejected',reason:'This activity only grants Strides'};
  if(actor.mountedOnId)return {route:'rejected',reason:'Mounted rider cannot move independently'};
  const attached=clingingFollowers(actor,state).length>0;
  if(attached&&(!geometry.strike||!['stride','step','crawl','sneak'].includes(mode)||hasMovementTerrain(state)))return {route:'rejected',reason:'Attachment requires native level-ground movement'};
  const {encounter,tileMap}=geometry;
  const nowSeconds=geometry.strike?.nowSeconds??geometry.nowSeconds;
  const burst=mode==='fly'&&ancestryFlight(actor);
  if(burst&&!paidResolution&&(!geometry.strike||roundUseIssue(actor,burst.key,{encounterId:encounter.id,round:geometry.strike.round})))
    return {route:'rejected',reason:burst.name+' requires an unused round activation'};
  const jumping=mode==='leap'||mode==='quick_jump'||mode==='long_jump';
  const constructClimb=mode==='climb'&&constructClimbSpeed(actor)!==undefined;
  const nativeClimb=mode==='climb'&&(reviewedClimbSpeed(actor)!==undefined||derivedSpeedFraction(actor,'climb')!==undefined);
  if(nativeClimb&&(constructClimb&&!ownedConstructClimb(state,actor,geometry.strike?.turnOwnerId)||assured))return {route:'rejected',reason:'Climb Speed requires its valid source and does not use Assurance'};
  const flightSneak=mode==='sneak'&&usesFlightForSneak(actor);
  const special=mode==='tumble'||mode==='climb'||mode==='sneak'||jumping;
  if(special&&!flightSneak&&!geometry.movementConsequences)return {route:'rejected',reason:'Special movement requires encounter authority'};
  if(mode==='sneak'&&!geometry.strike)return {route:'rejected',reason:'Sneak requires visibility geometry'};
  if(assured){const skill=mode==='tumble'?'acrobatics':mode==='sneak'?'stealth':'athletics';if((mode!=='climb'&&mode!=='tumble'&&mode!=='quick_jump'&&mode!=='long_jump'&&mode!=='sneak')||assuranceResult(actor,skill,actor.level,actor.skillRanks?.[skill]??0)===undefined)return {route:'rejected',reason:'Assurance unavailable'};}
  const rider=actor.mountedRiderId?state.find(c=>c.id===actor.mountedRiderId):undefined;
  if(actor.mountedRiderId&&(!rider||rider.mountedOnId!==actor.id||rider.defeated||rider.x!==actor.x||rider.y!==actor.y||rider.zFt!==actor.zFt||special||(!actor.isMount&&!independentPassenger(actor,state)&&(mode==='fly'||actor.supportBenefitActive))))return {route:'rejected',reason:'Unsupported mounted movement'};
  if(mode==='leap'&&actor.companionKind==='familiar'&&!movementTurnAllowed(state,actor,geometry,'leap'))return {route:'rejected',reason:'Familiar must be acting on its master’s turn'};
  if(mode==='swim'&&(!movementTurnAllowed(state,actor,geometry,'swim')||actor.mountedRiderId&&!actor.isMount&&!independentPassenger(actor,state)||hasCondition(actor,'Flying')))return {route:'rejected',reason:'Swim requires an acting unmounted swimmer and encounter authority'};
  if((mode==='fly'||flightSneak)&&!movementTurnAllowed(state,actor,geometry,'fly'))return {route:'rejected',reason:'Reviewed flight requires authoritative acting turn'};
  const cells=jumping?jumpCells(actor,mode,encounter,tileMap,state,assured,nowSeconds):mode==='fly'?reviewedHorizontalFlightCells(actor,encounter,tileMap,state,exactPath,nowSeconds):computeReachableCells(actor,encounter,tileMap,[...state],mode,undefined,false,exactPath,stepDistanceFt,nowSeconds);
  const cell=cells.get(tileKey(x,y));
  if(!cell||(exactPath&&(exactPath.at(-1)!==tileKey(x,y)||cell.path.join(';')!==exactPath.join(';'))))return {route:'rejected',reason:'Destination or selected route is not reachable'};
  // A path with any actual ground consequence must not fall through to
  // the old board placement (which only checked its final tile).
  const points=(jumping?[cell.path[0],cell.path.at(-1)!]:cell.path).map(key=>{const [x,y]=key.split(',').map(Number);return {x,y,zFt:getTileElevationFt(x,y,tileMap)};});
  const zones=hasCombatTerrain(state)?combatTerrainRoster(state,encounter):[];
  const terrainContact=contactsGroundDuringMove(actor,mode)&&zones.length>0&&points.slice(1).some((to,i)=>planTemporaryTerrainDamage(zones,encounter,tileMap,{kind:'movement-entry',previous:{...actor,...points[i]},actor:{...actor,...to}}).length>0);
  const terrainCost=contactsGroundDuringMove(actor,mode)&&zones.some(z=>z.difficult);
  // Balance surfaces (Grease) are settled only by the native square-by-square resolver; a jump landing is not modeled yet.
  const balanceSurface=zones.length>0&&routeMeetsBalanceSurface(state,actor,mode,points,geometry);
  if(balanceSurface&&jumping)return {route:'rejected',reason:'Landing on a Balance surface is not supported'};
  // The mount enters ground hazards. Its rider is carried by the same placement.
  const snareContact=contactsGroundDuringMove(actor,mode)&&points.slice(1).some((to,i)=>snaresSprung(state,encounter,tileMap,actor,points[i],to,mode,nowSeconds).length>0);
  const groundConsequences=!!mudOn(actor,mode)||snareContact||terrainContact||balanceSurface||contactsGroundDuringMove(actor,mode)&&(!!cell.dropFt||points.slice(1).some((to,i)=>!nativeClimb&&points[i].zFt-to.zFt>=5||!geometry.movementConsequences?.hazardsDisabled&&enteredHazardTiles(actor,points[i],to,tileMap).length>0));
  if(attached&&groundConsequences)return {route:'rejected',reason:'Attachment terrain consequences require joint settlement'};
  const fallback=(reason:string):GroundPlan=>({route:attached||groundConsequences||terrainCost||!allowsLegacyGroundMovement(mode)?'rejected':'legacy',reason});
  // Step preserves observer state and provokes no movement reactions; other
  // hidden movement still needs the explicit detection transition.
  const preserveHidden=mode==='stride'&&geometry.preserveHiddenMovementActorId===actor.id&&ownsAstralPounce(actor);
  if(!preserveHidden&&mode!=='step'&&mode!=='sneak'&&(hasCondition(actor,'Hidden')||hasCondition(actor,'Undetected'))&&!geometry.movementConsequences)return fallback('Stealth movement requires detection handling');
  if(rider&&!geometry.movementConsequences)return fallback('Mounted movement requires encounter authority');
  const feared=fleeingFrom(state,actor);
  if(hasCondition(actor,'Fleeing')&&!(feared&&mode==='stride'&&creatureDistanceFt({...actor,x,y,zFt:getTileElevationFt(x,y,tileMap)},feared)>creatureDistanceFt(actor,feared))||hasCondition(actor,'Confused')||hasCondition(actor,'Flying')&&mode!=='fly')return fallback('Special movement requires legacy handling');
  if(groundConsequences){
    if(mode==='fly'||!geometry.movementConsequences)return {route:'rejected',reason:'Path requires native falling or hazard handling'};
    if(rider&&(cell.dropFt||points.slice(1).some((to,i)=>points[i].zFt-to.zFt>=5))){
      const riderIssue=movementConsequenceIssue(rider,cell.path,tileMap,geometry.movementConsequences,state,geometry.strike?.regeneration);
      if(riderIssue)return {route:'rejected',reason:riderIssue};
    }
    const issue=movementConsequenceIssue(actor,cell.path,tileMap,geometry.movementConsequences,state,geometry.strike?.regeneration);
    if(issue)return {route:'rejected',reason:issue};
  }
  const alternate=mode==='fly'&&reviewedFlySpeed(actor,nowSeconds)!==undefined||mode==='climb'&&nativeClimb||mode==='swim'&&(reviewedSwimSpeed(actor)!==undefined||derivedSpeedFraction(actor,'swim')!==undefined);
  const suppressReactions=forceSuppressReactions||movementSuppressesReactions(actor,mode,cell.cost,movementAllowanceFt(actor,state,alternate&&(mode==='fly'||mode==='climb'||mode==='swim')?mode:'stride',mode==='fly'?reviewedFlySpeed(actor,nowSeconds):undefined,5,nowSeconds),alternate)||springTrapActive(actor,geometry.strike?.turnOwnerId,geometry.strike?.round);
  if(!suppressReactions){
    for(const key of jumping?cell.path.slice(0,1):cell.path.slice(0,-1)){
      const [px,py]=key.split(',').map(Number);
      const p={x:px,y:py,zFt:getTileElevationFt(px,py,tileMap)};
      const candidates=reactiveStrikeCandidates(actor,p,state,'departure',(r,point)=>!checkCreatureLine(r,{...actor,...point},tileMap).blocked,geometry.strike);
      if(candidates.length){
        if(!geometry.strike)return {route:attached||mode==='fly'||mode==='swim'||groundConsequences||terrainCost||special||!!rider?'rejected':'legacy',reason:'Path requires reaction handling'};
        const atDeparture=state.map(c=>c.id===actor.id?{...c,...p,conditions:preserveHidden||mode==='sneak'||mode==='step'?c.conditions:c.conditions.filter(k=>k.name!=='Hidden'&&k.name!=='Undetected')}:c.id===rider?.id?{...c,...p}:c);
        if(candidates.some(({reactor,weapon})=>strikePilotIssues(atDeparture,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length))
          return {route:attached||mode==='fly'||mode==='swim'||groundConsequences||terrainCost||special||!!rider?'rejected':'legacy',reason:'Path requires unsupported reaction handling'};
      }
    }
  }
  return {route:'resolver',x,y,zFt:getTileElevationFt(x,y,tileMap),fromX:actor.x,fromY:actor.y,cost:cell.cost,path:cell.path,suppressReactions,...(cell.passedEnemyId?{passedEnemyId:cell.passedEnemyId}:{}),...(assured?{assured:true}:{})};
}

/** The caller owns the immediately-after-Feint choice window. Reuse the
 * native Step planner and placement adapter; no action pool or MAP debit.
 * Hazard/fall and mounted legacy routes are deliberately not offered here. */
export function scoundrelStepOptions(state:readonly Combatant[],actorId:string,geometry:GroundGeometry){
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!scoundrelCanStepAfterFeint(actor)||geometry.strike?.turnOwnerId!==actorId)return [];
 const cells=computeReachableCells(actor,geometry.encounter,geometry.tileMap,[...state],'step');
 return [...cells.keys()].flatMap(key=>{
  const [x,y]=key.split(',').map(Number);
  const plan=planGroundMovement(state,actorId,'step',x,y,{...geometry,movementConsequences:undefined});
  return plan.route==='resolver'&&plan.suppressReactions&&plan.path.length>1?[plan]:[];
 });
}
export function settleScoundrelStep(state:Combatant[],actorId:string,x:number,y:number,geometry:GroundGeometry):Combatant[]{
 const actor=state.find(c=>c.id===actorId);
 const plan=scoundrelStepOptions(state,actorId,geometry).find(p=>p.x===x&&p.y===y);
 return actor&&plan?applyLegacyMovementPlacement(state,actor,plan.x,plan.y,plan.zFt,plan.path):state;
}


/** Optimistic geometry-only projection for subordinate action preflight.
 * Reuse actual placement, cover, rider, hold and diagonal bookkeeping at
 * each planned step. No actions, reactions, hazards or dice are resolved
 * here; the sequential driver revalidates against actual working state. */
export function projectGroundMove(state:readonly Combatant[],actorId:string,
 move:Extract<GroundPlan,{route:'resolver'}>,geometry:GroundGeometry):Combatant[]{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||move.path.length<2||move.path[0]!==tileKey(actor.x,actor.y)||
    move.path.at(-1)!==tileKey(move.x,move.y))throw Error('Invalid movement projection binding');
 let working=[...state];
 for(let i=1;i<move.path.length;i++){
  const current=working.find(c=>c.id===actorId)!;
  const [x,y]=move.path[i].split(',').map(Number);
  if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y))throw Error('Malformed movement projection');
  const z=i===move.path.length-1?move.zFt:getTileElevationFt(x,y,geometry.tileMap);
  working=reconcileReachBoundConditions(applyLegacyMovementPlacement(working,current,x,y,z,move.path.slice(i-1,i+1)));
 }
 return working;
}

export type StridePoint={x:number;y:number;path?:readonly string[]};
type NativeGroundMove=Extract<GroundPlan,{route:'resolver'}>;
/** Shared optimistic preflight for paid parent activities with consecutive
 * Strides. Each child is planned from the previous projected position. */
export function planConsecutiveStrides(state:readonly Combatant[],actorId:string,points:readonly StridePoint[],geometry:GroundGeometry):
 {ok:true;moves:NativeGroundMove[];projected:Combatant[]}|{ok:false;reason:string}{
 if(!points.length)return {ok:false,reason:'At least one Stride is required'};
 let projected=[...state];const moves:NativeGroundMove[]=[];
 for(const point of points){
  const move=planGroundMovement(projected,actorId,'stride',point.x,point.y,geometry,point.path);
  if(move.route!=='resolver')return {ok:false,reason:move.reason};
  if(move.path.length<2)return {ok:false,reason:'Select a distinct Stride destination'};
  moves.push(move);projected=projectGroundMove(projected,actorId,move,geometry);
 }
 return {ok:true,moves,projected};
}
