// Offline evidence join; never registers rules or activates content.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {loadArchive,buildAutomationReport} from './foundry-content-automation.mjs';
import {buildSpellReport} from './foundry-spell-compiler.mjs';
import {buildEffectReport} from './foundry-effect-compiler.mjs';
import {crosscheckUnifiedReport,loadIndependentArchive} from './integration-compiler-crosscheck.mjs';

export const stages=['imported','compiled','runtimeBound','executable','mechanicallyVerified'];
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const sorted=x=>[...x].sort(cmp);
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
const group=t=>({ancestry:'ancestries',heritage:'ancestries',class:'classes',feat:'feats',npc:'monsters',spell:'spells',weapon:'equipment',armor:'equipment',shield:'equipment',consumable:'equipment',ammo:'equipment',treasure:'equipment',backpack:'equipment',equipment:'equipment'})[t]??'other:'+t;
const low=m=>['ancestry','heritage','class'].includes(m.type)||Number.isInteger(m.level)&&m.level<=(m.type==='spell'?3:5);
const counter=()=>Object.fromEntries(stages.map(s=>[s,0]));
const bump=(c,n)=>{for(let i=0;i<=n;i++)c[stages[i]]++;};
function indexUnique(rows,label){
 const out=new Map();
 for(const row of rows??[]){if(!nonempty(row?.id)||out.has(row.id))throw Error('Duplicate or invalid '+label+' ID: '+row?.id);out.set(row.id,row);}
 return out;
}
// Evidence comes from an external, checkout-specific test/review artifact.
// Strings are references, not assertions inferred from names or catalog presence.
function evidenceRank(row,baseline=0){
 if(!row)return baseline;
 const fields=['compiled','runtimeBound','executable','mechanicallyVerified'];
 let rank=baseline;
 for(const [i,k] of fields.entries()){
  if(row[k]===undefined)continue;
  if(!Array.isArray(row[k])||!row[k].length||!row[k].every(nonempty))throw Error('Invalid '+k+' evidence: '+row.id);
  if(i+1>rank+1)throw Error('Noncontiguous evidence: '+row.id+' '+k);
  if(k==='mechanicallyVerified'&&(!nonempty(row.rawReview)||!nonempty(row.positiveTest)||!nonempty(row.negativeTest)))throw Error('Verification needs RAW review and positive/negative tests: '+row.id);
  rank=Math.max(rank,i+1);
 }
 return rank;
}
export function buildIntegrationCoverage(archive,automation,spells,effects,{commit=null,evidence=null,unifiedReport=null}={}){
 const revision=archive.manifest.revision;
 for(const report of [automation,spells,effects])if(report.revision!==revision)throw Error('Report revision mismatch');
 if(evidence&&(!commit||evidence.commit!==commit||evidence.revision!==revision||evidence.schemaVersion!==1))throw Error('Stale or invalid evidence artifact');
 const docs=archive.docs,ruleRows=indexUnique(automation.rows,'compiler occurrence');
 const entryEvidence=indexUnique(evidence?.entries,'entry evidence'),ruleEvidence=indexUnique(evidence?.rules,'rule evidence');
 const handlerIndex=indexUnique(evidence?.handlers,'handler evidence');
 const nodes=new Map(),findings=[],family=new Map(),ruleOutput=[],compiledMembers=new Set(),expectedGrants=new Map();
 const addFinding=(code,id,detail)=>findings.push({code,id,detail});
 const node=id=>{const n=nodes.get(id);if(!n)throw Error('Unknown archive ID: '+id);return n;};
 for(const [id,m] of docs)nodes.set(id,{meta:m,edges:new Set(),gaps:new Set(),rank:0,ruleRank:4,ruleCount:0});
 for(const [id,n] of nodes)if(n.meta.parentId)node(n.meta.parentId).edges.add(id);
 for(const e of effects.effects){
  node(e.id);
  if(e.draft||e.rankDrafts?.length){
   for(const row of e.rows??[])if(row.status==='candidate'){
    const source=ruleRows.get(row.id);if(!source||source.sourceId!==e.id)throw Error('Effect member lacks exact source occurrence: '+row.id);
    compiledMembers.add(row.id);
   }
  }else for(const b of e.blockers??[])node(e.id).gaps.add('effect:'+b);
 }
 for(const s of spells.spells){
  const n=node(s.id);
  // Effect links include prose and reverse references; don't treat them as
  // mandatory grants without an explicit reviewed dependency.
  for(const row of s.rows??[])for(const b of row.blockers??[])if(row.rank<=3||!s.low)n.gaps.add('spell:'+b);
  if(!s.draftRankProfiles)n.gaps.add('spell:complete-rank-mode-compilation');
 }
 // Check the compiler against every archived occurrence, not its own totals.
 let expected=0;
 for(const {record} of archive.rules){
  for(const [i,raw] of (record.system.rules??[]).entries()){
   const id=record.id+'/rule:'+i,key=typeof raw?.key==='string'?raw.key:'<malformed>';
   expected++;
   const row=ruleRows.get(id),n=node(record.id);
   const disabled=raw?.ignored===true;
   if(key==='GrantItem'&&!disabled)expectedGrants.set(id,record.id);
   if(!row||row.sourceId!==record.id||row.index!==i||row.key!==key){
    addFinding('missing-or-mismatched-rule',id,key);n.gaps.add('compiler:missing-occurrence');n.ruleRank=0;
   }else if((row.status==='disabled')!==disabled){
    addFinding('silent-ignore-or-disabled-activation',id,row.status);n.gaps.add('compiler:disabled-mismatch');n.ruleRank=0;
   }
   const f=family.get(key)??{family:key,occurrences:0,disabled:0,candidates:0,stages:counter(),lowStages:counter(),lowOccurrences:0,lowDisabled:0,lowCandidates:0,sources:new Set(),roots:new Set(),lowRoots:new Set()};
   f.occurrences++;f.sources.add(record.id);let root=n.meta;while(root.parentId)root=node(root.parentId).meta;f.roots.add(root.id);const priority=low(root);if(priority){f.lowOccurrences++;f.lowRoots.add(root.id);}
   if(disabled){f.disabled++;if(priority)f.lowDisabled++;if(ruleEvidence.has(id))addFinding('disabled-rule-evidence',id,'Disabled source must not execute');}
   else{
    const baseline=compiledMembers.has(id)?1:0;
    let rank=evidenceRank(ruleEvidence.get(id),baseline);
    if(!row||row.sourceId!==record.id||row.index!==i||row.key!==key||row.status==='disabled')rank=0;
    n.ruleCount++;n.ruleRank=Math.min(n.ruleRank,rank);bump(f.stages,rank);if(priority)bump(f.lowStages,rank);
    if(row?.status==='candidate'){f.candidates++;if(priority)f.lowCandidates++;}
    if(rank<1){
     if(row?.status==='blocked')n.gaps.add(key+':'+(row.reason??'unknown'));
     else if(row?.status==='reference-review')n.gaps.add(key+':'+(row.reason??'reference-review'));
     else n.gaps.add('evidence:rule-compilation');
    }
    if(row?.catalogOccurrencePresent&&rank<2)addFinding('catalog-presence-not-binding',id,'Catalog occurrence alone does not prove active runtime binding');
    ruleOutput.push({id,sourceId:record.id,rootId:root.id,low:priority,family:key,stage:stages[rank],candidate:row?.status==='candidate',catalogOccurrencePresent:!!row?.catalogOccurrencePresent});
   }
   family.set(key,f);
  }
  if(!record.parentId&&['class','ancestry','heritage','background'].includes(record.type)&&record.system.items&&typeof record.system.items==='object'&&!Array.isArray(record.system.items)){
   for(const [key,item] of Object.entries(record.system.items)){
    if(item&&typeof item==='object'&&!Array.isArray(item))expectedGrants.set(record.id+'/progression:'+key,record.id);
    else{node(record.id).gaps.add('reference:malformed-progression');addFinding('malformed-progression',record.id,key);}
   }
  }
 }
 if(expected!==archive.manifest.totals.ruleElements)throw Error('Archive rule count mismatch');
 // Unknown rule IDs (even if compiler totals happen to match) are invalid.
 const actualIds=new Set(archive.rules.flatMap(({record})=>(record.system.rules??[]).map((_,i)=>record.id+'/rule:'+i)));
 for(const id of ruleRows.keys())if(!actualIds.has(id))addFinding('unknown-compiler-occurrence',id,'Not in archive');
 for(const id of ruleEvidence.keys())if(!actualIds.has(id))throw Error('Unknown rule evidence: '+id);
 for(const id of entryEvidence.keys())node(id);
 // An independently checked modern report can establish the exact target of
 // literal named references. It cannot establish acquisition, grant policy,
 // choice selection, suppression, or any runtime stage.
 let auditedEdges=null;
 const identityReadiness={compiler:null,counts:{},newlyPinnedEdges:0,newlyPinnedSourceRoots:0,newlyPinnedLowSourceRoots:0};
 if(unifiedReport){
  if(!archive.integrityVerified||!(archive.documentFingerprints instanceof Map)||archive.documentFingerprints.size!==docs.size||unifiedReport.documents?.some(d=>d.revision!==revision||d.archiveFingerprint!==archive.documentFingerprints.get(d.id)))throw Error('Unified reference readiness requires independently verified archive stamps');
  const audit=crosscheckUnifiedReport(archive,unifiedReport);
  if(audit.issueCount)throw Error('Unified reference reconciliation failed: '+JSON.stringify(audit.issues.slice(0,5)));
  auditedEdges=indexUnique(unifiedReport.dependencies,'unified reference');
  identityReadiness.compiler=audit.compiler;
 }
 const newlyPinnedRoots=new Set(),newlyPinnedLowRoots=new Set();
 const references=indexUnique(automation.grants,'reference');
 for(const [id,sourceId] of expectedGrants){if(!references.has(id)||references.get(id).sourceId!==sourceId){node(sourceId).gaps.add('reference:missing-dependency');addFinding('missing-or-mismatched-reference',id,sourceId);}}
 for(const g of references.values()){
  if(expectedGrants.get(g.id)!==g.sourceId){addFinding('unknown-reference',g.id,g.sourceId);continue;}
  const n=node(g.sourceId);
  let disposition=g.status==='exact-source'?'exact-id':g.status==='name-review'?'unique-name-candidate':'unresolved';
  if(auditedEdges){
   const edgeId=g.id.includes('/progression:')?g.id:g.id+'/ref:'+JSON.stringify(['uuid']);
   const e=auditedEdges.get(edgeId);
   if(!e||e.sourceId!==g.sourceId||e.kind!==(g.id.includes('/progression:')?'progression':'grant')||e.reference!==g.reference||e.status!==g.status||e.targetId!==g.targetId||!e.identity)throw Error('Legacy/unified dependency mismatch: '+g.id);
   disposition=e.identity.disposition;
  }
  identityReadiness.counts[disposition]=(identityReadiness.counts[disposition]??0)+1;
  if((disposition==='exact-id'||disposition==='upstream-compiled-name')&&docs.has(g.targetId)){
   n.edges.add(g.targetId);
   if(disposition==='upstream-compiled-name'){
    identityReadiness.newlyPinnedEdges++;
    let root=n.meta;while(root.parentId)root=node(root.parentId).meta;
    newlyPinnedRoots.add(root.id);if(low(root))newlyPinnedLowRoots.add(root.id);
   }
  }else{
   n.gaps.add('reference:'+(g.reason??g.status??'unknown'));
   addFinding('unresolved-reference',g.id,g.reason??g.status);
  }
 }
 identityReadiness.newlyPinnedSourceRoots=newlyPinnedRoots.size;
 identityReadiness.newlyPinnedLowSourceRoots=newlyPinnedLowRoots.size;
 // Extra explicit dependencies are supplied by compiler/review adapters,
 // not guessed from descriptions. References must resolve to exact IDs.
 for(const e of entryEvidence.values())for(const target of e.dependencies??[])node(e.id).edges.add(node(target).meta.id);
 const active=new Map();
 for(const h of handlerIndex.values()){
  const n=node(h.sourceId);
  if(typeof h.active!=='boolean'||!nonempty(h.mechanic)||!nonempty(h.scope)||!nonempty(h.owner)||!nonempty(h.implementation))throw Error('Invalid handler evidence: '+h.id);
  if(!h.active)continue;
  const key=JSON.stringify([h.owner,h.mechanic,h.scope]),previous=active.get(key);
  if(previous){for(const id of [h.sourceId,previous.sourceId]){node(id).gaps.add('conflict:duplicate-active-handler');addFinding('duplicate-active-handler',id,key);}}
  else active.set(key,h);
 }
 // Reverse Kahn traversal detects cycles AND sources reaching cycles; then
 // each root traverses its unique reachable IDs, not raw reference counts.
 const remaining=new Map(),incoming=new Map(),queue=[];
 for(const [id,n] of nodes){remaining.set(id,n.edges.size);if(!n.edges.size)queue.push(id);for(const child of n.edges){const parents=incoming.get(child)??[];parents.push(id);incoming.set(child,parents);}}
 for(let i=0;i<queue.length;i++)for(const parent of incoming.get(queue[i])??[]){const count=remaining.get(parent)-1;remaining.set(parent,count);if(!count)queue.push(parent);}
 for(const [id,n] of nodes){
  const rank=evidenceRank(entryEvidence.get(id));
  n.rank=Math.min(rank,n.ruleRank);
  if(rank<1)n.gaps.add('evidence:whole-entry-compilation');
  if(n.ruleCount&&n.ruleRank<rank)addFinding('partial-entry-evidence',id,'Entry claim exceeds rule evidence');
  if(remaining.get(id)>0)n.gaps.add('reference:cycle-or-reaches-cycle');
  if([...n.gaps].some(g=>g.startsWith('reference:')||g.startsWith('compiler:')))n.rank=0;
  if(n.gaps.has('conflict:duplicate-active-handler'))n.rank=Math.min(n.rank,1);
 }
 const outputById=new Map(ruleOutput.map(row=>[row.id,row]));
 const scopedChecks=[],scopeKeys=new Set(),scopeSummary=new Map(),scopeRuleIds=new Map(),observations=[];
 for(const check of evidence?.scopedChecks??[]){
  const meta=node(check.id).meta,key=JSON.stringify([check.id,check.scope]);
  if(!nonempty(check.scope)||!nonempty(check.test)||check.sourceFile!==meta.file||!nonempty(check.sourceFile)||scopeKeys.has(key))throw Error('Invalid or duplicate scoped check: '+check.id);
  if(check.ruleIds!==undefined&&(!Array.isArray(check.ruleIds)||!check.ruleIds.length||new Set(check.ruleIds).size!==check.ruleIds.length||check.ruleIds.some(id=>outputById.get(id)?.sourceId!==check.id||!['executable','mechanicallyVerified'].includes(outputById.get(id)?.stage))))throw Error('Scoped rule evidence missing or invalid: '+check.id);
  if(check.variants!==undefined&&(!Array.isArray(check.variants)||!check.variants.length||new Set(check.variants).size!==check.variants.length||check.variants.some(rank=>!Number.isInteger(rank)||rank<0||rank>10)))throw Error('Invalid scoped variants: '+check.id);
  let rootMeta=meta;while(rootMeta.parentId)rootMeta=node(rootMeta.parentId).meta;
  const scopedRules=scopeRuleIds.get(check.scope)??new Set();for(const id of check.ruleIds??[])scopedRules.add(id);scopeRuleIds.set(check.scope,scopedRules);
  scopeKeys.add(key);scopedChecks.push({id:check.id,rootId:rootMeta.id,scope:check.scope,test:check.test,sourceFile:check.sourceFile,...(check.ruleIds?{ruleIds:sorted(check.ruleIds)}:{}),...(check.variants?{variants:[...check.variants].sort((a,b)=>a-b)}:{})});
  const s=scopeSummary.get(check.scope)??{scope:check.scope,entries:0,lowEntries:0,roots:new Set(),lowRoots:new Set()};s.entries++;s.roots.add(rootMeta.id);if(low(rootMeta)){s.lowEntries++;s.lowRoots.add(rootMeta.id);}scopeSummary.set(check.scope,s);
 }
 const blockedScopes=[],blockedKeys=new Set();
 for(const x of evidence?.blockedScopes??[]){
  const n=node(x.id),meta=n.meta,key=JSON.stringify([x.id,x.scope]);
  if(!nonempty(x.scope)||!nonempty(x.test)||!nonempty(x.reason)||!nonempty(x.sourceFile)||x.sourceFile!==meta.file||blockedKeys.has(key)||(x.variants!==undefined&&(!Array.isArray(x.variants)||!x.variants.length||new Set(x.variants).size!==x.variants.length||x.variants.some(v=>!Number.isInteger(v)||v<0||v>10))))throw Error('Invalid blocked scope: '+x.id);
  const passed=scopedChecks.find(s=>s.id===x.id&&s.scope===x.scope);
  if(passed&&(!x.variants||!passed.variants||x.variants.some(v=>passed.variants.includes(v))))throw Error('Conflicting scope evidence: '+x.id);
  blockedKeys.add(key);
  blockedScopes.push({id:x.id,scope:x.scope,test:x.test,reason:x.reason,sourceFile:x.sourceFile,...(x.variants?{variants:[...x.variants].sort((a,b)=>a-b)}:{})});
  n.gaps.add('route:'+x.reason);n.rank=Math.min(n.rank,1);addFinding('blocked-runtime-scope',x.id,x.reason);
 }
 const observationKeys=new Set(),observedRules=new Set();
 for(const o of evidence?.observations??[]){
  if(!nonempty(o.code)||!nonempty(o.scope)||!nonempty(o.test)||!nonempty(o.detail)||!Array.isArray(o.ruleIds)||!o.ruleIds.length||new Set(o.ruleIds).size!==o.ruleIds.length||observationKeys.has(o.code)||o.ruleIds.some(id=>!scopeRuleIds.get(o.scope)?.has(id)))throw Error('Invalid scoped observation: '+o.code);
  observationKeys.add(o.code);observations.push({code:o.code,scope:o.scope,detail:o.detail,test:o.test,ruleIds:sorted(o.ruleIds),affectedOccurrences:o.ruleIds.length});
  for(const id of o.ruleIds){
   const n=node(ruleRows.get(id).sourceId);n.gaps.add('ownership:'+o.code);n.rank=Math.min(n.rank,1);addFinding('scoped-runtime-gap',id,o.code);
   if(observedRules.has(id))continue;observedRules.add(id);
   const row=outputById.get(id);
   // Positive scoped execution is real, but a known failing ownership case
   // contradicts complete mechanical verification of the same occurrence.
   if(row?.stage==='mechanicallyVerified'){
    row.stage='executable';const f=family.get(row.family);f.stages.mechanicallyVerified--;if(row.low)f.lowStages.mechanicallyVerified--;
    addFinding('contradictory-verification-evidence',id,'Complete certification capped by observed runtime gap');
   }
  }
 }
 const categories=new Map(),gaps=new Map(),rows=[];
 for(const m of archive.roots){
  const seen=new Set(),todo=[m.id],blockers=new Set();let rank=4;
  for(let i=0;i<todo.length;i++){
   const id=todo[i];if(seen.has(id))continue;seen.add(id);const n=node(id);
   rank=Math.min(rank,n.rank);for(const b of n.gaps)blockers.add(b);for(const child of n.edges)if(!seen.has(child))todo.push(child);
  }
  const category=group(m.type),priority=low(m);
  const c=categories.get(category)??{category,all:counter(),low:counter()};
  bump(c.all,rank);if(priority)bump(c.low,rank);categories.set(category,c);
  // Evidence gaps are separate from engineering opportunity. A sole
  // observed technical gap is NOT a promise of complete RAW automation.
  const technical=sorted([...blockers].filter(b=>!b.startsWith('evidence:')));
  for(const b of technical){
   const g=gaps.get(b)??{capability:b,affectedEntries:0,lowAffectedEntries:0,soleObservedTechnicalGap:0,lowSoleObservedTechnicalGap:0};
   g.affectedEntries++;if(priority)g.lowAffectedEntries++;
   if(technical.length===1){g.soleObservedTechnicalGap++;if(priority)g.lowSoleObservedTechnicalGap++;}gaps.set(b,g);
  }
  rows.push({id:m.id,category,level:m.level,low:priority,stage:stages[rank],dependencyCount:seen.size-1,technicalBlockers:technical,evidenceBlockers:sorted([...blockers].filter(b=>b.startsWith('evidence:')))});
 }
 const orderedGaps=[...gaps.values()].sort((a,b)=>b.lowSoleObservedTechnicalGap-a.lowSoleObservedTechnicalGap||b.lowAffectedEntries-a.lowAffectedEntries||b.affectedEntries-a.affectedEntries||cmp(a.capability,b.capability));
 return {schemaVersion:1,revision,commit,scope:'Archive roots and active rule occurrences; cumulative evidence stages; no implied gameplay import or RAW parity',
  totals:{archiveRoots:archive.roots.length,archiveDocuments:docs.size,archiveRuleOccurrences:expected,structuredEffectMembersCompiled:compiledMembers.size,completeStructuredSpellDrafts:spells.spells.filter(s=>s.draftRankProfiles).length},
  scopedEvidence:{summary:[...scopeSummary.values()].map(({roots,lowRoots,...s})=>({...s,rootEntries:roots.size,lowRootEntries:lowRoots.size})).sort((a,b)=>cmp(a.scope,b.scope)),checks:scopedChecks.sort((a,b)=>cmp(a.id,b.id)||cmp(a.scope,b.scope)),observations:observations.sort((a,b)=>cmp(a.code,b.code)),blockedScopes:blockedScopes.sort((a,b)=>cmp(a.id,b.id)||cmp(a.scope,b.scope))},
  identityReadiness,
  categories:[...categories.values()].sort((a,b)=>cmp(a.category,b.category)),
  families:[...family.values()].map(({sources,roots,lowRoots,...f})=>({...f,uniqueSources:sources.size,uniqueOwningRoots:roots.size,lowOwningRoots:lowRoots.size})).sort((a,b)=>cmp(a.family,b.family)),
  capabilityGaps:orderedGaps,findings:findings.sort((a,b)=>cmp(a.id,b.id)||cmp(a.code,b.code)||cmp(a.detail,b.detail)),
  rows:rows.sort((a,b)=>cmp(a.id,b.id)),ruleRows:ruleOutput.sort((a,b)=>cmp(a.id,b.id))};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../',import.meta.url)),opts={};
 for(let i=2;i<process.argv.length;i+=2){const k=process.argv[i],v=process.argv[i+1];if(!['--out','--evidence','--automation-report','--unified-report'].includes(k)||opts[k]||!v||v.startsWith('--'))throw Error('Usage: node scripts/integration-verification.mjs [--out file] [--evidence file] [--automation-report file] [--unified-report file]');opts[k]=v;}
 const archive=(opts['--unified-report']?loadIndependentArchive:loadArchive)(path.join(root,'data/pf2e-source'));
 const automation=opts['--automation-report']?JSON.parse(fs.readFileSync(opts['--automation-report'],'utf8')):buildAutomationReport(archive);
 const spells=buildSpellReport(archive),effects=buildEffectReport(archive,spells);
 const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 if(opts['--evidence']&&execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8'}).trim())throw Error('Evidence requires a clean tracked checkout');
 const report=buildIntegrationCoverage(archive,automation,spells,effects,{commit,evidence:opts['--evidence']?JSON.parse(fs.readFileSync(opts['--evidence'],'utf8')):null,unifiedReport:opts['--unified-report']?JSON.parse(fs.readFileSync(opts['--unified-report'],'utf8')):null});
 if(opts['--out']){const dest=path.resolve(opts['--out']);if(['src','data'].some(d=>dest.startsWith(path.join(root,d)+path.sep)))throw Error('Refusing runtime/source output');fs.writeFileSync(dest,JSON.stringify(report,null,2)+'\n',{flag:'wx'});}
 console.log(JSON.stringify({revision:report.revision,commit:report.commit,totals:report.totals,scopedEvidence:report.scopedEvidence.summary,scopedObservations:report.scopedEvidence.observations.map(({ruleIds,...o})=>o),blockedScopes:report.scopedEvidence.blockedScopes,ruleStages:report.families.map(f=>({family:f.family,...f.stages,low:f.lowStages})).filter(f=>f.compiled||f.runtimeBound||f.executable||f.mechanicallyVerified),identityReadiness:report.identityReadiness,categories:report.categories,capabilityGaps:report.capabilityGaps.slice(0,20),findingCount:report.findings.length},null,2));
 if(report.findings.some(f=>['missing-or-mismatched-rule','silent-ignore-or-disabled-activation','unknown-compiler-occurrence','disabled-rule-evidence','duplicate-active-handler','partial-entry-evidence','missing-or-mismatched-reference','unknown-reference','malformed-progression'].includes(f.code)))process.exitCode=1;
}
