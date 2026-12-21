import type {Predicate,RuleElement} from '../core/contracts';

import {resolveFoundryFormula} from '../core/foundryFormula';

/** Level-scaled defense values share the core formula path. Only the owner's
 * level is in scope, so any other actor, item or flag path fails closed. */
export function resistanceValue(value:unknown,level:number):number|undefined{
 if(!Number.isSafeInteger(level)||level<1||level>20)return;
 if(typeof value!=='number'&&typeof value!=='string')return;
 const result=resolveFoundryFormula(value,{'self:level':level});
 if(result.ok&&result.value>=0)return result.value;
}

const damageTypes=new Set(['acid','bleed','poison','bludgeoning','piercing','slashing','cold',
 'electricity','fire','force','mental','sonic','spirit','vitality','void','physical','precision','all-damage','all']);

const armorOptions=new Set(['armor:category:light','armor:category:medium','armor:category:heavy']);
/** Positive armor category checks use encounter-verified worn equipment. */
function armorPredicate(raw:unknown):Predicate|undefined{
 if(raw===undefined)return {all:[]};
 if(!Array.isArray(raw))return;
 const all:Predicate[]=[];
 for(const term of raw){
  if(typeof term==='string'&&armorOptions.has(term)){all.push({option:term});continue;}
  if(!term||typeof term!=='object'||Array.isArray(term)||Object.keys(term).length!==1||!Array.isArray(term.or)||!term.or.length||
     !term.or.every((x:unknown)=>typeof x==='string'&&armorOptions.has(x)))return;
  all.push({any:term.or.map((option:string)=>({option}))});
 }
 return {all};
}

/** Whole-source admission supports unconditional and positive worn-armor
 * defenses, including damage-type immunities. Other selectors,
 * condition-dependent effects, array types, choice references, exceptions
 * and non-level expressions remain blocked. */
export function translateOwnedDamageDefense(rule:Record<string,unknown>,level:number){
 if(rule.key==='Immunity'){
  if(Object.keys(rule).some(k=>!['key','type','ignored','predicate'].includes(k))||(rule.ignored!==undefined&&rule.ignored!==false))
   return {code:'unsupported-defense-shape'} as const;
  if(typeof rule.type!=='string'||!damageTypes.has(rule.type)||rule.type==='all')return {code:'unbound-immunity-type'} as const;
  const predicate=armorPredicate(rule.predicate);
  if(!predicate)return {code:'unsupported-defense-shape'} as const;
  return {type:'Immunity' as RuleElement['type'],data:{type:rule.type} as Record<string,string|number>,predicate} as const;
 }
 if(rule.key!=='Resistance'&&rule.key!=='Weakness')return {code:'unsupported-defense-kind'} as const;
 if(Object.keys(rule).some(k=>!['key','type','value','ignored','predicate'].includes(k))||
    (rule.ignored!==undefined&&rule.ignored!==false)||
    typeof rule.type!=='string'||!damageTypes.has(rule.type))
  return {code:'unsupported-defense-shape'} as const;
 const predicate=armorPredicate(rule.predicate);
 if(!predicate)return {code:'unsupported-defense-shape'} as const;
 const value=resistanceValue(rule.value,level);
 if(value===undefined)return {code:'unsupported-defense-value'} as const;
 return {type:rule.key as RuleElement['type'],data:{type:rule.type,value},predicate} as const;
}
