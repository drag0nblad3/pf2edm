import type {Combatant} from '../../../types/pf2e';
import {changeOrdinaryHeldItem,type CombatCarriedItem} from '../../combatCarriedItems';
import {loanLink,loanLinks} from '../../familiarGear';
import {lookupEquipment} from '../../equipmentCompendium';
import {availableHands} from '../../playerEquipmentRules';
import {isRecord} from '../core/predicates';
import {spendItemUse} from '../resolution/itemUses';

/** Thoughtful Gift (spells:qTr2oCgIXl703Whb): one held object appears in a willing creature's
 * free hand, or at its feet. It stays the caster's property, as any loan in a fight does. */
export const SEND_ITEM_LEAF='effect.send-held-item';
export const sendsItem=(steps:readonly unknown[]|undefined):boolean=>!!steps?.some(s=>isRecord(s)&&s.primitive===SEND_ITEM_LEAF);
function bulkOf(actor:Combatant,link:CombatCarriedItem):number|undefined{
 const owned=actor.combatBulkBasis?.items.find(i=>i.id===link.id);
 if(owned)return owned.bulkVerified===false?undefined:owned.bulk;
 const entry=lookupEquipment(link.equipmentSourceId??actor.consumables?.find(c=>c.id===link.consumableId)?.equipmentSourceId??''),bulk=entry?.bulk;
 return !entry?undefined:bulk===undefined||bulk===0?0:bulk==='L'||bulk===0.1?.1:typeof bulk==='number'?bulk:undefined;
}
/** Held ordinary objects light enough to send. Weapons and shields are part of their owner's attacks, not of this list. */
export function sendableItems(actor:Combatant,maxBulk:number):{id:string;name:string}[]{
 return (actor.carriedItems??[]).flatMap(i=>{
  const bulk=i.hands===1&&!i.borrowed&&!i.quickHealingDose&&!i.freshProduce&&actor.heldItemHands?.[i.id]===1&&actor.reservedDose===undefined&&changeOrdinaryHeldItem(actor,i.id,false)?bulkOf(actor,i):undefined;
  return bulk!==undefined&&bulk<=maxBulk?[{id:i.id,name:i.name}]:[];
 });
}
export const canReceiveItem=(target:Combatant):boolean=>target.side==='pc'&&!target.masterCombatantId&&!target.defeated&&target.currentHp>0&&!!target.heldWeaponHands&&!!target.carriedItems&&!target.conditions.some(c=>c.name==='Unconscious');
export function sendHeldItem(state:readonly Combatant[],casterId:string,targetId:string,itemId:string,maxBulk:number):Combatant[]{
 const caster=state.find(c=>c.id===casterId),target=state.find(c=>c.id===targetId),item=caster?.carriedItems?.find(i=>i.id===itemId),put=caster&&changeOrdinaryHeldItem(caster,itemId,false);
 if(!caster||!target||caster===target||!item||!put||!canReceiveItem(target)||!sendableItems(caster,maxBulk).some(i=>i.id===itemId))throw Error('That object cannot be sent');
 const caught=availableHands(target)>=1,stock=item.consumableId?caster.consumables?.find(c=>c.id===item.consumableId):undefined;
 if(item.consumableId&&!stock)throw Error('That object cannot be sent');
 const loan={item:item.id,to:target.id,sent:true as const,...(stock?{dose:(caster.gearLoans??[]).filter(l=>l.item===item.id).length}:{}),...(caught?{}:{at:{x:target.x,y:target.y}})},link=loanLink(caster.id,item,loan);
 const next=state.map(c=>c!==caster?c:{...(stock?spendItemUse(caster,stock.id):caster),...put,gearLoans:[...caster.gearLoans??[],loan]});
 return next.map(c=>{
  if(c.id!==target.id)return c;
  const heldItemHands=caught?{...c.heldItemHands,[link.id]:1}:c.heldItemHands;
  return {...c,carriedItems:[...c.carriedItems!.filter(i=>!i.borrowed),...loanLinks(next,c.id)],heldItemHands,freeHands:availableHands({...c,heldItemHands}),
   ...(stock?{consumables:[...c.consumables??[],{...stock,id:link.id,quantity:1,usedThisSession:0}]}:{})};
 });
}
