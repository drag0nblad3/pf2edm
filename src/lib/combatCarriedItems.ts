import {esotericaScrolls} from './rules/spellcasting/scrollCasting';
import {reviewedInfusedFood} from './rules/integration/timedConsumableEffects';
import {publishedFreeHandWeapon,publishedHandFan,publishedModularWeapon,ownedModularWeapon,modularPhysicalDamageTypes,type ModularDamageType} from './weaponEquipmentFacts';
import {heldProduceLinks} from './rules/integration/freshProduceStock';
import {wornLoreItemSource} from './rules/imports/wornLoreModifiers';
import {wornUseSource} from './rules/integration/wornUses';
import {wornReactionSource} from './rules/integration/reactionItems';
import {wornPassiveSource} from './rules/integration/wornResistanceEquipment';
import {wornHandwrapsSource,type HandwrapsRuneProfile} from './rules/integration/handwrapsRunes';
import {activeAffixedMarker,isAffixedMarker} from './rules/integration/affixedWeaponActivation';
import {ARMOR_HOST,temporaryTalismanStock,affixedTalismanForArmor,affixedTalismanForWeapon} from './rules/integration/talismanAffix';
import {armorSpellheart,weaponSpellheart} from './rules/effects/spellhearts';
import {isAffixed} from './rules/integration/talismanStock';
import {activeArmorTalismanMarker,isArmorTalismanMarker} from './rules/integration/affixedArmorActivation';
import {lookupEquipment} from './equipmentCompendium';
import {isReviewedTemporaryTincture} from './rules/integration/tinctureStock';
import {projectFamiliarGear,deliveryIssue,loanLinks,lyingAt} from './familiarGear';
import {resonantStone,wayfinderInterference} from './aeonStoneSockets';
import {lightHandCount} from './rules/integration/illumination';
import {ownedArmorInnovation} from './rules/integration/inventorArmorInnovation';
import {projectWeaponInnovation,type WeaponInnovation} from './rules/integration/inventorInnovation';
import {pincerAuthority,pincerCheckpointIssue} from './rules/integration/commanderTacticAuthority';
import {apparitionAuthority,apparitionStateIssue,type ApparitionAuthority} from './rules/integration/animistAttunementAuthority';
import {projectArcaneBondItem,type ArcaneBondItem} from './rules/spellcasting/wizardArcaneBond';
import {projectCommanderBanner,type CommanderBanner} from './rules/integration/commanderBanner';
import {stagedEquipmentProfile,actorVerifiedArmorClassBasis} from './rules/integration/stagedEquipmentModifiers';
import {verifiedWornArmorClassBasis} from './inventoryArmor';
import type {ArmorClassBasis} from './rules/resolution/armorClass';
import {nativeArmorCheckProfile,type ArmorCheckProfile} from './armorCheckRules';
import type { CharacterSheet, Combatant, InventoryItemEntry, ConsumableItem } from '../types/pf2e';
import { combatBulkBasis,liveCombatBulk,INVENTORY_BULK_SOURCE,type CombatBulkBasis } from './inventoryEncumbrance';
import {retrievalBelt,ordinaryItemDrawable,packedDrinkItem,ownedDrinkStack,ownsPackRat,containerRule,containerCapacityIssue} from './inventoryContainers';
import {advancedAlchemyConsumables} from './alchemistClass';
import { ensureCharacterInventory } from './inventorySynthesis';
import {projectCombatToolkit,projectCrystals} from './rules/integration/combatToolkits';
import {carriedForUse,usedInHand,wieldedForUse} from './rules/effects/usedItems';
import {itemSpellActivations} from './rules/spellcasting/itemSpellActivation';
import {wandInscription} from './rules/spellcasting/scrollCasting';
import {ordinaryStaffSource} from './rules/spellcasting/staffEquipment';
import {footprintCells} from './rules/combat/gridGeometry';
import { availableHands,interactHands, occupiedItemHands, scrollSharesImplementHand, weaponHands, weaponGripTraits } from './playerEquipmentRules';
export interface CombatCarriedItem {/** The weapon itself, when wielding it is how its spell is cast. */wieldedWeaponId?:string;wornFreeHandWeaponId?:string;equipmentSourceId?:string;freshProduce?:true;wornLoreSourceId?:string;affixedToWeaponId?:string;/** On the armor its owner wears. */affixedToArmor?:true;affixedSourceId?:string;wornUseSourceId?:string;/** Stored in an invested retrieval belt. */inRetrievalBelt?:true;/** A worn item whose reaction is offered when its trigger happens. */reactionSourceId?:string;wornPassiveSourceId?:string;wornPassiveMadeFor?:string;wornPassiveResonant?:true;handwrapsRunes?:HandwrapsRuneProfile;borrowed?:true;deliveryGear?:true;valetEligible?:true;lightDose?:true;id:string;name:string;hands:1|2;drawAllowed:boolean;initialContainerId?:string;consumableId?:string;packedDoseStack?:true;preparedDoseQuantity?:number;/** A temporary scroll from Scroll Esoterica: never a possession to settle. */dailyScroll?:true;quickHealingDose?:true;toolkit?:import('./rules/integration/combatToolkits').CombatToolkitFacts;spellActivation?:{equipmentId:string;/** The cantrip on every card of this deck. */madeFor?:string};/** Its activation needs it in hand, so it is drawn and stowed like any held item. */usedInHand?:true;staffSourceId?:string;fanSourceId?:string;/** A wand and the spell in it. */wand?:{equipmentSourceId:string;sourceId:string;name:string;rank:number}}
/** Worn, inked or strapped on: never in a hand, so never drawn, stowed or dropped. */
const onTheBody=(i:CombatCarriedItem):boolean=>!!(i.toolkit?.worn||i.wornFreeHandWeaponId||i.wornPassiveSourceId||i.reactionSourceId||i.wornLoreSourceId||i.handwrapsRunes||!i.usedInHand&&(i.spellActivation||i.wornUseSourceId));
/** Temporary healing doses are created in combat, never acquired from inventory.
 * Their links are derived from the live transient stock and removed on expiry. */
export function quickHealingDoseLink(item:ConsumableItem):CombatCarriedItem|undefined{
 if(!item.infused||!item.quickAlchemyExpiry||!['start-next-turn','end-next-turn','end-turn'].includes(item.quickAlchemyExpiry)||!(item.category==='elixir'&&item.healFormula&&item.id.startsWith('quick-alchemy-')||isReviewedTemporaryTincture(item)||reviewedInfusedFood(item)&&item.id.startsWith('quick-alchemy-'))||item.quantity!==1||!Number.isSafeInteger(item.usedThisSession)||item.usedThisSession<0||item.usedThisSession>1||!Number.isSafeInteger(item.quickAlchemyRound) )return;
 return {id:'quick-dose:'+item.id,name:item.name,hands:1,drawAllowed:true,consumableId:item.id,quickHealingDose:true};
}
export function attachQuickHealingDose(actor:Combatant,item:ConsumableItem):Combatant{
 const link=quickHealingDoseLink(item);
 if(!link)return actor;
 if(!actor.heldWeaponHands||availableHands(actor)<1||actor.carriedItems?.some(i=>i.id===link.id))throw Error('Quick Alchemy healing dose needs an explicit free hand');
 const own=actor.carriedItems??[],carriedItems=[...own.filter(i=>!i.borrowed),link,...own.filter(i=>i.borrowed)],heldItemHands={...actor.heldItemHands,[link.id]:1};
 return {...actor,carriedItems,heldItemHands,freeHands:availableHands({...actor,heldItemHands})};
}
/** Synchronize ephemeral produce with the ordinary physical hand inventory. */
export function reconcileFreshProduceLinks(actor:Combatant):Combatant{
 const links=heldProduceLinks(actor),old=(actor.carriedItems??[]).filter(i=>i.freshProduce),ids=new Set(links.map(i=>i.id));
 if(!links.length&&!old.length)return actor;
 const carriedItems=[...(actor.carriedItems??[]).filter(i=>!i.freshProduce),...links],heldItemHands={...actor.heldItemHands};
 for(const item of old)if(!ids.has(item.id))delete heldItemHands[item.id];
 for(const item of links)heldItemHands[item.id]=1;
 return {...actor,carriedItems,heldItemHands,freeHands:availableHands({...actor,heldItemHands})};
}
export function removeExpiredQuickHealingLinks(actor:Combatant):Combatant{
 const expired=(actor.carriedItems??[]).filter(i=>i.quickHealingDose&&!actor.consumables?.some(c=>c.id===i.consumableId));
 if(!expired.length)return actor;
 const ids=new Set(expired.map(i=>i.id)),heldItemHands={...actor.heldItemHands};
 for(const id of ids)delete heldItemHands[id];
 return {...actor,carriedItems:actor.carriedItems!.filter(i=>!ids.has(i.id)),heldItemHands,freeHands:availableHands({...actor,heldItemHands})};
}
/** One held dose per unpacked owned stack. Draw selects one interchangeable
 * unit; the remaining units stay stowed. A packed stack retains its original
 * container when a single dose is held, consumed, or returned. */
function drinkDoseDrawable(pc:CharacterSheet,i:InventoryItemEntry){
 return i.hands===1&&(!i.containerId||packedDrinkItem(i))&&ownedDrinkStack(pc,i);
}
const inBelt=(items:readonly InventoryItemEntry[],id:string|undefined)=>!!id&&retrievalBelt(items.find(c=>c.id===id));
export function ordinaryCombatItems(pc:CharacterSheet):CombatCarriedItem[]{
 const inventory=ensureCharacterInventory(pc);
 const packedDrinkAccessible=(i:InventoryItemEntry)=>{
  if(!i.containerId)return true;
  const containers=inventory.filter(c=>c.id===i.containerId),parent=containers[0];
  return containers.length===1&&parent.carryState!=='dropped'&&!parent.containerId&&!!containerRule(parent)&&!containerCapacityIssue(inventory.map(x=>x.id===i.id?{...x,carryState:'stowed' as const}:x),parent.id,ownsPackRat(pc));
 };
 const drawable=(i:InventoryItemEntry)=>ordinaryItemDrawable(i)||drinkDoseDrawable(pc,i)&&packedDrinkAccessible(i);
 const physical:CombatCarriedItem[]=inventory.filter(i=>!isAffixed(i)&&!i.linkedWeaponId&&!i.linkedShield&&i.quantity>0&&(i.carryState==='held'||i.carryState==='stowed'&&drawable(i))).map(i=>({id:i.id,name:i.name,hands:i.hands===2?2:1,drawAllowed:drawable(i),...(i.containerId?{initialContainerId:i.containerId,...(inBelt(inventory,i.containerId)?{inRetrievalBelt:true as const}:{})}:{}),...(i.linkedConsumableId?{consumableId:i.linkedConsumableId}:{}),...(i.containerId&&drinkDoseDrawable(pc,i)&&packedDrinkAccessible(i)&&(i.quantity>1||i.carryState==='held')?{packedDoseStack:true as const}:{})}));
 for(const item of inventory){const w=pc.weapons.find(w=>w.id===item.linkedWeaponId);
  if(w&&publishedFreeHandWeapon(w)&&item.quantity===1&&(item.carryState==='held'||item.carryState==='worn')&&!item.containerId)
   physical.push({id:item.id,name:item.name,hands:1,drawAllowed:false,wornFreeHandWeaponId:w.id});
 }
 for(const weapon of pc.weapons){const dose=affixedTalismanForWeapon(pc,weapon.id);if(dose)physical.push({id:dose.item.id,name:dose.stock.name,hands:1,drawAllowed:false,consumableId:dose.stock.id,affixedToWeaponId:weapon.id,affixedSourceId:dose.stock.equipmentSourceId});}
 const armorDose=affixedTalismanForArmor(pc);
 if(armorDose)physical.push({id:armorDose.item.id,name:armorDose.stock.name,hands:1,drawAllowed:false,consumableId:armorDose.stock.id,affixedToArmor:true,affixedSourceId:armorDose.stock.equipmentSourceId});
 for(const {stock,host} of temporaryTalismanStock(pc))physical.push({id:'prepared-'+stock.id,name:stock.name,hands:1,drawAllowed:false,consumableId:stock.id,...(host===ARMOR_HOST?{affixedToArmor:true as const}:{affixedToWeaponId:host}),affixedSourceId:stock.equipmentSourceId});
 for(const heart of [armorSpellheart(inventory),...pc.weapons.map(w=>weaponSpellheart(inventory,w.id))]){
  if(!heart)continue;
  const casts=itemSpellActivations(heart.equipmentSourceId).find(use=>use.recipient!=='utility');
  physical.push({id:heart.id,name:heart.name,hands:1,drawAllowed:false,affixedSourceId:heart.equipmentSourceId,...(heart.affixedToWeaponId?{affixedToWeaponId:heart.affixedToWeaponId}:{affixedToArmor:true as const}),...(casts?{spellActivation:{equipmentId:casts.equipmentId}}:{})});
 }
 for(const link of physical){const item=inventory.find(i=>i.id===link.id),staff=item&&ordinaryStaffSource(item);if(staff)link.staffSourceId=staff.id;
  const wand=item?.quantity===1&&link.hands===1?wandInscription(item):undefined;if(wand)link.wand=wand;
  const source=item?.equipmentSourceId&&lookupEquipment(item.equipmentSourceId);
  if(source&&source.type==='equipment'&&source.id==='equipment:6cyw0yK91cNsbvSK'&&source.usage==='held-in-one-hand'&&link.hands===1&&item?.quantity===1&&item.name===source.n)link.equipmentSourceId=source.id;
  if(source&&source.type==='equipment'&&publishedHandFan(source.id)&&link.hands===1&&item?.name===source.n)link.fanSourceId=source.id;
 }
 projectFamiliarGear(pc,inventory,physical);
 // Worn kits remain worn; held/stowed kits use the ordinary equipment link.
 for(const item of inventory){
  const toolkit=projectCombatToolkit(pc,item);
  if(!toolkit)continue;
  const existing=physical.find(i=>i.id===item.id);
  if(existing)existing.toolkit=toolkit;
  else if(toolkit.worn)physical.push({id:item.id,name:item.name,hands:1,drawAllowed:false,toolkit});
 }
 const crystals=projectCrystals(pc,inventory);
 if(crystals)physical.push({id:'healing-crystals',name:'Healing crystals',hands:1,drawAllowed:false,toolkit:crystals});
 // A worn item with a reviewed spell activation carries that authority into
 // the encounter, but only while invested when its source requires it.
 for(const item of inventory){
  const review=itemSpellActivations(item.equipmentSourceId).find(use=>use.recipient!=='utility');
  if(!review||review.resonant&&resonantStone(inventory)?.id!==item.id||wayfinderInterference(inventory,item.id)||item.quantity!==1||review.mode==='spellheart'||!carriedForUse(item,review.usage)||review.invested&&!item.invested||!!item.linkedWeaponId!==(wieldedForUse(review.usage)==='weapon')||!!item.linkedShield!==(wieldedForUse(review.usage)==='shield'))continue;
  const existing=physical.find(i=>i.id===item.id);
  if(existing)Object.assign(existing,{spellActivation:{equipmentId:review.equipmentId,...(review.card&&item.madeFor?{madeFor:item.madeFor}:{})}},usedInHand(review.usage)?{usedInHand:true}:{});
  else if(!usedInHand(review.usage))physical.push({id:item.id,name:item.name,hands:1,drawAllowed:false,spellActivation:{equipmentId:review.equipmentId},...(item.linkedWeaponId?{wieldedWeaponId:item.linkedWeaponId}:{})});
 }
 for(const item of inventory){const source=wornPassiveSource(item,inventory);if(source&&inventory.filter(i=>i.id===item.id).length===1){const facts={wornPassiveSourceId:source.id,...(source.madeFor?{wornPassiveMadeFor:source.madeFor}:{}),...(source.resonant?{wornPassiveResonant:true as const}:{})};const existing=physical.find(i=>i.id===item.id);if(existing)Object.assign(existing,facts);else physical.push({id:item.id,name:item.name,hands:1,drawAllowed:false,...facts});}}
 for(const item of inventory){const use=wornUseSource(item);if(use&&inventory.filter(i=>i.id===item.id).length===1){const existing=physical.find(i=>i.id===item.id);if(existing)Object.assign(existing,{wornUseSourceId:use.sourceId},use.inHand?{usedInHand:true}:{});else if(!use.inHand)physical.push({id:item.id,name:item.name,hands:1,drawAllowed:false,wornUseSourceId:use.sourceId});}}
 for(const item of inventory){const source=wornReactionSource(item),existing=physical.find(i=>i.id===item.id);if(source&&existing)existing.reactionSourceId=source;else if(source)physical.push({id:item.id,name:item.name,hands:1,drawAllowed:false,reactionSourceId:source});}
 for(const item of inventory){const handwraps=wornHandwrapsSource(item,inventory);if(handwraps){const existing=physical.find(i=>i.id===item.id);if(existing)existing.handwrapsRunes=handwraps;else physical.push({id:item.id,name:item.name,hands:1,drawAllowed:false,handwrapsRunes:handwraps});}}
 // Lore equipment uses the same physical checkpoint as other immutable
 // worn benefits. Require the explicit invested inventory row, not synthesis
 // from a legacy display name.
 for(const item of pc.inventory??[]){
  const source=wornLoreItemSource(item,pc.inventory??[]);
  if(!source)continue;
  const existing=physical.find(i=>i.id===item.id);
  if(existing)existing.wornLoreSourceId=source;
  else physical.push({id:item.id,name:item.name,hands:1,drawAllowed:false,wornLoreSourceId:source});
 }
 // Daily prepared elixirs have encounter-start stock authority, but are
 // not permanent inventory entries. The existing daily settlement owns
 // their remaining quantity; carry settlement must not manufacture gear.
 const prepared=advancedAlchemyConsumables(pc);
 for(const item of prepared){
  const id='prepared-dose:'+item.id;
  if(!(item.category==='elixir'&&item.healFormula||reviewedInfusedFood(item))||!Number.isSafeInteger(item.quantity)||item.quantity<1||
     prepared.filter(x=>x.id===item.id).length!==1||pc.consumables.some(x=>x.id===item.id)||physical.some(x=>x.id===id||x.consumableId===item.id))continue;
  physical.push({id,name:item.name,hands:1,drawAllowed:true,consumableId:item.id,preparedDoseQuantity:item.quantity});
 }
 for(const item of esotericaScrolls(pc))physical.push({id:'prepared-scroll:'+item.id,name:item.name,hands:1,drawAllowed:true,consumableId:item.id,dailyScroll:true});
 return physical;
}
import {publishedNpcDoses,publishedNpcDoseStockValid} from './rules/integration/publishedNpcDoses';
export function changeOrdinaryHeldItem(actor:Combatant,itemId:string,draw:boolean){
 if(actor.masterCombatantId||actor.side!=='pc'&&!publishedNpcDoseStockValid(actor)||!actor.heldWeaponHands&&!publishedNpcDoseStockValid(actor))return null;
 const item=actor.carriedItems?.find(i=>i.id===itemId),held=actor.heldItemHands??{};
 if(!item||item.id.startsWith('battlefield-item:')||item.freshProduce||item.affixedSourceId||onTheBody(item)||draw===Object.prototype.hasOwnProperty.call(held,itemId)||draw&&(!item.drawAllowed||interactHands(actor)<item.hands&&!(scrollSharesImplementHand(actor,itemId)&&!Object.keys(held).some(id=>scrollSharesImplementHand(actor,id)))))return null;
 if(draw&&(actor.reservedDose==='gear:'+itemId||actor.gearLoans?.some(l=>l.item===itemId&&l.dose===undefined)))return null;
 const lying=draw&&!actor.unpackedItemIds?.includes(itemId)?lyingAt(item):undefined;
 if(lying&&!footprintCells(actor).some(p=>Math.max(Math.abs(p.x-lying.x),Math.abs(p.y-lying.y))<=1))return null;
 if(draw&&item.consumableId){
  if(actor.reservedDose===item.consumableId)return null;
  const stock=actor.consumables?.filter(c=>c.id===item.consumableId)??[],c=stock[0];
  if(stock.length!==1||item.quickHealingDose&&JSON.stringify(quickHealingDoseLink(c))!==JSON.stringify(item)||item.preparedDoseQuantity!==undefined&&(!c.infused||!!c.quickAlchemyExpiry||c.quantity!==item.preparedDoseQuantity||c.name!==item.name)||!Number.isSafeInteger(c.quantity)||!Number.isSafeInteger(c.usedThisSession)||c.usedThisSession<0||c.quantity-c.usedThisSession<1||item.initialContainerId&&!item.packedDoseStack&&c.quantity-c.usedThisSession!==1)return null;
 }
 const next={...held};
 if(draw)next[itemId]=item.hands;else delete next[itemId];
 const unpacked=draw&&item.initialContainerId?[...new Set([...(actor.unpackedItemIds??[]),item.id])].sort():!draw&&item.packedDoseStack?(actor.unpackedItemIds??[]).filter(id=>id!==item.id):actor.unpackedItemIds;
 return {heldItemHands:next,freeHands:actor.heldWeaponHands?availableHands({...actor,heldItemHands:next}):availableHands(actor)+(draw?-item.hands:item.hands),...(unpacked?{unpackedItemIds:unpacked}:{})};
}
export interface PackedEquipmentLink {/** Stored in an invested retrieval belt. */inRetrievalBelt?:true;itemId:string;weaponId?:string;shield?:true}
export function packedEquipmentLinks(pc:CharacterSheet):PackedEquipmentLink[]|undefined{
 const links=ensureCharacterInventory(pc).filter(i=>i.containerId&&i.carryState==='stowed'&&i.quantity===1&&(i.linkedWeaponId||i.linkedShield)).map(i=>({itemId:i.id,...(i.linkedWeaponId?{weaponId:i.linkedWeaponId}:{shield:true as const}),...(inBelt(ensureCharacterInventory(pc),i.containerId)?{inRetrievalBelt:true as const}:{})}));
 return links.length?links:undefined;
}
export function availableEncounterWeapons(pc:CharacterSheet){const dropped=new Set(pc.inventory?.filter(i=>i.carryState==='dropped').map(i=>i.linkedWeaponId));return pc.weapons.filter(w=>!dropped.has(w.id));}
export function availableEncounterShield(pc:CharacterSheet){return pc.inventory?.some(i=>i.linkedShield&&i.carryState==='dropped')?undefined:pc.shield;}
export function reconcilePackedEquipment(actor:Combatant):Combatant{
 const retrieved=actor.packedEquipmentLinks?.filter(i=>i.weaponId?!!actor.heldWeaponHands?.[i.weaponId]:i.shield&&actor.shieldHeld).map(i=>i.itemId)??[];
 if(!retrieved.some(id=>!actor.unpackedItemIds?.includes(id)))return actor;
 return {...actor,unpackedItemIds:[...new Set([...(actor.unpackedItemIds??[]),...retrieved])].sort()};
}
export type CarriedItemAuthority=ReadonlyMap<string,{items:readonly CombatCarriedItem[];bulk?:CombatBulkBasis;armorCheck?:ArmorCheckProfile;armorClassBasis?:ArmorClassBasis;links?:PackedEquipmentLink[];droppedWeapons?:string[];droppedShield?:boolean;arcaneBondItem?:ArcaneBondItem|null;commanderBanner?:CommanderBanner;apparitions?:ApparitionAuthority;pincerSquad?:readonly string[];companionGrantSources?:readonly {id:string;sourceId:string}[];weaponInnovation?:WeaponInnovation;armorInnovationItemId?:string}>;
export function expectedCarriedItems(party:readonly CharacterSheet[]):CarriedItemAuthority{
 return new Map(party.map(p=>['comb-pc-'+p.id,{items:ordinaryCombatItems(p),weaponInnovation:projectWeaponInnovation(p),armorInnovationItemId:ownedArmorInnovation(p)?.id,apparitions:apparitionAuthority(p),pincerSquad:pincerAuthority(p),companionGrantSources:(p.companions??[]).flatMap(c=>c.companionGrantSourceId?[{id:'comb-comp-'+c.id,sourceId:c.companionGrantSourceId}]:[]),commanderBanner:projectCommanderBanner(p),arcaneBondItem:projectArcaneBondItem(p),bulk:combatBulkBasis(p),armorCheck:nativeArmorCheckProfile(p),armorClassBasis:verifiedWornArmorClassBasis(p),links:packedEquipmentLinks(p),droppedWeapons:p.weapons.filter(w=>!availableEncounterWeapons(p).some(x=>x.id===w.id)).map(w=>w.id),droppedShield:!!p.shield&&!availableEncounterShield(p)}]));
}
export function carriedItemCheckpointIssue(state:readonly Combatant[],authority:CarriedItemAuthority):string|undefined{
 for(const actor of state){
  const issue=deliveryIssue(actor,state);if(issue)return issue;
  if(actor.companionGrantSourceId!==undefined&&(!actor.masterCombatantId||!authority.get(actor.masterCombatantId)?.companionGrantSources?.some(c=>c.id===actor.id&&c.sourceId===actor.companionGrantSourceId)))return 'Companion grant differs from encounter-start character sheet.';
  if(actor.conditions.some(c=>isAffixedMarker(c)&&!activeAffixedMarker(actor,c)||isArmorTalismanMarker(c)&&!activeArmorTalismanMarker(actor,c)))return 'Affixed talisman effect lacks spent physical talisman authority.';
  const npc=actor.side==='enemy'&&actor.carriedItems?publishedNpcDoses(actor):undefined;
  if(npc&&!publishedNpcDoseStockValid(actor))return 'Published NPC consumable stock differs from its source.';
  const trusted=authority.get(actor.id)??(npc?{items:npc.carriedItems}:undefined),items=actor.carriedItems,held=actor.heldItemHands;
  if(JSON.stringify(actor.weaponInnovation)!==JSON.stringify(trusted?.weaponInnovation)||actor.daily?.unstableInnovationItemId!==undefined&&actor.daily.unstableInnovationItemId!==trusted?.weaponInnovation?.itemId&&actor.daily.unstableInnovationItemId!==trusted?.armorInnovationItemId)return 'Innovation differs from encounter-start physical item';
  const pincerIssue=pincerCheckpointIssue(state,actor,trusted?.pincerSquad,true);if(pincerIssue)return pincerIssue;
  const apparitionIssue=apparitionStateIssue(actor,trusted?.apparitions);if(apparitionIssue)return apparitionIssue;
  if(JSON.stringify(actor.commanderBanner)!==JSON.stringify(trusted?.commanderBanner))return 'Commander banner possession differs from encounter-start inventory.';
  if(JSON.stringify(actor.arcaneBondItem)!==JSON.stringify(trusted?.arcaneBondItem))return 'Arcane Bond item possession differs from encounter-start inventory.';
  const transient=(actor.consumables??[]).flatMap(c=>{const link=quickHealingDoseLink(c);return link?[link]:[];});
  if(new Set(transient.map(i=>i.id)).size!==transient.length||transient.some(i=>trusted?.items.some(x=>x.id===i.id||x.consumableId===i.consumableId)))return 'Duplicate temporary healing dose identity.';
  const expected=trusted?[...trusted.items,...transient,...loanLinks(state,actor.id),...heldProduceLinks(actor)]:undefined;
  if(JSON.stringify(actor.armorCheck)!==JSON.stringify(trusted?.armorCheck))return 'Armor check profile differs from encounter-start inventory.';
  // A fight saved before these two were kept has every other part.
  const {unarmoredRank:_unarmored,resilient:_resilient,...sameParts}=trusted?.armorClassBasis??{},saved=actor.armorClassBasis;
  if(saved!==undefined&&JSON.stringify(saved)!==JSON.stringify(trusted&&saved.unarmoredRank===undefined&&saved.resilient===undefined?sameParts:trusted?.armorClassBasis))return 'Armor Class basis differs from encounter-start inventory.';
  if(stagedEquipmentProfile(actor.conditions)&&(!trusted?.armorClassBasis||!actorVerifiedArmorClassBasis(actor)))return 'Active equipment AC cap requires the independently verified armor basis.';
  if(JSON.stringify(actor.combatBulkBasis)!==JSON.stringify(trusted?.bulk))return 'Combat Bulk basis differs from encounter-start inventory.';
  if(trusted?.bulk){
   const bulk=liveCombatBulk(actor,trusted.bulk);
   if(bulk){const grants=actor.conditions.filter(c=>c.name==='Encumbered'&&c.sourceId===INVENTORY_BULK_SOURCE);if(grants.length!==Number(bulk.isEncumbered)||grants.some(c=>c.applicationId!==trusted.bulk!.ownerId))return 'Combat Bulk condition differs from verified live stock.';}
   else if(actor.size===trusted.bulk.size&&actor.playerAttributes?.str===trusted.bulk.strength)return 'Combat Bulk stock evidence is invalid.';
  }
  if(JSON.stringify(actor.packedEquipmentLinks)!==JSON.stringify(trusted?.links))return 'Packed linked equipment differs from encounter-start inventory.';
  if(trusted?.droppedWeapons?.some(id=>actor.weapons.some(w=>w.id===id))||trusted?.droppedShield&&actor.shield)return 'Dropped equipment cannot be restored as carried equipment.';
  const unpacked=actor.unpackedItemIds??[];
  if(!Array.isArray(unpacked)||new Set(unpacked).size!==unpacked.length||unpacked.some(id=>!expected?.some(i=>i.id===id&&i.initialContainerId&&i.drawAllowed)&&!trusted?.links?.some(i=>i.itemId===id)))return 'Invalid unpacked equipment identity.';
  if(trusted?.links?.some(i=>(i.weaponId?actor.heldWeaponHands?.[i.weaponId]:actor.shieldHeld)&&!unpacked.includes(i.itemId)))return 'Held linked equipment is still marked packed.';
  if(expected?.some(i=>i.initialContainerId&&held?.[i.id]&&!unpacked.includes(i.id)))return 'Held equipment is still marked packed.';
  if(expected?.some(i=>i.packedDoseStack&&unpacked.includes(i.id)!==!!held?.[i.id]))return 'Packed dose retrieval differs from held hand state.';
  if(expected?.some(i=>{if(i.preparedDoseQuantity===undefined)return false;const stock=actor.consumables?.filter(c=>c.id===i.consumableId)??[],c=stock[0];return stock.length!==1||!c.infused||!!c.quickAlchemyExpiry||c.name!==i.name||c.quantity!==i.preparedDoseQuantity||!Number.isSafeInteger(c.usedThisSession)||c.usedThisSession<0||c.usedThisSession>c.quantity;}))return 'Prepared healing dose stock differs from encounter-start daily resources.';
  if(expected?.some(i=>i.consumableId&&held?.[i.id]&&exhaustedLinkedConsumable(actor,i.consumableId)))return 'Exhausted consumable occupies a hand.';
  if(items===undefined&&held===undefined){if(expected?.length)return 'Checkpoint lacks ordinary equipment ownership; restart or restore a compatible encounter.';continue;}
  if(!expected||actor.side!=='pc'&&!npc||actor.masterCombatantId||!Array.isArray(items)||JSON.stringify(items.filter(i=>!i.freshProduce))!==JSON.stringify(expected.filter(i=>!i.freshProduce))||JSON.stringify(items.filter(i=>i.freshProduce))!==JSON.stringify(expected.filter(i=>i.freshProduce))||items.some(i=>i.freshProduce&&held?.[i.id]!==1))return 'Ordinary equipment ownership differs from character sheet.';
  if(held!==undefined&&(!held||typeof held!=='object'||Array.isArray(held)||Object.entries(held).some(([id,h])=>!expected.some(i=>i.id===id&&i.hands===h&&!i.affixedSourceId&&!onTheBody(i)))))return 'Invalid ordinary held item.';
  const used=occupiedItemHands(actor)+Object.values(actor.heldWeaponHands??{}).reduce((n,h)=>n+h,0)+Number(!!actor.shieldHeld)+(actor.combatGrabHands??0)+lightHandCount(actor.conditions);
  if((Object.keys(held??{}).length||lightHandCount(actor.conditions))&&used>2)return 'Ordinary equipment exceeds available hands.';
 }
}

export interface OrdinaryCarrySettlement {itemId:string;held:boolean;hands:1|2;unpacked?:true}
export function ordinaryCarrySettlement(actor:Combatant):OrdinaryCarrySettlement[]|undefined{
 if(!actor.carriedItems)return;
 return actor.carriedItems.filter(i=>!i.affixedSourceId&&!i.borrowed&&i.preparedDoseQuantity===undefined&&!i.dailyScroll&&!i.quickHealingDose&&!i.freshProduce&&!onTheBody(i)).map(i=>({itemId:i.id,held:Object.prototype.hasOwnProperty.call(actor.heldItemHands??{},i.id),hands:i.hands,...(actor.unpackedItemIds?.includes(i.id)?{unpacked:true as const}:{})}));
}
/** Apply a validated settlement to currently owned items, preserving unrelated
 * inventory and quantities. Never reconstruct equipment from a combat payload. */
export function applyOrdinaryCarrySettlement(pc:CharacterSheet,changes:readonly OrdinaryCarrySettlement[]):CharacterSheet{
 const items=ensureCharacterInventory(pc),expected=ordinaryCombatItems(pc),byId=new Map(changes.map(c=>[c.itemId,c]));
 if(changes.length!==byId.size||changes.some(c=>!expected.some(i=>!i.affixedSourceId&&!onTheBody(i)&&i.id===c.itemId&&i.hands===c.hands&&(!c.unpacked||i.initialContainerId&&i.drawAllowed))||typeof c.held!=='boolean'))return pc;
 const inventory=items.map(i=>{
  const change=byId.get(i.id);
  if(!change)return i;
  const link=expected.find(x=>x.id===i.id);
  if(link?.packedDoseStack)return {...i,carryState:change.held?'held' as const:'stowed' as const,hands:change.hands,containerId:i.containerId};
  if(change.held=== (i.carryState==='held')&&!change.unpacked)return i;
  return {...i,carryState:change.held?'held' as const:'stowed' as const,hands:change.hands,containerId:undefined};
 });
 return {...pc,inventory};
}

export interface CombatCarrySettlement {
 ordinary:OrdinaryCarrySettlement[];
 weaponHands:Record<string,number>;
 shieldHeld:boolean;
 unpackedLinkedItemIds?:string[];
 /** Persistent physical weapon configurations, not temporary Strike choices. */
 weaponDamageModes?:Record<string,ModularDamageType>;
}
export function combatCarrySettlement(actor:Combatant):CombatCarrySettlement|undefined{
 const ordinary=ordinaryCarrySettlement(actor);
 if(!ordinary||!actor.heldWeaponHands)return;
 const unpackedLinkedItemIds=actor.packedEquipmentLinks?.filter(i=>actor.unpackedItemIds?.includes(i.itemId)).map(i=>i.itemId);
 const modes=Object.fromEntries(actor.weapons.filter(w=>ownedModularWeapon(actor,w)).map(w=>[w.id,w.damageType as ModularDamageType]));
 return {ordinary,weaponHands:{...actor.heldWeaponHands},shieldHeld:!!actor.shieldHeld,...(unpackedLinkedItemIds?.length?{unpackedLinkedItemIds}:{}),...(Object.keys(modes).length?{weaponDamageModes:modes}:{})};
}
/** Preserve the complete physical hand loadout, not just the ordinary items.
 * Only existing carried links may be edited; spell-created weapons and temporary
 * implement/stance hands are not inventory acquisitions. */
export function applyCombatCarrySettlement(pc:CharacterSheet,settlement:CombatCarrySettlement):CharacterSheet{
 const ordinary=applyOrdinaryCarrySettlement(pc,settlement.ordinary);
 if(ordinary===pc&&settlement.ordinary.length)return pc;
 const items=ensureCharacterInventory(ordinary),next:InventoryItemEntry[]=[];
 const unpacked=settlement.unpackedLinkedItemIds??[];
 if(new Set(unpacked).size!==unpacked.length||unpacked.some(id=>!packedEquipmentLinks(pc)?.some(i=>i.itemId===id)))return pc;
 for(const item of items){
  if(item.carryState==='dropped'){next.push(item);continue;}
  if(item.linkedWeaponId){
   const w=pc.weapons.find(w=>w.id===item.linkedWeaponId);
   if(!w){next.push(item);continue;}
   const held=settlement.weaponHands[w.id]??0,min=weaponHands(w),grip=weaponGripTraits(w);
   if(held!==0&&held!==min&&!(held===2&&min===1&&(grip.twoHand||grip.fatalAim)))return pc;
   if(!unpacked.includes(item.id)&&(held===0&&item.carryState!=='held'||held>0&&item.carryState==='held'&&item.hands===held)){next.push(item);continue;}
   next.push({...item,carryState:held?'held':'stowed',hands:held===2?2:held===1?1:item.hands,containerId:undefined});
  }else if(item.linkedShield){
   if(settlement.shieldHeld===(item.carryState==='held')&&!unpacked.includes(item.id))next.push(item);
   else next.push({...item,carryState:settlement.shieldHeld?'held':'stowed',hands:1,containerId:undefined});
  }else next.push(item);
 }
 if(next.filter(i=>i.carryState==='held').reduce((sum,i)=>sum+(i.hands??1),0)>2)return pc;
 const modes=settlement.weaponDamageModes??{};
 if(typeof modes!=='object'||Array.isArray(modes)||Object.entries(modes).some(([id,type])=>{
  const matches=ordinary.weapons.filter(w=>w.id===id);
  return matches.length!==1||!publishedModularWeapon(matches[0])||!modularPhysicalDamageTypes.includes(type)||items.filter(i=>i.linkedWeaponId===id&&i.equipmentSourceId===matches[0].equipmentSourceId&&i.quantity===1).length!==1;
 }))return pc;
 const weapons=Object.keys(modes).length?ordinary.weapons.map(w=>Object.hasOwn(modes,w.id)?{...w,damageType:modes[w.id]}:w):ordinary.weapons;
 return {...ordinary,inventory:next,weapons};
}

/** Seed retrieval only for a held dose with packed remainder at encounter entry. */
export function initialPackedDoseIds(items:readonly CombatCarriedItem[],held:Record<string,number>|undefined){
 const ids=items.filter(i=>i.packedDoseStack&&held?.[i.id]===i.hands).map(i=>i.id).sort();
 return ids.length?ids:undefined;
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
 const removed=new Set(exhausted.filter(i=>i.packedDoseStack).map(i=>i.id));
 return {...actor,heldItemHands,freeHands:availableHands({...actor,heldItemHands}),...(removed.size?{unpackedItemIds:(actor.unpackedItemIds??[]).filter(id=>!removed.has(id))}:{})};
}

/** Shared held single-use stock settlement. Source-owned bombs and other
 * single-use activations release the one drawn dose, not the entire stack. */
export function heldConsumableLink(actor:Combatant,item:ConsumableItem){
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[];
 const link=links.length===1?links[0]:undefined;
 return link&&link.hands===1&&actor.heldItemHands?.[link.id]===1&&(!link.initialContainerId||actor.unpackedItemIds?.includes(link.id))?link:undefined;
}
export function releaseHeldConsumable(actor:Combatant,item:ConsumableItem):Combatant{
 const link=heldConsumableLink(actor,item);
 if(!link)return actor;
 const heldItemHands={...actor.heldItemHands};delete heldItemHands[link.id];
 return {...actor,heldItemHands,freeHands:availableHands({...actor,heldItemHands}),...(link.packedDoseStack?{unpackedItemIds:(actor.unpackedItemIds??[]).filter(id=>id!==link.id)}:{})};
}
