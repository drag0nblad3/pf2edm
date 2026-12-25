import {spendItemUse} from '../resolution/itemUses';
import type {Combatant,ConsumableItem,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {playerInjuryPoison} from '../imports/publishedAfflictions';
import {availableHands,weaponHeld} from '../../playerEquipmentRules';
import {releaseHeldConsumable} from '../../combatCarriedItems';
import {cannotAct} from '../combat/conditionState';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {PERNICIOUS_POISON_ADDITIVE} from './alchemistActions';

/** Injury poisons (Player Core / GM Core). Activate 2 (manipulate): apply a
 * held dose to a wielded weapon or its ammunition. The poison affects the
 * target of the next Strike with that weapon: a hit that deals piercing or
 * slashing damage exposes the target; a failed Strike leaves the poison on
 * the weapon; a critical failure, or a hit without piercing or slashing
 * damage, spends it without effect. */
export const APPLY_POISON='basic:apply-poison';
export const APPLY_POISON_CHANGE='equipment.apply-poison';
export const POISON_WEAPON='feats:ALbosSUygdq4T1Yk';
export const TENACIOUS_TOXINS='feats:FdP21jbjHHGpHut1';
export const POISON_SPENT='strike.poison-spent';
export const BLOWGUN_POISONER='feats:QZ00D2xdJnbWFzml';
const source={id:APPLY_POISON,kind:'item' as const,name:'Apply Poison'};
export const applyPoisonDefinition:ActionDefinition={
 id:APPLY_POISON,source,automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:APPLY_POISON+':actions',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},
 effects:[manipulateSequenceEffect(APPLY_POISON+':interact',['interact']),{id:APPLY_POISON+':apply',type:APPLY_POISON_CHANGE,data:{}}]
};
/** Poison Weapon (rogue L4): apply a poison with one action, drawing it with a
 * free hand as part of it. The rogue also prepares simple injury poisons each
 * day, one per level: 1d4 poison damage and no save. */
export const poisonWeaponDefinition:ActionDefinition={
 id:POISON_WEAPON,source:{id:POISON_WEAPON,kind:'feat',name:'Poison Weapon'},automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:POISON_WEAPON+':actions',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},
 effects:[manipulateSequenceEffect(POISON_WEAPON+':interact',['interact']),{id:POISON_WEAPON+':apply',type:APPLY_POISON_CHANGE,data:{}}]
};
export type ApplyPoisonAction=typeof APPLY_POISON|typeof POISON_WEAPON;
export const isApplyPoison=(id:string):id is ApplyPoisonAction=>id===APPLY_POISON||id===POISON_WEAPON;
export const ownsPoisonWeapon=(a:Combatant)=>acquiredClassFeat(a,'rogue','poison weapon',4);
/** The item id that stands for one of the day's simple injury poisons. */
export const SIMPLE_POISON='simple-injury-poison';
export const simplePoisonsLeft=(a:Combatant)=>ownsPoisonWeapon(a)?Math.max(0,a.level-(a.daily?.classFeatureDailyUses??[]).filter(id=>id===POISON_WEAPON).length):0;
export const carriesSimplePoison=(w:WeaponAttack)=>w.appliedPoison?.equipmentId===POISON_WEAPON;
export function applyPoisonRequest(id:string,actorId:string,itemId:string,weaponId:string,actionId:ApplyPoisonAction=APPLY_POISON):ActionRequest{
 return {id,actorId,actionId,targetIds:[],choices:{itemId,weaponId}};
}
/** A held dose: Quick Alchemy items are created in hand; a carried dose must be drawn. */
function heldDose(a:Combatant,item:ConsumableItem){
 if(item.infused||item.quickAlchemyExpiry)return true;
 const links=a.carriedItems?.filter(i=>i.consumableId===item.id)??[];
 const link=links.length===1?links[0]:undefined;
 return !!link&&(a.heldItemHands?.[link.id]??0)>0&&(!link.initialContainerId||!!a.unpackedItemIds?.includes(link.id));
}
/** The owned poison doses this creature could apply right now. */
export function applicablePoisons(a:Combatant){
 return (a.consumables??[]).filter(i=>i.quantity>i.usedThisSession&&!!i.equipmentSourceId&&!!playerInjuryPoison(i.equipmentSourceId));
}
/** Weapons that can carry an applied poison: wielded, not already poisoned. */
export function poisonableWeapons(a:Combatant){
 return a.weapons.filter(w=>!w.appliedPoison&&weaponHeld(a,w)&&w.weaponCategory!=='unarmed'&&!w.traits.some(t=>/^unarmed$/i.test(t.trim())));
}
export function applyPoisonIssue(a:Combatant|undefined,itemId:unknown,weaponId:unknown,turnOwnerId?:string,actionId:ApplyPoisonAction=APPLY_POISON):string|undefined{
 if(!a||a.side!=='pc'||a.masterCombatantId||a.defeated||cannotAct(a)||a.id!==turnOwnerId)return 'Apply Poison needs an acting character';
 const quick=actionId===POISON_WEAPON;
 if(quick&&!ownsPoisonWeapon(a))return 'Poison Weapon is not owned';
 const simple=quick&&itemId===SIMPLE_POISON,item=simple?undefined:applicablePoisons(a).find(i=>i.id===itemId);
 if(simple?!simplePoisonsLeft(a):!item)return simple?"No simple injury poisons left today":'Choose an owned, reviewed injury poison';
 if(!(item&&heldDose(a,item))&&(!quick||availableHands(a)<1))return quick?'Drawing the poison needs a free hand':'Draw the poison before applying it';
 if(!poisonableWeapons(a).some(w=>w.id===weaponId))return 'Choose a wielded weapon without a poison on it';
 if(item?.additive!==undefined&&item.additive!==PERNICIOUS_POISON_ADDITIVE)return 'Unsupported poison additive';
}
const facts=(i:EffectInvocation)=>({itemId:i.action.context.facts['poison.itemId'],weaponId:i.action.context.facts['poison.weaponId']});
export function createApplyPoisonHandler(turnOwnerId?:string):EffectHandler<Combatant[]>{
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>{const f=facts(i);return applyPoisonIssue(state.find(c=>c.id===i.action.context.actorId),f.itemId,f.weaponId,turnOwnerId,i.action.definition.id as ApplyPoisonAction);};
 return {type:APPLY_POISON_CHANGE,
  validate(state,i){const m=isApplyPoison(i.action.definition.id)?issue(state,i):'Unbound Apply Poison';return m?[{code:'apply-poison-unavailable',ruleId:APPLY_POISON,message:m}]:[];},
  begin(state,i){
   const m=issue(state,i);if(m)throw Error(m);
   const f=facts(i);
   return {status:'continue',changes:[{id:i.occurrenceId,type:APPLY_POISON_CHANGE,entityId:i.action.context.actorId,source:i.action.definition.source,data:{itemId:String(f.itemId),weaponId:String(f.weaponId)}}],events:[],trace:[]};
  }};
}
export function applyPoisonChange(state:readonly Combatant[],change:StateChange,turnOwnerId?:string):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),{itemId,weaponId}=change.data;
 if(!a||!isApplyPoison(change.source.id)||applyPoisonIssue(a,itemId,weaponId,turnOwnerId,change.source.id))throw Error('Invalid Apply Poison');
 const poison=(applied:NonNullable<WeaponAttack['appliedPoison']>,weapons:readonly WeaponAttack[])=>weapons.map(w=>w.id===weaponId?{...w,appliedPoison:applied}:w);
 if(change.source.id===POISON_WEAPON&&itemId===SIMPLE_POISON)return state.map(c=>c.id!==a.id?c:{...a,weapons:poison({equipmentId:POISON_WEAPON},a.weapons),
  daily:{...a.daily,classFeatureDailyUses:[...a.daily?.classFeatureDailyUses??[],POISON_WEAPON]}});
 const item=a.consumables!.find(i=>i.id===itemId)!;
 const maker=item.alchemicalCreatorId?state.find(c=>c.sourceCharacterId===item.alchemicalCreatorId&&!c.masterCombatantId):item.infused?a:undefined;
 const applied={equipmentId:item.equipmentSourceId!,...(item.additive?{additive:item.additive}:{}),...(item.tailoredTo?{tailoredTo:item.tailoredTo}:{}),...(maker&&acquiredClassFeat(maker,'alchemist','tenacious toxins',4)?{tenacious:true as const}:{})};
 const spent=releaseHeldConsumable(a,item);
 return state.map(c=>c.id!==a.id?c:{...spent,
  consumables:spendItemUse(spent,item.id).consumables,
  weapons:poison(applied,spent.weapons)});
}
/** The weapon's poison is gone (delivered, wasted on a critical failure, or
 * spent by a hit without piercing or slashing damage). */
export function spendAppliedPoison(state:readonly Combatant[],change:StateChange):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),w=a?.weapons.find(v=>v.id===change.data.weaponId);
 if(change.type!==POISON_SPENT||!a||!w?.appliedPoison)throw Error('Invalid poison expenditure');
 return state.map(c=>c.id!==a.id?c:{...c,weapons:c.weapons.map(v=>v.id===w.id?(({appliedPoison:_,...rest})=>rest)(v):v)});
}
export const poisonSpentChange=(id:string,actorId:string,weaponId:string,equipmentId:string):StateChange=>({id,type:POISON_SPENT,entityId:actorId,source:{id:equipmentId,kind:'item',name:'Injury poison'},data:{weaponId}});
/** Blowgun Poisoner: a blowgun Strike delivers through resistance, and a
 * critical hit worsens the initial save by one degree (misfortune). */
export function blowgunPoisoner(a:Combatant,w:WeaponAttack){
 return a.side==='pc'&&acquiredClassFeat(a,'alchemist','blowgun poisoner',1)&&(w.equipmentSourceId==='equipment:FPwsiGqMCNPLHmjX'||/^blowgun$/i.test(w.name.trim()));
}
