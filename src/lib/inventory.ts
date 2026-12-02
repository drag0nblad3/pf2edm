import type { CampaignState, CharacterSheet, InventoryItem, CampaignVaultItem, ConsumableItem } from '../types/pf2e';
import { lookupEquipment, lookupEquipmentByName, type EquipmentRecord } from './equipmentCompendium';
import { baseWeaponName } from './equipmentRunes';
import { itemToolkit, toolkitKind } from './skillEquipment';
import { importedConsumable } from './importedEquipment';
import { bindScrollSpell } from './scrollEquipment';
import { identifyEnergyMutagen } from './timedConsumables';
import { auditConsumable, matchLootToConsumable } from '../data/outfitterCatalog';
import { armorContribution, armorStats, buildOwnedShield, buildOwnedWeapon, canStowWeapon, validRank, refreshOwnedWeapon, applyMinorReinforcingRune, repairShieldHp } from './equipmentLoadout';
import type { ProficiencyRank } from '../types/pf2e';
import { weaponAmmunition } from './ammunition';
import { normalizeGrip,validateGrip } from './equipmentHands';
import { reusableEquipment,changeInvestment,reconcileInvestment,validWandSpell,wandRank,recordWandCast,recordManualActivation,itemMagicUse,setMagicUse,withoutMagicUse } from './magicEquipment';

const norm=(s:string)=>s.trim().toLowerCase().replace(/[’‘]/g,"'");
const money=(n:number)=>Math.round(n*100)/100;
export function parseInventoryLabel(label:string):{name:string;quantity:number}{
 const match=/\s*\(?[×x]\s*(\d+)\)?\s*$/i.exec(label);
 const quantity=match?Number(match[1]):1;
 return {name:(match?label.slice(0,match.index):label).trim(),quantity:Number.isSafeInteger(quantity)&&quantity>0?quantity:1};
}
const label=(item:InventoryItem)=>item.name+(item.quantity>1?' (×'+item.quantity+')':'');
export function inventoryRecord(item:InventoryItem):EquipmentRecord|undefined{
 return item.compendiumId?lookupEquipment(item.compendiumId):lookupEquipmentByName(item.name);
}
function sameItem(a:string,b:string){
 const x=lookupEquipmentByName(a),y=lookupEquipmentByName(b);
 return x&&y?x.id===y.id:norm(a)===norm(b);
}
export function ensureInventory(pc:CharacterSheet):CharacterSheet{
 const reusable=(pc.consumables??[]).filter(c=>reusableEquipment(c.compendiumId?lookupEquipment(c.compendiumId):lookupEquipmentByName(c.name)));
 if(Array.isArray(pc.inventory)&&!reusable.length){
   const current=pc.consumables??[], audited=current.map(auditConsumable);
   return audited.every((c,i)=>JSON.stringify(c)===JSON.stringify(current[i]))?pc:{...pc,consumables:audited};
 }
 const general:InventoryItem[]=[...(pc.inventory??[])];
 for(const c of reusable)if(!general.some(i=>i.id===c.id))general.push({id:c.id,name:c.name,quantity:c.quantity,compendiumId:c.compendiumId??lookupEquipmentByName(c.name)?.id,location:'carried'});
 if(Array.isArray(pc.inventory))return {...pc,inventory:general,consumables:pc.consumables.filter(c=>!reusable.some(x=>x.id===c.id)).map(auditConsumable)};
 const remainingWeapons=[...(pc.weapons??[])];
 let shieldMatched=false;
 for(const [i,raw] of (pc.equipment??[]).entries()){
   const {name,quantity}=parseInventoryLabel(raw);
   if(!name)continue;
   const record=lookupEquipmentByName(name);
   // Legacy equipment text repeats the live consumable ledger, including exhausted
   // items. Never resurrect them from that text during migration.
   if(reusable.some(c=>sameItem(c.name,name)))continue;
   if(!reusableEquipment(record)&&(record?.type==='consumable'||(pc.consumables??[]).some(c=>sameItem(c.name,name))||matchLootToConsumable(name,'legacy')))continue;
   const weaponIndex=remainingWeapons.findIndex(w=>baseWeaponName(w.name)===baseWeaponName(name));
   let qty=quantity;
   if(weaponIndex>=0){remainingWeapons.splice(weaponIndex,1);qty--;}
   else if(!shieldMatched&&pc.shield&&sameItem(pc.shield.name,name)){shieldMatched=true;qty--;}
   if(qty<1)continue;
   general.push({id:pc.id+':legacy:'+i,name,quantity:qty,compendiumId:record?.id,location:'carried',
     // Do not move legacy armor: the flat AC value may still depend on it.
     review:(!record&&!toolkitKind(name))||record?.type==='armor'||record?.type==='weapon'||record?.type==='shield',wornToolkit:!!toolkitKind(record?.n??name)});
 }
 return {...pc,inventory:general,consumables:(pc.consumables??[]).filter(c=>!reusable.some(x=>x.id===c.id)).map(auditConsumable)};
}
export function withItems(pc:CharacterSheet,items:InventoryItem[]):CharacterSheet{
 const equipment=[
   ...items.map(label),
   ...(pc.weapons??[]).filter(w=>!/^fist$|^unarmed strike$/i.test(w.name)).map(w=>w.name),
   ...(pc.shield?[pc.shield.name]:[]),
   ...(pc.equippedArmor?[pc.equippedArmor.item.name]:[]),
   ...(pc.consumables??[]).filter(c=>c.quantity>0).map(c=>c.name+(c.quantity>1?' (×'+c.quantity+')':'')),
 ];
 const next={...pc,inventory:items,equipment,startingGrip:normalizeGrip(pc,pc.startingGrip)};
 return {...next,daily:reconcileInvestment(next)};
}
/** Ordinary backpack only: capacity 4 Bulk; first 2 Bulk ignored while worn. */
export function isOrdinaryBackpack(item:InventoryItem){
 const r=inventoryRecord(item);
 return r?.type==='backpack'&&r.n.toLowerCase()==='backpack'&&item.quantity===1;
}
export function bulkTenths(record:EquipmentRecord|undefined,quantity:number):number|undefined{
 if(!record)return;
 const bulk=record.bulk;
 const per=record.type==='ammo'?Math.max(1,record.pricePer):1;
 const units=typeof bulk==='number'?bulk:typeof bulk==='string'&&bulk.toLowerCase()==='l'?0.1:typeof bulk==='string'&&/^\d+(\.\d+)?$/.test(bulk)?Number(bulk):bulk==='-'?0:NaN;
 if(!Number.isFinite(units)||units<0)return;
 return Math.round(units*10)*quantity/per;
}
export function containerLoad(items:InventoryItem[],id:string):number|undefined{
 let total=0;
 for(const item of items.filter(i=>i.containerId===id)){
   const bulk=bulkTenths(inventoryRecord(item),item.quantity);
   if(bulk===undefined)return;
   total+=bulk;
 }
 return total;
}
export function inventoryBulk(pc:CharacterSheet){
 const p=ensureInventory(pc);let tenths=0;const unresolved:string[]=[];
 const add=(name:string,quantity:number,record?:EquipmentRecord)=>{
   const value=bulkTenths(record,quantity);
   if(value===undefined){unresolved.push(name);return;}
   tenths+=value;
   if(record?.type==='backpack'||record?.t.includes('extradimensional'))unresolved.push(name+' (special container allowances not applied)');
 };
 const items=p.inventory??[];
 for(const item of items)if(item.location==='carried'&&item.itemCondition!=='destroyed'){
   if(isOrdinaryBackpack(item)){
     // A worn backpack is negligible Bulk; held/stowed backpack is light.
     tenths+=item.wornContainer?0:1;
   }else add(item.name,item.quantity,inventoryRecord(item));
 }
 for(const item of items.filter(i=>i.location==='carried'&&i.wornContainer&&isOrdinaryBackpack(i))){
   const load=containerLoad(items.filter(i=>i.location==='carried'),item.id);
   if(load===undefined||load>40)unresolved.push(item.name+' (invalid or unknown contents)');
   else tenths-=Math.min(20,load);
 }
 for(const item of items.filter(i=>i.containerId)){
   const parent=items.find(i=>i.id===item.containerId);
   if(!parent||!isOrdinaryBackpack(parent)||parent.location!==item.location||parent.containerId||isOrdinaryBackpack(item))unresolved.push(item.name+' (invalid container link)');
 }
 for(const w of p.weapons??[])if(!/^fist$|^unarmed strike$/i.test(w.name))add(w.name,1,w.ownedItem?inventoryRecord(w.ownedItem):lookupEquipmentByName(baseWeaponName(w.name),'weapon'));
 if(p.equippedArmor)add(p.equippedArmor.item.name,1,inventoryRecord(p.equippedArmor.item));
 if(p.shield)add(p.shield.name,1,lookupEquipmentByName(p.shield.name,'shield'));
 for(const c of p.consumables??[])if(c.quantity>0)add(c.name,c.quantity,c.compendiumId?lookupEquipment(c.compendiumId):lookupEquipmentByName(c.name,'consumable'));
 const str=pc.attributes.str??0, bulk=Math.floor((tenths+1e-8)/10);
 return {bulk,light:Math.floor((tenths+1e-8)%10),encumberedAbove:Math.max(0,5+str),maximum:Math.max(0,10+str),unresolved};
}
export type InventoryAction=
 | {type:'buy';pcId:string;compendiumId:string;lots:number;id:string}
 | {type:'claim';pcId:string;vaultId:string}
 | {type:'move';pcId:string;itemId:string;location:InventoryItem['location']}
 | {type:'transfer';pcId:string;itemId:string;toPcId:string}
 | {type:'deposit';pcId:string;itemId:string}
 | {type:'packContainer';pcId:string;itemId:string;containerId:string|null}
 | {type:'wearContainer';pcId:string;itemId:string;worn:boolean}
 | {type:'wearToolkit';pcId:string;itemId:string;worn:boolean}
 | {type:'invest';pcId:string;itemId:string;invest:boolean}
 | {type:'bindWand';pcId:string;itemId:string;spell:string}
 | {type:'wandCast';pcId:string;itemId:string;overcharge:boolean;flatRoll?:number}
 | {type:'manualActivation';pcId:string;itemId:string;key:string;limit:number}
 | {type:'confirmWandRepair';pcId:string;itemId:string}
 | {type:'discardDestroyed';pcId:string;itemId:string}
 | {type:'equipWeapon';pcId:string;itemId:string;rank:ProficiencyRank}
 | {type:'stowWeapon';pcId:string;weaponId:string}
 | {type:'startingGrip';pcId:string;grip:import('../types/pf2e').EquipmentGrip|null}
 | {type:'trackAmmunition';pcId:string;weaponId:string;enabled:boolean}
 | {type:'split';pcId:string;itemId:string;quantity:number;newId:string}
 | {type:'weaponRank';pcId:string;weaponId:string;rank:ProficiencyRank}
 | {type:'bombRank';pcId:string;rank:ProficiencyRank|null}
 | {type:'bindScroll';pcId:string;itemId:string;spell:string}
 | {type:'identifyEnergy';pcId:string;itemId:string;element:NonNullable<ConsumableItem['energyAttunement']>}
 | {type:'equipShield';pcId:string;itemId:string}
 | {type:'stowShield';pcId:string}
 | {type:'recordShieldRepair';pcId:string;hpRestored:number}
 | {type:'etchMinorReinforcing';pcId:string;itemId:string}
 | {type:'adoptArmor';pcId:string;itemId:string;rank:ProficiencyRank}
 | {type:'equipArmor';pcId:string;itemId:string;rank:ProficiencyRank};
export type InventoryResult={ok:true;campaign:CampaignState;message:string}|{ok:false;message:string};
export function performInventoryAction(campaign:CampaignState,action:InventoryAction):InventoryResult{
 const bad=(message:string):InventoryResult=>({ok:false,message});
 const roster=campaign.roster.map(ensureInventory),pc=roster.find(p=>p.id===action.pcId);
 if(!pc)return bad('Character not found.');
 let vault=[...(campaign.vaultItems??[])],treasury=campaign.treasuryGp??24;
 const items=pc.inventory??[];
 const replace=(updated:CharacterSheet)=>roster.splice(roster.findIndex(p=>p.id===updated.id),1,updated);
 const owns=(p:CharacterSheet,id:string)=>p.inventory?.some(i=>i.id===id)||p.consumables?.some(i=>i.id===id)||p.weapons?.some(w=>w.ownedItem?.id===id)||p.shield?.ownedItem?.id===id||p.equippedArmor?.item.id===id;
 const exists=(id:string)=>roster.some(p=>owns(p,id))||vault.some(v=>!v.sold&&v.inventoryItem?.id===id);
 let message='';
 if(action.type==='buy'){
   const record=lookupEquipment(action.compendiumId);
   if(!record||record.ra!=='common'||record.priceGp===undefined||!Number.isFinite(record.priceGp)||record.priceGp<0)return bad('Only priced common items can be requisitioned here.');
   if(!Number.isSafeInteger(action.lots)||action.lots<1||action.lots>999||!action.id||exists(action.id))return bad('Invalid purchase quantity or ID.');
   const per=record.pricePer;
   if(!Number.isSafeInteger(per)||per<1)return bad('Unknown purchase unit.');
   const cost=money(record.priceGp*action.lots),quantity=per*action.lots;
   if(!Number.isSafeInteger(quantity)||!Number.isFinite(cost)||cost>treasury)return bad('Insufficient treasury or invalid amount.');
   if(record.type==='consumable'&&!reusableEquipment(record)){
     const c=importedConsumable(record.n,quantity,action.id);
     if(!c)return bad('Consumable could not be resolved.');
     replace(withItems({...pc,consumables:[...(pc.consumables??[]),c]},items));
   }else replace(withItems(pc,[...items,{id:action.id,name:record.n,compendiumId:record.id,quantity,location:'carried',gpValue:cost}]));
   treasury=money(treasury-cost);message='Purchased '+quantity+' × '+record.n+' for '+cost+' gp.';
 }else if(action.type==='claim'){
   const item=vault.find(v=>v.id===action.vaultId&&!v.sold);
   if(!item)return bad('Vault item unavailable.');
   const parsed=parseInventoryLabel(item.name),record=lookupEquipmentByName(parsed.name);
   if(item.assignedToPcId&&item.assignedToPcId!==pc.id)return bad('Vault item is assigned to another character. Reassign it in the vault first.');
   const id=item.inventoryItem?.id??'vault:'+item.id;
   if(roster.some(p=>owns(p,id)))return bad('Item already owned.');
   if(!item.inventoryItem&&!reusableEquipment(record)&&(record?.type==='consumable'||item.isConsumable)){
     const c=importedConsumable(parsed.name,parsed.quantity,id)??matchLootToConsumable(item.name,id);
     if(!c)return bad('Unresolved consumable; review before claiming.');
     replace(withItems({...pc,consumables:[...(pc.consumables??[]),c]},items));
   }else{
     const gear:InventoryItem=item.inventoryItem?{...item.inventoryItem,location:'carried'}:{id,name:parsed.name,quantity:parsed.quantity,compendiumId:record?.id,location:'carried',description:item.description,gpValue:item.gpValue,originSession:item.originSession};
     const claimedUse=gear.storedMagicUse;
     replace(withItems({...pc,daily:claimedUse?setMagicUse(pc.daily,gear,claimedUse):pc.daily},[...items,{...gear,storedMagicUse:undefined}]));
   }
   vault=vault.map(v=>v.id===item.id?{...v,sold:true}:v);message='Claimed '+item.name+'.';
 }else if(action.type==='startingGrip'){
   if(action.grip&&!validateGrip(pc,action.grip))return bad('Invalid grip or more than two occupied hands.');
   replace({...pc,startingGrip:action.grip??undefined});message=action.grip?'Starting grip saved.':'Legacy hand handling restored.';
 }else if(action.type==='identifyEnergy'){
   const item=pc.consumables.find(c=>c.id===action.itemId),next=item&&identifyEnergyMutagen(item,action.element);
   if(!next)return bad('Only an unexpended individual Energy Mutagen with unrecorded attunement can be identified.');
   replace({...pc,consumables:pc.consumables.map(c=>c.id===next.id?next:c)});message='Recorded actual '+next.energyAttunement+' attunement.';
 }else if(action.type==='bindScroll'){
   const item=pc.consumables.find(c=>c.id===action.itemId),bound=item&&bindScrollSpell(item,action.spell);
   if(!bound)return bad('Identify a single unexpended generic scroll with a valid published spell of its rank. Split or review stacks manually.');
   replace({...pc,consumables:pc.consumables.map(c=>c.id===bound.id?bound:c)});message='Identified '+bound.scrollSpell+' scroll.';
 }else if(action.type==='bombRank'){
   if(action.rank!==null&&!validRank(action.rank))return bad('Confirm actual proficiency with bombs.');
   replace({...pc,bombProficiencyRank:action.rank??undefined});message=action.rank===null?'Bomb automation uses GM resolution.':'Bomb proficiency confirmed for ordinary attacks.';
 }else if(action.type==='weaponRank'){
   const w=pc.weapons.find(w=>w.id===action.weaponId);
   if(!w?.ownedItem||!validRank(action.rank))return bad('Select a managed weapon and its actual proficiency.');
   replace({...pc,weapons:pc.weapons.map(x=>x.id===w.id?refreshOwnedWeapon(pc,w,action.rank):x)});message='Updated confirmed proficiency for '+w.name+'.';
 }else if(action.type==='trackAmmunition'){
   const w=pc.weapons.find(w=>w.id===action.weaponId),family=w&&weaponAmmunition(w.name);
   if(!w||!w.isRanged||!family)return bad('Unsupported ammunition family.');
   if(w.ownedItem&&!action.enabled)return bad('Managed ranged weapons always track ammunition.');
   replace({...pc,weapons:pc.weapons.map(x=>x.id===w.id?{...x,ammunition:action.enabled?family:undefined}:x)});message=action.enabled?'Ammunition tracking enabled.':'Legacy ammunition tracking disabled.';
 }else if(action.type==='stowWeapon'){
   const w=pc.weapons.find(w=>w.id===action.weaponId);
   if(!w||!canStowWeapon(w)||!w.ownedItem)return bad('Only managed mundane weapons can be stowed; review runes first.');
   replace(withItems({...pc,weapons:pc.weapons.filter(x=>x.id!==w.id)},[...items,w.ownedItem]));message='Stowed '+w.name+'.';
 }else if(action.type==='recordShieldRepair'){
   const shield=pc.shield&&repairShieldHp(pc.shield,action.hpRestored);
   if(!shield)return bad('Repair needs a damaged, non-destroyed shield and positive whole HP restored.');
   replace({...pc,shield});message='Recorded resolved Repair; shield HP '+shield.currentHp+'/'+shield.maxHp+'.';
 }else if(action.type==='etchMinorReinforcing'){
   const rune=items.find(i=>i.id===action.itemId),r=rune&&inventoryRecord(rune);
   if(!rune||r?.n.toLowerCase()!=='reinforcing rune (minor)'||r.l!==4||rune.location!=='carried'||rune.containerId||rune.review||rune.itemCondition||rune.quantity<1)return bad('An owned, unpacked minor reinforcing rune is required.');
   const shield=pc.shield&&applyMinorReinforcingRune(pc.shield);
   if(!shield)return bad('Requires a managed, non-destroyed shield without this rune that benefits from it.');
   const remaining=items.flatMap(i=>i.id!==rune.id?[i]:i.quantity>1?[{...i,quantity:i.quantity-1,gpValue:i.gpValue===undefined?undefined:i.gpValue*(i.quantity-1)/i.quantity}]:[]);
   // The GM has resolved Craft/transfer time and any other costs before recording this.
   replace(withItems({...pc,shield:{...shield,ownedItem:{...shield.ownedItem,gpValue:(shield.ownedItem.gpValue??0)+(rune.gpValue!==undefined?rune.gpValue/rune.quantity:r.priceGp??0)}}},remaining));
   message='Recorded minor reinforcing rune etching; one owned rune consumed.';
 }else if(action.type==='stowShield'){
   if(!pc.shield?.ownedItem)return bad('Legacy shield requires review before removing.');
   replace(withItems({...pc,shield:undefined},[...items,{...pc.shield.ownedItem,shieldHp:pc.shield.currentHp}]));message='Stowed shield.';
 }else{
   const item=items.find(i=>i.id===action.itemId);
   if(!item)return bad('Item not found.');
   if(action.type==='wearToolkit'){
     if(!itemToolkit(item)||item.review||item.location!=='carried'||item.containerId||item.itemCondition||item.quantity!==1)return bad('Wear a reviewed, unpacked, intact individual toolkit.');
     replace(withItems(pc,items.map(i=>i.id===item.id?{...i,wornToolkit:action.worn}:i)));message=action.worn?'Toolkit worn and ready.':'Toolkit no longer worn.';
   }else if(action.type==='discardDestroyed'){
     if(item.itemCondition!=='destroyed')return bad('Only destroyed items may be discarded here.');
     replace(withItems({...pc,daily:withoutMagicUse(pc.daily,item.id)},items.filter(i=>i.id!==item.id)));message='Destroyed item discarded; no resale value.';
   }else if(action.type==='confirmWandRepair'){
     if(item.itemCondition!=='broken'||!wandRank(item))return bad('Only a broken generic wand can be restored through this record.');
     replace(withItems(pc,items.map(i=>i.id===item.id?{...i,itemCondition:undefined}:i)));message='Repair recorded after GM adjudication; daily casts and overcharge history unchanged.';
   }else if(action.type==='invest'){
     const next=changeInvestment(pc,item,action.invest);if(!next)return bad('Item cannot be invested or daily investment limit reached.');
     replace({...pc,daily:next});message=action.invest?'Investment recorded; review item effects manually.':'Investment removed; daily slot remains spent.';
   }else if(action.type==='bindWand'){
     if(item.quantity!==1||item.wandSpell||item.itemCondition||item.review||!validWandSpell(item,action.spell))return bad('Select a single unbound generic wand and a published spell of an eligible rank.');
     replace(withItems(pc,items.map(i=>i.id===item.id?{...i,wandSpell:validWandSpell(item,action.spell)!.n}:i)));message='Bound spell identity recorded; GM confirms this is the spell actually contained in the wand.';
   }else if(action.type==='wandCast'){
     const result=recordWandCast(pc,item,action.overcharge,action.flatRoll);if(!result)return bad('Wand unavailable, spell unbound, incompatible tradition, or invalid daily use.');
     replace(withItems({...pc,daily:result.daily},items.map(i=>i.id===item.id?result.item:i)));message=result.message;
   }else if(action.type==='manualActivation'){
     const next=recordManualActivation(pc,item,action.key,action.limit);if(!next)return bad('Activation unavailable, not invested, or daily frequency reached.');
     replace({...pc,daily:next});message='Manual activation recorded; apply its actual effect separately.';
   }else if(action.type==='wearContainer'){
     if(!isOrdinaryBackpack(item)||item.location!=='carried'||item.review)return bad('Select a carried ordinary backpack.');
     if(action.worn&&items.some(i=>i.id!==item.id&&i.wornContainer))return bad('Remove the other worn backpack first.');
     replace(withItems(pc,items.map(i=>i.id===item.id?{...i,wornContainer:action.worn}:i)));message=action.worn?'Backpack worn.':'Backpack no longer worn.';
   }else if(action.type==='packContainer'){
     if(item.review||item.location!=='carried'||inventoryRecord(item)?.type==='backpack'||inventoryRecord(item)?.t.includes('extradimensional'))return bad('Only reviewed carried non-container items may be packed.');
     const parent=items.find(i=>i.id===action.containerId);
     if(action.containerId&&(!parent||parent.id===item.id||parent.location!=='carried'||!isOrdinaryBackpack(parent)||parent.containerId))return bad('Select an ordinary carried backpack.');
     const packed=items.map(i=>i.id===item.id?{...i,containerId:action.containerId??undefined,wornToolkit:false}:i);
     if(parent){const load=containerLoad(packed,parent.id);if(load===undefined||load>40)return bad('Backpack exceeds 4 Bulk or contents are unresolved.');}
     replace(withItems(pc,packed));message=parent?'Packed '+item.name+' into '+parent.name+'.':'Unpacked '+item.name+'.';
   }else if(item.containerId&&action.type!=='split')return bad('Unpack the item first.');
   else if(items.some(i=>i.containerId===item.id)&&action.type!=='split')return bad('Empty the container before moving, transferring or depositing it.');
   else if(action.type==='split'){
     if(item.review||item.wandSpell||item.itemCondition||!Number.isSafeInteger(action.quantity)||action.quantity<1||action.quantity>=item.quantity||!action.newId||exists(action.newId))return bad('Invalid stack split.');
     const splitValue=item.gpValue===undefined?undefined:money(item.gpValue*action.quantity/item.quantity);
     const remainingValue=item.gpValue===undefined||splitValue===undefined?undefined:money(item.gpValue-splitValue);
     replace(withItems(pc,[...items.map(i=>i.id===item.id?{...i,quantity:i.quantity-action.quantity,gpValue:remainingValue}:i),{...item,id:action.newId,quantity:action.quantity,gpValue:splitValue,wornToolkit:false}]));message='Split '+action.quantity+' × '+item.name+'.';
   }else if(action.type==='adoptArmor'){
     if(!item.review||pc.equippedArmor||!armorStats(item)||item.quantity!==1||!validRank(action.rank)||pc.armorPotency||pc.armorResilient)return bad('Select the currently worn mundane legacy armor and its actual proficiency; existing rune ownership must be reviewed first.');
     const contribution=armorContribution(pc,item,action.rank)!;
     if(pc.ac!==10+contribution.ac)return bad('Existing AC does not match the selected armor and rank; review manually rather than overwriting bonuses.');
     replace(withItems({...pc,equippedArmor:{item:{...item,review:false},proficiencyRank:action.rank}},items.filter(i=>i.id!==item.id)));message='Linked current armor; existing AC unchanged.';
   }else if(action.type==='equipWeapon'||action.type==='equipShield'||action.type==='equipArmor'){
     if(item.review||item.itemCondition||item.containerId||item.location!=='carried'||item.quantity!==1)return bad('Equip a reviewed, carried single item. Split stacks before equipping.');
     const remainder=items.filter(i=>i.id!==item.id);
     if(action.type==='equipWeapon'){
       const weapon=buildOwnedWeapon(pc,item,action.rank);
       if(!weapon)return bad('Unsupported or magical weapon; review before equipping.');
       replace(withItems({...pc,weapons:[...pc.weapons,weapon]},remainder));message='Added '+item.name+' to combat loadout.';
     }else if(action.type==='equipShield'){
       if(pc.shield)return bad('Stow current shield first; legacy shield requires review.');
       const shield=buildOwnedShield(item);if(!shield)return bad('Unsupported shield; ordinary shields and minor sturdy shields are supported.');
       replace(withItems({...pc,shield},remainder));message='Equipped '+item.name+'.';
     }else{
       if(pc.armorPotency||pc.armorResilient)return bad('Transfer existing armor runes before changing armor.');
       const current=pc.equippedArmor;
       if(!current)return bad('Link currently worn armor before swapping; unarmored baseline requires review.');
       const old=armorContribution(pc,current.item,current.proficiencyRank),next=armorContribution(pc,item,action.rank);
       if(!old||!next)return bad('Unsupported armor or proficiency.');
       const skills={...pc.skills};
       for(const key of ['acrobatics','stealth','thievery','athletics'] as const)if(skills[key])skills[key]={...skills[key],modifier:skills[key].modifier-old.check+next.check};
       replace(withItems({...pc,equippedArmor:{item,proficiencyRank:action.rank},ac:pc.ac-old.ac+next.ac,speedFt:Math.max(5,pc.speedFt-old.speed+next.speed),skills},[...remainder,current.item]));message='Equipped '+item.name+'; AC, Speed and armor skill modifiers updated.';
     }
   }else if(item.review)return bad('Legacy item is linked to existing statistics or needs ownership review.');
   else if(action.type==='move'){
     replace(withItems(pc,items.map(i=>i.id===item.id?{...i,location:action.location,wornContainer:false,wornToolkit:false}:i)));
     message='Moved '+item.name+' to '+action.location+'.';
   }else if(action.type==='transfer'){
     const target=roster.find(p=>p.id===action.toPcId);
     if(!target||target.id===pc.id)return bad('Choose another character.');
     const use=itemMagicUse(pc.daily,item);
     replace(withItems({...pc,daily:withoutMagicUse(pc.daily,item.id)},items.filter(i=>i.id!==item.id)));
     replace(withItems({...target,daily:setMagicUse(target.daily,item,use)},[...(target.inventory??[]),{...item,location:'carried',wornContainer:false,wornToolkit:false,storedMagicUse:undefined}]));
     message='Transferred '+item.name+' to '+target.name+'.';
   }else{
     if(item.itemCondition)return bad('Broken or destroyed equipment must be adjudicated before sale.');
     const record=inventoryRecord(item);
     const value=item.gpValue??(record?.priceGp===undefined?undefined:money(record.priceGp*item.quantity/Math.max(1,record.pricePer)));
     if(value===undefined||!Number.isFinite(value)||value<0)return bad('Unknown market value; review before depositing.');
     const vaultId='inventory:'+item.id;
     if(vault.some(v=>v.id===vaultId&&!v.sold))return bad('Item already in vault.');
     const entry:CampaignVaultItem={id:vaultId,name:label(item),gpValue:value,description:item.description??record?.d??'',originSession:item.originSession??campaign.completedSessions.length,inventoryItem:{...item,wornContainer:false,wornToolkit:false,storedMagicUse:itemMagicUse(pc.daily,item)}};
     vault=[...vault.filter(v=>v.id!==vaultId),entry];
     replace(withItems({...pc,daily:withoutMagicUse(pc.daily,item.id)},items.filter(i=>i.id!==item.id)));
     message='Deposited '+item.name+' in the party vault.';
   }
 }
 return {ok:true,campaign:{...campaign,roster,vaultItems:vault,treasuryGp:treasury},message};
}
