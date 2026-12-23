import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {affixedActivation,armorTalisman,type PreciousMetal} from '../effects/compiledTalismans';
import {alloyIssue,alloyMarker} from './affixedWeaponActivation';
import {lookupEquipment} from '../../equipmentCompendium';
import {spendItemUse} from '../resolution/itemUses';
import {canActivateAffixed,unspentAffixed} from './affixedDose';
import {armorTalismanSource} from './talismanStock';

/** Activate a talisman on worn armor or a wielded weapon as an action (GM Core
 * "Talismans"). It needs no hand:
 * the talisman is already attached, and its published trait is concentrate. */
export const ACTIVATE_AFFIXED='basic:activate-affixed-talisman';
export const ACTIVATE_AFFIXED_CHANGE='equipment.activate-affixed-talisman';
const source={id:ACTIVATE_AFFIXED,kind:'item' as const,name:'Activate Talisman'};
export const activateAffixedDefinition:ActionDefinition={
 id:ACTIVATE_AFFIXED,source,automation:'automated',traits:{action:[{id:'concentrate'},{id:'magical'}]},
 costs:[{id:ACTIVATE_AFFIXED+':actions',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
 effects:[{id:ACTIVATE_AFFIXED+':activate',type:ACTIVATE_AFFIXED_CHANGE,data:{}}]
};
export const activateAffixedRequest=(id:string,actorId:string,itemId:string,material?:PreciousMetal):ActionRequest=>({id,actorId,actionId:ACTIVATE_AFFIXED,targetIds:[],choices:{itemId,...(material?{material}:{})}});
/** Whether using this talisman is an action of its own, not a prompt. */
export const activatesAsAction=(sourceId:string|undefined):boolean=>!!armorTalisman(sourceId)?.movement||!!affixedActivation(sourceId)?.material;
/** The unspent talisman on the armor this creature wears. */
export function affixedArmorDose(actor:Combatant){
 const dose=unspentAffixed(actor,(actor.carriedItems??[]).filter(i=>i.affixedToArmor));
 return dose&&armorTalismanSource(lookupEquipment(dose.stock.equipmentSourceId!))?{stock:dose.stock,talisman:armorTalisman(dose.stock.equipmentSourceId)!}:undefined;
}
const alloyLink=(a:Combatant,itemId:unknown)=>(a.carriedItems??[]).find(i=>i.consumableId===itemId&&!!i.affixedToWeaponId&&!!affixedActivation(i.affixedSourceId)?.material);
export function activateAffixedIssue(state:readonly Combatant[],actorId:string|undefined,itemId:unknown,turnOwnerId:string|undefined,material?:unknown):string|undefined{
 const a=state.find(c=>c.id===actorId);
 if(!a||a.id!==turnOwnerId||!canActivateAffixed(a))return 'Activating a talisman needs an acting character';
 const link=alloyLink(a,itemId);
 if(link)return alloyIssue(a,link.affixedToWeaponId!,material);
 const dose=affixedArmorDose(a),movement=dose?.stock.id===itemId?dose?.talisman.movement:undefined;
 if(!movement)return 'Affix the talisman to the armor you are wearing first';
 if((a.skillRanks?.[movement.trained]??0)<2)return 'This talisman requires being trained in '+movement.trained;
}
/** Every way this talisman can be activated now. A player picks the material. */
export function activateAffixedOptions(state:readonly Combatant[],actorId:string|undefined,itemId:string,turnOwnerId:string|undefined):{label:string;material?:PreciousMetal}[]{
 const a=state.find(c=>c.id===actorId),link=a&&alloyLink(a,itemId);
 const options:{label:string;material?:PreciousMetal}[]=link?affixedActivation(link.affixedSourceId)!.material!.options.map(material=>({label:material[0].toUpperCase()+material.slice(1).replace('-',' '),material})):[{label:'Activate'}];
 return options.filter(o=>!activateAffixedIssue(state,actorId,itemId,turnOwnerId,o.material));
}
export function createActivateAffixedHandler(g?:StrikeGeometry):EffectHandler<Combatant[]>{
 const check=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['begin']>[1])=>i.action.definition.id!==ACTIVATE_AFFIXED?'Unbound talisman':
  activateAffixedIssue(state,i.action.context.actorId,i.action.context.facts['affixed.itemId'],g?.turnOwnerId,i.action.context.facts['affixed.material']);
 return {type:ACTIVATE_AFFIXED_CHANGE,
  validate(state,i){const m=check(state,i);return m?[{code:'affixed-talisman-unavailable',ruleId:ACTIVATE_AFFIXED,message:m}]:[];},
  begin(state,i){
   const m=check(state,i);if(m)throw Error(m);
   return {status:'continue',changes:[{id:i.occurrenceId,type:ACTIVATE_AFFIXED_CHANGE,entityId:i.action.context.actorId,source,data:{itemId:String(i.action.context.facts['affixed.itemId']),...(typeof i.action.context.facts['affixed.material']==='string'?{material:i.action.context.facts['affixed.material']}:{})}}],events:[],trace:[]};
  }};
}
export function applyActivateAffixed(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 if(change.source.id!==ACTIVATE_AFFIXED||activateAffixedIssue(state,change.entityId,change.data.itemId,g?.turnOwnerId,change.data.material))throw Error('Invalid talisman activation');
 const actor=state.find(c=>c.id===change.entityId)!,link=alloyLink(actor,change.data.itemId);
 if(link){
  const effect=alloyMarker(actor,link.affixedToWeaponId!,link.affixedSourceId!,link.consumableId!,change.data.material as PreciousMetal);
  return state.map(c=>c.id!==actor.id?c:{...c,consumables:spendItemUse(actor,link.consumableId!).consumables,conditions:[...c.conditions,effect]});
 }
 const {stock,talisman}=affixedArmorDose(actor)!;
 const effect:ConditionInstance={name:'Consumable Effect',sourceId:stock.equipmentSourceId,applicationId:stock.id,durationRounds:talisman.movement!.rounds,expiresOnId:actor.id,expiresAt:'start'};
 return state.map(c=>c.id!==actor.id?c:{...c,consumables:spendItemUse(actor,stock.id).consumables,conditions:[...c.conditions.filter(k=>!isArmorTalismanMarker(k)),effect]});
}
/** The marker of an activated talisman, trusted only beside its spent stock. */
export const isArmorTalismanMarker=(c:ConditionInstance)=>c.name==='Consumable Effect'&&!!armorTalisman(c.sourceId)?.movement;
export function activeArmorTalismanMarker(actor:Combatant,c:ConditionInstance){
 const movement=armorTalisman(c.sourceId)?.movement,links=(actor.carriedItems??[]).filter(i=>i.affixedToArmor&&i.consumableId===c.applicationId),stocks=(actor.consumables??[]).filter(s=>s.id===c.applicationId);
 return !!movement&&isArmorTalismanMarker(c)&&c.value===undefined&&c.weaponId===undefined&&c.expiresAtSeconds===undefined&&c.expiresOnId===actor.id&&c.expiresAt==='start'&&
  Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>=1&&c.durationRounds!<=movement.rounds&&links.length===1&&links[0].affixedSourceId===c.sourceId&&
  stocks.length===1&&stocks[0].equipmentSourceId===c.sourceId&&stocks[0].quantity>0&&stocks[0].usedThisSession===stocks[0].quantity;
}
