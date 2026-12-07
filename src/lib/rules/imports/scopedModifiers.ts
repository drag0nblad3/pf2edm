import type { Combatant,WeaponAttack } from '../../../types/pf2e';
import { collectFeatModifiers } from './runtimeModifiers';
import { stackModifiers } from '../resolution/modifiers';
import { hasActionGrant } from './actionGrants';
import catalog from '../../../data/compendium/runtime-feat-rules.json';

const bindings={
 'double-slice-second':{sourceId:'feats:onde0SxLoxLBTnvm',actionId:'activity:double-slice',selector:'attack',sourceSelector:'melee-strike-attack-roll',option:'double-slice-second'},
 'nimble-dodge':{sourceId:'feats:dNH8OHEvx3vI9NBQ',actionId:'reaction:nimble-dodge',selector:'ac',sourceSelector:'ac',option:'nimble-dodge'},
} as const;
export type ScopedRuleOption=keyof typeof bindings;
/** Called only by an accepted reaction or actual child attack. The window
 * supplies activation; ownership and the modifier itself come from the same
 * registry path as other statistics. Never write an option onto actor state. */
export function resolveScopedModifier(actor:Combatant,scope:ScopedRuleOption,weapon?:WeaponAttack){
 const b=bindings[scope];
 if(!hasActionGrant(actor,b.actionId))return {total:0,modifiers:[],issues:[],options:[],provenance:'not-granted' as const};
 const activation='window:'+b.option;
 const agile=weapon?.traits.some(t=>t.trim().toLowerCase()==='agile')===true;
 const rule0=b.sourceId+'/rule:0',rule1=b.sourceId+'/rule:1';
 const result=collectFeatModifiers(actor,{
   selector:b.selector,sourceSelectors:[b.sourceSelector],baseIncludesFeatModifiers:false,
   requireCompendiumId:true,ruleIds:new Set([rule0,rule1]),
   scopedRollOptions:new Map([[rule0,{rawOption:b.option,activationOption:activation}]]),
   options:new Map([['item:trait:agile','weapon:agile']]),
   activeOptions:[activation,...(agile?['weapon:agile']:[])],
 },catalog);
 const total=stackModifiers(result.modifiers.map(m=>({source:m.id,type:m.type,value:m.value}))).total;
 const issues=[...result.issues];
 if(!result.options.includes('owned-option:'+b.option))
   issues.push({code:'missing-option',ruleId:rule0,message:'Expected scoped option unavailable'});
 return {total:issues.length?0:total,modifiers:result.modifiers,issues,options:result.options,
   provenance:issues.length?'unsupported' as const:'inherited' as const};
}
export function scopedModifierValue(actor:Combatant,scope:ScopedRuleOption,weapon?:WeaponAttack){
 const result=resolveScopedModifier(actor,scope,weapon);
 if(result.provenance==='unsupported')throw Error('Unsupported scoped rule: '+scope);
 return result.total;
}
