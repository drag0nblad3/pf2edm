import {buildDerivedPolicyFromComposition} from './foundry-passive-derived-policy-review.mjs';
import {buildIsolatedItemPolicyReview,itemCandidateIdsFromComposition} from './foundry-passive-item-policy-review.mjs';
import {maneuverOperation,actionContextCensus} from './foundry-passive-maneuver-review.mjs';
// Composition review on the same archive/compiler snapshot as the flat batch.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive} from './foundry-content-automation.mjs';
import {compileArchive} from './foundry-unified-compiler.mjs';
import {readPack} from './foundry-subclass-resource-review.mjs';
import {buildPassiveBatch,planPassiveRoot} from './build-passive-batch.mjs';
import {analyzePassiveGaps} from './foundry-passive-gap-review.mjs';
import {buildCheckOperation} from './foundry-passive-check-review.mjs';
import {itemOperation,itemGapCensus} from './foundry-passive-item-review.mjs';
import {strikeOperation,optionCensus} from './foundry-passive-strike-review.mjs';
import {defenseOperation,defenseGapCensus} from './foundry-passive-defense-review.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const canonical=x=>Array.isArray(x)?x.map(canonical):obj(x)?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const eq=(a,b)=>digest(a)===digest(b);
const sorted=x=>[...new Set(x)].sort(cmp);
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const index=(xs,key)=>{const m=new Map();for(const x of xs){const k=key(x);check(!m.has(k),'Duplicate identity '+k);m.set(k,x)}return m};
const group=(xs,key)=>{const m=new Map();for(const x of xs){const k=key(x);const a=m.get(k)??[];a.push(x);m.set(k,a)}return m};
const matches=(entry,doc)=>entry&&entry.id===doc.id&&entry.revision===doc.revision&&entry.fingerprint===doc.sourceFingerprint;
const stamp=doc=>({documentId:doc.id,revision:doc.revision,fingerprint:doc.sourceFingerprint,archiveFingerprint:doc.archiveFingerprint});
const exactRow=(x,row,idKey='occurrenceId')=>x&&x[idKey]===row.id&&x.rawFingerprint===row.rawFingerprint;
const predicateEmpty=raw=>raw.predicate===undefined||Array.isArray(raw.predicate)&&raw.predicate.length===0;
const reviewOnly=()=>({runtimeBound:false,executable:false,verified:false});

// All possible grant arcs, including mutually exclusive alternatives. No
// runtime grant is constructed, no choice is assumed and no default lifecycle
// or phase ordering is supplied. Traverse only compatible local draft arcs.
export function closeComposition(rootId,nodes){
 const visited=new Set(),pending=[rootId],arcs=new Map(),blockers=new Set(),incoming=new Map();
 for(let i=0;i<pending.length;i++){
  const id=pending[i];if(visited.has(id))continue;
  if(visited.size>=4096){blockers.add('closure-budget');break}
  visited.add(id);const node=nodes.get(id);
  if(!node){blockers.add('missing-closure-target');continue}
  for(const b of node.blockers)blockers.add(b);
  if(id!==rootId&&node.choices.length)blockers.add('nested-choice-review-required');
  const targets=sorted(node.targets.map(t=>t.documentId));arcs.set(id,targets);
  for(const target of targets){incoming.set(target,(incoming.get(target)??0)+1);pending.push(target)}
 }
 // Kahn check; potential cycles remain blockers, even if some selections
 // would avoid them. Shared targets are review-required, never deduplicated
 // into a fictional single owner or acquired instance.
 const degree=new Map([...visited].map(id=>[id,0]));
 for(const ids of arcs.values())for(const id of ids)if(degree.has(id))degree.set(id,degree.get(id)+1);
 const queue=[...degree].filter(([,n])=>n===0).map(([id])=>id);
 for(let i=0;i<queue.length;i++)for(const id of arcs.get(queue[i])??[])if(degree.has(id)){
  degree.set(id,degree.get(id)-1);if(degree.get(id)===0)queue.push(id)
 }
 if(queue.length!==visited.size)blockers.add('potential-composition-cycle');
 if([...incoming.values()].some(n=>n>1))blockers.add('shared-target-ownership-review-required');
 return {documentIds:sorted(visited),blockers:sorted(blockers)};
}
export function buildCompositionBatch(root,archive,report,compact,baseline){
 check(archive.integrityVerified&&archive.manifest.revision===report.revision&&baseline.revision===report.revision,'Revision mismatch');
 const raw=index(readPack(root,archive,'feats'),r=>r.id),docs=index(report.documents,d=>d.id);
 const rowsBy=group(report.occurrences,r=>r.sourceId),edgesBy=group(report.dependencies,e=>e.sourceId);
 const grants=index(report.grantReview,e=>e.id),derived=index(report.derivedReview,e=>e.id),items=index(report.itemReview,e=>e.id);
 const nodes=new Map(),baseBy=index(baseline.records,r=>r.id);
 const cohort=[...raw.values()].filter(r=>r.type==='feat'&&!r.parentId&&r.system.actionType?.value==='passive'&&Number.isInteger(r.system.level?.value)&&r.system.level.value>=1&&r.system.level.value<=5);
 check(eq(sorted(cohort.map(r=>r.id)),sorted(baseBy.keys())),'Baseline cohort mismatch');
 function local(id){
  if(nodes.has(id))return nodes.get(id);
  const r=raw.get(id),doc=docs.get(id);
  if(!r||!doc||r.type!=='feat'||r.parentId)return null;
  check(archive.documentFingerprints.get(id)===doc.archiveFingerprint,'Stale archive '+id);
  const rows=rowsBy.get(id)??[],edges=edgesBy.get(id)??[],byEdge=index(edges,e=>e.id);
  const initial=planPassiveRoot(r,doc,rows,edges.map(e=>e.id),report.revision);
  const grant=grants.get(id),der=derived.get(id);
  if(grant)check(matches(grant,doc)&&eq(grant.occurrenceIds,doc.occurrenceIds)&&eq(grant.dependencyIds,doc.dependencyIds),'Stale grant review '+id);
  if(der)check(matches(der,doc)&&eq(der.inventory,rows.map(x=>({id:x.id,rawFingerprint:x.rawFingerprint})))&&eq(der.dependencyIds,doc.dependencyIds),'Stale derived review '+id);
  const b=new Set(),operations=[],targets=[],choices=[],consumedEdges=new Set();
  if(!['ORC','OGL'].includes(r.publication?.license))b.add('non-open-source');
  if(r.items?.length)b.add('embedded-documents');
  if(!rows.length)b.add('no-structured-rule-evidence');
  if(r.system.actionType?.value!=='passive')b.add('active-target-execution-review');
  const active=rows.filter(x=>x.stages.translation!=='disabled');
  const grantUsable=grant?.status==='grant-shape-review'&&!grant.issues.length;
  const grantEdges=grantUsable?grant.edges:[];
  const derivedCandidates=(der?.candidates??[]).filter(c=>{
   const row=active.find(x=>x.id===c.id);
   return exactRow(c,row??{},'id')&&row&&Number.isSafeInteger(c.value)&&predicateEmpty(row.raw)
  });
  const usedChoiceIds=new Set([...grantEdges.flatMap(e=>e.target.choiceOccurrenceId?[e.target.choiceOccurrenceId]:[]),...derivedCandidates.flatMap(c=>c.path.choiceOccurrenceId?[c.path.choiceOccurrenceId]:[])]);
  function target(t){
   const dest=docs.get(t?.documentId),e=byEdge.get(t?.referenceId);
   if(!dest||!e||e.targetId!==dest.id||e.sourceId!==id||dest.sourceFingerprint!==t.fingerprint||dest.revision!==doc.revision||!raw.has(dest.id))return false;
   const proof=e.identity?.evidence;
   if(!proof||proof.targetFingerprint!==dest.archiveFingerprint||proof.sourceFingerprint!==doc.archiveFingerprint||proof.edgeId!==e.id)return false;
   consumedEdges.add(e.id);targets.push({...t,archiveFingerprint:dest.archiveFingerprint});return true
  }
  // A choice must have an actual supported consumer, not merely a matching
  // flag. Preserve the full alternative inventory and do not choose a value.
  for(const row of active.filter(x=>x.key==='ChoiceSet')){
   if(!usedChoiceIds.has(row.id))continue;
   const gc=grantUsable?grant.choices.find(c=>exactRow(c,row)):null,dc=der?.choices.find(c=>exactRow(c,row));
   if(!gc&&!dc)continue;
   if(gc&&dc&&!eq(gc.alternatives.map(a=>a.value),dc.alternatives))continue;
   const alternatives=gc?gc.alternatives:dc.alternatives.map(value=>({value}));
   if(!alternatives.length||alternatives.some(a=>a.target&&!target(a.target)))continue;
   choices.push({occurrenceId:row.id,rawFingerprint:row.rawFingerprint,flag:row.raw.flag,alternatives});
  }
  for(const [i,row] of rows.entries()){
   const old=initial.occurrences[i];let operation=null;
   if(old.status==='source-disabled')operation={kind:'disabled'};
   else if(old.status==='shape-candidate')operation={kind:'modifier',scope:old.scope,handoffs:old.handoffs};
   else if(row.key==='ChoiceSet'){
    const c=choices.find(x=>exactRow(x,row));if(c)operation={kind:'choice',definition:c};
   }else if(row.key==='GrantItem'){
    const e=grantEdges.find(x=>exactRow(x,row));
    if(e?.target.documentId&&target(e.target))operation={kind:'grant',target:e.target,requiredPolicy:['minLevel','lifecycle']};
    else if(e?.target.choiceOccurrenceId&&choices.some(c=>c.occurrenceId===e.target.choiceOccurrenceId)){
     // Only the exact injected UUID dependency belongs to this operation.
     for(const dep of row.dependencyIds){const edge=byEdge.get(dep);if(dep===row.id+'/ref:'+JSON.stringify(['uuid'])&&edge?.reference===row.raw.uuid)consumedEdges.add(dep)}
     operation={kind:'grant',target:e.target,requiredPolicy:['minLevel','lifecycle','actualChoice']};
    }
   }else if(row.key==='ActiveEffectLike'){
    const c=derivedCandidates.find(x=>exactRow(x,row,'id'));
    if(c&&(!c.path.choiceOccurrenceId||choices.some(x=>x.occurrenceId===c.path.choiceOccurrenceId)))operation={kind:'derived',candidate:c,requiredPolicy:['phase','priority','order','freshBase','ownership']};
   }
   if(!operation)operation=buildCheckOperation(doc,row,report.revision);
   if(!operation)operation=itemOperation(doc,row,items.get(id));
   if(!operation)operation=strikeOperation(doc,row,report.revision);
   if(!operation)operation=defenseOperation(doc,row,report.revision);
   if(!operation)operation=maneuverOperation(doc,row,report.revision);
   if(!operation){const code=old.code??'unsupported-family:'+row.key;b.add(code);operation={kind:'blocked',code}}
   operations.push({id:row.id,rawFingerprint:row.rawFingerprint,key:row.key,...operation});
  }
  // Only dependencies with exact supported shapes were consumed. A
  // partially parsed node cannot hide unresolved relationships or siblings.
  const remaining=doc.dependencyIds.filter(id=>!consumedEdges.has(id));
  if(remaining.length)b.add('unresolved-composition-dependency');
  if(!operations.some(o=>!['blocked','disabled','note'].includes(o.kind)))b.add('no-compatible-operation');
  const n={id,name:r.name,level:doc.level,source:stamp(doc),occurrenceIds:doc.occurrenceIds,dependencyIds:doc.dependencyIds,
   consumedDependencyIds:sorted(consumedEdges),remainingDependencyIds:remaining,operations,choices,targets,blockers:sorted(b),readiness:reviewOnly()};
  nodes.set(id,n);return n
 }
 const records=[];
 for(const r of cohort){const n=local(r.id);check(n,'Missing cohort root '+r.id);
  const queue=[n.id],seen=new Set();
  for(let i=0;i<queue.length&&seen.size<4096;i++){const id=queue[i];if(seen.has(id))continue;seen.add(id);const node=local(id);if(node)for(const t of node.targets)queue.push(t.documentId)}
  const closure=closeComposition(n.id,nodes),baselineStatus=baseBy.get(n.id).status;
  records.push({id:n.id,name:n.name,level:n.level,baselineStatus,localBlockers:n.blockers,closure,
   status:closure.blockers.length?'blocked-composition':'complete-operation-shape-candidate',
   requiredReview:['source-prose','acquisition','native-ownership','context-completeness','grant-lifecycle-and-level','derived-phase-order','degree-order-and-note-prose','behavioral-verification'],readiness:reviewOnly()});
 }
 records.sort((a,b)=>a.level-b.level||cmp(a.id,b.id));
 const candidates=records.filter(r=>r.status==='complete-operation-shape-candidate'),added=candidates.filter(r=>r.baselineStatus==='blocked');
 const families=new Map(),reasons=new Map();
 for(const r of records){
  for(const code of r.closure.blockers)reasons.set(code,(reasons.get(code)??0)+1);
  for(const kind of new Set(nodes.get(r.id).operations.filter(o=>!['blocked','disabled'].includes(o.kind)).map(o=>o.kind)))families.set(kind,(families.get(kind)??0)+1)
 }
 const rank=m=>[...m].map(([key,uniqueRoots])=>({key,uniqueRoots})).sort((a,b)=>b.uniqueRoots-a.uniqueRoots||cmp(a.key,b.key));
 const itemGaps=itemGapCensus(records,nodes,rowsBy,items),optionGaps=optionCensus(records,nodes,rowsBy,docs,report.revision);
 return {schemaVersion:1,revision:report.revision,scope:'operation shape composition only; no lifecycle, phase, actual choice, acquisition or activation approval',
  summary:{passiveRoots:records.length,localShapeCompleteRoots:records.filter(r=>!r.localBlockers.length).length,closureShapeCandidates:candidates.length,additionalShapeCandidates:added.length,
   blockedRoots:records.length-candidates.length,reachableDocuments:nodes.size,checkShapeCandidates:candidates.filter(r=>r.closure.documentIds.some(id=>nodes.get(id).operations.some(o=>o.kind==='degree'||o.kind==='note'||o.scope==='effect-save'))).length,operationFamilies:rank(families),closureBlockers:rank(reasons),runtimeBound:0,executable:0,verified:0},
  itemGaps,optionGaps,defenseGaps:defenseGapCensus(records,nodes,rowsBy),actionGaps:actionContextCensus(records,nodes,rowsBy),records,nodes:[...nodes.values()].sort((a,b)=>cmp(a.id,b.id))};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);if(args.length!==2||args[0]!=='--out')throw Error('Usage: node scripts/build-passive-composition.mjs --out /tmp/passive-composition.json');
 const out=path.resolve(args[1]),parent=fs.realpathSync(path.dirname(out)),repo=fs.realpathSync(fileURLToPath(new URL('../',import.meta.url)));
 if(parent===repo||parent.startsWith(repo+path.sep))throw Error('Review output must be outside repository');
 const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(root),report=compileArchive(archive);
 const compact=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/feats.json',import.meta.url),'utf8'));
 const baseline=buildPassiveBatch(root,archive,report,compact),gaps=analyzePassiveGaps(baseline),composition=buildCompositionBatch(root,archive,report,compact,baseline);
 const derivedPolicy=buildDerivedPolicyFromComposition(archive,report,composition);
 const itemPolicy=buildIsolatedItemPolicyReview(archive,report,itemCandidateIdsFromComposition(composition));
 fs.writeFileSync(out,JSON.stringify({baseline,gaps,composition,derivedPolicy,itemPolicy},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({revision:composition.revision,summary:composition.summary,itemPolicySummary:itemPolicy.summary,priority:gaps.priority.slice(0,12),itemPropertyPriorities:composition.itemGaps.properties.slice(0,20),optionDomains:composition.optionGaps.domains,optionProducerDrafts:composition.optionGaps.drafts.length,defensePriorities:composition.defenseGaps,actionPriorities:composition.actionGaps.slice(0,30),additional:composition.records.filter(r=>r.status==='complete-operation-shape-candidate'&&r.baselineStatus==='blocked').map(r=>({id:r.id,name:r.name,level:r.level}))}));
}
