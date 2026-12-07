// Reuse the unified compiler, reviewed grant handoff and native acquisition
// inventory. All source-derived policies and test approvals below are fixture
// inputs only; the report never exports a trusted runtime manifest.
import {createReadStream,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import readline from 'node:readline';
import {loadArchive,catalogSources} from './foundry-content-automation.mjs';
import {compileArchive} from './foundry-unified-compiler.mjs';
import {buildGrantHandoff} from './foundry-grant-handoff.mjs';
import {predicateShape} from './foundry-predicate-shape.mjs';
import {projectReviewedGrantInventory} from '../src/lib/rules/core/reviewedGrantInventory.ts';
import {evaluateRuntimePredicate} from '../src/lib/rules/core/runtimeOwnership.ts';
const ownerId='fixture:acquisition-owner',instanceId='fixture:acquired-root';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sort=a=>[...new Set(a)].sort();
const block=(code,details)=>({stage:'handoff-blocked',code,details});
const increment=(o,k)=>{o[k]=(o[k]??0)+1;};
export function fixtureHandoff(doc,entry){
 const opts=new Set(),facts=new Set();
 for(const row of [...entry.edges,...entry.choices,...entry.choices.flatMap(c=>c.alternatives)]){
  if(row.predicateSource===undefined)continue;
  const p=predicateShape(row.predicateSource);
  if(p.status!=='syntax-only')return block('predicate-syntax',p.code);
  p.requiredOptions.forEach(o=>opts.add(o));p.requiredNumericDomains.forEach(f=>facts.add(f));
 }
 // Only the native acquisition resolver's real level fact has a numeric
 // fixture. No arbitrary actor paths, guessed stats or dynamic queries.
 if([...facts].some(f=>f!=='self:level'))return block('numeric-owner-required',sort(facts));
 // These options deliberately retain source spelling as isolated symbolic
 // fixture variables; there is no assertion that production emits them.
 const handoff=buildGrantHandoff(doc,entry,{sourceFingerprint:doc.sourceFingerprint,
  edgePolicies:new Map(entry.edges.map(e=>[e.occurrenceId,{rawFingerprint:e.rawFingerprint,minLevel:0,lifecycle:'derived-cascade-no-duplicates'}])),
  options:new Map([...opts].map(o=>[o,o])),numericFacts:new Map([...facts].map(f=>[f,f]))});
 if(handoff.status!=='native-grant-shape-review')return block(handoff.code);
 return {stage:'fixture-handoff',draft:handoff.draft,options:sort(opts),facts:sort(facts),siblingIds:handoff.siblingIds,otherDependencyIds:handoff.otherDependencyIds};
}
function choiceCombinations(choices,limit){
 let out=[[]];
 for(const c of choices){
  // Include missing choice for every provider: required choices must not be
  // defaulted; optional and predicate-inactive choices can remain absent.
  const alternatives=[undefined,...c.alternatives.map(a=>({occurrenceId:c.occurrenceId,rawFingerprint:c.rawFingerprint,value:a.value}))];
  if(out.length*alternatives.length>limit)return;
  out=out.flatMap(row=>alternatives.map(a=>a===undefined?row:[...row,a]));
 }
 return out;
}
function fixtureScope(root,options,enabled,level){
 return {context:{actorId:ownerId,targetIds:[],source:root.source,actionId:'character-acquisition',options:enabled,traits:{},facts:{'self:level':level}},selectors:[],knownOptions:options,completeTraits:[]};
}
function verifyProjection(result,root,catalog,scope){
 if(result.issues.length)return result.grants.length?'partial-on-rejection':undefined;
 const byId=new Map(catalog.map(d=>[d.source.id,d])),seen=new Set();
 const selections=new Map((result.rootSelections?.[0]?.selections??[]).map(s=>[s.occurrenceId,s.value]));
 const expected=[];
 for(const e of root.edges){
  if(scope.context.facts['self:level']<e.minLevel||evaluateRuntimePredicate(e.predicate,scope)!==true)continue;
  const t=e.target.documentId?e.target:root.choices.find(c=>c.occurrenceId===e.target.choiceOccurrenceId)?.alternatives.find(a=>a.value===selections.get(e.target.choiceOccurrenceId))?.target;
  if(!t)return 'successful-unbound-root-edge';
  expected.push([e.occurrenceId,t.documentId]);
 }
 const direct=[];
 for(const g of result.grants){
  const id=g.acquisition.documentId;
  if(seen.has(id)||g.acquisition.ownerId!==ownerId||g.acquisition.kind!=='grant'||g.acquisition.activation!=='active'||g.fingerprint!==byId.get(id)?.fingerprint||!g.paths.length)return 'grant-stamp';
  seen.add(id);
  for(const p of g.paths){
   if(p.acquisitionId!==instanceId||p.documents[0]!==root.source.id||p.documents.at(-1)!==id||p.occurrences.length!==p.documents.length-1)return 'grant-path';
   for(let i=0;i<p.occurrences.length;i++){
    const parent=byId.get(p.documents[i]),edge=parent?.edges.find(e=>e.occurrenceId===p.occurrences[i]);
    if(!edge||edge.target.documentId!==undefined&&edge.target.documentId!==p.documents[i+1])return 'grant-path-edge';
   }
   if(p.documents.length===2)direct.push([p.occurrences[0],id]);
  }
 }
 if(!same(expected.map(JSON.stringify).sort(),direct.map(JSON.stringify).sort()))return 'direct-root-projection';
}
export function probeAcquisition(rootId,handoffs){
 const root=handoffs.find(h=>h.draft.source.id===rootId)?.draft;
 if(!root)return block('missing-root-handoff');
 const options=sort(handoffs.flatMap(h=>h.options)),choices=choiceCombinations(root.choices,64);
 if(!choices||options.length>4||choices.length*2**options.length*4>256)return {stage:'fixture-budget',options:options.length,choiceCombinations:choices?.length??null};
 // Trusted flags are required by the real native resolver. These are
 // explicitly synthetic test-only documents, never written to the output.
 const catalog=handoffs.map(h=>({...h.draft,reviewId:'synthetic diagnostic fixture',inventoryComplete:true}));
 const stamp={acquisition:{ownerId,instanceId,documentId:rootId,kind:'intrinsic',activation:'active'},revision:root.revision,fingerprint:root.fingerprint};
 const stages={},issues={},examples=[];let attempted=0,granted=0,empty=0,rejected=0;
 for(const level of [1,3,6,20])for(let mask=0;mask<2**options.length;mask++)for(const selected of choices){
  const enabled=options.filter((_,i)=>mask&(1<<i)),scope=fixtureScope(root,options,enabled,level);
  const decisions=selected.map(c=>({...c,ownerId,acquisitionId:instanceId,documentId:rootId}));
  const before=JSON.stringify([stamp,decisions,catalog,scope]);
  const r=projectReviewedGrantInventory(ownerId,level,[stamp],decisions,catalog,scope);
  attempted++;
  const invalid=verifyProjection(r,root,catalog,scope);
  if(invalid||before!==JSON.stringify([stamp,decisions,catalog,scope]))return {stage:'fixture-failed',code:invalid??'input-mutation',attempted};
  if(!same(r,projectReviewedGrantInventory(ownerId,level,[stamp],decisions,[...catalog].reverse(),scope)))return {stage:'fixture-failed',code:'catalog-order',attempted};
  if(r.issues.length){
   rejected++;for(const code of sort(r.issues.map(i=>i.code)))increment(issues,code);
   if(examples.length<5)examples.push({level,enabled,selected,issues:sort(r.issues.map(i=>i.code))});
  }else if(r.grants.length){granted++;}else empty++;
 }
 const removed=projectReviewedGrantInventory(ownerId,1,[],[],catalog,fixtureScope(root,options,[],1));
 if(removed.issues.length||removed.grants.length)return {stage:'fixture-failed',code:'removed-root-retained-grants',attempted};
 return {stage:granted?'native-acquisition-fixture':empty?'native-empty-fixture':'all-contexts-rejected',attempted,granted,empty,rejected,issues,examples,productionActivated:false,inventoryComplete:false};
}
async function* lines(file){for await(const line of readline.createInterface({input:createReadStream(file),crlfDelay:Infinity}))if(line.trim())yield JSON.parse(line);}
export async function run(canonical,output){
 const root=fileURLToPath(new URL('../',import.meta.url)),archiveRoot=join(root,'data/pf2e-source'),compact=join(root,'src/data/compendium');
 const archive=loadArchive(archiveRoot);
 const report=compileArchive(archive,{archiveRoot,sourceSupplementDirectory:compact,sourceDatabaseDirectory:join(compact,'source-databases'),catalogs:catalogSources(compact,archive.manifest.revision)});
 const docs=new Map(report.documents.map(d=>[d.id,d])),entries=new Map(report.grantReview.map(e=>[e.id,e])),closures=new Map(report.grantClosure.map(c=>[c.id,c]));
 const aliases=new Map();
 for await(const group of lines(canonical))for(const alias of group.aliases){
  if(aliases.has(alias.id))throw Error('Duplicate canonical alias '+alias.id);
  aliases.set(alias.id,{key:group.key,fingerprint:alias.sourceFingerprint});
 }
 const handoffs=new Map(),rows=[],stages={},reasons={},trialCounts={attempted:0,granted:0,empty:0,rejected:0};let selected=0;
 for(const entry of report.grantReview){
  const doc=docs.get(entry.id),alias=aliases.get(entry.id);
  if(alias&&alias.fingerprint!==doc.archiveFingerprint)throw Error('Canonical grant archive mismatch '+entry.id);
  if(!alias)continue;
  selected++;
  handoffs.set(entry.id,fixtureHandoff(doc,entry));
 }
 for(const entry of report.grantReview){
  if(!handoffs.has(entry.id)||!entry.edges.length&&!entry.choices.length&&!entry.issues.length)continue;
  const doc=docs.get(entry.id),alias=aliases.get(entry.id),closure=closures.get(entry.id);
  let result=handoffs.get(entry.id);
  if(result.stage==='fixture-handoff'){
   const ids=closure?.documentIds??[entry.id],required=ids.map(id=>handoffs.get(id));
   if(closure?.status==='blocked')result={stage:'closure-blocked',issues:closure.issues.map(i=>i.code)};
   else if(required.some(h=>h?.stage!=='fixture-handoff'))result={stage:'closure-blocked',issues:['missing-or-blocked-native-handoff']};
   else result=probeAcquisition(entry.id,required);
  }
  increment(stages,result.stage);
  for(const code of sort([...(result.code?[result.code]:[]),...(Array.isArray(result.issues)?result.issues:Object.keys(result.issues??{})),...entry.issues.map(i=>i.code)]))increment(reasons,code);
  for(const k of Object.keys(trialCounts))trialCounts[k]+=result[k]??0;
  rows.push({id:entry.id,canonicalKey:alias.key,archiveFingerprint:doc.archiveFingerprint,compilerFingerprint:doc.sourceFingerprint,low:doc.low,
   sourceEdges:entry.edges.length,sourceChoices:entry.choices.length,siblings:entry.siblingIds,otherDependencies:entry.otherDependencyIds,
   result,reviewRequired:['authoritative-acquisition-and-level','native-option-producer-parity','actual-choice','independent-complete-source-review','native-overlap']});
 }
 const summary={schemaVersion:1,revision:report.revision,selectedGrantDocuments:selected,roots:rows.length,stages,reasons,trialCounts,productionActivated:0,scope:'Existing unified compiler handoffs and native acquisition inventory fixture; synthetic options, choices, level and policies are not real approvals'};
 writeFileSync(output,JSON.stringify({...summary,rows},null,2)+'\n',{flag:'wx'});
 console.log('CONDITIONAL_ACQUISITION_SWEEP '+JSON.stringify(summary));
}
if(import.meta.main){const [,,canonical,out]=process.argv;if(!canonical||!out)throw Error('Expected mechanical-definitions.jsonl output.json');await run(canonical,out);}
