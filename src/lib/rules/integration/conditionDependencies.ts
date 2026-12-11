import type {ConditionInstance} from '../../../types/pf2e';
import {canonicalDamageType} from '../../damagePackets';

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
