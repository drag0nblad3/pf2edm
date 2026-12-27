import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {creatureDistanceFt,getTileElevationFt} from './gridGeometry';
import {computeReachableCells} from './reachability';

/** Whom a Fleeing creature runs from: what frightened it, when that is known. */
export function fleeingFrom(state:readonly Combatant[],actor:Combatant):Combatant|undefined{
 const fear=actor.conditions.find(c=>c.name==='Fleeing'&&(c.sourceId||c.expiresOnId));
 return fear&&state.find(c=>c.id!==actor.id&&!c.defeated&&(c.id===fear.sourceId||c.id===fear.expiresOnId));
}
/** A move a creature must make: away from what it flees, or toward who commanded it. */
export function compelledStride(actor:Combatant,state:Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>):{x:number;y:number}|'none'|undefined{
 const fleeing=actor.conditions.some(c=>c.name==='Fleeing'),called=actor.conditions.find(c=>c.name==='Compelled Approach');
 if(!fleeing&&!called)return;
 const foes=state.filter(c=>c.id!==actor.id&&!c.defeated&&(c.side==='enemy')!==(actor.side==='enemy'));
 const other=fleeing?fleeingFrom(state,actor)??[...foes].sort((a,b)=>creatureDistanceFt(actor,a)-creatureDistanceFt(actor,b))[0]:state.find(c=>c.id===called!.sourceId&&!c.defeated);
 if(!other)return 'none';
 const here=creatureDistanceFt(actor,other),away=fleeing?1:-1;
 const best=[...computeReachableCells(actor,encounter,tileMap,state,'stride')].map(([key,cell])=>{
  const [x,y]=key.split(',').map(Number),at={...actor,x,y,zFt:getTileElevationFt(x,y,tileMap)};
  return {x,y,gain:(creatureDistanceFt(at,other)-here)*away,cost:cell.cost,crowd:foes.filter(f=>creatureDistanceFt(at,f)<=5).length};
 }).filter(c=>c.gain>0).sort((a,b)=>b.gain-a.gain||(fleeing?a.crowd-b.crowd:0)||a.cost-b.cost)[0];
 return best?{x:best.x,y:best.y}:'none';
}
