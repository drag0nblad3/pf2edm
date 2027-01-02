import type {Combatant} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {isNear} from './gridGeometry';

/** Stances whose aura helps skill checks, by how far the aura reaches. */
export const DEVRIN_STANCE_ACTION_ID='feat:devrins-cunning-stance';
export const DEVRIN_STANCE_EXPANDED_ACTION_ID='feat:devrins-cunning-stance-expanded';
const REACH:Readonly<Record<string,number>>={[DEVRIN_STANCE_ACTION_ID]:15,[DEVRIN_STANCE_EXPANDED_ACTION_ID]:20};
const reachOf=(c:Combatant)=>c.defeated?undefined:REACH[c.stanceState?.active?.id??''];

let sources:readonly Combatant[]=[];
/** Like onBoard: skill checks made inside see who stands in which aura, though each check only knows its own creature. */
export function withSkillAuras<T>(state:readonly Combatant[],run:()=>T):T{
 const before=sources;
 sources=state.filter(reachOf);
 try{return run();}finally{sources=before;}
}
/** The auras on the screen, for what the controls ask between actions. */
export const showSkillAuras=(state:readonly Combatant[])=>{sources=state.filter(reachOf);};
/** The aura's status bonus to a creature's skill checks. */
export const skillAuraModifiers=(c:Combatant):NumericModifier[]=>
 sources.some(a=>a.side===c.side&&(a.id===c.id||isNear(a,c,reachOf(a)!)))?[{source:"Devrin's Cunning Stance",type:'status',value:1}]:[];
