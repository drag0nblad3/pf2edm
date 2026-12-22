import {spendItemUse} from '../resolution/itemUses';
import {dragonArcanaAccess} from './dragonArcana';
import type {Combatant,ConsumableItem} from '../../../types/pf2e';
import type {CasterLike,CastOption} from './castOptions';
import {lookupEquipment} from '../../equipmentCompendium';
import {lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {isDniCompendiumSpell} from '../../compendium/contentDni';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {availableHands} from '../../playerEquipmentRules';

// Pinned generic scroll records, not spell-specific activation handlers.
const scrollRankIds:Record<number,string>={1:'equipment:RjuupS9xyXDLgyIr',2:'equipment:Y7UD64foDbDMV9sx',3:'equipment:ZmefGBXGJF3CFDbn'};
export type ScrollHands=Partial<Pick<Combatant,'consumables'|'carriedItems'|'heldItemHands'|'unpackedItemIds'|'heldWeaponHands'|'shieldHeld'|'freeHands'|'combatGrabHands'|'stanceState'>>;
export function scrollAcquisition(name:string,rank:number){
 const id=scrollRankIds[rank],equipment=id&&lookupEquipment(id),spell=lookupCompendiumSpell(name);
 if(!equipment||equipment.category!=='scroll'||equipment.l!==2*rank-1||!spell?.sourceId||
    isDniCompendiumSpell(spell)||normalizeRulesName(spell.n)!==normalizeRulesName(name)||spell.r<1||rank<spell.r||spell.fo||spell.t.includes('cantrip')||/\blocus\b/i.test(spell.d))return undefined;
 return {equipmentSourceId:id,scrollSpell:{sourceId:spell.sourceId,name:spell.n,rank}};
}
/** Authored catalog entries have an explicit spell and rank. Remove obsolete
 * one-action damage/healing approximations at this acquisition boundary. */
export function bindAuthoredScroll(item:ConsumableItem,name:string,rank:number):ConsumableItem{
 const source=scrollAcquisition(name,rank);
 if(item.category!=='scroll'||!source||item.equipmentSourceId&&item.equipmentSourceId!==source.equipmentSourceId)return item;
 const {healFormula,damageFormula,damageType,autoHit,splashDamage,persistentDamage,partyBuffCondition,appliesConditionToSelf,appliesConditionToTarget,removesConditions,...rest}=item;
 return {...rest,...source,effectNote:'Draw and Cast a Spell using its normal actions and targets.'};
}
function heldLink(actor:ScrollHands,item:ConsumableItem){
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[];
 const link=links.length===1?links[0]:undefined;
 return link&&link.hands===1&&actor.heldItemHands?.[link.id]===1&&(!link.initialContainerId||actor.unpackedItemIds?.includes(link.id))&&actor.heldWeaponHands?link:undefined;
}
export function scrollCastOptions(pc:CasterLike):CastOption[]{
 const out:CastOption[]=[];
 for(const item of pc.consumables??[]){
  const inscription=item.scrollSpell;
  if(item.category!=='scroll'||!inscription||item.infused||item.quickAlchemyExpiry||
     pc.consumables?.filter(i=>i.id===item.id).length!==1||!Number.isSafeInteger(item.quantity)||!Number.isSafeInteger(item.usedThisSession)||item.usedThisSession<0||item.quantity<=item.usedThisSession)continue;
  const source=scrollAcquisition(inscription.name,inscription.rank);
  if(!source||source.equipmentSourceId!==item.equipmentSourceId||source.scrollSpell.sourceId!==inscription.sourceId)continue;
  const published=lookupCompendiumSpell(inscription.name)!;
  (pc.spellcasters??[]).forEach((caster,ci)=>{
   if(caster.castingType==='innate'||caster.tradition==='innate'||caster.castingSource==='focus'||(!published.tr.includes(caster.tradition)&&!dragonArcanaAccess(pc,caster,published)))return;
   const spell=resolveSpellEntry(published.n,inscription.rank,caster.tradition,pc.level);
   if(spell.publishedSpellSourceId!==inscription.sourceId||spell.rank!==inscription.rank)return;
   out.push({key:`scroll:${ci}:${item.id}`,kind:'scroll',casterIndex:ci,spell,ranks:[],defaultRank:inscription.rank,remaining:item.quantity-item.usedThisSession,usable:!!heldLink(pc,item),scrollItemId:item.id});
  });
 }
 return out;
}
export function spendScrollDose(actor:CasterLike,itemId:string){
 const items=actor.consumables??[],item=items.find(i=>i.id===itemId);
 if(!item||!scrollCastOptions(actor).some(o=>o.scrollItemId===itemId&&o.usable))return;
 const link=heldLink(actor,item);
 if(!link)return;
 const heldItemHands={...actor.heldItemHands};delete heldItemHands[link.id];
 return {consumables:spendItemUse({consumables:items},itemId).consumables,heldItemHands,
  freeHands:availableHands({...actor,heldItemHands}),unpackedItemIds:(actor.unpackedItemIds??[]).filter(id=>id!==link.id)};
}
