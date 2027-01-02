import {embeddedInjuryGrant} from './embeddedInjury';
import type {ConditionInstance} from '../../../types/pf2e';
import {canonicalDamageType} from '../../damagePackets';
import type {NumericModifier} from '../resolution/modifiers';

/** Resolve exact and effective condition lifetimes together. Starting with
 * independent grants and growing a least fixed point prevents a cycle from
 * sustaining itself, even if an effective-condition edge has several parents.
 * A cleared dependent never reappears merely because a new parent is applied. */
export function reconcileConditionDependencies(conditions:ConditionInstance[]):ConditionInstance[]{
 if(!conditions.some(c=>c.expiresWithCondition||c.expiresWhileCondition!==undefined))return conditions;
 const parents=conditions.map((c,i)=>{
  const ref=c.expiresWithCondition, effective=c.expiresWhileCondition;
  if(ref&&effective!==undefined)return [];
  if(effective!==undefined){
   if(!effective||effective===c.name||effective==='Persistent Damage')return [];
   return conditions.flatMap((p,j)=>i!==j&&p.name===effective&&(p.value??1)>0?[j]:[]);
  }
  if(!ref)return null;
  if(!ref.sourceId||!ref.applicationId||!ref.name||ref.name==='Persistent Damage'&&!ref.damageType||ref.name!=='Persistent Damage'&&ref.damageType!==undefined)return [];
  const matches=conditions.flatMap((p,j)=>j!==i&&p.name===ref.name&&p.sourceId===ref.sourceId&&p.applicationId===ref.applicationId&&(ref.damageType===undefined||!!p.damageType&&canonicalDamageType(p.damageType)===canonicalDamageType(ref.damageType))?[j]:[]);
  return matches.length===1?matches:[];
 });
 const live=new Set<number>(parents.flatMap((p,i)=>p===null?[i]:[]));
 let changed=true;
 while(changed){
  changed=false;
  for(let i=0;i<parents.length;i++){
   if(!live.has(i)&&parents[i]?.some(j=>live.has(j))){live.add(i);changed=true;}
  }
 }
 const next=conditions.filter((_,i)=>live.has(i));
 return next.length===conditions.length?conditions:next;
}

/** Whether this creature itself has that one in its grip. What a spell or snare it made holds with is not its hands. */
export const heldBy=(c:Pick<ConditionInstance,'name'|'sourceId'|'escapeBound'>,id:string|undefined):boolean=>(c.name==='Grabbed'||c.name==='Restrained')&&c.sourceId===id&&!c.escapeBound;
export function validEquipmentInterference(c:ConditionInstance):boolean{
 const e=c.equipmentInterference;
 return c.name==='Item Effect'&&typeof c.sourceId==='string'&&!!c.sourceId&&typeof c.applicationId==='string'&&!!c.applicationId&&!!e&&
 (e.kind==='weapon'?typeof c.weaponId==='string'&&!!c.weaponId&&Number.isSafeInteger(e.attack)&&e.attack<0&&e.attack>=-20&&Number.isSafeInteger(e.damage)&&e.damage<0&&e.damage>=-20&&c.conditionSpeedPenaltyFt===undefined:
 e.kind==='armor'&&c.weaponId===undefined&&Number.isSafeInteger(e.speed)&&e.speed<0&&e.speed>=-30&&e.speed===c.conditionSpeedPenaltyFt&&c.penalizesAllSpeeds===true);
}
/** Rider data must belong to an actual positive, source-owned Sickened grant. */
export function validConditionRecoveryRiders(c:ConditionInstance):boolean{
 if(c.equipmentInterference!==undefined&&!validEquipmentInterference(c))return false;
 if(c.escapeBound!==undefined||c.name==='Escape-bound Speed Penalty'){
  const held=['Immobilized','Grabbed','Restrained','Slowed','Item Effect','Persistent Damage','Attached Larva'].includes(c.name),timed=Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0&&!!c.expiresOnId&&!!c.expiresAt;
  if(c.endsOutsideArea!==undefined&&(c.endsOutsideArea!==true||held&&c.name!=='Grabbed'&&c.name!=='Restrained'||c.durationRounds!==undefined))return false;
  return c.escapeBound===true&&(held||c.name==='Escape-bound Speed Penalty')&&!!c.sourceId&&!!c.applicationId&&Number.isSafeInteger(c.spellDC)&&c.spellDC!>0&&c.automaticRetch===undefined&&
   // A hold with no Speed penalty of its own may last until the Escape, and so may a slower Speed.
   (timed||c.durationRounds===undefined)&&([-5,-10,-15,-20,-25,-30].includes(c.conditionSpeedPenaltyFt!)||held&&c.conditionSpeedPenaltyFt===undefined);
 }
 const areaSpeed=c.name==='Speed Penalty'&&c.endsOutsideArea===true&&!!c.sourceId&&!!c.applicationId&&c.durationRounds===undefined&&c.automaticRetch===undefined&&[-5,-10,-15,-20,-25,-30].includes(c.conditionSpeedPenaltyFt!);
 if(c.endsOutsideArea!==undefined&&!areaSpeed)return false;
 if(areaSpeed)return true;
 if(c.persistentRecoveryInteract!==undefined&&(c.name!=='Persistent Damage'||c.damageType!=='bleed'||!c.sourceId||!c.applicationId||c.conditionSpeedPenaltyFt!==-5||
  (c.persistentRecoveryInteract==='pending'?c.interactRecovery!=='self':c.persistentRecoveryInteract==='removed'?c.interactRecovery!==undefined:true)))return false;
 if(c.conditionSpeedPenaltyFt===undefined&&c.automaticRetch===undefined)return true;
 if(c.name==='Item Effect')return c.automaticRetch===undefined&&!!c.sourceId&&!!c.applicationId&&[-5,-10,-15,-20,-25,-30].includes(c.conditionSpeedPenaltyFt!);
 if(c.name==='Speed Penalty')return !!c.afflictionGrant&&c.automaticRetch===undefined&&[-5,-10,-15,-20,-25,-30].includes(c.conditionSpeedPenaltyFt!);
 // A source-owned persistent damage grant can carry its own status Speed penalty.
 if(c.name==='Persistent Damage')return c.automaticRetch===undefined&&!!c.sourceId&&!!c.applicationId&&!!c.damageType&&Number.isSafeInteger(c.conditionSpeedPenaltyFt)&&c.conditionSpeedPenaltyFt!<0&&c.conditionSpeedPenaltyFt!>=-30&&c.conditionSpeedPenaltyFt!%5===0;
 return c.name==='Sickened'&&!!c.sourceId&&!!c.applicationId&&(c.value===1||c.value===2)&&c.conditionSpeedPenaltyFt===-10&&c.durationRounds===undefined&&c.expiresAtSeconds===undefined&&(c.automaticRetch===undefined||c.automaticRetch===true&&c.value===1);
}
/** Land Speed riders of a source-owned condition (Sickened); `allSpeeds` selects persistent damage riders, which apply to every Speed. */
export function conditionOwnedSpeedModifiers(conditions:readonly ConditionInstance[],allSpeeds=false):NumericModifier[]{
 const armor=conditions.filter(c=>validEquipmentInterference(c)&&c.equipmentInterference?.kind==='armor');
 const armorPenalty=allSpeeds?Math.min(0,...armor.map(c=>c.conditionSpeedPenaltyFt!)):0;
 return [...conditions.flatMap(c=>!armor.includes(c)&&validConditionRecoveryRiders(c)&&c.conditionSpeedPenaltyFt!==undefined&&(c.name==='Persistent Damage'||c.escapeBound===true||c.penalizesAllSpeeds===true)===allSpeeds?[{source:JSON.stringify([c.sourceId,c.applicationId,'condition-speed']),type:c.escapeBound||c.endsOutsideArea?c.speedPenaltyType??'circumstance' as const:'status' as const,value:c.conditionSpeedPenaltyFt}]:[]),...(armorPenalty?[{source:'equipment-interference:armor',type:'untyped' as const,value:armorPenalty}]:[])];
}

/** A floor is an independent valued grant which remains irreducible while its
 * effective parent exists. Other contributions can still be reduced normally. */
export function isConditionFloor(c:ConditionInstance):boolean{
 return (c.name==='Drained'&&embeddedInjuryGrant(c))||c.name==='Sickened'&&c.conditionFloor===true&&c.value===1&&c.expiresWithCondition?.name==='Persistent Damage'&&!!c.sourceId&&!!c.applicationId||c.name==='Slowed'&&c.conditionFloor===true&&(!!c.expiresWhileCondition&&c.expiresWhileCondition!==c.name||c.expiresWithCondition?.name==='Grabbed'&&!!c.expiresWithCondition.sourceId&&!!c.expiresWithCondition.applicationId)&&Number.isSafeInteger(c.value)&&c.value!>0&&!!c.sourceId&&!!c.applicationId;
}
export function preserveConditionFloors(previous:readonly ConditionInstance[],next:ConditionInstance[]):ConditionInstance[]{
 const floors=previous.filter(isConditionFloor);
 if(!floors.length)return next;
 const same=(a:ConditionInstance,b:ConditionInstance)=>a.name===b.name&&a.sourceId===b.sourceId&&a.applicationId===b.applicationId;
 return reconcileConditionDependencies([...next.filter(c=>!floors.some(f=>same(c,f))),...floors]);
}
