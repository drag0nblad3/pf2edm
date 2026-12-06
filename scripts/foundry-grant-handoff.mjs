// Offline review adapter for A's ReviewedGrantTarget/ChoiceDefinition/GrantEdge
// shapes. This never sets inventoryComplete, reviewId, or acquisition authority.
// Source/target stamps are compiler-document fingerprints, not raw archive hashes.
import {createHash} from 'node:crypto';
import {translatePredicate} from '../src/lib/rules/imports/foundryTranslation.mjs';
import {predicateShape} from './foundry-predicate-shape.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=x=>[...new Set(x)].sort(cmp);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const lit=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&!/[{}@]/.test(x);
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const rawDigest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const scalar=x=>lit(x)||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x);
const sourceKind=d=>{
 if(!d||d.parentId)return null;
 if(['feat','class'].includes(d.type))return d.type;
 if(d.type==='ancestry'&&d.pack==='ancestries'||d.type==='heritage'&&d.pack==='heritages')return 'ancestry';
 if(d.type==='action'&&d.pack==='actions'&&d.id.startsWith('actions:'))return 'basic';
 return null;
};
const rootKind=d=>sourceKind(d)!==null;
const unconditional=r=>r.predicate===undefined||Array.isArray(r.predicate)&&r.predicate.length===0;
const validPredicate=r=>unconditional(r)||predicateShape(r.predicate).status==='syntax-only';
const predicateEvidence=r=>unconditional(r)?{}:{predicateSource:r.predicate};
const compatibleLifecycle=r=>validPredicate(r)&&
 (unconditional(r)?r.reevaluateOnUpdate===undefined||r.reevaluateOnUpdate===false:r.reevaluateOnUpdate===true)&&
 ['allowDuplicate','inMemoryOnly','nestFeat'].every(k=>r[k]===undefined||r[k]===false);
const grantKeys=new Set(['key','uuid','flag','label','ignored','predicate','allowDuplicate','inMemoryOnly','reevaluateOnUpdate','nestFeat','preselectChoices']);
function literalPreselections(value){
 if(value===undefined)return [];
 if(!obj(value)||Object.keys(value).length>128)return null;
 const entries=Object.entries(value).sort(([a],[b])=>cmp(a,b));
 // UUID-valued preselection needs a separate reference proof. Never infer
 // an exact destination from a string which merely looks like a UUID.
 if(entries.some(([flag,v])=>!/^[A-Za-z0-9_-]+$/.test(flag)||['__proto__','prototype','constructor'].includes(flag)||!scalar(v)||typeof v==='string'&&v.startsWith('Compendium.')))return null;
 return entries.map(([flag,value])=>({flag,value}));
}
function checkedPreselections(destination,presets){
 if(!destination||!Array.isArray(destination.choices))return false;
 const choices=new Map(destination.choices.map(c=>[c.flag,c]));
 return choices.size===destination.choices.length&&presets.every(p=>{
  const choice=choices.get(p.flag);
  return choice?.alternatives?.some(a=>digest(a.value)===digest(p.value));
 });
}
function completeNestedSelection(destination,presets){
 if(!checkedPreselections(destination,presets))return false;
 const flags=new Set(presets.map(p=>p.flag));
 // Predicate truth belongs to C; conservatively require a decision for
 // every potentially active required choice. Optional choices can be absent.
 return destination.choices.every(c=>c.allowNoSelection===true||flags.has(c.flag));
}
const choiceKeys=new Set(['key','flag','choices','label','prompt','ignored','predicate','allowNoSelection','adjustName']);
const identityKinds=new Set(['exact-id','reviewed-name','upstream-compiled-name']);
export function targetShape(e,doc,docs){
 const target=docs.get(e?.targetId),identity=e?.identity?.disposition,proof=e?.identity?.evidence;
 if(!e||!rootKind(target)||target.revision!==doc.revision||!identityKinds.has(identity)||!proof||
    proof.revision!==doc.revision||proof.sourceId!==doc.id||proof.targetId!==target.id||proof.edgeId!==e.id||
    proof.reference!==e.reference||proof.originalStatus!==e.status||
    !hash(doc.archiveFingerprint)||!hash(target.archiveFingerprint)||
    proof.sourceFingerprint!==doc.archiveFingerprint||proof.targetFingerprint!==target.archiveFingerprint||
    !hash(doc.sourceFingerprint)||!hash(target.sourceFingerprint))return null;
 const {fingerprint,...fields}=proof;
 if(!hash(fingerprint)||rawDigest(fields)!==fingerprint)return null;
 if(identity==='exact-id'&&e.status!=='exact-source'||identity!=='exact-id'&&e.status!=='name-review')return null;
 if(identity==='reviewed-name'&&(typeof e.identity.reviewEvidence!=='string'||!e.identity.reviewEvidence.trim()))return null;
 if(identity==='upstream-compiled-name'&&(e.identity.upstream?.evidenceFingerprint!==fingerprint||
    e.identity.upstream?.upstreamRevision!==doc.revision))return null;
 return {documentId:target.id,fingerprint:target.sourceFingerprint,referenceId:e.id,identity};
}
const checkRow=(row,doc)=>row?.sourceId===doc.id&&row.id===doc.id+'/rule:'+row.index&&
 Number.isSafeInteger(row.index)&&row.index>=0&&doc.occurrenceIds.includes(row.id)&&hash(row.rawFingerprint)&&digest(row.raw)===row.rawFingerprint;
const choicesOf=(doc,rows,byEdge,docs)=>{
 const choices=[],issues=[];
 for(const row of rows.filter(x=>x.key==='ChoiceSet'&&x.stages.translation!=='disabled')){
  const r=row.raw,fail=code=>issues.push({occurrenceId:row.id,code});
  if(!checkRow(row,doc)||!obj(r)||!Object.keys(r).every(k=>choiceKeys.has(k))||!validPredicate(r)||
     !lit(r.flag)||!/^[A-Za-z0-9_-]+$/.test(r.flag)||r.allowNoSelection!==undefined&&typeof r.allowNoSelection!=='boolean'||
     r.adjustName!==undefined&&r.adjustName!==false||!Array.isArray(r.choices)||!r.choices.length||
     row.reviewOperation?.status!=='lowered-review'){fail('unsupported-choice-shape');continue;}
  const alternatives=[],seen=new Set(),consumed=new Set();
  let valid=true;
  for(const [i,c] of r.choices.entries()){
   const value=obj(c)?c.value:c;
   if(!scalar(value)||seen.has(JSON.stringify(value))||obj(c)&&!validPredicate(c)){valid=false;break;}
   const predicate=obj(c)?predicateEvidence(c):{};
   seen.add(JSON.stringify(value));
   if(typeof value==='string'&&value.startsWith('Compendium.')){
    const path=obj(c)?['choices',i,'value']:['choices',i];
    const e=byEdge.get(row.id+'/ref:'+JSON.stringify(path));
    const target=e?.sourceId===doc.id&&e.kind==='choice'&&e.reference===value?targetShape(e,doc,docs):null;
    if(!target){valid=false;break;}
    consumed.add(e.id);alternatives.push({value,target,...predicate});
   }else alternatives.push({value,...predicate});
  }
  if(!valid||row.dependencyIds.some(id=>!consumed.has(id))){fail('unresolved-choice-alternative');continue;}
  choices.push({occurrenceId:row.id,rawFingerprint:row.rawFingerprint,flag:r.flag,alternatives,...predicateEvidence(r),...(r.allowNoSelection===true?{allowNoSelection:true}:{})});
 }
 const flags=new Set();
 for(const c of choices){if(flags.has(c.flag))issues.push({occurrenceId:c.occurrenceId,code:'duplicate-choice-flag'});flags.add(c.flag);}
 return {choices,issues};
};
export function buildGrantReviewIndex(documents,occurrences,dependencies){
 const docs=new Map(documents.map(d=>[d.id,d])),byEdge=new Map(dependencies.map(e=>[e.id,e]));
 const rowsByDoc=new Map(),out=[],candidateTargets=new Set(dependencies.filter(e=>['grant','choice','progression'].includes(e.kind)&&docs.has(e.sourceId)&&targetShape(e,docs.get(e.sourceId),docs)).map(e=>e.targetId));
 for(const r of occurrences){const list=rowsByDoc.get(r.sourceId)??[];list.push(r);rowsByDoc.set(r.sourceId,list);}
 for(const doc of documents){
  const rows=rowsByDoc.get(doc.id)??[],active=rows.filter(r=>r.stages.translation!=='disabled');
  if(!active.some(r=>['GrantItem','ChoiceSet'].includes(r.key))&&!candidateTargets.has(doc.id)&&!doc.dependencyIds.some(id=>['progression','additional-progression','nested-progression'].includes(byEdge.get(id)?.kind)))continue;
  const issues=[],edges=[];
  if(!rootKind(doc))issues.push({code:'unsupported-grant-document-kind'});
  const {choices,issues:choiceIssues}=choicesOf(doc,active,byEdge,docs);issues.push(...choiceIssues);
  for(const row of active.filter(r=>r.key==='GrantItem')){
   const r=row.raw,fail=code=>issues.push({occurrenceId:row.id,code});
   if(!checkRow(row,doc)||!obj(r)||!Object.keys(r).every(k=>grantKeys.has(k))||!compatibleLifecycle(r)||
      r.flag!==undefined&&!lit(r.flag)){fail('unsupported-grant-lifecycle-or-fields');continue;}
   const preselectChoices=literalPreselections(r.preselectChoices);
   if(preselectChoices===null){fail('unsupported-grant-preselection');continue;}
   let target;
   if(lit(r.uuid)&&r.uuid.startsWith('Compendium.')){
    const e=byEdge.get(row.id+'/ref:'+JSON.stringify(['uuid']));
    target=e?.sourceId===doc.id&&e.kind==='grant'&&e.reference===r.uuid&&row.dependencyIds.length===1?targetShape(e,doc,docs):null;
    if(!target){fail('unresolved-direct-grant-target');continue;}
   }else{
    const m=typeof r.uuid==='string'&&/^\{item\|flags\.(?:pf2e|system)\.rulesSelections\.([A-Za-z0-9_-]+)\}$/.exec(r.uuid);
    const providers=m?choices.filter(c=>c.flag===m[1]):[];
    if(providers.length!==1||!providers[0].alternatives.every(a=>a.target)){fail('unsupported-or-unresolved-choice-grant');continue;}
    target={choiceOccurrenceId:providers[0].occurrenceId};
   }
   edges.push({occurrenceId:row.id,rawFingerprint:row.rawFingerprint,target,...predicateEvidence(r),...(preselectChoices.length?{preselectChoices}:{})});
  }
  // Two independent edge occurrences targeting the same document can both
  // be active at some level/selection. A rejects duplicate same-parent grants;
  // do not pretend that such a possible overlap is already compatible.
  const byTarget=new Map();
  for(const e of edges){
   const possible=e.target.documentId?[e.target.documentId]:choices.find(c=>c.occurrenceId===e.target.choiceOccurrenceId)?.alternatives.map(a=>a.target.documentId)??[];
   for(const targetId of new Set(possible)){
    const prior=byTarget.get(targetId)??[];
    if(prior.length)issues.push({occurrenceId:e.occurrenceId,code:'possible-duplicate-grant-target',targetId,priorOccurrenceIds:[...prior]});
    prior.push(e.occurrenceId);byTarget.set(targetId,prior);
   }
  }
  // Other rules and every relationship are still part of complete root review.
  // In particular A requires /rule:N IDs; do not invent synthetic occurrences
  // for class progression, suppression, or non-rule source relationships.
  const siblingIds=active.filter(r=>!['GrantItem','ChoiceSet'].includes(r.key)).map(r=>r.id).sort(cmp);
  const supportedIds=new Set([...choices,...edges].map(x=>x.occurrenceId));
  const unresolvedIds=active.filter(r=>['GrantItem','ChoiceSet'].includes(r.key)&&!supportedIds.has(r.id)).map(r=>r.id).sort(cmp);
  const referenceIds=new Set([...choices.flatMap(c=>c.alternatives.flatMap(a=>a.target?[a.target.referenceId]:[])),...edges.flatMap(e=>e.target.referenceId?[e.target.referenceId]:[])]);
  const otherDependencyIds=doc.dependencyIds.filter(id=>!referenceIds.has(id)&&!edges.some(e=>e.target.choiceOccurrenceId&&id===e.occurrenceId+'/ref:'+JSON.stringify(['uuid']))).sort(cmp);
  const progression=otherDependencyIds.filter(id=>['progression','additional-progression','nested-progression'].includes(byEdge.get(id)?.kind));
  if(progression.length)issues.push({code:'progression-contract-requires-source-path',dependencyIds:progression});
  const otherRelationships=otherDependencyIds.filter(id=>byEdge.get(id)?.kind!=='progression'&&id.startsWith(doc.id+'/relationship:')&&!progression.includes(id));
  if(otherRelationships.length)issues.push({code:'unreviewed-non-rule-relationships',dependencyIds:otherRelationships});
  out.push({id:doc.id,revision:doc.revision,fingerprint:doc.sourceFingerprint,
   status:issues.length?'blocked':'grant-shape-review',choices,edges,issues,
   occurrenceIds:[...doc.occurrenceIds],dependencyIds:[...doc.dependencyIds],
   siblingIds,unresolvedIds,otherDependencyIds,inventoryComplete:false});
 }
 // The destination must have its own exact, complete literal choice shape
 // before a preselection can even be drafted. The closure separately checks
 // required decisions and conflicting incoming paths.
 const byId=new Map(out.map(d=>[d.id,d]));
 for(const entry of out)for(const edge of entry.edges){
  if(!edge.preselectChoices?.length)continue;
  const possible=edge.target.documentId?[edge.target]:entry.choices.find(c=>c.occurrenceId===edge.target.choiceOccurrenceId)?.alternatives.map(a=>a.target)??[];
  if(!possible.length||possible.some(t=>{
   const dest=t&&byId.get(t.documentId);
   return !dest||dest.status!=='grant-shape-review'||dest.fingerprint!==t.fingerprint||!checkedPreselections(dest,edge.preselectChoices);
  })){
   entry.issues.push({occurrenceId:edge.occurrenceId,code:'unresolved-grant-preselection'});
   entry.status='blocked';
  }
 }
 return out.sort((a,b)=>cmp(a.id,b.id));
}
// Caller must provide explicitly reviewed per-edge lifecycle and minLevel.
// Return only an A-compatible draft fragment. Complete root review and
// reviewId must be supplied by a separate trusted reviewer, never this code.
export function buildGrantHandoff(document,entry,binding){
 const reject=code=>({status:'blocked',code});
 if(!rootKind(document)||!entry||!binding||entry.id!==document.id||entry.revision!==document.revision||
    entry.fingerprint!==document.sourceFingerprint||binding.sourceFingerprint!==document.sourceFingerprint||
    !hash(document.sourceFingerprint)||entry.status!=='grant-shape-review'||entry.issues.length||
    !lit(document.file)||!lit(document.name))return reject('stale-or-blocked-grant-document');
 if(!(binding.edgePolicies instanceof Map)||binding.edgePolicies.size!==entry.edges.length)return reject('explicit-grant-policy-required');
 // Source predicates are syntax evidence only. Never pass identity mappings
 // to the runtime or decide a predicate in the compiler.
 const bindPredicate=(row)=>{
  const {predicateSource,...rest}=row;
  if(predicateSource===undefined)return {row:rest};
  if(!(binding.options instanceof Map)||binding.numericFacts!==undefined&&!(binding.numericFacts instanceof Map))return {code:'explicit-acquisition-predicate-mapping-required'};
  const p=translatePredicate(predicateSource,binding.options,binding.numericFacts??new Map());
  return p.status==='candidate'?{row:{...rest,predicate:p.predicate}}:{code:p.code};
 };
 const choices=[];
 for(const choice of entry.choices){
  const bound=bindPredicate(choice);if(bound.code)return reject(bound.code);
  const alternatives=[];
  for(const a of choice.alternatives){
   const v=bindPredicate(a);if(v.code)return reject(v.code);
   alternatives.push(v.row);
  }
  choices.push({...bound.row,alternatives});
 }
 const edges=[];
 for(const e of entry.edges){
  const p=binding.edgePolicies.get(e.occurrenceId);
  if(!p||p.rawFingerprint!==e.rawFingerprint||p.lifecycle!=='derived-cascade-no-duplicates'||
     !Number.isSafeInteger(p.minLevel)||p.minLevel<0||p.minLevel>20)return reject('unsupported-or-stale-grant-policy');
  const bound=bindPredicate(e);if(bound.code)return reject(bound.code);
  edges.push({...bound.row,minLevel:p.minLevel,lifecycle:p.lifecycle});
 }
 const source={id:document.id,kind:sourceKind(document),name:document.name,origin:'foundryvtt/pf2e@'+document.revision+':'+document.file,
  ...(typeof document.publication?.remaster==='boolean'?{edition:document.publication.remaster?'remaster':'legacy'}:{})};
 return {status:'native-grant-shape-review',draft:{source,revision:document.revision,fingerprint:document.sourceFingerprint,choices,edges},
  inventoryComplete:false,reviewRequired:['complete-root-inventory','grant-lifecycle-and-level','source-prose','choice-decision','ownership','native-overlap','dependency-root-review'],
  siblingIds:entry.siblingIds,otherDependencyIds:entry.otherDependencyIds};
}

// Conservative closure over EVERY possible explicit choice alternative,
// independent of level or actual choice. This is a review packet, not an
// acquisition graph or an activation decision. Do not treat standalone
// ChoiceSet UUID values as grants unless consumed by a GrantItem.
export function buildGrantClosureIndex(entries){
 const byId=new Map(entries.map(d=>[d.id,d])),out=[];
 for(const root of entries.filter(d=>d.edges.length)){
  const seen=new Set(),queue=[root.id],arcs=new Map(),issues=[],siblingIds=new Set(),otherDependencyIds=new Set(),presetByTarget=new Map();
  for(let i=0;i<queue.length;i++){
   const id=queue[i];if(seen.has(id))continue;
   if(seen.size>=4096){issues.push({documentId:id,code:'grant-closure-budget'});break;}
   seen.add(id);
   const doc=byId.get(id);
   if(!doc){issues.push({documentId:id,code:'missing-grant-review-target'});continue;}
   if(doc.revision!==root.revision||doc.status!=='grant-shape-review')issues.push({documentId:id,code:'blocked-or-stale-grant-review-target'});
   for(const sibling of doc.siblingIds)siblingIds.add(sibling);
   for(const dependency of doc.otherDependencyIds)otherDependencyIds.add(dependency);
   const targets=new Set();
   for(const e of doc.edges){
    const alternatives=e.target.documentId?[e.target]:doc.choices.find(c=>c.occurrenceId===e.target.choiceOccurrenceId)?.alternatives.map(a=>a.target)??[];
    if(!alternatives.length||alternatives.some(a=>!a)){issues.push({documentId:id,occurrenceId:e.occurrenceId,code:'missing-grant-alternatives'});continue;}
    for(const t of alternatives){
     const dest=byId.get(t.documentId);
     if(!dest||dest.fingerprint!==t.fingerprint||dest.revision!==root.revision)issues.push({documentId:id,occurrenceId:e.occurrenceId,targetId:t.documentId,code:'stale-or-missing-grant-target'});
     const presets=e.preselectChoices??[];
     if(dest&&t.documentId!==root.id){
      if(!completeNestedSelection(dest,presets))issues.push({documentId:t.documentId,occurrenceId:e.occurrenceId,code:'nested-choice-unsupported'});
      const key=digest(presets.slice().sort((a,b)=>cmp(a.flag,b.flag))),prior=presetByTarget.get(t.documentId);
      if(prior!==undefined&&prior!==key)issues.push({documentId:t.documentId,occurrenceId:e.occurrenceId,code:'conflicting-nested-preselection'});
      else presetByTarget.set(t.documentId,key);
     }else if(presets.length)issues.push({documentId:t.documentId,occurrenceId:e.occurrenceId,code:'unresolved-grant-preselection'});
     targets.add(t.documentId);
     if(!seen.has(t.documentId))queue.push(t.documentId);
    }
   }
   arcs.set(id,targets);
  }
  // Kahn topological check over visited potential targets. A cycle here
  // may be mutually exclusive under actual choices; review must resolve it.
  const indegree=new Map([...seen].map(id=>[id,0]));
  for(const targets of arcs.values())for(const target of targets)if(indegree.has(target))indegree.set(target,indegree.get(target)+1);
  const ready=[...indegree].filter(([,n])=>n===0).map(([id])=>id);
  for(let i=0;i<ready.length;i++)for(const target of arcs.get(ready[i])??[])if(indegree.has(target)){
   indegree.set(target,indegree.get(target)-1);if(indegree.get(target)===0)ready.push(target);
  }
  if(ready.length!==seen.size)issues.push({documentId:root.id,code:'potential-grant-cycle',affectedIds:sorted([...indegree].filter(([,n])=>n>0).map(([id])=>id))});
  out.push({id:root.id,revision:root.revision,fingerprint:root.fingerprint,status:issues.length?'blocked':'closed-grant-shape-review',
   documentIds:sorted(seen),siblingIds:sorted(siblingIds),otherDependencyIds:sorted(otherDependencyIds),issues,
   inventoryComplete:false,levelPoliciesRequired:true,choiceDecisionsRequired:root.choices.length>0});
 }
 return out.sort((a,b)=>cmp(a.id,b.id));
}
