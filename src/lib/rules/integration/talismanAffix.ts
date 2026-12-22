import type {CharacterSheet,InventoryItemEntry} from '../../../types/pf2e';
import {ensureCharacterInventory} from '../../inventorySynthesis';
import {accessibleInventoryItem,ownedToolkit} from '../../equipmentToolkits';
import {runicWeaponEligible} from '../../playerRules';
import {lookupEquipment} from '../../equipmentCompendium';
import {talismanFits,weaponTalismanSource} from './talismanStock';

type Result={ok:true;sheet:CharacterSheet}|{ok:false;reason:string};
/** Single physical dose per attachment. Multiple-dose stacks must first
 * be split; no name-based buff or implicit choice of a weapon. */
export function affixableTalisman(sheet:CharacterSheet,itemId:string,items:readonly InventoryItemEntry[]=ensureCharacterInventory(sheet)){
 const matches=items.filter(i=>i.id===itemId),item=matches[0];
 if(matches.length!==1||!item.linkedConsumableId||item.quantity!==1||!accessibleInventoryItem(items,item)||item.containerId||
    !item.equipmentSourceId||!weaponTalismanSource(lookupEquipment(item.equipmentSourceId)))return;
 const stock=sheet.consumables.filter(c=>c.id===item.linkedConsumableId);
 const c=stock[0];
 if(stock.length!==1||c.equipmentSourceId!==item.equipmentSourceId||c.category!=='talisman'||c.name!==item.name||
    !Number.isSafeInteger(c.quantity)||!Number.isSafeInteger(c.usedThisSession)||c.usedThisSession<0||c.quantity-c.usedThisSession!==1)return;
 return {item,stock:c};
}
export function ownedAffixableWeapons(sheet:CharacterSheet,items:readonly InventoryItemEntry[]=ensureCharacterInventory(sheet)){
 return sheet.weapons.filter(w=>runicWeaponEligible(w)&&sheet.weapons.filter(x=>x.id===w.id).length===1&&
  items.filter(i=>i.linkedWeaponId===w.id).length===1&&items.some(i=>i.linkedWeaponId===w.id&&i.quantity===1&&accessibleInventoryItem(items,i)));
}
export function affixedTalismanForWeapon(sheet:CharacterSheet,weaponId:string){
 const items=ensureCharacterInventory(sheet);
 if(!ownedAffixableWeapons(sheet,items).some(w=>w.id===weaponId))return;
 const attached=items.filter(i=>i.affixedToWeaponId===weaponId);
 if(attached.length!==1||attached[0].carryState!=='stowed')return;
 return affixableTalisman(sheet,attached[0].id,items);
}
/** Records the completed exploration activity; caller owns the elapsed clock.
 * This is not combat activation. No stock is spent and no weapon stats change.
 * For this slice only the item's owner can perform the activity. */
export function recordCompletedTalismanAffix(sheet:CharacterSheet,itemId:string,weaponId:string|undefined,elapsedSeconds:number):Result{
 const items=ensureCharacterInventory(sheet),dose=affixableTalisman(sheet,itemId,items);
 if(!dose)return {ok:false,reason:'Choose a single accessible, source-bound talisman dose.'};
 if(!Number.isSafeInteger(elapsedSeconds)||elapsedSeconds<600)return {ok:false,reason:'Affix or remove a talisman after a 10-minute exploration activity.'};
 if(!ownedToolkit([sheet],'repair'))return {ok:false,reason:'An accessible repair toolkit is required.'};
 if(weaponId===undefined&&!dose.item.affixedToWeaponId)return {ok:false,reason:'This talisman is not affixed.'};
 if(weaponId!==undefined){
  if(dose.item.affixedToWeaponId)return {ok:false,reason:'Remove the existing attachment first.'};
  if(!ownedAffixableWeapons(sheet,items).some(w=>w.id===weaponId))return {ok:false,reason:'Choose an accessible owned weapon, not an unarmed attack.'};
  if(!talismanFits(dose.item.equipmentSourceId,sheet.weapons.find(w=>w.id===weaponId)!))return {ok:false,reason:'This talisman cannot be affixed to that weapon.'};
  if(items.some(i=>i.affixedToWeaponId===weaponId))return {ok:false,reason:'Only one talisman can be affixed to a weapon.'};
 }
 return {ok:true,sheet:{...sheet,inventory:items.map(i=>i.id===itemId?{...i,carryState:'stowed',wornSlot:undefined,invested:false,containerId:undefined,affixedToWeaponId:weaponId}:i)}};
}
