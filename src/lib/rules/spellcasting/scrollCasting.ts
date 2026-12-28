import {spendItemUse} from '../resolution/itemUses';
import {dragonArcanaAccess} from './dragonArcana';
import {inscriptionOf,scrollOfRank} from '../effects/inscribedItems';
import {ownsScrollThaumaturgy} from './itemActivators';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type {CharacterSheet,Combatant,ConsumableItem,DailyResources,InventoryItemEntry,SpellEntry} from '../../../types/pf2e';
import type {CasterLike,CastOption} from './castOptions';
import {deckCantrips} from './itemSpellActivation';
import {lookupEquipment} from '../../equipmentCompendium';
import {listCompendiumSpells,lookupCompendiumSpell,normalizeRulesName} from '../../pf2eRulesCompendium';
import {isDniCompendiumSpell} from '../../compendium/contentDni';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {availableHands} from '../../playerEquipmentRules';

export type ScrollHands=Partial<Pick<Combatant,'consumables'|'carriedItems'|'heldItemHands'|'unpackedItemIds'|'heldWeaponHands'|'shieldHeld'|'freeHands'|'combatGrabHands'|'stanceState'>>;
/** A spell that a scroll or wand of this rank can hold. */
export function inscribable(name:string|undefined,rank:number){
 const spell=name?lookupCompendiumSpell(name):undefined;
 return spell?.sourceId&&!isDniCompendiumSpell(spell)&&normalizeRulesName(spell.n)===normalizeRulesName(name!)&&spell.r>=1&&rank>=spell.r&&!spell.fo&&!spell.t.includes('cantrip')&&!/\blocus\b/i.test(spell.d)?{...spell,sourceId:spell.sourceId}:undefined;
}
export function scrollAcquisition(name:string,rank:number){
 const id=scrollOfRank(rank),equipment=id&&lookupEquipment(id),spell=inscribable(name,rank);
 if(!equipment||equipment.category!=='scroll'||equipment.l!==2*rank-1||!spell)return undefined;
 return {equipmentSourceId:equipment.id,scrollSpell:{sourceId:spell.sourceId,name:spell.n,rank}};
}
/** Authored catalog entries have an explicit spell and rank. Remove obsolete
 * one-action damage/healing approximations at this acquisition boundary. */
export function bindAuthoredScroll(item:ConsumableItem,name:string,rank:number):ConsumableItem{
 const source=scrollAcquisition(name,rank);
 if(item.category!=='scroll'||!source||item.equipmentSourceId&&item.equipmentSourceId!==source.equipmentSourceId)return item;
 const {healFormula,damageFormula,damageType,autoHit,splashDamage,persistentDamage,partyBuffCondition,appliesConditionToSelf,appliesConditionToTarget,removesConditions,...rest}=item;
 return {...rest,...source,effectNote:'Draw and Cast a Spell using its normal actions and targets.'};
}
/** Scroll Esoterica (thaumaturge 6): a temporary scroll of a common 1st-rank spell each day, and
 * from 8th level one of 2nd rank. An unused scroll is gone at the next daily preparations. */
const scrollEsoterica={source:'feats:OqObuRB8oVSAEKFR',name:'Scroll Esoterica',className:'thaumaturge',level:6};
type EsotericaOwner=Pick<CharacterSheet,'className'|'level'|'feats'|'daily'>;
const esotericaScrollId=(rank:number)=>'esoterica-scroll:'+rank;
export const esotericaScrollRanks=(pc:EsotericaOwner):readonly number[]=>{
 const owner={...pc,side:'pc'} as unknown as Combatant;
 return ownsScrollThaumaturgy(owner)&&ownsReviewedClassFeat(owner,scrollEsoterica,true)?pc.level>=8?[1,2]:[1]:[];
};
const esotericaSpell=(name:string,rank:number)=>{const spell=inscribable(name,rank);return spell&&(!spell.ra||spell.ra==='common')?spell:undefined;};
export const esotericaScrollChoices=(rank:number):string[]=>[...new Set(listCompendiumSpells().flatMap(s=>esotericaSpell(s.n,rank)?.n??[]))].sort((a,b)=>a.localeCompare(b));
/** Today's picks that are still valid, one for each rank. */
export const esotericaPicks=(pc:EsotericaOwner)=>esotericaScrollRanks(pc).flatMap(rank=>pc.daily?.scrollEsoterica?.find(p=>p.rank===rank&&!!esotericaSpell(p.name,rank))??[]);
/** The scrolls still unused, as stock for an encounter. */
export const esotericaScrolls=(pc:EsotericaOwner):ConsumableItem[]=>esotericaPicks(pc).flatMap(p=>{
 const source=p.used?undefined:scrollAcquisition(p.name,p.rank);
 return source?[{...source,id:esotericaScrollId(p.rank),name:`Scroll of ${p.name} (Rank ${p.rank}, esoterica)`,category:'scroll' as const,quantity:1,usedThisSession:0,effectNote:'Gone at your next daily preparations.'}]:[];
});
export const settleEsotericaScrolls=(daily:DailyResources|undefined,stock:readonly ConsumableItem[]|undefined):DailyResources|undefined=>
 daily?.scrollEsoterica?{...daily,scrollEsoterica:daily.scrollEsoterica.map(p=>stock?.some(i=>i.id===esotericaScrollId(p.rank)&&i.usedThisSession>=i.quantity)?{...p,used:true as const}:p)}:daily;
function heldLink(actor:ScrollHands,item:ConsumableItem){
 const links=actor.carriedItems?.filter(i=>i.consumableId===item.id)??[];
 const link=links.length===1?links[0]:undefined;
 return link&&link.hands===1&&actor.heldItemHands?.[link.id]===1&&(!link.initialContainerId||actor.unpackedItemIds?.includes(link.id))&&actor.heldWeaponHands?link:undefined;
}
/** The spell must be on the list of one of its holder's spellcasting classes,
 * whose statistics it uses. */
function inscribedCasts(pc:CasterLike,inscription:{sourceId:string;name:string;rank:number},item:'scroll'|'wand',itemId:string):{casterIndex:number;spell:SpellEntry}[]{
 const published=lookupCompendiumSpell(inscription.name)!;
 return (pc.spellcasters??[]).flatMap((caster,casterIndex)=>{
  if(caster.activates){
   if(!caster.activates.items.includes(item)||caster.activates.itemId!==undefined&&caster.activates.itemId!==itemId||caster.activates.traits&&!caster.activates.traits.some(t=>published.t.includes(t)))return [];
   // The tradition only matters to what reads it; any list the spell is on will do.
   return published.tr.flatMap(t=>{const spell=resolveSpellEntry(published.n,inscription.rank,t as SpellEntry['tradition'],pc.level);return spell.publishedSpellSourceId===inscription.sourceId&&spell.rank===inscription.rank?[{casterIndex,spell}]:[];}).slice(0,1);
  }
  if(caster.castingType==='innate'||caster.tradition==='innate'||caster.castingSource==='focus'||(!published.tr.includes(caster.tradition)&&!dragonArcanaAccess(pc,caster,published)))return [];
  const spell=resolveSpellEntry(published.n,inscription.rank,caster.tradition,pc.level);
  return spell.publishedSpellSourceId!==inscription.sourceId||spell.rank!==inscription.rank?[]:[{casterIndex,spell}];
 });
}
/** The spell in this wand: the one it is made with, or the one recorded for it. */
export function wandInscription(item:Pick<InventoryItemEntry,'equipmentSourceId'|'madeFor'>){
 const wand=inscriptionOf(item.equipmentSourceId),spell=wand?.daily?inscribable(wand.spell??item.madeFor,wand.rank):undefined;
 return wand&&spell?{equipmentSourceId:item.equipmentSourceId!,sourceId:spell.sourceId,name:spell.n,rank:wand.rank}:undefined;
}
/** The cantrip on every card of this deck. */
export const deckInscription=(item:Pick<InventoryItemEntry,'equipmentSourceId'|'madeFor'>):string|undefined=>deckCantrips(item.equipmentSourceId).find(s=>s===item.madeFor);
/** A wand or deck whose spell has not been recorded yet. */
export const needsWandSpell=(item:InventoryItemEntry):boolean=>{if(deckCantrips(item.equipmentSourceId).length)return !deckInscription(item);const wand=inscriptionOf(item.equipmentSourceId);return !!wand?.daily&&!wand.spell&&!wandInscription(item);};
/** Every spell this wand or deck could have been made with. */
export function wandSpellChoices(item:InventoryItemEntry):string[]{
 const cards=deckCantrips(item.equipmentSourceId);
 if(cards.length)return deckInscription(item)?[]:cards.sort((a,b)=>a.localeCompare(b));
 const rank=needsWandSpell(item)?inscriptionOf(item.equipmentSourceId)!.rank:0;
 return rank?[...new Set(listCompendiumSpells().flatMap(s=>inscribable(s.n,rank)?.n??[]))].sort((a,b)=>a.localeCompare(b)):[];
}
/** The daily ledger counts a wand's casting by the wand, whoever's statistics it used. */
export const wandUseKey=(itemId:string)=>'wand:'+itemId;
export function wandCastOptions(pc:CasterLike):CastOption[]{
 return (pc.carriedItems??[]).flatMap(link=>{
  const wand=link.wand,source=wand&&wandInscription({equipmentSourceId:wand.equipmentSourceId,madeFor:wand.name});
  if(!wand||JSON.stringify(source)!==JSON.stringify(wand)||pc.carriedItems!.filter(i=>i.id===link.id).length!==1)return [];
  const used=pc.daily?.innateUsed?.[wandUseKey(link.id)]??0,remaining=used===0?1:0;
  const held=link.hands===1&&pc.heldItemHands?.[link.id]===1&&(!link.initialContainerId||!!pc.unpackedItemIds?.includes(link.id))&&!!pc.heldWeaponHands;
  return inscribedCasts(pc,wand,'wand',link.id).map(({casterIndex,spell}):CastOption=>({key:`wand:${casterIndex}:${link.id}`,kind:'wand',casterIndex,spell:inscriptionOf(wand.equipmentSourceId)?.rider?{...spell,inscribedIn:wand.equipmentSourceId}:spell,ranks:[],defaultRank:wand.rank,remaining,usable:held&&remaining>0,wandItemId:link.id}));
 });
}
export function scrollCastOptions(pc:CasterLike):CastOption[]{
 const out:CastOption[]=[];
 for(const item of pc.consumables??[]){
  const inscription=item.scrollSpell;
  if(item.category!=='scroll'||!inscription||item.infused||item.quickAlchemyExpiry||
     pc.consumables?.filter(i=>i.id===item.id).length!==1||!Number.isSafeInteger(item.quantity)||!Number.isSafeInteger(item.usedThisSession)||item.usedThisSession<0||item.quantity<=item.usedThisSession)continue;
  const source=scrollAcquisition(inscription.name,inscription.rank);
  if(!source||source.equipmentSourceId!==item.equipmentSourceId||source.scrollSpell.sourceId!==inscription.sourceId)continue;
  for(const {casterIndex,spell} of inscribedCasts(pc,inscription,'scroll',item.id))
   out.push({key:`scroll:${casterIndex}:${item.id}`,kind:'scroll',casterIndex,spell,ranks:[],defaultRank:inscription.rank,remaining:item.quantity-item.usedThisSession,usable:!!heldLink(pc,item),scrollItemId:item.id});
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
