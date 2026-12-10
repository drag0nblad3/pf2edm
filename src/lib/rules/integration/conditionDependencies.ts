import type {ConditionInstance} from '../../../types/pf2e';
import {canonicalDamageType} from '../../damagePackets';

/** Exact occurrence-owned lifetime. Resolve dependencies together so a
 * condition ending can remove a dependent persistent packet (or vice versa)
 * without removing another source's contribution. Cycles and dangling links
 * are not active grants. A replacement is not the original application. */
export function reconcileConditionDependencies(conditions:ConditionInstance[]):ConditionInstance[]{
 if(!conditions.some(c=>c.expiresWithCondition))return conditions;
 const active=new Map<number,boolean>(),visiting=new Set<number>();
 function survives(index:number):boolean{
  const known=active.get(index);if(known!==undefined)return known;
  if(visiting.has(index))return false;
  const ref=conditions[index].expiresWithCondition;
  if(!ref){active.set(index,true);return true;}
  if(!ref.sourceId||!ref.applicationId||!ref.name||ref.name==='Persistent Damage'&&!ref.damageType||ref.name!=='Persistent Damage'&&ref.damageType!==undefined){active.set(index,false);return false;}
  visiting.add(index);
  const matches=conditions.flatMap((c,i)=>i!==index&&c.name===ref.name&&c.sourceId===ref.sourceId&&c.applicationId===ref.applicationId&&(ref.damageType===undefined||!!c.damageType&&canonicalDamageType(c.damageType)===canonicalDamageType(ref.damageType))?[i]:[]);
  const result=matches.length===1&&survives(matches[0]);
  visiting.delete(index);active.set(index,result);return result;
 }
 const next=conditions.filter((_,i)=>survives(i));
 return next.length===conditions.length?conditions:next;
}
