import {isAeonStone,isWayfinder} from './aeonStoneSockets';
import {ensureCharacterInventory} from './inventorySynthesis';
import {containerReservedCapacityIssue,ownsPackRat} from './inventoryContainers';
import {needsWornForm,wornForms} from './rules/integration/wornResistanceEquipment';
import {wandSpellChoices} from './rules/spellcasting/scrollCasting';
import type {CharacterSheet} from '../types/pf2e';
import type {InventoryMutationResult} from './inventoryState';

/** Socket or unsocket during roster preparation. Both pieces must be uninvested;
 * investment of the completed pair is one atomic daily expenditure. */
export function setAeonStoneSocket(sheet:CharacterSheet,stoneId:string,hostId?:string):InventoryMutationResult{
 const items=ensureCharacterInventory(sheet),stones=items.filter(i=>i.id===stoneId),stone=stones[0];
 if(stones.length!==1||!isAeonStone(stone)||stone.quantity!==1||stone.invested||stone.carryState==='dropped')return {ok:false,reason:'Choose one carried, uninvested aeon stone.'};
 const prior=items.find(i=>i.id===stone.aeonSocketId);
 if(prior?.invested)return {ok:false,reason:'Uninvest the socket pair first.'};
 if(!hostId)return {ok:true,sheet:{...sheet,inventory:items.map(i=>i.id===stoneId?{...i,aeonSocketId:undefined,carryState:'stowed'}:i)}};
 const hosts=items.filter(i=>i.id===hostId),host=hosts[0];
 if(hosts.length!==1||!isWayfinder(host)||host.quantity!==1||host.invested||host.carryState==='dropped'||host.containerId||stone.containerId||items.some(i=>i.id!==stoneId&&i.aeonSocketId===hostId))return {ok:false,reason:'Choose an empty, carried, uninvested Wayfinder and unpack the stone.'};
 return {ok:true,sheet:{...sheet,inventory:items.map(i=>i.id===stoneId?{...i,aeonSocketId:hostId,carryState:'worn'}:i.id===hostId?{...i,carryState:'worn'}:i)}};
}

/** Record once which form a single item was made in. */
export function recordWornForm(sheet:CharacterSheet,itemId:string,form:string):InventoryMutationResult{
 const items=ensureCharacterInventory(sheet),matches=items.filter(i=>i.id===itemId),item=matches[0];
 if(matches.length!==1||item.quantity!==1||!needsWornForm(item)||!wornForms(item.equipmentSourceId).includes(form))return {ok:false,reason:'Choose one unrecorded item and a form it comes in.'};
 return {ok:true,sheet:{...sheet,inventory:items.map(i=>i.id===itemId?{...i,madeFor:form}:i)}};
}
/** Record once which spell a wand was made with. */
export function recordWandSpell(sheet:CharacterSheet,itemId:string,spell:string):InventoryMutationResult{
 const items=ensureCharacterInventory(sheet),matches=items.filter(i=>i.id===itemId),item=matches[0];
 if(matches.length!==1||item.quantity!==1||!wandSpellChoices(item).includes(spell))return {ok:false,reason:'Choose one unrecorded wand or deck and a spell it can hold.'};
 return {ok:true,sheet:{...sheet,inventory:items.map(i=>i.id===itemId?{...i,madeFor:spell}:i)}};
}
/** Record actual physical Bulk without changing identity, runes, price or size.
 * An observation does not automatically authorize oversized equipment use. */
export function recordInventoryPhysicalBulk(sheet:CharacterSheet,itemId:string,bulk:number):InventoryMutationResult{
 if(!Number.isFinite(bulk)||bulk<0||!Number.isSafeInteger(bulk*10))return {ok:false,reason:'Physical Bulk must be nonnegative and recorded in tenths.'};
 const items=ensureCharacterInventory(sheet),matches=items.filter(i=>i.id===itemId);
 if(matches.length!==1)return {ok:false,reason:'Item identity is not unique.'};
 const item=matches[0];
 const next=items.map(i=>i.id===itemId?{...i,bulk,bulkVerified:true}:i);
 const issue=item.containerId?containerReservedCapacityIssue(next,item.containerId,ownsPackRat(sheet)):undefined;
 if(issue)return {ok:false,reason:issue+' Unpack the item before correcting its Bulk.'};
 return {ok:true,sheet:{...sheet,inventory:next}};
}
