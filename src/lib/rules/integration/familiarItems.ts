import {spendItemUse} from '../resolution/itemUses';
import {loanLink,loanLinks} from '../../familiarGear';
import {availableHands} from '../../playerEquipmentRules';
import type {Combatant} from '../../../types/pf2e';
import {changeOrdinaryHeldItem,releaseHeldConsumable,heldConsumableLink} from '../../combatCarriedItems';
import {rankedAncestryInnateCasters,wellspringMagic} from '../../ancestryFeatMagic';
import {innateResourceKey} from '../spellcasting/castOptions';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {itemFor,isOrdinaryHealingConsumable,publishedHealingActivationBound} from './healingConsumableAdmission';
import {healingDoseEffect} from './timedConsumableEffects';
import {applyCombatHealing} from './combatHealing';
import type {StrikeGeometry} from './atomicStrike';
import {ADMINISTER,SURGE,VALET,TAKE} from './familiarItemIds';

export function surgeChoices(owner:Combatant){
 if(owner.daily?.innateSurgeUsed||!owner.daily?.innateUsed)return [];
 const grants=rankedAncestryInnateCasters(owner.feats??[],owner.level,0,2,undefined,owner.versatileChoices?.warmask,wellspringMagic(owner.spellcasters)?.tradition);
 return (owner.spellcasters??[]).flatMap((pool,index)=>{
  if(pool.castingType!=='innate')return [];
  return pool.spells.flatMap(spell=>{
   if(!spell.isInnate||spell.innateUsesPerDay!==1||!grants.some(g=>g.name===pool.name&&g.tradition===pool.tradition&&
    g.spells.some(s=>s.rank===spell.rank&&s.publishedSpellSourceId===spell.publishedSpellSourceId)))return [];
   const key=innateResourceKey(index,spell.id);
   return owner.daily!.innateUsed![key]===1?[{key,name:spell.name}]:[];
  });
 });
}
export function itemPlan(state:readonly Combatant[],id:string,actorId:string,targetId:string,g:StrikeGeometry,key:unknown){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 const fam=id===SURGE?target:actor,owner=state.find(c=>c.id===fam?.masterCombatantId);
 if(!actor||!target||!fam||!owner||owner.id!==g.turnOwnerId||owner.side!=='pc'||fam.side!=='pc'||target.side!=='pc'||
    fam.companionKind!=='familiar'||fam.isSummoned||[owner,fam,target].some(c=>c.defeated||c.currentHp<=0)||
    cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Controlled')||hasCondition(actor,'Fleeing')||
    typeof key!=='string'||!key)return;
 const update=(change:(c:Combatant)=>Combatant)=>state.map(change);
 if(id===SURGE){
  if(actor!==owner||!fam.innateSurge||!surgeChoices(owner).some(s=>s.key===key))return;
  return {apply:()=>update(c=>c!==owner?c:{...c,daily:{...c.daily,innateSurgeUsed:true,innateUsed:{...c.daily?.innateUsed,[key]:0}}})};
 }
 const near=(c:Combatant)=>withinCreatureReach(fam,c,5)&&!checkCreatureLine(fam,c,g.tileMap,5,true).blocked;
 if(!fam.commandedThisTurn||combatActionRestrictions(fam,{id:'interact',traits:['manipulate']}).length)return;
 if(id===VALET){
  if(!fam.valet||target!==owner||fam.deliveringItem||(!fam.mergedFamiliar&&!near(owner))||
   !owner.carriedItems?.some(i=>i.id===key&&i.valetEligible)||owner.valetRetrieved?.includes(key))return;
  const held=changeOrdinaryHeldItem(owner,key,true);
  if(!held)return;
  return {apply:()=>update(c=>c===fam?{...fam,valetThisTurn:true}:c!==owner?c:{...c,...held,valetRetrieved:[...c.valetRetrieved??[],key]})};
 }
 if(!fam.itemDelivery||fam.mergedFamiliar||!near(target))return;
 const gear=owner.carriedItems?.find(i=>i.deliveryGear&&key==='gear:'+i.id);
 if(gear){
  if(id===TAKE){
   const held=changeOrdinaryHeldItem(owner,gear.id,false);
   if(!held||target!==owner||fam.deliveringItem||owner.reservedDose||!fam.freeHands)return;
   return {apply:()=>update(c=>c===owner?{...owner,...held,reservedDose:key}:
    c===fam?{...fam,deliveringItem:key,freeHands:(fam.freeHands??2)-1}:c)};
  }
  if(id!==ADMINISTER||target===owner||target.masterCombatantId||!target.heldWeaponHands||!target.carriedItems||
     !availableHands(target)||fam.deliveringItem!==key||owner.reservedDose!==key||cannotAct(target))return;
  const loan=loanLink(owner.id,gear);
  if(target.carriedItems.some(i=>i.id===loan.id))return;
  return {apply:()=>{
   const next=update(c=>c===owner?{...owner,reservedDose:undefined,gearLoans:[...owner.gearLoans??[],{item:gear.id,to:target.id}]}:
    c===fam?{...fam,deliveringItem:undefined,freeHands:(fam.freeHands??1)+1,actionsRemaining:0}:c);
   const heldItemHands={...target.heldItemHands,[loan.id]:1};
   return next.map(c=>c!==target?c:{...c,heldItemHands,freeHands:availableHands({...c,heldItemHands}),
    carriedItems:[...c.carriedItems!.filter(i=>!i.borrowed),...loanLinks(next,c.id)]});
  }};
 }
 const dose=itemFor(owner,key);
 if(!isOrdinaryHealingConsumable(dose)||dose.category==='other'||dose.quickAlchemyExpiry||dose.infused||
    !publishedHealingActivationBound(dose)||healingDoseEffect(dose))return;
 if(id===TAKE){
  const link=heldConsumableLink(owner,dose);
  if(target!==owner||fam.deliveringItem||owner.reservedDose||!link?.lightDose||!fam.freeHands)return;
  return {apply:()=>update(c=>c===owner?{...releaseHeldConsumable(owner,dose),reservedDose:key}:
   c===fam?{...fam,deliveringItem:key,freeHands:(fam.freeHands??2)-1}:c)};
 }
 if(id!==ADMINISTER||owner.reservedDose!==key||fam.deliveringItem!==key||target===fam||target===owner||
   target.mergedFamiliar||target.voidHealing||target.immunities?.includes('healing')||hasCondition(target,'Sickened'))return;
 return {formula:dose.healFormula,apply:(amount:number)=>{
  const paid=update(c=>c===owner?{...owner,reservedDose:undefined,consumables:spendItemUse(owner,dose.id).consumables}:
   c===fam?{...fam,deliveringItem:undefined,freeHands:(fam.freeHands??1)+1,actionsRemaining:0}:c);
  return applyCombatHealing(paid,targetId,amount,{magical:dose.category==='potion'}).state;
 }};
}

export function familiarItemChoices(owner:Combatant,fam:Combatant,state:readonly Combatant[]){
 const choices:{actionId:string;actorId:string;targetIds:string[];choices:{itemKey:string};label:string}[]=[];
 if(fam.companionKind!=='familiar'||fam.defeated)return choices;
 const add=(actionId:string,target:string,itemKey:string,label:string)=>choices.push({
  actionId,actorId:actionId===SURGE?owner.id:fam.id,targetIds:[target],choices:{itemKey},label
 });
 if(fam.innateSurge)for(const s of surgeChoices(owner))add(SURGE,fam.id,s.key,'Innate Surge · '+s.name+' (daily)');
 if(!fam.commandedThisTurn)return choices;
 if(fam.deliveringItem){
  for(const c of state)if(c.side==='pc'&&c.id!==owner.id&&c.id!==fam.id&&!c.mergedFamiliar&&withinCreatureReach(fam,c,5))
   add(ADMINISTER,c.id,fam.deliveringItem,'Give '+(owner.carriedItems?.find(i=>'gear:'+i.id===fam.deliveringItem)?.name??owner.consumables?.find(i=>i.id===fam.deliveringItem)?.name)+' to '+c.name);
  return choices;
 }
 for(const i of owner.carriedItems??[]){
  if(fam.valet&&i.valetEligible&&!owner.heldItemHands?.[i.id]&&!owner.valetRetrieved?.includes(i.id))
   add(VALET,owner.id,i.id,'Valet · '+i.name+' (1◆)');
  if(fam.itemDelivery&&!fam.mergedFamiliar&&i.deliveryGear&&owner.heldItemHands?.[i.id])
   add(TAKE,owner.id,'gear:'+i.id,'Deliver · '+i.name+' (1◆)');
  if(fam.itemDelivery&&!fam.mergedFamiliar&&i.lightDose&&i.consumableId&&owner.heldItemHands?.[i.id]&&
    publishedHealingActivationBound(itemFor(owner,i.consumableId)))
   add(TAKE,owner.id,i.consumableId,'Deliver · '+i.name+' (1◆)');
 }
 return choices;
}
