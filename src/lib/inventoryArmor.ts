import type { CharacterSheet, InventoryItemEntry } from '../types/pf2e';
import { ARMOR_CATALOG } from '../data/characterBuilder/equipment';
import { normItemName, stripItemRunes, ensureCharacterInventory } from './inventorySynthesis';
import { resolveEquipmentReference } from './equipmentCompendium';

type ArmorCategory = 'unarmored'|'light'|'medium'|'heavy';
const worn = (items: readonly InventoryItemEntry[]) => items.filter(i => i.category==='armor' && i.carryState==='worn' && i.quantity>0);
function catalogArmor(item: InventoryItemEntry|undefined) {
  if (!item) return ARMOR_CATALOG.find(a=>a.id==='unarmored');
  if (item.quantity!==1 || normItemName(item.name)!==normItemName(stripItemRunes(item.name))) return undefined;
  return ARMOR_CATALOG.find(a=>normItemName(a.name)===normItemName(item.name));
}
function knownArmorAC(pc:CharacterSheet, item:InventoryItemEntry|undefined):number|undefined {
  const armor=catalogArmor(item);
  if (!armor) return;
  const rank=pc.sheetDetails?.proficiencies?.armor?.[armor.category];
  if (rank===undefined || ![0,2,4,6,8].includes(rank)) return;
  return 10+Math.min(pc.attributes.dex,armor.dexCap)+armor.acBonus+(rank>0?pc.level+rank:0);
}

/** Apply only provable mundane armor changes; runes and opaque baselines need
 * explicit item-instance ownership before they can be moved safely. */
export function reconcileWornArmor(previous:CharacterSheet,next:CharacterSheet):{ok:true;sheet:CharacterSheet}|{ok:false;reason:string} {
  const before=worn(ensureCharacterInventory(previous)),after=worn(ensureCharacterInventory(next));
  if (before.length===after.length && before.every((item,i)=>item.id===after[i].id && item.name===after[i].name && item.quantity===after[i].quantity)) return {ok:true,sheet:next};
  if (before.length>1 || after.length>1) return {ok:false,reason:'Resolve multiple worn armor records before changing armor.'};
  if (previous.armorPotency!==0 || previous.armorResilient!==0) return {ok:false,reason:'Armor rune ownership is not yet item-specific. Review this armor change manually.'};
  const oldAC=knownArmorAC(previous,before[0]),newAC=knownArmorAC(next,after[0]);
  if (oldAC===undefined || newAC===undefined || previous.ac!==oldAC) return {ok:false,reason:'Armor or proficiency baseline is not verified for this change.'};
  return {ok:true,sheet:{...next,ac:newAC}};
}

/** Explicit carry state outranks legacy ownership labels for armor-dependent rules. */
export function wornArmorCategories(pc:CharacterSheet):ArmorCategory[] {
  const categories:ArmorCategory[]=[];
  for(const item of worn(ensureCharacterInventory(pc))){
    const name=stripItemRunes(item.name);
    const catalog=ARMOR_CATALOG.find(a=>normItemName(a.name)===normItemName(name));
    const category=catalog?.category??resolveEquipmentReference(item.equipmentSourceId,[name],'armor')?.category;
    if(category==='unarmored'||category==='light'||category==='medium'||category==='heavy')categories.push(category);
  }
  return categories;
}

/** Advance verified mundane AC using the actual worn armor's cap and rank. */
export function advanceVerifiedArmor(pc:CharacterSheet,level:number,attributes:CharacterSheet['attributes'],rankBump:number){
 const items=worn(ensureCharacterInventory(pc)),prior=pc.sheetDetails?.proficiencies?.armor;
 if(!prior||items.length>1||pc.armorPotency!==0||pc.armorResilient!==0||knownArmorAC(pc,items[0])!==pc.ac)return;
 // Class armor mastery advances trained categories, never untrained ones.
 // When a bump is due, category-specific and feat-granted ranks require review.
 if(rankBump!==0)return;
 const next={...pc,level,attributes};
 const ac=knownArmorAC(next,items[0]);
 if(ac===undefined)return;
 return {ac,ranks:prior};
}
