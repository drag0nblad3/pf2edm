import type {CharacterSheet,Combatant,InventoryItemEntry} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {wornItem} from './wornCatalog';
import type {NumericModifier} from '../resolution/modifiers';

const bonuses=(id:string)=>wornItem(id)?.loreModifiers??[];
/** Exact physical inventory evidence, shared by campaign checks and
 * encounter-start carried-item authority. No inferred name-only investment. */
export function wornLoreItemSource(i:InventoryItemEntry,items:readonly InventoryItemEntry[]){
 const id=i.equipmentSourceId;
 if(!id||!bonuses(id).length||i.quantity!==1||i.carryState!=='worn'||wornItem(id)!.invested&&!i.invested||i.containerId||
    i.linkedConsumableId||i.linkedWeaponId||i.linkedShield||i.affixedToWeaponId||i.affixedToArmorId||items.filter(x=>x.id===i.id).length!==1)return;
 return lookupEquipment(id)?.n===i.name?id:undefined;
}
type LoreStatistic={modifier:number;profRank?:CharacterSheet['lores'][number]['profRank']};
function loreCandidates(level:number,int:number|undefined,subject:string|undefined,lore:LoreStatistic,ids:readonly string[]):NumericModifier[]{
 const rank=lore.profRank;
 // Never add an item bonus to an opaque imported Lore total.
 if(!subject||!Number.isSafeInteger(int)||!Number.isSafeInteger(level)||level<1||level>20||
    rank===undefined||![0,2,4,6,8].includes(rank)||lore.modifier!==int!+(rank?level+rank:0))return [];
 const selector=subject.trim().toLowerCase().replace(/ /g,'-')+'-lore';
 return [...new Set(ids)].flatMap(id=>bonuses(id).filter(m=>m.selector===selector&&!m.predicate).map(m=>({source:id+':lore',type:m.type,value:m.value})));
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
