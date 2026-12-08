import type {EffectDefinition} from '../core/contracts';
/** Leaf declaration identities; do not depend on the gameplay module graph. */
export const EVERSTAND_STANCE='feat:everstand-stance';
export const AGILE_SHIELD_GRIP_SOURCE='feats:dFQj6gLrbQi7APiA';
export const GRASPING_REACH_SOURCE='feats:weYZzyMmlCIC2TZt';
export const EQUIPMENT_MODE_EFFECT='equipment.mode-toggle';
export type EquipmentModeSelection='self'|'weapon';
export function equipmentModeEffect(id:string,selection:EquipmentModeSelection):EffectDefinition{
 return {id,type:EQUIPMENT_MODE_EFFECT,data:{selection}};
}
