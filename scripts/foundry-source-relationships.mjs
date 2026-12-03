// Explicit non-rule source relationships from the pinned upstream pack
// converter. These records express identity and relationship only, not grants,
// suppression, effect application, deity eligibility or mechanical execution.
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const entries=x=>obj(x)?Object.entries(x).sort(([a],[b])=>cmp(a,b)):[];
export function collectAdditionalSourceReferences(record){
 const s=record.system??{},refs=[];
 const add=(path,value,kind)=>{
  // Inventory the literal source link; unresolved dynamic values are separate
  // from the observed upstream name-conversion scope.
  if(typeof value==='string'&&value.startsWith('Compendium.'))
   refs.push({kind,path,reference:value,upstreamNameField:true});
 };
 if(record.type==='feat'&&Array.isArray(s.subfeatures?.suppressedFeatures))
  s.subfeatures.suppressedFeatures.forEach((value,i)=>add(['system','subfeatures','suppressedFeatures',i],value,'suppressed-feature'));
 if(['feat','action'].includes(record.type)&&obj(s.selfEffect))
  add(['system','selfEffect','uuid'],s.selfEffect.uuid,'self-effect');
 if(['ancestry','background','class','kit'].includes(record.type))
  for(const [k,item] of entries(s.items)){
   // Existing top-level progression IDs are stable and retained.
   if(record.type==='kit'||record.parentId)add(['system','items',k,'uuid'],item?.uuid,'additional-progression');
   for(const [j,sub] of entries(item?.items))add(['system','items',k,'items',j,'uuid'],sub?.uuid,'nested-progression');
  }
 if(record.type==='deity')
  for(const [k,value] of entries(s.spells))add(['system','spells',k],value,'deity-spell');
 return refs;
}
export const relationshipCapability=Object.freeze({
 'suppressed-feature':'feature-suppression-lifecycle',
 'self-effect':'self-effect-action-composition',
 'additional-progression':'progression-acquisition',
 'nested-progression':'nested-progression-acquisition',
 'deity-spell':'deity-spell-eligibility'
});
