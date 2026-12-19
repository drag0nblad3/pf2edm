import type {ConditionInstance,SaveKey} from '../../../types/pf2e';

/** The saving throw of the effect that applied a condition. Rules that grant
 * "a new saving throw to end an effect" read it; it is never a level-based DC. */
export interface EffectSaveOrigin {readonly dc:number;readonly save:SaveKey;readonly traits:readonly string[]}

const SAVES:readonly SaveKey[]=['fortitude','reflex','will'];
/** Stamp the originating save on a mental effect's conditions. Other effects
 * are left unchanged until a consumer needs them. */
export function withMentalEffectSave(conditions:readonly ConditionInstance[],dc:number|undefined,save:SaveKey|undefined,traits:readonly string[]|undefined):ConditionInstance[]{
 const normalized=(traits??[]).map(t=>t.trim().toLowerCase());
 if(!normalized.includes('mental')||!Number.isSafeInteger(dc)||dc!<=0||!save||!SAVES.includes(save))return [...conditions];
 const effectSave:EffectSaveOrigin={dc:dc!,save,traits:[...new Set(normalized)].sort()};
 return conditions.map(c=>c.effectSave?c:{...c,effectSave});
}
export function validEffectSaveOrigin(v:unknown):v is EffectSaveOrigin{
 const o=v as EffectSaveOrigin;
 return !!o&&typeof o==='object'&&Number.isSafeInteger(o.dc)&&o.dc>0&&SAVES.includes(o.save)&&Array.isArray(o.traits)&&o.traits.every(t=>typeof t==='string');
}
