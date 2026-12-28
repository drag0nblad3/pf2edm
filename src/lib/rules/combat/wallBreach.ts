import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {mapWall,mapWallChoices,strikeWallChoices,type WallStrike} from '../integration/battlefieldObjectStrike';
import {WALL_HARDNESS} from '../integration/auraStanceTerrain';
import {isAirborne} from './groundContact';
import {creatureDistanceFt,footprintCells,movingFootprint,tileKey,wallBetween} from './gridGeometry';

type Board={tileMap:Map<string,GridTile>;encounter:CombatEncounterData;round?:number;turnOwnerId?:string};
const sides=[[1,0],[-1,0],[0,1],[0,-1]] as const,around=[...sides,[1,1],[1,-1],[-1,1],[-1,-1]] as const;

/** Whether there is a way to walk, or fly, up to a foe, however long. A way someone merely stands in counts. */
export function hasWayTo(actor:Combatant,foes:readonly Combatant[],{tileMap,encounter}:Board,flies=isAirborne(actor)):boolean{
 const body=movingFootprint(actor,flies),seen=new Set([tileKey(actor.x,actor.y)]),queue=[{x:actor.x,y:actor.y}];
 for(let i=0;i<queue.length;i++){
  const at=queue[i];
  if(foes.some(f=>creatureDistanceFt({...actor,...at,zFt:f.zFt},f)<=5))return true;
  for(const [dx,dy] of around){
   const to={x:at.x+dx,y:at.y+dy},key=tileKey(to.x,to.y);
   if(seen.has(key)||!body.stepFits(at,to,encounter,tileMap))continue;
   seen.add(key);queue.push(to);
  }
 }
 return false;
}
/** How many squares and blows lie between each square and the nearest foe, breaking whatever breaks on the way. */
function wayIn(foes:readonly Combatant[],{tileMap,encounter}:Board,perBlow:(hardness:number)=>number):Map<string,number>{
 const cost=new Map<string,number>(),queue=foes.flatMap(f=>footprintCells(f).map(p=>({...p,cost:0})));
 for(const p of queue)cost.set(tileKey(p.x,p.y),0);
 const blows=(hp:number,hardness:number)=>{const each=perBlow(hardness);return each>0?Math.ceil(hp/each):Infinity;};
 while(queue.length){
  queue.sort((a,b)=>a.cost-b.cost);
  const at=queue.shift()!;
  if(at.cost!==cost.get(tileKey(at.x,at.y)))continue;
  for(const [dx,dy] of sides){
   const x=at.x+dx,y=at.y+dy,key=tileKey(x,y);
   if(x<0||y<0||x>=encounter.gridWidth||y>=encounter.gridHeight)continue;
   const tile=tileMap.get(key),between=wallBetween(tileMap,at.x,at.y,x,y),wall=mapWall(tile);
   if(tile?.terrain==='wall'&&!wall)continue;
   const next=at.cost+1+(between?3*blows(between.hp,WALL_HARDNESS):0)+(wall?3*blows(wall.hp,wall.hardness):tile?.mound?3*blows(tile.mound.hp,WALL_HARDNESS):0);
   if(next<(cost.get(key)??Infinity)){cost.set(key,next);queue.push({x,y,cost:next});}
  }
 }
 return cost;
}
/** The wall an enemy with nothing better to do breaks. What somebody raised in its way always tempts it;
 * the building itself only when no way around exists, and only a wall its blows can hurt. */
export function chooseBreach(actor:Combatant,foes:readonly Combatant[],state:readonly Combatant[],board:Board):WallStrike|undefined{
 const raised=strikeWallChoices(actor,state,board),built=hasWayTo(actor,foes,board)?[]:mapWallChoices(actor,state,board);
 if(!raised.length&&!built.length)return;
 const usual=(id:string)=>{const w=actor.weapons.find(w=>w.id===id)!;return w.damageDice*(w.damageDie+1)/2+w.damageBonus;};
 const best=Math.max(...[...raised,...built].map(c=>usual(c.weaponId))),way=wayIn(foes,board,hardness=>best-hardness);
 const cost=(c:WallStrike)=>Math.min(way.get(tileKey(c.x,c.y))??Infinity,c.side===0?way.get(tileKey(c.x,c.y-1))??Infinity:c.side===1?way.get(tileKey(c.x-1,c.y))??Infinity:Infinity);
 const useful=[...raised,...built.filter(c=>usual(c.weaponId)>mapWall(board.tileMap.get(tileKey(c.x,c.y)))!.hardness&&Number.isFinite(cost(c)))];
 return useful.sort((a,b)=>Number(a.ranged)-Number(b.ranged)||cost(a)-cost(b)||a.hp-b.hp||usual(b.weaponId)-usual(a.weaponId))[0];
}
