import type {ConsumableItem,DegreeOfSuccess,SaveKey,SpellSaveOutcomes} from '../../../types/pf2e';
import {lookupEquipment,type EquipmentRecord} from '../../equipmentCompendium';
import {itemEntries} from '../imports/compiledEntries';
import {validateExplicitSaveOutcomes} from '../integration/spellSaveOutcomes';

export const SNARE_SET='snare.set';
/** A Speed penalty or a hold that lasts until the creature Escapes. */
export interface SnareBound {readonly dc:number;readonly rounds?:number;readonly immobilized?:true;readonly speedFt?:number;readonly penalty?:'status'|'circumstance'}
/** One use of a snare, as its compiled entry states it. */
export interface CompiledSnare {
 readonly name:string;readonly traits:readonly string[];readonly magical:boolean;
 /** Entering its square, or moving next to it. */
 readonly trigger:'enter'|'adjacent';
 readonly largest?:'medium';
 readonly save:SaveKey;readonly dc:number;
 /** Everyone this close to its square. Without it, only the creature that sprang it. */
 readonly radiusFt?:number;
 readonly damage:readonly {readonly formula:string;readonly type:string}[];
 readonly outcomes:SpellSaveOutcomes;
 readonly bound?:Partial<Readonly<Record<DegreeOfSuccess,SnareBound>>>;
}
const facts=['trigger','largest','save','dc','radiusFt','damage','outcomes','bound'],magic=['arcane','divine','magical','occult','primal'];
const validBound=(b:SnareBound)=>Number.isSafeInteger(b.dc)&&b.dc>0&&(b.immobilized===true)!==(b.speedFt!==undefined&&b.penalty!==undefined&&b.rounds!==undefined);
let read:Map<string,CompiledSnare>|undefined;
// Read on first use: the save outcome rules can still be loading when this module is.
const snares=()=>read??=new Map<string,CompiledSnare>(itemEntries.flatMap(entry=>{
 const [action]=entry.actions,[effect]=action?.effects??[];
 if(effect?.type!==SNARE_SET)return [];
 const data=effect.data as unknown as Omit<CompiledSnare,'name'|'traits'|'magical'>,traits=(action.traits.action??[]).map(t=>t.id);
 if(action.effects.length!==1||entry.resources[0]?.max!==1||Object.keys(data).some(k=>!facts.includes(k))||!['enter','adjacent'].includes(data.trigger)||data.largest!==undefined&&data.largest!=='medium'||
  validateExplicitSaveOutcomes(data.outcomes)||!Object.values(data.bound??{}).every(validBound))throw Error('Unsupported compiled snare: '+entry.sourceId);
 return [[entry.sourceId,{...data,name:action.source.name,traits,magical:traits.some(t=>magic.includes(t))}] as const];
}));
export const compiledSnare=(sourceId:string|undefined):CompiledSnare|undefined=>sourceId===undefined?undefined:snares().get(sourceId);
export function compiledSnareStock(source:EquipmentRecord|undefined,id:string,quantity:number):ConsumableItem|undefined{
 const snare=source&&lookupEquipment(source.id)===source?compiledSnare(source.id):undefined;
 if(!source||!snare||!id||!Number.isSafeInteger(quantity)||quantity<1)return;
 return {id,name:source.n,equipmentSourceId:source.id,category:'other',quantity,usedThisSession:0,itemLevel:source.l,priceGp:source.priceGp,traits:[...source.t],
  effectNote:'Set it in your own or an adjacent square with Quick Snares, Snarecrafter Dedication, Snare Genius (3 actions) or Lightning Snares (1 action). It springs when a '+(snare.largest?'Small or Medium creature':'Small or larger creature')+(snare.trigger==='adjacent'?' moves next to it: ':' enters its square: ')+'DC '+snare.dc+' '+snare.save+'.'};
}
