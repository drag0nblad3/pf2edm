import type {CampaignState,CampaignVaultItem,CharacterSheet,InventoryItemEntry,WeaponAttack} from '../types/pf2e';
import type {EquipmentRecord} from './equipmentCompendium';
import {ensureCharacterInventory,reconcileRenamedWeaponInventory} from './inventorySynthesis';
import {recordWandSpell,recordWornForm} from './inventoryPhysicalMutations';
import type {InventoryMutationResult} from './inventoryState';
import {HANDWRAPS_SOURCE_ID} from './rules/integration/handwrapsRunes';
import {ENERGY_RESISTANT_ELEMENTS,weaponPropertyRuneEntry} from './rules/integration/propertyRuneCatalog';
import {
 detectVaultArmorPropertyRunes,detectVaultFundamentalRunes,detectVaultPropertyRunes,detectVaultReinforcingRune,
 executeArmorPropertyRuneTransfer,executeFundamentalRuneTransfer,executePropertyRuneTransfer,executeShieldRuneTransfer,
 formatWeaponNameWithRunes,getWeaponPotencyTier,getWeaponStrikingTier,
 type ArmorPropertyRuneTransferRequest,type PropertyRuneTransferRequest,type RuneTransferRequest,type RuneTransferResult,type ShieldRuneTransferRequest,
} from './runeTransfer';

type Tier=0|1|2|3;
/** A runestone is spent on the item it is etched onto; nobody carries it for its magic. */
export const isLooseRune=(source:Pick<EquipmentRecord,'usage'|'t'>):boolean=>source.usage?.startsWith('etched-onto-')===true||source.t.includes('rune');

function withRunes(weapon:WeaponAttack,potency:Tier,striking:Tier,item:CampaignVaultItem):WeaponAttack{
 const base=item.material==='silver'?'Silver '+weapon.name:weapon.name;
 return {...weapon,name:formatWeaponNameWithRunes(base,potency,striking),potency,striking,
  attackBonus:weapon.attackBonus+potency-getWeaponPotencyTier(weapon),damageDice:weapon.damageDice+striking-getWeaponStrikingTier(weapon),
  propertyRunes:detectVaultPropertyRunes(item).map(weaponPropertyRuneEntry),
  ...(item.material&&weapon.damageSourceInventory?{damageSourceInventory:{...weapon.damageSourceInventory,materials:[item.material]}}:{})};
}
/** The item just added to a sheet, with the runes, material and form its vault row records. */
export function claimedCondition(before:CharacterSheet,added:CharacterSheet,item:CampaignVaultItem):InventoryMutationResult{
 const known=new Set(ensureCharacterInventory(before).map(i=>i.id)),fresh=ensureCharacterInventory(added).filter(i=>!known.has(i.id)&&i.equipmentSourceId===item.equipmentSourceId);
 const entry=fresh.length===1?fresh[0]:undefined,runes=detectVaultFundamentalRunes(item),tier=(kind:string):Tier=>runes.find(r=>r.kind===kind)?.tier??0;
 const recorded=item.fundamentalRunes!==undefined||item.propertyRunes!==undefined;
 if(item.madeFor){
  if(!entry)return {ok:false,reason:'The claimed item could not be identified.'};
  const spell=recordWandSpell(added,entry.id,item.madeFor);
  return spell.ok?spell:recordWornForm(added,entry.id,item.madeFor);
 }
 if(!runes.length&&!recorded&&!item.material)return {ok:true,sheet:added};
 const change=(next:Partial<InventoryItemEntry>):InventoryMutationResult=>({ok:true,sheet:{...added,inventory:ensureCharacterInventory(added).map(i=>i.id===entry!.id?{...i,...next}:i)}});
 const weapon=entry?.linkedWeaponId?added.weapons.find(w=>w.id===entry.linkedWeaponId):undefined;
 // A specific magic weapon nobody has altered already has its own runes.
 if(weapon&&!recorded&&getWeaponPotencyTier(weapon))return {ok:true,sheet:added};
 if(weapon)return {ok:true,sheet:reconcileRenamedWeaponInventory(added,added.weapons.map(w=>w.id===weapon.id?withRunes(w,tier('weapon_potency'),tier('weapon_striking'),item):w))};
 if(entry?.equipmentSourceId===HANDWRAPS_SOURCE_ID)return change({weaponRunes:{potency:tier('weapon_potency'),striking:tier('weapon_striking'),property:detectVaultPropertyRunes(item).map(r=>r.name)}});
 // A suit whose own runes are untouched already carries them.
 if(entry?.category==='armor'&&entry.armorRunes&&!recorded)return {ok:true,sheet:added};
 if(entry?.category==='armor'&&entry.armorRunes)return change({armorRunes:{potency:tier('armor_potency'),resilient:tier('armor_resilient'),property:detectVaultArmorPropertyRunes(item).map(r=>r.token??r.key)}});
 return {ok:false,reason:item.name+' has no combat profile this hero can use yet. Its runes can still be moved to other gear.'};
}

export type AnyRuneTransferRequest=
 |{family:'fundamental';request:RuneTransferRequest}
 |{family:'property';request:PropertyRuneTransferRequest}
 |{family:'armor-property';request:ArmorPropertyRuneTransferRequest}
 |{family:'shield';request:ShieldRuneTransferRequest};
export function executeAnyRuneTransfer(campaign:CampaignState,r:AnyRuneTransferRequest):RuneTransferResult{
 switch(r.family){
  case 'fundamental':return executeFundamentalRuneTransfer(campaign,r.request);
  case 'property':return executePropertyRuneTransfer(campaign,r.request);
  case 'armor-property':return executeArmorPropertyRuneTransfer(campaign,r.request);
  case 'shield':return executeShieldRuneTransfer(campaign,r.request);
 }
}
export interface EtchingOption {key:string;label:string;costGp:number;transfer:AnyRuneTransferRequest}
/** Everywhere the party can etch a property or reinforcing rune from this vault
 * item. Each choice is one the transfer itself accepts. */
export function etchingOptions(campaign:CampaignState,item:CampaignVaultItem):EtchingOption[]{
 const party=campaign.roster.filter(pc=>campaign.activePartyIds.includes(pc.id)),weaponRunes=detectVaultPropertyRunes(item),armorRunes=detectVaultArmorPropertyRunes(item);
 const candidates=party.flatMap(pc=>{
  const wraps=(pc.inventory??[]).filter(i=>i.equipmentSourceId===HANDWRAPS_SOURCE_ID);
  return [
   ...weaponRunes.flatMap(rune=>[
    ...pc.weapons.map(w=>({name:`${rune.name}: ${pc.name}, ${w.name}`,transfer:{family:'property',request:{mode:'vault_to_weapon',vaultItemId:item.id,runeKey:rune.key,targetPcId:pc.id,targetWeaponId:w.id}} as const})),
    ...wraps.map(i=>({name:`${rune.name}: ${pc.name}, ${i.name}`,transfer:{family:'property',request:{mode:'vault_to_handwraps',vaultItemId:item.id,runeKey:rune.key,targetPcId:pc.id,targetItemId:i.id}} as const})),
   ]),
   ...armorRunes.flatMap(rune=>(rune.requiresElement&&!rune.element?ENERGY_RESISTANT_ELEMENTS:[rune.element]).map(element=>({name:`${rune.name}${element?' ('+element+')':''}: ${pc.name}, armor`,
    transfer:{family:'armor-property',request:{mode:'vault_to_armor',vaultItemId:item.id,runeKey:rune.key,...(element?{element}:{}),targetPcId:pc.id}} as const}))),
   ...(detectVaultReinforcingRune(item)?[{name:`${pc.name}, ${pc.shield?.name??'shield'}`,transfer:{family:'shield',request:{mode:'vault_to_shield',vaultItemId:item.id,targetPcId:pc.id}} as const}]:[]),
  ];
 });
 return candidates.flatMap(({name,transfer})=>{
  const result=executeAnyRuneTransfer(campaign,transfer);
  return result.ok?[{key:JSON.stringify(transfer.request),label:name,costGp:result.costGp??0,transfer}]:[];
 });
}
/** Whether this vault item carries a rune that {@link etchingOptions} moves. */
export const carriesPropertyRune=(item:CampaignVaultItem):boolean=>detectVaultPropertyRunes(item).length+detectVaultArmorPropertyRunes(item).length>0||!!detectVaultReinforcingRune(item);
