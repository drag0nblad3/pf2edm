// Runs only in the disposable combined A+B checkout. Agent B owns lowering;
// Agent A owns runtime contexts. This file proposes mappings, not a registry.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive} from '../../scripts/foundry-content-automation.mjs';
import {buildNativeHandoff} from '../../scripts/foundry-native-handoff.mjs';
import {bindReviewedEffectTraits,reviewedSaveTraits,summarizeBridgeGaps} from './automatic-bridge-domains.mjs';
import {compileActionReviewBatch} from './automatic-bridge-actions.mjs';
import {pinnedTarget} from '../../scripts/foundry-reference-review.mjs';
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort(cmp).map(k=>[k,canonical(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const unique=(rows,label)=>{const m=new Map();for(const r of rows){assert.ok(!m.has(r.id),'Duplicate '+label+': '+r.id);m.set(r.id,r);}return m;};
export function reconcilePilotHandoff(pilot,report){
 assert.equal(pilot.schemaVersion,1);assert.equal(pilot.archiveIdentityVerified,true);
 assert.equal(pilot.revision,report.revision);assert.equal(report.schemaVersion,1);
 const docs=unique(report.documents,'compiler document'),rows=unique(report.occurrences,'compiler occurrence'),edges=unique(report.dependencies,'compiler dependency');
 const result=[];
 for(const source of pilot.sources){
  const doc=docs.get(source.id);
  assert.ok(doc&&doc.revision===pilot.revision&&doc.file===source.file&&doc.type===source.type&&doc.name===source.name,'Missing or different compiler source '+source.id);
  assert.deepEqual([...doc.occurrenceIds].sort(cmp),source.rules.map(r=>r.id).sort(cmp));
  for(const r of source.rules){
   const row=rows.get(r.id);
   assert.ok(row&&row.sourceId===source.id&&row.index===r.index&&row.key===r.family,'Compiler occurrence mismatch '+r.id);
   assert.equal(hash(row.raw),r.ruleHash,'Compiler source hash mismatch '+r.id);
   assert.equal(row.rawFingerprint,r.ruleHash,'Compiler fingerprint mismatch '+r.id);
   assert.equal(row.stages.runtimeBound,false);assert.equal(row.stages.executable,false);assert.equal(row.stages.verified,false);
   result.push({id:r.id,sourceId:r.sourceId,family:r.family,pilotEvidence:r.evidence,capability:r.capability??null,compilerSourceFingerprint:doc.sourceFingerprint,compilerRawFingerprint:row.rawFingerprint,reviewOperation:row.reviewOperation?.status??'not-lowered',compilerBlockers:row.blockers,operationIssues:row.reviewOperation?.issues??[],capabilityNeeds:row.reviewOperation?.capabilityNeeds??[],runtimeBound:false,executable:false,verified:false});
  }
 }
 const dependencies=pilot.dependencies.map(e=>{
  const origin=rows.get(e.occurrence);
  assert.ok(origin,'Missing dependency origin');
  if(e.kind==='requires-occurrence'){
   assert.ok(rows.has(e.target)&&rows.get(e.target).sourceId===origin.sourceId,'Missing sibling');
   return {...e,status:'pilot-sibling-reference'};
  }
  const refs=origin.dependencyIds.map(id=>edges.get(id)).filter(x=>x?.kind==='grant');
  assert.equal(refs.length,1,'Missing compiler grant edge '+e.occurrence);
  assert.equal(refs[0].targetId,e.target,'Grant target disagreement '+e.occurrence);
  return {...e,compilerEdgeId:refs[0].id,identityDisposition:refs[0].identity?.disposition??'unknown',status:pinnedTarget(refs[0])?'pinned-identity':'identity-review-required'};
 });
 const mapped=result.filter(r=>r.pilotEvidence==='experimental-path-reference');
 return {revision:report.revision,compiler:report.compiler,scope:'experimental migration only; no readiness promotion',summary:{sources:pilot.sources.length,occurrences:result.length,mapped:mapped.length,mappedLowered:mapped.filter(r=>r.reviewOperation==='lowered-review').length,mappedNotLowered:mapped.filter(r=>r.reviewOperation!=='lowered-review').length,dependencies:dependencies.length,pinnedGrants:dependencies.filter(e=>e.status==='pinned-identity').length},occurrences:result,dependencies};
}
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const saves=['fortitude','reflex','will'];
const domains=new Map([...skills,...saves,'perception','damage'].map(s=>[s,[s]]));
domains.set('saving-throw',saves);domains.set('skill-check',skills);domains.set('attack',['attack']);domains.set('attack-roll',['attack']);
const conditions=['blinded','clumsy','confused','dazzled','deafened','doomed','drained','dying','encumbered','enfeebled','fascinated','fatigued','fleeing','frightened','grabbed','immobilized','paralyzed','petrified','prone','restrained','sickened','slowed','stunned','stupefied','unconscious','wounded'];
const conditionOptions=conditions.map(c=>'self:condition:'+c);
const weaponOptions=['item:melee','item:ranged','item:trait:agile'];
// Same exact aliases/domain already reviewed by native inheritedCheckEffects.
const saveTraits=reviewedSaveTraits;
export function nativeBindingFor(doc,row,selector){
 const raw=row.raw;
 const selectors=Array.isArray(raw.selector)?raw.selector:[raw.selector];
 if(!selectors.every(s=>domains.has(s))||!selectors.some(s=>domains.get(s).includes(selector)))return null;
 // Only facts that the existing combatRuntimeContext provider explicitly
 // populates. No identity mapping of arbitrary source predicates.
 const options=new Map([...conditionOptions,...(['attack','damage'].includes(selector)?weaponOptions:[])].map(x=>[x,x]));
 if(saves.includes(selector))for(const trait of saveTraits){options.set(trait,'effect:trait:'+trait);options.set('item:trait:'+trait,'effect:trait:'+trait);}
 return {sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,selectors:domains,rollSelector:selector,options,numericFacts:new Map(),contextualFacts:new Map([['@actor.level','self:level']])};
}
export function compileNativeReviewBatch(archive,report){
 assert.equal(archive.manifest.revision,report.revision);
 const docs=unique(report.documents,'document'),rows=unique(report.occurrences,'occurrence'),output=[],blockers=new Map(),gapRows=[];
 const inc=k=>blockers.set(k,(blockers.get(k)??0)+1);
 let inspected=0;
 for(const {meta,record} of archive.rules){
  if(meta.pack!=='feats'||meta.type!=='feat'||meta.parentId!==null||!Number.isSafeInteger(meta.level)||meta.level<0||meta.level>5||record.system.actionType?.value!=='passive')continue;
  const doc=docs.get(meta.id);assert.ok(doc);
  for(const [index,raw] of record.system.rules.entries()){
   if(raw.key!=='FlatModifier'||raw.ignored===true)continue;
   inspected++;
   const row=rows.get(meta.id+'/rule:'+index);
   assert.ok(row&&row.rawFingerprint===hash(raw));
   const selectors=Array.isArray(raw.selector)?raw.selector:[raw.selector];
   const requirements=new Set();
   for(const s of selectors)if(!domains.has(s))requirements.add('selector:'+String(s));
   const known=selectors.filter(s=>domains.has(s)).flatMap(s=>domains.get(s));
   const possible=[...new Set(known)];
   const optionMaps=possible.map(selector=>nativeBindingFor({...doc}, {...row,raw:{...raw,selector:selectors.filter(s=>domains.has(s))}},selector)?.options).filter(Boolean);
   for(const option of row.syntax?.predicate?.requiredOptions??[])if(!optionMaps.some(m=>m.has(option)))requirements.add('option:'+option);
   for(const domain of row.syntax?.predicate?.requiredNumericDomains??[])requirements.add('numeric:'+domain);
   for(const ref of row.reviewOperation?.operation?.contextualNumbers?.value?.requiredReferences??[])if(ref!=='@actor.level')requirements.add('fact:'+ref);
   for(const issue of row.reviewOperation?.issues??[])requirements.add('compiler:'+issue);
   if(!selectors.every(s=>domains.has(s))){inc('selector-not-in-provider');gapRows.push({id:row.id,sourceId:meta.id,requirements:[...requirements]});continue;}
   let accepted=0;const issues=new Set();
   for(const selector of [...new Set(selectors.flatMap(s=>domains.get(s)))].sort(cmp)){
    const binding=nativeBindingFor(doc,row,selector);
    const native=buildNativeHandoff(doc,row,report.revision,binding);
    if(native.status!=='native-shape-review'){issues.add(native.code);continue;}
    const traitBinding=bindReviewedEffectTraits(native.modifier.predicate,selector);
    const reviewHandoff={...native,modifier:{...native.modifier,predicate:traitBinding.predicate}};
    output.push({id:row.id+'@'+selector,occurrenceId:row.id,sourceId:meta.id,sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,level:meta.level,selector,handoff:reviewHandoff,originalPredicate:native.modifier.predicate,traitBindingReview:traitBinding.traits,sourceBlockers:doc.blockers,sourceOccurrenceIds:doc.occurrenceIds,fixtureEffectTraits:[...new Set([...binding.options.values()].filter(v=>v.startsWith('effect:trait:')&&JSON.stringify(native.modifier.predicate).includes(JSON.stringify(v))).map(v=>v.slice('effect:trait:'.length)))].sort(cmp),activation:'none',acquisitionReviewRequired:true,baselineReviewRequired:true});accepted++;
   }
   if(!accepted){for(const issue of issues){inc(issue);requirements.add('handoff:'+issue);}gapRows.push({id:row.id,sourceId:meta.id,requirements:[...requirements]});}
   else if(issues.size){for(const issue of issues)requirements.add('handoff:'+issue);gapRows.push({id:row.id,sourceId:meta.id,requirements:[...requirements]});}
  }
 }
 output.sort((a,b)=>cmp(a.id,b.id));
 unique(output,'review binding');
 return {schemaVersion:1,revision:report.revision,compiler:report.compiler,scope:'low-level passive feat modifier native review shapes; no acquired sources or live activation',summary:{inspected,reviewOccurrences:new Set(output.map(x=>x.occurrenceId)).size,reviewSources:new Set(output.map(x=>x.sourceId)).size,selectorBindings:output.length,blockers:canonical(Object.fromEntries(blockers))},bindings:output,gaps:summarizeBridgeGaps(gapRows),gapRows};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [pilotFile,reportFile,archiveDir,output]=process.argv.slice(2);
 if(!pilotFile||!reportFile||!archiveDir||!output)throw Error('Expected pilot, unified report, archive and new output');
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
 const report=read(reportFile);
 const archive=loadArchive(archiveDir);
 const result={pilot:reconcilePilotHandoff(read(pilotFile),report),batch:compileNativeReviewBatch(archive,report),actions:compileActionReviewBatch(archive,report)};
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({pilot:result.pilot.summary,batch:result.batch.summary,actions:result.actions.summary,topGapGroups:result.batch.gaps.groups.slice(0,12),topExactGaps:result.batch.gaps.exact.slice(0,12)}));
}
