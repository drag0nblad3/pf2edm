import rows from '../../../data/compendium/compiled-entries.json';
import type {CompiledEntry} from '../core/contracts';

const byId=new Map(rows.map(e=>[e.sourceId,e]));
/** An entry play depends on. One that stopped compiling is a build error,
 * never a silently missing ability. */
export function compiledEntry(sourceId:string):CompiledEntry{
 const entry=byId.get(sourceId);
 if(!entry)throw Error('Not a compiled entry: '+sourceId);
 return entry;
}
