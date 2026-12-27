import type {CampaignVaultItem,CharacterSheet,ConsumableItem,InventoryItemEntry,ShieldProfile,WeaponAttack} from '../types/pf2e';
import {matchLootToConsumable} from '../data/outfitterCatalog';
import {reviewedCraftConsumable} from './campaigns/craftConsumables';
import {equipmentUnitPrice,lookupEquipment} from './equipmentCompendium';
import {addInventoryItem,setInventoryItemCarryState} from './inventoryState';
import {ensureCharacterInventory,formatEquipmentString,parseEquipmentString} from './inventorySynthesis';
import {isCommanderBannerGrant} from './rules/integration/commanderBanner';
import {ownedArmorInnovation} from './rules/integration/inventorArmorInnovation';
import {isInnovationStartingGrant} from './rules/integration/inventorInnovation';
import {isAffixed} from './rules/integration/talismanStock';
import {normalizeWeaponPropertyRuneKey} from './rules/integration/propertyRuneCatalog';
import {ownsBlessedShield,projectBlessedShield,withoutBlessing} from './rules/progression/champion';
import {FUNDAMENTAL_RUNE_SPECS,PROPERTY_RUNE_SPECS,getWeaponPotencyTier,getWeaponStrikingTier,isSpecificMagicWeapon} from './runeTransfer';
import {claimedCondition,isLooseRune} from './vaultCarriers';

type Refused={ok:false;reason:string};
export type ReceiveResult={ok:true;sheet:CharacterSheet}|Refused;

/** Put one vault row, found or bought, into a hero's pack in the state it is in. */
export function receiveItem(pc:CharacterSheet,item:CampaignVaultItem,entryId='inv-'+item.id):ReceiveResult{
 if(!item.equipmentSourceId){
  const dose=item.isConsumable?matchLootToConsumable(item.name,'vault-'+item.id):null;
  if(!dose)return {ok:false,reason:'Vault item has no verified equipment identity.'};
  const quantity=item.remainingQuantity??item.quantity??dose.quantity;
  if(!Number.isSafeInteger(quantity)||quantity<1||quantity>dose.quantity)return {ok:false,reason:'Invalid remaining consumable quantity.'};
  return {ok:true,sheet:{...pc,consumables:[...pc.consumables??[],{...dose,quantity}]}};
 }
 const source=lookupEquipment(item.equipmentSourceId);
 const quantity=item.quantity??(source?.pricePer===1?1:source&&item.name===source.n+' (lot of '+source.pricePer+')'?source.pricePer:undefined);
 if(!source||!quantity||!Number.isSafeInteger(quantity)||quantity<1)return {ok:false,reason:'This vault lot needs manual ownership review.'};
 if(isLooseRune(source))return {ok:false,reason:'Etch this rune onto a weapon, armor or shield instead of carrying it.'};
 const dose=item.isConsumable?reviewedCraftConsumable(source,'vault-'+item.id):undefined;
 if(dose){
  const remaining=item.remainingQuantity??quantity;
  if(!Number.isSafeInteger(remaining)||remaining<1||remaining>quantity)return {ok:false,reason:'Invalid or already claimed consumable stock.'};
  return {ok:true,sheet:{...pc,consumables:[...pc.consumables??[],{...dose,quantity:remaining}]}};
 }
 const added=addInventoryItem(pc,{name:source.n,equipmentSourceId:source.id,quantity,carryState:'stowed',entryId});
 return added.ok?claimedCondition(pc,added.sheet,item):added;
}

/** Remove one physical entry, its attack or shield, and its line on the sheet. */
function withoutEntry(pc:CharacterSheet,id:string):CharacterSheet{
 const lines=new Map<string,number>(),items=ensureCharacterInventory(pc,lines),entry=items.find(i=>i.id===id)!,line=lines.get(id);
 return {...pc,inventory:items.filter(i=>i.id!==id),equipment:pc.equipment.filter((_,n)=>n!==line),
  weapons:entry.linkedWeaponId?pc.weapons.filter(w=>w.id!==entry.linkedWeaponId):pc.weapons,
  shield:entry.linkedShield?undefined:pc.shield,
  consumables:entry.linkedConsumableId?pc.consumables.filter(c=>c.id!==entry.linkedConsumableId):pc.consumables};
}
const withQuantity=(pc:CharacterSheet,entry:InventoryItemEntry,quantity:number):CharacterSheet=>{
 if(entry.linkedConsumableId)return {...pc,consumables:pc.consumables.map(c=>c.id===entry.linkedConsumableId?{...c,quantity}:c)};
 const lines=new Map<string,number>(),items=ensureCharacterInventory(pc,lines),line=lines.get(entry.id);
 return {...pc,inventory:items.map(i=>i.id===entry.id?{...i,quantity}:i),equipment:pc.equipment.map((text,n)=>n===line?formatEquipmentString(parseEquipmentString(text).name,quantity):text)};
};
/** The vault row that describes a weapon as it is etched now. */
function weaponRow(entry:InventoryItemEntry,w:WeaponAttack):CampaignVaultItem{
 return {id:entry.id,name:w.name,gpValue:0,description:'',originSession:0,equipmentSourceId:w.equipmentSourceId??entry.equipmentSourceId,quantity:1,runeCarrier:'weapon',
  fundamentalRunes:{weapon_potency:getWeaponPotencyTier(w),weapon_striking:getWeaponStrikingTier(w)},
  propertyRunes:w.propertyRunes.filter(r=>!r.grantedBy).flatMap(r=>normalizeWeaponPropertyRuneKey(r.name)??[]),
  ...(w.damageSourceInventory?.materials?.includes('silver')?{material:'silver' as const}:{})};
}
/** Put a shield in a hero's pack: in use if they carry none, else spare. */
function withShield(pc:CharacterSheet,entry:InventoryItemEntry,shield:ShieldProfile):CharacterSheet{
 const inUse=!pc.shield,moved:InventoryItemEntry={...entry,carryState:'stowed',containerId:undefined,hands:1,linkedShield:inUse||undefined,spareShield:inUse?undefined:shield};
 return {...pc,shield:inUse?ownsBlessedShield(pc)?projectBlessedShield(shield,pc.level):shield:pc.shield,equipment:[...pc.equipment,entry.name],inventory:[...ensureCharacterInventory(pc),moved]};
}

/** Weapons from before every hero could Strike with every weapon get theirs. */
export function armedFromInventory(pc:CharacterSheet):CharacterSheet{
 let next=pc;
 for(const old of pc.inventory??[]){
  if(old.category!=='weapon'||old.quantity!==1||old.linkedWeaponId||!old.equipmentSourceId||!old.notes?.includes('Combat profile not verified'))continue;
  const row:CampaignVaultItem={id:old.id,name:old.name,gpValue:0,description:'',originSession:0,quantity:1,equipmentSourceId:old.equipmentSourceId};
  const again=receiveItem(withoutEntry(next,old.id),row,old.id);
  if(again.ok&&again.sheet.inventory?.some(i=>i.id===old.id&&i.linkedWeaponId))next={...again.sheet,inventory:again.sheet.inventory.map(i=>i.id===old.id?{...i,containerId:old.containerId}:i)};
 }
 return next;
}
/** How many of an item its owner can part with. */
export function transferable(pc:CharacterSheet,entry:InventoryItemEntry,used:(consumableId:string)=>number=()=>0):number{
 const dose=entry.linkedConsumableId?pc.consumables.find(c=>c.id===entry.linkedConsumableId):undefined;
 return dose?Math.max(0,dose.quantity-Math.max(dose.usedThisSession,used(dose.id))):entry.quantity;
}
/** Why this item cannot change hands now. */
export function transferIssue(pc:CharacterSheet,entry:InventoryItemEntry):string|undefined{
 const items=ensureCharacterInventory(pc);
 if(entry.quantity<=0||entry.carryState==='dropped')return 'It is not carried.';
 if(isCommanderBannerGrant(pc,entry)||isInnovationStartingGrant(pc,entry)||ownedArmorInnovation(pc)?.id===entry.id)return 'It is part of a class feature.';
 if(isAffixed(entry)||entry.affixedToArmorId)return 'Remove it from the gear it is affixed to first.';
 if(entry.aeonSocketId||items.some(i=>i.aeonSocketId===entry.id))return 'Unsocket the aeon stone first.';
 if(items.some(i=>i.containerId===entry.id))return 'Empty this container first.';
 if(items.some(i=>i.affixedToWeaponId&&i.affixedToWeaponId===entry.linkedWeaponId||i.affixedToArmorId===entry.id))return 'Remove what is affixed to it first.';
 if(entry.category==='armor'&&entry.carryState==='worn')return 'Take the armor off first.';
 const weapon=entry.linkedWeaponId?pc.weapons.find(w=>w.id===entry.linkedWeaponId):undefined;
 if(entry.linkedWeaponId&&!(weapon?.equipmentSourceId??entry.equipmentSourceId))return 'This weapon has no verified equipment identity.';
 if(entry.linkedShield&&pc.shield?.createdBy)return 'This shield belongs to the effect that made it.';
 return undefined;
}
export interface TransferPlan {ok:true;from:CharacterSheet;to:CharacterSheet;itemId:string;newId:string;note:string}
/** Hand an item, or part of a stack, to another hero. The receiver gets the same
 * item: its runes, damage, form and uses already spent today. */
export function giveItem(from:CharacterSheet,to:CharacterSheet,itemId:string,quantity=1,used?:(consumableId:string)=>number):TransferPlan|Refused{
 if(from.id===to.id)return {ok:false,reason:'Choose another hero.'};
 const entry=ensureCharacterInventory(from).find(i=>i.id===itemId);
 if(!entry)return {ok:false,reason:'That item is no longer there.'};
 const issue=transferIssue(from,entry);
 if(issue)return {ok:false,reason:issue};
 if(!Number.isSafeInteger(quantity)||quantity<1||quantity>transferable(from,entry,used))return {ok:false,reason:'They do not have that many to give.'};
 let giver=from;
 if(entry.carryState!=='stowed'){
  const stowed=setInventoryItemCarryState(from,itemId,'stowed');
  if(!stowed.ok)return stowed;
  giver=stowed.sheet;
 }
 const taken=new Set(ensureCharacterInventory(to).map(i=>i.id)),doses=new Set(to.consumables.map(c=>c.id));
 const fresh=(id:string,has:ReadonlySet<string>)=>{let next=id,n=2;while(has.has(next))next=id+'-'+n++;return next;};
 const newId=fresh(quantity<entry.quantity?itemId+'-part':itemId,taken),note=`${from.name} gives ${entry.name}${quantity>1?' (×'+quantity+')':''} to ${to.name}`;
 const done=(receiver:CharacterSheet,left:CharacterSheet=withoutEntry(giver,itemId)):TransferPlan=>({ok:true,from:left,to:receiver,itemId,newId,note});
 if(entry.linkedConsumableId){
  const dose=giver.consumables.find(c=>c.id===entry.linkedConsumableId)!,all=quantity===dose.quantity;
  const moved:ConsumableItem={...dose,id:fresh(all?dose.id:dose.id+'-part',doses),quantity,usedThisSession:0};
  return done({...to,consumables:[...to.consumables,moved]},all?undefined:withQuantity(giver,entry,dose.quantity-quantity));
 }
 const weapon=entry.linkedWeaponId?giver.weapons.find(w=>w.id===entry.linkedWeaponId):undefined;
 if(weapon||entry.category==='weapon'&&entry.quantity===1&&entry.equipmentSourceId){
  // Attack and damage are the new wielder's own, so the Strike is built afresh.
  const row=weapon?weaponRow(entry,weapon):{id:entry.id,name:entry.name,gpValue:0,description:'',originSession:0,quantity:1,equipmentSourceId:entry.equipmentSourceId};
  const received=receiveItem(to,row,newId);
  return received.ok?done(received.sheet):received;
 }
 const shield=entry.linkedShield?giver.shield&&withoutBlessing(giver.shield):entry.spareShield;
 if(shield)return done(withShield(to,{...entry,id:newId},shield));
 const all=quantity===entry.quantity,moved:InventoryItemEntry={...entry,id:newId,quantity,carryState:'stowed',containerId:undefined,invested:false};
 return done({...to,equipment:[...to.equipment,formatEquipmentString(entry.name,quantity)],inventory:[...ensureCharacterInventory(to),moved]},all?undefined:withQuantity(giver,entry,entry.quantity-quantity));
}
/** Uses an item has already spent today go with it. */
export function movedItemUses<T extends object|undefined>(from:T,to:T,itemId:string,newId:string):T{
 const next:Record<string,unknown>={...to};
 for(const [field,uses] of Object.entries(from??{})){
  if(!uses||typeof uses!=='object'||Array.isArray(uses))continue;
  const mine=Object.entries(uses).filter(([key])=>key===itemId||key.endsWith(':'+itemId)||key.includes(JSON.stringify(itemId)));
  if(mine.length)next[field]={...next[field] as object|undefined,...Object.fromEntries(mine.map(([key,value])=>[key.replace(itemId,newId),value]))};
 }
 return next as T;
}

/** What an item is worth as it is now, for the vault to sell. */
function worth(entry:InventoryItemEntry,row:CampaignVaultItem):number{
 const source=row.equipmentSourceId?lookupEquipment(row.equipmentSourceId):undefined,base=equipmentUnitPrice(source)??entry.priceGp??0,runes=row.fundamentalRunes;
 const own=!!source&&source.type==='weapon'&&isSpecificMagicWeapon({equipmentSourceId:source.id});
 const etched=own||!runes?0:Object.entries(runes).reduce((sum,[kind,tier])=>sum+(tier?FUNDAMENTAL_RUNE_SPECS[kind as keyof typeof FUNDAMENTAL_RUNE_SPECS][tier].priceGp:0),0)+(row.propertyRunes??[]).reduce((sum,key)=>sum+(PROPERTY_RUNE_SPECS[key]?.priceGp??0),0);
 return Math.round((base*(row.quantity??1)+etched)*100)/100;
}
/** A supply is known by its record, or else by its name and count. */
function supplyRow(dose:ConsumableItem):Partial<CampaignVaultItem>{
 const source=dose.equipmentSourceId&&!dose.scrollSpell?lookupEquipment(dose.equipmentSourceId):undefined;
 return source?.n===dose.name&&reviewedCraftConsumable(source,'stored')?{equipmentSourceId:source.id,isConsumable:true}:{equipmentSourceId:undefined,isConsumable:true,name:dose.name+(dose.quantity>1?' (×'+dose.quantity+')':'')};
}
/** Move a hero's item to the party vault, where it can be sold or passed on. */
export function storeItem(pc:CharacterSheet,itemId:string,vaultId:string,session:number):{ok:true;sheet:CharacterSheet;item:CampaignVaultItem;note:string}|Refused{
 const entry=ensureCharacterInventory(pc).find(i=>i.id===itemId);
 if(!entry)return {ok:false,reason:'That item is no longer there.'};
 const issue=transferIssue(pc,entry);
 if(issue)return {ok:false,reason:issue};
 let sheet=pc;
 if(entry.carryState!=='stowed'){const stowed=setInventoryItemCarryState(pc,itemId,'stowed');if(!stowed.ok)return stowed;sheet=stowed.sheet;}
 const weapon=entry.linkedWeaponId?sheet.weapons.find(w=>w.id===entry.linkedWeaponId):undefined,dose=entry.linkedConsumableId?sheet.consumables.find(c=>c.id===entry.linkedConsumableId):undefined;
 const shield=entry.linkedShield?sheet.shield&&withoutBlessing(sheet.shield):entry.spareShield;
 if(shield&&(shield.currentHp<shield.maxHp||shield.reinforcingRuneTier))return {ok:false,reason:shield.reinforcingRuneTier?'A reinforced shield can be given to a hero, not stored.':'Repair the shield first.'};
 if(dose&&(dose.usedThisSession||dose.mutagenSkillChoice||dose.mutagenEnergyChoice||dose.infused||dose.quickAlchemyExpiry))return {ok:false,reason:'This dose can be given to a hero, not stored.'};
 const base:CampaignVaultItem=weapon?weaponRow(entry,weapon):{id:'',name:entry.name,gpValue:0,description:'',originSession:0,quantity:entry.quantity,...(entry.equipmentSourceId?{equipmentSourceId:entry.equipmentSourceId}:{}),...(entry.madeFor?{madeFor:entry.madeFor}:{}),
  ...(entry.armorRunes?{runeCarrier:'armor' as const,fundamentalRunes:{armor_potency:entry.armorRunes.potency,armor_resilient:entry.armorRunes.resilient},propertyRunes:entry.armorRunes.property??[]}:{}),
  ...(entry.weaponRunes?{fundamentalRunes:{weapon_potency:entry.weaponRunes.potency,weapon_striking:entry.weaponRunes.striking},propertyRunes:(entry.weaponRunes.property??[]).flatMap(r=>normalizeWeaponPropertyRuneKey(r)??[])}:{}),
  ...(dose?supplyRow(dose):{})};
 // Nothing goes into the vault that a hero could not take out again.
 const back=receiveItem(sheet,{...base,id:vaultId});
 if(!back.ok)return {ok:false,reason:'Only a hero can carry this item.'};
 const item:CampaignVaultItem={...base,id:vaultId,gpValue:worth(entry,base),description:'Stored by '+pc.name+'.',originSession:session};
 return {ok:true,sheet:withoutEntry(sheet,itemId),item,note:pc.name+' puts '+entry.name+' in the party vault'};
}
