import type {Combatant,CombatEncounterData,GridTile,WeaponAttack} from '../../../types/pf2e';
import {tileKey,getPf2eDistanceFt3D,getTileElevationFt} from '../combat/gridGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {occupiedSquareKeys,sizeSquares} from '../combat/areaGeometry';

export const bosunRootId='pathfinder-npc-core:XrXTfNGxEWLE9Qqb';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const pikeId='FXduVQD4iGJxgXX2';
const text="Published rule (manual unless separately automated): The bosun makes a melee Strike with their naval pike.\n\nIf this Strike hits, the bosun can either move the target 5 feet within the pike's reach or make a fist Strike against the target without increasing their multiple attack penalty until after the fist Strike.";
/** Exact archived root and melee occurrence, never display-name matching.
 * The activity handler independently validates the optional fist occurrence. */
export function reviewedBosunPike(actor:Combatant):WeaponAttack|undefined{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||actor.defeated||root?.parentId!==bosunRootId||root.revision!==revision||root.actorId!==actor.id||root.placementId!==actor.sourceEnemyId)return;
 if(actor.abilities?.filter(a=>a.name==='Pike and Strike'&&a.actions===2&&a.description===text).length!==1)return;
 const matches=actor.weapons.filter(w=>w.id===pikeId&&!w.isRanged&&w.reachFt===5&&w.damageType==='piercing');
 return matches.length===1?matches[0]:undefined;
}
/** Deliberately bounded same-level forced reposition: one open unoccupied
 * square, remaining within reach. No hazardous terrain, grapples, mounts,
 * large footprints, drops or independent movement triggers. */
export function bosunPikeShift(actor:Combatant,target:Combatant,state:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>){
 const weapon=reviewedBosunPike(actor);
 if(!weapon||target.defeated||target.side==='enemy'||sizeSquares(actor.size)!==1||sizeSquares(target.size)!==1||
   target.mountedOnId||target.mountedRiderId||target.conditions.some(c=>['Grabbed','Restrained','Immobilized','Petrified','Flying','Climbing'].includes(c.name))||
   state.some(c=>c.conditions.some(k=>(k.name==='Grabbed'||k.name==='Restrained')&&k.sourceId===target.id))||
   actor.zFt!==target.zFt||getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,target.x,target.y,target.zFt)>weapon.reachFt||
   checkLineAndCover(actor.x,actor.y,target.x,target.y,tileMap).blocked)return;
 const occupied=new Set(state.filter(c=>c.id!==target.id&&!c.defeated).flatMap(occupiedSquareKeys));
 const candidates:{x:number;y:number;zFt:number;score:number}[]=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  if(!dx&&!dy)continue;
  const x=target.x+dx,y=target.y+dy,key=tileKey(x,y),tile=tileMap.get(key),zFt=getTileElevationFt(x,y,tileMap);
  if(x<0||y<0||x>=encounter.gridWidth||y>=encounter.gridHeight||occupied.has(key)||zFt!==target.zFt||
     (tile&&tile.terrain!=='open')||checkLineAndCover(actor.x,actor.y,x,y,tileMap).blocked||
     getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,x,y,zFt)>weapon.reachFt)continue;
  // Prefer separating the target from its allies, deterministic tie order.
  const score=state.filter(c=>c.side===target.side&&c.id!==target.id&&!c.defeated).reduce((n,c)=>n+getPf2eDistanceFt3D(c.x,c.y,c.zFt,x,y,zFt),0);
  candidates.push({x,y,zFt,score});
 }
 const best=candidates.sort((a,b)=>b.score-a.score||a.y-b.y||a.x-b.x)[0];
 return best?{x:best.x,y:best.y,zFt:best.zFt}:undefined;
}

export function reviewedBosunFist(actor:Combatant):WeaponAttack|undefined{
 if(!reviewedBosunPike(actor))return;
 const matches=actor.weapons.filter(w=>w.id==='598qUP8bkS1TdMEY'&&!w.isRanged&&w.reachFt===5&&w.damageType==='bludgeoning'&&['unarmed','agile','nonlethal'].every(t=>w.traits.includes(t)));
 return matches.length===1?matches[0]:undefined;
}
