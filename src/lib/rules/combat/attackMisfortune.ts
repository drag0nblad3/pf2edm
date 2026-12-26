import type {ConditionInstance} from '../../../types/pf2e';

/** What a creature takes when the attack roll that this misfortune changed fails. */
export interface AttackMisfortune {readonly formula:string;readonly type:string}
type Holder={readonly conditions?:readonly ConditionInstance[]};
const omen=(c:ConditionInstance)=>c.name==='Ill Omen';
/** The misfortune on this creature's next attack roll, a Strike or a spell attack: it rolls twice for the lower result. */
export const attackMisfortune=(attacker:Holder)=>attacker.conditions?.find(c=>!!c.attackMisfortune)??checkMisfortune(attacker);
/** The misfortune that reaches skill checks too. */
export const checkMisfortune=(actor:Holder)=>actor.conditions?.find(omen);
/** Whether one attack roll uses this condition up. */
export const usedByAttackRoll=(c:ConditionInstance)=>!!c.attackMisfortune||usedByCheck(c);
const usedByCheck=(c:ConditionInstance)=>omen(c)&&(c.value??1)<2;
const without=<T extends Holder>(actor:T,used:(c:ConditionInstance)=>boolean):T=>actor.conditions?.some(used)?{...actor,conditions:actor.conditions.filter(c=>!used(c))}:actor;
/** Any attack roll uses it up, also one that a fortune effect evened out. */
export const spendAttackMisfortune=<T extends Holder>(attacker:T):T=>without(attacker,usedByAttackRoll);
export const spendCheckMisfortune=<T extends Holder>(actor:T):T=>without(actor,usedByCheck);
/** The die of a skill check, rolled twice for the worse result under such a misfortune. */
export const rollSkillDie=(actor:Holder,roll:(sides:number)=>number):number=>{const first=roll(20);return checkMisfortune(actor)?Math.min(first,roll(20)):first;};
