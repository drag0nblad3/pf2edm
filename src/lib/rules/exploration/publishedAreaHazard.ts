import type {Combatant} from '../../../types/pf2e';
import archive from '../../../data/compendium/source-databases/hazards-001.json';
import {compilePublishedSimpleHazard} from '../integration/publishedSimpleHazardCompilation';
import {buildTileMap,footprintCells,footprintStepFits,footprintFits,tileKey} from '../combat/gridGeometry';
import {getEmanationCells} from '../combat/areaGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {flatHazardBoardValid,hazardOriginFromCell,type HazardBoard} from './hazardBoardGeometry';
import {validHazardArea,type HazardArea} from './hazardSaveEffects';
const records=archive.records as Record<string,unknown>;
export interface AreaHazardPlacement{
 placementId:string;sourceId:string;triggerCell:string;
 /** Top-left of fixed square or emitter cell of radius. Authored by map owner. */
 effectCell:string;
}
export type PublishedAreaHazard=NonNullable<ReturnType<typeof bindPublishedAreaHazard>>;
export function bindPublishedAreaHazard(placement:AreaHazardPlacement,board:HazardBoard){
 if(!placement.placementId||placement.placementId.length>256)return;
 const compiled=compilePublishedSimpleHazard(placement.sourceId,records[placement.sourceId]);
 const entry=hazardOriginFromCell(board,placement.triggerCell),origin=hazardOriginFromCell(board,placement.effectCell);
 if(!compiled||!entry||!origin||!['tripwire-entry','tripwire-pull-or-sever'].includes(compiled.trigger.kind))return;
 const tiles=buildTileMap(board.encounter.terrainTiles),trigger=compiled.trigger;
 let cells:Set<string>;
 if(trigger.kind==='tripwire-entry'){
  const width=trigger.sideFeet/5;
  if(!Number.isSafeInteger(width)||width<1||width>12)return;
  cells=new Set<string>();
  // A printed square is an area, not a creature of a particular size.
  // spaceSquares is honored only for Gargantuan creatures by gridGeometry.
  for(let y=0;y<width;y++)for(let x=0;x<width;x++){
   const key=tileKey(origin.x+x,origin.y+y);
   if(!hazardOriginFromCell(board,key))return;
   cells.add(key);
  }
  if(!cells.has(placement.triggerCell))return;
 }else if(trigger.kind==='tripwire-pull-or-sever'){
  cells=getEmanationCells(origin.x,origin.y,trigger.radiusFt,board.encounter,tiles,true);
  if(!cells.has(placement.triggerCell))return;
 }else return;
 return {...placement,triggerId:compiled.triggerId,profile:compiled.profile,trigger,origin,cells};
}
/** Entry evidence is supplied by the movement owner AFTER a legal step.
 * Validate adjacency and new footprint contact, never accept a chosen list. */
export function publishedAreaEntry(board:HazardBoard,actors:readonly Combatant[],placement:AreaHazardPlacement,targetId:string,from:{x:number;y:number;zFt:number}){
 const bound=bindPublishedAreaHazard(placement,board),target=actors.find(a=>a.id===targetId);
 if(!bound||!target||target.defeated||target.currentHp<=0||from.zFt!==0||!flatHazardBoardValid(board,actors)||target.mountedOnId||target.mountedRiderId)return;
 const tiles=buildTileMap(board.encounter.terrainTiles),prior={...target,...from};
 if(!Number.isSafeInteger(from.x)||!Number.isSafeInteger(from.y)||Math.max(Math.abs(from.x-target.x),Math.abs(from.y-target.y))!==1||
    !footprintFits(prior,board.encounter,tiles)||!footprintStepFits(prior,target,board.encounter,tiles)||
    footprintCells(prior).some(c=>tileKey(c.x,c.y)===placement.triggerCell)||
    !footprintCells(target).some(c=>tileKey(c.x,c.y)===placement.triggerCell))return;
 return bound;
}
/** All current intersecting footprints, including allies. For a radius use
 * the native emanation line-of-effect and standard-cover ray for every
 * intersecting square; select the least protected reachable square. */
export function publishedAreaRecipients(board:HazardBoard,actors:readonly Combatant[],placement:AreaHazardPlacement):HazardArea|undefined{
 const bound=bindPublishedAreaHazard(placement,board);
 if(!bound||!flatHazardBoardValid(board,actors))return;
 const tiles=buildTileMap(board.encounter.terrainTiles);
 const recipients:HazardArea['recipients'][number][]=[];
 for(const actor of actors){
  if(actor.defeated)continue;
  const squares=footprintCells(actor).filter(c=>bound.cells.has(tileKey(c.x,c.y)));
  if(!squares.length)continue;
  if(actor.mountedOnId||actor.mountedRiderId||actor.masterCombatantId||actor.companionKind||actor.regenerationState||actors.some(a=>a.masterCombatantId===actor.id))return;
  const cover=bound.trigger.kind==='tripwire-entry'?0:Math.min(...squares.map(c=>checkLineAndCover(bound.origin.x,bound.origin.y,c.x,c.y,tiles).coverBonus));
  if(cover!==0&&cover!==2&&cover!==4)return;
  recipients.push({actorId:actor.id,coverBonus:cover});
 }
 const area={recipients,allRecipientsAndResponsesAuthorized:true as const,spatialAreaTiles:tiles,...(board.nowSeconds===undefined?{}:{nowSeconds:board.nowSeconds})};
 return validHazardArea(actors,area)?area:undefined;
}
