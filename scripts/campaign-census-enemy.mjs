// Whole-enemy census helpers: import-note coverage and Foundry action links.
const arr = value => Array.isArray(value) ? value : [];

// Import-time source notes that duplicate a dedicated requirement domain.
const NOTE_COVERAGE=[
  [/^Special abilities are reference-only/,()=>true], // each ability is its own census occurrence
  [/^Alternate movement modes/,d=>d.has('archive-movement')||d.has('movement')],
  [/^Unsupported strike: /,d=>d.has('missing-strike')||d.has('strike')],
  [/^Large creature footprint/,d=>d.has('geometry')],
  [/^Review additional damage\/effects on /,d=>d.has('strike-rider')],
  [/^Manual spellcasting: /,d=>d.has('spell')||d.has('archive-casting')||d.has('casting-resource')],
  [/^Review (immunity|resistance|weakness): /,d=>d.has('defense')||d.has('archive-defense')],
];
export const noteCovered=(note,domains)=>typeof note==='string'&&NOTE_COVERAGE.some(([re,f])=>re.test(note)&&f(domains));

const abilityKey=name=>String(name??'').toLowerCase().replace(/\(.*?\)/g,'').replace(/[^a-z ]/g,'').replace(/\s+/g,' ').trim();
/** Action item on the pinned Foundry creature with the same ability name. */
export function foundryAction(root,name){
  const key=abilityKey(name);
  const item=arr(root?.items).find(x=>x.type==='action'&&abilityKey(x.name)===key)??arr(root?.items).find(x=>abilityKey(x.name)===key);
  if(!item)return undefined;
  const text=item.system?.description?.value??'';
  const rules=arr(item.system?.rules).length>0,links=/@(Damage|Check|Template|UUID)\[/.test(text);
  return {id:root.id+'/'+item.sourceId,name:item.name,readable:rules&&links?'rules-and-links':rules?'rules':links?'inline-links':'prose'};
}



// A scoped source review is not whole-ability execution evidence. Consume the
// final placement disposition (including integrability and variation gates),
// not a name-only or shared-root success from another placement. An exact
// DNI exclusion satisfies the implementation obligation, not automation.
export const isAbilityRequirement=q=>q.domain==='ability'||q.domain==='spell';
export function abilityRequirementSatisfied(q,rows,abilities){
  if(!isAbilityRequirement(q)||!/^ability:\d+$/.test(q.occurrence))return false;
  const a=arr(abilities)[Number(q.occurrence.split(':')[1])],d=q.detail;
  if(!a||!d||q.name!==a.name||d.type!==a.type||d.actions!==a.actions||d.description!==a.description||
     (d.saveSourceId??null)!==(a.publishedSaveSourceId??null))return false;
  return rows.some(row=>row.occurrence===q.occurrence&&row.name===q.name&&(row.suitability?.status==='DNI'||row.status==='automated'&&row.blockers.length===0));
}
