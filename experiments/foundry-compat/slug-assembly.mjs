// Experimental constructor-style slug assembly, not a live roll handler.
// Semantics reviewed against pinned Foundry StatisticModifier constructor.
// Caller must supply the complete ordered pre-adjustment candidate collection
// for exactly one owner/check; never deduplicate across separate rolls.
const slugPattern=/^[a-z0-9][a-z0-9-]*$/;
export function isLiteralSlug(s){return typeof s==='string'&&slugPattern.test(s)&&!/^\d+$/.test(s)&&!(s in Object.prototype);}
export function assembleBySlug(candidates){
 if(!Array.isArray(candidates))throw Error('Expected ordered candidate array');
 const seen=new Map(),ids=new Set();
 for(const c of candidates){
   if(!c||typeof c.id!=='string'||!c.id||ids.has(c.id)||!isLiteralSlug(c.slug)||
      !Number.isSafeInteger(c.value)||typeof c.initiallyEnabled!=='boolean')
     throw Error('Invalid or duplicate modifier identity');
   ids.add(c.id);
   const existing=seen.get(c.slug);
   // Keep the original position of the first slug. Constructor selection
   // uses initial enabled state and magnitude, not final predicate state.
   if(!existing||!existing.initiallyEnabled||Math.abs(c.value)>Math.abs(existing.value))
     seen.set(c.slug,c);
 }
 const selected=[...seen.values()];
 const winners=new Map(selected.map(c=>[c.slug,c.id]));
 return {selected,suppressed:candidates.filter(c=>winners.get(c.slug)!==c.id)
   .map(c=>({id:c.id,slug:c.slug,suppressedBy:winners.get(c.slug)}))};
}

// Integrate with native stacking only after an authoritative caller settles
// predicate/adjustment state for the selected entries. No fallback on error.
export function settleAssembly(assembly,settled,stack){
 if(!assembly||!Array.isArray(assembly.selected)||!Array.isArray(settled)||typeof stack!=='function')
   throw Error('Invalid settlement');
 const byId=new Map();
 const types=new Set(['circumstance','item','status','proficiency','untyped']);
 for(const s of settled){
   if(!s||typeof s.id!=='string'||byId.has(s.id)||!types.has(s.type)||
      !Number.isSafeInteger(s.value)||typeof s.applicable!=='boolean')
     throw Error('Invalid or duplicate settlement');
   byId.set(s.id,s);
 }
 if(byId.size!==assembly.selected.length)throw Error('Incomplete settlement');
 const inputs=assembly.selected.map(c=>{
   const s=byId.get(c.id);
   if(!s)throw Error('Missing selected modifier settlement: '+c.id);
   return {source:c.id,type:s.type,value:s.value,applicable:s.applicable};
 });
 return { ...stack(inputs), slugSuppressed:assembly.suppressed };
}
