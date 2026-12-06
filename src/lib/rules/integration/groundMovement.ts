import { scoundrelCanStepAfterFeint } from '../../playerRules';
import { applyLegacyMovementPlacement } from '../combat/legacyBoardMovement';
import { occupiedSquareKeys } from '../combat/gridGeometry';
import { checkCreatureLine } from '../combat/visibility';
import { combatActionRestrictions } from './combatConditionProjection';
import { strikePilotIssues, type StrikeGeometry } from './atomicStrike';
import type { Combatant, CombatEncounterData, GridTile } from '../../../types/pf2e';
import { computeReachableCells, getTileElevationFt, tileKey, checkLineAndCover, hasCondition } from '../../combatEngine';
import { reactiveStrikeCandidates } from './legacyReactiveStrike';
import { reviewedHorizontalFlightCells } from '../combat/reachability';
export type GroundMoveMode='step'|'stride'|'crawl';
export type BoardMoveMode=GroundMoveMode|'fly';
export interface GroundGeometry { encounter:CombatEncounterData; tileMap:Map<string,GridTile>; strike?:StrikeGeometry }
export type GroundPlan={route:'rejected';reason:string}|{route:'legacy';reason:string}|{
  route:'resolver';x:number;y:number;zFt:number;fromX:number;fromY:number;cost:number;path:readonly string[];suppressReactions:boolean;
};
/** Classify BEFORE dispatch. Only hazard-free ground moves without an eligible
 * intervening reaction are migrated. Never retry a resolver rejection as legacy. */
export function planGroundMovement(state:readonly Combatant[],actorId:string,mode:BoardMoveMode,x:number,y:number,geometry:GroundGeometry,exactPath?:readonly string[]):GroundPlan{
  const actor=state.find(c=>c.id===actorId);
  if(!actor||!Number.isInteger(x)||!Number.isInteger(y))return {route:'rejected',reason:'Invalid actor or destination'};
  const restrictions=combatActionRestrictions(actor,{id:mode,traits:['move']});
  if(restrictions.length)return {route:'rejected',reason:restrictions.map(r=>r.reason).join('; ')};
  if(actor.mountedOnId)return {route:'rejected',reason:'Mounted rider cannot move independently'};
  const {encounter,tileMap}=geometry;
  if(mode==='fly'&&geometry.strike?.turnOwnerId!==actor.id)return {route:'rejected',reason:'Reviewed flight requires authoritative acting turn'};
  const cells=mode==='fly'?reviewedHorizontalFlightCells(actor,encounter,tileMap,state):computeReachableCells(actor,encounter,tileMap,[...state],mode,undefined,false,exactPath);
  const cell=cells.get(tileKey(x,y));
  if(!cell||(exactPath&&(exactPath.at(-1)!==tileKey(x,y)||cell.path.join(';')!==exactPath.join(';'))))return {route:'rejected',reason:'Destination or selected route is not reachable'};
  // Step preserves observer state and provokes no movement reactions; other
  // hidden movement still needs the explicit detection transition.
  if(mode!=='step'&&(hasCondition(actor,'Hidden')||hasCondition(actor,'Undetected')))return {route:'legacy',reason:'Stealth movement requires detection handling'};
  if(actor.mountedRiderId||hasCondition(actor,'Flying')||hasCondition(actor,'Fleeing')||hasCondition(actor,'Confused'))
    return {route:mode==='fly'?'rejected':'legacy',reason:'Special movement requires legacy handling'};
  if(cell.dropFt||cell.path.slice(1).some(k=>{const [x,y]=k.split(',').map(Number);return occupiedSquareKeys({...actor,x,y}).some(key=>tileMap.get(key)?.terrain==='hazard');}))
    return {route:mode==='fly'?'rejected':'legacy',reason:'Path requires falling or hazard handling'};
  const mobility=mode==='stride'&&cell.cost<=actor.speedFt/2&&actor.feats?.some(f=>f.name.toLowerCase()==='mobility');
  if(mode!=='step'&&!mobility){
    for(const key of cell.path.slice(0,-1)){
      const [px,py]=key.split(',').map(Number);
      const p={x:px,y:py,zFt:getTileElevationFt(px,py,tileMap)};
      const candidates=reactiveStrikeCandidates(actor,p,state,'departure',(r,point)=>!checkCreatureLine(r,{...actor,...point},tileMap).blocked);
      if(candidates.length){
        if(!geometry.strike)return {route:mode==='fly'?'rejected':'legacy',reason:'Path requires reaction handling'};
        const atDeparture=state.map(c=>c.id===actor.id?{...c,...p}:c);
        if(candidates.some(({reactor,weapon})=>strikePilotIssues(atDeparture,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length))
          return {route:mode==='fly'?'rejected':'legacy',reason:'Path requires unsupported reaction handling'};
      }
    }
  }
  return {route:'resolver',x,y,zFt:getTileElevationFt(x,y,tileMap),fromX:actor.x,fromY:actor.y,cost:cell.cost,path:cell.path,suppressReactions:mode==='step'||!!mobility};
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
  const plan=planGroundMovement(state,actorId,'step',x,y,geometry);
  return plan.route==='resolver'&&plan.suppressReactions&&plan.path.length>1?[plan]:[];
 });
}
export function settleScoundrelStep(state:Combatant[],actorId:string,x:number,y:number,geometry:GroundGeometry):Combatant[]{
 const actor=state.find(c=>c.id===actorId);
 const plan=scoundrelStepOptions(state,actorId,geometry).find(p=>p.x===x&&p.y===y);
 return actor&&plan?applyLegacyMovementPlacement(state,actor,plan.x,plan.y,plan.zFt,plan.path):state;
}
