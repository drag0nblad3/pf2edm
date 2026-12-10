import type {Combatant,MapLightSource} from '../../../types/pf2e';
import {combatLightsForState} from './wispAbilities';
import {footprintWidth} from '../combat/gridGeometry';

/** Read-only display projection; never publish tentative actors as committed
 * state. Recalculate owner-derived lights as well as their coordinates. */
export function projectBoardDisplayLights(lights:readonly MapLightSource[],actors:readonly Combatant[]):MapLightSource[]{
 const owners=new Map(actors.map(actor=>[actor.id,actor]));
 return combatLightsForState(lights,actors).flatMap(light=>{
  if(!light.attachedToCombatantId)return [light];
  const owner=owners.get(light.attachedToCombatantId);
  return owner&&!owner.defeated?[{...light,x:owner.x,y:owner.y}]:[];
 });
}
export function projectBoardSummonAnchors(actors:readonly Combatant[],dmMode:boolean){
 return actors.filter(actor=>actor.isSummoned&&!actor.defeated&&(dmMode||actor.side!=='enemy')).map(actor=>({id:actor.id,x:actor.x,y:actor.y,span:footprintWidth(actor)}));
}
