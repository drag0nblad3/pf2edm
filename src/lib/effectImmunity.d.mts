import type {Combatant,ConditionInstance} from '../types/pf2e';
type Target = Pick<Combatant,'traits'|'rawRules'|'immunities'>;
export function effectImmunity(target:Target, traits?:readonly string[], area?:boolean):string|undefined;
export function conditionImmunity(target:Target, condition:Pick<ConditionInstance,'name'|'damageType'>, traits?:readonly string[], area?:boolean):string|undefined;
