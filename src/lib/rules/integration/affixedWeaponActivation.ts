import {projectTemporaryPropertyRunes} from './nativePrimitiveWeaponRuneUpgrade';
import {spendItemUse} from '../resolution/itemUses';
import {projectOwnedLengthMode} from '../../weaponEquipmentFacts';
import {projectHandwraps,projectWornFundamentalMirror} from './handwrapsRunes';
import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {canActivateAffixed,unspentAffixed} from './affixedDose';
import {weaponReady} from '../../playerEquipmentRules';
import {runicWeaponEligible,effectiveRunicWeapon} from '../../playerRules';
import { affixedActivation, affixedActivationTriggered, type AffixedActivation, type PreciousMetal } from '../effects/compiledTalismans';
import {projectReadyAmmunition} from '../effects/compiledAmmunition';
import {projectWeaponCoatings} from '../effects/compiledCoatings';
import {lookupWeaponPropertyRune,weaponRuneGrants} from './propertyRuneCatalog';
import type {NumericModifier} from '../resolution/modifiers';
import {talismanFits} from './talismanStock';
import {criticalSpecializationActive,grantedCriticalSpecializationSupported} from './criticalSpecialization';

export const AFFIXED_WEAPON_ACTIVATION='strike.affixed-weapon-activation';
export const AFFIXED_WEAPON_WINDOW='affixed-weapon-activation';
/** Opened on a hit, once the final degree is known. */
export const AFFIXED_HIT_WINDOW='affixed-weapon-hit';
const windows:Readonly<Record<string,RuleEvent['type']>>={[AFFIXED_WEAPON_WINDOW]:'check.before',[AFFIXED_HIT_WINDOW]:'check.degree'};
/** A weapon's item level: its own, or that of its best rune when higher. */
export const weaponItemLevel=(w:WeaponAttack):number=>Math.max(w.sourceItemLevel??0,[0,2,10,16][w.potency??0]??0,[0,4,12,19][w.striking??0]??0,...w.propertyRunes.map(r=>lookupWeaponPropertyRune(r.name)?.itemLevel??0));
const LASTING=10;
/** Effects that stay on the weapon for a minute, not only for one Strike. */
const lasts=(a:AffixedActivation)=>!!(a.weaponTraits||a.ghostTouch||a.damageBonus||a.material);
const targeted=(a:AffixedActivation)=>!!(a.ghostTouch||a.damageBonus);
export function affixedWeaponDose(actor:Combatant,weaponId:string){
 if(!canActivateAffixed(actor))return;
 const weapons=actor.weapons.filter(w=>w.id===weaponId),weapon=weapons[0];
 if(weapons.length!==1||!runicWeaponEligible(weapon)||!weaponReady(actor,weapon))return;
 const dose=unspentAffixed(actor,(actor.carriedItems??[]).filter(i=>i.affixedToWeaponId===weaponId));
 if(!dose||!talismanFits(dose.stock.equipmentSourceId,weapon))return;
 const {stock,link}=dose;
 return {stock,link,activation:affixedActivation(stock.equipmentSourceId)!,weapon};
}
/** The weapon behind this Strike's activation: the attacker's own, or any the
 * target wields whose talisman answers being hit. */
function answering(state:readonly Combatant[],trigger:RuleEvent){
 const actor=state.find(c=>c.id===trigger.actorId),target=state.find(c=>c.id===trigger.targetIds[0]);
 return [...(actor&&typeof trigger.data.weaponId==='string'?[{owner:actor,weaponId:trigger.data.weaponId}]:[]),
  ...(target&&target.id!==actor?.id?[...new Set((target.carriedItems??[]).flatMap(i=>i.affixedToWeaponId??[]))].map(weaponId=>({owner:target,weaponId})):[])];
}
export function affixedWeaponChoices(state:readonly Combatant[],trigger:RuleEvent,g:StrikeGeometry):ReactionChoice[]{
 const instance=trigger.instance,actor=state.find(c=>c.id===trigger.actorId),target=state.find(c=>c.id===trigger.targetIds[0]),window=String(trigger.data.window);
 if(!g.defensiveWindows||!Object.hasOwn(windows,window)||trigger.type!==windows[window]||!actor||!instance||instance.actorId!==actor.id||
    trigger.id!==instance.id+':window:'+trigger.type+':'+window||!target||target.defeated)return [];
 const {degree,offGuard}=trigger.data;
 return answering(state,trigger).flatMap(({owner,weaponId})=>{
  const own=owner.id===actor.id;
  if(own&&(instance.mode!=='ordinary'||instance.actionId!=='basic:strike'||g.turnOwnerId!==actor.id))return [];
  const dose=affixedWeaponDose(owner,weaponId);
  if(!dose)return [];
  const {activation,weapon}=dose;
  // Nothing to gain from an effect the critical hit already has, and one the game cannot settle is never sold.
  if(activation.criticalSpecialization&&(criticalSpecializationActive(actor,weapon,target,offGuard===true)||!grantedCriticalSpecializationSupported(actor,weapon)))return [];
  if(activation.ghostTouch&&weaponRuneGrants(weapon,'ghostTouch'))return [];
  return affixedActivationTriggered(activation,{actorId:actor.id,targetId:target.id,ownerId:owner.id,event:trigger.type,...(typeof degree==='string'?{degree}:{}),offGuard:offGuard===true,targetTraits:target.traits})?
   [{id:JSON.stringify([trigger.id,owner.id,dose.stock.id]),eventId:trigger.id,reactorId:owner.id,actionId:dose.stock.equipmentSourceId!}]:[];
 });
}
export function affixedWeaponActivationChange(state:readonly Combatant[],choice:ReactionChoice,trigger:RuleEvent,g:StrikeGeometry):StateChange{
 if(!affixedWeaponChoices(state,trigger,g).some(c=>c.id===choice.id&&c.actionId===choice.actionId&&c.reactorId===choice.reactorId))throw Error('Affixed weapon activation unavailable');
 const actor=state.find(c=>c.id===choice.reactorId)!,weaponId=answering(state,trigger).find(a=>a.owner.id===actor.id&&affixedWeaponDose(actor,a.weaponId)?.stock.id===(JSON.parse(choice.id) as string[])[2])!.weaponId,dose=affixedWeaponDose(actor,weaponId)!;
 const againstId=targeted(dose.activation)?actor.id===trigger.actorId?trigger.targetIds[0]:trigger.actorId:undefined;
 return {id:choice.id+':activate',type:AFFIXED_WEAPON_ACTIVATION,entityId:actor.id,
  source:{id:dose.stock.equipmentSourceId!,kind:'item',name:dose.stock.name},
  data:{eventId:trigger.id,weaponId,stockId:dose.stock.id,previousUses:dose.stock.usedThisSession,...(againstId?{againstId}:{}),round:g.round,encounterId:g.encounter.id}};
}
export function applyAffixedWeaponActivation(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data,actor=state.find(c=>c.id===change.entityId);
 if(!actor||change.type!==AFFIXED_WEAPON_ACTIVATION||change.source.kind!=='item'||
    typeof d.weaponId!=='string'||typeof d.eventId!=='string'||!Object.entries(windows).some(([window,type])=>String(d.eventId).endsWith(':window:'+type+':'+window))||
    d.round!==g.round||d.encounterId!==g.encounter.id)throw Error('Invalid affixed activation receipt');
 const dose=affixedWeaponDose(actor,d.weaponId);
 if(!dose||d.stockId!==dose.stock.id||d.previousUses!==dose.stock.usedThisSession||change.source.id!==dose.stock.equipmentSourceId||
    change.source.name!==dose.stock.name||change.id!==JSON.stringify([d.eventId,actor.id,dose.stock.id])+':activate')throw Error('Unbound affixed activation receipt');
 const consumables=spendItemUse(actor,dose.stock.id).consumables,{runeRank:rank,weakness}=dose.activation,against=d.againstId;
 if(targeted(dose.activation)!==(against!==undefined)||against!==undefined&&!state.some(c=>c.id===against&&c.id!==actor.id))throw Error('Affixed activation names the wrong creature');
 if(!targeted(dose.activation)&&g.turnOwnerId!==actor.id)throw Error('Invalid affixed activation receipt');
 if(!String(d.eventId).endsWith(':'+dose.activation.event+':'+(dose.activation.event==='check.before'?AFFIXED_WEAPON_WINDOW:AFFIXED_HIT_WINDOW)))throw Error('Affixed activation answered the wrong window');
 // Extra damage and specialization belong to the triggering hit; the rest stays.
 const shared={sourceId:change.source.id,applicationId:dose.stock.id,expiresOnId:actor.id};
 const effect:ConditionInstance|undefined=rank?{name:'Runic Weapon',...shared,weaponId:d.weaponId,value:rank,durationRounds:1,expiresAt:'end'}:
  lasts(dose.activation)?{name:'Consumable Effect',...shared,weaponId:d.weaponId,...(against===undefined?{}:{vsId:String(against)}),durationRounds:LASTING,expiresAt:'start'}:
  weakness?{name:'Consumable Effect',...shared,value:weakness.value,durationRounds:2,expiresAt:'end'}:undefined;
 if(!effect)return state.map(c=>c.id!==actor.id?c:{...c,consumables});
 return state.map(c=>c.id!==actor.id?c:{...c,consumables,
  conditions:[...c.conditions.filter(k=>!(k.name===effect.name&&k.sourceId===effect.sourceId&&k.weaponId===effect.weaponId)),effect]});
}
/** Whether an alloy orb can turn this weapon into the selected material. */
export function alloyIssue(actor:Combatant,weaponId:string,material:unknown):string|undefined{
 const dose=affixedWeaponDose(actor,weaponId),alloy=dose?.activation.material;
 if(!dose||!alloy)return 'Wield the weapon this talisman is affixed to first';
 if(!alloy.options.some(m=>m===material))return 'Select a material this talisman offers';
 if(alloy.maxWeaponLevel!==undefined&&weaponItemLevel(dose.weapon)>alloy.maxWeaponLevel)return 'This talisman works only on weapons of level '+alloy.maxWeaponLevel+' or lower';
}
export const alloyMarker=(actor:Combatant,weaponId:string,sourceId:string,stockId:string,material:PreciousMetal):ConditionInstance=>
 ({name:'Consumable Effect',sourceId,applicationId:stockId,expiresOnId:actor.id,weaponId,weaponMaterial:material,durationRounds:LASTING,expiresAt:'start'});
/** This marker is trusted only with matching immutable attachment and spent
 * stock. Existing turn duration logic removes it at the owner's end. */
export function isAffixedMarker(c:ConditionInstance){
 const a=affixedActivation(c.sourceId);
 return c.name==='Runic Weapon'?!!a?.runeRank:c.name==='Consumable Effect'&&!!a&&(lasts(a)||!!a.weakness);
}
export function activeAffixedMarker(actor:Combatant,c:ConditionInstance){
 if(!isAffixedMarker(c)||!c.applicationId||c.expiresOnId!==actor.id||c.expiresAtSeconds!==undefined)return false;
 const a=affixedActivation(c.sourceId)!,lasting=lasts(a),rounds=a.runeRank?1:lasting?LASTING:2;
 if(!c.weaponId!==!!a.weakness||c.value!==(a.runeRank??a.weakness?.value)||!Number.isSafeInteger(c.durationRounds)||c.durationRounds!<1||c.durationRounds!>rounds||
    c.expiresAt!==(lasting?'start':'end')||!c.vsId===targeted(a)||(a.material?!a.material.options.some(m=>m===c.weaponMaterial):c.weaponMaterial!==undefined))return false;
 const links=(actor.carriedItems??[]).filter(i=>i.affixedToWeaponId!==undefined&&(c.weaponId?i.affixedToWeaponId===c.weaponId:i.consumableId===c.applicationId));
 const stocks=(actor.consumables??[]).filter(s=>s.id===c.applicationId);
 return links.length===1&&links[0].consumableId===c.applicationId&&links[0].affixedSourceId===c.sourceId&&stocks.length===1&&
  stocks[0].equipmentSourceId===c.sourceId&&stocks[0].category==='talisman'&&stocks[0].usedThisSession===stocks[0].quantity&&
  Number.isSafeInteger(stocks[0].quantity)&&stocks[0].quantity>0;
}
const onWeapon=(actor:Pick<Combatant,'conditions'>&Partial<Combatant>,weaponId:string)=>actor.conditions.flatMap(c=>
 c.weaponId===weaponId&&activeAffixedMarker(actor as Combatant,c)?[{marker:c,activation:affixedActivation(c.sourceId)!}]:[]);
/** The weapon with the traits and material its own active talisman gives it. */
export function withAffixedTraits(actor:Combatant,w:WeaponAttack):WeaponAttack{
 const active=onWeapon(actor,w.id),gained=active.flatMap(a=>a.activation.weaponTraits??[]).filter(t=>!w.traits.some(x=>x.trim().toLowerCase()===t));
 // Dawnsilver counts as silver against a weakness to it (GM Core).
 const metal=active.flatMap(a=>a.marker.weaponMaterial??[]).at(-1);
 return gained.length||metal?{...w,...(gained.length?{traits:[...w.traits,...gained]}:{}),...(metal?{damageSourceInventory:{...w.damageSourceInventory,materials:metal==='dawnsilver'?['dawnsilver','silver']:[metal]}}:{})}:w;
}
/** Benefits that count only against the creature that set the talisman off. */
export const affixedGhostTouch=(actor:Pick<Combatant,'conditions'>&Partial<Combatant>,weaponId:string,targetId:string|undefined):boolean=>
 targetId!==undefined&&onWeapon(actor,weaponId).some(a=>a.marker.vsId===targetId&&!!a.activation.ghostTouch);
export const affixedDamageModifiers=(actor:Pick<Combatant,'conditions'>&Partial<Combatant>,weaponId:string,targetId:string):NumericModifier[]=>
 onWeapon(actor,weaponId).flatMap(({marker,activation})=>marker.vsId===targetId&&activation.damageBonus?[{source:activation.source.id,type:'status' as const,value:activation.damageBonus}]:[]);
export function projectAffixedWeaponRunes(state:readonly Combatant[]):Combatant[]{
 return state.map(raw=>{
  if(!raw.weapons?.length)return raw;
  const a=projectTemporaryPropertyRunes(projectHandwraps(projectWeaponCoatings(raw)));
  const effects=a.conditions.filter(c=>c.weaponId&&activeAffixedMarker(a,c));
  if(!effects.length){
   const weapons=a.weapons.map(w=>projectOwnedLengthMode(a,w));
   return projectReadyAmmunition(projectWornFundamentalMirror(weapons.every((w,i)=>w===a.weapons[i])?a:{...a,weapons}));
  }
  return projectReadyAmmunition(projectWornFundamentalMirror({...a,weapons:a.weapons.map(w=>{
   const ranks=effects.filter(c=>c.weaponId===w.id).flatMap(c=>c.value??[]),own=withAffixedTraits(a,w);
   return projectOwnedLengthMode(a,ranks.length?effectiveRunicWeapon(own,Math.max(...ranks)):own);
  })}));
 });
}
