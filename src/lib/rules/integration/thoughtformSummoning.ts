import type {Combatant} from '../../../types/pf2e';

/** Thoughtform Summoning (feats:pqVG9mRKcXg5Rsjc): a psychic construct of the summoned creature.
 * It crosses enemies' spaces freely, but the ordinary rule against stopping in one still holds. */
export const THOUGHTFORM_NOTE='It is a psychic construct.';
export function asThoughtform(summoned:Combatant):Combatant{
 const physical=Math.floor(summoned.level/2);
 return {...summoned,name:summoned.name+' (thoughtform)',passesThroughEnemies:true,
  resistances:[...summoned.resistances??[],...(physical>0?[{type:'physical',value:physical}]:[])],
  weaknesses:[...summoned.weaknesses??[],{type:'force',value:5},{type:'mental',value:5}]};
}
