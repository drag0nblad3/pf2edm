import {waterFootprint} from './waterMovement';
import {heldBy} from '../integration/conditionDependencies';
import {endReflection} from '../effects/mirrorSelf';
import {dropLapsedCover} from '../integration/priorityClassDefenses';
import {reconcileWaterbound} from '../integration/monsterWaterbound';
import {forcedStep,ledgeOver,reconcileStanceTerrain} from '../integration/auraStanceTerrain';
import {clingingFollowers,clingingStepFits} from '../integration/clingingAttachment';
import {forcedMovementGate} from '../effects/movement';
import {getEffectiveSave} from './statistics';
import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import {perchOf,PERCH,LEDGE_FT, tileKey, getTileElevationFt, canPlaceFootprint, footprintCenter, footprintWidth, footprintStepFits, countPathDiagonals, diagonalSteps, occupiedSquareKeys, footprintsOverlap, getPf2eDistanceFt3D } from './gridGeometry';
import { removeCondition,reconcileReachBoundConditions,conditionWithinSourceReach } from './conditionState';
import { heritageForcedMovementDistance } from '../../ancestryHeritageRules';
import { bladeBrakeEligible,applyBladeBrake } from '../integration/bladeBrake';
import type { SpellForcedMovement } from '../../../types/pf2e';

export function isBoardWallTile(x: number, y: number, encounter: Pick<CombatEncounterData, 'gridWidth' | 'gridHeight'>, tileMap: Map<string, GridTile>): boolean {
  return x < 0 || y < 0 || x >= encounter.gridWidth || y >= encounter.gridHeight || tileMap.get(tileKey(x, y))?.terrain === 'wall';
}

/** Apply a legacy movement placement, including riders and released grapples. */
export function applyLegacyMovementPlacement(...args:Parameters<typeof placeMover>): Combatant[] {
  return reconcileStanceTerrain(placeMover(...args));
}
function placeMover(combatants: Combatant[], activeCombatant: Combatant, x: number, y: number, nextZ: number, voluntaryPath?:readonly string[],attachmentGeometry?:{encounter:CombatEncounterData;tileMap:Map<string,GridTile>}): Combatant[] {
  const riderId = activeCombatant.mountedRiderId;
  const followers=new Set(clingingFollowers(activeCombatant,combatants).map(a=>a.id));
  if(followers.size&&(!attachmentGeometry||!clingingStepFits(activeCombatant,activeCombatant,{x,y,zFt:nextZ},combatants,attachmentGeometry.encounter,attachmentGeometry.tileMap)))throw Error('Attachment placement requires verified joint level-ground step');
  return dropLapsedCover(combatants.map((c) => {
        if(followers.has(c.id))return {...c,x:c.x+x-activeCombatant.x,y:c.y+y-activeCombatant.y,zFt:c.zFt+nextZ-activeCombatant.zFt,conditions:removeCondition(removeCondition(c.conditions,'Taking Cover'),'Anchor')};
        if (c.id === activeCombatant.id || (riderId && c.id === riderId)) {
          // Moving ends Take Cover and Anchor.
          return { ...(voluntaryPath&&c.id===activeCombatant.id?endReflection(c):c), ...(c.sourceScopedEffects?.some(e=>e.sourceId===PERCH)?{sourceScopedEffects:c.sourceScopedEffects.filter(e=>e.sourceId!==PERCH)}:{}), x, y, zFt: nextZ, ...(c.id===riderId?{lastRideFt:voluntaryPath?(c.lastRideFt??0)+5*Math.max(0,voluntaryPath.length-1):0}:{}), ...(riderId&&voluntaryPath&&c.id===activeCombatant.id?{carriedDistanceFt:(c.carriedDistanceFt??0)+5*Math.max(0,voluntaryPath.length-1)}:{}), ...(c.id===activeCombatant.id&&voluntaryPath?{diagonalStepsThisTurn:diagonalSteps(c)+countPathDiagonals(voluntaryPath)}:{}), conditions: removeCondition(removeCondition(c.conditions, 'Taking Cover'), 'Anchor') };
        }
        // A grappler that moves away releases its hold (Grabbed/Restrained end).
        if (c.conditions.some((k) => heldBy(k,activeCombatant.id))) {
          return {
            ...c,
            conditions: c.conditions.filter(
              (k) => !(heldBy(k,activeCombatant.id))
            ),
          };
        }
        return c;
  }).map(c=>reconcileWaterbound(c,attachmentGeometry?.tileMap)).map((c,_,state)=>{const conditions=c.conditions.filter(k=>k.name!=='Animal Shield'||conditionWithinSourceReach(c,k,state));return conditions.length===c.conditions.length?c:{...c,conditions};}),activeCombatant.id);
}

/** Shared reviewed displacement on level ground. Geometry/occupancy uses the
 * existing footprint engine; no movement actions, MAP, reaction windows, or
 * voluntary diagonal counters are spent. Whoever goes over an edge falls there and then; hazard and restraint resolution is
 * explicitly handed to the GM until those existing adapters are unified. */
export type ForcedMovementPoint={x:number;y:number;zFt:number;cost:number};
export type ForcedMovementResult={state:Combatant[];status:'moved'|'blocked'|'manual'|'absent';distanceFt:number;reason?:string;path?:readonly ForcedMovementPoint[];
 /** The state the path starts from when the move first separates a rider from its mount. */
 startState?:Combatant[]};
export interface ForceCheck {total:number;natural?:number}
export interface ForcedMovementOptions {
 /** Caller settles the first entered hazard before any further displacement. */
 stopAtGroundConsequence?:boolean;
 /** A chosen grid direction (one of the eight unit steps) instead of the origin-to-target ray (polearm critical specialization). */
 vector?:readonly [number,number];
 /** Keep to water, for a movement that ends at its edge. */
 waterOnly?:boolean;
 /** The point a movement toward the center of an area goes to, in grid corners. */
 center?:{readonly x:number;readonly y:number};
 /** Trusted encounter owner has disabled authored tile hazards. Drops still apply. */
 hazardsDisabled?:boolean;
 /** Explicit check evidence supplied by an action that applies the force. */
 forceCheck?:ForceCheck;
 /** Internal: the target was just separated from its mount by this movement. */
 riderDismounted?:boolean;
 /** The target's player chose Blade Brake in the caller's reaction window. */
 bladeBrake?:boolean;
}
/** Only an explicitly identified physical holding grant can be settled here.
 * Other sources of immobilization require their own movement policy. */
export function forcedMovementPermission(state:readonly Combatant[],target:Combatant,check?:ForceCheck){
 if(clingingFollowers(target,state).length)return {status:'manual' as const,reason:'Resolve attached creature displacement together'};
 const rider=target.mountedRiderId&&state.find(c=>c.id===target.mountedRiderId&&c.mountedOnId===target.id);
 if(target.mountedOnId||target.mountedRiderId&&(!rider||rider.conditions.some(k=>['Grabbed','Restrained','Immobilized'].includes(k.name)))||target.companionKind==='eidolon'||target.conditions.some(c=>c.name==='Flying'||c.name==='Climbing'))
  return {status:'manual' as const,reason:'Resolve mounted/linked or non-ground movement'};
 const restraints=[];
 for(const [i,c] of target.conditions.entries()){
  if(!['Grabbed','Restrained','Immobilized'].includes(c.name))continue;
  const source=state.find(a=>a.id===c.sourceId&&!a.defeated);
  if(!source||!(c.holdingReachFt!==undefined||c.combatGrabHold||c.endsOutsideSourceHandReach))
   return {status:'manual' as const,reason:'Resolve unidentified restraint'};
  const dc=c.spellDC??(Number.isFinite(source.saves?.fortitude)?10+getEffectiveSave(source,'fortitude'):undefined);
  if(dc===undefined||!Number.isSafeInteger(dc)||dc<=0)return {status:'manual' as const,reason:'Missing holding DC'};
  restraints.push({applicationId:c.applicationId??String(i),dc});
 }
 const gate=forcedMovementGate(restraints,check?.total,check?.natural);
 if(gate.allowed)return {status:'allowed' as const};
 if(!check)return {status:'manual' as const,reason:'Force check required against holding DC '+gate.requiredDC};
 return {status:'blocked' as const,reason:'Force check failed against holding DC '+gate.requiredDC};
}
/** The shared placement kernel owns position, cover and reach-bound effects.
 * This does not authorize a displacement; its caller supplies a legal point. */
export function applyNonTraversalPlacement(state:readonly Combatant[],targetId:string,point:Pick<ForcedMovementPoint,'x'|'y'|'zFt'>):Combatant[]{
 const target=state.find(c=>c.id===targetId);
 if(!target||target.defeated||!Number.isSafeInteger(point.x)||!Number.isSafeInteger(point.y)||!Number.isFinite(point.zFt))
  throw Error('Invalid non-traversal placement');
 return reconcileReachBoundConditions(applyLegacyMovementPlacement([...state],target,point.x,point.y,point.zFt));
}
/** Forced displacement to a chosen square. Whoever is moved off a ledge or an edge falls. */
export const applyForcedMovementPlacement=(state:readonly Combatant[],targetId:string,point:Pick<ForcedMovementPoint,'x'|'y'|'zFt'>,tiles?:Map<string,GridTile>):Combatant[]=>
 forcedStep(state,targetId,point,(s,p)=>applyNonTraversalPlacement(s,targetId,p),tiles);
/** The ground a creature is held up from: under its ledge or ladder, or where it stands. */
const supportFt=(target:Combatant)=>perchOf(target)?.groundFt??target.zFt;
/** Controlled vertical displacement, not falling or a paid movement action.
 * The supported column has one ground height, no attachments or restraints,
 * no wall, hazard, or water contact and no other occupied footprint. */
export function forcedDescentPoint(state:readonly Combatant[],target:Combatant,feet:number,encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>):ForcedMovementPoint|undefined{
 if(!Number.isFinite(feet)||feet<=0||!Number.isFinite(target.zFt)||target.defeated||perchOf(target)||target.mergedFamiliar||target.masterCombatantId||target.mountedOnId||target.mountedRiderId||clingingFollowers(target,state).length||
 target.conditions.some(c=>['Climbing','Grabbed','Restrained','Immobilized','Petrified'].includes(c.name))||
 state.some(c=>c.masterCombatantId===target.id&&c.companionKind==='eidolon'||c.conditions.some(k=>heldBy(k,target.id))))return;
 const ground=getTileElevationFt(target.x,target.y,tiles);
 if(target.zFt<=ground||occupiedSquareKeys(target).some(k=>{const tile=tiles.get(k);return (tile?.elevationFt??0)!==ground||tile?.terrain==='wall'||tile?.terrain==='hazard'||tile?.terrain==='water';}))return;
 const next={...target,zFt:Math.max(ground,target.zFt-feet)};
 if(!canPlaceFootprint(next,encounter,tiles,state))return;
 return {x:next.x,y:next.y,zFt:next.zFt,cost:target.zFt-next.zFt};
}
/** Enumerate a deliberately narrow, selected adjacent forced step. No
 * automatic restraint checks, hazardous entry or elevation change. Other
 * direction/selection policies use the same footprint and placement kernel. */
export function levelForcedStepOptions(state:readonly Combatant[],target:Combatant,
 encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>,allowWater=false):ForcedMovementPoint[]{
 if(target.defeated||forcedMovementPermission(state,target).status!=='allowed'||
    target.conditions.some(c=>c.name==='Petrified')||
    state.some(c=>c.masterCombatantId===target.id&&c.companionKind==='eidolon'||
       c.conditions.some(k=>heldBy(k,target.id))))return [];
 const options:ForcedMovementPoint[]=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  if(!dx&&!dy)continue;
  const x=target.x+dx,y=target.y+dy,zFt=target.zFt,level=supportFt(target),next={...target,x,y};
  if(getTileElevationFt(x,y,tiles)!==level||getPf2eDistanceFt3D(target.x,target.y,target.zFt,x,y,zFt)!==5||
     !footprintStepFits(target,next,encounter,tiles)||state.some(c=>c.id!==target.id&&c.id!==target.mountedRiderId&&!c.defeated&&footprintsOverlap(c,next))||
     occupiedSquareKeys(next).some(k=>{const tile=tiles.get(k);return (tile?.elevationFt??0)!==level||!!tile&&tile.terrain!=='open'&&!(allowWater&&tile.terrain==='water');}))continue;
  options.push({x,y,zFt,cost:5});
 }
 return options;
}
/** Apply each already-authorized forced placement in order. No voluntary
 * movement cost, MAP, diagonal counter or departure trigger is produced.
 * The caller must validate the path and settle any ground consequence. */
export function settleForcedMovementPath(state:readonly Combatant[],targetId:string,path:readonly ForcedMovementPoint[],encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>):Combatant[]{
 let working=[...state];
 for(const point of path){
   const current=working.find(c=>c.id===targetId);
   if(!current||current.defeated||!footprintStepFits(current,{...current,...point},encounter,tiles)||!canPlaceFootprint({...current,...point},encounter,tiles,working))break;
   working=applyForcedMovementPlacement(working,targetId,point,tiles).map(c=>reconcileWaterbound(c,tiles));
   if(working.find(c=>c.id===targetId)!.lastFall!==current.lastFall)break;
 }
 return working;
}

/** Push a creature out of an area by the shortest legal way, over level ground
 * without a hazard. It stays where it is when every way out is blocked. */
export function settlePushOutOfArea(state:readonly Combatant[],targetId:string,cells:ReadonlySet<string>,
 encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>):ForcedMovementResult{
 const unchanged=(status:ForcedMovementResult['status'],reason?:string):ForcedMovementResult=>({state:[...state],status,distanceFt:0,...(reason?{reason}:{})});
 const target=state.find(c=>c.id===targetId);
 if(!target||target.defeated)return unchanged('absent');
 const permission=forcedMovementPermission(state,target);
 if(permission.status!=='allowed')return unchanged(permission.status,permission.reason);
 const ground=getTileElevationFt(target.x,target.y,tiles),inside=(c:Combatant)=>occupiedSquareKeys(c).some(k=>cells.has(k));
 if(Math.abs(target.zFt-ground)>0.001)return unchanged('manual','Resolve elevation or unsupported footprint');
 const straightFirst=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
 const seen=new Set([tileKey(target.x,target.y)]);
 let edge:{at:Combatant;path:ForcedMovementPoint[]}[]=[{at:target,path:[]}];
 // The cheapest route wins; a line is only a few squares wide, so the search stays small.
 while(edge.length){
  edge.sort((a,b)=>(a.path.at(-1)?.cost??0)-(b.path.at(-1)?.cost??0));
  const {at,path}=edge.shift()!;
  if(path.length&&!inside(at)){
   const cost=path.at(-1)!.cost,budget=heritageForcedMovementDistance(target,cost),taken=path.filter(p=>p.cost<=budget);
   return taken.length?{state:settleForcedMovementPath(state,targetId,taken,encounter,tiles),status:'moved',distanceFt:taken.at(-1)!.cost,path:taken}:unchanged('blocked','No legal displacement within distance');
  }
  if(!inside(at)||path.length>=8)continue;
  for(const [dx,dy] of straightFirst){
   const x=at.x+dx,y=at.y+dy,next={...at,x,y},before=new Set(occupiedSquareKeys(at));
   if(seen.has(tileKey(x,y))||!footprintStepFits(at,next,encounter,tiles)||!canPlaceFootprint(next,encounter,tiles,state)||
    occupiedSquareKeys(next).some(k=>(tiles.get(k)?.elevationFt??0)!==ground||!before.has(k)&&tiles.get(k)?.terrain==='hazard'))continue;
   seen.add(tileKey(x,y));
   const diagonals=path.filter((p,i)=>{const from=i?path[i-1]:target;return p.x!==from.x&&p.y!==from.y;}).length;
   edge.push({at:next,path:[...path,{x,y,zFt:target.zFt,cost:(path.at(-1)?.cost??0)+(dx&&dy&&diagonals%2===1?10:5)}]});
  }
 }
 return unchanged('blocked','No way out of the area');
}

export function settleRadialForcedMovement(
 state:readonly Combatant[],originId:string,targetId:string,movement:SpellForcedMovement,
 encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>,tiles:Map<string,GridTile>,options:ForcedMovementOptions={}
):ForcedMovementResult{
 const unchanged=(status:ForcedMovementResult['status'],reason?:string):ForcedMovementResult=>({state:[...state],status,distanceFt:0,...(reason?{reason}:{})});
 const origin=state.find(c=>c.id===originId),target=state.find(c=>c.id===targetId);
 if(!origin||!target||origin.id===target.id&&!options.center||target.defeated)return unchanged('absent');
 // A pushed or pulled rider leaves its mount: it starts from the square of the
 // mount's space nearest the movement direction and moves as an unmounted creature.
 if(target.mountedOnId){
  const mount=state.find(c=>c.id===target.mountedOnId&&c.mountedRiderId===target.id&&!c.defeated);
  if(!mount||origin.id===mount.id)return unchanged('manual','Resolve mounted/linked or non-ground movement');
  const free:Combatant={...target,chargeStrike:undefined,mountedOnId:undefined,mountedWidth:undefined};
  const w=footprintWidth(mount),r=footprintWidth(free),c=footprintCenter(target),o=options.center??footprintCenter(origin);
  const sign=movement.direction==='toward'?-1:1;
  const v=options.vector??[c.x-o.x,c.y-o.y];
  let best:Combatant|undefined,score=-Infinity;
  for(let y=mount.y;y<=mount.y+w-r;y++)for(let x=mount.x;x<=mount.x+w-r;x++){
   const q={...free,x,y},qc=footprintCenter(q),value=sign*((qc.x-c.x)*v[0]+(qc.y-c.y)*v[1]);
   if(value>score){score=value;best=q;}
  }
  const freed=state.map(a=>a.id===target.id?best!:a.id===mount.id?{...mount,mountedRiderId:undefined,...(mount.side==='enemy'?{masterCombatantId:undefined}:{})}:a);
  // A mounted rider has no hard surface in reach for Blade Brake.
  const result=settleRadialForcedMovement(freed,originId,targetId,movement,encounter,tiles,{...options,riderDismounted:true});
  return result.status==='moved'?{...result,startState:freed}:unchanged(result.status,result.reason);
 }
 if(!['away','toward'].includes(movement.direction)||!Number.isSafeInteger(movement.feet)||movement.feet<=0||movement.feet>60||movement.feet%5!==0)return unchanged('manual','Unsupported displacement');
 const permission=forcedMovementPermission(state,target,options.forceCheck);
 if(permission.status!=='allowed')return unchanged(permission.status,permission.reason);
 const start=footprintCenter(target),from=options.center??footprintCenter(origin);
 const centered=movement.center===true;
 if(centered!==!!options.center||centered&&movement.direction!=='toward')return unchanged('manual','The center of the area is unknown');
 const v=options.vector;
 if(v&&(movement.direction!=='away'||![-1,0,1].includes(v[0])||![-1,0,1].includes(v[1])||!v[0]&&!v[1]))return unchanged('manual','Unsupported displacement direction');
 const dx=v?v[0]:start.x-from.x,dy=v?v[1]:start.y-from.y,dominant=Math.max(Math.abs(dx),Math.abs(dy));
 if(!dominant&&centered)return unchanged('blocked','Already at the center');
 if(!dominant)return unchanged('manual','Overlapping origin requires a direction ruling');
 let current=target,cost=0,diagonals=0;
 const path:ForcedMovementPoint[]=[];
 const ground=getTileElevationFt(target.x,target.y,tiles);
 const perch=perchOf(target);
 if(Math.abs(supportFt(target)-ground)>0.001||occupiedSquareKeys(target).some(k=>(tiles.get(k)?.elevationFt??0)!==ground))
  return unchanged('manual','Resolve elevation or unsupported footprint');
 // Blade Brake: the fighter anchors before the movement is measured.
 const brake=options.bladeBrake&&!options.riderDismounted&&bladeBrakeEligible(state,origin,target,tiles)?applyBladeBrake(state,target.id,movement.feet):undefined;
 if(brake&&!brake.feet)return {state:brake.state,status:'blocked',distanceFt:0,reason:'Blade Brake'};
 const budget=Math.min(heritageForcedMovementDistance(target,movement.feet),brake?.feet??Infinity),sign=movement.direction==='away'?1:-1;
 for(let step=1;step<=Math.ceil(budget/5);step++){
  const x=target.x+sign*Math.sign(dx)*Math.round(Math.abs(dx)*step/dominant);
  const y=target.y+sign*Math.sign(dy)*Math.round(Math.abs(dy)*step/dominant);
  const diagonal=x!==current.x&&y!==current.y;
  const stepCost=diagonal&&diagonals%2===1?10:5;
  if(cost+stepCost>budget)break;
  const next={...current,x,y};
  if(movement.direction==='toward'){
   const nextCenter=footprintCenter(next),currentCenter=footprintCenter(current);
   if(Math.hypot(nextCenter.x-from.x,nextCenter.y-from.y)>=Math.hypot(currentCenter.x-from.x,currentCenter.y-from.y))break;
  }
  if(options.waterOnly&&!waterFootprint(next,tiles))break;
  if(!footprintStepFits(current,next,encounter,tiles)||!canPlaceFootprint(next,encounter,tiles,state))break;
  const previous=new Set(occupiedSquareKeys(current));
  const entered=occupiedSquareKeys(next).filter(k=>!previous.has(k));
  const hazard=!options.hazardsDisabled&&entered.some(k=>tiles.get(k)?.terrain==='hazard');
  const nextGround=getTileElevationFt(x,y,tiles);
  const changesElevation=occupiedSquareKeys(next).some(k=>(tiles.get(k)?.elevationFt??0)!==ground);
  const off=!!perch&&!(perch.feet===LEDGE_FT&&ledgeOver(state,perch.ownerId,x,y,footprintWidth(target)));
  if(perch&&!off&&!changesElevation){current=next;cost+=stepCost;if(diagonal)diagonals++;path.push({x,y,zFt:current.zFt,cost});continue;}
  if(hazard||changesElevation||off){
   if(hazard&&!options.stopAtGroundConsequence||nextGround>ground||occupiedSquareKeys(next).some(k=>(tiles.get(k)?.elevationFt??0)!==nextGround))
    return unchanged('manual','Resolve forced movement through hazard or elevation change');
   current={...next,zFt:nextGround};cost+=stepCost;
   path.push({x,y,zFt:nextGround,cost});
   break;
  }
  current=next;cost+=stepCost;if(diagonal)diagonals++;
  path.push({x,y,zFt:current.zFt,cost});
 }
 if(!cost)return brake?{state:brake.state,status:'blocked',distanceFt:0,reason:'Blade Brake'}:unchanged('blocked','No legal displacement within distance');
 const settled=settleForcedMovementPath(brake?.state??state,targetId,path,encounter,tiles),end=settled.find(c=>c.id===targetId);
 // Whoever holds on to an edge goes no farther than that.
 const reached=end&&end.lastFall!==target.lastFall&&end.lastFall?.saved==='edge'?path.slice(0,path.findIndex(p=>p.x===end.x&&p.y===end.y)+1):path;
 return {state:settled,status:'moved',distanceFt:reached.at(-1)?.cost??0,path:reached};
}
