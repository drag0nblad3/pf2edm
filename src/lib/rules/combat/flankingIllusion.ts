import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {oppositeSides,withinCreatureReach} from './gridGeometry';

/** Figment's amp (The Tangible Dream): an illusion in one square flanks for a single melee
 * attack by its caster or an ally. A creature that disbelieves the figment isn't fooled. */
export const FLANKING_ILLUSION='Flanking Illusion' as const;
export const DISBELIEVES_FIGMENT='Disbelieves Figment' as const;
export const disbelieves=(target:Partial<Pick<Combatant,'conditions'>>,castId:string):boolean=>!!target.conditions?.some(c=>c.name===DISBELIEVES_FIGMENT&&c.applicationId===castId);
function flankers(target:Combatant,attacker:Combatant,state:readonly Combatant[],gangsUp:boolean):ConditionInstance[]{
 return state.filter(c=>c.side===attacker.side).flatMap(c=>c.conditions??[]).filter(c=>{
  if(c.name!==FLANKING_ILLUSION||!c.flankingIllusion||disbelieves(target,c.flankingIllusion.castId))return false;
  const body={...c.flankingIllusion,size:'Medium' as const};
  return withinCreatureReach(body,target,5)&&(gangsUp||oppositeSides(attacker,body,target));
 });
}
export const illusionFlanks=(target:Combatant,attacker:Combatant,state:readonly Combatant[],gangsUp=false):boolean=>flankers(target,attacker,state,gangsUp).length>0;
/** The state without its illusions, to see who would flank anyway. */
export const withoutIllusions=(state:readonly Combatant[]):Combatant[]=>state.map(c=>c.conditions?.some(k=>k.name===FLANKING_ILLUSION)?{...c,conditions:c.conditions.filter(k=>k.name!==FLANKING_ILLUSION)}:c);
/** The one illusion a melee attack just used, taken away. */
export function spendIllusion(state:readonly Combatant[],target:Combatant,attacker:Combatant,gangsUp:boolean):Combatant[]{
 const used=flankers(target,attacker,state,gangsUp)[0];
 return used?state.map(c=>c.conditions?.includes(used)?{...c,conditions:c.conditions.filter(k=>k!==used)}:c):[...state];
}
