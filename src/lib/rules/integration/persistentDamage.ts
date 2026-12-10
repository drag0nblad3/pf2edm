import type {ConditionInstance,Combatant} from '../../../types/pf2e';
import {reconcileConditionDependencies} from './conditionDependencies';
import {druidPersistentRecoveryDC} from '../../playerRules';
import {heritagePersistentRecoveryDC} from '../../ancestryHeritageRules';
import {canonicalDamageType} from '../../damagePackets';
import {rollFormula} from '../../pf2eRules';
import {nominalDamageMean} from '../resolution/damageFormula';
import {checkedDie,type DieRoller} from '../resolution/checks';

export const persistentDamageType=(condition:ConditionInstance)=>canonicalDamageType(condition.damageType??'bleed');

/** Persistent damage is a separate condition per damage type, not per
 * attacker or faction. Different types coexist; the stronger same-type
 * effect replaces the weaker, including additive dice formulas. */
export function strongestPersistentConditions(conditions:readonly ConditionInstance[]):ConditionInstance[]{
 const byType=new Map<string,{condition:ConditionInstance;mean:number}>();
 for(const condition of conditions){
  if(condition.name!=='Persistent Damage'||!condition.damageFormula)continue;
  const mean=nominalDamageMean(condition.damageFormula);
  if(mean===undefined)continue;
  const type=persistentDamageType(condition),old=byType.get(type);
  if(!old||mean>old.mean)byType.set(type,{condition,mean});
 }
 return [...byType.values()].map(v=>v.condition);
}
export function removePersistentDamageType(conditions:readonly ConditionInstance[],type:string):ConditionInstance[]{
 const canonical=canonicalDamageType(type);
 return reconcileConditionDependencies(conditions.filter(c=>c.name!=='Persistent Damage'||persistentDamageType(c)!==canonical));
}
export function mergePersistentCondition(conditions:readonly ConditionInstance[],incoming:ConditionInstance):ConditionInstance[]{
 if(incoming.name!=='Persistent Damage')throw Error('Expected persistent damage condition');
 if(!incoming.damageFormula||nominalDamageMean(incoming.damageFormula)===undefined)return [...conditions];
 const type=persistentDamageType(incoming);
 const related=conditions.filter(c=>c.name==='Persistent Damage'&&persistentDamageType(c)===type);
 const [strongest]=strongestPersistentConditions([...related,{...incoming,damageType:type}]);
 // Reconcile only after selecting the winner; removing and re-adding the
 // same surviving occurrence must not prematurely expire its dependents.
 return reconcileConditionDependencies([...conditions.filter(c=>c.name!=='Persistent Damage'||persistentDamageType(c)!==type),strongest]);
}

import {rollPersistentDamage,rollPersistentRecovery} from '../effects/persistentDamage';
import type {ConditionEffect} from '../effects/conditions';

/** Snapshot one simultaneous damage event. The selected condition identity
 * travels with the batch until damage (including a defensive prompt) settles. */
export function planPersistentDamageBatch(conditions:readonly ConditionInstance[],roll:DieRoller){
 const selected=strongestPersistentConditions(conditions);
 const effects:ConditionEffect[]=selected.map((c,i)=>({id:String(i),name:'persistent-damage',sourceId:c.sourceId??'unattributed',duration:{kind:'until-removed'},damage:{type:persistentDamageType(c),formula:c.damageFormula!,min:0,max:0}}));
 const ticks=rollPersistentDamage(effects,f=>Math.max(0,rollFormula(f,sides=>checkedDie(roll,sides)).total));
 return ticks.map(t=>({type:t.damageType,rawDamage:t.amount,condition:selected[Number(t.effectId)],formula:selected[Number(t.effectId)].damageFormula!}));
}
export function persistentRecoveryDC(actor:Combatant|undefined,type:string){
 return Math.min(druidPersistentRecoveryDC(actor,type),actor?heritagePersistentRecoveryDC(actor,type):15);
}
/** Recovery belongs to the actual damage settlement, not its preview. Do not
 * remove an unrelated replacement applied while a damage window was pending. */
export function settlePersistentRecovery(actor:Combatant,selected:readonly ConditionInstance[],roll:DieRoller){
 const checks: {type:string;recovery:ReturnType<typeof rollPersistentRecovery>}[]=[];
 let conditions=actor.conditions;
 for(const c of selected){
  const type=persistentDamageType(c);
  const active=strongestPersistentConditions(conditions).find(k=>persistentDamageType(k)===type);
  if(!active||active.damageFormula!==c.damageFormula||active.sourceId!==c.sourceId||active.applicationId!==c.applicationId)continue;
  const recovery=rollPersistentRecovery(persistentRecoveryDC(actor,type),roll);
  checks.push({type,recovery});
  if(recovery.success)conditions=removePersistentDamageType(conditions,type);
 }
 return {actor:{...actor,conditions},checks};
}

/** Snapshot one end-of-turn tick per type. Damage and recovery each use
 * the supplied die stream; ordinary flat checks have no degree adjustment. */
export function planPersistentDamageTicks(conditions:readonly ConditionInstance[],roll:DieRoller,actor?:Combatant|((type:string)=>number)){
 return strongestPersistentConditions(conditions).map(condition=>{
  const type=persistentDamageType(condition);
  const rawDamage=rollFormula(condition.damageFormula!,sides=>checkedDie(roll,sides)).total;
  const recovery=rollPersistentRecovery(typeof actor==='function'?actor(type):persistentRecoveryDC(actor,type),roll);
  return {type,rawDamage,recovery,formula:condition.damageFormula!};
 });
}

