import type {ConditionInstance} from '../../../types/pf2e';
export const TOOTH_SOURCE='creature:krooth-poison-tooth';
export function embeddedTooth(c:ConditionInstance):boolean{
 return c.name==='Embedded Tooth'&&c.sourceId===TOOTH_SOURCE&&!!c.applicationId;
}
export function embeddedInjuryGrant(c:ConditionInstance):boolean{
 const p=c.expiresWithCondition;
 return c.sourceId===TOOTH_SOURCE&&!!c.applicationId&&p?.name==='Embedded Tooth'&&p.sourceId===c.sourceId&&p.applicationId===c.applicationId&&
 (c.name==='Drained'&&c.value===1&&c.conditionFloor===true||c.name==='Persistent Damage'&&c.damageType==='bleed'&&c.damageFormula==='1d6');
}
export function embeddedBleedLocked(c:ConditionInstance):boolean{return c.name==='Persistent Damage'&&embeddedInjuryGrant(c);}
export function embeddedToothGrants(applicationId:string):ConditionInstance[]{
 const base={sourceId:TOOTH_SOURCE,applicationId},ref={name:'Embedded Tooth' as const,...base};
 return [{name:'Embedded Tooth',...base},{name:'Drained',value:1,conditionFloor:true,...base,expiresWithCondition:ref},{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d6',...base,expiresWithCondition:ref}];
}
/** Remove a selected physical injury, not every Drained source. Detach its
 * persistent bleed from the injury so ordinary recovery can proceed. */
export function removeEmbeddedTooth(conditions:ConditionInstance[]):ConditionInstance[]{
 const tooth=conditions.find(embeddedTooth);
 if(!tooth)return conditions;
 return conditions.flatMap(c=>{
  if(c===tooth)return [];
  if(!embeddedInjuryGrant(c)||c.applicationId!==tooth.applicationId)return [c];
  if(c.name==='Drained')return [];
  const {expiresWithCondition,...bleed}=c;return [bleed];
 });
}
