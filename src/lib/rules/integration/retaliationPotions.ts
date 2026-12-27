import {lookupEquipment} from '../../equipmentCompendium';
import {compiledDoses} from '../effects/compiledDoses';

export type RetaliationElement='acid'|'cold'|'electricity'|'fire';
interface Row {element:RetaliationElement;level:number;formula:string;adjacentMeleeHits:boolean}
/** A retaliation potion as its compiled entry states it. */
export function reviewedRetaliationPotion(sourceId:string):Row|undefined{
 const grant=Object.hasOwn(compiledDoses,sourceId)?compiledDoses[sourceId].retaliation:undefined,source=grant&&lookupEquipment(sourceId);
 return grant&&source?{...grant,element:grant.element as RetaliationElement,level:source.l}:undefined;
}

export interface RetaliationGrant {
 readonly sourceId:string;readonly recipientId:string;readonly activationId:string;
 readonly startsAtSeconds:number;readonly expiresAtSeconds:number;
}
/** Called only by an owner that has paid and settled a real dose.
 * This is a planning primitive; it does not itself admit inventory or actions. */
export function retaliationGrant(sourceId:string,recipientId:string,activationId:string,nowSeconds:number):RetaliationGrant|undefined{
 if(!reviewedRetaliationPotion(sourceId)||!recipientId||!activationId||
    !Number.isSafeInteger(nowSeconds)||nowSeconds<0||!Number.isSafeInteger(nowSeconds+60))return;
 return {sourceId,recipientId,activationId,startsAtSeconds:nowSeconds,expiresAtSeconds:nowSeconds+60};
}
export type RetaliationContact={
 readonly eventId:string;readonly originId:string;readonly recipientId:string;readonly nowSeconds:number;
} & (
 |{readonly kind:'unarmed-hit'|'touch-spell-contact'|'other-proven-touch'}
 |{readonly kind:'melee-weapon-hit';readonly adjacent:boolean}
 |{readonly kind:'miss'|'ranged-hit'|'area-effect'|'retaliation-damage'}
);
export interface RetaliationPacketPlan {
 readonly id:string;readonly sourceId:string;readonly activationId:string;
 readonly originId:string;readonly targetId:string;readonly formula:string;readonly damageType:RetaliationElement;
}
/** The event owner establishes contact, or a hit plus adjacency. This
 * planner never infers contact from a damage type, range or weapon name.
 * Distinct elements remain distinct. Overlapping same-element variants
 * select the highest tier; a contact is never its own retaliation. The
 * transaction owner must settle each deterministic ID at most once. */
export function planRetaliationDamage(grants:readonly RetaliationGrant[],event:RetaliationContact):RetaliationPacketPlan[]{
 if(!event.eventId||!event.originId||!event.recipientId||event.originId===event.recipientId||
    !Number.isSafeInteger(event.nowSeconds)||event.nowSeconds<0)return [];
 const touch=['unarmed-hit','touch-spell-contact','other-proven-touch'].includes(event.kind);
 const adjacentHit=event.kind==='melee-weapon-hit'&&event.adjacent===true;
 if(!touch&&!adjacentHit)return [];
 const winners=new Map<RetaliationElement,{row:Row;grant:RetaliationGrant}>();
 for(const g of grants){
  if(g.recipientId!==event.recipientId)continue;
  const row=reviewedRetaliationPotion(g.sourceId);
  if(!row||!g.activationId||!Number.isSafeInteger(g.startsAtSeconds)||g.startsAtSeconds<0||
     !Number.isSafeInteger(g.expiresAtSeconds)||g.expiresAtSeconds!==g.startsAtSeconds+60||
     event.nowSeconds<g.startsAtSeconds||event.nowSeconds>=g.expiresAtSeconds||
     !touch&&!row.adjacentMeleeHits)continue;
  const prev=winners.get(row.element);
  if(!prev||prev.row.level<row.level||
     prev.row.level===row.level&&g.activationId<prev.grant.activationId)winners.set(row.element,{row,grant:g});
 }
 return [...winners.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([element,{row,grant}])=>({
  id:JSON.stringify([event.eventId,event.recipientId,element]),sourceId:grant.sourceId,activationId:grant.activationId,
  originId:event.recipientId,targetId:event.originId,formula:row.formula,damageType:element,
 }));
}
