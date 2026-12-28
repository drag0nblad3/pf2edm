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
 /** Right after casting from it, its user can fascinate the enemies around them. */
 readonly spotlight?:true;
 readonly rider?:{readonly on:'failed-save';readonly persistent:{readonly formula:string;readonly type:string}};
}
function read(entry:CompiledEntry):[string,Inscription][]{
 const [action]=entry.actions,[effect]=action?.effects??[];
 if(effect?.type!==INSCRIBED_SPELL)return [];
 const {rank,spell,rider,spotlight,...other}=effect.data as unknown as Inscription,[pool]=entry.resources;
 if(Object.keys(other).length||!Number.isSafeInteger(rank)||rank<1||rank>10||entry.resources.length!==1||pool.max!==1||rider&&(!spell||rider.on!=='failed-save'))throw Error('Unsupported compiled inscription: '+entry.sourceId);
 return [[entry.sourceId,{rank,daily:pool.recovery.kind==='daily-preparations',...(spell?{spell}:{}),...(spotlight?{spotlight:true as const}:{}),...(rider?{rider}:{})}]];
}
const inscriptions=new Map(itemEntries.flatMap(read));
export const inscriptionOf=(sourceId:string|undefined):Inscription|undefined=>sourceId===undefined?undefined:inscriptions.get(sourceId);
export const SPELL_CARDS='item.spell-cards';
/** A deck whose cards each cast one cantrip, with the deck's own statistics. */
export interface SpellCards {readonly cards:number;readonly holds:'one-cantrip'|'each-cantrip';readonly rank:number;readonly dc:number;readonly attack:number;readonly traits:readonly string[]}
const decks=new Map(itemEntries.flatMap((entry):[string,SpellCards][]=>{
 const [action]=entry.actions,[effect]=action?.effects??[];
 if(effect?.type!==SPELL_CARDS)return [];
 const d=effect.data as unknown as SpellCards;
 if(!['one-cantrip','each-cantrip'].includes(d.holds)||[d.cards,d.rank,d.dc,d.attack].some(n=>!Number.isSafeInteger(n)||n<1)||entry.resources[0]?.max!==d.cards)throw Error('Unsupported compiled deck: '+entry.sourceId);
 return [[entry.sourceId,{...d,traits:['manipulate']}]];
}));
export const spellCards=(sourceId:string|undefined):SpellCards|undefined=>sourceId===undefined?undefined:decks.get(sourceId);
/** The blank scroll of each rank. */
export const scrollOfRank=(rank:number):string|undefined=>[...inscriptions].find(([,i])=>!i.daily&&i.rank===rank)?.[0];

/** The wand of each rank that records its own spell. */
export const wandOfRank=(rank:number):string|undefined=>[...inscriptions].find(([,i])=>i.daily&&!i.spell&&!i.rider&&!i.spotlight&&i.rank===rank)?.[0];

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
