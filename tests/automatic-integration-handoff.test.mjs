import assert from 'node:assert/strict';
import {compileArchive} from '../scripts/foundry-unified-compiler.mjs';
import {buildNativeHandoff} from '../scripts/foundry-native-handoff.mjs';
import {projectOwnedModifiers,reconcileOwnedStatistic,sourceOccurrenceId} from '../src/lib/rules/core/runtimeOwnership.ts';
import {projectOwnedRollOptions} from '../src/lib/rules/core/runtimeRollOptions.ts';
import {assessIntegrationRoot} from '../src/lib/rules/core/automaticIntegrationGate.ts';

// Synthetic interoperability fixture only: not a published feat or RAW evidence.
const revision='a'.repeat(40), id='feats:coordinator-fixture';
const meta={id,sourceId:'coordinator-fixture',name:'Coordinator Fixture',pack:'feats',type:'feat',parentId:null,priorityLevel:1,level:1,publication:{remaster:true},file:'fixture.json'};
const rules=[{key:'RollOption',option:'fixture-enabled',domain:'all',toggleable:true},
 {key:'FlatModifier',selector:['initiative','perception'],type:'circumstance',value:2,predicate:['fixture-enabled']}];
const archive={manifest:{revision,totals:{ruleElements:rules.length}},docs:new Map([[id,meta]]),collections:new Map([['pf2e.feats-srd','feats']]),nameIndex:new Map(),rules:[{meta,record:{...meta,system:{actionType:{value:'passive'},rules}}}],spellSources:[],spellEffectSources:[]};
const report=compileArchive(archive),doc=report.documents.find(d=>d.id===id);
assert.ok(doc);assert.equal(report.occurrences.length,2);
assert.equal(report.summary.verified,0);
const mapping={options:new Map([['fixture-enabled','native:fixture-enabled']]),selectors:new Map([['initiative',['initiative']],['perception',['initiative','perception']]]),rollSelector:'initiative',sourceDomain:'all',domainSelectors:['initiative']};
const handoffs=report.occurrences.map(row=>buildNativeHandoff(doc,row,revision,{...mapping,sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint}));
const [option,modifier]=handoffs;assert.equal(option.status,'native-shape-review');assert.equal(modifier.status,'native-shape-review');
// Explicit synthetic trusted acquisition. The compiler does NOT make this decision.
const acquisition={ownerId:'defender',instanceId:'fixture-acquisition',documentId:id,kind:'intrinsic',activation:'active'};
const ownedOption={...option,acquisition,ownership:'disjoint'};
const ownedModifier={...modifier,acquisition,ownership:'disjoint'};
const scope={context:{actorId:'origin',targetIds:['defender'],source:option.occurrence.source,actionId:'fixture',traits:{},facts:{},options:[],roll:{id:'fixture-roll',kind:'perception',selector:'initiative',subjectId:'defender',opposingId:'origin'}},selectors:['initiative','perception'],knownOptions:[],completeTraits:[]};
const toggle={ownerId:'defender',occurrenceId:sourceOccurrenceId(option.occurrence,acquisition),value:true};
const project=(toggleRows)=>projectOwnedRollOptions(scope,[ownedOption],['native:fixture-enabled'],toggleRows);
const enabled=project([toggle]);assert.deepEqual(enabled.issues,[]);
const applied=projectOwnedModifiers(enabled.scope,[ownedModifier]);assert.deepEqual(applied.issues,[]);assert.equal(applied.candidates.length,1);
const result=reconcileOwnedStatistic({kind:'unmodified',total:5},[{source:'native-circumstance',type:'circumstance',value:1}],applied);assert.equal(result.ok,true);assert.equal(result.total,7);
const disabled=project([{...toggle,value:false}]);assert.deepEqual(disabled.issues,[]);assert.equal(projectOwnedModifiers(disabled.scope,[ownedModifier]).candidates.length,0);
assert.ok(project([]).issues.length);assert.ok(projectOwnedModifiers(scope,[ownedModifier]).issues.length);
assert.equal(projectOwnedModifiers(enabled.scope,[{...ownedModifier,acquisition:{...acquisition,ownerId:'origin'}}]).candidates.length,0);
assert.ok(projectOwnedModifiers(enabled.scope,[ownedModifier,ownedModifier]).issues.length);
assert.ok(projectOwnedModifiers(enabled.scope,[{...ownedModifier,ownership:'unresolved'}]).issues.length);
assert.equal(reconcileOwnedStatistic({kind:'unknown'},[],applied).ok,false);
assert.equal(reconcileOwnedStatistic({kind:'baked',total:7,candidates:applied.candidates},[],applied).ok,false);
// Do not confuse this test with a production receipt or source-specific review.
const assessment=assessIntegrationRoot({source:option.occurrence.source,revision,inventoryComplete:false,occurrenceIds:report.occurrences.map(r=>r.id),blockers:[],occurrences:report.occurrences.map(r=>({id:r.id,source:option.occurrence.source,capabilities:[],blockers:[],compiled:true,bound:false,ownership:'unresolved',passingFixtures:[]}))},new Set());
assert.equal(assessment.eligibleForReview,false);assert.equal(report.summary.verified,0);
console.log('Compiler-to-native handoff: reviewed shapes, explicit toggle, scoped owner, stacking, stale/unknown safeguards, no coverage promotion passed.');
