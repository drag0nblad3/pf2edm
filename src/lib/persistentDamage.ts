import type { ConditionInstance, ImportedDamageComponent } from '../types/pf2e';
import {rollImportedDamage} from './damageResolution';
export function persistentConditions(components:ImportedDamageComponent[],critical:boolean):ConditionInstance[]{
 return components.filter(d=>d.category==='persistent'&&!d.healing&&!d.applyModifier&&rollImportedDamage(d.formula,()=>1)!==null).map(d=>({name:'Persistent Damage',damageType:d.type,damageFormula:d.formula,damageMultiplier:critical?2:1}));
}
export function persistentAmount(condition:ConditionInstance,die:(sides:number)=>number):number|null{
 if(!condition.damageFormula)return null;
 const roll=rollImportedDamage(condition.damageFormula,die);
 return roll===null?null:Math.floor(roll*(condition.damageMultiplier??1));
}
export function persistentAverage(condition:ConditionInstance):number|null{
 if(!condition.damageFormula)return null;
 const roll=rollImportedDamage(condition.damageFormula,s=>(s+1)/2);
 return roll===null?null:roll*(condition.damageMultiplier??1);
}
export function persistentLabel(c:ConditionInstance):string{
 const f=c.damageFormula??'Unspecified';
 return (c.damageMultiplier??1)===1?f:(c.damageMultiplier+' × ('+f+')');
}
export function samePersistentType(a:ConditionInstance,b:ConditionInstance):boolean{
 return a.name==='Persistent Damage'&&b.name==='Persistent Damage'&&(a.damageType??'bleed').toLowerCase()===(b.damageType??'bleed').toLowerCase();
}
export function recoverPersistent(conditions:ConditionInstance[],condition:ConditionInstance):ConditionInstance[]{
 return conditions.filter(c=>!samePersistentType(c,condition));
}

export function mergePersistentCondition(conditions:ConditionInstance[],incoming:ConditionInstance):ConditionInstance[]{
 const existing=conditions.find(c=>samePersistentType(c,incoming));
 if(!existing)return [...conditions,incoming];
 const oldAvg=persistentAverage(existing),newAvg=persistentAverage(incoming);
 const chosen=oldAvg===null?(newAvg===null?existing:incoming):newAvg===null||oldAvg>=newAvg?existing:incoming;
 return [...recoverPersistent(conditions,incoming),chosen];
}
