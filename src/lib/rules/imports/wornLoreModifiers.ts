import type {CharacterSheet} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import type {NumericModifier} from '../resolution/modifiers';

/** Text-backed named Lore clauses not represented by the generated standard
 * skill catalog. The ordinary item stack owns stacking, not this data. */
const profiles:Readonly<Record<string,{subject:string;value:number;evidence:string}>>={
 'equipment:SoafdwQVWhs26qsk':{subject:'warfare',value:1,evidence:'+1 item bonus to Society and Warfare Lore checks'},
 'equipment:q6Wdgi5fE1zovsYh':{subject:'warfare',value:1,evidence:'+1 item bonus to Warfare Lore checks'},
 'equipment:KpXVjLp5JroHDz4v':{subject:'sailing',value:1,evidence:'+1 item bonus to Sailing Lore and Survival checks'},
 'equipment:Hrz5Uv7wG4UZCR4F':{subject:'sailing',value:2,evidence:'+2 item bonus to Intimidation and Sailing Lore checks'},
};
export function wornLoreModifiers(actor:CharacterSheet,subject:string|undefined,lore:{modifier:number;profRank?:CharacterSheet['lores'][number]['profRank']}):NumericModifier[]{
 // Require a decomposed attribute + proficiency base. Imported totals that
 // already include an unknown item bonus must not be increased again.
 const rank=lore.profRank,int=actor.attributes?.int,level=actor.level;
 if(!subject||!Number.isSafeInteger(int)||!Number.isSafeInteger(level)||level<1||level>20||
    rank===undefined||![0,2,4,6,8].includes(rank)||lore.modifier!==int!+(rank?level+rank:0))return [];
 const items=actor.inventory??[];
 return items.flatMap(i=>{
  const id=i.equipmentSourceId;
  if(!id||!Object.hasOwn(profiles,id)||i.quantity!==1||i.carryState!=='worn'||!i.invested||i.containerId||
     i.linkedConsumableId||i.linkedWeaponId||i.linkedShield||items.filter(x=>x.id===i.id).length!==1)return [];
  const row=profiles[id],source=lookupEquipment(id);
  if(row.subject!==subject||source?.type!=='equipment'||!source.usage?.startsWith('worn')||
     !source.t.includes('invested')||source.n!==i.name||!source.d.includes(row.evidence))return [];
  return [{source:id+':lore',type:'item' as const,value:row.value}];
 });
}
