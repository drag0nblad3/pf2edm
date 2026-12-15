import type {CharacterSheet,Combatant,InventoryItemEntry} from '../../../types/pf2e';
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
/** Exact physical inventory evidence, shared by campaign checks and
 * encounter-start carried-item authority. No inferred name-only investment. */
export function wornLoreItemSource(i:InventoryItemEntry,items:readonly InventoryItemEntry[]){
 const id=i.equipmentSourceId;
 if(!id||!Object.hasOwn(profiles,id)||i.quantity!==1||i.carryState!=='worn'||!i.invested||i.containerId||
    i.linkedConsumableId||i.linkedWeaponId||i.linkedShield||i.affixedToWeaponId||items.filter(x=>x.id===i.id).length!==1)return;
 const row=profiles[id],source=lookupEquipment(id);
 if(source?.type!=='equipment'||!source.usage?.startsWith('worn')||!source.t.includes('invested')||source.n!==i.name||!source.d.includes(row.evidence))return;
 return id;
}
type LoreStatistic={modifier:number;profRank?:CharacterSheet['lores'][number]['profRank']};
function loreCandidates(level:number,int:number|undefined,subject:string|undefined,lore:LoreStatistic,ids:readonly string[]):NumericModifier[]{
 const rank=lore.profRank;
 // Never add an item bonus to an opaque imported Lore total.
 if(!subject||!Number.isSafeInteger(int)||!Number.isSafeInteger(level)||level<1||level>20||
    rank===undefined||![0,2,4,6,8].includes(rank)||lore.modifier!==int!+(rank?level+rank:0))return [];
 return [...new Set(ids)].flatMap(id=>{
  const row=Object.hasOwn(profiles,id)?profiles[id]:undefined;
  return row?.subject===subject?[{source:id+':lore',type:'item' as const,value:row.value}]:[];
 });
}
export function wornLoreModifiers(actor:CharacterSheet,subject:string|undefined,lore:LoreStatistic):NumericModifier[]{
 const items=actor.inventory??[];
 return loreCandidates(actor.level,actor.attributes?.int,subject,lore,items.flatMap(i=>{const id=wornLoreItemSource(i,items);return id?[id]:[];}));
}
/** The existing encounter carry checkpoint independently reconstructs every
 * worn Lore link from the party sheet. Companions and loaned gear never inherit
 * these personal investments. */
export function combatWornLoreModifiers(actor:Combatant,subject:string|undefined,lore:LoreStatistic):NumericModifier[]{
 if(actor.side!=='pc'||!actor.sourceCharacterId||actor.masterCombatantId||actor.companionKind)return [];
 const items=actor.carriedItems??[];
 const ids=items.flatMap(i=>{
  const id=i.wornLoreSourceId,source=id&&lookupEquipment(id);
  return id&&source&&source.n===i.name&&!i.borrowed&&!i.drawAllowed&&!i.initialContainerId&&!actor.heldItemHands?.[i.id]&&items.filter(x=>x.id===i.id).length===1?[id]:[];
 });
 return loreCandidates(actor.level,actor.playerAttributes?.int,subject,lore,ids);
}
