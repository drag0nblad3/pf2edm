import type {Combatant,ConditionInstance,ConsumableItem,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {type CompiledCoating,boundCoating,compiledCoating,coatWeapon,isCoatingDose} from '../effects/compiledCoatings';
import {findCompiledEntry} from '../imports/compiledEntries';
import {payEntryAction} from '../resolution/entryPayment';
import {heldConsumableLink,releaseHeldConsumable} from '../../combatCarriedItems';
import {availableHands} from '../../playerEquipmentRules';
import {runicWeaponEligible} from '../../playerRules';
import {lookupWeaponPropertyRune,weaponAcceptsPropertyRune} from './propertyRuneCatalog';
import {cannotAct} from '../combat/conditionState';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {applyCombatHealing} from './combatHealing';
import {settleCombatConditionList} from './combatConditionGrants';
import {planConditionCounteract,settleConditionCounteract,type DoseRow} from './conditionCounteractDose';
import {rollReviewedFormula} from './reviewedPrimitiveValues';
import {dieRollerFromRandom} from '../resolution/checks';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {actorVerifiedArmorClassBasis} from './stagedEquipmentModifiers';

/** Apply an oil (GM Core "Oils"): one hand holds the jar and the other extracts
 * and applies it, to an item within reach that no unwilling creature possesses. */
export const APPLY_COATING='basic:apply-coating';
export const APPLY_COATING_CHANGE='equipment.apply-coating';
/** The same activity for an oil whose text prints three actions. */
export const APPLY_SLOW_COATING='basic:apply-slow-coating';
export const isApplyCoating=(id:string):boolean=>id===APPLY_COATING||id===APPLY_SLOW_COATING;
const source={id:APPLY_COATING,kind:'item' as const,name:'Apply Oil'};
export const applyCoatingDefinitions:readonly ActionDefinition[]=([[APPLY_COATING,1],[APPLY_SLOW_COATING,3]] as const).map(([id,amount])=>({
 id,source,automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:id+':actions',resource:'actions',amount}],target:{min:0,max:0,kind:'self'},
 effects:[manipulateSequenceEffect(id+':interact',['interact']),{id:id+':apply',type:APPLY_COATING_CHANGE,data:{}}]
}));
const activityFor=(coating:CompiledCoating|undefined)=>coating?.actions===3?APPLY_SLOW_COATING:APPLY_COATING;
/** The coated item: a weapon by its ID; otherwise the owner's worn armor or
 * the owner, whichever the oil's own text says. */
export interface CoatingTarget {ownerId:string;weaponId?:string}
export function applyCoatingRequest(id:string,actorId:string,item:Pick<ConsumableItem,'id'|'equipmentSourceId'>,target:CoatingTarget):ActionRequest{
 const itemId=item.id;
 return {id,actorId,actionId:activityFor(compiledCoating(item.equipmentSourceId)),targetIds:[],choices:{itemId,ownerId:target.ownerId,...(target.weaponId===undefined?{}:{weaponId:target.weaponId})}};
}
const onArmor=(c:ConditionInstance)=>c.name==='Item Coating'&&!c.weaponId;
function weaponIssue(owner:Combatant,w:WeaponAttack|undefined,item:ConsumableItem,actorId:string):string|undefined{
 const coating=boundCoating(item.equipmentSourceId,item.baneType);
 if(!coating)return 'Record this oil\'s creature type in the inventory first';
 if(!coating.weapon)return 'This oil does not go on a weapon';
 if(!w||!runicWeaponEligible(w)||w.weaponCategory==='unarmed')return 'Choose a weapon to coat';
 if(coating.ownMelee&&(owner.id!==actorId||w.isRanged))return 'This oil works only on your own melee weapon';
 if(coating.edged&&!weaponAcceptsPropertyRune(w,lookupWeaponPropertyRune('keen')!))return 'This oil needs a melee weapon that deals piercing or slashing damage';
 const next=coatWeapon(w,coating);
 if(next===w||coating.tier&&next.attackBonus===w.attackBonus&&next.damageDice===w.damageDice)return 'The weapon already has at least these benefits';
}
const paralysisRow=(p:NonNullable<CompiledCoating['paralysis']>):DoseRow=>({rank:p.rank,modifier:p.modifier,conditions:['Paralyzed']});
/** Everything an oil can go on other than a weapon. */
function bodyIssue(owner:Combatant,item:ConsumableItem,actorId:string,state:readonly Combatant[]):string|undefined{
 const coating=compiledCoating(item.equipmentSourceId)!,basis=actorVerifiedArmorClassBasis(owner);
 if(!coating.on)return 'This oil coats only a weapon';
 if(coating.on==='self')return owner.id===actorId?undefined:'This oil works only on the one applying it';
 if(coating.healing)return owner.currentHp<=0&&owner.defeated||owner.voidHealing||owner.immunities?.includes('healing')?'That creature cannot be healed this way':undefined;
 if(coating.paralysis){
  if(coating.paralysis.petrified&&owner.conditions.some(c=>c.name==='Petrified'))return;
  const plan=planConditionCounteract(paralysisRow(coating.paralysis),owner,undefined,state);
  return plan.issue??(plan.groups.length?undefined:'That creature is not paralyzed');
 }
 if(coating.on==='creature')return;
 if(!basis||basis.armorSource==='armor:unarmored')return 'That creature has no verified suit of armor';
 if(!coating.tier)return;
 if(!owner.wornSaveAcquisition)return 'That creature has no verified saving throws';
 if(basis.potency>=coating.tier!&&(owner.wornSaveState?.resilient??0)>=coating.tier!)return 'The armor already has at least these benefits';
}
export function applyCoatingIssue(state:readonly Combatant[],actorId:string|undefined,itemId:unknown,target:{ownerId?:unknown;weaponId?:unknown},g:Pick<StrikeGeometry,'turnOwnerId'|'tileMap'>|undefined,activity?:string):string|undefined{
 const a=state.find(c=>c.id===actorId);
 if(!a||!g||a.side!=='pc'||a.masterCombatantId||a.defeated||cannotAct(a)||a.id!==g.turnOwnerId)return 'Applying an oil needs an acting character';
 const items=(a.consumables??[]).filter(i=>i.id===itemId),item=items[0];
 if(items.length!==1||!isCoatingDose(item)||item.quantity<=item.usedThisSession)return 'Choose an owned, supported oil';
 if(activity!==undefined&&activity!==activityFor(compiledCoating(item.equipmentSourceId)))return 'That is not how this oil is applied';
 if(!heldConsumableLink(a,item))return 'Draw the oil before applying it';
 if(availableHands(a)<1)return 'Applying an oil needs one hand for the jar and another free hand';
 const owner=state.find(c=>c.id===target.ownerId);
 if(!owner||owner.side!=='pc'||owner.defeated||owner.mergedFamiliar)return 'Choose a willing creature\'s item';
 if(owner.id!==a.id&&(!withinCreatureReach(a,owner,5)||checkCreatureLine(a,owner,g.tileMap,5,true).blocked))return 'The item must be within your reach';
 return target.weaponId===undefined?bodyIssue(owner,item,a.id,state):weaponIssue(owner,owner.weapons.find(w=>w.id===target.weaponId),item,a.id);
}
/** Every item this oil could coat right now, for the player to choose from. */
export function coatingTargets(state:readonly Combatant[],actorId:string,itemId:string,g:Pick<StrikeGeometry,'turnOwnerId'|'tileMap'>|undefined):(CoatingTarget&{label:string})[]{
 const sourceId=state.find(c=>c.id===actorId)?.consumables?.find(i=>i.id===itemId)?.equipmentSourceId,armor=compiledCoating(sourceId)?.on==='armor';
 return state.filter(c=>c.side==='pc').flatMap(owner=>{
  const whose=owner.id===actorId?'':owner.name+': ';
  return [...owner.weapons.map(w=>({ownerId:owner.id,weaponId:w.id,label:whose+w.name})),{ownerId:owner.id,label:armor?whose+'worn armor':owner.name}];
 }).filter(t=>!applyCoatingIssue(state,actorId,itemId,t,g));
}
/** Offer those items; the choice is always shown, so no jar is spent on the
 * wrong one. Returns why nothing could be coated. */
export function chooseCoatingTarget(state:readonly Combatant[],actorId:string,itemId:string,g:StrikeGeometry|undefined,
 show:(choice:{title:string;options:{label:string}[];onPick:(index:number)=>void})=>void,apply:(target:CoatingTarget,item:ConsumableItem)=>void):string|undefined{
 const targets=coatingTargets(state,actorId,itemId,g),own=state.find(c=>c.id===actorId),item=own?.consumables?.find(i=>i.id===itemId);
 if(compiledCoating(item?.equipmentSourceId)?.actions===3&&own!.actionsRemaining<3)return 'This oil takes three actions to apply';
 if(!targets.length||!item){
  const oil=compiledCoating(item?.equipmentSourceId);
  return applyCoatingIssue(state,actorId,itemId,{ownerId:actorId,...(oil?.weapon?{weaponId:own?.weapons[0]?.id}:{})},g)??'Nothing within reach can be coated';
 }
 show({title:'Apply the oil to what?',options:targets.map(t=>({label:t.label})),onPick:i=>apply(targets[i],item)});
}
export const coatingFacts=(facts:Readonly<Record<string,unknown>>)=>({itemId:facts['coating.itemId'],ownerId:facts['coating.ownerId'],weaponId:facts['coating.weaponId']});
export function createApplyCoatingHandler(g?:StrikeGeometry):EffectHandler<Combatant[]>{
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>{const f=coatingFacts(i.action.context.facts);return applyCoatingIssue(state,i.action.context.actorId,f.itemId,f,g,i.action.definition.id);};
 return {type:APPLY_COATING_CHANGE,
  validate(state,i){const m=isApplyCoating(i.action.definition.id)?issue(state,i):'Unbound oil';return m?[{code:'apply-coating-unavailable',ruleId:APPLY_COATING,message:m}]:[];},
  begin(state,i,random){
   const m=issue(state,i);if(m)throw Error(m);
   const {itemId,ownerId,weaponId}=coatingFacts(i.action.context.facts),dice:number[]=[],roll=dieRollerFromRandom(random),owner=state.find(c=>c.id===ownerId)!;
   const coating=compiledCoating(state.find(c=>c.id===i.action.context.actorId)!.consumables!.find(c=>c.id===itemId)!.equipmentSourceId)!;
   if(coating.healing)rollReviewedFormula(coating.healing.formula,sides=>{const n=roll(sides);dice.push(n);return n;});
   if(coating.paralysis)for(const _ of planConditionCounteract(paralysisRow(coating.paralysis),owner,undefined,state).groups??[])dice.push(roll(20));
   return {status:'continue',changes:[{id:i.occurrenceId,type:APPLY_COATING_CHANGE,entityId:i.action.context.actorId,source,data:{itemId:String(itemId),ownerId:String(ownerId),...(weaponId===undefined?{}:{weaponId:String(weaponId)}),...(dice.length?{dice}:{})}}],events:[],trace:[]};
  }};
}
export function applyCoatingChange(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const {itemId,ownerId,weaponId}=change.data;
 if(change.source.id!==APPLY_COATING||applyCoatingIssue(state,change.entityId,itemId,{ownerId,weaponId},g))throw Error('Invalid oil application');
 const actor=state.find(c=>c.id===change.entityId)!,item=actor.consumables!.find(i=>i.id===itemId)!,sourceId=item.equipmentSourceId!,coating=compiledCoating(sourceId)!;
 const now=g?.nowSeconds,clock=coating.seconds>60&&Number.isSafeInteger(now)&&now!>=0;
 const effect:ConditionInstance={name:'Item Coating',sourceId,...(coating.bane==='chosen'?{baneType:item.baneType}:{}),...(weaponId===undefined?{}:{weaponId:String(weaponId)}),
  ...(clock?{expiresAtSeconds:now!+coating.seconds}:{durationRounds:coating.seconds/6,expiresOnId:actor.id,expiresAt:'start'})};
 // A new application replaces the last one; so does any other bane oil.
 const same=(c:ConditionInstance)=>(c.sourceId===sourceId||!!coating.bane&&!!compiledCoating(c.sourceId)?.bane)&&(weaponId===undefined?onArmor(c):c.name==='Item Coating'&&c.weaponId===weaponId);
 const entry=findCompiledEntry(sourceId)!,action=entry.actions[0];
 const spent=payEntryAction({actor:releaseHeldConsumable(actor,item),entry,actionId:action.id,applicationId:item.id,actionsPaid:true});
 const dice=Array.isArray(change.data.dice)?change.data.dice as readonly number[]:[];
 const paid=state.map(c=>c.id===actor.id?spent:c),owner=paid.find(c=>c.id===ownerId)!;
 if(coating.paralysis){
  const petrified=!!coating.paralysis.petrified&&owner.conditions.some(c=>c.name==='Petrified');
  const treated=dice.length?settleConditionCounteract(paralysisRow(coating.paralysis),owner,dice,undefined,state):owner;
  return paid.map(c=>c.id===ownerId?petrified?settleCombatConditionList(treated,treated.conditions.filter(k=>k.name!=='Petrified')):treated:c);
 }
 if(coating.healing){
  let cursor=0;
  const rolled=rollReviewedFormula(coating.healing.formula,sides=>{const n=dice[cursor++];if(!Number.isSafeInteger(n)||n<1||n>sides)throw Error('Invalid salve die');return n;});
  const burned=owner.conditions.filter(c=>c.name==='Recent Fire Damage').reduce((n,c)=>n+(c.value??0),0);
  if(cursor!==dice.length)throw Error('Invalid salve dice');
  // An oil without a duration heals and is gone.
  const healed=applyCombatHealing(paid,owner.id,rolled+Math.min(coating.healing.recentFire,burned),{magical:true}).state;
  return coating.seconds?healed.map(c=>c.id===ownerId?{...c,conditions:[...c.conditions.filter(k=>!same(k)),effect]}:c):healed;
 }
 return paid.map(c=>c.id===ownerId?{...c,conditions:[...c.conditions.filter(k=>!same(k)),effect]}:c);
}
