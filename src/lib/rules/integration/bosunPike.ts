import type {Combatant,CombatEncounterData,GridTile,WeaponAttack} from '../../../types/pf2e';
import {tileKey,creatureDistanceFt,withinCreatureReach,getTileElevationFt,footprintStepFits,footprintsOverlap} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {occupiedSquareKeys} from '../combat/areaGeometry';
import {meleeReachFt} from '../combat/sizeEffects';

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
 * step, remaining within reach. No hazardous terrain, grapples, mounts,
 * drops or independent movement triggers. Entire footprints must fit. */
export function bosunPikeShift(actor:Combatant,target:Combatant,state:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>){
 const weapon=reviewedBosunPike(actor);
 if(!weapon||target.defeated||target.side==='enemy'||
   target.mountedOnId||target.mountedRiderId||target.conditions.some(c=>['Grabbed','Restrained','Immobilized','Petrified','Flying','Climbing'].includes(c.name))||
   state.some(c=>c.conditions.some(k=>(k.name==='Grabbed'||k.name==='Restrained')&&k.sourceId===target.id))||
   actor.zFt!==target.zFt||!withinCreatureReach(actor,target,meleeReachFt(actor,weapon))||
   checkCreatureLine(actor,target,tileMap,meleeReachFt(actor,weapon),true).blocked)return;
 const blockers=state.filter(c=>c.id!==target.id&&!c.defeated);
 const candidates:{x:number;y:number;zFt:number;score:number}[]=[];
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  if(!dx&&!dy)continue;
  const x=target.x+dx,y=target.y+dy,zFt=getTileElevationFt(x,y,tileMap),next={...target,x,y,zFt};
  if(!footprintStepFits(target,next,encounter,tileMap)||blockers.some(c=>footprintsOverlap(c,next))||occupiedSquareKeys(next).some(k=>{const tile=tileMap.get(k);return (tile?.elevationFt??0)!==target.zFt||(tile&&tile.terrain!=='open');})||
     checkCreatureLine(actor,next,tileMap,meleeReachFt(actor,weapon),true).blocked||!withinCreatureReach(actor,next,meleeReachFt(actor,weapon)))continue;
  // Prefer separating the target from its allies, deterministic tie order.
  const score=state.filter(c=>c.side===target.side&&c.id!==target.id&&!c.defeated).reduce((n,c)=>n+creatureDistanceFt(c,next),0);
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
