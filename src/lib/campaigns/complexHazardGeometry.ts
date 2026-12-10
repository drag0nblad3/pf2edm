import {planGroundMovement,type GroundPlan} from '../rules/integration/groundMovement';
import type {Combatant,CombatEncounterData,GridTile} from '../../types/pf2e';
import {buildTileMap,creatureDistanceFt,tileKey} from '../rules/combat/gridGeometry';
import {mapMovingHazardPath,type HazardBoard} from '../rules/exploration/hazardBoardGeometry';
import type {MovingHazardDefinition,MovingHazardState} from '../rules/exploration/movingHazard';
/** Authored optional chambers: flat, clear, separate from existing maps.
 * The haunt is in the preparation room; the gallery is long enough for
 * the published 100-ft emanation. Both contain no enemy/NPC combatants. */
const makeBoard=(id:string,width:number,height:number):CombatEncounterData=>({id,gridWidth:width,gridHeight:height,terrainTiles:[] as GridTile[]} as CombatEncounterData);
export const chamberBoard=makeBoard('funerary-chamber',14,12),galleryBoard=makeBoard('memorial-gallery',32,12);
export const hazardCenter={x:5,y:5,zFt:0},hazardCell=tileKey(5,5);
export const initialChamberPosition=(_pc:unknown,i:number)=>({x:4+i%4,y:4+Math.floor(i/4),zFt:0});
export const chamberTriggerCells=Array.from({length:16},(_,i)=>tileKey(4+i%4,4+Math.floor(i/4)));
export const cardinalDirections=[{name:'west',dx:-1,dy:0},{name:'east',dx:1,dy:0},{name:'north',dx:0,dy:-1},{name:'south',dx:0,dy:1}] as const;
export type Cardinal=typeof cardinalDirections[number]['name'];
/** Pay one Stride for a contiguous route, stop at the first blocking space.
 * No teleport, wall crossing, arbitrary HP change or forced movement. */
export function ordinaryHazardStride(board:CombatEncounterData,actors:readonly Combatant[],actor:Combatant,direction:Cardinal){
 const dir=cardinalDirections.find(d=>d.name===direction);
 if(!dir||!Number.isFinite(actor.speedFt)||actor.speedFt<5)return;
 const geometry={encounter:board,tileMap:buildTileMap(board.terrainTiles)};
 const path:string[]=[tileKey(actor.x,actor.y)];
 let best:Extract<GroundPlan,{route:'resolver'}>|undefined;
 // Direction is an input convenience only: the normal movement owner
 // determines every legal square, condition modifier, cost and reaction gate.
 for(let i=1;i<=Math.max(board.gridWidth,board.gridHeight);i++){
  const x=actor.x+dir.dx*i,y=actor.y+dir.dy*i;
  if(x<0||y<0||x>=board.gridWidth||y>=board.gridHeight)break;
  path.push(tileKey(x,y));
  const plan=planGroundMovement(actors,actor.id,'stride',x,y,geometry,path);
  if(plan.route!=='resolver')break;
  best=plan;
 }
 return best;
}
/** Deterministic ordinary haunt AI. Select a legal <=30-ft cardinal path
 * toward a living conscious or downed target. A separate action may cross
 * a creature again; one action's swept area is deduplicated by native rules. */
export function chooseHauntPath(board:HazardBoard,actors:readonly Combatant[],d:MovingHazardDefinition,s:MovingHazardState){
 const [x,y]=s.positionId.split(',').map(Number);
 if(!Number.isSafeInteger(x)||!Number.isSafeInteger(y))return;
 const targets=actors.filter(a=>!a.defeated).sort((a,b)=>creatureDistanceFt({x,y},a)-creatureDistanceFt({x,y},b)||a.id.localeCompare(b.id));
 if(!targets.length)return;
 const target=targets[0],path=[s.positionId];
 let px=x,py=y;
 for(let i=0;i<Math.floor(d.distancePerAction/5);i++){
  const candidates=cardinalDirections.map(dir=>({x:px+dir.dx,y:py+dir.dy})).filter(c=>{
   const next=[...path,tileKey(c.x,c.y)];
   return !path.includes(next[next.length-1])&&!!mapMovingHazardPath(board,actors,d,s,next);
  }).sort((a,b)=>creatureDistanceFt(a,target)-creatureDistanceFt(b,target));
  const next=candidates[0];
  if(!next)break;
  px=next.x;py=next.y;path.push(tileKey(px,py));
  if(px===target.x&&py===target.y)break;
 }
 return path.length>1?path:undefined;
}
