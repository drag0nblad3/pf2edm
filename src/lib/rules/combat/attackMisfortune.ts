import type {ConditionInstance} from '../../../types/pf2e';

/** Misfortune on attack rolls (and optionally skill checks): rolls twice for the lower result.
 * When `formula` and `type` are set, a failed attack also deals that damage. When `persistent` is true, it lasts its full duration instead of being consumed on the first roll. */
export interface AttackMisfortune {readonly formula?:string;readonly type?:string;readonly persistent?:true;readonly skills?:true}
type Holder={readonly conditions?:readonly ConditionInstance[]};
/** The misfortune on this creature's next attack roll, a Strike or a spell attack: it rolls twice for the lower result. */
export const attackMisfortune=(attacker:Holder)=>attacker.conditions?.find(c=>!!c.attackMisfortune);
/** Any attack roll uses up non-persistent misfortune, also one that a fortune effect evened out. */
export const spendAttackMisfortune=<T extends Holder>(attacker:T):T=>attacker.conditions?.some(c=>c.attackMisfortune&&!c.attackMisfortune.persistent)?{...attacker,conditions:attacker.conditions!.filter(c=>!(c.attackMisfortune&&!c.attackMisfortune.persistent))}:attacker;
/** Misfortune that also applies to skill checks (e.g. Ill Omen). */
export const skillMisfortune=(actor:Holder)=>actor.conditions?.find(c=>!!c.attackMisfortune?.skills);
/** Consumes non-persistent skill misfortune after a skill check. */
export const spendSkillMisfortune=<T extends Holder>(actor:T):T=>actor.conditions?.some(c=>c.attackMisfortune?.skills&&!c.attackMisfortune.persistent)?{...actor,conditions:actor.conditions!.filter(c=>!(c.attackMisfortune?.skills&&!c.attackMisfortune.persistent))}:actor;
