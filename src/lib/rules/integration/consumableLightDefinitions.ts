import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import type {ConsumableItem} from '../../../types/pf2e';
type LightProfile={name:string;seconds:number;bright:number;dim:number;magical:boolean;ignition:'fire'|'strike'|'warmth'|'activate';evidence:string;fadeInterval?:number;fadeStep?:number};
const profiles:Readonly<Record<string,LightProfile>>={
 'equipment:Ti4gWILk69LPxKuU':{name:'Candle',seconds:28800,bright:0,dim:10,magical:false,ignition:'fire',evidence:'A lit candle sheds dim light in a 10‐foot radius for 8 hours.'},
 'equipment:y4WJY8rCbY6d1MET':{name:'Glow Rod',seconds:21600,bright:20,dim:60,magical:false,ignition:'strike',evidence:"For the next 6 hours, it sheds bright light in a 20-foot radius (and dim light to the next 40 feet)."},
 'equipment:25Otz4JdRm7Dus6N':{name:'One-Hour Flower',seconds:3600,bright:30,dim:30,magical:true,ignition:'warmth',evidence:'The radius of this light shrinks by 10 feet every 20 minutes.',fadeInterval:1200,fadeStep:10},
 'equipment:hd8D1Dm6aVhMYpEL':{name:'Sparkler',seconds:60,bright:10,dim:20,magical:false,ignition:'activate',evidence:'It provides bright light in a 10-foot radius (and dim light for the next 10 feet).'},
};
export function consumableLightProfile(id:string|undefined){
 if(!id||!Object.hasOwn(profiles,id))return;
 const source=lookupEquipment(id),p=profiles[id];
 return source?.type==='consumable'&&source.category==='other'&&source.usage==='held-in-one-hand'&&source.n===p.name&&source.d.includes(p.evidence)&&(source.stats.uses as {max?:unknown}|undefined)?.max===1?p:undefined;
}
export function consumableLightStock(source:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 if(!source||lookupEquipment(source.id)!==source||!consumableLightProfile(source.id)||!id||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:source.n,equipmentSourceId:source.id,category:'other',quantity,usedThisSession:0,itemLevel:source.l,priceGp:source.priceGp,traits:[...source.t]};
}
