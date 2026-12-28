import rows from '../../../data/compendium/compiled-entries.json';
import type {CompiledEntry} from '../core/contracts';

const byId=new Map(rows.map(e=>[e.sourceId,e]));
/** The compiled entry of a source, when it has one. */
export const findCompiledEntry=(sourceId:string|undefined):CompiledEntry|undefined=>sourceId===undefined?undefined:byId.get(sourceId);
/** An entry play depends on. One that stopped compiling is a build error,
 * never a silently missing ability. */
export function compiledEntry(sourceId:string):CompiledEntry{
 const entry=byId.get(sourceId);
 if(!entry)throw Error('Not a compiled entry: '+sourceId);
 return entry;
}
/** Spells played as an aura around their caster. */
export const compiledAuraSources:readonly string[]=rows.filter(e=>(e as CompiledEntry).actions[0]?.effects[0]?.type==='spell.aura').map(e=>e.sourceId);
/** Strikes played from an authored program. */
export const strikeProgramEntries:readonly CompiledEntry[]=(rows as readonly CompiledEntry[]).filter(e=>e.actions[0]?.effects[0]?.type==='strike.resolve');
/** Items played from their own entry. */
export const itemEntries:readonly CompiledEntry[]=rows.filter(e=>e.sourceKind==='item');
/** Abilities that belong to one stat block, by creature ID. */
export const embeddedEntries:ReadonlyMap<string,readonly CompiledEntry[]>=rows.reduce((map,e)=>{
 const root=/^(.+)\/item:/.exec(e.sourceId)?.[1];
 return root?map.set(root,[...map.get(root)??[],e]):map;
},new Map<string,CompiledEntry[]>());
