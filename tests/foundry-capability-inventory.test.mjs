import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadArchive,catalogSources} from '../scripts/foundry-content-automation.mjs';
import {actorDatabaseOptions,buildActorDatabases} from '../scripts/build-actor-mechanics.mjs';
import {buildDatabases,packs,fullPacks,committedPacks,sourceDatabaseOptions} from '../scripts/build-source-databases.mjs';
import {checkSupplementFields,validateCompactLink} from '../scripts/foundry-source-supplement-join.mjs';
import {projectCompactFeat} from '../scripts/foundry-compact-feat-projection.mjs';
import {createHash} from 'node:crypto';
import {joinSourceDatabases} from '../scripts/foundry-source-database-join.mjs';
import {readChoiceQueryCensus} from '../scripts/foundry-choice-root-review.mjs';
import {buildCapabilityInventory} from '../scripts/foundry-capability-inventory.mjs';
import {buildNativeHandoff} from '../scripts/foundry-native-handoff.mjs';
import {compileArchive,compilerDelta} from '../scripts/foundry-unified-compiler.mjs';
export const revision='a'.repeat(40);
export const flat={key:'FlatModifier',selector:'initiative',type:'circumstance',value:2};
export const grant={key:'GrantItem',uuid:'Compendium.pf2e.feats-srd.Item.target'};
export const fixture=(rules=[flat,grant],targetName='Target')=>{
 const meta=(id,name)=>({id:'feats:'+id,sourceId:id,name,pack:'feats',type:'feat',parentId:null,priorityLevel:1,level:1,publication:{remaster:true},file:id+'.json'});
 const owner=meta('owner','Owner'),target=meta('target',targetName);
 const record={...owner,system:{actionType:{value:'passive'},rules}};
 const archive={manifest:{revision,totals:{ruleElements:rules.length}},docs:new Map([[owner.id,owner],[target.id,target]]),collections:new Map([['pf2e.feats-srd','feats']]),nameIndex:new Map([[JSON.stringify(['feats',targetName]),[target]]]),rules:[{meta:owner,record}],spellSources:[],spellEffectSources:[]};
 return archive;
};

test('compiler census preserves unknown nested fields and disabled combinations',()=>{
 const r=compileArchive(fixture([{...flat,label:'Label',hideIfDisabled:true,unknown:[{x:1},{x:'two'}]},{key:'Unknown',ignored:true}]));
 const i=r.capabilityInventory;
 assert.equal(i.occurrences,2);
 const f=i.families[0];
 assert.equal(f.mappingStatus,'partial-review');
 assert.equal(f.fields.find(p=>p.path[0]==='label').disposition,'mechanical-review');
 assert.equal(f.fields.find(p=>p.path[0]==='hideIfDisabled').disposition,'presentation-review');
 const nested=f.fields.find(p=>JSON.stringify(p.path)==='["unknown",null,"x"]');
 assert.deepEqual(nested.types,['number','string']);assert.equal(nested.occurrences,1);assert.equal(nested.disposition,'unmapped');
 assert.equal(i.families[1].disabled,1);assert.equal(i.families[1].mappingStatus,'unmapped');
 assert.deepEqual(compilerDelta(r,r).capabilityInventory,i);
 assert.equal(r.summary.runtimeBound,0);
});
test('root blockers deduplicate embedded siblings and distinguish single observed blockers',()=>{
 const doc=(id,parentId,blockers)=>({id,parentId,low:true,occurrenceIds:[],blockers});
 const docs=[doc('root',null,['one']),doc('child','root',['one','two']),doc('other',null,['one'])];
 const r=buildCapabilityInventory(docs,[]);
 assert.equal(r.blockedRoots,2);
 assert.deepEqual(r.rootBlockers[0],{reason:'one',roots:2,lowRoots:2,singleObservedBlockerRoots:1,singleObservedBlockerLowRoots:1});
 assert.equal(r.rootBlockers[1].singleObservedBlockerRoots,0);
 assert.throws(()=>buildCapabilityInventory([doc('a','b',[]),doc('b','a',[])],[]),/Cyclic/);
 assert.deepEqual(r,buildCapabilityInventory([...docs].reverse(),[]));
});

test('compiler-shape blocker ranking is separate from legacy native translation gaps',()=>{
 const r=compileArchive(fixture([flat,{key:'RollOption',option:'test',domain:'all'},
  {key:'DamageDice',selector:'damage',diceNumber:1,dieSize:'d6'},{key:'UnmappedFamily',ignored:true}]));
 const s=r.capabilityInventory.reviewShapes;
 assert.deepEqual(s.occurrenceCounts,{disabled:1,loweredReview:3,blockedReview:0,malformed:0,noReviewAdapter:0});
 assert.equal(s.activeRoots,1);assert.equal(s.allActiveRowsLoweredRoots,1);assert.equal(s.allActiveRowsLoweredLowRoots,1);
 assert.equal(s.blockedRoots,0);assert.deepEqual(s.blockers,[]);
 assert.ok(r.capabilityInventory.rootBlockers.length>0);assert.equal(r.summary.runtimeBound,0);
 const cases=[
  ['r',null,true,[['FlatModifier','blocked',['bad','bad']]]],
  ['r/item:a','r',false,[['FlatModifier','blocked',['bad']]]],
  ['s',null,false,[['FlatModifier','blocked',['bad']],['RollOption','blocked',['bad']]]],
  ['t',null,true,[['Unknown',null,[]]]],
  ['u',null,true,[['Unknown',null,[]]]],
  ['v',null,true,[['<malformed>',null,[]]]],
  ['w',null,true,[['FlatModifier','blocked',[]]]]
 ];
 const docs=cases.map(([id,parentId,low,rows])=>({id,parentId,low,occurrenceIds:rows.map((_,i)=>id+'/rule:'+i),blockers:['native-unverified']}));
 const rows=cases.flatMap(([id,parent,low,rs])=>rs.map(([key,status,issues],i)=>({id:id+'/rule:'+i,sourceId:id,key,raw:{key},
  syntax:key==='<malformed>'?{code:'malformed-rule'}:{},stages:{translation:id==='u'?'disabled':'blocked'},
  reviewOperation:status?{status,issues}:null})));
 const x=buildCapabilityInventory(docs,rows).reviewShapes;
 assert.deepEqual(x.occurrenceCounts,{disabled:1,loweredReview:0,blockedReview:5,malformed:1,noReviewAdapter:1});
 assert.equal(x.activeRoots,5);assert.equal(x.blockedRoots,5);assert.equal(x.blockedLowRoots,4);
 assert.deepEqual(x.blockers.find(b=>b.key==='FlatModifier'&&b.reason==='bad'),{key:'FlatModifier',reason:'bad',occurrences:3,roots:2,lowRoots:1,singleShapeIssueRoots:1,singleShapeIssueLowRoots:1});
 assert.equal(x.blockers.find(b=>b.key==='RollOption').singleShapeIssueRoots,0);
 assert.equal(x.blockers.find(b=>b.reason==='no-review-adapter').singleShapeIssueLowRoots,1);
 assert.equal(x.blockers.find(b=>b.reason==='malformed-rule').occurrences,1);
 assert.equal(x.blockers.find(b=>b.reason==='blocked-review-unspecified').occurrences,1);
 assert.deepEqual(x,buildCapabilityInventory([...docs].reverse(),[...rows].reverse()).reviewShapes);
});

test('combat family review IR preserves alternatives and blocks unsafe combinations',()=>{
 const rules=[
  {key:'AdjustModifier',selectors:['attack','skill-check'],slug:'penalty',mode:'add',value:1},
  {key:'AdjustModifier',selector:'attack',slug:'penalty',mode:'override',suppress:true},
  {key:'AdjustDegreeOfSuccess',selector:'saving-throw',affects:'target',adjustment:{all:'one-degree-better',failure:'to-success'}},
  {key:'RollTwice',selector:['saving-throw'],keep:'higher',removeAfterRoll:false},
  {key:'SubstituteRoll',selector:'check',value:15,effectType:'fortune',required:true}
 ];
 const r=compileArchive(fixture(rules));
 for(const row of r.occurrences){
  assert.equal(row.reviewOperation.status,'lowered-review',JSON.stringify(row.reviewOperation));
  assert.deepEqual(row.stages,{translation:'blocked',runtimeBound:false,executable:false,verified:false});
 }
 assert.deepEqual(r.occurrences[2].reviewOperation.operation.fields.adjustment,rules[2].adjustment);
 const blocked=compileArchive(fixture([
  {...rules[0],selector:'attack'}, {...rules[0],maxApplications:1},
  {...rules[2],adjustment:{typo:'to-success'}},{...rules[3],removeAfterRoll:true},
  {...rules[4],value:21},{...rules[4],removeAfterRoll:['test']},
  {...rules[0],predicate:[{not:{unknown:'option'}}]}
 ]));
 assert.ok(blocked.occurrences.every(row=>row.reviewOperation.status==='blocked'));
});

test('source database joins require exact archive fingerprints and nested owner paths',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'foundry-join-'));
 try{
  const child={id:'feats:owner/item:child',sourceId:'child',parentId:'feats:owner',pack:'feats',system:{rules:[flat]}};
  const root={id:'feats:owner',sourceId:'owner',parentId:null,pack:'feats',system:{},items:[child]};
  const archive={integrityVerified:true,manifest:{revision,packs:[{pack:'feats',rootDocuments:1,documents:2}]},docs:new Map([[root.id,root],[child.id,child]]),
   documentFingerprints:new Map([root,child].map(r=>[r.id,createHash('sha256').update(JSON.stringify(r)).digest('hex')]))};
  const loc={file:'feats-001.json',count:1,firstId:root.id,lastId:root.id};
  const write=(name,x)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(x));
  write('index.json',{revision,databases:{feats:{count:1,files:[loc]}}});
  const shard={revision,pack:'feats',records:{[root.id]:root}};
  write(loc.file,shard);
  const joined=joinSourceDatabases(archive,dir,{expectedPacks:['feats','spells']});
  assert.equal(joined.summary.rootCount,1);assert.equal(joined.summary.documentCount,2);
  assert.deepEqual(joined.summary.missingGeneratedPacks,['spells']);
  assert.deepEqual(joined.joins.get(child.id).itemPath,['child']);
  assert.equal(joined.joins.get(child.id).rootId,root.id);
  assert.throws(()=>joinSourceDatabases({...archive,integrityVerified:false},dir),/verified archive/);
  write('index.json',{revision,databases:{feats:{count:1,files:[{...loc,lastId:'bad'}]}}});
  assert.throws(()=>joinSourceDatabases(archive,dir),/boundaries/);
  write('index.json',{revision,databases:{feats:{count:1,files:[loc]}}});
  const corrupt=structuredClone(shard);corrupt.records[root.id].items[0].system.rules[0].value=999;
  write(loc.file,corrupt);
  assert.throws(()=>joinSourceDatabases(archive,dir),/fingerprint/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('full pinned archive coverage and deterministic incremental publication',{skip:process.env.FOUNDRY_FULL_ARCHIVE!=='1'},()=>{
 const root=fileURLToPath(new URL('../',import.meta.url));
 const archive=loadArchive(path.join(root,'data/pf2e-source'));
 const report=compileArchive(archive,{archiveRoot:path.join(root,'data/pf2e-source'),sourceSupplementDirectory:path.join(root,'src/data/compendium'),sourceDatabaseDirectory:path.join(root,'src/data/compendium/source-databases'),catalogs:catalogSources(path.join(root,'src/data/compendium'),archive.manifest.revision)});
 assert.equal(report.summary.documents,archive.manifest.totals.documents);
 assert.equal(report.progressionReview.reduce((n,d)=>n+d.progression.length,0),report.dependencies.filter(e=>e.kind==='progression').length);
 assert.equal(Object.values(report.summary.suppressionReferenceScope).reduce((n,v)=>n+v,0),report.dependencies.filter(e=>e.kind==='suppressed-feature').length);
 assert.ok(report.itemReview.some(d=>d.id==='spell-effects:GnWkI3T3LYRlm3X8'&&d.status==='runic-root-shape-review'));
 assert.equal(report.progressionReview.filter(d=>d.kind==='class').length,[...archive.docs.values()].filter(d=>!d.parentId&&d.type==='class').length);
 assert.ok(report.progressionReview.filter(d=>d.kind==='class').every(d=>d.classBase.status==='structured-base-review'));
 assert.equal(report.summary.occurrences,archive.manifest.totals.ruleElements);
 assert.equal(report.capabilityInventory.occurrences,report.summary.occurrences);
 const shapes=report.capabilityInventory.reviewShapes;
 assert.equal(Object.values(shapes.occurrenceCounts).reduce((n,v)=>n+v,0),report.summary.occurrences);
 assert.equal(shapes.occurrenceCounts.loweredReview,Object.values(report.summary.reviewOperationCounts).reduce((n,v)=>n+v.lowered,0));
 assert.equal(shapes.activeRoots,shapes.allActiveRowsLoweredRoots+shapes.blockedRoots);
 assert.ok(shapes.blockers.every(b=>b.singleShapeIssueLowRoots<=b.lowRoots&&b.lowRoots<=b.roots&&b.roots<=b.occurrences));
 assert.equal(report.documents.filter(d=>d.sourceDatabase).length,report.sourceDatabaseSummary.documentCount);
 assert.equal(report.documents.filter(d=>d.sourceSupplement).length,report.sourceSupplementSummary.counts.reduce((n,c)=>n+c.records,0));
 assert.equal(report.capabilityInventory.families.reduce((n,f)=>n+f.occurrences,0),report.summary.occurrences);
 assert.ok(report.capabilityInventory.families.every(f=>f.combinations.reduce((n,c)=>n+c.occurrences,0)===f.occurrences));
 const queries=readChoiceQueryCensus(archive,report.documents,report.occurrences,path.join(root,'data/pf2e-source'));
 assert.equal(queries.status,'query-census-review');assert.equal(Object.values(queries.counts).reduce((a,b)=>a+b,0),report.occurrences.filter(x=>x.key==='ChoiceSet').length);
 console.log(JSON.stringify({choiceQueryCensus:queries.counts,blockers:queries.blockers.slice(0,15),reviewShapes:{...shapes,blockers:shapes.blockers.slice(0,15)}}));
 assert.equal(report.summary.verified,0);
 assert.equal(new Set(report.occurrences.map(x=>x.id)).size,report.occurrences.length);
 assert.equal(report.definitions.some(x=>x.stages.executable),false);
 assert.deepEqual(compilerDelta(report,report).affected,[]);
 console.log(JSON.stringify({summary:report.summary,sourceDatabaseSummary:report.sourceDatabaseSummary,sourceSupplementSummary:report.sourceSupplementSummary,capabilityCensus:report.capabilityInventory.families.map(({key,occurrences,mappingStatus})=>({key,occurrences,mappingStatus})),rootBlockers:report.capabilityInventory.rootBlockers.slice(0,15),mutationPriorities:report.mutationReview.families.slice(0,15),capabilityImpact:report.dependencyAnalysis.capabilityImpact,graphCounts:{cycles:report.dependencyAnalysis.potentialDependencyCycles.length,choiceConsumers:report.dependencyAnalysis.localChoiceConsumers.length,optionCycles:report.dependencyAnalysis.localOptionCycles.length},priorities:report.priorities.slice(0,10)},null,2));
});



test('supplement field evidence rejects missing rules and altered values',()=>{
 const source={id:'feats:owner',name:'Owner',type:'feat',system:{rules:[flat],level:{value:1}}};
 assert.doesNotThrow(()=>checkSupplementFields(source,{name:'Owner',system:{rules:[flat]}},'feat'));
 assert.throws(()=>checkSupplementFields(source,{name:'Owner',system:{}},'feat'),/rule inventory/);
 assert.throws(()=>checkSupplementFields(source,{name:'Owner',system:{rules:[{...flat,value:9}]}},'feat'),/field mismatch/);
});
test('compact links require unique exact full display projection, not a name candidate',()=>{
 const source={id:'feats:owner',name:'Owner',type:'feat',publication:{title:'Book',remaster:true},system:{publication:{title:'Book',remaster:true},rules:[flat]}};
 const display={owner:projectCompactFeat(source)},links={matches:{owner:source.id}};
 const byId=new Map([[source.id,source]]),byName=new Map([['owner',[source]]]);
 assert.equal(validateCompactLink('feats','owner',source.id,display,links,byId,byName).key,'owner');
 assert.throws(()=>validateCompactLink('feats','owner',source.id,{owner:{...display.owner,l:8}},links,byId,byName),/projection/);
 assert.throws(()=>validateCompactLink('feats','owner',source.id,display,links,byId,new Map([['owner',[source,{...source,id:'feats:duplicate'}]]])),/ambiguity/);
});

test('committed database generation and explicit offline full scope differ',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'foundry-db-scope-')),root=path.join(temp,'repo');
 fs.mkdirSync(root);
 try{
  assert.deepEqual(packs,committedPacks);
  assert.deepEqual(fullPacks.filter(p=>!packs.includes(p)).sort(),['equipment','feats','spells']);
  assert.equal(committedPacks.length,24);
  const defaultOutput=sourceDatabaseOptions([],root);
  assert.equal(defaultOutput.full,false);
  assert.equal(defaultOutput.output,path.join(root,'src/data/compendium/source-databases'));
  assert.throws(()=>sourceDatabaseOptions(['--full'],root),/together/);
  assert.throws(()=>sourceDatabaseOptions(['--full','--out',path.join(root,'src/raw')],root),/outside/);
  const archive=path.join(root,'archive');fs.mkdirSync(archive);
  fs.writeFileSync(path.join(archive,'manifest.json'),JSON.stringify({revision,packs:fullPacks.map(pack=>({pack,rootDocuments:0,source:{count:0,files:[]}}))}));
  assert.deepEqual(Object.keys(buildDatabases(archive,defaultOutput.output)),committedPacks);
  buildDatabases(archive,defaultOutput.output,{check:true});
  assert.throws(()=>sourceDatabaseOptions(['--full','--out',path.join(root,'docs/review')],root),/outside/);
  assert.throws(()=>sourceDatabaseOptions(['--full','--out',temp],root),/outside/);
  const alias=path.join(temp,'alias');fs.symlinkSync(root,alias,'dir');
  assert.throws(()=>sourceDatabaseOptions(['--full','--out',path.join(alias,'review')],root),/outside/);
  const offline=sourceDatabaseOptions(['--full','--out',path.join(temp,'review')],root);
  assert.deepEqual(Object.keys(buildDatabases(archive,offline.output,offline)),fullPacks);
  buildDatabases(archive,offline.output,{full:true,check:true});
  assert.throws(()=>buildDatabases(archive,defaultOutput.output,{full:true,check:true}),/Stale database/);
  const indexPath=path.join(offline.output,'index.json');
  fs.writeFileSync(indexPath,'preserve me');
  assert.throws(()=>buildDatabases(archive,offline.output,offline),/Unexpected stale source database/);
  assert.equal(fs.readFileSync(indexPath,'utf8'),'preserve me');
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

test('embedded rules use root cohort eligibility and canonical candidate phases',()=>{
 const documents=[{id:'r',parentId:null,low:false,occurrenceIds:[],blockers:[]},{id:'c',parentId:'r',low:true,occurrenceIds:['c/rule:0'],blockers:[]}];
 const i=buildCapabilityInventory(documents,[{id:'c/rule:0',sourceId:'c',key:'FastHealing',raw:{key:'FastHealing',value:5},stages:{translation:'blocked'}}]);
 assert.equal(i.families[0].lowRoots,0);assert.equal(i.families[0].phaseCandidate,'turn-start');
});

test('roll option explicit suboption inventory, predicate scope and mapped outputs',()=>{
 const raw={key:'RollOption',option:'stance',toggleable:true,domain:'all',selection:'guard',suboptions:[
  {label:'Guard',value:'guard',predicate:['known']},{label:'Ready',value:'ready',predicate:[{not:'blocked'}]}]};
 const r=compileArchive(fixture([raw])),row=r.occurrences[0],doc=r.documents.find(d=>d.id===row.sourceId);
 assert.equal(row.reviewOperation.status,'lowered-review',JSON.stringify(row.reviewOperation));
 assert.deepEqual(row.reviewOperation.operation.requiredOptions,['blocked','known']);
 const options=new Map([['stance','native:stance'],['stance:guard','native:stance:guard'],['stance:ready','native:stance:ready'],['known','native:known'],['blocked','native:blocked']]);
 const binding={sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,sourceDomain:'all',domainSelectors:['initiative'],options};
 const out=buildNativeHandoff(doc,row,revision,binding);
 assert.equal(out.status,'native-shape-review');
 assert.deepEqual(out.completeOutputs,['native:stance','native:stance:guard','native:stance:ready']);
 assert.deepEqual(out.suboptions[0].predicate,{all:[{option:'native:known'}]});
 assert.equal(out.sourceSelectionHint,'guard');assert.equal(Object.hasOwn(out,'selected'),false);
 const missing=new Map(options);missing.delete('stance:ready');
 assert.equal(buildNativeHandoff(doc,row,revision,{...binding,options:missing}).code,'unmapped-suboption-output');
 const bad=compileArchive(fixture([{...raw,suboptions:[raw.suboptions[0],raw.suboptions[0]]},{...raw,selection:'unknown'},{...raw,suboptions:{config:'something'}},{...raw,suboptions:[{...raw.suboptions[0],predicate:null}]}]));
 assert.ok(bad.occurrences.every(x=>x.reviewOperation.status==='blocked'));
});
test('flat modifier bounds and provenance are review-only',()=>{
 const r=compileArchive(fixture([{...flat,min:1,max:4,fromEquipment:false},{...flat,min:4,max:1},{...flat,force:true}]));
 assert.equal(r.occurrences[0].reviewOperation.status,'lowered-review');
 assert.ok(r.occurrences[0].reviewOperation.capabilityNeeds.includes('modifier-clamping'));
 assert.ok(r.occurrences[0].reviewOperation.capabilityNeeds.includes('equipment-stat-provenance'));
 assert.ok(r.occurrences.slice(1).every(x=>x.reviewOperation.status==='blocked'));
 const row=r.occurrences[0],doc=r.documents.find(d=>d.id===row.sourceId);
 assert.equal(buildNativeHandoff(doc,row,revision,{sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,options:new Map()}).code,'modifier-fields');
});

test('secondary suboption predicates participate in conservative dependency cycles',()=>{
 const r=compileArchive(fixture([
  {key:'RollOption',option:'stance',toggleable:true,suboptions:[{label:'Guard',value:'guard',predicate:['ready']}]},
  {key:'RollOption',option:'ready',predicate:['stance:guard']},
  {...flat,predicate:['stance:guard']}
 ]));
 const graph=r.dependencyAnalysis;
 const guard=graph.localOptionConsumers.find(c=>c.consumerId==='feats:owner/rule:1'&&c.option==='stance:guard');
 assert.deepEqual(guard.producerIds,['feats:owner/rule:0']);
 assert.ok(graph.localOptionCycles.some(c=>c.options.includes('stance:guard')&&c.options.includes('ready')));
 const unknown=compileArchive(fixture([{key:'RollOption',option:'stance',toggleable:true,suboptions:{config:'unknown'}},{...flat,predicate:['stance:guard']}]));
 assert.equal(unknown.dependencyAnalysis.localOptionConsumers.find(c=>c.option==='stance:guard').status,'external-context-required');
});
test('field concept candidates never alias unknown nested fields or certify a combination',()=>{
 const r=compileArchive(fixture([{...flat,min:1,unknown:2},{...flat,ignored:true},{key:'Aura',radius:10,effects:[{uuid:grant.uuid,events:['enter']}]}]));
 const fields=r.capabilityInventory.families.find(f=>f.key==='FlatModifier').fields;
 const value=fields.find(f=>JSON.stringify(f.path)==='["value"]');
 assert.deepEqual(value.conceptCandidates.map(c=>c.id),['modifier.typed-stacking','effect.check-modifier']);
 assert.equal(value.occurrences,2);assert.equal(value.disabled,1);
 assert.deepEqual(fields.find(f=>f.path[0]==='unknown').conceptCandidates,[]);
 const events=r.capabilityInventory.families.find(f=>f.key==='Aura').fields.find(f=>JSON.stringify(f.path)==='["effects",null,"events"]');
 assert.ok(events.conceptCandidates.some(c=>c.id==='effect.duration'));
 assert.equal(r.summary.verified,0);
});

test('actor review export is explicit and separate from client refresh',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'foundry-actor-scope-')),root=path.join(temp,'repo');
 fs.mkdirSync(root);
 try{
  assert.throws(()=>actorDatabaseOptions([],root),/explicit --out/);
  assert.throws(()=>actorDatabaseOptions(['--out',path.join(root,'src/data/compendium/actor-mechanics')],root),/outside/);
  const archive=path.join(root,'archive'),review=path.join(temp,'review');
  fs.mkdirSync(archive);
  const packs=['bestiary-ability-glossary-srd','bestiary-family-ability-glossary','bestiary-effects'];
  fs.writeFileSync(path.join(archive,'manifest.json'),JSON.stringify({revision,packs:packs.map(pack=>({pack,rootDocuments:0,source:{count:0,files:[]}}))}));
  const opts=actorDatabaseOptions(['--out',review],root);
  assert.deepEqual(buildActorDatabases(archive,opts.output).totals,{actors:0,embedded:0,glossaryRecords:0});
  buildActorDatabases(archive,opts.output,{check:true});
  fs.writeFileSync(path.join(review,'unrelated.json'),'{}');
  fs.writeFileSync(path.join(review,'index.json'),'preserve actor index');
  assert.throws(()=>buildActorDatabases(archive,opts.output),/Unexpected stale actor database/);
  assert.equal(fs.existsSync(path.join(review,'unrelated.json')),true);
  assert.equal(fs.readFileSync(path.join(review,'index.json'),'utf8'),'preserve actor index');
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
test('field mapping rejects inherited keys',()=>{
 const raw=JSON.parse('{"key":"FlatModifier","selector":"initiative","value":2,"constructor":1,"__proto__":1}');
 const r=compileArchive(fixture([raw]));
 const fields=r.capabilityInventory.families[0].fields;
 assert.deepEqual(fields.find(f=>f.path[0]==='constructor').conceptCandidates,[]);
 assert.deepEqual(fields.find(f=>f.path[0]==='__proto__').conceptCandidates,[]);
});

