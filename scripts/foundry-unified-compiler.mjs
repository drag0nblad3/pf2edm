// Unified offline compiler: reuse existing native-facing translators; never activate gameplay.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive,buildAutomationReport,resolveReference,catalogSources} from './foundry-content-automation.mjs';
import {buildSpellReport} from './foundry-spell-compiler.mjs';
import {buildEffectReport} from './foundry-effect-compiler.mjs';
import {collectAdditionalSourceReferences,relationshipCapability} from './foundry-source-relationships.mjs';
import {makeReferenceReviewer,pinnedTarget} from './foundry-reference-review.mjs';
import {buildItemReviewIndex} from './foundry-item-handoff.mjs';
import {collectSuppressionSource,buildSuppressionReviewIndex} from './foundry-suppression-handoff.mjs';
import {collectProgressionSource,buildProgressionReviewIndex,summarizeProgressionReview} from './foundry-progression-review.mjs';
import {buildDerivedReviewIndex} from './foundry-derived-handoff.mjs';
import {buildGrantReviewIndex,buildGrantClosureIndex} from './foundry-grant-handoff.mjs';
import {describeMutation,summarizeMutations} from './foundry-mutation-review.mjs';
import {lowerReviewOperation} from './foundry-review-operations.mjs';
import {analyzeDependencies} from './foundry-dependency-analysis.mjs';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const literal=x=>typeof x==='string'&&x.length>0&&x.trim()===x&&!/[{}@]/.test(x);
const families=new Set(['FlatModifier','RollOption','ActiveEffectLike','ItemAlteration','DamageDice','GrantItem','Aura','ChoiceSet']);
const sorted=xs=>[...new Set(xs)].sort(cmp);
const canonical=x=>Array.isArray(x)?x.map(canonical):object(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
export const SCHEMA=1;
// Include implementation files in cache identity so a translator update cannot
// accidentally reuse an older syntax artifact. No archive/runtime code evaluation.
const compilerIdentity=()=>digest([
 'foundry-unified-compiler.mjs','foundry-item-handoff.mjs','foundry-suppression-handoff.mjs','foundry-progression-review.mjs','foundry-derived-handoff.mjs','foundry-grant-handoff.mjs','foundry-mutation-review.mjs','foundry-source-relationships.mjs','foundry-contextual-number.mjs','foundry-reference-review.mjs','foundry-native-handoff.mjs','foundry-review-operations.mjs','foundry-dependency-analysis.mjs','foundry-content-automation.mjs','foundry-spell-compiler.mjs',
 'foundry-effect-compiler.mjs','foundry-effect-rank-values.mjs','foundry-spell-outcome-translation.mjs',
 '../src/lib/rules/imports/foundryTranslation.mjs'
].map(p=>fs.readFileSync(new URL(p,import.meta.url),'utf8')));

function predicateShape(raw){
 if(!Array.isArray(raw))return {status:'blocked',code:'malformed-predicate'};
 const opts=new Map(),numericFacts=new Map();
 // Identity mappings here are syntax placeholders, NOT authoritative context.
 const walk=(p,depth=0)=>{
  if(depth>16)return;
  if(typeof p==='string'){if(literal(p))opts.set(p,p);return;}
  if(!object(p))return;
  for(const [k,v] of Object.entries(p)){
   if(k==='eq'&&Array.isArray(v)&&literal(v[0])&&typeof v[1]==='number'&&Number.isFinite(v[1])){
    const o=v[0]+':'+v[1];opts.set(o,o);
   }else if(['gt','gte','lt','lte'].includes(k)&&Array.isArray(v)){
    for(const operand of v)if(typeof operand==='string'&&/^[a-z][a-z0-9:_-]*$/.test(operand))numericFacts.set(operand,operand);
   }else if(['and','or','nand','nor','xor','iff'].includes(k)&&Array.isArray(v))v.forEach(x=>walk(x,depth+1));
   else if(['if','then','not'].includes(k))walk(v,depth+1);
  }
 };
 raw.forEach(p=>walk(p));
 const r=translatePredicate(raw,opts,numericFacts);
 return r.status==='candidate'?{status:'syntax-only',ast:r.predicate,requiredOptions:sorted(opts.keys()),requiredNumericDomains:sorted(numericFacts.keys())}:{status:'blocked',code:r.code,message:r.message};
}
function syntax(raw){
 if(!object(raw)||!literal(raw.key))return {status:'blocked',code:'malformed-rule'};
 if(raw.ignored===true)return {status:'disabled'};
 if(raw.ignored!==undefined&&raw.ignored!==false)return {status:'blocked',code:'invalid-ignored-flag'};
 const issues=[],shape={status:'syntax-only',family:raw.key,fields:Object.keys(raw).sort(cmp)};
 if(Object.hasOwn(raw,'selector')){
  const ss=Array.isArray(raw.selector)?raw.selector:[raw.selector];
  if(!ss.length||ss.length>32||!ss.every(literal)||new Set(ss).size!==ss.length)issues.push('selector-shape');
  else shape.selectors=ss;
 }
 if(Object.hasOwn(raw,'predicate')){
  shape.predicate=predicateShape(raw.predicate);
  if(shape.predicate.status==='blocked')issues.push(shape.predicate.code);
 }
 if(raw.key==='FlatModifier'||raw.key==='DamageDice'){
  if(!shape.selectors)issues.push('missing-literal-selector');
 }
 if(raw.key==='RollOption'){
  if(literal(raw.option))shape.option=raw.option;else issues.push('dynamic-or-missing-roll-option');
  // Domain, toggles, suboptions and priority are retained in raw, not inferred.
 }
 if(raw.key==='ActiveEffectLike'||raw.key==='ItemAlteration'){
  if(literal(raw.mode))shape.mode=raw.mode;else issues.push('missing-or-dynamic-mode');
  if(raw.key==='ActiveEffectLike'){
   if(literal(raw.path))shape.path=raw.path;else issues.push('missing-or-dynamic-path');
  }else if(literal(raw.property))shape.property=raw.property;else issues.push('missing-or-dynamic-property');
 }
 if(raw.key==='GrantItem'&&!literal(raw.uuid))issues.push('dynamic-or-missing-grant');
 if(raw.key==='Aura'&&!Array.isArray(raw.effects))issues.push('nonliteral-aura-effects');
 if(raw.key==='ChoiceSet'){
  shape.choiceKind=Array.isArray(raw.choices)?'explicit':object(raw.choices)?'query':typeof raw.choices==='string'?'reference':'unknown';
  if(shape.choiceKind==='unknown')issues.push('missing-choice-provider');
 }
 if(!families.has(raw.key))issues.push('family-not-in-priority-slice');
 return {...shape,issues:sorted(issues)};
}

function references(raw,archive,id){
 const refs=[];
 if(!object(raw))return refs;
 const add=(value,at,kind)=>{
  refs.push({id:id+'/ref:'+JSON.stringify(at),kind,path:at,upstreamNameField:typeof value==='string'&&value.startsWith('Compendium.'),reference:typeof value==='string'?value:null,...resolveReference(value,archive)});
 };
 const walk=(v,at)=>{
  if(Array.isArray(v)){v.forEach((x,i)=>walk(x,[...at,i]));return;}
  if(typeof v==='string'&&v.startsWith('Compendium.')){add(v,at,raw.key==='ChoiceSet'&&at[0]==='choices'?'choice':'reference');return;}
  if(!object(v))return;
  for(const k of Object.keys(v).sort(cmp)){
   const x=v[k],p=[...at,k];
   if(['uuid','itemUuid','effectUuid'].includes(k)){
    add(x,p,raw.key==='GrantItem'&&at.length===0&&k==='uuid'?'grant':raw.key==='Aura'?'aura':'reference');
   }else if(raw.key==='ChoiceSet'&&k==='value'&&typeof x==='string'&&x.startsWith('Compendium.'))add(x,p,'choice');
   else walk(x,p);
  }
 };
 walk(raw,[]);
 if(raw.key==='GrantItem'&&!Object.hasOwn(raw,'uuid'))add(undefined,['uuid'],'grant');

 return refs.sort((a,b)=>cmp(a.id,b.id));
}
const low=(m)=>m.priorityLevel===null?['class','ancestry','heritage','background'].includes(m.type):
 Number.isSafeInteger(m.priorityLevel)&&m.priorityLevel<=(m.parentId||['npc','hazard'].includes(m.type)?7:m.type==='spell'?3:5);
const stage=(translation)=>({translation,runtimeBound:false,executable:false,verified:false});
const indexUnique=(rows,label)=>{
 const m=new Map();
 for(const r of rows){if(m.has(r.id))throw Error('Duplicate '+label+': '+r.id);m.set(r.id,r);}
 return m;
};

// Cache only pure, local syntax artifacts, keyed by exact input and compiler
// bytes. Reference resolution, specialized translators, and coverage are
// always recalculated against the complete current archive.
export function compileArchive(archive,{previous=null,catalogs,automation,spells,effects,referenceApprovals=null}={}){
 const compiler=compilerIdentity(),revision=archive.manifest.revision;
 const reviewer=makeReferenceReviewer(archive,referenceApprovals);
 const a=automation??buildAutomationReport(archive,catalogs);
 const s=spells??buildSpellReport(archive);
 const e=effects??buildEffectReport(archive,s);
 for(const report of [a,s,e])if(report.revision!==revision)throw Error('Translator revision mismatch');
 const ar=indexUnique(a.rows,'automation occurrence'),proposals=indexUnique(a.proposals,'proposal');
 const effectDocs=indexUnique(e.effects,'effect'),spellDocs=indexUnique(s.spells,'spell');
 const er=indexUnique(e.effects.flatMap(x=>x.rows),'effect occurrence');
 const rawDocs=indexUnique(archive.rules.map(x=>({id:x.record.id,record:x.record})), 'source');
 // Previous reports are hints, not trusted input. Cache only when the exact
 // syntax result hash matches the original content-addressed cache entry.
 // Recompute cheap predicate shape on cache misses; callers should only pass
 // locally generated reports (not external approvals or runtime definitions).
 const cache=previous?.schemaVersion===SCHEMA&&previous.compiler===compiler?
  indexUnique(previous.occurrences??[],'previous occurrence'):new Map();
 const occurrences=[],dependencies=[],documents=[],definitions=[],gaps=new Map();
 const addGap=(reason,key,meta,occurrence)=>{
  const k=key+':'+reason,entry=gaps.get(k)??{key,reason,occurrences:0,sources:new Set(),roots:new Set(),lowRoots:new Set()};
  entry.occurrences+=Number(occurrence);entry.sources.add(meta.id);
  let root=meta;
  while(root.parentId){root=archive.docs.get(root.parentId);if(!root)throw Error('Missing source parent');}
  entry.roots.add(root.id);if(low(meta))entry.lowRoots.add(root.id);gaps.set(k,entry);
 };
 for(const meta of [...archive.docs.values()].sort((x,y)=>cmp(x.id,y.id))){
  const r=rawDocs.get(meta.id)?.record,rows=[],edges=[],blockers=new Set();
  for(const [index,raw] of (r?.system.rules??[]).entries()){
   const id=meta.id+'/rule:'+index,key=typeof raw?.key==='string'?raw.key:'<malformed>';
   const general=ar.get(id),effect=er.get(id),proposal=proposals.get(id);
   if(!general)throw Error('Missing occurrence in automation report '+id);
   const rawFingerprint=digest(raw),old=cache.get(id);
   // Cache is deliberately advisory; syntax remains independently validated.
   // This avoids a forged previous report manufacturing a candidate.
   const checked=syntax(raw);
   const shape=old?.rawFingerprint===rawFingerprint&&digest(old.syntax??null)===digest(checked)?old.syntax:checked;
   const refs=shape.status==='disabled'?[]:references(raw,archive,id).map(e=>reviewer.review(e,meta.id));
   edges.push(...refs);
   const reviewOperation=lowerReviewOperation(raw,shape,refs);
   const translated=[];
   if(general.status==='candidate')translated.push({adapter:'content-automation',binding:general.binding,bindings:general.bindings??[general.binding],selectors:general.selectors??[],fingerprint:proposal?.fingerprint??null});
   if(effect?.status==='candidate')translated.push({adapter:'effect-compiler',member:effect.member});
   const disabled=shape.status==='disabled';
   const reasons=new Set();
   if(!disabled){
    if(!translated.length)reasons.add(general.reason??'no-native-translation');
    if(effect?.status==='blocked'&&!translated.length)reasons.add(effect.reason??'effect-translation-blocked');
    if(!translated.length){
     if(shape.code)reasons.add(shape.code);
     for(const issue of shape.issues??[])reasons.add(issue);
    }
    for(const ref of refs)if(!pinnedTarget(ref))reasons.add('dependency-'+(ref.reason??ref.status));
    // A candidate does not imply scope, ownership, action binding, or provenance.
    if(translated.length)reasons.add('runtime-contract-not-certified');
   }
   const row={id,sourceId:meta.id,index,key,raw,rawFingerprint,syntax:shape,reviewOperation,
    stages:stage(disabled?'disabled':translated.length?'translated-candidate':'blocked'),
    translations:translated,dependencyIds:refs.map(x=>x.id),blockers:sorted(reasons),
    catalogOccurrencePresent:general.catalogOccurrencePresent===true,catalogSourcePresent:general.catalogSourcePresent===true};
   const mutation=describeMutation(row);if(mutation)row.mutationReview=mutation;
   rows.push(row);occurrences.push(row);
   for(const reason of row.blockers){blockers.add(reason);addGap(reason,key,meta,true);}
  }
  // Class/ancestry/heritage/background progression edges from the existing
  // reference resolver, including review-only names and missing targets.
  for(const [progression,item] of Object.entries(r?.system.items??{}).sort(([a],[b])=>cmp(a,b))){
   if(!['class','ancestry','heritage','background'].includes(meta.type)||meta.parentId)continue;
   const id=meta.id+'/progression:'+progression;
   edges.push({id,kind:'progression',path:['system','items',progression],upstreamNameField:['class','ancestry','background'].includes(meta.type),reference:typeof item?.uuid==='string'?item.uuid:null,level:item?.level??null,...resolveReference(item?.uuid,archive)});
  }
  // Separate non-rule relationship paths from the rule occurrence census.
  // Real archives collect these while visiting every root and embedded document.
  const relationships=archive.sourceRelationships?.get(meta.id)??(r?collectAdditionalSourceReferences(r):[]);
  for(const relation of relationships){
   const id=meta.id+'/relationship:'+JSON.stringify(relation.path);
   edges.push({id,...relation,capabilityNeeds:[relationshipCapability[relation.kind]],...resolveReference(relation.reference,archive)});
  }
  const sp=spellDocs.get(meta.id),ef=effectDocs.get(meta.id);
  for(const link of sp?.effectLinks??[]){
   const id=meta.id+'/spell-link:'+digest(link);
   if(!edges.some(x=>x.id===id))edges.push({id,kind:'spell-effect-link',reference:link.reference,targetId:link.effectId,status:link.match,link});
  }
  for(let i=0;i<edges.length;i++)if(!edges[i].identity)edges[i]=reviewer.review(edges[i],meta.id);
  for(const edge of edges)if(!pinnedTarget(edge)){
   const reason='dependency-'+(edge.reason??edge.status);blockers.add(reason);addGap(reason,'dependency',meta,false);
  }
  for(const capability of sorted(edges.flatMap(x=>x.capabilityNeeds??[]))){
   const reason='dependency-'+capability+'-not-certified';blockers.add(reason);addGap(reason,'dependency',meta,false);
  }
  if(edges.some(x=>['grant','progression','choice','aura','spell-effect-link','additional-progression','nested-progression'].includes(x.kind))){
   blockers.add('dependency-lifecycle-not-certified');addGap('dependency-lifecycle-not-certified','dependency',meta,false);
  }
  for(const reason of ef?.blockers??[]){blockers.add(reason);addGap(reason,'effect',meta,false);}
  for(const reason of sorted((sp?.rows??[]).flatMap(x=>x.blockers??[]))){blockers.add(reason);addGap(reason,'spell',meta,false);}
  const sourceFingerprint=digest([meta,archive.documentFingerprints?.get(meta.id)??r??null,sp?.sourceFingerprint??null,ef?.sourceFingerprint??null]);
  const allTranslated=rows.length>0&&rows.every(x=>['disabled','translated-candidate'].includes(x.stages.translation))&&rows.some(x=>x.stages.translation==='translated-candidate');
  const draft=sp?.draftRankProfiles||ef?.draft||ef?.rankDrafts;
  const translation=(allTranslated||draft)&&rows.every(x=>x.stages.translation!=='blocked')?'translated-candidate':rows.some(x=>x.translations.length)||draft?'partial':rows.length||sp||ef||edges.length?'blocked':'no-rule-evidence';
  const document={...meta,revision,low:low(meta),sourceFingerprint,archiveFingerprint:archive.documentFingerprints?.get(meta.id)??null,stages:stage(translation),allRuleOccurrencesTranslated:allTranslated,
   occurrenceIds:rows.map(x=>x.id),dependencyIds:edges.map(x=>x.id).sort(cmp),blockers:sorted(blockers)};
  documents.push(document);
  dependencies.push(...edges.map(x=>({...x,sourceId:meta.id})));
  // Automatic registration into a review-only definition index, never the
  // native runtime catalog. Partial definitions are kept separate by stage.
  if(rows.some(x=>x.translations.length)||draft){
   definitions.push({id:meta.id,sourceFingerprint,stages:document.stages,blockers:document.blockers,
    rules:rows.filter(x=>x.translations.length).map(x=>({id:x.id,translations:x.translations})),
    ...(sp?.draftRankProfiles?{spell:{rankProfiles:sp.draftRankProfiles,effectLinks:sp.effectLinks}}:{}),
    ...(ef?.draft?{effect:ef.draft}:{}),...(ef?.rankDrafts?{rankedEffect:{rankDrafts:ef.rankDrafts,rankBindingRequired:ef.rankBindingRequired}}:{})});
  }
 }
 if(occurrences.length!==archive.manifest.totals.ruleElements||occurrences.length!==ar.size)throw Error('Unified occurrence census mismatch');
 indexUnique(dependencies,'dependency');
 reviewer.finish();
 const dependencyAnalysis=analyzeDependencies(documents,occurrences,dependencies);
 const mutationReview=summarizeMutations(documents,occurrences);
 const grantReview=buildGrantReviewIndex(documents,occurrences,dependencies);
 const derivedReview=buildDerivedReviewIndex(documents,occurrences);
 const grantClosure=buildGrantClosureIndex(grantReview);
 const progressionSources=archive.progressionSources??new Map(archive.rules.map(({record})=>[record.id,collectProgressionSource(record)]).filter(([,source])=>source));
 const progressionReview=buildProgressionReviewIndex(documents,occurrences,dependencies,progressionSources,grantReview,derivedReview);
 const itemReview=buildItemReviewIndex(documents,occurrences);
 const suppressionSources=archive.suppressionSources??new Map(archive.rules.map(({record})=>[record.id,collectSuppressionSource(record)]).filter(([,source])=>source));
 const suppressionReview=buildSuppressionReviewIndex(documents,dependencies,suppressionSources);
 const portableBySource=new Map();
 const reviewOperationCounts={};
 for(const row of occurrences)if(row.reviewOperation){
  const count=reviewOperationCounts[row.key]??{lowered:0,blocked:0};
  count[row.reviewOperation.status==='lowered-review'?'lowered':'blocked']++;reviewOperationCounts[row.key]=count;
  if(row.reviewOperation.status==='lowered-review'){
   const ids=portableBySource.get(row.sourceId)??[];ids.push(row.id);portableBySource.set(row.sourceId,ids);
  }
 }
 const portableDefinitions=documents.filter(d=>portableBySource.has(d.id)).map(d=>({id:d.id,sourceFingerprint:d.sourceFingerprint,revision,operationIds:portableBySource.get(d.id),inventoryComplete:false,stage:'review-only'}));
 const referenceDispositions={};
 for(const edge of dependencies){const key=edge.identity.disposition;referenceDispositions[key]=(referenceDispositions[key]??0)+1;}
 const relationshipCounts={};
 for(const edge of dependencies)if(Object.hasOwn(relationshipCapability,edge.kind))relationshipCounts[edge.kind]=(relationshipCounts[edge.kind]??0)+1;
 const conditionalValueCounts={},nativeTernaryCounts={};
 for(const row of occurrences)if(Object.values(row.reviewOperation?.operation?.contextualNumbers??{}).some(x=>['unsupported-conditional','native-ternary'].includes(x.nativeGrammar))){const g=conditionalValueCounts[row.key]??{occurrences:0,lowered:0};g.occurrences++;g.lowered+=Number(row.reviewOperation.status==='lowered-review');conditionalValueCounts[row.key]=g;}
 for(const row of occurrences)if(Object.values(row.reviewOperation?.operation?.contextualNumbers??{}).some(x=>x.nativeGrammar==='native-ternary')){const g=nativeTernaryCounts[row.key]??{occurrences:0,lowered:0};g.occurrences++;g.lowered+=Number(row.reviewOperation.status==='lowered-review');nativeTernaryCounts[row.key]=g;}
 const grantReviewCounts={},grantReviewDetails={directGrantEdges:0,choiceGrantEdges:0,choiceDefinitions:0,compatibleDirectGrantEdges:0,compatibleChoiceGrantEdges:0,compatibleChoiceDefinitions:0,compatibleDocumentsWithOperations:0,compatibleTerminalDocuments:0};
 for(const d of grantReview){
  grantReviewCounts[d.status]=(grantReviewCounts[d.status]??0)+1;
  const direct=d.edges.filter(e=>e.target.documentId).length,choice=d.edges.length-direct;
  grantReviewDetails.directGrantEdges+=direct;grantReviewDetails.choiceGrantEdges+=choice;grantReviewDetails.choiceDefinitions+=d.choices.length;
  if(d.status==='grant-shape-review'){
   grantReviewDetails.compatibleDirectGrantEdges+=direct;grantReviewDetails.compatibleChoiceGrantEdges+=choice;grantReviewDetails.compatibleChoiceDefinitions+=d.choices.length;
   grantReviewDetails[d.edges.length||d.choices.length?'compatibleDocumentsWithOperations':'compatibleTerminalDocuments']++;
  }
 }
 const grantClosureCounts={};
 for(const packet of grantClosure)grantClosureCounts[packet.status]=(grantClosureCounts[packet.status]??0)+1;
 const derivedReviewCounts={},derivedSlots={};
 for(const d of derivedReview){derivedReviewCounts[d.status]=(derivedReviewCounts[d.status]??0)+1;for(const c of d.candidates)for(const slot of new Set(c.slots))derivedSlots[slot]=(derivedSlots[slot]??0)+1;}
 const itemReviewCounts={},itemPropertyCounts={},suppressionReviewCounts={},suppressionIssues={},suppressionReferenceScope={};
 for(const d of itemReview){itemReviewCounts[d.status]=(itemReviewCounts[d.status]??0)+1;for(const c of d.candidates)itemPropertyCounts[c.nativeProperty]=(itemPropertyCounts[c.nativeProperty]??0)+1;}
 for(const d of suppressionReview){suppressionReviewCounts[d.status]=(suppressionReviewCounts[d.status]??0)+1;for(const i of d.issues)suppressionIssues[i.code]=(suppressionIssues[i.code]??0)+1;}
 const docsById=new Map(documents.map(d=>[d.id,d]));
 for(const edge of dependencies.filter(e=>e.kind==='suppressed-feature')){const source=docsById.get(edge.sourceId),target=docsById.get(edge.targetId);const key=JSON.stringify([source?.pack??null,target?.pack??null,edge.identity?.disposition??null]);suppressionReferenceScope[key]=(suppressionReferenceScope[key]??0)+1;}
 const summary={itemReviewCounts,itemPropertyCounts,suppressionReviewCounts,suppressionIssues,suppressionReferenceScope,suppressionReviewEdges:suppressionReview.reduce((n,d)=>n+d.relationships.length,0),progressionReviewCounts:summarizeProgressionReview(progressionReview),grantClosureCounts,derivedReviewCounts,derivedSlots,referenceDispositions,relationshipCounts,conditionalValueCounts,nativeTernaryCounts,grantReviewCounts,grantReviewDetails,reviewOperationCounts,portableDefinitions:portableDefinitions.length,documents:documents.length,occurrences:occurrences.length,dependencies:dependencies.length,reviewDefinitions:definitions.length,
  occurrenceStages:{},documentStages:{},runtimeBound:0,executable:0,verified:0};
 for(const [items,counts] of [[occurrences,summary.occurrenceStages],[documents,summary.documentStages]])for(const x of items)counts[x.stages.translation]=(counts[x.stages.translation]??0)+1;
 const byFamily=new Map();
 for(const g of gaps.values()){
  const entry=byFamily.get(g.key)??{key:g.key,roots:new Set(),lowRoots:new Set()};
  for(const id of g.roots)entry.roots.add(id);
  for(const id of g.lowRoots)entry.lowRoots.add(id);
  byFamily.set(g.key,entry);
 }
 const familyPriorities=[...byFamily.values()].map(g=>({key:g.key,roots:g.roots.size,lowRoots:g.lowRoots.size})).sort((a,b)=>b.lowRoots-a.lowRoots||b.roots-a.roots||cmp(a.key,b.key));
 const priorities=[...gaps.values()].map(x=>({key:x.key,reason:x.reason,occurrences:x.occurrences,sources:x.sources.size,roots:x.roots.size,lowRoots:x.lowRoots.size}))
  .sort((a,b)=>b.lowRoots-a.lowRoots||b.roots-a.roots||b.occurrences-a.occurrences||cmp(a.key+':'+a.reason,b.key+':'+b.reason));
 return {schemaVersion:SCHEMA,compiler,revision,scope:'offline review-only compiler; existing audited runtime unchanged',summary,priorities,familyPriorities,dependencyAnalysis,mutationReview,grantReview,derivedReview,grantClosure,progressionReview,itemReview,suppressionReview,
  documents,occurrences,dependencies:dependencies.sort((a,b)=>cmp(a.id,b.id)),definitions,portableDefinitions};
}
// Compute an incremental publication set from two independently compiled
// snapshots. Recompute dependent owners transitively, including removed edges
// and embedded children. No previous report can grant a readiness stage.
export function compilerDelta(previous,current){
 if(!previous||previous.schemaVersion!==SCHEMA)throw Error('Invalid previous compiler report');
 const old=indexUnique(previous.documents,'previous document'),now=indexUnique(current.documents,'current document');
 const oldDefs=indexUnique(previous.definitions,'previous definition'),newDefs=indexUnique(current.definitions,'current definition');
 const oldGrant=indexUnique(previous.grantReview??[],'previous grant review'),newGrant=indexUnique(current.grantReview??[],'current grant review');
 const oldDerived=indexUnique(previous.derivedReview??[],'previous derived review'),newDerived=indexUnique(current.derivedReview??[],'current derived review');
 const oldClosure=indexUnique(previous.grantClosure??[],'previous grant closure'),newClosure=indexUnique(current.grantClosure??[],'current grant closure');
 const oldProgression=indexUnique(previous.progressionReview??[],'previous progression review'),newProgression=indexUnique(current.progressionReview??[],'current progression review');
 const oldItem=indexUnique(previous.itemReview??[],'previous item review'),newItem=indexUnique(current.itemReview??[],'current item review');
 const oldSuppression=indexUnique(previous.suppressionReview??[],'previous suppression review'),newSuppression=indexUnique(current.suppressionReview??[],'current suppression review');
 const changed=new Set(),removed=[],added=[];
 const grouped=(items)=>{
  const by=new Map();
  for(const item of items){const xs=by.get(item.sourceId)??[];xs.push(item);by.set(item.sourceId,xs);}
  return new Map([...by].map(([id,xs])=>[id,digest(xs.slice().sort((a,b)=>cmp(a.id,b.id)))]));
 };
 const oldRows=grouped(previous.occurrences),newRows=grouped(current.occurrences),oldEdges=grouped(previous.dependencies),newEdges=grouped(current.dependencies);
 const reverse=new Map();
 const edge=(target,owner)=>{
  if(!target)return;
  const owners=reverse.get(target)??new Set();owners.add(owner);reverse.set(target,owners);
 };
 for(const report of [previous,current]){
  for(const d of report.documents)edge(d.id,d.parentId);
  for(const e of report.dependencies)if(e.targetId)edge(e.targetId,e.sourceId);
 }
 for(const [id,d] of now){
  const prior=old.get(id);
  if(!prior)added.push(id);
  if(!prior||previous.compiler!==current.compiler||digest(prior)!==digest(d)||digest(oldDefs.get(id)??null)!==digest(newDefs.get(id)??null)||digest(oldGrant.get(id)??null)!==digest(newGrant.get(id)??null)||digest(oldDerived.get(id)??null)!==digest(newDerived.get(id)??null)||digest(oldClosure.get(id)??null)!==digest(newClosure.get(id)??null)||digest(oldProgression.get(id)??null)!==digest(newProgression.get(id)??null)||digest(oldItem.get(id)??null)!==digest(newItem.get(id)??null)||digest(oldSuppression.get(id)??null)!==digest(newSuppression.get(id)??null)||oldRows.get(id)!==newRows.get(id)||oldEdges.get(id)!==newEdges.get(id))changed.add(id);
 }
 for(const id of old.keys())if(!now.has(id)){removed.push(id);changed.add(id);}
 const queue=[...changed];
 for(let i=0;i<queue.length;i++)for(const owner of reverse.get(queue[i])??[]){
  if(owner&&!changed.has(owner)){changed.add(owner);queue.push(owner);}
 }
 const affected=sorted([...changed].filter(id=>now.has(id)));
 const affectedSet=new Set(affected),portableIds=new Set(current.portableDefinitions.map(d=>d.id));
 return {schemaVersion:SCHEMA,revision:current.revision,previousRevision:previous.revision,compiler:current.compiler,
  scope:'incremental review publication; full translator validation retained',
  added:sorted(added),removed:sorted(removed),affected,
  removedDefinitions:sorted([...oldDefs.keys()].filter(id=>!newDefs.has(id))),
  documents:current.documents.filter(d=>affectedSet.has(d.id)),
  occurrences:current.occurrences.filter(d=>affectedSet.has(d.sourceId)),
  dependencies:current.dependencies.filter(d=>affectedSet.has(d.sourceId)),
  definitions:current.definitions.filter(d=>affectedSet.has(d.id)),portableDefinitions:current.portableDefinitions.filter(d=>affectedSet.has(d.id)),removedPortableDefinitions:sorted((previous.portableDefinitions??[]).filter(d=>!portableIds.has(d.id)).map(d=>d.id)),dependencyAnalysis:current.dependencyAnalysis,mutationReview:current.mutationReview,grantReview:(current.grantReview??[]).filter(d=>affectedSet.has(d.id)),removedGrantReview:sorted([...oldGrant.keys()].filter(id=>!newGrant.has(id))),derivedReview:(current.derivedReview??[]).filter(d=>affectedSet.has(d.id)),removedDerivedReview:sorted([...oldDerived.keys()].filter(id=>!newDerived.has(id))),grantClosure:(current.grantClosure??[]).filter(d=>affectedSet.has(d.id)),removedGrantClosure:sorted([...oldClosure.keys()].filter(id=>!newClosure.has(id))),progressionReview:(current.progressionReview??[]).filter(d=>affectedSet.has(d.id)),removedProgressionReview:sorted([...oldProgression.keys()].filter(id=>!newProgression.has(id))),itemReview:(current.itemReview??[]).filter(d=>affectedSet.has(d.id)),removedItemReview:sorted([...oldItem.keys()].filter(id=>!newItem.has(id))),suppressionReview:(current.suppressionReview??[]).filter(d=>affectedSet.has(d.id)),removedSuppressionReview:sorted([...oldSuppression.keys()].filter(id=>!newSuppression.has(id)))};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=path.resolve(fileURLToPath(new URL('../',import.meta.url))),opts={},args=process.argv.slice(2);
 for(let i=0;i<args.length;i++){
  const key=args[i];if(!['--out','--previous','--delta-out','--reference-approvals'].includes(key)||Object.hasOwn(opts,key)||!args[i+1]||args[i+1].startsWith('--'))throw Error('Usage: node scripts/foundry-unified-compiler.mjs [--out report.json] [--previous report.json --delta-out delta.json] [--reference-approvals approvals.json]');
  opts[key]=args[++i];
 }
 const previous=opts['--previous']?JSON.parse(fs.readFileSync(opts['--previous'],'utf8')):null;
 if(opts['--delta-out']&&!previous)throw Error('--delta-out requires --previous');
 const archive=loadArchive(path.join(root,'data/pf2e-source'));
 const referenceApprovals=opts['--reference-approvals']?JSON.parse(fs.readFileSync(opts['--reference-approvals'],'utf8')):null;
 const report=compileArchive(archive,{previous,referenceApprovals,catalogs:catalogSources(path.join(root,'src/data/compendium'),archive.manifest.revision)});
 const write=(file,value)=>{
  const target=path.resolve(file),parent=fs.realpathSync(path.dirname(target));
  if(['src','data'].some(d=>parent===path.join(root,d)||parent.startsWith(path.join(root,d)+path.sep)))throw Error('Refusing runtime/source output');
  fs.writeFileSync(target,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
 };
 if(opts['--out'])write(opts['--out'],report);
 if(opts['--delta-out'])write(opts['--delta-out'],compilerDelta(previous,report));
 console.log(JSON.stringify({revision:report.revision,summary:report.summary,mutationPriorities:report.mutationReview.families.slice(0,15),capabilityImpact:report.dependencyAnalysis.capabilityImpact,familyPriorities:report.familyPriorities.slice(0,25),priorities:report.priorities.slice(0,25)},null,2));
}
