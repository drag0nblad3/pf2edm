import {ownsHeritageDiehard} from './ancestryAuthority';
import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import {addOrUpdateCondition,getConditionValue,hasCondition,removeCondition} from '../../combatEngine';

/** One native death threshold for damage and recovery. Diehard and other
 * derived maxima require separately validated acquisition, not a feat name
 * or untrusted serialized override. The default remains four; exact heritage grants are projected at encounter creation and validated on restoration. */
export function dyingMaximum(actor:Pick<Combatant,'id'>&Partial<Pick<Combatant,'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'heritageDiehard'|'masterCombatantId'>>):number {
 return ownsHeritageDiehard(actor)?5:4;
}
export function deathThreshold(actor:Combatant):number {
 return Math.max(1,dyingMaximum(actor)-getConditionValue(actor,'Doomed'));
}
export function dyingAfterDamage(actor:Combatant,critical:boolean):{value:number;dead:boolean;wasDying:boolean} {
 const wasDying=hasCondition(actor,'Dying');
 const increment=critical?2:1;
 const next=wasDying?getConditionValue(actor,'Dying')+increment:increment+getConditionValue(actor,'Wounded');
 const limit=deathThreshold(actor);
 return {value:Math.min(limit,next),dead:next>=limit,wasDying};
}
/** Replace rather than max-stack Dying: a successful recovery must actually
 * decrease the condition. Wounded increases only when Dying is removed. */
export function settleDyingRecovery(actor:Combatant,degree:DegreeOfSuccess):{actor:Combatant;value:number} {
 const old=getConditionValue(actor,'Dying');
 if(!hasCondition(actor,'Dying')||actor.defeated)return {actor,value:old};
 const limit=deathThreshold(actor);
 const delta=degree==='criticalSuccess'?-2:degree==='success'?-1:degree==='failure'?1:2;
 const value=Math.max(0,Math.min(limit,old+delta));
 const without=removeCondition(actor.conditions,'Dying');
 const conditions=value===0
  ?addOrUpdateCondition(without,{name:'Wounded',value:getConditionValue(actor,'Wounded')+1})
  :addOrUpdateCondition(without,{name:'Dying',value});
 return {actor:{...actor,conditions,defeated:value>=limit},value};
}
