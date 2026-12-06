// Archive clause inventory and triage; no parser or runtime dependencies.
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex');
// Triage is not a translation or an exemption from source review. Only
// exact reviewed descriptions get a descriptive/redundant hint. Other
// unrecognized text remains unknown, even when no mechanical keyword occurs.
export function classifyUnresolvedClause(r){
 if(r.status!=='unresolved')return null;
 if(r.partial?.segments?.some(s=>s.status==='candidate-fragment'))return 'partially-translated-rule';
 if(r.scope.degree||r.scope.heightened||r.scope.section||r.scope.list)return 'explicit-rule-context';
 if(r.kind==='localization-reference')return 'source-resolution';
 if(r.kind==='unparsed-markup')return 'markup-review';
 const body=r.raw.replace(/^<p>/i,'').replace(/<\/p>$/i,'').trim();
 if(/^(?:These blades come in a variety of shapes and styles, but they are typically 2 feet long\.|The rapier is a long and thin piercing blade with a basket hilt\. It is prized among many as a dueling weapon\.)$/.test(body))return 'descriptive-review';
 if(/^(?:This small, bladed weapon is held in one hand and used to stab a creature in close combat\. It can also be thrown\.|A long metal shaft ending with a metal spike, a spear can be used one-handed as a melee weapon and can be thrown\.|This thin spear is well balanced for throwing but is not designed for melee use\.)$/.test(body))return 'structured-overlap-review';
 if(/@(?:Check|Damage|UUID|Template)\[|\b(?:must|cannot|can't|saving throw|save|counteract|Hit Points|damage|immune|bonus|penalty|duration|reaction|Stride|Strike|Dismiss)\b/i.test(body))return 'mechanical-signal-review';
 return 'unknown-review';
}
export function makeClauseInventory(){
 const map=new Map();
 let candidates=0,unresolved=0,descriptive=0,descriptiveIntroductions=0,partialParagraphs=0,partialCandidateFragments=0;
 const descriptiveFragments=new Map();
 let descriptiveFragmentOccurrences=0,mixedParagraphs=0,remainingRuleFragments=0;
 const partialFamilies={},parserComparisonCounts={},parserComparisonGroups=new Map();
 return {
  add(entry,rows,low){
   for(const r of rows){
    if(r.status==='structural')continue;
    if(r.parserComparison){const k=r.parserComparison.status;parserComparisonCounts[k]=(parserComparisonCounts[k]??0)+1;if(!parserComparisonGroups.has(k))parserComparisonGroups.set(k,new Set());parserComparisonGroups.get(k).add(entry.reviewKey);}
    if(r.status==='candidate')candidates++;else if(r.status==='descriptive')descriptive++;else unresolved++;
    descriptiveIntroductions+=(r.semantic?.evidence??[]).filter(e=>['descriptive-prefix','descriptive','reviewed-narrative'].includes(e.kind)).length+(r.descriptiveRetry?.excluded.length??0);
    if(r.status==='unresolved'&&r.partial){
     const excluded=r.partial.segments.flatMap(s=>s.status==='descriptive-fragment'?[s.raw]:s.descriptivePrefix?[s.descriptivePrefix.raw]:[]);
     if(excluded.length){
      mixedParagraphs++;
      remainingRuleFragments+=r.partial.segments.filter(s=>s.status==='unresolved-fragment').length;
      for(const raw of excluded){descriptiveFragmentOccurrences++;descriptiveFragments.set(raw,(descriptiveFragments.get(raw)??0)+1);}
     }
    }
    if(r.partial){partialParagraphs++;for(const s of r.partial.segments)if(s.status==='candidate-fragment'){partialCandidateFragments++;partialFamilies[s.family]=(partialFamilies[s.family]??0)+1;}}
    // Identical unresolved wording shares review work, not contextual meaning.
    // Include candidate semantics in key to separate context-dependent UUIDs.
    const key=hash(JSON.stringify([r.clauseKey,r.scope.sourceLayer??null,r.scope.localizationKey??null,r.scope.rankModes??null,r.scope.layerKind??null,r.scope.layerKey??null,r.scope.list??null,r.status,r.steps??null,r.requires??null,r.parserComparison??null]));
    if(!map.has(key))map.set(key,{key,status:r.status,kind:r.kind,raw:r.raw,scope:r.scope,family:r.family??null,partial:r.partial??null,descriptiveRetry:r.descriptiveRetry??null,triage:classifyUnresolvedClause(r),parserComparison:r.parserComparison??null,occurrences:0,groups:new Set(),lowGroups:new Set(),examples:[]});
    const row=map.get(key);row.occurrences++;row.groups.add(entry.reviewKey);if(low)row.lowGroups.add(entry.reviewKey);
    if(row.examples.length<5)row.examples.push({id:entry.id,start:r.start,end:r.end,sourceLayer:r.scope.sourceLayer??'base',localizationKey:r.scope.localizationKey??null,rankModes:r.scope.rankModes??null,layerKind:r.scope.layerKind??null,layerKey:r.scope.layerKey??null});
   }
  },
  finish(){
   const rows=[...map.values()].map(r=>({...r,groups:r.groups.size,lowGroups:r.lowGroups.size})).sort((a,b)=>b.lowGroups-a.lowGroups||b.groups-a.groups||(a.key<b.key?-1:1));
   const families={},unresolvedTriage={};for(const r of rows){if(r.family)families[r.family]=(families[r.family]??0)+r.occurrences;if(r.triage){const t=unresolvedTriage[r.triage]??={uniqueClauses:0,occurrences:0};t.uniqueClauses++;t.occurrences+=r.occurrences;}}
   return {rows,summary:{candidateOccurrences:candidates,unresolvedOccurrences:unresolved,descriptiveOccurrences:descriptive,descriptiveIntroductions,descriptiveFragmentOccurrences,mixedParagraphs,remainingRuleFragments,uniqueDescriptiveFragments:descriptiveFragments.size,topDescriptiveFragments:[...descriptiveFragments].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,30).map(([raw,occurrences])=>({raw,occurrences})),uniqueDescriptiveClauses:rows.filter(r=>r.status==='descriptive').length,uniqueCandidateClauses:rows.filter(r=>r.status==='candidate').length,uniqueUnresolvedClauses:rows.filter(r=>r.status==='unresolved').length,partialParagraphs,partialCandidateFragments,partialFamilies,families,unresolvedTriage,parserComparisonCounts,parserComparisonGroups:Object.fromEntries([...parserComparisonGroups].map(([k,v])=>[k,v.size]))}};
  }
 };
}
