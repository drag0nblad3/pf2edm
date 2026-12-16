import {templateDC,type CreatureTemplate} from '../core/creatureTemplate';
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
/** The recipient owns the injury and its recovery DC even if the exposing
 * creature leaves the encounter. Old normal-source injuries omit the DC. */
export function embeddedToothRemovalDC(c:ConditionInstance):number|undefined{
 if(!embeddedTooth(c))return;
 const dc=c.spellDC??26;
 return [templateDC('weak',26),26,templateDC('elite',26)].includes(dc)?dc:undefined;
}
export function embeddedInjuryIssue(conditions:readonly ConditionInstance[]):string|undefined{
 const teeth=conditions.filter(c=>c.name==='Embedded Tooth');
 if(teeth.length>1||teeth.some(c=>embeddedToothRemovalDC(c)===undefined))return 'Invalid embedded injury recovery DC';
}
export function embeddedToothGrants(applicationId:string,template:CreatureTemplate='none'):ConditionInstance[]{
 const base={sourceId:TOOTH_SOURCE,applicationId},ref={name:'Embedded Tooth' as const,...base};
 return [{name:'Embedded Tooth',...base,...(template==='none'?{}:{spellDC:templateDC(template,26)})},{name:'Drained',value:1,conditionFloor:true,...base,expiresWithCondition:ref},{name:'Persistent Damage',damageType:'bleed',damageFormula:'1d6',...base,expiresWithCondition:ref}];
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
