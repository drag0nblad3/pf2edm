import type {CharacterSheet,InventoryItemEntry} from '../types/pf2e';
import {lookupEquipment} from './equipmentCompendium';
import {ensureCharacterInventory,normItemName} from './inventorySynthesis';

// Fixed source-backed adjustments to actual HP, not temporary HP or healing.
const profiles:Readonly<Record<string,number>>={'equipment:AhvjU4QbinWPM9t3':4};
function hpSource(item:InventoryItemEntry){
 const id=item.equipmentSourceId;
 if(!id||!Object.hasOwn(profiles,id))return;
 const source=lookupEquipment(id);
 if(source?.type!=='equipment'||source.usage!=='wornbelt'||source.t.includes('invested')||source.license!=='ORC'||normItemName(source.n)!==normItemName(item.name))return;
 return profiles[id];
}
function hpItems(sheet:CharacterSheet){
 return ensureCharacterInventory(sheet).filter(i=>i.quantity>0&&(i.equipmentSourceId==='equipment:AhvjU4QbinWPM9t3'||normItemName(i.name)==='belt of good health'));
}
function activeBonus(items:readonly InventoryItemEntry[]){
 const worn=items.filter(i=>i.carryState==='worn');
 if(worn.length!==1)return 0;
 const i=worn[0];
 return i.quantity===1&&i.category==='worn'&&!i.containerId&&!i.linkedWeaponId&&!i.linkedShield&&!i.linkedConsumableId?hpSource(i)??0:0;
}
function opaqueImport(sheet:CharacterSheet){
 const attrs=sheet.pathbuilderBlueprint?.rawBuild.attributes;
 if(sheet.source!=='pathbuilder')return false;
 if(!attrs||typeof attrs!=='object')return true;
 const bonus=(attrs as Record<string,unknown>).bonushp;
 return bonus!==undefined&&bonus!==0;
}
export function syncSharedEquipmentHp(sheet:CharacterSheet):CharacterSheet{
 if(!sheet.companions?.some(c=>c.kind==='eidolon'))return sheet;
 return {...sheet,companions:sheet.companions.map(c=>c.kind==='eidolon'?{...c,maxHp:sheet.maxHp,currentHp:sheet.currentHp}:c)};
}
/** Inventory mutation boundary: apply only the difference from the amount
 * already included in the persisted total. Never change temporary HP. */
export function reconcileWornVitality(previous:CharacterSheet,next:CharacterSheet):{ok:true;sheet:CharacterSheet}|{ok:false;reason:string}{
 const before=hpItems(previous),after=hpItems(next);
 if(!before.length&&!after.length&&previous.wornEquipmentHpBonus===undefined)return {ok:true,sheet:next};
 const unchanged=JSON.stringify(before)===JSON.stringify(after);
 if(previous.wornEquipmentHpBonus===undefined&&before.length&&opaqueImport(previous)){
  return unchanged?{ok:true,sheet:next}:{ok:false,reason:'Imported equipment HP may already be included in the reported bonus; resolve its baseline before changing this item.'};
 }
 const prior=previous.wornEquipmentHpBonus??0,bonus=activeBonus(after);
 if(![0,4].includes(prior)||previous.wornEquipmentHpBonus!==undefined&&prior!==activeBonus(before))return {ok:false,reason:'Worn HP contribution differs from recorded inventory.'};
 if(after.some(i=>i.carryState==='worn'&&(hpSource(i)===undefined||i.quantity!==1||i.category!=='worn'||!!i.containerId))||after.filter(i=>i.carryState==='worn').length>1)return {ok:false,reason:'Resolve exact single worn HP equipment first.'};
 const delta=bonus-prior;
 if(!delta)return {ok:true,sheet:{...next,wornEquipmentHpBonus:bonus}};
 if(!Number.isSafeInteger(next.maxHp)||!Number.isSafeInteger(next.currentHp)||next.currentHp<=0||next.currentHp+delta<=0||next.maxHp+delta<1||next.currentHp>next.maxHp)return {ok:false,reason:'Changing this equipment would require unresolved zero-HP vitality settlement.'};
 return {ok:true,sheet:syncSharedEquipmentHp({...next,maxHp:next.maxHp+delta,currentHp:next.currentHp+delta,wornEquipmentHpBonus:bonus})};
}
/** Reimport keeps physical inventory, not the incoming equipment list.
 * A positive opaque reported HP bonus on a build containing this item
 * cannot safely be separated; do not silently add it a second time. */
export function preservedWornHpBonus(old:CharacterSheet,incoming:CharacterSheet):number|undefined{
 const prior=old.wornEquipmentHpBonus??0;
 if(![0,4].includes(prior)||old.wornEquipmentHpBonus!==undefined&&prior!==activeBonus(hpItems(old)))return;
 if(prior&&hpItems(incoming).length&&opaqueImport(incoming))return;
 const included=incoming.wornEquipmentHpBonus??0;
 if(![0,4].includes(included))return;
 return prior-included;
}
