import {spendItemUse} from '../resolution/itemUses';
import {projectOwnedLengthMode} from '../../weaponEquipmentFacts';
import {projectWornFundamentalMirror} from './handwrapsRunes';
import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {weaponReady} from '../../playerEquipmentRules';
import {runicWeaponEligible,effectiveRunicWeapon} from '../../playerRules';
import {affixedActivation,affixedActivationTriggered} from '../effects/compiledTalismans';
import {projectWeaponCoatings} from '../effects/compiledCoatings';
import {talismanFits} from './talismanStock';

export const AFFIXED_WEAPON_ACTIVATION='strike.affixed-weapon-activation';
export const AFFIXED_WEAPON_WINDOW='affixed-weapon-activation';
/** Opened on a hit, once the final degree is known. */
export const AFFIXED_HIT_WINDOW='affixed-weapon-hit';
const windows:Readonly<Record<string,RuleEvent['type']>>={[AFFIXED_WEAPON_WINDOW]:'check.before',[AFFIXED_HIT_WINDOW]:'check.degree'};
const runeRank=(sourceId:string|undefined)=>affixedActivation(sourceId)?.runeRank;
export function affixedWeaponDose(actor:Combatant,weaponId:string){
 if(actor.side!=='pc'||actor.masterCombatantId||actor.defeated||actor.mergedFamiliar||
    combatActionRestrictions(actor,{id:AFFIXED_WEAPON_ACTIVATION,traits:['concentrate']}).length)return;
 const weapons=actor.weapons.filter(w=>w.id===weaponId),weapon=weapons[0];
 if(weapons.length!==1||!runicWeaponEligible(weapon)||!weaponReady(actor,weapon))return;
 const links=(actor.carriedItems??[]).filter(i=>i.affixedToWeaponId===weaponId),link=links[0];
 if(links.length!==1||!link.consumableId||link.drawAllowed||actor.heldItemHands?.[link.id]||
    actor.reservedDose===link.consumableId||actor.gearLoans?.some(l=>l.item===link.id))return;
 const stocks=(actor.consumables??[]).filter(c=>c.id===link.consumableId),stock=stocks[0];
 if(stocks.length!==1||stock.category!=='talisman'||stock.name!==link.name||stock.equipmentSourceId!==link.affixedSourceId||
    !talismanFits(stock.equipmentSourceId,weapon)||
    !Number.isSafeInteger(stock.quantity)||!Number.isSafeInteger(stock.usedThisSession)||stock.usedThisSession<0||stock.quantity-stock.usedThisSession!==1||
    stock.infused||stock.quickAlchemyExpiry)return;
 return {stock,link,activation:affixedActivation(stock.equipmentSourceId)!,weapon};
}
export function affixedWeaponChoices(state:readonly Combatant[],trigger:RuleEvent,g:StrikeGeometry):ReactionChoice[]{
 const instance=trigger.instance,actor=state.find(c=>c.id===trigger.actorId),weaponId=trigger.data.weaponId,window=String(trigger.data.window);
 if(!g.defensiveWindows||!Object.hasOwn(windows,window)||trigger.type!==windows[window]||
    !actor||!instance||instance.mode!=='ordinary'||instance.actionId!=='basic:strike'||instance.actorId!==actor?.id||
    g.turnOwnerId!==actor.id||typeof weaponId!=='string'||trigger.id!==instance.id+':window:'+trigger.type+':'+window||
    !state.some(c=>c.id===trigger.targetIds[0]&&!c.defeated))return [];
 const dose=affixedWeaponDose(actor,weaponId);
 const {degree,offGuard}=trigger.data;
 return dose&&affixedActivationTriggered(dose.activation,{actorId:actor.id,targetId:trigger.targetIds[0],event:trigger.type,...(typeof degree==='string'?{degree}:{}),offGuard:offGuard===true})?[{id:JSON.stringify([trigger.id,actor.id,dose.stock.id]),eventId:trigger.id,reactorId:actor.id,actionId:dose.stock.equipmentSourceId!}]:[];
}
export function affixedWeaponActivationChange(state:readonly Combatant[],choice:ReactionChoice,trigger:RuleEvent,g:StrikeGeometry):StateChange{
 if(!affixedWeaponChoices(state,trigger,g).some(c=>c.id===choice.id&&c.actionId===choice.actionId&&c.reactorId===choice.reactorId))throw Error('Affixed weapon activation unavailable');
 const actor=state.find(c=>c.id===choice.reactorId)!,weaponId=String(trigger.data.weaponId),dose=affixedWeaponDose(actor,weaponId)!;
 return {id:choice.id+':activate',type:AFFIXED_WEAPON_ACTIVATION,entityId:actor.id,
  source:{id:dose.stock.equipmentSourceId!,kind:'item',name:dose.stock.name},
  data:{eventId:trigger.id,weaponId,stockId:dose.stock.id,previousUses:dose.stock.usedThisSession,round:g.round,encounterId:g.encounter.id}};
}
export function applyAffixedWeaponActivation(state:readonly Combatant[],change:StateChange,g:StrikeGeometry):Combatant[]{
 const d=change.data,actor=state.find(c=>c.id===change.entityId);
 if(!actor||g.turnOwnerId!==actor.id||change.type!==AFFIXED_WEAPON_ACTIVATION||change.source.kind!=='item'||
    typeof d.weaponId!=='string'||typeof d.eventId!=='string'||!Object.entries(windows).some(([window,type])=>String(d.eventId).endsWith(':window:'+type+':'+window))||
    d.round!==g.round||d.encounterId!==g.encounter.id)throw Error('Invalid affixed activation receipt');
 const dose=affixedWeaponDose(actor,d.weaponId);
 if(!dose||d.stockId!==dose.stock.id||d.previousUses!==dose.stock.usedThisSession||change.source.id!==dose.stock.equipmentSourceId||
    change.source.name!==dose.stock.name||change.id!==JSON.stringify([d.eventId,actor.id,dose.stock.id])+':activate')throw Error('Unbound affixed activation receipt');
 const consumables=spendItemUse(actor,dose.stock.id).consumables,rank=dose.activation.runeRank;
 if(!String(d.eventId).endsWith(':'+dose.activation.event+':'+(rank?AFFIXED_WEAPON_WINDOW:AFFIXED_HIT_WINDOW)))throw Error('Affixed activation answered the wrong window');
 // Extra damage belongs to the triggering hit; only runes stay on the weapon.
 if(!rank)return state.map(c=>c.id!==actor.id?c:{...c,consumables});
 const effect:ConditionInstance={name:'Runic Weapon',sourceId:change.source.id,applicationId:dose.stock.id,weaponId:d.weaponId,value:rank,
   durationRounds:1,expiresOnId:actor.id,expiresAt:'end'};
 return state.map(c=>c.id!==actor.id?c:{...c,consumables,
  conditions:[...c.conditions.filter(k=>!(k.name==='Runic Weapon'&&k.sourceId===change.source.id&&k.weaponId===d.weaponId)),effect]});
}
/** This marker is trusted only with matching immutable attachment and spent
 * stock. Existing turn duration logic removes it at the owner's end. */
export function isAffixedRuneMarker(c:ConditionInstance){return c.name==='Runic Weapon'&&!!runeRank(c.sourceId);}
export function activeAffixedRuneMarker(actor:Combatant,c:ConditionInstance){
 if(!isAffixedRuneMarker(c)||!c.applicationId||!c.weaponId||c.value!==runeRank(c.sourceId)||
    c.durationRounds!==1||c.expiresAt!=='end'||c.expiresOnId!==actor.id||c.expiresAtSeconds!==undefined)return false;
 const links=(actor.carriedItems??[]).filter(i=>i.affixedToWeaponId===c.weaponId);
 const stocks=(actor.consumables??[]).filter(s=>s.id===c.applicationId);
 return links.length===1&&links[0].consumableId===c.applicationId&&links[0].affixedSourceId===c.sourceId&&stocks.length===1&&
  stocks[0].equipmentSourceId===c.sourceId&&stocks[0].category==='talisman'&&stocks[0].usedThisSession===stocks[0].quantity&&
  Number.isSafeInteger(stocks[0].quantity)&&stocks[0].quantity>0;
}
export function projectAffixedWeaponRunes(state:readonly Combatant[]):Combatant[]{
 return state.map(raw=>{
  if(!raw.weapons?.length)return raw;
  const a=projectWeaponCoatings(raw);
  const effects=a.conditions.filter(c=>activeAffixedRuneMarker(a,c));
  if(!effects.length){
   const weapons=a.weapons.map(w=>projectOwnedLengthMode(a,w));
   return projectWornFundamentalMirror(weapons.every((w,i)=>w===a.weapons[i])?a:{...a,weapons});
  }
  return projectWornFundamentalMirror({...a,weapons:a.weapons.map(w=>{
   const ranks=effects.filter(c=>c.weaponId===w.id).map(c=>c.value!);
   return projectOwnedLengthMode(a,ranks.length?effectiveRunicWeapon(w,Math.max(...ranks)):w);
  })});
 });
}
