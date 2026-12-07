import type {EffectDefinition} from '../core/contracts';

export const HELD_TARGET_DAMAGE='damage.held-target';
export interface HeldDamagePolicy {
 save:'fortitude'|null;
 die:6|8|10;
 bonus:number;
 dc:number;
 damageType:'piercing'|'bludgeoning';
 attack:boolean;
 require:'grabbed'|'hold';
 reinforceHold:boolean;
}
export function heldDamageEffect(id:string,policy:HeldDamagePolicy):EffectDefinition{
 return {id,type:HELD_TARGET_DAMAGE,data:{...policy}};
}
