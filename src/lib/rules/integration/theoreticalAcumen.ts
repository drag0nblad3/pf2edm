import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';

/** Theoretical Acumen (gnome 1, feats:MXkklchuimVSHZyd): once before the end
 * of your next turn, the skill that identified a creature stands in for
 * another number against it. The condition holds that skill's modifier; its
 * note says whether your own checks may spend it or only your defenses. */
export const THEORETICAL_ACUMEN='feats:MXkklchuimVSHZyd';
export const acumenAgainst=(actor:Pick<Combatant,'conditions'>,creatureId:string|undefined):ConditionInstance|undefined=>
 creatureId===undefined?undefined:actor.conditions.find(c=>c.name==='Theoretical Acumen'&&c.vsId===creatureId&&Number.isSafeInteger(c.value));
/** What the skill adds over the modifier it replaces; nothing when that is no better. */
const lift=(held:ConditionInstance|undefined,own:number):NumericModifier[]=>held&&held.value!>own?[{source:THEORETICAL_ACUMEN,type:'untyped',value:held.value!-own}]:[];
export const acumenForCheck=(actor:Combatant,creatureId:string,own:()=>number):NumericModifier[]=>{
 const held=acumenAgainst(actor,creatureId);
 return held&&held.note!=='defense'?lift(held,own()):[];
};
export const acumenForSave=(actor:Combatant,creatureId:string|undefined,own:()=>number):NumericModifier|undefined=>{
 const held=acumenAgainst(actor,creatureId);
 return held&&lift(held,own())[0];
};
export const spendAcumen=(conditions:Combatant['conditions']):Combatant['conditions']=>conditions.some(c=>c.name==='Theoretical Acumen')?conditions.filter(c=>c.name!=='Theoretical Acumen'):conditions;
