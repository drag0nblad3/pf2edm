import type {Combatant} from '../../../types/pf2e';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {creatureDistanceFt,getTileElevationFt} from '../combat/gridGeometry';
import {computeReachableCells,reviewedFlySpeed,reviewedHorizontalFlightCells} from '../combat/reachability';
import {reviewedClimbSpeed} from '../combat/movementTraversal';
import {reviewedSwimSpeed} from '../combat/waterMovement';
import {removeCondition} from '../combat/conditionState';
import {hasCombatTerrain} from './temporaryBattlefieldTerrain';
import {enteredHazardTiles} from './movementEntryConsequences';
import {planGroundMovement,projectGroundMove,type BoardMoveMode} from './groundMovement';
import type {StrikeGeometry} from './atomicStrike';

/** A move into cover made as initiative is rolled. Nobody has seen the map yet, so the player says what matters
 * and the best square is found. Standard cover counts, as does standing where an enemy has no line at all. */
export const OPENING_COVER_OPTIONS=[
 {id:'shelter',label:'Cover from as many enemies as possible'},
 {id:'near',label:'The nearest cover'},
 {id:'away',label:'Cover farthest from the enemies'},
 {id:'close',label:'Cover closest to the enemies'},
] as const;
type Point={x:number;y:number;zFt:number};
type Route={mode:BoardMoveMode;to:Point;cost:number};
const modes=['stride','fly','climb','swim'] as const;

const geometryFor=(mode:BoardMoveMode,actor:Combatant,g:StrikeGeometry)=>({encounter:g.encounter,tileMap:g.tileMap,strike:{...g,turnOwnerId:actor.id},
 ...(mode==='climb'||mode==='swim'?{movementConsequences:{encounterLevel:actor.level,hazardsDisabled:false,turnOwnerId:actor.id}}:{})});
/** Everywhere the actor's Speeds reach. Battlefield terrain and hazards are settled square by square on a turn, never here. */
function openingRoutes(state:readonly Combatant[],actor:Combatant,g:StrikeGeometry):Route[]{
 const speeds={stride:true,fly:reviewedFlySpeed(actor)!==undefined,climb:reviewedClimbSpeed(actor)!==undefined,swim:reviewedSwimSpeed(actor)!==undefined};
 const rough=hasCombatTerrain(state);
 return modes.filter(mode=>speeds[mode]&&!(rough&&(mode==='climb'||mode==='swim'))).flatMap(mode=>{
  const cells=mode==='fly'?reviewedHorizontalFlightCells(actor,g.encounter,g.tileMap,state):computeReachableCells(actor,g.encounter,g.tileMap,[...state],mode);
  return [...cells.values()].flatMap(cell=>{
   if(cell.path.length<2||cell.dropFt)return [];
   const points=cell.path.map(k=>{const [x,y]=k.split(',').map(Number);return {x,y,zFt:getTileElevationFt(x,y,g.tileMap)};});
   if(mode!=='fly'&&points.slice(1).some((to,i)=>enteredHazardTiles(actor,points[i],to,g.tileMap).length>0))return [];
   return [{mode,to:points.at(-1)!,cost:cell.cost}];
  });
 });
}
/** The state after the move, or why there was none. */
export function settleOpeningStride(state:readonly Combatant[],actorId:string,want:string,g:StrikeGeometry):{state:Combatant[];detail:string}|{issue:string}{
 const before=state.find(c=>c.id===actorId);
 if(!before||before.defeated||!OPENING_COVER_OPTIONS.some(o=>o.id===want))return {issue:'cannot move now.'};
 // A Stride gives away whoever started out of sight.
 const actor={...before,conditions:removeCondition(removeCondition(before.conditions,'Hidden'),'Undetected')};
 const open=state.map(c=>c.id===actorId?actor:c);
 const foes=state.filter(c=>c.side==='enemy'&&!c.defeated&&!checkCreatureLine(before,c,g.tileMap).blocked&&getTargetVisibilityState(before,c,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state!=='hidden');
 if(!foes.length)return {issue:'no enemy in sight to take cover from.'};
 const ranked=openingRoutes(open,actor,g).flatMap(route=>{
  const at={...actor,...route.to};
  const from=foes.filter(foe=>{const line=checkCreatureLine(foe,at,g.tileMap);return line.blocked||line.coverBonus>=2;});
  if(!from.length)return [];
  const gap=Math.min(...foes.map(foe=>creatureDistanceFt(at,foe))),{cost,to}=route;
  const wish=want==='near'?[cost,-from.length]:want==='away'?[-gap,-from.length]:want==='close'?[gap,-from.length]:[-from.length,-gap];
  return [{route,from,order:[...wish,cost,to.y,to.x]}];
 }).sort((a,b)=>{const i=a.order.findIndex((v,n)=>v!==b.order[n]);return i<0?0:a.order[i]-b.order[i];});
 for(const {route,from} of ranked){
  // Nobody has acted, so nobody has a reaction to answer with. Planning is slow, so the best square goes first.
  const plan=planGroundMovement(open,actorId,route.mode,route.to.x,route.to.y,geometryFor(route.mode,actor,g),undefined,false,false,5,true);
  if(plan.route==='resolver')return {state:projectGroundMove(open,actorId,plan,{encounter:g.encounter,tileMap:g.tileMap}),detail:'Moves '+plan.cost+' feet into cover from '+from.map(f=>f.name).join(', ')+'.'};
 }
 return {issue:'no cover within reach.'};
}
