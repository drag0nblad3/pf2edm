import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {beyondLedge,climbsFreely,ladderChoices,mapWall,mapWallChoices,strikeWallChoices,type LadderChoice,type WallStrike} from '../integration/battlefieldObjectStrike';
import {WALL_HARDNESS,WOODEN_PALISADE,ledgeOver,raisedWall,setPerch} from '../integration/auraStanceTerrain';
import type {StrikeGeometry} from '../integration/atomicStrike';
import {movementAllowanceFt} from './reachability';
import {checkCreatureLine} from './visibility';
import {isAirborne} from './groundContact';
import {LEDGE_FT,canShareFootprint,creatureDistanceFt,footprintCells,footprintFits,footprintStepFits,footprintWidth,getTileElevationFt,movingFootprint,perchOf,tileKey,wallBetween} from './gridGeometry';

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

type Spot={x:number;y:number;ledge?:string;climb?:true};
/** The next step of the shortest way to somebody to fight, by foot, by palisade ladder and over mounds. What is weighed is actions:
 * checks slow whoever climbs without a climb Speed, and the drop on the far side of the wall hurts them. */
export function chooseWay(actor:Combatant,foes:readonly Combatant[],state:readonly Combatant[],g:StrikeGeometry,arms:{reachFt:number;rangeFt:number},strides:ReadonlyMap<string,unknown>):{go:'ladder';choice:LadderChoice}|{go:'walk';toLadder:boolean;x:number;y:number}|{go:'climb';x:number;y:number}|undefined{
 const owners=state.filter(o=>raisedWall(o,WOODEN_PALISADE)?.ledges);
 if(isAirborne(actor)||!arms.reachFt&&!arms.rangeFt)return;
 const {tileMap,encounter}=g,perch=perchOf(actor),wide=footprintWidth(actor),free=climbsFreely(actor),speed=Math.max(5,movementAllowanceFt(actor,state,'stride'));
 const climb=(feet:number)=>speed*(free?Math.ceil(feet/Math.max(5,movementAllowanceFt(actor,state,'climb'))):Math.ceil(feet/6)),drop=speed*(free?1:2);
 const key=(s:Spot)=>tileKey(s.x,s.y)+(s.ledge?'|'+s.ledge:''),free1=(x:number,y:number)=>canShareFootprint({...actor,x,y},state);
 const at=(s:Spot):Combatant=>{
  const groundFt=getTileElevationFt(s.x,s.y,tileMap),bare={...setPerch(actor,undefined,encounter.id),x:s.x,y:s.y,zFt:groundFt};
  return s.ledge?setPerch(bare,{ownerId:s.ledge,x:s.x,y:s.y,feet:LEDGE_FT,groundFt},encounter.id):bare;
 };
 const fights=(s:Spot)=>{const me=at(s);return foes.some(f=>{const d=creatureDistanceFt(me,f);return (d<=arms.reachFt||!!s.ledge&&d<=arms.rangeFt)&&!checkCreatureLine(me,f,tileMap).blocked;});};
 const start:Spot={x:actor.x,y:actor.y,...(perch?.feet===LEDGE_FT?{ledge:perch.ownerId}:{})},half=!!perch&&!start.ledge;
 const best=new Map([[key(start),{spot:start,cost:0,from:undefined as string|undefined}]]),queue=[{spot:start,cost:0}],done=new Set<string>();
 let goal:string|undefined;
 while(queue.length){
  queue.sort((a,b)=>a.cost-b.cost);
  const {spot,cost}=queue.shift()!,k=key(spot);
  if(done.has(k))continue;
  done.add(k);
  if(!(half&&k===key(start))&&fights(spot)){goal=k;break;}
  const go=(to:Spot,extra:number)=>{const t=key(to);if(!done.has(t)&&cost+extra<(best.get(t)?.cost??Infinity)){best.set(t,{spot:to,cost:cost+extra,from:k});queue.push({spot:to,cost:cost+extra});}};
  if(spot.ledge){
   for(const [dx,dy] of around)if(ledgeOver(state,spot.ledge,spot.x+dx,spot.y+dy,wide)&&footprintStepFits({...actor,x:spot.x,y:spot.y},{...actor,x:spot.x+dx,y:spot.y+dy},encounter,tileMap)&&getTileElevationFt(spot.x+dx,spot.y+dy,tileMap)===getTileElevationFt(spot.x,spot.y,tileMap)&&free1(spot.x+dx,spot.y+dy))go({x:spot.x+dx,y:spot.y+dy,ledge:spot.ledge},5);
   go({x:spot.x,y:spot.y},climb(LEDGE_FT));
   for(const [x,y] of beyondLedge(state,spot.ledge,spot.x,spot.y,wide))if(footprintFits({...actor,x,y,zFt:getTileElevationFt(x,y,tileMap)},encounter,tileMap)&&free1(x,y))go({x,y},drop);
   continue;
  }
  for(const o of owners)if(ledgeOver(state,o.id,spot.x,spot.y,wide)&&free1(spot.x,spot.y))go({x:spot.x,y:spot.y,ledge:o.id},climb(half&&k===key(start)?LEDGE_FT-perch!.feet:LEDGE_FT));
  // Halfway up, walking starts with climbing down.
  const down=half&&k===key(start)?climb(perch!.feet):0;
  const here=at(spot);
  for(const [dx,dy] of around){
   const to={x:spot.x+dx,y:spot.y+dy},there={...here,...to,zFt:getTileElevationFt(to.x,to.y,tileMap)};
   if(footprintStepFits(here,{...there,zFt:here.zFt},encounter,tileMap))go(to,5+down);
   // Up onto a mound is a Climb.
   else if(!down&&tileMap.get(tileKey(to.x,to.y))?.mound&&footprintStepFits(here,there,encounter,tileMap,false,true)&&free1(to.x,to.y))go({...to,climb:true},climb(5)+5);
  }
 }
 if(!goal)return;
 const path:Spot[]=[];
 for(let k:string|undefined=goal;k;k=best.get(k)!.from)path.unshift(best.get(k)!.spot);
 const choices=ladderChoices(actor,state,g),pick=(way:LadderChoice['way'],s:Spot)=>choices.find(c=>c.way===way&&c.x===s.x&&c.y===s.y),turn=(c:LadderChoice|undefined)=>c&&{go:'ladder' as const,choice:c};
 const next=path[1];
 if(!next)return;
 if(half)return turn(pick(next.ledge?'up':'down',start));
 if(start.ledge){
  if(!next.ledge)return turn(next.x===start.x&&next.y===start.y?pick('down',start):pick('over',next));
  let last=1;while(path[last+1]?.ledge)last++;
  for(;last>0;last--){const c=pick('along',path[last]);if(c)return turn(c);}
  return;
 }
 const up=path.findIndex(s=>s.ledge||s.climb);
 if(next.climb)return {go:'climb',x:next.x,y:next.y};
 if(up===1)return turn(pick('up',start));
 for(let i=(up<0?path.length:up)-1;i>0;i--)if(strides.has(tileKey(path[i].x,path[i].y)))return {go:'walk',toLadder:up>0,x:path[i].x,y:path[i].y};
}
