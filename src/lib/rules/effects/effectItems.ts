import inventory from '../../../data/compendium/effect-item-inventory.json';
import {isDniSpell} from '../../compendium/contentDni';
import {isCompiledEntry} from '../core/compiledEntryValidation';
import type {CompiledEntry} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {activateCompiledEffect,type CompiledDuration,type CompiledEffectDefinition,type CompiledEffectState,type EffectActivation} from './compiledEffects';

/** Generic mounting of a pinned Effect item by its stable ID. Expiry and
 * removal are the ordinary compiled-effect lifecycle; no per-effect code. */
type Row={id:string;name:string;spell?:string;duration:CompiledDuration;members:{selectors:string[];type:string;value:number}[]};
const rows=new Map((inventory.effects as unknown as Row[]).map(r=>[r.id,r]));
export const effectItemIds=():string[]=>[...rows.keys()];

const registry=new RuleRegistry();

/** The item as a Unified IR entry. Partial: its prose is not yet checked
 * against its rules. A DNI spell's effect carries no mechanics. */
export function effectItemEntry(id:string):CompiledEntry|undefined{
 const row=rows.get(id);
 if(!row)return;
 const spell=row.name.replace(/^Spell Effect:\s*/,'').replace(/\s*\(.*\)$/,'');
 const dni=isDniSpell(spell)||!!row.spell&&isDniSpell(row.spell,'spells:'+row.spell);
 const source={id,kind:'spell' as const,name:row.name,origin:'pinned-effect-item'};
 return {sourceId:id,sourceKind:'spell',status:dni?'dni':'partial',unresolvedClauses:dni?[]:['Effect prose not checked against its rules'],
  rules:dni?[]:row.members.flatMap((m,i)=>m.selectors.map(selector=>({id:id+'/rule:'+i+':'+selector,type:'FlatModifier',source,data:{selector,type:m.type,value:m.value}}))),
  actions:[],triggers:[],resources:[]};
}

/** Undefined when the item is not expressible here or its spell is DNI. The
 * shared FlatModifier handler reads the values. */
export function effectItemDefinition(id:string):CompiledEffectDefinition|undefined{
 const row=rows.get(id),entry=effectItemEntry(id);
 if(!row||!entry?.rules.length||!isCompiledEntry(entry))return;
 const source=entry.rules[0].source;
 const {modifiers,issues}=registry.collect(entry.rules,{actorId:'effect',targetIds:[],actionId:id,source,traits:{},options:[],facts:{}});
 if(issues.length||modifiers.length!==entry.rules.length)return;
 return {source,duration:row.duration,
  members:modifiers.map(m=>({id:m.id,kind:'modifier' as const,selectors:[m.selector],type:m.type as 'status'|'circumstance'|'item',value:m.value,predicate:{all:[]},requiresEffectTraits:false}))};
}

export function mountEffectItem(state:CompiledEffectState,id:string,activation:EffectActivation):CompiledEffectState|undefined{
 const definition=effectItemDefinition(id);
 return definition&&activateCompiledEffect(state,definition,activation);
}
