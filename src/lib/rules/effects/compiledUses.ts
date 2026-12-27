import type {ActionDefinition,EffectDefinition,Json} from '../core/contracts';
import type {TimedGrant} from '../../compendium/compiledSpells';
import {itemEntries} from '../imports/compiledEntries';
import {WEAPON_SURGE,wieldedUsage,type WeaponSurge} from './weaponDamage';
import {ITEM_HEAL,ITEM_TIMED,compiledGrants,type CompiledDose} from './compiledDoses';

/** One saving throw, checked in full by the live definition validator before any use. */
export const ITEM_SAVE='save.activity';
export const ITEM_SPELL='item.spell',ITEM_CHECK_BONUS='item.check-bonus',ITEM_FEINT='item.feint',ITEM_DEFLECT='reaction.check-modifier',ITEM_BENEFIT='item.timed-benefit',ITEM_RESTORE='item.restore';
/** What an activation gives its user or the allies around them, and until when. */
export interface ItemBenefit {readonly recipients:{readonly to:'self'}|{readonly to:'ally';readonly rangeFt:number}|{readonly to:'allies';readonly areaFt:number;readonly self:boolean;readonly sense?:'see'|'hear'};readonly seconds?:number;readonly until?:'end-of-next-turn'|'start-of-next-turn';/** Using it again takes it from whoever had it. */readonly replaces?:true;readonly grants:readonly TimedGrant[]}
/** A spell that an item casts, or lets its owner cast. */
export interface ItemSpell {readonly spell:string;readonly rank?:number;readonly on:'wearer'|'choice';readonly dc?:number;readonly attack?:number;readonly seconds?:number;readonly innate?:true;readonly tradition?:'arcane'|'divine'|'occult'|'primal';readonly resonant?:true;
 /** Activated with the Cast a Spell activity, by a spellcaster only. */
 readonly spellheart?:true}
/** What its owner must have ready: an empty hand, or the weapon loaded. */
export type ItemRequirement='self:free-hand'|'item:loaded';
/** One thing an owned item does when its owner activates it. */
export interface CompiledUse {
 readonly id:string;readonly sourceId:string;readonly name:string;
 readonly kind:'action'|'reaction'|'free';readonly cost:number;readonly traits:readonly string[];
 readonly requires?:ItemRequirement;
 /** How often each copy can be used; absent when it has no limit. */
 readonly every?:'day'|number;
 /** The limit this use shares with the item's other uses, when it does. */
 readonly sharedLimit?:string;
 readonly invested:boolean;
 /** Where the item is worn or held, as its entry prints it. */
 readonly usage:string;
 /** Healing for its user alone, and conditions whose values it lowers by 1. */
 readonly restore?:{readonly formula:string;readonly eases:readonly string[]};
 readonly heal?:string;readonly benefit?:ItemBenefit;readonly timed?:CompiledDose;readonly spell?:ItemSpell;
 readonly checkBonus?:{readonly value:number;readonly againstFear?:number;readonly seconds:number};
 /** Until the end of the turn, what the weapon deals instead of its ordinary extra damage. */
 readonly surge?:WeaponSurge;
 /** One save against an area or creature, settled like any other activity with a save. */
 readonly save?:Readonly<Record<string,Json>>;
 readonly deflect?:number;readonly feint?:{readonly condition:'Dazzled';readonly rounds:number};
}
function benefit(effect:EffectDefinition,id:string):Pick<CompiledUse,'heal'|'restore'|'timed'|'benefit'|'spell'|'surge'|'save'|'checkBonus'|'deflect'|'feint'>{
 const d=effect.data as Readonly<Record<string,Json>>;
 switch(effect.type){
  case ITEM_HEAL:if(d.target==='adjacent-willing')return {heal:String(d.formula)};break;
  case ITEM_RESTORE:return {restore:{formula:String(d.formula),eases:d.eases as unknown as readonly string[]}};
  case ITEM_TIMED:{const grants=d.target==='wearer'?compiledGrants(d.grants):undefined;if(grants)return {timed:{...grants,seconds:Number(d.seconds),category:'worn'}};break;}
  case WEAPON_SURGE:return {surge:d as unknown as WeaponSurge};
  case ITEM_SAVE:return {save:d};
  case ITEM_BENEFIT:return {benefit:d as unknown as ItemBenefit};
  case ITEM_SPELL:return {spell:d as unknown as ItemSpell};
  case ITEM_CHECK_BONUS:if(d.target==='touched'&&d.type==='status'&&JSON.stringify(d.checks)==='["attack","perception","save","skill"]')return {checkBonus:{value:Number(d.value),seconds:Number(d.seconds),...(d.againstFear?{againstFear:Number(d.againstFear)}:{})}};break;
  case ITEM_DEFLECT:if(d.selector==='ac'&&d.type==='circumstance'&&d.scope==='triggering-check')return {deflect:Number(d.value)};break;
  case ITEM_FEINT:if(d.condition==='dazzled')return {feint:{condition:'Dazzled',rounds:Number(d.rounds)}};
 }
 throw Error('Unsupported compiled use: '+id);
}
const requirement=(needs:NonNullable<ActionDefinition['requirements']>,id:string):ItemRequirement=>{
 const [only]=needs,option=only&&'option' in only?only.option:undefined;
 if(needs.length!==1||option!=='self:free-hand'&&option!=='item:loaded')throw Error('Unsupported compiled requirement: '+id);
 return option;
};
const uses=new Map<string,readonly CompiledUse[]>(itemEntries.filter(e=>e.worn||e.actions[0]?.effects[0]?.type===WEAPON_SURGE).flatMap(entry=>entry.actions.length?[[entry.sourceId,entry.actions.map((a):CompiledUse=>{
 if(a.effects.length!==1)throw Error('Unsupported compiled use: '+a.id);
 const spent=a.costs.find(c=>c.resource==='actions'||c.resource==='reaction'),pool=entry.resources.find(r=>a.costs.some(c=>c.resource===r.id)),trigger=entry.triggers.find(t=>t.actionId===a.id);
 const limit=pool?.recovery;
 if(pool&&(pool.max!==1||limit?.kind!=='daily-preparations'&&limit?.kind!=='seconds'))throw Error('Unsupported compiled limit: '+a.id);
 return {id:a.id,sourceId:entry.sourceId,name:a.source.name,kind:spent?.resource==='reaction'?'reaction':trigger?'free':'action',cost:spent?.resource==='actions'?spent.amount:0,
  traits:(a.traits.action??[]).map(t=>t.id),...(a.requirements?{requires:requirement(a.requirements,a.id)}:{}),...(limit?{every:limit.kind==='seconds'?limit.seconds:'day' as const}:{}),...(pool&&entry.actions.filter(o=>o.costs.some(c=>c.resource===pool.id)).length>1?{sharedLimit:pool.id}:{}),invested:entry.worn?.invested??false,usage:entry.worn?.usage??wieldedUsage,...benefit(a.effects[0],a.id)};
})] as const]:[]));
/** Everything a worn item, shield or magic weapon does when activated, from its compiled entry. */
export const compiledUses=(sourceId:string|undefined):readonly CompiledUse[]=>sourceId===undefined?[]:uses.get(sourceId)??[];
export const allCompiledUses:readonly CompiledUse[]=[...uses.values()].flat();
/** The timed grant each such item gives its wearer. An item has at most one. */
export const compiledWornGrants:Readonly<Record<string,CompiledDose>>=Object.fromEntries(allCompiledUses.flatMap(u=>u.timed?[[u.sourceId,u.timed]]:[]));
