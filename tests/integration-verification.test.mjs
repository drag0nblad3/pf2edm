import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildIntegrationCoverage as build} from '../scripts/integration-verification.mjs';
const revision='fixture',commit='checkout';
const records=[
 {id:'class:a',type:'class',level:null,system:{rules:[{key:'GrantItem',uuid:'x'}]}},
 {id:'class:b',type:'class',level:null,system:{rules:[{key:'GrantItem',uuid:'x'}]}},
 {id:'feat:f',type:'feat',level:1,system:{rules:[{key:'FlatModifier'},{key:'RollOption',ignored:true}]}},
 {id:'npc:n',type:'npc',level:5,system:{rules:[]}},
 {id:'npc:n/item:s',type:'action',parentId:'npc:n',level:null,system:{rules:[{key:'GrantItem',uuid:'x'}]}},
 {id:'spell:s',type:'spell',level:3,system:{rules:[]}},
 {id:'equipment:q',type:'equipment',level:6,system:{rules:[]}},
 {id:'ancestry:a',type:'ancestry',level:null,system:{rules:[]}}
];
const rows=records.flatMap(r=>r.system.rules.map((raw,index)=>({id:r.id+'/rule:'+index,sourceId:r.id,index,key:raw.key,status:raw.ignored?'disabled':raw.key==='GrantItem'?'reference-review':'blocked',reason:raw.key==='GrantItem'?'grant-lifecycle':'dynamic-value'})));
const grants=rows.filter(r=>r.key==='GrantItem').map(r=>({id:r.id,sourceId:r.sourceId,status:'exact-source',targetId:'feat:f'}));
const fixture=()=>({archive:{manifest:{revision,totals:{ruleElements:rows.length}},docs:new Map(records.map(r=>[r.id,r])),roots:records.filter(r=>!r.parentId),rules:records.map(record=>({record}))},automation:{revision,rows:structuredClone(rows),grants:structuredClone(grants)},spells:{revision,spells:[{id:'spell:s',low:true,rows:[{rank:3,blockers:['range']},{rank:4,blockers:['higher-rank']}]}]},effects:{revision,effects:[]}});
const run=(f=fixture(),evidence=null)=>build(f.archive,f.automation,f.spells,f.effects,{commit,evidence});
const byId=(r,id)=>r.rows.find(x=>x.id===id);
const gap=(r,id)=>r.capabilityGaps.find(x=>x.capability===id);
const full=id=>({id,compiled:['compiler output'],runtimeBound:['registered provider'],executable:['transaction receipt'],mechanicallyVerified:['passing run'],rawReview:'pinned review',positiveTest:'positive fixture',negativeTest:'negative fixture'});
const ledger=(entries=[],rules=[],handlers=[])=>({schemaVersion:1,revision,commit,entries,rules,handlers});

test('unique root closure, embedded inheritance, and low-level ranking',()=>{
 const r=run();
 assert.equal(r.totals.archiveRoots,7);
 assert.equal(r.totals.archiveDocuments,8);
 assert.equal(gap(r,'FlatModifier:dynamic-value').affectedEntries,4);
 assert.equal(gap(r,'FlatModifier:dynamic-value').lowAffectedEntries,4);
 assert.equal(gap(r,'FlatModifier:dynamic-value').soleObservedTechnicalGap,1);
 assert.equal(byId(r,'npc:n').dependencyCount,2);
 assert.equal(byId(r,'equipment:q').low,false);
 assert.equal(byId(r,'ancestry:a').low,true);
 assert.ok(!gap(r,'spell:higher-rank'));
 assert.equal(r.families.find(f=>f.family==='RollOption').disabled,1);
 assert.equal(r.families.find(f=>f.family==='RollOption').stages.imported,0);
 assert.ok(r.rows.every(x=>x.stage==='imported'));
});
test('candidates and catalog presence are not runtime evidence',()=>{
 const f=fixture();const row=f.automation.rows.find(r=>r.key==='FlatModifier');
 row.status='candidate';row.catalogOccurrencePresent=true;
 const r=run(f);
 assert.equal(byId(r,'feat:f').stage,'imported');
 assert.equal(r.ruleRows.find(x=>x.id===row.id).stage,'imported');
 assert.ok(r.findings.some(x=>x.code==='catalog-presence-not-binding'));
});
test('explicit evidence is cumulative and dependencies cap the whole entry',()=>{
 const id='feat:f',rule=id+'/rule:0';
 let r=run(fixture(),ledger([full(id),full('class:a')],[full(rule),full('class:a/rule:0')]));
 assert.equal(byId(r,id).stage,'mechanicallyVerified');
 assert.equal(byId(r,'class:a').stage,'mechanicallyVerified');
 r=run(fixture(),ledger([full('class:a')],[full('class:a/rule:0')]));
 assert.equal(byId(r,'class:a').stage,'imported');
 r=run(fixture(),ledger([full(id)],[]));
 assert.equal(byId(r,id).stage,'imported');
 assert.ok(r.findings.some(x=>x.code==='partial-entry-evidence'));
 assert.throws(()=>run(fixture(),{...ledger(),commit:'other'}),/Stale/);
 assert.throws(()=>run(fixture(),ledger([{id,executable:['receipt']}],[])),/Noncontiguous/);
 assert.throws(()=>run(fixture(),ledger([{...full(id),rawReview:''}],[full(rule)])),/RAW review/);
});
test('omitted, unknown, and incorrectly disabled rules do not vanish',()=>{
 const f=fixture();
 f.automation.rows=f.automation.rows.filter(r=>r.id!=='feat:f/rule:0');
 f.automation.rows.push({id:'fake/rule:0',sourceId:'fake',index:0,key:'FlatModifier',status:'candidate'});
 f.automation.rows.find(r=>r.id==='feat:f/rule:1').status='candidate';
 const r=run(f);
 for(const code of ['missing-or-mismatched-rule','unknown-compiler-occurrence','silent-ignore-or-disabled-activation'])assert.ok(r.findings.some(x=>x.code===code));
 assert.ok(gap(r,'compiler:missing-occurrence'));
});
test('cycles and unresolved exact/name references block transitive roots',()=>{
 const f=fixture();
 f.automation.grants[0].targetId='class:b';
 f.automation.grants[1].targetId='class:a';
 f.automation.grants[2].status='name-review';
 const r=run(f);
 assert.equal(gap(r,'reference:cycle-or-reaches-cycle').affectedEntries,2);
 assert.equal(gap(r,'reference:name-review').affectedEntries,1);
 assert.equal(byId(r,'class:a').dependencyCount,1);
});
test('conflicting active handlers fail closed; retired audited handler does not',()=>{
 const h={id:'native',sourceId:'feat:f',owner:'actor',mechanic:'save',scope:'fear',implementation:'legacy',active:true};
 const a={...h,id:'automatic',implementation:'compiler'};
 const e=ledger([full('feat:f')],[full('feat:f/rule:0')],[h,a]);
 let r=run(fixture(),e);
 assert.equal(byId(r,'feat:f').stage,'compiled');
 assert.ok(r.findings.some(x=>x.code==='duplicate-active-handler'));
 r=run(fixture(),{...e,handlers:[{...h,active:false},a]});
 assert.equal(byId(r,'feat:f').stage,'mechanicallyVerified');
});
test('complete effect draft compiles exact members only, not the whole entry',()=>{
 const f=fixture();f.effects.effects=[{id:'feat:f',draft:{},rows:[{id:'feat:f/rule:0',status:'candidate'}]}];
 const r=run(f);
 assert.equal(r.ruleRows.find(x=>x.id==='feat:f/rule:0').stage,'compiled');
 assert.equal(byId(r,'feat:f').stage,'imported');
 assert.equal(r.totals.structuredEffectMembersCompiled,1);
});
test('stable output order and source identity validation',()=>{
 const f=fixture(),baseline=run(f);
 f.automation.rows.reverse();f.automation.grants.reverse();f.archive.roots.reverse();
 assert.deepEqual(run(f),baseline);
 f.automation.rows.push(f.automation.rows[0]);
 assert.throws(()=>run(f),/Duplicate/);
});

test('scoped native evidence never promotes a complete entry; source and rank identity are mandatory',()=>{
 const f=fixture(),id='feat:f',rule=id+'/rule:0';
 f.archive.docs=new Map(f.archive.docs);
 f.archive.docs.set(id,{...f.archive.docs.get(id),file:'feat.json'});
 const partial={id:rule,compiled:['catalog'],runtimeBound:['provider'],executable:['native check trace']};
 const check={id,scope:'native-statistic',test:'native.test.ts',sourceFile:'feat.json',ruleIds:[rule]};
 const e={...ledger([],[partial]),scopedChecks:[check]};
 const r=run(f,e);
 assert.equal(r.ruleRows.find(x=>x.id===rule).stage,'executable');
 assert.equal(byId(r,id).stage,'imported');
 assert.equal(r.scopedEvidence.summary[0].entries,1);
 assert.equal(r.scopedEvidence.summary[0].lowEntries,1);
 assert.throws(()=>run(f,{...e,scopedChecks:[check,check]}),/duplicate scoped/);
 assert.throws(()=>run(f,{...e,scopedChecks:[{...check,sourceFile:'other.json'}]}),/Invalid or duplicate scoped/);
 assert.throws(()=>run(f,{...e,rules:[]}),/Scoped rule evidence/);
 assert.throws(()=>run(f,{...e,scopedChecks:[{...check,ruleIds:['class:a/rule:0']}]}),/Scoped rule evidence/);
 assert.throws(()=>run(f,{...e,scopedChecks:[{...check,variants:[3,3]}]}),/Invalid scoped variants/);
});

test('embedded scopes inherit root priority, and a runtime observation blocks full ownership claims',()=>{
 const f=fixture(),id='npc:n/item:s',rule=id+'/rule:0';
 f.archive.docs=new Map(f.archive.docs);
 f.archive.docs.set(id,{...f.archive.docs.get(id),file:'monster.json'});
 const e={...ledger([full(id)],[full(rule)]),scopedChecks:[{id,scope:'monster-save',test:'native.test.ts',sourceFile:'monster.json',ruleIds:[rule]}],observations:[{code:'foreign-source',scope:'monster-save',test:'native.test.ts',detail:'Copied source accepted',ruleIds:[rule]}]};
 const r=run(f,e);
 assert.equal(r.scopedEvidence.summary[0].lowRootEntries,1);
 assert.equal(r.scopedEvidence.checks[0].rootId,'npc:n');
 assert.equal(r.scopedEvidence.observations[0].affectedOccurrences,1);
 assert.equal(r.ruleRows.find(x=>x.id===rule).stage,'executable');
 assert.equal(r.families.find(x=>x.family==='GrantItem').lowStages.mechanicallyVerified,0);
 assert.ok(r.findings.some(x=>x.code==='contradictory-verification-evidence'&&x.id===rule));
 const repeated=run(f,{...e,observations:[...e.observations,{...e.observations[0],code:'foreign-source-reload'}]});
 assert.equal(repeated.families.find(x=>x.family==='GrantItem').lowStages.mechanicallyVerified,0);
 assert.equal(gap(r,'ownership:foreign-source').lowAffectedEntries,1);
 assert.ok(r.findings.some(x=>x.code==='scoped-runtime-gap'&&x.id===rule));
 assert.throws(()=>run(f,{...e,observations:[{...e.observations[0],ruleIds:['feat:f/rule:0']}]}),/Invalid scoped observation/);
});

test('low-level family counts use owning root level and exclude disabled occurrences from readiness',()=>{
 const r=run();
 const grant=r.families.find(f=>f.family==='GrantItem');
 assert.equal(grant.lowOccurrences,3);
 assert.equal(grant.lowOwningRoots,3);
 assert.equal(grant.lowStages.imported,3);
 const disabled=r.families.find(f=>f.family==='RollOption');
 assert.equal(disabled.lowOccurrences,1);
 assert.equal(disabled.lowDisabled,1);
 assert.equal(disabled.lowStages.imported,0);
 const embedded=r.ruleRows.find(x=>x.id==='npc:n/item:s/rule:0');
 assert.equal(embedded.rootId,'npc:n');assert.equal(embedded.low,true);
});
test('blocked action ranks are distinct from successful mechanical slices and cannot overlap',()=>{
 const f=fixture(),id='spell:s';
 f.archive.docs=new Map(f.archive.docs);
 f.archive.docs.set(id,{...f.archive.docs.get(id),file:'spell.json'});
 const check={id,scope:'direct-save',test:'cast.test.ts',sourceFile:'spell.json',variants:[3]};
 const blocker={...check,reason:'unsupported-route',variants:[4]};
 const e={...ledger(),scopedChecks:[check],blockedScopes:[blocker]};
 const r=run(f,e);
 assert.equal(r.scopedEvidence.blockedScopes[0].reason,'unsupported-route');
 assert.equal(byId(r,id).stage,'imported');
 assert.ok(byId(r,id).technicalBlockers.includes('route:unsupported-route'));
 assert.throws(()=>run(f,{...e,blockedScopes:[{...blocker,variants:[3]}]}),/Conflicting scope evidence/);
 assert.throws(()=>run(f,{...e,blockedScopes:[{...blocker,sourceFile:'wrong.json'}]}),/Invalid blocked scope/);
 assert.throws(()=>run(f,{...e,blockedScopes:[{...blocker,variants:[]}]}),/Invalid blocked scope/);
});


test('scoped evidence cannot certify disabled, omitted or mismatched occurrences',()=>{
 const id='feat:f',active=id+'/rule:0',disabled=id+'/rule:1';
 function scenario(ruleId){
  const f=fixture();
  f.archive.docs=new Map(f.archive.docs);
  f.archive.docs.set(id,{...f.archive.docs.get(id),file:'feat.json'});
  const e={...ledger([],[full(ruleId)]),scopedChecks:[
   {id,scope:'native-check',test:'native.test.ts',sourceFile:'feat.json',ruleIds:[ruleId]}
  ]};
  return {f,e};
 }
 const good=scenario(active);
 assert.equal(run(good.f,good.e).scopedEvidence.checks.length,1);
 const off=scenario(disabled);
 assert.throws(()=>run(off.f,off.e),/Scoped rule evidence/);
 const missing=scenario(active);
 missing.f.automation.rows=missing.f.automation.rows.filter(r=>r.id!==active);
 assert.throws(()=>run(missing.f,missing.e),/Scoped rule evidence/);
 for(const change of [{index:99},{key:'RollOption'},{status:'disabled'}]){
  const bad=scenario(active);
  Object.assign(bad.f.automation.rows.find(r=>r.id===active),change);
  assert.throws(()=>run(bad.f,bad.e),/Scoped rule evidence/);
 }
});


test('non-ranked blocked route is visible without fabricating a spell rank',()=>{
 const f=fixture(),id='feat:f';
 f.archive.docs=new Map(f.archive.docs);
 f.archive.docs.set(id,{...f.archive.docs.get(id),file:'feat.json'});
 const base={id,scope:'longbow-strike',test:'strike.test.ts',sourceFile:'feat.json'};
 const blocked={...base,reason:'unsupported-trait-spelling'};
 const e={...ledger([full(id)],[full(id+'/rule:0')]),blockedScopes:[blocked]};
 const r=run(f,e);
 assert.equal(byId(r,id).stage,'compiled');
 assert.deepEqual(r.scopedEvidence.blockedScopes,[blocked]);
 assert.ok(byId(r,id).technicalBlockers.includes('route:unsupported-trait-spelling'));
 assert.throws(()=>run(f,{...e,scopedChecks:[base]}),/Conflicting scope evidence/);
 assert.throws(()=>run(f,{...e,scopedChecks:[{...base,variants:[1]}]}),/Conflicting scope evidence/);
 assert.throws(()=>run(f,{...e,blockedScopes:[{...blocked,variants:[]}]}),/Invalid blocked scope/);
});
