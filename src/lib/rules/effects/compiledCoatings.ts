import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import type {Combatant,ConditionInstance,ConsumableItem,WeaponAttack} from '../../../types/pf2e';
import type {RuleSource} from '../core/contracts';
import {ammunitionBaneTypes} from './compiledAmmunition';
import {itemEntries} from '../imports/compiledEntries';
import type {NumericModifier} from '../resolution/modifiers';
import {weaponHeld} from '../../playerEquipmentRules';
import {effectiveRunicWeapon} from '../../playerRules';
import {withSpellheart} from './spellhearts';
import {BANE_TYPES,lookupWeaponPropertyRune,weaponHasPropertyRune,weaponPropertyRuneEntry} from '../integration/propertyRuneCatalog';

export const ITEM_COATING='item.coating';
/** What one application grants the coated weapon, worn armor or creature. */
export interface CompiledCoating {source:RuleSource;seconds:number;
 /** What an application without a weapon goes on: worn armor, the user's own
  * body, or any willing creature. */
 on?:'armor'|'self'|'creature';weapon?:true;
 resistance?:{types:readonly string[];value:number};escapeBonus?:number;
 /** Status bonus to land Speed: doubled downhill, lost on difficult ground. */
 skating?:number;
 /** Circumstance bonus to AC, and damage prevented by the first physical attack or Force Barrage. */
 ward?:{ac:number;prevents:number};
 /** Healing on application, plus recent fire damage up to a limit. */
 healing?:{formula:string;recentFire:number};
 /** An immediate attempt to counteract paralysis; the strongest form also ends petrification. */
 paralysis?:{rank:number;modifier:number;petrified?:true};
 /** Fast healing that waits for the first damage, then lasts this many rounds. */
 fastHealing?:{value:number;rounds:number};
 /** Fundamental runes: +N potency with N extra dice, or +N potency with +N resilient. */
 tier?:1|2|3;propertyRune?:string;trait?:'nonlethal';
 /** A bane oil: only one may be on a weapon, and most name a chosen type. */
 bane?:'chosen'|'fixed';
 /** Only melee weapons that deal piercing or slashing damage. */
 edged?:true;
 /** Only a melee weapon of the one applying it. */
 ownMelee?:true;
 /** The coated weapon cannot harm a creature that has a body. */
 onlyIncorporeal?:true;
 /** Actions to apply it; one unless stated. */
 actions?:3}
const ranks={1:1,2:6,3:9} as const;
type BodyGrant=Pick<CompiledCoating,'on'|'resistance'|'escapeBonus'|'fastHealing'|'skating'|'ward'|'healing'|'paralysis'>;
const positive=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>0;
function bodyGrant(d:Readonly<Record<string,unknown>>):BodyGrant|undefined{
 const types=[d.damageType].flat();
 if(positive(d.resistance)&&types.length&&types.every((t):t is string=>typeof t==='string'))return {on:'creature',resistance:{types,value:d.resistance}};
 if(positive(d.skating))return {on:'self',skating:d.skating};
 if(positive(d.ac)&&positive(d.prevents))return {on:'creature',ward:{ac:d.ac,prevents:d.prevents}};
 if(typeof d.healing==='string'&&(d.recentFire===undefined||positive(d.recentFire)))return {on:'creature',healing:{formula:d.healing,recentFire:d.recentFire??0}};
 if(positive(d.rank)&&positive(d.modifier))return {on:'creature',paralysis:{rank:d.rank,modifier:d.modifier,...(d.petrified===true?{petrified:true as const}:{})}};
 if(positive(d.escapeBonus))return {on:'armor',escapeBonus:d.escapeBonus};
 if(positive(d.fastHealing)&&positive(d.rounds))return {on:'self',fastHealing:{value:d.fastHealing,rounds:d.rounds}};
}
const coatings=new Map<string,CompiledCoating>(itemEntries.flatMap(entry=>{
 const [action]=entry.actions,[effect]=action?.effects??[];
 if(!action?.effects.some(e=>e.type===ITEM_COATING))return [];
 const {target,seconds,tier,propertyRune:named,trait,edged,melee,ownWeapon,onlyIncorporeal}=effect.data,chosen=named==='bane',propertyRune=chosen?'bane-dragon':named,body=bodyGrant(effect.data),costs=action.costs.find(c=>c.resource==='actions')?.amount;
 const readable=action.effects.length===1&&(costs===1||costs===3)&&(melee===true)===(ownWeapon===true)&&(action.traits.action??[]).some(t=>t.id==='manipulate')&&Number.isSafeInteger(seconds)&&(Number(seconds)>=6||seconds===0&&(!!body?.paralysis||body?.healing?.recentFire===0))&&Number(seconds)%6===0&&
  (body?target===body.on:target==='weapon'||target==='weapon-or-armor'&&tier!==undefined)&&[tier,propertyRune,trait,body].filter(v=>v!==undefined).length===1&&
  (tier===undefined||tier===1||tier===2||tier===3)&&(propertyRune===undefined||!!lookupWeaponPropertyRune(String(propertyRune)))&&(trait===undefined||trait==='nonlethal');
 if(!readable)throw Error('Unsupported compiled coating: '+entry.sourceId);
 return [[entry.sourceId,{source:action.source,seconds:Number(seconds),...(body??{weapon:true as const,...(target==='weapon-or-armor'?{on:'armor' as const}:{})}),
  ...(tier?{tier:tier as 1|2|3}:{}),...(propertyRune?{propertyRune:chosen?'bane':String(propertyRune),...(chosen?{bane:'chosen' as const}:String(propertyRune).startsWith('bane-')?{bane:'fixed' as const}:{})}:{}),...(edged===true?{edged:true as const}:{}),...(melee===true?{ownMelee:true as const}:{}),...(onlyIncorporeal===true?{onlyIncorporeal:true as const}:{}),...(costs===3?{actions:3 as const}:{}),...(trait?{trait:'nonlethal' as const}:{})}] as const];
}));
export const compiledCoating=(sourceId:string|undefined):CompiledCoating|undefined=>sourceId===undefined?undefined:coatings.get(sourceId);

/** Physical stock of a published oil whose use compiled in full. */
export function coatingStock(record:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 if(!record||lookupEquipment(record.id)!==record||!compiledCoating(record.id)||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:record.n,equipmentSourceId:record.id,category:'other',quantity,usedThisSession:0,itemLevel:record.l,traits:record.t};
}
/** An owned oil with no authored effect that could replace the published one. */
export function isCoatingDose(item:ConsumableItem|undefined):boolean{
 return !!item&&item.category==='other'&&!!compiledCoating(item.equipmentSourceId)&&!item.infused&&!item.quickAlchemyExpiry&&!item.healFormula&&!item.damageFormula&&
  !item.appliesConditionToSelf&&!item.appliesConditionToTarget&&!item.partyBuffCondition&&!item.riderManual;
}
/** A bane oil or bane ammunition comes in one form per creature type. Shops and loot do not say
 * which, so its owner records the type once, before it can be used. */
export const baneTypeChoices=(item:ConsumableItem|undefined):readonly string[]=>compiledCoating(item?.equipmentSourceId)?.bane==='chosen'?BANE_TYPES:ammunitionBaneTypes(item)??[];
export function needsBaneType(item:ConsumableItem|undefined):boolean{
 const types=baneTypeChoices(item);
 return types.length>0&&!types.includes(item!.baneType??'');
}
export function recordBaneType(items:readonly ConsumableItem[],id:string,type:string):ConsumableItem[]{
 const chosen=BANE_TYPES.find(t=>t===type);
 return items.map(i=>i.id===id&&chosen&&baneTypeChoices(i).includes(chosen)&&needsBaneType(i)?{...i,baneType:chosen}:i);
}
/** What this exact jar or marker grants, with its recorded type filled in. */
export function boundCoating(sourceId:string|undefined,baneType:string|undefined):CompiledCoating|undefined{
 const coating=compiledCoating(sourceId);
 if(coating?.bane!=='chosen')return coating;
 return BANE_TYPES.some(t=>t===baneType)?{...coating,propertyRune:'bane-'+baneType}:undefined;
}

/** A live coating names its published source; what it grants is always read
 * from that source, never from the marker. Without a weapon it is on armor. */
function active(actor:Pick<Combatant,'conditions'>,on:(c:ConditionInstance)=>boolean):CompiledCoating[]{
 return actor.conditions.flatMap(c=>{const coating=c.name==='Item Coating'&&on(c)?boundCoating(c.sourceId,c.baneType):undefined;return coating?[coating]:[];});
}
export function coatWeapon(w:WeaponAttack,coating:CompiledCoating):WeaponAttack{
 if(coating.tier)return effectiveRunicWeapon(w,ranks[coating.tier]);
 if(coating.trait)return w.traits.some(t=>t.trim().toLowerCase()===coating.trait)?w:{...w,traits:[...w.traits,coating.trait]};
 const spec=lookupWeaponPropertyRune(coating.propertyRune!)!;
 // The benefits of a rune the weapon already bears do not apply twice, and
 // two bane effects against the same creatures are one rune.
 const same=w.propertyRunes.some(r=>{const other=lookupWeaponPropertyRune(r.name)?.targetTraits;return !!other&&other.join()===spec.targetTraits?.join();});
 return same||weaponHasPropertyRune(w,spec.key)?w:{...w,propertyRunes:[...w.propertyRunes,weaponPropertyRuneEntry(spec)]};
}
export function projectWeaponCoatings(actor:Combatant):Combatant{
 if(!actor.conditions.some(c=>(c.name==='Item Coating'||c.name==='Spellheart')&&c.weaponId))return actor;
 return {...actor,weapons:actor.weapons.map(w=>withSpellheart(actor,active(actor,c=>c.weaponId===w.id).reduce(coatWeapon,w)))};
}
/** Whether an oil keeps this weapon from harming the target: it has a body. */
export const coatingSparesTarget=(attacker:Partial<Pick<Combatant,'conditions'>>,weaponId:string,targetTraits:readonly string[]|undefined):boolean=>
 active({conditions:attacker.conditions??[]},c=>c.weaponId===weaponId).some(c=>c.onlyIncorporeal)&&!targetTraits?.some(t=>t.trim().toLowerCase()==='incorporeal');
/** Weapons whose rune, etched or from an oil, quickens the one wielding them. */
export function quickstrikeWeapons(actor:Combatant):string[]{
 if(!actor.weapons?.length)return [];
 return projectWeaponCoatings(actor).weapons.filter(w=>w.propertyRunes?.some(r=>lookupWeaponPropertyRune(r.name)?.quickened)&&weaponHeld(actor,w)).map(w=>w.id);
}
/** Potency and resilient tier a coating currently gives the worn armor. */
export const coatedArmorTier=(actor:Partial<Pick<Combatant,'conditions'>>):number=>
 Math.max(0,...active({conditions:actor.conditions??[]},c=>!c.weaponId).map(c=>c.on==='armor'?c.tier??0:0));
const onBody=(conditions:readonly ConditionInstance[]|undefined)=>active({conditions:[...conditions??[]]},c=>!c.weaponId);
export const coatingResistances=(conditions:readonly ConditionInstance[]|undefined)=>onBody(conditions).flatMap(({resistance:r})=>r?r.types.map(type=>({type,value:r.value})):[]);
/** Slippery armor helps only Acrobatics to Escape or Squeeze. */
export function coatingSkillModifiers(conditions:readonly ConditionInstance[]|undefined,skill:string,action:string|undefined):NumericModifier[]{
 const scope=action?.trim().toLowerCase().replace(/^basic:/,'');
 return skill==='acrobatics'&&(scope==='escape'||scope==='squeeze')?onBody(conditions).flatMap(c=>c.escapeBonus?[{source:c.source.id,type:'item' as const,value:c.escapeBonus}]:[]):[];
}
/** A fast healing oil waits, timed by the clock, until its wearer takes damage;
 * from then on the same marker counts its rounds of healing. */
const waiting=(c:ConditionInstance)=>c.name==='Item Coating'&&!!compiledCoating(c.sourceId)?.fastHealing&&c.value===undefined;
export function startCoatingFastHealing(actor:Combatant,turnOwnerId:string|undefined):Combatant{
 if(!actor.conditions.some(waiting))return actor;
 return {...actor,conditions:actor.conditions.map(c=>{
  if(!waiting(c))return c;
  const {value,rounds}=compiledCoating(c.sourceId)!.fastHealing!;
  // The turn being taken does not use up one of the rounds.
  return {name:c.name,sourceId:c.sourceId,value,durationRounds:rounds+Number(actor.id===turnOwnerId),expiresOnId:actor.id,expiresAt:'end' as const};
 })};
}
export const coatingFastHealing=(conditions:readonly ConditionInstance[])=>conditions.flatMap(c=>{
 const healing=c.name==='Item Coating'&&!waiting(c)?compiledCoating(c.sourceId)?.fastHealing:undefined;
 return healing&&c.value===healing.value&&(c.durationRounds??0)>0?[{sourceId:c.sourceId!,amount:healing.value}]:[];
});
/** A coating measured by the clock outlasts the encounter it was applied in. */
export const isPersistentCoating=(c:ConditionInstance):boolean=>c.name==='Item Coating'&&!!compiledCoating(c.sourceId)&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&
 c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined;

/** Speed from skating oil. A route decides the marker's value (see
 * `skateForPath`); before one is chosen the ordinary flat bonus shows. */
export const skatingBonus=(conditions:readonly ConditionInstance[]|undefined):number=>Math.max(0,...onBody(conditions).map(c=>c.skating??0));
export function coatingSpeedModifiers(conditions:readonly ConditionInstance[]):NumericModifier[]{
 return conditions.flatMap(c=>{const bonus=c.name==='Item Coating'&&!c.weaponId?compiledCoating(c.sourceId)?.skating:undefined;return bonus?[{source:c.sourceId!,type:'status' as const,value:c.value??bonus}]:[];});
}
export const skatingAt=<T extends Pick<Combatant,'conditions'>>(actor:T,value:number):T=>({...actor,conditions:actor.conditions.map(c=>c.name==='Item Coating'&&!c.weaponId&&compiledCoating(c.sourceId)?.skating?{...c,value}:c)});
export const coatingWard=(conditions:readonly ConditionInstance[]|undefined)=>onBody(conditions).flatMap(c=>c.ward?[c.ward]:[])[0];
export const endCoatingWard=(conditions:readonly ConditionInstance[])=>conditions.filter(c=>!(c.name==='Item Coating'&&compiledCoating(c.sourceId)?.ward));
/** Fire damage is remembered only while someone carries an oil that reads it. */
export const remembersFire=(state:readonly Combatant[])=>state.some(c=>c.consumables?.some(i=>i.quantity>i.usedThisSession&&!!compiledCoating(i.equipmentSourceId)?.healing?.recentFire));
export const recentFireMarker=(ownerId:string,value:number):ConditionInstance=>({name:'Recent Fire Damage',value,durationRounds:10,expiresOnId:ownerId,expiresAt:'start'});
