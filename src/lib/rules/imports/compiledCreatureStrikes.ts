import {embeddedEntries} from './compiledEntries';

/** Several of a creature's own Strikes in one two-action activity, named as in
 * its stat block and in printed order. */
export interface StrikeSeries {
 sourceId:string;name:string;weapons:readonly string[];
 /** Fewer Strikes are allowed after "up to". */
 min:number;penalty:number;
 /** Whether `each` Strike counts toward the multiple attack penalty, or all as `one`. */
 count:'each'|'one';
 /** `deferred`: every Strike at another creature, and the penalty grows afterwards. */
 timing:'sequential'|'deferred';
}
/** What the creature's critical hits with a Strike make ready again. */
export interface CriticalRecharge {sourceId:string;name:string;ability:string;
 /** What it may regain a slot of instead. */
 slots?:SpellSlots;
}
/** One pool of spontaneous slots of one rank: any use of one spell counts against all. */
export interface SpellSlots {entryId:string;rank:number;count:number;dc:number;attack:number;tradition:string;spells:readonly {name:string;itemId:string;spellSourceId:string}[]}
const read=<T>(type:string)=>new Map([...embeddedEntries].flatMap(([root,entries])=>{
 const rows=entries.flatMap(e=>{
  const action=e.actions[0],effect=action?.effects[0];
  return effect?.type===type?[{sourceId:e.sourceId,name:action.source.name,...effect.data} as unknown as T]:[];
 });
 if(rows.length>1)throw Error(root+' has two abilities of the kind '+type);
 return rows.length?[[root,rows[0]] as const]:[];
})) as ReadonlyMap<string,T>;
export const compiledStrikeSeries=read<StrikeSeries>('strike.series');
export const compiledCriticalRecharges=read<CriticalRecharge>('strike.critical-recharge');
