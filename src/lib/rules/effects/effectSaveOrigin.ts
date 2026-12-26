import type {ConditionInstance,SaveKey} from '../../../types/pf2e';
import {validCounteractTarget,type CounteractTarget} from './counteract';

/** The saving throw of the effect that applied a condition. Rules that grant
 * "a new saving throw to end an effect" read it; it is never a level-based DC. */
export interface EffectSaveOrigin {readonly dc:number;readonly save:SaveKey;readonly traits:readonly string[];readonly retryAtNextStart?:true;/** Its holder saves again at the end of each of its turns, ending the effect on a success. */readonly retryEachEnd?:true}

const SAVES:readonly SaveKey[]=['fortitude','reflex','will'];
/** Stamp the originating save on a mental effect's conditions. Other effects
 * are left unchanged until a consumer needs them. */
export function withMentalEffectSave(conditions:readonly ConditionInstance[],dc:number|undefined,save:SaveKey|undefined,traits:readonly string[]|undefined):ConditionInstance[]{
 const normalized=(traits??[]).map(t=>t.trim().toLowerCase());
 if(!Number.isSafeInteger(dc)||dc!<=0||!save||!SAVES.includes(save))return [...conditions];
 const effectSave:EffectSaveOrigin={dc:dc!,save,traits:[...new Set(normalized)].sort()};
 return conditions.map(c=>c.effectSave||!normalized.includes('mental')&&c.name!=='Controlled'?c:{...c,effectSave});
}
export function validEffectSaveOrigin(v:unknown):v is EffectSaveOrigin{
 const o=v as EffectSaveOrigin;
 return !!o&&typeof o==='object'&&Number.isSafeInteger(o.dc)&&o.dc>0&&SAVES.includes(o.save)&&Array.isArray(o.traits)&&o.traits.every(t=>typeof t==='string')&&(o.retryAtNextStart===undefined||o.retryAtNextStart===true)&&(o.retryEachEnd===undefined||o.retryEachEnd===true);
}
/** Whether a condition can carry its effect's counteract origin: a live
 * (positive or valueless) condition that no sustain or affliction owns. */
export function counteractableCondition(c:ConditionInstance){
 return (c.value===undefined||Number.isSafeInteger(c.value)&&c.value>0)&&!c.sustainClock&&!c.affliction&&!c.afflictionGrant;
}
/** Stamp the counteract origin (the effect's rank or level and its DC) on the
 * conditions one effect applies. Counteracting reads it (Mercy, elixirs,
 * Treat Condition); a condition that already records an origin keeps it. */
export function withCounteractOrigin(conditions:readonly ConditionInstance[],target:CounteractTarget|undefined):ConditionInstance[]{
 if(!validCounteractTarget(target))return [...conditions];
 return conditions.map(c=>c.counteractTarget||!counteractableCondition(c)?c:{...c,counteractTarget:structuredClone(target)});
}
