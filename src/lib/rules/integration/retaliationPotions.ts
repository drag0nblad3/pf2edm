import {lookupEquipment} from '../../equipmentCompendium';

export type RetaliationElement='acid'|'cold'|'electricity'|'fire';
type Tier='Minor'|'Lesser'|'Moderate';
interface Row {element:RetaliationElement;tier:Tier;level:1|3|6;formula:string}
const rows:Readonly<Record<string,Row>>={
 'equipment:apGQcVMSRprFEeKt':{element:'acid',tier:'Minor',level:1,formula:'1'},
 'equipment:zExWH2EsY9STTORq':{element:'cold',tier:'Minor',level:1,formula:'1'},
 'equipment:w0S1SIRsHgGdRh1d':{element:'electricity',tier:'Minor',level:1,formula:'1'},
 'equipment:ugIxgGIkJh2aXE2N':{element:'fire',tier:'Minor',level:1,formula:'1'},
 'equipment:omRmCbkQoK5YmCGv':{element:'acid',tier:'Lesser',level:3,formula:'1d4'},
 'equipment:Uq3rnsAHbLKyW49E':{element:'cold',tier:'Lesser',level:3,formula:'1d4'},
 'equipment:TG4SnQCGOsgQfrE1':{element:'electricity',tier:'Lesser',level:3,formula:'1d4'},
 'equipment:67KiGZtoTMbl7nv2':{element:'fire',tier:'Lesser',level:3,formula:'1d4'},
 'equipment:OWPOTwMsrYma9d0v':{element:'acid',tier:'Moderate',level:6,formula:'2d4'},
 'equipment:M6pES1Nck1S6SWX9':{element:'cold',tier:'Moderate',level:6,formula:'2d4'},
 'equipment:oDfucsKeWpJmmWN1':{element:'electricity',tier:'Moderate',level:6,formula:'2d4'},
 'equipment:AgBIZtwciSsCZeNN':{element:'fire',tier:'Moderate',level:6,formula:'2d4'},
};
export const retaliationPotionSourceIds=Object.keys(rows);
export const isRetaliationPotionSource=(id:string|undefined)=>!!id&&Object.hasOwn(rows,id);
const cap=(s:string)=>s[0].toUpperCase()+s.slice(1);
export function reviewedRetaliationPotion(sourceId:string):Row|undefined{
 if(!Object.hasOwn(rows,sourceId))return;
 const row=rows[sourceId],s=lookupEquipment(sourceId);
 if(!s||s.license!=='ORC'||s.type!=='consumable'||s.category!=='potion'||s.l!==row.level||
    s.n!=='Potion of '+cap(row.element)+' Retaliation ('+row.tier+')'||
    (s.stats.uses as {max?:unknown}|undefined)?.max!==1||
    !s.d.includes('For 1 minute after drinking')||
    !s.d.includes('@Damage['+row.formula+'['+row.element+']]')||
    s.d.includes('adjacent to you and hits you with a melee weapon strike')!==(row.level===6))return;
 return row;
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
     !touch&&row.level!==6)continue;
  const prev=winners.get(row.element);
  if(!prev||prev.row.level<row.level||
     prev.row.level===row.level&&g.activationId<prev.grant.activationId)winners.set(row.element,{row,grant:g});
 }
 return [...winners.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([element,{row,grant}])=>({
  id:JSON.stringify([event.eventId,event.recipientId,element]),sourceId:grant.sourceId,activationId:grant.activationId,
  originId:event.recipientId,targetId:event.originId,formula:row.formula,damageType:element,
 }));
}
