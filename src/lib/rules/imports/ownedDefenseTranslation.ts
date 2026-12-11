import type {Predicate,RuleElement} from '../core/contracts';

/** Closed level-value vocabulary shared with existing reviewed resistance
 * projection. No general expression evaluator or caller-supplied operand. */
export function resistanceValue(value:unknown,level:number):number|undefined{
 if(!Number.isSafeInteger(level)||level<1||level>20)return;
 if(typeof value==='number'&&Number.isSafeInteger(value)&&value>=0)return value;
 if(typeof value!=='string')return;
 switch(value.replace(/\s+/g,'')){
 case '1+floor(@actor.level/2)':return 1+Math.floor(level/2);
 case 'floor(@actor.level/2)':return Math.floor(level/2);
 case '1+floor(@actor.level/2)':return 1+Math.floor(level/2);
 case 'max(1,floor(@actor.level/2))':
 case 'max(floor(@actor.level/2),1)':return Math.max(1,Math.floor(level/2));
 case '@actor.level':return level;
 }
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

/** Whole-source admission supports unconditional and positive worn-armor defenses. Other
 * selectors, condition-dependent effects, array types, choice references,
 * exceptions, overrides and dynamic expressions remain blocked. */
export function translateOwnedDamageDefense(rule:Record<string,unknown>,level:number){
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
