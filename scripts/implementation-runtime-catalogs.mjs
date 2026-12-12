// Shared data-only reader: safe to use on unmerged refs without executing their code.
export const runtimeCatalogNames=['primitive-spell-actions','runtime-worn-item-rules','runtime-worn-save-rules','runtime-creature-action-rules',
 'runtime-monster-save-abilities','runtime-monster-save-rules','runtime-monster-maneuvers','runtime-monster-physical-modes',
 'runtime-monster-reload','runtime-monster-standalone-thrown','runtime-feat-rules','runtime-check-feat-rules',
 'runtime-contextual-feat-rules','runtime-resistance-feat-rules','runtime-strike-feat-rules','runtime-strike-rider-rules',
 'runtime-owned-statistic-rules','runtime-spell-save-rules','runtime-class-grants','ancestry-fixed-strikes','ancestry-fixed-lore-grants'];
export function readRuntimeCatalogBindings(read,{allowMissing=false}={}){
 const bindings=[],missing=[];
 const runtimeCatalogs=runtimeCatalogNames.flatMap(name=>{
  const path='src/data/compendium/'+name+'.json';
  let input;
  try{input=read(path)}catch(e){if(!allowMissing)throw e;missing.push(path);return [];}
  const raw=JSON.parse(input),records=raw.records??raw.nodes;
  if(!Array.isArray(records))throw Error('Unexpected catalog shape: '+path);
  const ids=new Set(),parents=new Set();
  let profiles=0;
  const add=(sourceId,route)=>bindings.push({sourceId,route,stage:'catalogued'});
  for(const r of records){
   const id=r.sourceId??r.id??r.abilityId,parent=r.parentId;
   if(typeof parent==='string'&&parent.includes(':'))parents.add(parent);
   profiles+=Object.keys(r.profiles??{}).length;
   if(typeof id==='string'&&id.includes(':')){
    ids.add(id);add(id,'catalog:'+name);
    for(const rank of Object.keys(r.profiles??{}))add(id,'catalog:'+name+':rank:'+rank);
    for(const grant of r.grants??[])if(typeof grant.targetId==='string')add(id,'catalog:'+name+':grant:'+grant.targetId);
   }else if(typeof parent==='string'&&parent.includes(':')){
    const embedded=r.weaponId??r.itemId;
    if(typeof embedded==='string')add(parent,'catalog:'+name+':embedded:'+embedded);
   }
  }
  return [{name,records:records.length,sourceIds:ids.size,parentSources:parents.size,rankProfiles:profiles}];
 });
 return {bindings,runtimeCatalogs,missing};
}
