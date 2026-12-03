import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildNativeHandoff} from '../scripts/foundry-native-handoff.mjs';
import {projectReviewedRoll,shadowReviewedStatistic} from '../src/lib/rules/core/reviewedRollProjection.ts';
import {projectOwnedModifiers,reconcileOwnedStatistic} from '../src/lib/rules/core/runtimeOwnership.ts';
import {attachReviewedFeatSource,collectPersistedFeatSources,reconcileFeatSourceLinks,featSelectionKey,collectStampedFeatSources} from '../src/lib/rules/integration/persistedFeatSources.ts';
import {resolveInitiativeModifier} from '../src/lib/rules/imports/runtimeModifiers.ts';

// Exact published source, shadow parity only. The acquisition decision and
// unmodified initiative baseline are explicit controlled fixture inputs, not
// a new character builder integration or a production replacement.
const reportPath=process.argv[2];assert.ok(reportPath,'Supply full unified compiler report');
const report=JSON.parse(readFileSync(reportPath,'utf8'));
const catalog=JSON.parse(readFileSync(new URL('../src/data/compendium/runtime-feat-rules.json',import.meta.url),'utf8'));
const id='feats:2kwXTUjYYhoAGySr';
const source=catalog.records.find(x=>x.id===id);
assert.ok(source);assert.equal(source.name,'Incredible Initiative');
assert.equal(source.publication.license,'ORC');assert.equal(source.publication.remaster,true);
assert.equal(source.system.rules.length,1);
const doc=report.documents.find(d=>d.id===id),rows=report.occurrences.filter(r=>r.sourceId===id);
assert.ok(doc);assert.equal(doc.revision,catalog.revision);assert.equal(doc.file,source.file);
assert.equal(rows.length,1);assert.deepEqual(doc.occurrenceIds,[id+'/rule:0']);
assert.deepEqual(rows[0].raw,source.system.rules[0]);
assert.equal(doc.stages.verified,false);
assert.equal(doc.dependencyIds.length,0);
const binding={sourceFingerprint:doc.sourceFingerprint,rawFingerprint:rows[0].rawFingerprint,options:new Map(),selectors:new Map([['initiative',['initiative']]]),rollSelector:'initiative'};
const handoff=buildNativeHandoff(doc,rows[0],catalog.revision,binding);
assert.equal(handoff.status,'native-shape-review');
const plain={id:'initiative-fixture',name:source.name,category:'General',level:1,slot:'general-1',actions:'passive',sourceBook:source.publication.title,ruleStatus:'manual',summary:'Initiative parity fixture'};
const approved={documentId:id,revision:catalog.revision,fingerprint:doc.sourceFingerprint,ownerId:'pc',acquisitionId:'fixture-acquisition',selectionKey:featSelectionKey(plain)};
const feat=attachReviewedFeatSource(plain,'fixture-acquisition',approved);
const actor={id:'pc',feats:[feat]};
const restored=JSON.parse(JSON.stringify(actor));
const inventory=collectPersistedFeatSources(restored,[approved]);
assert.deepEqual(inventory.issues,[]);assert.equal(inventory.sources.length,1);
assert.equal(inventory.sources[0].documentId,id);
const row={...handoff,acquisition:inventory.sources[0],ownership:'disjoint'};
// Disjoint refers to a shadow evaluation with the legacy contribution excluded.
// The production route is still native; there is no reviewed live replacement.
const context={context:{actorId:'pc',targetIds:[],source:handoff.occurrence.source,actionId:'initiative',traits:{},options:[],facts:{},roll:{id:'initiative-fixture-roll',kind:'other',selector:'initiative',subjectId:'pc'}},selectors:['initiative'],knownOptions:[],completeTraits:[]};
const shadow=projectOwnedModifiers(context,[row]);assert.deepEqual(shadow.issues,[]);assert.equal(shadow.candidates.length,1);
for(const statistic of ['perception','stealth'])for(const baseline of [0,5,12])for(const circumstance of [0,1,2,3,-1]){
 const existing=[{source:'fixture:circumstance',type:'circumstance',value:circumstance},{source:'fixture:status',type:'status',value:1}];
 const native=resolveInitiativeModifier(restored,baseline,existing,statistic);
 assert.deepEqual(native.issues,[]);
 const result=reconcileOwnedStatistic({kind:'unmodified',total:baseline},existing,shadow);
 assert.equal(result.ok,true);assert.equal(result.total,native.total);
}
// Exercise the actual complete-root adapter as well as the lower-level
// projection. The reviewed production disposition remains native-owned;
// a separate disjoint shadow inventory is only used to compare alternatives.
const stamped=collectStampedFeatSources(restored,[approved]);
assert.deepEqual(stamped.issues,[]);
const occurrence={id:rows[0].id,rawFingerprint:rows[0].rawFingerprint};
const root={source:handoff.occurrence.source,revision:catalog.revision,fingerprint:doc.sourceFingerprint,reviewId:'fixture:initiative-native-parity',inventory:[occurrence],
 rows:[{...occurrence,disposition:'native-owned',evidence:'Existing audited initiative provider remains exclusive',handoffs:[]}]};
const retained=projectReviewedRoll(context,stamped.sources,[root],[],[]);
assert.deepEqual(retained.projection.issues,[]);
assert.equal(retained.projection.candidates.length,0);
assert.equal(retained.nativeOwnedOccurrenceIds.length,1);
const alternate={...root,reviewId:'fixture:initiative-alternate-only',rows:[{...occurrence,disposition:'disjoint',evidence:'Separate shadow evaluation excludes native feat provider',handoffs:[handoff]}]};
const projected=projectReviewedRoll(context,stamped.sources,[alternate],[],[]);
assert.deepEqual(projected.projection.issues,[]);
assert.deepEqual(projected.projection.candidates,shadow.candidates);
for(const statistic of ['perception','stealth'])for(const baseline of [0,5,12])for(const circumstance of [0,1,2,3,-1]){
 const existing=[{source:'fixture:circumstance',type:'circumstance',value:circumstance},{source:'fixture:status',type:'status',value:1}];
 const native=resolveInitiativeModifier(restored,baseline,existing,statistic);
 const completeNative=native.trace.map(t=>t.modifier);
 const observed=shadowReviewedStatistic({kind:'unmodified',total:baseline},completeNative,native.total,retained);
 assert.equal(observed.matchesNative,true);assert.equal(observed.shadow.ok,true);assert.equal(observed.shadow.total,native.total);
 const separate=reconcileOwnedStatistic({kind:'unmodified',total:baseline},existing,projected.projection);
 assert.equal(separate.ok,true);assert.equal(separate.total,native.total);
}
assert.ok(projectReviewedRoll(context,stamped.sources,[{...root,rows:[]}],[],[]).projection.issues.length);
assert.ok(projectReviewedRoll(context,stamped.sources,[{...root,fingerprint:'0'.repeat(64)}],[],[]).projection.issues.length);
assert.ok(projectReviewedRoll(context,stamped.sources,[{...root,rows:[{...root.rows[0],handoffs:[handoff]}]}],[],[]).projection.issues.length);
assert.equal(reconcileOwnedStatistic({kind:'unknown'},[],shadow).ok,false);
assert.equal(reconcileOwnedStatistic({kind:'baked',total:7,candidates:shadow.candidates},[],shadow).ok,false);
assert.equal(projectOwnedModifiers({...context,context:{...context.context,roll:{...context.context.roll,subjectId:'foreign'}}},[row]).candidates.length,0);
assert.deepEqual(collectPersistedFeatSources({id:'pc',feats:[]},[approved]).sources,[]);
assert.ok(collectPersistedFeatSources({id:'foreign',feats:[feat]},[approved]).issues.length);
assert.equal(collectPersistedFeatSources({id:'encounter-pc',sourceCharacterId:'pc',feats:[feat]},[approved]).sources[0].ownerId,'encounter-pc');
assert.deepEqual(collectPersistedFeatSources({id:'pc',feats:[plain]},[approved]).sources,[]);
assert.ok(collectPersistedFeatSources(restored,[{...approved,fingerprint:'0'.repeat(64)}]).issues.length);
assert.ok(collectPersistedFeatSources({id:'pc',feats:[feat,feat]},[approved]).issues.length);
assert.equal(reconcileFeatSourceLinks([feat],[{...plain,slot:'different'}],[approved],'pc')[0].sourceLink,undefined);
assert.equal(reconcileFeatSourceLinks([feat],[plain],[approved],'pc')[0].sourceLink.acquisitionId,'fixture-acquisition');
assert.equal(doc.stages.runtimeBound,false);assert.equal(doc.stages.executable,false);assert.equal(doc.stages.verified,false);
console.log('Published source shadow trial: Incredible Initiative, 30 native parity cases through both direct and complete-root adapters, exclusive native ownership, exact persisted link, stale/duplicate/removed/wrong-owner guards; no live activation.');
