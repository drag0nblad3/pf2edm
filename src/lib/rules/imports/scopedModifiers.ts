import type { Combatant,WeaponAttack } from '../../../types/pf2e';
import type { RuleContext,RuleModifier,RuleIssue } from '../core/contracts';
import { matchesPredicate,isPredicate } from '../core/predicates';
import { stackModifiers } from '../resolution/modifiers';
import { translateRule } from './foundryTranslation.mjs';
import { acquiredFeatSource,hasActionGrant } from './actionGrants';

const bindings={
 'double-slice-second':{sourceId:'feats:onde0SxLoxLBTnvm',actionId:'activity:double-slice',selector:'melee-strike-attack-roll',option:'double-slice-second',legacyType:'untyped',legacyValue:-2},
 'nimble-dodge':{sourceId:'feats:dNH8OHEvx3vI9NBQ',actionId:'reaction:nimble-dodge',selector:'ac',option:'nimble-dodge',legacyType:'circumstance',legacyValue:2},
} as const;
export type ScopedRuleOption=keyof typeof bindings;
/** Trusted execution adapters call this only at an accepted reaction or
 * actual child attack. Neither an acquired feat nor a request choice
 * alone authorizes a toggle. No options are stored on the actor. */
export function resolveScopedModifier(actor:Combatant,scope:ScopedRuleOption,weapon?:WeaponAttack){
 const b=bindings[scope],issues:RuleIssue[]=[],modifiers:RuleModifier[]=[];
 const agile=weapon?.traits.some(t=>t.trim().toLowerCase()==='agile')===true;
 if(!hasActionGrant(actor,b.actionId))return {total:0,modifiers,issues,options:[] as string[],provenance:'not-granted' as const};
 const source=acquiredFeatSource(actor,b.sourceId);
 if(!source){
   // Existing saves may have only capability flags or legacy printings.
   // Retain their previously implemented behavior, never add both paths.
   return {total:scope==='double-slice-second'&&agile?0:b.legacyValue,modifiers,issues,options:[] as string[],provenance:'legacy' as const};
 }
 const mapping=new Map([[b.option,'scope:'+b.option],['item:trait:agile','weapon:agile']]);
 const scopedOptions=new Map([[b.option,'scope:'+b.option]]);
 const context={selectors:new Map([[b.selector,b.selector]]),options:mapping,scopedOptions,authorizedSourceIds:new Set([source.id])};
 const activeOptions:string[]=[];
 for(const [index,raw] of source.system.rules.entries()){
   if(raw.key!=='RollOption')continue;
   const result=translateRule(source,raw,index,context);
   if(result.status==='candidate'&&'option' in result&&typeof result.option==='string')activeOptions.push(result.option);
   else if(result.status!=='disabled')issues.push({code:'unbound-option',ruleId:result.id,message:'Scoped option not translated'});
 }
 if(!activeOptions.includes('scope:'+b.option))issues.push({code:'missing-option',ruleId:source.id,message:'Expected scoped option unavailable'});
 if(agile)activeOptions.push('weapon:agile');
 for(const [index,raw] of source.system.rules.entries()){
   if(raw.key==='RollOption')continue;
   const result=translateRule(source,raw,index,context);
   if(result.status==='disabled')continue;
   if(result.status!=='candidate'||!('modifier' in result)||!result.modifier){issues.push({code:'unsupported-scope-rule',ruleId:result.id,message:'Scoped modifier not translated'});continue;}
   const m=result.modifier as RuleModifier;
   if(m.selector!==b.selector||!Number.isSafeInteger(m.value)||!isPredicate(m.predicate)){issues.push({code:'invalid-scope-rule',ruleId:m.id,message:'Scoped modifier invalid'});continue;}
   modifiers.push({...m,id:JSON.stringify([actor.id,source.id,index,scope])});
 }
 if(issues.length||!modifiers.length)return {total:0,modifiers,issues,options:activeOptions,provenance:'unsupported' as const};
 const numeric=modifiers.map(m=>{
   const ctx:RuleContext={actorId:actor.id,targetIds:[],actionId:b.actionId,source:m.source,traits:{},options:activeOptions,facts:{}};
   return {source:m.id,type:m.type,value:m.value,applicable:matchesPredicate(m.predicate,ctx)};
 });
 return {total:stackModifiers(numeric).total,modifiers,issues,options:activeOptions,provenance:'inherited' as const};
}
export function scopedModifierValue(actor:Combatant,scope:ScopedRuleOption,weapon?:WeaponAttack){
 const result=resolveScopedModifier(actor,scope,weapon);
 if(result.provenance==='unsupported')throw Error('Unsupported scoped rule: '+scope);
 return result.total;
}
