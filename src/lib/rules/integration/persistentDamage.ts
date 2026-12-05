import type {ConditionInstance,Combatant} from '../../../types/pf2e';
import {druidPersistentRecoveryDC} from '../../playerRules';
import {heritagePersistentRecoveryDC} from '../../ancestryHeritageRules';
import {canonicalDamageType} from '../../damagePackets';
import {rollFormula} from '../../pf2eRules';
import {nominalDamageMean} from '../resolution/damageFormula';
import {checkedDie,resolveFlatCheck,type DieRoller} from '../resolution/checks';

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
 return conditions.filter(c=>c.name!=='Persistent Damage'||persistentDamageType(c)!==canonical);
}
export function mergePersistentCondition(conditions:readonly ConditionInstance[],incoming:ConditionInstance):ConditionInstance[]{
 if(incoming.name!=='Persistent Damage')throw Error('Expected persistent damage condition');
 if(!incoming.damageFormula||nominalDamageMean(incoming.damageFormula)===undefined)return [...conditions];
 const type=persistentDamageType(incoming);
 const related=conditions.filter(c=>c.name==='Persistent Damage'&&persistentDamageType(c)===type);
 const [strongest]=strongestPersistentConditions([...related,{...incoming,damageType:type}]);
 return [...removePersistentDamageType(conditions,type),strongest];
}

/** Snapshot one end-of-turn tick per type. Damage and recovery each use
 * the supplied die stream; ordinary flat checks have no degree adjustment. */
export function planPersistentDamageTicks(conditions:readonly ConditionInstance[],roll:DieRoller,actor?:Combatant|((type:string)=>number)){
 return strongestPersistentConditions(conditions).map(condition=>{
  const type=persistentDamageType(condition);
  const rawDamage=rollFormula(condition.damageFormula!,sides=>checkedDie(roll,sides)).total;
  const recovery=resolveFlatCheck(typeof actor==='function'?actor(type):Math.min(druidPersistentRecoveryDC(actor,type),actor?heritagePersistentRecoveryDC(actor,type):15),roll);
  return {type,rawDamage,recovery,formula:condition.damageFormula!};
 });
}
