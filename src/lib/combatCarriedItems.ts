import type { CharacterSheet, Combatant, InventoryItemEntry } from '../types/pf2e';
import { combatBulkBasis,liveCombatBulk,INVENTORY_BULK_SOURCE,type CombatBulkBasis } from './inventoryEncumbrance';
import {ordinaryItemDrawable} from './inventoryContainers';
import { ensureCharacterInventory } from './inventorySynthesis';
import { availableHands, weaponHands, weaponGripTraits } from './playerEquipmentRules';
export interface CombatCarriedItem {id:string;name:string;hands:1|2;drawAllowed:boolean;initialContainerId?:string;consumableId?:string}
function eligible(i:InventoryItemEntry){
 return !i.linkedWeaponId&&!i.linkedShield&&i.quantity>0&&(i.carryState==='held'||i.carryState==='stowed'&&ordinaryItemDrawable(i));
}
export function ordinaryCombatItems(pc:CharacterSheet):CombatCarriedItem[]{
 return ensureCharacterInventory(pc).filter(eligible).map(i=>({id:i.id,name:i.name,hands:i.hands===2?2:1,drawAllowed:ordinaryItemDrawable(i),...(i.containerId?{initialContainerId:i.containerId}:{}),...(i.linkedConsumableId?{consumableId:i.linkedConsumableId}:{})}));
}
export function changeOrdinaryHeldItem(actor:Combatant,itemId:string,draw:boolean){
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.heldWeaponHands)return null;
 const item=actor.carriedItems?.find(i=>i.id===itemId),held=actor.heldItemHands??{};
 if(!item||draw===Object.prototype.hasOwnProperty.call(held,itemId)||draw&&(!item.drawAllowed||availableHands(actor)<item.hands))return null;
 const next={...held};
 if(draw)next[itemId]=item.hands;else delete next[itemId];
 const unpacked=draw&&item.initialContainerId?[...new Set([...(actor.unpackedItemIds??[]),item.id])].sort():actor.unpackedItemIds;
 return {heldItemHands:next,freeHands:availableHands({...actor,heldItemHands:next}),...(unpacked?{unpackedItemIds:unpacked}:{})};
}
export type CarriedItemAuthority=ReadonlyMap<string,{items:readonly CombatCarriedItem[];bulk?:CombatBulkBasis}>;
export function expectedCarriedItems(party:readonly CharacterSheet[]):CarriedItemAuthority{
 return new Map(party.map(p=>['comb-pc-'+p.id,{items:ordinaryCombatItems(p),bulk:combatBulkBasis(p)}]));
}
export function carriedItemCheckpointIssue(state:readonly Combatant[],authority:CarriedItemAuthority):string|undefined{
 for(const actor of state){
  const trusted=authority.get(actor.id),expected=trusted?.items,items=actor.carriedItems,held=actor.heldItemHands;
  if(JSON.stringify(actor.combatBulkBasis)!==JSON.stringify(trusted?.bulk))return 'Combat Bulk basis differs from encounter-start inventory.';
  if(trusted?.bulk){
   const bulk=liveCombatBulk(actor,trusted.bulk);
   if(bulk){const grants=actor.conditions.filter(c=>c.name==='Encumbered'&&c.sourceId===INVENTORY_BULK_SOURCE);if(grants.length!==Number(bulk.isEncumbered)||grants.some(c=>c.applicationId!==trusted.bulk!.ownerId))return 'Combat Bulk condition differs from verified live stock.';}
   else if(actor.size===trusted.bulk.size&&actor.playerAttributes?.str===trusted.bulk.strength)return 'Combat Bulk stock evidence is invalid.';
  }
  const unpacked=actor.unpackedItemIds??[];
  if(!Array.isArray(unpacked)||new Set(unpacked).size!==unpacked.length||unpacked.some(id=>!expected?.some(i=>i.id===id&&i.initialContainerId&&i.drawAllowed)))return 'Invalid unpacked equipment identity.';
  if(expected?.some(i=>i.initialContainerId&&held?.[i.id]&&!unpacked.includes(i.id)))return 'Held equipment is still marked packed.';
  if(expected?.some(i=>i.consumableId&&held?.[i.id]&&exhaustedLinkedConsumable(actor,i.consumableId)))return 'Exhausted consumable occupies a hand.';
  if(items===undefined&&held===undefined){if(expected?.length)return 'Checkpoint lacks ordinary equipment ownership; restart or restore a compatible encounter.';continue;}
  if(!expected||actor.side!=='pc'||actor.masterCombatantId||!Array.isArray(items)||JSON.stringify(items)!==JSON.stringify(expected))return 'Ordinary equipment ownership differs from character sheet.';
  if(held!==undefined&&(!held||typeof held!=='object'||Array.isArray(held)||Object.entries(held).some(([id,h])=>!expected.some(i=>i.id===id&&i.hands===h))))return 'Invalid ordinary held item.';
  const used=Object.values(held??{}).reduce((n,h)=>n+h,0)+Object.values(actor.heldWeaponHands??{}).reduce((n,h)=>n+h,0)+Number(!!actor.shieldHeld)+(actor.combatGrabHands??0);
  if(Object.keys(held??{}).length&&used>2)return 'Ordinary equipment exceeds available hands.';
 }
}

export interface OrdinaryCarrySettlement {itemId:string;held:boolean;hands:1|2;unpacked?:true}
export function ordinaryCarrySettlement(actor:Combatant):OrdinaryCarrySettlement[]|undefined{
 if(!actor.carriedItems)return;
 return actor.carriedItems.map(i=>({itemId:i.id,held:Object.prototype.hasOwnProperty.call(actor.heldItemHands??{},i.id),hands:i.hands,...(actor.unpackedItemIds?.includes(i.id)?{unpacked:true as const}:{})}));
}
/** Apply a validated settlement to currently owned items, preserving unrelated
 * inventory and quantities. Never reconstruct equipment from a combat payload. */
export function applyOrdinaryCarrySettlement(pc:CharacterSheet,changes:readonly OrdinaryCarrySettlement[]):CharacterSheet{
 const items=ensureCharacterInventory(pc),expected=ordinaryCombatItems(pc),byId=new Map(changes.map(c=>[c.itemId,c]));
 if(changes.length!==byId.size||changes.some(c=>!expected.some(i=>i.id===c.itemId&&i.hands===c.hands&&(!c.unpacked||i.initialContainerId&&i.drawAllowed))||typeof c.held!=='boolean'))return pc;
 const inventory=items.map(i=>{
  const change=byId.get(i.id);
  if(!change)return i;
  if(change.held=== (i.carryState==='held')&&!change.unpacked)return i;
  return {...i,carryState:change.held?'held' as const:'stowed' as const,hands:change.hands,containerId:undefined};
 });
 return {...pc,inventory};
}

export interface CombatCarrySettlement {
 ordinary:OrdinaryCarrySettlement[];
 weaponHands:Record<string,number>;
 shieldHeld:boolean;
}
export function combatCarrySettlement(actor:Combatant):CombatCarrySettlement|undefined{
 const ordinary=ordinaryCarrySettlement(actor);
 if(!ordinary||!actor.heldWeaponHands)return;
 return {ordinary,weaponHands:{...actor.heldWeaponHands},shieldHeld:!!actor.shieldHeld};
}
/** Preserve the complete physical hand loadout, not just the ordinary items.
 * Only existing carried links may be edited; spell-created weapons and temporary
 * implement/stance hands are not inventory acquisitions. */
export function applyCombatCarrySettlement(pc:CharacterSheet,settlement:CombatCarrySettlement):CharacterSheet{
 const ordinary=applyOrdinaryCarrySettlement(pc,settlement.ordinary);
 if(ordinary===pc&&settlement.ordinary.length)return pc;
 const items=ensureCharacterInventory(ordinary),next:InventoryItemEntry[]=[];
 for(const item of items){
  if(item.carryState==='dropped'){next.push(item);continue;}
  if(item.linkedWeaponId){
   const w=pc.weapons.find(w=>w.id===item.linkedWeaponId);
   if(!w){next.push(item);continue;}
   const held=settlement.weaponHands[w.id]??0,min=weaponHands(w),grip=weaponGripTraits(w);
   if(held!==0&&held!==min&&!(held===2&&min===1&&(grip.twoHand||grip.fatalAim)))return pc;
   if(held===0&&item.carryState!=='held'||held>0&&item.carryState==='held'&&item.hands===held){next.push(item);continue;}
   next.push({...item,carryState:held?'held':'stowed',hands:held===2?2:held===1?1:item.hands,containerId:undefined});
  }else if(item.linkedShield){
   if(settlement.shieldHeld===(item.carryState==='held'))next.push(item);
   else next.push({...item,carryState:settlement.shieldHeld?'held':'stowed',hands:1,containerId:undefined});
  }else next.push(item);
 }
 if(next.filter(i=>i.carryState==='held').reduce((sum,i)=>sum+(i.hands??1),0)>2)return pc;
 return {...ordinary,inventory:next};
}

function exhaustedLinkedConsumable(actor:Combatant,id:string){
 const matches=actor.consumables?.filter(c=>c.id===id)??[];
 return matches.length===1&&Number.isSafeInteger(matches[0].quantity)&&matches[0].quantity>0&&matches[0].usedThisSession===matches[0].quantity;
}
/** Last unit consumed: release only the exact physical hand occupancy. */
export function reconcileExhaustedHeldItems(actor:Combatant):Combatant{
 if(actor.side!=='pc'||!actor.heldItemHands||!actor.carriedItems)return actor;
 const exhausted=actor.carriedItems.filter(i=>i.consumableId&&actor.heldItemHands?.[i.id]&&exhaustedLinkedConsumable(actor,i.consumableId));
 if(!exhausted.length)return actor;
 const heldItemHands={...actor.heldItemHands};
 for(const item of exhausted)delete heldItemHands[item.id];
 return {...actor,heldItemHands,freeHands:availableHands({...actor,heldItemHands})};
}
