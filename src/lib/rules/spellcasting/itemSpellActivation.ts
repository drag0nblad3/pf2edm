import raw from '../../../data/compendium/reviewed-item-spell-activations.json';
import type {SpellEntry} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {resolveSpellEntry} from '../../pf2eCompendium';
import {getLevelDC} from '../../pf2eRules';
import type {CastOption,CasterLike} from './castOptions';

/** The physical worn item can authorize a fixed-rank activation or a
 * check-free innate cantrip. Both reuse the published spell program; the
 * latter keeps normal casting traits, targeting and automatic heightening. */
export interface ItemSpellActivation {equipmentId:string;activationName:string;cost:1|2|3;traits:string[];spellSourceId:string;spellName:string;rank:number;recipient:'bearer'|'ally'|'enemy'|'utility';invested:boolean;frequency?:'daily';dc?:number;mode?:'innate-cantrip';tradition?:'arcane'|'divine'|'occult'|'primal';resonant?:true}
const glyph:Record<number,string>={1:'A',2:'D',3:'T'};
const ordinal=(n:number)=>n+(n===1?'st':n===2?'nd':n===3?'rd':'th');
/** The reviewed row must restate its exact published source text; a changed
 * or unrelated record fails closed rather than borrowing the reviewed spell. */
function verified(r:ItemSpellActivation):boolean{
 const item=lookupEquipment(r.equipmentId),spell=lookupCompendiumSpell(r.spellName);
 if(!item||!spell||spell.sourceId!==r.spellSourceId||![1,2,3].includes(r.cost)||!Number.isSafeInteger(r.rank)||r.rank<1||r.rank>10)return false;
 if(item.type!=='equipment'||!item.usage?.startsWith('worn')||item.t.includes('invested')!==r.invested)return false;
 if(r.mode==='innate-cantrip'){
  // Worn spell grants are ordinary innate Cast a Spell actions, not fixed-rank
  // item activations. Admit only check-free cantrips whose native spell program
  // has the reviewed cost/traits and needs no caster attack or save statistic.
  if(r.recipient==='utility')return r.rank===1&&r.tradition!==undefined&&!r.frequency&&!r.resonant&&spell.r===0&&String(r.cost)===spell.a&&spell.t.includes('cantrip')&&!spell.sv&&!spell.t.includes('attack')&&JSON.stringify(r.traits)===JSON.stringify(spell.t.filter(t=>t==='concentrate'||t==='manipulate'))&&item.d.includes('cast @UUID[Compendium.pf2e.spells-srd.Item.'+r.spellName+'] as an innate '+r.tradition+' spell.');
  return r.recipient==='ally'&&r.rank===1&&r.tradition!==undefined&&spell.r===0&&String(r.cost)===spell.a&&spell.t.includes('cantrip')&&
   !spell.sv&& !spell.t.includes('attack')&&JSON.stringify(r.traits)===JSON.stringify(spell.t.filter(t=>t==='concentrate'||t==='manipulate'))&&
   (r.resonant===true
    ? item.n.startsWith('Aeon Stone (')&&item.d.split('\n').some(line=>/^((Its|The) resonant power )/.test(line)&&line.includes('cast @UUID[Compendium.pf2e.spells-srd.Item.'+r.spellName+'] as '+(r.tradition==='occult'||r.tradition==='arcane'?'an ':'a ')+r.tradition+' innate cantrip.')) 
    : item.d.includes('cast the @UUID[Compendium.pf2e.spells-srd.Item.'+r.spellName+'] cantrip as an '+r.tradition+' innate spell'));
 }
 if(r.recipient==='utility')return r.frequency==='daily'&&spell.r===r.rank&&Number.isSafeInteger(r.dc)&&r.dc!>0&&!r.tradition&&!r.resonant&&[glyph[r.cost],String(r.cost)].some(cost=>item.d.includes('Activate—'+r.activationName+' '+cost+' ('+r.traits.join(', ')+')'))&&item.d.includes('Frequency once per day')&&item.d.includes('effects of a @UUID[Compendium.pf2e.spells-srd.Item.'+r.spellName+'] spell (@Check[perception|dc:'+r.dc+']).');
 if(r.frequency==='daily')return r.recipient==='enemy'&&r.tradition===undefined&&!r.resonant&&spell.r===r.rank&&!!spell.sv&&
  Number.isSafeInteger(r.dc)&&r.dc!>0&&[glyph[r.cost],String(r.cost)].some(cost=>item.d.includes('Activate—'+r.activationName+' '+cost+' ('+r.traits.join(', ')+')'))&&
  item.d.includes('Frequency once per day')&&item.d.includes('casts a @UUID[Compendium.pf2e.spells-srd.Item.'+r.spellName+'] spell with a DC of '+r.dc+'.');
 if(r.recipient!=='bearer'||r.tradition!==undefined||r.resonant||r.dc!==undefined)return false;
 return item.d.includes('Activate—'+r.activationName+' '+glyph[r.cost]+' ('+r.traits.join(', ')+')')&&
  item.d.includes('targeted by a '+ordinal(r.rank)+'-rank @UUID[Compendium.pf2e.spells-srd.Item.'+r.spellName+'] spell');
}
// Verified lazily: the compendia are not initialized while modules load.
let reviewed:Map<string,ItemSpellActivation>|undefined;
export function reviewedItemSpellActivation(equipmentId:string|undefined):ItemSpellActivation|undefined{
 if(!equipmentId)return;
 reviewed??=new Map((raw.records as ItemSpellActivation[]).filter(verified).map(r=>[r.equipmentId,r]));
 return reviewed.get(equipmentId);
}
/** One activation option per carried activation link. The spell keeps its
 * published identity and traits; exact source, cost, rank policy and
 * recipient scope travel on `itemActivation`. */
export function itemActivationCastOptions(pc:CasterLike):CastOption[]{
 const out:CastOption[]=[];
 // Utility-only grants are consumed by the authored exploration route. Do
 // not advertise a battlefield action for a spell with no native program.
 const utilityLinks=(pc.inventory??[]).flatMap(item=>{
  const row=reviewedItemSpellActivation(item.equipmentSourceId),source=row&&lookupEquipment(row.equipmentId);
  return row?.recipient==='utility'&&source?.n===item.name&&item.quantity===1&&item.carryState==='worn'&&(!row.invested||item.invested)&&!item.containerId&&!item.linkedWeaponId&&!item.linkedConsumableId&&!item.linkedShield&&!item.aeonSocketId&&pc.inventory!.filter(i=>i.id===item.id).length===1?
   [{id:item.id,spellActivation:{equipmentId:row.equipmentId}}]:[];
 });
 const links=[...(pc.carriedItems??[]).filter(i=>reviewedItemSpellActivation(i.spellActivation?.equipmentId)?.recipient!=='utility'),...utilityLinks];
 for(const link of links){
  const review=reviewedItemSpellActivation(link.spellActivation?.equipmentId);
  if(!review||links.filter(i=>i.id===link.id).length!==1)continue;
  // Resolve from the published base rank; innate grants heighten normally.
  const hit=lookupCompendiumSpell(review.spellName);
  if(!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)continue;
  const rank=review.mode==='innate-cantrip'?Math.ceil(pc.level/2):review.rank;
  const base=resolveSpellEntry(review.spellName,hit?.r===0?0:rank,review.tradition??'arcane',pc.level);
  if(base.publishedSpellSourceId!==review.spellSourceId)continue;
  const spell:SpellEntry={...base,id:base.id+'-item-'+link.id,rank,actions:review.cost,
   itemActivation:{equipmentId:review.equipmentId,carriedItemId:link.id,activationName:review.activationName,rank,cost:review.cost,traits:[...review.traits],recipient:review.recipient,...(review.mode?{mode:review.mode}:{})}};
  const key='item:'+link.id,used=pc.daily?.innateUsed?.[key]??0;
  const remaining=review.frequency==='daily'?(Number.isSafeInteger(used)&&used===0?1:0):Infinity;
  out.push({key,kind:'item',casterIndex:-1,spell,ranks:[],defaultRank:rank,remaining,usable:remaining>0,activationItemId:link.id});
 }
 return out;
}
/** A reviewed item spell must retain its exact source, cost, rank policy,
 * and uniquely owned physical activation link. */
export function itemActivationBound(spell:SpellEntry,row:{sourceId:string;target:string}|undefined,caster:CasterLike):boolean{
 const a=spell.itemActivation,review=reviewedItemSpellActivation(a?.equipmentId);
 return !!a&&!!review&&review.recipient!=='utility'&&!!row&&row.target===(review.recipient==='enemy'?'enemy':'ally')&&review.spellSourceId===row.sourceId&&(review.mode==='innate-cantrip'?Math.ceil(caster.level/2):review.rank)===a.rank&&review.cost===a.cost&&review.recipient===a.recipient&&review.mode===a.mode&&review.activationName===a.activationName&&
  (review.mode!=='innate-cantrip'||spell.tradition===review.tradition&&spell.isCantrip===true)&&
  JSON.stringify(review.traits)===JSON.stringify(a.traits)&&caster.carriedItems?.filter(i=>i.id===a.carriedItemId).length===1&&caster.carriedItems.some(i=>i.id===a.carriedItemId&&i.spellActivation?.equipmentId===review.equipmentId);
}
/** The activation's own traits replace the spell's casting traits. */
export function itemActivationTraits(spellTraits:readonly string[],a:NonNullable<SpellEntry['itemActivation']>):string[]{
 return [...new Set([...spellTraits.filter(t=>t!=='concentrate'&&t!=='manipulate'),...a.traits])];
}
/** An activated item that lists no DC of its own uses the standard DC for
 * its item level (GM Core level-based DCs); it never borrows the bearer's. */
export function itemActivationDC(a:NonNullable<SpellEntry['itemActivation']>):number|undefined{
 if(a.mode==='innate-cantrip')return undefined; // never substitute item level for an innate spell statistic
 const explicit=reviewedItemSpellActivation(a.equipmentId)?.dc;if(explicit!==undefined)return explicit;
 const level=lookupEquipment(a.equipmentId)?.l;
 return typeof level==='number'?getLevelDC(level):undefined;
}
