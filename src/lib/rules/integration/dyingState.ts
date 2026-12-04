import { evaluateDegreeOfSuccess } from '../../pf2eRules';
import { playerRecoveryDC } from '../../playerRules';
import type { DieRoller } from '../resolution/checks';
import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import {addOrUpdateCondition,getConditionValue,hasCondition,removeCondition} from '../../combatEngine';

/** One native death threshold for damage and recovery. Diehard and other
 * derived maxima require separately validated acquisition, not a feat name
 * or untrusted serialized override. The existing default remains four. */
export function dyingMaximum(_actor:Pick<Combatant,'id'>):number {
 return 4;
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

export function heroicRecovery(actor:Combatant):Combatant {
 if(!hasCondition(actor,'Dying')||actor.heroPoints<=0||actor.defeated)return actor;
 return {...actor,heroPoints:0,currentHp:0,conditions:removeCondition(actor.conditions,'Dying')};
}
export function planDyingRecovery(actor:Combatant,roll:DieRoller){
 const dc=playerRecoveryDC(getConditionValue(actor,'Dying'),actor.feats?.some(f=>f.name.toLowerCase()==='toughness')??false);
 const nat=roll(20),degree=evaluateDegreeOfSuccess(nat,nat,dc);
 return {dc,nat,degree,value:settleDyingRecovery(actor,degree).value};
}
