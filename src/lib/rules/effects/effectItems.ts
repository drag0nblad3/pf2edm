import inventory from '../../../data/compendium/effect-item-inventory.json';
import {isDniSpell} from '../../compendium/contentDni';
import {activateCompiledEffect,type CompiledDuration,type CompiledEffectDefinition,type CompiledEffectState,type EffectActivation} from './compiledEffects';

/** Generic mounting of a pinned Effect item by its stable ID. Expiry and
 * removal are the ordinary compiled-effect lifecycle; no per-effect code. */
type Row={id:string;name:string;spell?:string;duration:CompiledDuration;members:{selectors:string[];type:string;value:number}[]};
const rows=new Map((inventory.effects as unknown as Row[]).map(r=>[r.id,r]));
export const effectItemIds=():string[]=>[...rows.keys()];

/** Undefined when the item is not expressible here or its spell is DNI. */
export function effectItemDefinition(id:string):CompiledEffectDefinition|undefined{
 const row=rows.get(id);
 if(!row)return;
 const spell=row.name.replace(/^Spell Effect:\s*/,'').replace(/\s*\(.*\)$/,'');
 if(isDniSpell(spell)||row.spell&&isDniSpell(row.spell,'spells:'+row.spell))return;
 return {source:{id,kind:'spell',name:row.name,origin:'pinned-effect-item'},duration:row.duration,
  members:row.members.map((m,i)=>({id:id+'/rule:'+i,kind:'modifier' as const,selectors:m.selectors,type:m.type as 'status'|'circumstance'|'item',value:m.value,predicate:{all:[]},requiresEffectTraits:false}))};
}

export function mountEffectItem(state:CompiledEffectState,id:string,activation:EffectActivation):CompiledEffectState|undefined{
 const definition=effectItemDefinition(id);
 return definition&&activateCompiledEffect(state,definition,activation);
}
