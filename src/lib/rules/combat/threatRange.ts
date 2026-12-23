import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {visiblePlanningTarget} from '../integration/boardActionPlanning';
import {getTileElevationFt,tileKey,withinCreatureReach} from './gridGeometry';
import {computeReachableCells} from './reachability';
import {meleeReachFt} from './sizeEffects';

/** Conditions that stop a creature from attacking at all. */
const HELPLESS=new Set<string>(['Unconscious','Paralyzed','Petrified','Dying','Dead']);

export interface ThreatRange {
  /** Squares where the mover could be hit by a melee attack without the enemy moving, and by whom. */
  now:ReadonlyMap<string,readonly string[]>;
  /** Further squares an enemy could attack in melee after one ordinary Stride. */
  afterStride:ReadonlySet<string>;
}

function meleeReach(actor:Combatant):number|undefined{
  const melee=actor.weapons.filter(w=>!w.isRanged);
  return melee.length?Math.max(...melee.map(w=>meleeReachFt(actor,w))):undefined;
}

/**
 * A planning aid, not a rule: where enemies the mover can place could attack in
 * melee. It covers positions only and says nothing about ranged attacks.
 */
export function projectThreatRange(mover:Combatant,actors:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>):ThreatRange{
  const now=new Map<string,string[]>(),afterStride=new Set<string>();
  const {gridWidth,gridHeight}=encounter;
  const zAt=(x:number,y:number)=>getTileElevationFt(x,y,tiles);
  for(const enemy of actors){
    if(enemy.side===mover.side||enemy.side==='ally'||mover.side==='ally'||!visiblePlanningTarget(mover,enemy)||enemy.conditions.some(c=>HELPLESS.has(c.name)))continue;
    const reach=meleeReach(enemy);
    if(reach===undefined)continue;
    const stands=[...computeReachableCells(enemy,encounter,tiles,[...actors],'stride').keys()].map(k=>k.split(',').map(Number));
    const span=Math.ceil(reach/5)+4;
    const covered=(from:Combatant,visit:(key:string)=>void)=>{
      for(let x=Math.max(0,from.x-span);x<=Math.min(gridWidth-1,from.x+span);x++)for(let y=Math.max(0,from.y-span);y<=Math.min(gridHeight-1,from.y+span);y++)
        if(withinCreatureReach(from,{...mover,x,y,zFt:zAt(x,y)},reach))visit(tileKey(x,y));
    };
    covered(enemy,key=>now.set(key,[...(now.get(key)??[]),enemy.id]));
    for(const [x,y] of stands)covered({...enemy,x,y,zFt:zAt(x,y)},key=>afterStride.add(key));
  }
  for(const key of now.keys())afterStride.delete(key);
  return {now,afterStride};
}
