import type {CompiledEntry} from '../core/contracts';
import {isRecord} from '../core/predicates';
import {itemEntries} from '../imports/compiledEntries';

export const INSCRIBED_SPELL='item.inscribed-spell';
/** A wand or scroll: its owner casts the spell in it with their own statistics. */
export interface Inscription {
 readonly rank:number;
 /** The one spell it is made with; any other wand or scroll records its own. */
 readonly spell?:string;
 /** Wands recover each day. A scroll is spent. */
 readonly daily:boolean;
 readonly rider?:{readonly on:'failed-save';readonly persistent:{readonly formula:string;readonly type:string}};
}
function read(entry:CompiledEntry):[string,Inscription][]{
 const [action]=entry.actions,[effect]=action?.effects??[];
 if(effect?.type!==INSCRIBED_SPELL)return [];
 const {rank,spell,rider,...other}=effect.data as unknown as Inscription,[pool]=entry.resources;
 if(Object.keys(other).length||!Number.isSafeInteger(rank)||rank<1||rank>10||entry.resources.length!==1||pool.max!==1||rider&&(!spell||rider.on!=='failed-save'))throw Error('Unsupported compiled inscription: '+entry.sourceId);
 return [[entry.sourceId,{rank,daily:pool.recovery.kind==='daily-preparations',...(spell?{spell}:{}),...(rider?{rider}:{})}]];
}
const inscriptions=new Map(itemEntries.flatMap(read));
export const inscriptionOf=(sourceId:string|undefined):Inscription|undefined=>sourceId===undefined?undefined:inscriptions.get(sourceId);
/** The blank scroll of each rank. */
export const scrollOfRank=(rank:number):string|undefined=>[...inscriptions].find(([,i])=>!i.daily&&i.rank===rank)?.[0];

/** The spell's program with what the wand adds to each failed save, or
 * undefined when the program has no such branch to add it to. */
export function withInscriptionRider(steps:unknown,rider:NonNullable<Inscription['rider']>):unknown{
 let added=0;
 const burn=(step:unknown)=>{
  if(!isRecord(step)||step.primitive!=='damage.combat-application'||!isRecord(step.input)||step.input.recipient!=='recipient')return step;
  added++;
  return {...step,input:{...step.input,persistent:[...Array.isArray(step.input.persistent)?step.input.persistent:[],{...rider.persistent}]}};
 };
 const next=Array.isArray(steps)?steps.map(step=>{
  if(!isRecord(step)||step.primitive!=='composition.branch'||!isRecord(step.input)||step.input.on!=='save-degree'||!isRecord(step.input.branches))return step;
  const {failure,criticalFailure}=step.input.branches;
  return {...step,input:{...step.input,branches:{...step.input.branches,failure:Array.isArray(failure)?failure.map(burn):failure,criticalFailure:Array.isArray(criticalFailure)?criticalFailure.map(burn):criticalFailure}}};
 }):undefined;
 return added===2?next:undefined;
}
