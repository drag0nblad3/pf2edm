import type {ConditionInstance} from '../../../types/pf2e';

/** What a creature takes when the attack roll that this misfortune changed fails. */
export interface AttackMisfortune {readonly formula:string;readonly type:string}
type Holder={readonly conditions?:readonly ConditionInstance[]};
/** The misfortune on this creature's next attack roll, a Strike or a spell attack: it rolls twice for the lower result. */
export const attackMisfortune=(attacker:Holder)=>attacker.conditions?.find(c=>!!c.attackMisfortune);
/** Any attack roll uses it up, also one that a fortune effect evened out. */
export const spendAttackMisfortune=<T extends Holder>(attacker:T):T=>attackMisfortune(attacker)?{...attacker,conditions:attacker.conditions!.filter(c=>!c.attackMisfortune)}:attacker;
