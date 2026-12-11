import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import {isThaumaturge,implementHeld,type ImplementKind} from './thaumaturge';
export const IMPLEMENT_ADEPT_PARENT='class-features:Obm4ItMIIr0whYeO';
export const adeptSources:Readonly<Record<ImplementKind,string>>={
 amulet:'class-features:l3X6D8uMlt2y6vGS',bell:'class-features:4xDghsFgGldaNj9Y',
 chalice:'class-features:T6p6lZnGupq3CX6A',lantern:'class-features:QK5ojonup9AQBg4O',
 mirror:'class-features:AEibGHmDzLiqGR0F',regalia:'class-features:EkNT2EhbClDQJUAG',
 tome:'class-features:gR8ODlO6au0laXo4',wand:'class-features:pax1pnWW5XFYO0Eg',
 weapon:'class-features:XcuyDpn8L4HltRjW',
};
export const implementLabel=(kind:ImplementKind)=>kind[0].toUpperCase()+kind.slice(1);
export const wandElements=['cold','electricity','fire'] as const;
export type WandElement=typeof wandElements[number];
export function wandElement(value:unknown):value is WandElement{return wandElements.some(v=>v===value);}
export const wandAdeptLabel=(element:WandElement)=>'Wand ('+element[0].toUpperCase()+element.slice(1)+')';
function acquired(feats:readonly ImportedFeat[]|undefined,id:string){
 const rows=feats?.filter(f=>f.publishedFeatSourceId===id&&f.category==='Feature'&&f.level===7&&f.actions==='passive')??[];
 return rows.length===1?rows[0]:undefined;
}
/** Bind the exact acquired parent/child and second distinct attunement. */
export function adeptWandElement(actor:Combatant):WandElement|undefined{
 if(!isThaumaturge(actor)||actor.level<7||actor.thaumaturgeImplement!=='wand'||!implementHeld(actor))return;
 const parent=acquired(actor.feats,IMPLEMENT_ADEPT_PARENT),child=acquired(actor.feats,adeptSources.wand);
 if(!parent||!child||!wandElement(child.extra)||child.extra===actor.thaumaturgeWandType||parent.extra!==wandAdeptLabel(child.extra))return;
 return child.extra;
}
export function wandDamageTypes(actor:Combatant):WandElement[]{
 const initial=actor.thaumaturgeWandType;
 if(!wandElement(initial))return [];
 const second=adeptWandElement(actor);
 return second?[initial,second]:[initial];
}
export function wandRangeFt(actor:Combatant):number{return adeptWandElement(actor)?120:60;}
