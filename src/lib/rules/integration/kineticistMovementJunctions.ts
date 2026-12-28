import {strideAnswered,type AnsweredMove} from './delegatedTacticMovement';
import type {DieRoller} from '../resolution/checks';
import {heldBy} from './conditionDependencies';
import type {Combatant} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import {planGroundMovement,projectGroundMove} from './groundMovement';
import {levelForcedStepOptions,settleForcedMovementPath,type ForcedMovementPoint} from '../combat/legacyBoardMovement';
import {waterFootprint} from '../combat/waterMovement';
import {movementAllowanceFt,computeReachableCells} from '../combat/reachability';
import {heritageForcedMovementDistance} from '../../ancestryHeritageRules';
import {occupiedSquareKeys,getTileElevationFt,getPf2eDistanceFt} from '../combat/gridGeometry';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkCreatureLine} from '../combat/visibility';
import {combatTerrainRoster,hasCombatTerrain,planTemporaryTerrainDamage} from './temporaryBattlefieldTerrain';
export type JunctionDestination={x:number;y:number};
export type MovementJunctionChoice={kind:'air';timing:'before'|'after';mode:'step'|'stride';destination:JunctionDestination}|{kind:'water';destination:JunctionDestination};
const key=(p:JunctionDestination)=>p.x+','+p.y;
const valid=(p:JunctionDestination)=>!!p&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y);
/** Ground is judged square by square: the planner refuses a walk over anything that burns, cuts or needs a Balance,
 * and a push stops short of ground that hurts. Only zones that react to contact in their own way close the junction. */
const simple=(a:Combatant,state:readonly Combatant[],g:StrikeGeometry)=>!a.defeated&&!a.mergedFamiliar&&!a.mountedOnId&&!a.mountedRiderId&&a.zFt===getTileElevationFt(a.x,a.y,g.tileMap)&&
 !g.regeneration?.grants.length&&!state.some(c=>c.temporaryTerrain?.some(z=>z.contact||z.lens?.fixed))&&!state.some(c=>c.regenerationState);
export function airJunctionPlan(state:readonly Combatant[],a:Combatant,choice:Extract<MovementJunctionChoice,{kind:'air'}>,g:StrikeGeometry){
 if(!valid(choice.destination)||!['before','after'].includes(choice.timing)||!['step','stride'].includes(choice.mode)||!simple(a,state,g)||
 a.conditions.some(c=>['Hidden','Undetected','Flying','Climbing','Grabbed','Restrained','Immobilized'].includes(c.name))||state.some(c=>c.conditions.some(k=>heldBy(k,a.id))))return;
 const geometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 const p=planGroundMovement(state,a.id,choice.mode,choice.destination.x,choice.destination.y,geometry,undefined,false,true);
 if(p.route!=='resolver'||p.path.length<2||p.cost>(choice.mode==='step'?5:movementAllowanceFt(a,state,'stride')/2))return;
 for(const k of p.path){
  const [x,y]=k.split(',').map(Number),point={...a,x,y,zFt:a.zFt};
  if(occupiedSquareKeys(point).some(s=>{const t=g.tileMap.get(s);return (t?.elevationFt??0)!==a.zFt||!!t&&t.terrain!=='open';}))return;
 }
 return p;
}
export function applyAirJunction(state:readonly Combatant[],a:Combatant,c:Extract<MovementJunctionChoice,{kind:'air'}>,g:StrikeGeometry,live?:{roll:DieRoller;tell(told:AnsweredMove['told']):void}){
 const plan=airJunctionPlan(state,a,c,g);
 if(!plan)return;
 // Without dice it is only looked at: where it would end.
 if(!live)return projectGroundMove(state,a.id,plan,{encounter:g.encounter,tileMap:g.tileMap,strike:g});
 const met=strideAnswered(state,a.id,plan,g,live.roll,'air-junction:'+a.id);
 live.tell(met.told);
 return met.state;
}
export function airJunctionDestinations(state:Combatant[],a:Combatant,mode:'step'|'stride',timing:'before'|'after',g:StrikeGeometry):JunctionDestination[]{
 return Array.from(computeReachableCells(a,g.encounter,g.tileMap,state,mode).keys()).flatMap(k=>{
  const [x,y]=k.split(',').map(Number),destination={x,y};
  return airJunctionPlan(state,a,{kind:'air',timing,mode,destination},g)?[destination]:[];
 });
}
export function waterJunctionPaths(state:readonly Combatant[],target:Combatant,g:StrikeGeometry):Map<string,ForcedMovementPoint[]>{
 const result=new Map<string,ForcedMovementPoint[]>();
 if(!simple(target,state,g))return result;
 const zones=hasCombatTerrain(state)?combatTerrainRoster(state,g.encounter):[];
 const hurts=(from:JunctionDestination,to:ForcedMovementPoint)=>zones.length>0&&planTemporaryTerrainDamage(zones,g.encounter,g.tileMap,{kind:'movement-entry',previous:{...target,x:from.x,y:from.y},actor:{...target,x:to.x,y:to.y,zFt:to.zFt}}).length>0;
 const inWater=waterFootprint(target,g.tileMap),budget=heritageForcedMovementDistance(target,inWater?10:5);
 if(budget<5)return result;
 for(const first of levelForcedStepOptions(state,target,g.encounter,g.tileMap,true)){
  if(hurts(target,first))continue;
  result.set(key(first),[first]);
  if(budget<10)continue;
  const working=settleForcedMovementPath(state,target.id,[first],g.encounter,g.tileMap),moved=working.find(c=>c.id===target.id)!;
  for(const second of levelForcedStepOptions(working,moved,g.encounter,g.tileMap,true)){
   if(key(second)===key(target)||hurts(first,second)||getPf2eDistanceFt(target.x,target.y,second.x,second.y)>budget||
    first.x!==target.x&&first.y!==target.y&&second.x!==first.x&&second.y!==first.y)continue;
   if(!result.has(key(second)))result.set(key(second),[first,{...second,cost:10}]);
  }
 }
 return result;
}
export function applyWaterJunction(state:readonly Combatant[],target:Combatant,c:Extract<MovementJunctionChoice,{kind:'water'}>,g:StrikeGeometry){
 if(!valid(c.destination))return;
 const path=waterJunctionPaths(state,target,g).get(key(c.destination));
 return path?settleForcedMovementPath(state,target.id,path,g.encounter,g.tileMap):undefined;
}
