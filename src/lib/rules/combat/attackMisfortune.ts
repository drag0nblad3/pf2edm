import type {ConditionInstance} from '../../../types/pf2e';

/** What a creature takes when the attack roll that this misfortune changed fails. */
export interface AttackMisfortune {readonly formula:string;readonly type:string}
type Holder={readonly conditions?:readonly ConditionInstance[]};
const omen=(c:ConditionInstance)=>c.name==='Ill Omen'||c.name==='Guided Timeline'&&c.note!=='fortune';
const luck=(c:ConditionInstance)=>c.name==='Guided Timeline'&&c.note==='fortune';
/** Fey's Fortune (actions:TMBXArwICQRJdwT6): declared, and waiting for the next skill check. No attack roll uses it. */
export const skillFortune=(actor:Holder)=>actor.conditions?.find(c=>c.name==="Fey's Fortune")??nextRollFortune(actor);
/** The fortune on this creature's next attack roll or skill check. */
export const nextRollFortune=(actor:Holder)=>actor.conditions?.find(luck);
/** The misfortune on this creature's next attack roll, a Strike or a spell attack: it rolls twice for the lower result. */
export const attackMisfortune=(attacker:Holder)=>attacker.conditions?.find(c=>!!c.attackMisfortune)??checkMisfortune(attacker);
/** The misfortune that reaches skill checks too. */
export const checkMisfortune=(actor:Holder)=>actor.conditions?.find(omen);
/** Whether one attack roll uses this condition up. */
export const usedByAttackRoll=(c:ConditionInstance)=>!!c.attackMisfortune||usedByCheck(c);
const usedByCheck=(c:ConditionInstance)=>luck(c)||omen(c)&&(c.value??1)<2;
const without=<T extends Holder>(actor:T,used:(c:ConditionInstance)=>boolean):T=>actor.conditions?.some(used)?{...actor,conditions:actor.conditions.filter(c=>!used(c))}:actor;
/** Any attack roll uses it up, also one that a fortune effect evened out. */
export const spendAttackMisfortune=<T extends Holder>(attacker:T):T=>without(attacker,usedByAttackRoll);
export const spendCheckMisfortune=<T extends Holder>(actor:T):T=>without(actor,c=>usedByCheck(c)||c.name==="Fey's Fortune");
/** Whether the next skill check uses something up here. */
export const skillDieHeld=(actor:Holder)=>!!skillFortune(actor)||!!checkMisfortune(actor);
/** The die of a skill check, rolled twice under a fortune or a misfortune; one of each cancel out. */
export const rollSkillDie=(actor:Holder,roll:(sides:number)=>number):number=>{const first=roll(20),lucky=!!skillFortune(actor);return lucky===!!checkMisfortune(actor)?first:(lucky?Math.max:Math.min)(first,roll(20));};
