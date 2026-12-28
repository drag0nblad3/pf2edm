import type {CharacterSheet,Combatant,ConsumableItem,DailyResources,InventoryItemEntry} from '../../../types/pf2e';
import {ensureCharacterInventory} from '../../inventorySynthesis';
import {accessibleInventoryItem,ownedToolkit} from '../../equipmentToolkits';
import {runicWeaponEligible} from '../../playerRules';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {lookupEquipment,searchEquipment} from '../../equipmentCompendium';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {spellheartFitsArmor,spellheartItem} from '../effects/spellhearts';
import {affixedTalismanStock,armorTalismanSource,isAffixed,talismanFits,weaponTalismanSource} from './talismanStock';

/** Shared exploration duration for an actual Affix a Talisman activity.
 * Removal remains its ordinary ten minutes; combat action payment is separate. */
export function talismanAffixSeconds(sheet:CharacterSheet,hostId:string|undefined){
 return hostId!==undefined&&(sheet.skills?.crafting?.profRank??0)>=6&&ownsLowLevelSource(sheet,'feats:x9xA8P2Vlz98He7C',7,'Skill')?60:600;
}
type Result={ok:true;sheet:CharacterSheet}|{ok:false;reason:string};
/** Single physical dose per attachment. Multiple-dose stacks must first
 * be split; no name-based buff or implicit choice of a weapon. */
export function affixableTalisman(sheet:CharacterSheet,itemId:string,items:readonly InventoryItemEntry[]=ensureCharacterInventory(sheet)){
 const matches=items.filter(i=>i.id===itemId),item=matches[0];
 if(matches.length!==1||!item.linkedConsumableId||item.quantity!==1||!accessibleInventoryItem(items,item)||item.containerId||
    !item.equipmentSourceId||![weaponTalismanSource,armorTalismanSource].some(owned=>owned(lookupEquipment(item.equipmentSourceId!))))return;
 const stock=sheet.consumables.filter(c=>c.id===item.linkedConsumableId);
 const c=stock[0];
 if(stock.length!==1||c.equipmentSourceId!==item.equipmentSourceId||c.category!=='talisman'||c.name!==item.name||
    !Number.isSafeInteger(c.quantity)||!Number.isSafeInteger(c.usedThisSession)||c.usedThisSession<0||c.quantity-c.usedThisSession!==1)return;
 return {item,stock:c};
}
/** A single accessible spellheart. It goes on and comes off like a talisman,
 * but it is permanent, so there is no dose to count. */
export function affixableSpellheart(sheet:CharacterSheet,itemId:string,items:readonly InventoryItemEntry[]=ensureCharacterInventory(sheet)){
 const matches=items.filter(i=>i.id===itemId),item=matches[0],heart=spellheartItem(item);
 return matches.length===1&&heart&&accessibleInventoryItem(items,item)&&item.carryState!=='held'&&item.carryState!=='dropped'?{item,heart}:undefined;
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
/** Suits of armor a talisman can go on: one owned, accessible, published suit. */
export function ownedAffixableArmor(sheet:CharacterSheet,items:readonly InventoryItemEntry[]=ensureCharacterInventory(sheet)){
 return items.filter(i=>i.category==='armor'&&i.quantity===1&&items.filter(x=>x.id===i.id).length===1&&accessibleInventoryItem(items,i)&&lookupEquipment(i.equipmentSourceId??'')?.type==='armor');
}
/** The one talisman on the armor being worn. */
export function affixedTalismanForArmor(sheet:CharacterSheet){
 const items=ensureCharacterInventory(sheet),worn=ownedAffixableArmor(sheet,items).filter(i=>i.carryState==='worn');
 const attached=worn.length===1?items.filter(i=>i.affixedToArmorId===worn[0].id):[];
 if(attached.length!==1||attached[0].carryState!=='stowed')return;
 return affixableTalisman(sheet,attached[0].id,items);
}
/** What this talisman or spellheart could go on right now, by weapon or armor ID. */
export function talismanHosts(sheet:CharacterSheet,item:InventoryItemEntry,items:readonly InventoryItemEntry[]=ensureCharacterInventory(sheet)):{id:string;name:string}[]{
 const heart=affixableSpellheart(sheet,item.id,items)?.heart;
 if(heart)return [...ownedAffixableArmor(sheet,items).filter(a=>spellheartFitsArmor(heart,a.equipmentSourceId)&&!items.some(i=>i.affixedToArmorId===a.id)),
  ...ownedAffixableWeapons(sheet,items).filter(w=>!items.some(i=>i.affixedToWeaponId===w.id))];
 return armorTalismanSource(lookupEquipment(item.equipmentSourceId??''))?ownedAffixableArmor(sheet,items).filter(a=>!items.some(i=>i.affixedToArmorId===a.id)):
  ownedAffixableWeapons(sheet,items).filter(w=>talismanFits(item.equipmentSourceId,w)&&!items.some(i=>i.affixedToWeaponId===w.id));
}
/** Records the completed exploration activity; caller owns the elapsed clock.
 * This is not combat activation. No stock is spent and no weapon stats change.
 * For this slice only the item's owner can perform the activity. */
export function recordCompletedTalismanAffix(sheet:CharacterSheet,itemId:string,hostId:string|undefined,elapsedSeconds:number):Result{
 const items=ensureCharacterInventory(sheet),heart=affixableSpellheart(sheet,itemId,items),dose=affixableTalisman(sheet,itemId,items)??heart;
 if(!dose)return {ok:false,reason:'Choose a single accessible, source-bound talisman dose.'};
 const seconds=talismanAffixSeconds(sheet,hostId);
 if(!Number.isSafeInteger(elapsedSeconds)||elapsedSeconds<seconds)return {ok:false,reason:'Complete the '+seconds/60+'-minute exploration activity first.'};
 if(!ownedToolkit([sheet],'repair'))return {ok:false,reason:'An accessible repair toolkit is required.'};
 const armor=heart?items.some(i=>i.id===hostId&&i.category==='armor'):armorTalismanSource(lookupEquipment(dose.item.equipmentSourceId!));
 if(hostId===undefined&&!isAffixed(dose.item))return {ok:false,reason:'This talisman is not affixed.'};
 if(hostId!==undefined){
  if(isAffixed(dose.item))return {ok:false,reason:'Remove the existing attachment first.'};
  if(armor){
   if(!ownedAffixableArmor(sheet,items).some(a=>a.id===hostId))return {ok:false,reason:'Choose an accessible owned suit of armor.'};
   if(heart&&!spellheartFitsArmor(heart.heart,items.find(i=>i.id===hostId)!.equipmentSourceId))return {ok:false,reason:'This spellheart needs metal armor.'};
   if(items.some(i=>i.affixedToArmorId===hostId))return {ok:false,reason:'Only one talisman can be affixed to a suit of armor.'};
  }else{
  if(!ownedAffixableWeapons(sheet,items).some(w=>w.id===hostId))return {ok:false,reason:'Choose an accessible owned weapon, not an unarmed attack.'};
  if(!heart&&!talismanFits(dose.item.equipmentSourceId,sheet.weapons.find(w=>w.id===hostId)!))return {ok:false,reason:'This talisman cannot be affixed to that weapon.'};
  if(items.some(i=>i.affixedToWeaponId===hostId))return {ok:false,reason:'Only one talisman can be affixed to a weapon.'};
  }
 }
 return {ok:true,sheet:{...sheet,inventory:items.map(i=>i.id===itemId?{...i,carryState:'stowed',wornSlot:undefined,invested:false,containerId:undefined,affixedToWeaponId:armor?undefined:hostId,affixedToArmorId:armor?hostId:undefined}:i)}};
}

/** Talisman Esoterica (thaumaturge 2): two temporary talismans each day, four with Elaborate Talisman Esoterica (8), six when that is
 * taken twice (14). They are common GM Core talismans of up to half the level, here already on the thaumaturge's own gear. */
const esoterica={source:'feats:ygCLN0brunmBYtJR',name:'Talisman Esoterica',className:'thaumaturge',level:2},elaborate={source:'feats:VO8HbMQ79NULE4FQ',name:'Elaborate Talisman Esoterica',className:'thaumaturge',level:8};
type EsotericaPick=NonNullable<DailyResources['talismanEsoterica']>[number];
export const ARMOR_HOST='armor';
export function temporaryTalismanCount(pc:Pick<CharacterSheet,'className'|'level'|'feats'>):number{
 const owner={...pc,side:'pc'} as unknown as Combatant;
 if(!ownsReviewedClassFeat(owner,esoterica,true))return 0;
 if(!ownsReviewedClassFeat(owner,elaborate,true))return 2;
 return pc.level>=14&&pc.feats.filter(f=>f.publishedFeatSourceId===elaborate.source||f.name.trim().toLowerCase()===elaborate.name.toLowerCase()).length>1?6:4;
}
export const temporaryTalismanChoices=(pc:Pick<CharacterSheet,'className'|'level'|'feats'>)=>!temporaryTalismanCount(pc)?[]:
 searchEquipment({maxLevel:Math.floor(pc.level/2),commonOnly:true}).filter(r=>r.src==='Pathfinder GM Core'&&(weaponTalismanSource(r)||armorTalismanSource(r)));
/** Where this talisman could go: worn armor, or a weapon it fits, with nothing affixed yet and no other of today's talismans. */
export function temporaryTalismanHosts(pc:CharacterSheet,sourceId:string,taken:readonly EsotericaPick[]=[]):{id:string;name:string}[]{
 const items=ensureCharacterInventory(pc),free=(id:string)=>!taken.some(t=>t.host===id);
 if(armorTalismanSource(lookupEquipment(sourceId))){
  const worn=ownedAffixableArmor(pc,items).filter(i=>i.carryState==='worn');
  return worn.length===1&&free(ARMOR_HOST)&&!items.some(i=>i.affixedToArmorId===worn[0].id)?[{id:ARMOR_HOST,name:worn[0].name}]:[];
 }
 return ownedAffixableWeapons(pc,items).filter(w=>free(w.id)&&talismanFits(sourceId,w)&&!items.some(i=>i.affixedToWeaponId===w.id)).map(w=>({id:w.id,name:w.name}));
}
/** Today's talismans that still have their place. */
export function temporaryTalismans(pc:CharacterSheet):EsotericaPick[]{
 if(!pc.daily?.talismanEsoterica?.length)return [];
 const known=new Set(temporaryTalismanChoices(pc).map(r=>r.id)),kept:EsotericaPick[]=[];
 for(const pick of pc.daily.talismanEsoterica.slice(0,temporaryTalismanCount(pc)))if(known.has(pick.sourceId)&&temporaryTalismanHosts(pc,pick.sourceId,kept).some(h=>h.id===pick.host))kept.push(pick);
 return kept;
}
const temporaryTalismanId=(host:string)=>'esoterica-talisman:'+host;
/** Stock for an encounter, with the item each one is on. */
export const temporaryTalismanStock=(pc:CharacterSheet)=>temporaryTalismans(pc).flatMap(p=>{
 const stock=p.used?undefined:affixedTalismanStock(lookupEquipment(p.sourceId),temporaryTalismanId(p.host),1);
 return stock?[{stock,host:p.host}]:[];
});
export const settleTemporaryTalismans=(daily:DailyResources|undefined,stock:readonly ConsumableItem[]|undefined):DailyResources|undefined=>
 daily?.talismanEsoterica?{...daily,talismanEsoterica:daily.talismanEsoterica.map(p=>stock?.some(i=>i.id===temporaryTalismanId(p.host)&&i.usedThisSession>=i.quantity)?{...p,used:true as const}:p)}:daily;
