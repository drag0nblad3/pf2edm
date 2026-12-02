/**
 * Run with bun src/lib/rules/traits/inventory.ts --report (from repository root).
 * Read bundled compendiums only. No remote access or generated data mutations.
 * This is vocabulary inventory, not runtime automation coverage.
 */
import { readFileSync } from 'node:fs';
import { normalizeTraits, TRAIT_REGISTRY } from './traitRegistry.ts';
import type { TraitScope } from './traitRegistry.ts';

type Row = { id:string; scope:TraitScope; raw:readonly string[] };
type Raw = { id?:string; n?:string; name?:string; type?:string; t?:string[]; traits?:string[];
  strikes?:Raw[]; abilities?:Raw[]; slug?:string; action?:string };
function rows(file:string): [string,Raw][] {
  const data = JSON.parse(readFileSync(new URL('../../../data/compendium/'+file+'.json',import.meta.url),'utf8'));
  return Object.entries(data) as [string,Raw][];
}
function record(file:string,key:string,value:Raw,scope:TraitScope):Row {
  return {id:file+':'+(value.id??key),scope,raw:value.t??value.traits??[]};
}
export function bundledTraitRows():Row[] {
  const result:Row[]=[];
  for (const [file,scope] of [['feats','feat'],['spells','spell'],['tactics','action']] as const) {
    for (const [key,value] of rows(file)) result.push(record(file,key,value,scope));
  }
  for (const [key,value] of rows('equipment')) result.push(record('equipment',key,value,value.type==='weapon'?'weapon':'item'));
  for (const [key,value] of rows('creatures')) {
    const parent=record('creatures',key,value,'creature');
    result.push(parent);
    for (const [i,strike] of (value.strikes??[]).entries()) result.push(record(parent.id+':strike',String(i),strike,'weapon'));
    for (const [i,ability] of (value.abilities??[]).entries()) result.push(record(parent.id+':ability',String(i),ability,ability.action==='passive'?'effect':'action'));
  }
  return result;
}
export function inventoryTraits(rows:readonly Row[]) {
  const counts=new Map<string,{scope:TraitScope;id:string;status:string;count:number;examples:string[];rawExamples:string[]}>();
  const conflicts:{source:string;scope:TraitScope;ids:readonly string[]}[]=[];
  const implied=new Map<string,{scope:TraitScope;id:string;from:string;count:number}>();
  for (const row of rows) {
    const normalized=normalizeTraits(row.raw,row.scope);
    if(normalized.conflicts.length) conflicts.push({source:row.id,scope:row.scope,ids:normalized.conflicts});
    for(const t of normalized.active){
      if(!t.impliedBy) continue;
      const key=JSON.stringify([row.scope,t.id,t.impliedBy]);
      const value=implied.get(key)??{scope:row.scope,id:t.id,from:t.impliedBy,count:0};
      value.count++; implied.set(key,value);
    }
    for(const t of normalized.inputs) {
      const def=TRAIT_REGISTRY.get(t.id);
      const status=t.status!=='recognized'?t.status:def?.category==='classification'?'classification':'declared-not-wired';
      const key=JSON.stringify([row.scope,t.id,status]);
      const entry=counts.get(key)??{scope:row.scope,id:t.id,status,count:0,examples:[],rawExamples:[]};
      entry.count++;
      if(entry.examples.length<5&&!entry.examples.includes(row.id))entry.examples.push(row.id);
      if(entry.rawExamples.length<5&&!entry.rawExamples.includes(t.raw))entry.rawExamples.push(t.raw);
      counts.set(key,entry);
    }
  }
  return {sources:rows.length,traits:[...counts.values()].sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id)||a.scope.localeCompare(b.scope)),conflicts,implied:[...implied.values()].sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id))};
}
// Explicit command-line flag avoids performing file I/O when a diagnostics module imports this.
if(process.argv.includes('--report')) console.log(JSON.stringify(inventoryTraits(bundledTraitRows()),null,2));
