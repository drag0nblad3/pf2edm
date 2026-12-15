// Shared data-only reader: safe to use on unmerged refs without executing their code.
export const runtimeCatalogNames=['primitive-spell-actions','runtime-worn-item-rules','runtime-worn-save-rules','runtime-creature-action-rules',
 'runtime-monster-save-abilities','runtime-monster-save-rules','runtime-monster-maneuvers','runtime-monster-physical-modes',
 'runtime-monster-reload','runtime-monster-standalone-thrown','runtime-feat-rules','runtime-check-feat-rules',
 'runtime-contextual-feat-rules','runtime-resistance-feat-rules','runtime-strike-feat-rules','runtime-strike-rider-rules',
 'runtime-owned-statistic-rules','runtime-spell-save-rules','runtime-class-grants','ancestry-fixed-strikes','ancestry-fixed-lore-grants',
 'reviewed-direct-save-admission','reviewed-enemy-strike-riders','reviewed-enemy-strike-save-riders','reviewed-formula-grants','reviewed-item-spell-activations'];
export function readRuntimeCatalogBindings(read,{allowMissing=false}={}){
 const bindings=[],missing=[];
 const runtimeCatalogs=runtimeCatalogNames.flatMap(name=>{
  const path='src/data/compendium/'+name+'.json';
  let input;
  try{input=read(path)}catch(e){if(!allowMissing)throw e;missing.push(path);return [];}
  const raw=JSON.parse(input),records=raw.records??raw.nodes??(name==='reviewed-formula-grants'?raw.grants:undefined);
  if(!Array.isArray(records))throw Error('Unexpected catalog shape: '+path);
  const ids=new Set(),parents=new Set();
  let profiles=0;
  const add=(sourceId,route)=>bindings.push({sourceId,route,stage:'catalogued'});
  for(const r of records){
   // Reviewed embedded items carry a complete item identity, not the parent root.
   const id=r.sourceId??r.id??r.abilityId??(name==='reviewed-formula-grants'?r.feat:name==='reviewed-item-spell-activations'?r.equipmentId:name.startsWith('reviewed-enemy-strike-')?r.item:undefined),parent=r.parentId??r.root;
   if(typeof parent==='string'&&parent.includes(':'))parents.add(parent);
   const ranks=name==='reviewed-direct-save-admission'?(r.ranks??[]).map(String):Object.keys(r.profiles??{});
   profiles+=ranks.length;
   if(typeof id==='string'&&id.includes(':')){
    ids.add(id);add(id,'catalog:'+name);
    for(const rank of ranks)add(id,'catalog:'+name+':rank:'+rank);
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

/** Exact exclusion identities. DNI uses parent#embedded while compiled
 * creature records use parent/item:embedded. Never exclude a parent merely
 * because one embedded ability is DNI. */
export function readDniSourceIds(read){
 const raw=JSON.parse(read('src/data/compendium/content-dni.json'));
 if(!Array.isArray(raw.entries))throw Error('Invalid DNI catalog');
 return new Set(raw.entries.filter(e=>e.status==='DNI'&&typeof e.id==='string').map(e=>e.id.replace('#','/item:')));
}
export function isExcludedBinding(id,excluded){
 const normalized=id.replace('#','/item:');
 if(excluded.has(normalized))return true;
 const nested=normalized.indexOf('/item:');
 return nested>=0&&excluded.has(normalized.slice(0,nested));
}
