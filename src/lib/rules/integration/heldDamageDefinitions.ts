import type {EffectDefinition} from '../core/contracts';

export const HELD_TARGET_DAMAGE='damage.held-target';
export type HoldModifierSelector='escape-dc'|'swallow-whole-check';
export interface HoldModifierGrant {
 sourceId:string;
 selector:HoldModifierSelector;
 type:'circumstance';
 value:number;
}
/** Exact embedded Monster Core ability occurrence, not its display name. */
export const MORAY_HOLD_SOURCE='pathfinder-monster-core:WamGnH8v0QHz8NFr/item:sIfVG6GaZyAaZ3xW';
export const morayHoldModifiers:readonly HoldModifierGrant[]=[
 {sourceId:MORAY_HOLD_SOURCE,selector:'escape-dc',type:'circumstance',value:2},
 {sourceId:MORAY_HOLD_SOURCE,selector:'swallow-whole-check',type:'circumstance',value:2},
];
export interface HeldDamagePolicy {
 save:'fortitude'|null;
 die:4|6|8|10|12;
 dice?:number;
 bonus:number;
 dc:number;
 damageType:'piercing'|'bludgeoning';
 /** Additional typed component of the same damage roll, never a separate save. */
 secondary?:{type:'acid';dice:number;die:4|6|8|10|12;bonus:number};
 attack:boolean;
 require:'grabbed'|'hold';
 holdModifiers:readonly HoldModifierGrant[];
}
export function heldDamageEffect(id:string,policy:HeldDamagePolicy):EffectDefinition{
 return {id,type:HELD_TARGET_DAMAGE,data:{...policy,holdModifiers:policy.holdModifiers.map(m=>({...m}))}};
}

export const BLOOD_DRAIN='creature:mandragora-blood-drain';
export const BLOOD_DRAIN_APPLICATION='pathfinder-monster-core-2:V96EY8vLy7alnun9/item:sfWdhP3dRBdtmiol';
