import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {readPack} from '../scripts/foundry-subclass-resource-review.mjs';
import {passiveBindings,planPassiveRoot} from '../scripts/build-passive-batch.mjs';
import {projectReviewedRoll} from '../src/lib/rules/core/reviewedRollProjection';
import {reconcileOwnedStatistic} from '../src/lib/rules/core/runtimeOwnership';
import {resolveInitiativeModifier,resolveContextualFeatCheck} from '../src/lib/rules/imports/runtimeModifiers';
import {ALL_SKILLS} from '../src/lib/pf2eRules';
import baseCatalog from '../src/data/compendium/runtime-feat-rules.json';
import contextualCatalog from '../src/data/compendium/runtime-contextual-feat-rules.json';
import checkCatalog from '../src/data/compendium/runtime-check-feat-rules.json';

const report=JSON.parse(readFileSync(process.argv[2],'utf8'));
const rootDir=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const archive=loadArchive(rootDir),raw=readPack(rootDir,archive,'feats');
const eligible=raw.filter(r=>r.type==='feat'&&!r.parentId&&r.system.actionType?.value==='passive'&&Number.isInteger(r.system.level?.value)&&r.system.level.value>=1&&r.system.level.value<=5);
const sourceMap=new Map(eligible.map(r=>[r.id,r]));
const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canon(x))).digest('hex');
assert.equal(report.revision,archive.manifest.revision);
assert.deepEqual(report.records.map(r=>r.id).sort(),eligible.map(r=>r.id).sort());
assert.equal(report.summary.passiveRoots,eligible.length);
assert.equal(report.summary.runtimeBound,0);assert.equal(report.summary.executable,0);assert.equal(report.summary.verified,0);
const candidates=report.records.filter(r=>r.status==='complete-structured-handoff-candidate');
assert.equal(report.summary.completeStructuredHandoffCandidates,candidates.length);
assert.equal(report.summary.blockedRoots,eligible.length-candidates.length);
for(const code of report.summary.blockers)assert.equal(code.uniqueRoots,report.records.filter(r=>r.blockers.includes(code.key)).length);
const catalogs=new Map([...baseCatalog.records,...contextualCatalog.records,...checkCatalog.records].map(r=>[r.id,r]));
const actionOptions=['aid','climb','escape','tumble-through'].map(a=>'action:'+a);
const iniOptions=['initiative:perception','initiative:stealth'];
const actualIni=s=>s==='perception'||s==='check:statistic:base:perception'?'initiative:perception':'initiative:stealth';
const skills=ALL_SKILLS.map(s=>s.key);
const selectorMatches=(raw,selector,domain)=>{
 const selectors=Array.isArray(raw.selector)?raw.selector:[raw.selector];
 if(domain==='contextual-action-check')return selectors.some(s=>s===selector||s==='check'||s==='skill-check'&&skills.includes(selector)||s==='attack-roll'&&selector==='attack');
 return selectors.includes(selector);
};
const expected=(raw,selector,domain,active)=>selectorMatches(raw,selector,domain)&&(raw.predicate??[]).every(p=>active.includes(domain==='initiative'?actualIni(p):p));
let contexts=0,nativeParity=0,nativeUnavailable=0;
const comparedSources=new Set();
for(const r of report.records){
 const original=sourceMap.get(r.id);assert.ok(original);
 assert.equal(r.source.archiveFingerprint,archive.documentFingerprints.get(r.id));
 assert.deepEqual(r.readiness,{runtimeBound:false,executable:false,verified:false});
 assert.equal(Object.hasOwn(r,'reviewId'),false);
 assert.deepEqual(r.occurrences.map(o=>o.id),(original.system.rules??[]).map((_,i)=>r.id+'/rule:'+i));
 for(const [i,o] of r.occurrences.entries()){
  assert.equal(o.rawFingerprint,digest(original.system.rules[i]));
  if(o.status==='source-disabled')assert.equal(original.system.rules[i].ignored,true);
  if(o.status==='blocked')assert.equal(o.handoffs.length,0);
 }
 if(r.status!=='complete-structured-handoff-candidate')continue;
 assert.deepEqual(r.blockers,[]);assert.deepEqual(r.dependencyIds,[]);
 assert.ok(r.acquisitionBlockers.includes('explicit-owner-and-slot-or-grant-review'));
 const activeRows=r.occurrences.filter(o=>o.status!=='source-disabled');
 assert.ok(activeRows.length);assert.ok(activeRows.every(o=>o.status==='shape-candidate'));
 const source=activeRows[0].handoffs[0].occurrence.source;
 const inventory=r.occurrences.map(({id,rawFingerprint})=>({id,rawFingerprint}));
 // Fixture only: intentionally manufacture a *test* review from each
 // structurally complete candidate. The artifact itself grants no authority.
 const root={source,revision:r.source.revision,fingerprint:r.source.fingerprint,reviewId:'fixture:batch:'+r.id,inventory,
  rows:r.occurrences.map(o=>({id:o.id,rawFingerprint:o.rawFingerprint,disposition:o.status==='source-disabled'?'disabled':'disjoint',evidence:'fixture-only arithmetic/context test',handoffs:o.handoffs}))};
 const owner='fixture:'+r.id,stamp={acquisition:{ownerId:owner,instanceId:'test-acquisition',documentId:r.id,kind:'intrinsic',activation:'active'},revision:r.source.revision,fingerprint:r.source.fingerprint};
 const scopes=new Set(activeRows.map(o=>o.scope));
 for(const domain of scopes){
  const selections=domain==='initiative'?['initiative']:domain==='derived-land-speed'?['land-speed']:['attack',...skills];
  const options=domain==='initiative'?iniOptions:domain==='contextual-action-check'?actionOptions:[];
  const variants=options.length?options.map(o=>[o]):[[]];
  for(const selector of selections)for(const active of variants){
   const scope={context:{actorId:owner,targetIds:[],source,actionId:domain,traits:{},options:active,facts:{},roll:{id:'fixture-roll',kind:'other',selector,subjectId:owner}},selectors:[selector],knownOptions:options,completeTraits:[]};
   const expectedRows=activeRows.filter(o=>o.scope===domain&&expected(original.system.rules[Number(o.id.split(':').at(-1))],selector,domain,active));
   const projected=projectReviewedRoll(scope,[stamp],[root],[],[]).projection;
   assert.deepEqual(projected.issues,[],r.name+' '+domain+' '+selector);
   const wanted=expectedRows.map(o=>{const raw=original.system.rules[Number(o.id.split(':').at(-1))];return [raw.type??'untyped',raw.value]}).sort();
   assert.deepEqual(projected.candidates.map(m=>[m.type,m.value]).sort(),wanted);
   const existing=[{source:'fixture:typed-bonus',type:'circumstance',value:3},{source:'fixture:typed-penalty',type:'circumstance',value:-1}];
   const result=reconcileOwnedStatistic({kind:'unmodified',total:10},existing,projected);
   assert.equal(result.ok,true);assert.equal(result.stacked.trace.length,existing.length+wanted.length);
   // Native parity only for scopes the existing production catalog already
   // executes. Missing native provider is reported, not treated as parity.
   if(catalogs.has(r.id)&&domain!=='derived-land-speed'){
    const f={id:'fixture-feat',name:r.name,sourceBook:r.publication.title,level:r.level,actions:'passive'};
    const actor={id:owner,feats:[f]};
    const native=domain==='initiative'?resolveInitiativeModifier(actor,10,existing,active[0].split(':')[1]):resolveContextualFeatCheck(actor,active[0].slice(7),selector,10,existing);
    if(native.issues.length||(!native.modifiers.length&&wanted.length)){nativeUnavailable++;}else{
     assert.equal(native.total,result.total,r.name+' '+domain+' '+selector);
     const applied=native.trace.filter(t=>t.modifier.source!=='fixture:typed-bonus'&&t.modifier.source!=='fixture:typed-penalty'&&t.modifier.applicable!==false);
     assert.deepEqual(applied.map(t=>[t.modifier.type,t.modifier.value]).sort(),wanted);
     nativeParity++;comparedSources.add(r.id);
    }
   }
   contexts++;
  }
  const first=selections[0],scope={context:{actorId:owner,targetIds:[],source,actionId:domain,traits:{},options:[],facts:{},roll:{id:'foreign',kind:'other',selector:first,subjectId:owner}},selectors:[first],knownOptions:options,completeTraits:[]};
  assert.deepEqual(projectReviewedRoll(scope,[{...stamp,acquisition:{...stamp.acquisition,ownerId:'foreign'}}],[root],[],[]).projection.candidates,[]);
  assert.ok(projectReviewedRoll(scope,[{...stamp,fingerprint:'0'.repeat(64)}],[root],[],[]).projection.issues.length);
 }
}
for(const id of ['feats:2kwXTUjYYhoAGySr','feats:Ux73dmoF8KnavyUD','feats:ARBIhYAREcytOIaL','feats:AjdmoGFoSIyx1mxd','feats:lwLcUHQMOqfaNND4'])assert.ok(candidates.some(r=>r.id===id),'Expected compatible source '+id);
for(const id of ['feats:1XuytsxHDUMgyVH1','feats:4M36jGbeSDfZFM38','feats:eSP2938INGUG9b3w','feats:AlhyF8LCW011w9kq'])assert.ok(report.records.some(r=>r.id===id&&r.status==='blocked'),'Sibling/dependency must block '+id);
assert.equal(passiveBindings({key:'FlatModifier',selector:'attack',value:1}).ok,false);
assert.equal(passiveBindings({key:'FlatModifier',selector:'initiative',predicate:['unknown'],value:1}).ok,false);
assert.equal(passiveBindings({key:'FlatModifier',selector:'land-speed',predicate:['unknown'],value:5}).ok,false);
assert.equal(passiveBindings({key:'FlatModifier',selector:'ac',value:1}).ok,false);
const exemplar=sourceMap.get('feats:2kwXTUjYYhoAGySr'),r=report.records.find(r=>r.id===exemplar.id);
const doc={id:r.id,type:'feat',name:r.name,file:exemplar.file,publication:r.publication,revision:report.revision,sourceFingerprint:r.source.fingerprint,archiveFingerprint:r.source.archiveFingerprint,occurrenceIds:r.occurrences.map(o=>o.id),dependencyIds:[]};
const row={id:r.occurrences[0].id,sourceId:r.id,index:0,key:'FlatModifier',raw:exemplar.system.rules[0],rawFingerprint:r.occurrences[0].rawFingerprint,stages:{translation:'translated-candidate'},reviewOperation:{status:'lowered-review'}};
assert.throws(()=>planPassiveRoot(exemplar,doc,[],[],report.revision),/Incomplete occurrence/);
assert.throws(()=>planPassiveRoot(exemplar,doc,[{...row,raw:{...row.raw,value:999}}],[],report.revision),/Stale rule/);
assert.throws(()=>planPassiveRoot(exemplar,{...doc,dependencyIds:['omitted']},[row],[],report.revision),/Incomplete dependency/);
assert.throws(()=>planPassiveRoot(exemplar,doc,[{...row,stages:{translation:'disabled'}}],[],report.revision),/Unjustified disabled/);
assert.ok(contexts>0);assert.ok(nativeParity>0);
console.log(JSON.stringify({fixtureContexts:contexts,nativeParityContexts:nativeParity,nativeProviderUnavailableContexts:nativeUnavailable,nativeComparedRoots:comparedSources.size,readinessPromotion:false}));
