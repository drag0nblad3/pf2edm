// Group verified mechanical references by their independently reviewed
// family and exact canonical source. Labels are work allocation, not
// executable primitive graphs or assertions that a ledger entry is sufficient.
const mechanical=new Set(['mechanical-dependency','mechanical-constraint']);
const compare=(a,b)=>a<b?-1:a>b?1:0;
const sort=xs=>[...xs].sort(compare);
const bump=(o,k)=>{o[k]=(o[k]??0)+1;};
export function makeSemanticFamilyHandoff(concepts){
 const ledger=new Map(),families=new Map(),seen=new Set();
 for(const c of concepts){
  if(!c||typeof c.id!=='string'||ledger.has(c.id))throw Error('Invalid or duplicate capability ledger entry');
  ledger.set(c.id,c);
 }
 const capabilityContext=family=>family.split(' / ').map(label=>{
  const c=ledger.get(label);
  return c?{label,ledgerId:c.id,stage:c.stage,implementation:c.implementation??null}:{label,stage:'unmapped-review-label'};
 });
 return {add(decision,source){
  if(!mechanical.has(decision.disposition))return;
  if(!source||source.sourceFingerprint!==decision.sourceFingerprint||seen.has(decision.id))throw Error('Duplicate or stale matched mechanical occurrence');
  seen.add(decision.id);
  const family=decision.family;
  let f=families.get(family);
  if(!f){f={family,capabilityContext:capabilityContext(family),occurrences:0,lowOccurrences:0,dispositions:{},definitions:new Map(),sources:new Set(),lowSources:new Set()};families.set(family,f);}
  f.occurrences++;f.lowOccurrences+=Number(source.low===true);bump(f.dispositions,decision.disposition);
  f.sources.add(decision.sourceId);if(source.low===true)f.lowSources.add(decision.sourceId);
  let g=f.definitions.get(decision.sourceDefinition);
  if(!g){g={family,definition:decision.sourceDefinition,low:false,occurrences:[]};f.definitions.set(g.definition,g);}
  g.low||=source.low===true;
  g.occurrences.push({id:decision.id,sourceId:decision.sourceId,sourceFingerprint:decision.sourceFingerprint,
    sourceFile:decision.sourceFile,name:decision.name,type:decision.type,low:source.low===true,
    path:decision.path,reference:decision.reference,targetId:decision.targetId,targetFingerprint:decision.targetFingerprint,
    targetDefinition:decision.targetDefinition,disposition:decision.disposition,contextHash:decision.contextHash,
    scope:decision.scope,evidenceSpan:decision.evidenceSpan,anchorSpan:decision.anchorSpan,rationale:decision.rationale});
 },finish(){
  const ordered=[...families.values()].map(f=>({family:f.family,capabilityContext:f.capabilityContext,occurrences:f.occurrences,
    lowOccurrences:f.lowOccurrences,distinctDefinitions:f.definitions.size,lowDefinitions:[...f.definitions.values()].filter(g=>g.low).length,
    distinctSources:f.sources.size,lowSources:f.lowSources.size,dispositions:f.dispositions}))
    .sort((a,b)=>b.lowDefinitions-a.lowDefinitions||b.distinctDefinitions-a.distinctDefinitions||b.occurrences-a.occurrences||compare(a.family,b.family));
  const rows=ordered.flatMap(({family})=>[...families.get(family).definitions.values()]
    .sort((a,b)=>Number(b.low)-Number(a.low)||compare(a.definition,b.definition))
    .map(g=>({...g,occurrences:g.occurrences.sort((a,b)=>compare(a.id,b.id)),status:'scoped-owner-review',productionActivated:false})));
  if(rows.reduce((n,r)=>n+r.occurrences.length,0)!==seen.size)throw Error('Incomplete semantic family partition');
  return {summary:{schemaVersion:1,mechanicalOccurrences:seen.size,families:ordered,
    distinctDefinitionsAcrossFamilies:new Set(rows.map(r=>r.definition)).size,
    scope:'Exact matched mechanical references grouped by reviewed family and canonical source; ledger stages are context only, not proof of missing or complete implementation. Families overlap across definitions.',productionActivated:0},rows};
 }};
}
