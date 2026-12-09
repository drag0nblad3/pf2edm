import type {RuleElement} from '../core/contracts';

/** Closed level-value vocabulary shared with existing reviewed resistance
 * projection. No general expression evaluator or caller-supplied operand. */
export function resistanceValue(value:unknown,level:number):number|undefined{
 if(!Number.isSafeInteger(level)||level<1||level>20)return;
 if(typeof value==='number'&&Number.isSafeInteger(value)&&value>=0)return value;
 if(typeof value!=='string')return;
 switch(value.replace(/\s+/g,'')){
 case '1+floor(@actor.level/2)':return 1+Math.floor(level/2);
 case 'floor(@actor.level/2)':return Math.floor(level/2);
 case 'max(1,floor(@actor.level/2))':
 case 'max(floor(@actor.level/2),1)':return Math.max(1,Math.floor(level/2));
 case '@actor.level':return level;
 }
}

const damageTypes=new Set(['acid','bleed','poison','bludgeoning','piercing','slashing','cold',
 'electricity','fire','force','mental','sonic','spirit','vitality','void','physical','precision','all-damage','all']);

/** Whole-source admission supports unconditional standalone defenses. Other
 * selectors, condition-dependent effects, array types, choice references,
 * exceptions, overrides and dynamic expressions remain blocked. */
export function translateOwnedDamageDefense(rule:Record<string,unknown>,level:number){
 if(rule.key!=='Resistance'&&rule.key!=='Weakness')return {code:'unsupported-defense-kind'} as const;
 if(Object.keys(rule).some(k=>!['key','type','value','ignored','predicate'].includes(k))||
    (rule.ignored!==undefined&&rule.ignored!==false)||
    (rule.predicate!==undefined&&(!Array.isArray(rule.predicate)||rule.predicate.length!==0))||
    typeof rule.type!=='string'||!damageTypes.has(rule.type))
  return {code:'unsupported-defense-shape'} as const;
 const value=resistanceValue(rule.value,level);
 if(value===undefined)return {code:'unsupported-defense-value'} as const;
 return {type:rule.key as RuleElement['type'],data:{type:rule.type,value}} as const;
}
