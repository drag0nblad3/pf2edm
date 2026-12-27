import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import {buildTileMap,footprintCells,footprintFits,footprintStepFits,countPathDiagonals,tileKey,creatureDistanceFt,type Footprint} from '../combat/gridGeometry';
import {getEmanationCells} from '../combat/areaGeometry';
import {checkLineAndCover} from '../combat/visibility';
import type {HazardArea} from './hazardSaveEffects';
import type {MovingHazardDefinition,MovingHazardState,MovingPath} from './movingHazard';

export interface HazardBoard{
 encounter:CombatEncounterData;
 /** Response owner has settled or explicitly declined applicable reactions.
  * This is an internal port, never a player-supplied target selection. */
 responsesAuthorized:true;
 /** Present only when the enclosing transaction has an authoritative elapsed clock. */
 nowSeconds?:number;
}
const position=(key:string)=>{
 const m=/^(\d+),(\d+)$/.exec(key);
 return m?{x:Number(m[1]),y:Number(m[2]),zFt:0}:undefined;
};
export function livingHazardTarget(a:Combatant){
 return !a.defeated&&!(a.traits??[]).some(t=>['undead','construct'].includes(t.toLowerCase()));
}
function activeAtGround(a:Combatant){
 return !a.defeated&&(a.zFt??0)===0;
}
/** Ordinary flat encounter board only. Reject elevated, mounted or linked
 * actors rather than silently excluding someone from the full effect. */
export function flatHazardBoardValid(board:HazardBoard,actors:readonly Combatant[]){
 return board.responsesAuthorized===true&&Number.isSafeInteger(board.encounter.gridWidth)&&board.encounter.gridWidth>0&&
  Number.isSafeInteger(board.encounter.gridHeight)&&board.encounter.gridHeight>0&&
  !board.encounter.terrainTiles.some(t=>(t.elevationFt??0)!==0)&&
  new Set(actors.map(a=>a.id)).size===actors.length&&actors.every(a=>a.defeated||
    (a.zFt??0)===0&&!a.mountedOnId&&footprintFits(a,board.encounter,buildTileMap(board.encounter.terrainTiles)));
}
/** Reuse board emanation cells and line of effect; include the emitter's
 * own space because the hazard targets all living creatures, not enemies. */
export function mapHazardEmanation(board:HazardBoard,actors:readonly Combatant[],origin:Footprint,radiusFt:number,livingOnly:boolean):HazardArea|undefined{
 if(!flatHazardBoardValid(board,actors)||!Number.isFinite(radiusFt)||radiusFt<=0)return;
 const tiles=buildTileMap(board.encounter.terrainTiles);
 if(!footprintFits(origin,board.encounter,tiles))return;
 const cells=getEmanationCells(origin.x,origin.y,radiusFt,board.encounter,tiles,true,origin.size,origin.spaceSquares);
 const recipients=actors.filter(a=>activeAtGround(a)&&(!livingOnly||livingHazardTarget(a))&&
  footprintCells(a).some(c=>cells.has(tileKey(c.x,c.y)))).map(a=>({actorId:a.id,coverBonus:0 as const}));
 return {recipients,allRecipientsAndResponsesAuthorized:true,spatialAreaTiles:tiles,...(board.nowSeconds===undefined?{}:{nowSeconds:board.nowSeconds})};
}
/** Hazard moves through creature spaces, never through walls or out of
 * bounds. Each creature whose footprint intersects the swept path saves
 * once for this move action; later actions are separate occurrences. */
export function mapMovingHazardPath(board:HazardBoard,actors:readonly Combatant[],d:MovingHazardDefinition,s:MovingHazardState,path:readonly string[]):MovingPath|undefined{
 if(!flatHazardBoardValid(board,actors)||path.length<2||path.length>8||path[0]!==s.positionId)return;
 const tiles=buildTileMap(board.encounter.terrainTiles),cells=path.map(position);
 if(cells.some(c=>!c)||!footprintFits(cells[0]!,board.encounter,tiles))return;
 for(let i=1;i<cells.length;i++)if(!footprintStepFits(cells[i-1]!,cells[i]!,board.encounter,tiles))return;
 const distanceFt=(path.length-1+Math.floor(countPathDiagonals(path)/2))*5;
 if(distanceFt>d.distancePerAction)return;
 const swept=new Set(path);
 const recipients=actors.filter(a=>activeAtGround(a)&&footprintCells(a).some(c=>swept.has(tileKey(c.x,c.y))))
  .map(a=>({actorId:a.id,coverBonus:0 as const}));
 return {recipients,allRecipientsAndResponsesAuthorized:true,spatialAreaTiles:tiles,...(board.nowSeconds===undefined?{}:{nowSeconds:board.nowSeconds}),turnOwnerId:d.placementId,round:s.round,
  startPositionId:s.positionId,endPositionId:path[path.length-1],distanceFt,pathAndCollisionAuthorized:true};
}
export function hazardOriginFromCell(board:HazardBoard,key:string){
 const p=position(key);
 return p&&footprintFits(p,board.encounter,buildTileMap(board.encounter.terrainTiles))?p:undefined;
}
export function actorsOnHazardArea(board:HazardBoard,actors:readonly Combatant[],keys:readonly string[]){
 if(!flatHazardBoardValid(board,actors)||!keys.length||keys.some(k=>!hazardOriginFromCell(board,k)))return;
 const cells=new Set(keys);
 return actors.filter(a=>activeAtGround(a)&&footprintCells(a).some(c=>cells.has(tileKey(c.x,c.y)))).map(a=>a.id);
}
