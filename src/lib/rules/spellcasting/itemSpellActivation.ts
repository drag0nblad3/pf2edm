import {oneMoreActivationReady} from '../resolution/itemUses';
import type {SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import programs from '../../../data/compendium/primitive-spell-actions.json';
import {lookupEquipment} from '../../equipmentCompendium';
import {listCompendiumSpells,lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {isCompiledAllySpell} from '../../compendium/compiledSpells';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {resonantStone,wayfinderInterference} from '../../aeonStoneSockets';
import {getLevelDC} from '../../pf2eRules';
import {carriedForUse,usedInHand,wieldedForUse} from '../effects/usedItems';
import {weaponReady} from '../../playerEquipmentRules';
import {armorSpellheart,weaponSpellheart} from '../effects/spellhearts';
import {compiledUses,type CompiledUse} from '../effects/compiledUses';
import {spellCards} from '../effects/inscribedItems';
import {isDniCompendiumSpell} from '../../compendium/contentDni';
import type {CastOption,CasterLike} from './castOptions';

/** A worn item casts at a fixed rank with its own statistics, or lets its
 * wearer cast a cantrip as an innate spell. Both reuse the published spell
 * program; an innate cantrip keeps normal casting traits, targeting and
 * automatic heightening. */
export interface ItemSpellActivation {useId:string;equipmentId:string;activationName:string;cost:1|2|3;traits:string[];spellSourceId:string;spellName:string;rank:number;recipient:'bearer'|'ally'|'enemy'|'area'|'utility';invested:boolean;/** Where the item must be. */usage:string;frequency?:'daily';dc?:number;attack?:number;seconds?:number;mode?:'innate-cantrip'|'spellheart';/** A cantrip that heightens to half its caster's level. */heightens?:true;tradition?:'arcane'|'divine'|'occult'|'primal';resonant?:true;
 /** One card of a deck, gone for good once it is drawn. */
 card?:true}
const targets=new Map<string|undefined,string>(programs.records.map(r=>[r.sourceId,r.target]));
/** A timed spell from its compiled entry, as the item casts it: on the wearer
 * alone where the text says so, and for the time the text gives. */
function timedSpell(base:SpellEntry,use:ItemSpellActivation,rank:number):Partial<SpellEntry>{
 const effect=base.compiledEffect;
 if(!effect||use.recipient==='utility')return {};
 const cast={targetType:base.targetType,rangeFt:base.rangeFt,...(use.recipient==='bearer'?{targetType:'self' as const,rangeFt:0}:{}),
  compiledEffect:use.seconds?{...effect,duration:{kind:'origin-start-or-elapsed' as const,seconds:use.seconds,rounds:use.seconds/6}}:effect};
 return {...cast,castVariants:undefined,rankProfiles:[{rank,mode:'fixed',variants:[{actions:use.cost,...cast}]}]};
}
/** How this use casts, or undefined when its spell cannot be cast this way. */
function activation(u:CompiledUse):ItemSpellActivation|undefined{
 const s=u.spell,spell=s&&lookupCompendiumSpell(s.spell);
 if(!s||!spell?.sourceId||u.kind!=='action'||u.every!==undefined&&u.every!=='day')return;
 const target=targets.get(spell.sourceId)??(isCompiledAllySpell(spell.sourceId)?'ally':undefined),battlefield=target==='ally'||target==='enemy'||target==='area';
 const common={useId:u.id,equipmentId:u.sourceId,spellSourceId:spell.sourceId,spellName:spell.n,invested:u.invested,usage:u.usage};
 if(s.innate){
  // The item states no statistic, so an innate spell that needs one is left out.
  const cost=Number(spell.a);
  if(spell.r!==0||!spell.t.includes('cantrip')||spell.sv||spell.t.includes('attack')||![1,2,3].includes(cost))return;
  return {...common,activationName:battlefield||u.name!==s.spell?s.spell:'Innate '+s.spell,cost:cost as 1|2|3,traits:spell.t.filter(t=>t==='concentrate'||t==='manipulate'),rank:1,heightens:true,recipient:battlefield?target:'utility',mode:'innate-cantrip',tradition:s.tradition,...(s.resonant?{resonant:true as const}:{})};
 }
 const rank=s.rank??Math.max(1,spell.r);
 // The text must give the statistic that the spell's roll needs.
 if(rank<spell.r||s.attack===undefined&&spell.t.includes('attack')||target==='ally'&&s.attack!==undefined)return;
 return {...common,activationName:u.name==='Activate'?s.spell:u.name,cost:u.cost as 1|2|3,traits:[...u.traits],rank,recipient:s.on==='wearer'&&target==='ally'?'bearer':battlefield?target:'utility',
  ...(s.spellheart?{mode:'spellheart' as const,...(spell.r===0?{heightens:true as const}:{})}:{}),...(u.every==='day'?{frequency:'daily' as const}:{}),...(s.dc===undefined?{}:{dc:s.dc}),...(s.attack===undefined?{}:{attack:s.attack}),...(s.seconds===undefined?{}:{seconds:s.seconds})};
}
/** Every common Player Core cantrip that this deck can cast on the board. */
function deckActivations(equipmentId:string):ItemSpellActivation[]{
 const deck=spellCards(equipmentId),source=lookupEquipment(equipmentId);
 if(!deck||!source?.usage)return [];
 return listCompendiumSpells(s=>s.r===0&&s.t.includes('cantrip')&&s.src==='Pathfinder Player Core'&&(s.ra??'common')==='common'&&!isDniCompendiumSpell(s)).flatMap((s):ItemSpellActivation[]=>{
  const recipient=s.sourceId?targets.get(s.sourceId):undefined,cost=Number(s.a);
  if(!s.sourceId||recipient!=='ally'&&recipient!=='enemy'&&recipient!=='area'||![1,2,3].includes(cost))return [];
  return [{useId:equipmentId+'/use:'+s.n.toLowerCase().replace(/[^a-z]+/g,'-'),equipmentId,activationName:s.n,cost:cost as 1|2|3,traits:[...deck.traits],spellSourceId:s.sourceId,spellName:s.n,rank:deck.rank,recipient,invested:false,usage:source.usage!,dc:deck.dc,attack:deck.attack,card:true}];
 });
}
/** The cantrips a deck of one kind of card can have been made with. */
export const deckCantrips=(equipmentId:string|undefined):string[]=>spellCards(equipmentId)?.holds==='one-cantrip'?itemSpellActivations(equipmentId).map(u=>u.spellName):[];
/** Cards left in a deck of one cantrip, or of this cantrip in a full pack. */
export function cardsLeft(daily:CasterLike['daily'],itemId:string,equipmentId:string|undefined,spellName?:string):number{
 const deck=spellCards(equipmentId),drawn=daily?.drawnCards?.[itemId]??[];
 if(!deck||!Array.isArray(drawn)||drawn.length>deck.cards)return 0;
 return deck.holds==='each-cantrip'&&spellName!==undefined?Number(!drawn.includes(spellName)):deck.cards-drawn.length;
}
/** Whether this deck holds the card: the kind recorded for it, or any in a full pack. */
const holdsCard=(use:ItemSpellActivation,madeFor:string|undefined)=>!use.card||spellCards(use.equipmentId)!.holds==='each-cantrip'||madeFor===use.spellName;
// Read lazily: the compendia are not initialized while modules load.
const known=new Map<string,readonly ItemSpellActivation[]>();
/** Every spell an item lets its owner cast. */
export function itemSpellActivations(equipmentId:string|undefined):readonly ItemSpellActivation[]{
 if(!equipmentId)return [];
 let found=known.get(equipmentId);
 if(!found)known.set(equipmentId,found=[...compiledUses(equipmentId).flatMap(u=>activation(u)??[]),...deckActivations(equipmentId)]);
 return found;
}
const activationOf=(a:SpellEntry['itemActivation'])=>itemSpellActivations(a?.equipmentId).find(r=>r.useId===a!.useId);
const castRank=(use:ItemSpellActivation,level:number)=>use.heightens?Math.ceil(level/2):use.rank;
/** The caster's own statistics, which only a spellcasting class feature gives. */
export const ownSpellcasting=(pc:Pick<CasterLike,'spellcasters'>):SpellcasterProfile[]=>(pc.spellcasters??[]).filter(s=>s.castingType!=='innate');
/** The weapon a spellheart is on must be wielded to cast from it. */
const heartReady=(pc:CasterLike,itemId:string)=>{
 const on=pc.carriedItems?.find(i=>i.id===itemId)?.affixedToWeaponId,weapon=on===undefined?undefined:pc.weapons?.find(w=>w.id===on);
 return on===undefined||!!weapon&&weaponReady(pc,weapon);
};
/** A held item's spell needs the item in hand. */
const inHand=(pc:CasterLike,itemId:string,use:ItemSpellActivation)=>{
 const wielded=wieldedForUse(use.usage),on=pc.carriedItems?.find(i=>i.id===itemId)?.wieldedWeaponId,weapon=on===undefined?undefined:pc.weapons?.find(w=>w.id===on&&w.equipmentSourceId===use.equipmentId);
 return wielded==='weapon'?!!weapon&&weaponReady(pc,weapon):wielded==='shield'?pc.shieldHeld===true:!usedInHand(use.usage)||!!pc.heldItemHands?.[itemId];
};
/** The first use keeps the item's own key; another use of the same item adds its name. */
export const itemSpellKey=(itemId:string,index:number,use:ItemSpellActivation)=>'item:'+itemId+(index?':'+use.useId.split('/use:')[1]:'');
/** One More Activation (thaumaturge 6) allows a daily spell of an invested item a second time. */
export const oneMoreItemSpell=(pc:CasterLike&{turnSourceUses?:string[]},use:ItemSpellActivation|undefined,key:string):boolean=>
 use?.frequency==='daily'&&use.invested&&oneMoreActivationReady({...pc,turnSourceUses:pc.turnSourceUses} as Parameters<typeof oneMoreActivationReady>[0],lookupEquipment(use.equipmentId)?.l,key);
export const oneMoreForSpell=(pc:CasterLike,a:SpellEntry['itemActivation'],key:string)=>oneMoreItemSpell(pc,activationOf(a),key);
/** One option per spell of each worn item. The spell keeps its published
 * identity and traits; exact source, cost, rank policy and recipient scope
 * travel on `itemActivation`. */
export function itemActivationCastOptions(pc:CasterLike):CastOption[]{
 const out:CastOption[]=[];
 // Utility-only grants are consumed by the authored exploration route. Do
 // not advertise a battlefield action for a spell with no native program.
 // Outside combat a sheet carries no battlefield links, so it offers every use.
 const inventory=pc.inventory??[],worn=inventory.filter(item=>{
  const [first]=itemSpellActivations(item.equipmentSourceId),source=first&&lookupEquipment(first.equipmentId);
  return !!first&&(first.resonant?resonantStone(inventory)?.id===item.id:!item.aeonSocketId)&&!wayfinderInterference(inventory,item.id)&&(source?.n===item.name||!!wieldedForUse(first.usage)&&!!item.linkedWeaponId)&&item.quantity===1&&first.mode!=='spellheart'&&carriedForUse(item,first.usage)&&(!first.invested||item.invested)&&!item.containerId&&!!item.linkedWeaponId===(wieldedForUse(first.usage)==='weapon')&&!item.linkedConsumableId&&!!item.linkedShield===(wieldedForUse(first.usage)==='shield')&&inventory.filter(i=>i.id===item.id).length===1;
 });
 const hearts=inventory.filter(i=>armorSpellheart(inventory)===i||!!i.affixedToWeaponId&&weaponSpellheart(inventory,i.affixedToWeaponId)===i);
 const links=[...(pc.carriedItems??[]).flatMap(i=>i.spellActivation?[{id:i.id,equipmentId:i.spellActivation.equipmentId,madeFor:i.spellActivation.madeFor,utility:false}]:[]),...[...worn,...hearts].map(i=>({id:i.id,equipmentId:i.equipmentSourceId!,madeFor:i.madeFor,utility:true}))];
 for(const link of links){
  if(links.filter(i=>i.id===link.id&&i.utility===link.utility).length!==1||!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)continue;
  itemSpellActivations(link.equipmentId).forEach((use,index)=>{
   if(use.mode==='spellheart'&&!ownSpellcasting(pc).length||!holdsCard(use,link.madeFor))return;
   if(pc.carriedItems&&(use.recipient==='utility')!==link.utility)return;
   // Resolve from the published base rank; innate grants heighten normally.
   const hit=lookupCompendiumSpell(use.spellName),rank=castRank(use,pc.level);
   const base=resolveSpellEntry(use.spellName,hit?.r===0?0:rank,use.tradition??(hit?.tr?.[0] as SpellEntry['tradition']|undefined)??'arcane',pc.level);
   if(base.publishedSpellSourceId!==use.spellSourceId)return;
   const key=itemSpellKey(link.id,index,use);
   // The published program owns these spells, so its recipient and duration rules apply.
   const spell:SpellEntry={...base,...(targets.has(use.spellSourceId)?{compiledEffect:undefined,rankProfiles:undefined,castVariants:undefined}:timedSpell(base,use,rank)),id:base.id+'-item-'+link.id,...(use.mode==='spellheart'&&use.heightens||use.card?{}:{rank}),actions:use.cost,
    itemActivation:{equipmentId:use.equipmentId,useId:use.useId,carriedItemId:link.id,activationName:use.activationName,rank,cost:use.cost,traits:[...use.traits],recipient:use.recipient,...(use.mode?{mode:use.mode}:{}),...(use.seconds?{seconds:use.seconds}:{})}};
   const used=pc.daily?.innateUsed?.[key]??0,remaining=use.card?cardsLeft(pc.daily,link.id,use.equipmentId,use.spellName):use.frequency==='daily'?(Number.isSafeInteger(used)&&(used===0||used===1&&oneMoreItemSpell(pc,use,key))?1:0):Infinity;
   out.push({key,kind:'item',casterIndex:-1,spell,ranks:[],defaultRank:rank,remaining,usable:remaining>0&&(use.mode!=='spellheart'||heartReady(pc,link.id))&&(link.utility||inHand(pc,link.id,use)),activationItemId:link.id});
  });
 }
 return out;
}
/** An item spell must retain its exact source, cost, rank policy, and uniquely
 * owned physical activation link. */
export function itemActivationBound(spell:SpellEntry,row:{sourceId:string;target:string}|undefined,caster:CasterLike):boolean{
 const a=spell.itemActivation,use=activationOf(a);
 return !!a&&!!use&&use.recipient!=='utility'&&!!row&&row.target===(use.recipient==='bearer'?'ally':use.recipient)&&use.spellSourceId===row.sourceId&&castRank(use,caster.level)===a.rank&&use.cost===a.cost&&use.recipient===a.recipient&&use.mode===a.mode&&use.seconds===a.seconds&&use.activationName===a.activationName&&
  (use.mode!=='spellheart'||ownSpellcasting(caster).length>0&&heartReady(caster,a.carriedItemId))&&
  inHand(caster,a.carriedItemId,use)&&
  (use.mode!=='innate-cantrip'||spell.tradition===use.tradition&&spell.isCantrip===true)&&
  JSON.stringify(use.traits)===JSON.stringify(a.traits)&&caster.carriedItems?.filter(i=>i.id===a.carriedItemId).length===1&&caster.carriedItems.some(i=>i.id===a.carriedItemId&&i.spellActivation?.equipmentId===use.equipmentId&&holdsCard(use,i.spellActivation.madeFor));
}
/** The activation's own traits replace the spell's casting traits, unless the
 * activation is to Cast a Spell. */
export function itemActivationTraits(spellTraits:readonly string[],a:NonNullable<SpellEntry['itemActivation']>):string[]{
 if(a.mode==='spellheart')return [...new Set(spellTraits)];
 return [...new Set([...spellTraits.filter(t=>t!=='concentrate'&&t!=='manipulate'),...a.traits])];
}
/** Whether each copy of the item casts this once a day. */
export const itemSpellIsDaily=(a:SpellEntry['itemActivation']):boolean=>activationOf(a)?.frequency==='daily';
/** Whether casting it draws a card for good. */
export const itemSpellDrawsCard=(a:SpellEntry['itemActivation']):boolean=>activationOf(a)?.card===true;
/** The spell attack modifier the item states, never its wearer's. */
export const itemActivationAttack=(a:SpellEntry['itemActivation']):number|undefined=>activationOf(a)?.attack;
/** An activated item that lists no DC of its own uses the standard DC for
 * its item level (GM Core level-based DCs); it never borrows the bearer's. */
export function itemActivationDC(a:NonNullable<SpellEntry['itemActivation']>):number|undefined{
 if(a.mode==='innate-cantrip')return undefined; // never substitute item level for an innate spell statistic
 const explicit=activationOf(a)?.dc;if(explicit!==undefined)return explicit;
 const level=lookupEquipment(a.equipmentId)?.l;
 return typeof level==='number'?getLevelDC(level):undefined;
}
