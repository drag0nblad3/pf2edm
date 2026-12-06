import assert from 'node:assert/strict';
import type { ImportedFeat, CharacterSheet, CombatEncounterData } from '../src/types/pf2e';
import type { RuleSource } from '../src/lib/rules/core/contracts';
import { attachReviewedFeatSource, featSelectionKey, collectStampedFeatSources } from '../src/lib/rules/integration/persistedFeatSources';
import { applyReviewedChoices, collectReviewedChoices, type ReviewedChoiceDecision } from '../src/lib/rules/integration/reviewedChoiceSelections';
import { applyReviewedFeatGrantAcquisitions, collectReviewedFeatGrants, collectReviewedCharacterGrants } from '../src/lib/rules/integration/reviewedFeatGrants';
import { projectReviewedGrantInventory, type ReviewedGrantDocument, type ReviewedGrantTarget, type ReviewedGrantEdge, type ReviewedFeatCatalogFilter } from '../src/lib/rules/core/reviewedGrantInventory';
import { collectReviewedIntrinsicGrantSources, intrinsicSelectionKey, type ReviewedIntrinsicAcquisition } from '../src/lib/rules/integration/reviewedIntrinsicGrants';
import { resolveReviewedFeatCatalogChoice } from '../src/lib/rules/integration/reviewedCatalogChoices';
import { createRecommendedDraft,buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { computePathbuilderUpdateMerge } from '../src/lib/pathbuilderParser';
import { initializeCombatants } from '../src/lib/combatEngine';
const revision='fixture-revision',fingerprint='a'.repeat(64),rawFingerprint='b'.repeat(64);
const ids={root:'feats:root',second:'feats:second',left:'feats:left',right:'feats:right',shared:'feats:shared'};
const source=(id:string):RuleSource=>({id,kind:'feat',name:id,origin:'fixture@'+revision});
const target=(documentId:string):ReviewedGrantTarget=>({documentId,fingerprint,referenceId:'fixture:'+documentId,identity:'exact-id'});
const edge=(doc:string,index:number,destination:ReviewedGrantEdge['target'],minLevel=1):ReviewedGrantEdge=>({
 occurrenceId:doc+'/rule:'+index,rawFingerprint,minLevel,lifecycle:'derived-cascade-no-duplicates',target:destination});
const node=(id:string,edges:ReviewedGrantDocument['edges']=[],choices:ReviewedGrantDocument['choices']=[]):ReviewedGrantDocument=>({
 source:source(id),revision,fingerprint,reviewId:'synthetic fixture',inventoryComplete:true,edges,choices});
const choiceId=ids.root+'/rule:0';
const root=node(ids.root,[edge(ids.root,1,{choiceOccurrenceId:choiceId})],[{occurrenceId:choiceId,rawFingerprint,flag:'fixture-choice',
 alternatives:[{value:'left',target:target(ids.left)},{value:'right',target:target(ids.right)}]}]);
const catalog=[root,node(ids.second,[edge(ids.second,0,target(ids.shared))]),node(ids.left,[edge(ids.left,0,target(ids.shared),2)]),
 node(ids.right),node(ids.shared)];
const draft=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2));
const feat=(id:string):ImportedFeat=>({id:'fixture:'+id,name:id,category:'Class',level:1,summary:'synthetic',ruleStatus:'custom'});
const a=feat(ids.root),b=feat(ids.second);
const approval=(f:ImportedFeat,documentId:string,acquisitionId:string)=>({ownerId:draft.id,acquisitionId,documentId,revision,fingerprint,selectionKey:featSelectionKey(f)});
const approved=[approval(a,ids.root,'root-acquisition'),approval(b,ids.second,'second-acquisition')];
const decision:ReviewedChoiceDecision={...approved[0],occurrenceId:choiceId,rawFingerprint,value:'left'};
const sheet:CharacterSheet={...draft,feats:[attachReviewedFeatSource(a,approved[0].acquisitionId,approved[0]),attachReviewedFeatSource(b,approved[1].acquisitionId,approved[1])]};
assert.equal(collectReviewedFeatGrants(sheet,approved,[decision],catalog).issues[0].code,'unresolved-choice-selection');
const applied=applyReviewedChoices(sheet,approved,[decision]);assert.ok(applied.ok);
const selected={...sheet,feats:applied.feats};
const result=collectReviewedFeatGrants(selected,approved,[decision],catalog);
assert.deepEqual(result.issues,[]);
assert.deepEqual(result.grants.map(g=>g.acquisition.documentId),[ids.left,ids.shared]);
const shared=result.grants.find(g=>g.acquisition.documentId===ids.shared)!;
assert.equal(shared.paths.length,2);
const reloaded=JSON.parse(JSON.stringify(selected)) as CharacterSheet;
assert.deepEqual(collectReviewedFeatGrants(reloaded,approved,[decision],catalog),result);
const synced=computePathbuilderUpdateMerge(selected,{...sheet,id:'incoming',feats:[a,b]}).merged;
assert.deepEqual(collectReviewedFeatGrants(synced,approved,[decision],catalog),result);
const encounter={id:'grant-fixture',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
const actor=initializeCombatants([selected],encounter,[]).find(c=>c.side==='pc')!;
const live=collectReviewedFeatGrants(actor,approved,[decision],catalog);
assert.deepEqual(live.issues,[]);assert.equal(live.grants[0].acquisition.ownerId,actor.id);
assert.deepEqual(live.grants.find(g=>g.acquisition.documentId===ids.shared)?.paths,shared.paths);
const single={...selected,feats:[selected.feats[1]]};
const stillShared=collectReviewedFeatGrants(single,approved,[decision],catalog);
assert.equal(stillShared.grants.length,1);assert.equal(stillShared.grants[0].acquisition.instanceId,shared.acquisition.instanceId);
assert.equal(stillShared.grants[0].paths.length,1);
assert.deepEqual(collectReviewedFeatGrants({...single,feats:[]},approved,[decision],catalog).grants,[]);
const lower=collectReviewedFeatGrants({...selected,level:1},approved,[decision],catalog);
assert.equal(lower.grants.find(g=>g.acquisition.documentId===ids.shared)?.paths.length,1);
const switched={...decision,value:'right'};
const switchedChoice=applyReviewedChoices(selected,approved,[switched]);assert.ok(switchedChoice.ok);
const changed=collectReviewedFeatGrants({...selected,feats:switchedChoice.feats},approved,[switched],catalog);
assert.deepEqual(changed.grants.map(g=>g.acquisition.documentId),[ids.right,ids.shared]);
assert.equal(changed.grants.find(g=>g.acquisition.documentId===ids.shared)?.acquisition.instanceId,shared.acquisition.instanceId);
assert.equal(collectReviewedFeatGrants(selected,approved,[switched],catalog).issues[0].code,'unresolved-choice-selection');
assert.equal(collectReviewedFeatGrants({...selected,id:'other'},approved,[decision],catalog).issues[0].code,'stale-feat-source');
assert.equal(applyReviewedChoices(sheet,approved,[decision,decision]).ok,false);
assert.equal(applyReviewedChoices({...sheet,feats:[]},approved,[decision]).ok,false);
const changedLink={...selected.feats[0],sourceLink:{...selected.feats[0].sourceLink!,choices:[{...decision,value:'right'}]}};
assert.equal(collectReviewedFeatGrants({...selected,feats:[changedLink,selected.feats[1]]},approved,[decision],catalog).issues[0].code,'unresolved-choice-selection');
const badValue={...decision,value:'unknown'};
const badApplied=applyReviewedChoices(sheet,approved,[badValue]);assert.ok(badApplied.ok);
assert.equal(collectReviewedFeatGrants({...sheet,feats:badApplied.feats},approved,[badValue],catalog).issues[0].code,'invalid-grant-choice-value');
const staleCatalog=catalog.map(n=>n.source.id===ids.left?{...n,fingerprint:'c'.repeat(64)}:n);
assert.equal(collectReviewedFeatGrants(selected,approved,[decision],staleCatalog).issues[0].code,'stale-grant-target');
const cycleCatalog=catalog.map(n=>n.source.id===ids.shared?{...n,edges:[edge(ids.shared,0,target(ids.left))]}:n);
assert.ok(collectReviewedFeatGrants(selected,approved,[decision],cycleCatalog).issues.some(i=>i.code==='grant-cycle'));
assert.equal(collectReviewedFeatGrants(selected,approved,[decision],catalog.filter(n=>n.source.id!==ids.shared)).grants.length,0);
const duplicate=catalog.map(n=>n.source.id===ids.second?{...n,edges:[...n.edges,edge(ids.second,1,target(ids.shared))]}:n);
assert.equal(collectReviewedFeatGrants(selected,approved,[decision],duplicate).issues[0].code,'duplicate-grant-target');
const inputs=collectStampedFeatSources(selected,approved),choices=collectReviewedChoices(selected,approved,[decision]);
assert.equal(projectReviewedGrantInventory(selected.id,2,inputs.sources,choices.choices.map(c=>({...c,ownerId:'other'})),catalog).issues[0].code,'incomplete-grant-choices');
assert.deepEqual(projectReviewedGrantInventory(selected.id,2,[...inputs.sources].reverse(),choices.choices,[...catalog].reverse()),result);
console.log('Reviewed choice persistence and native grant ownership: actual sheet sync, encounter identity, shared paths, level gates, selection change, stale evidence, cycles and removal passed.');

// The CI acquisition suite also runs the focused conditional and recursive
// preselection cases. Keep independent assertions in their own bounded file.
import './foundry-compat-acquisition.test';

// An atomic acquisition transaction uses the actual native builder sheet
// and exact reviewed selection keys. It must not publish unvalidated hints.
const unlinked:CharacterSheet={...draft,feats:[a,b]};
const original=JSON.stringify(unlinked);
const missingChoice=applyReviewedFeatGrantAcquisitions(unlinked,approved,[],catalog);
assert.equal(missingChoice.ok,false);
assert.equal(JSON.stringify(unlinked),original);
const invalidChoiceTx=applyReviewedFeatGrantAcquisitions(unlinked,approved,[badValue],catalog);
assert.equal(invalidChoiceTx.ok,false);
assert.equal(JSON.stringify(unlinked),original);
const validTx=applyReviewedFeatGrantAcquisitions(unlinked,approved,[decision],catalog);
assert.ok(validTx.ok);
assert.deepEqual(validTx.inventory,result);
assert.deepEqual(validTx.sheet.feats,selected.feats);
assert.equal(JSON.stringify(unlinked),original);
const savedTx=JSON.parse(JSON.stringify(validTx.sheet)) as CharacterSheet;
assert.deepEqual(collectReviewedFeatGrants(savedTx,approved,[decision],catalog),validTx.inventory);
const invalidRetrain=applyReviewedFeatGrantAcquisitions(validTx.sheet,approved,[badValue],catalog);
assert.equal(invalidRetrain.ok,false);
assert.equal(JSON.stringify(validTx.sheet),JSON.stringify(savedTx));
const retrained=applyReviewedFeatGrantAcquisitions(validTx.sheet,approved,[switched],catalog);
assert.ok(retrained.ok);
assert.deepEqual(retrained.inventory,changed);
const retrainedActor=initializeCombatants([retrained.sheet],encounter,[]).find(c=>c.side==='pc')!;
assert.deepEqual(collectReviewedFeatGrants(retrainedActor,approved,[switched],catalog).grants.map(g=>g.acquisition.documentId),[ids.right,ids.shared]);
// A removed native selection must not carry its approval or its descendants.
const removed={...retrained.sheet,feats:[retrained.sheet.feats[1]]};
assert.equal(applyReviewedFeatGrantAcquisitions(removed,approved,[],catalog).ok,false);
const removedTx=applyReviewedFeatGrantAcquisitions(removed,[approved[1]],[],catalog);
assert.ok(removedTx.ok);
assert.equal(removedTx.inventory.grants.length,1);
assert.equal(removedTx.inventory.grants[0].acquisition.documentId,ids.shared);
assert.equal(removedTx.inventory.grants[0].paths.length,1);
const staleCycle=applyReviewedFeatGrantAcquisitions(validTx.sheet,approved,[decision],cycleCatalog);
assert.equal(staleCycle.ok,false);
assert.equal(JSON.stringify(validTx.sheet),JSON.stringify(savedTx));
console.log('Atomic reviewed grant acquisition and retraining: no partial hints or orphan grant paths');

// A reviewed exact-ID cohort uses real compact feat metadata from the pinned
// archive. The grant documents below are synthetic; they do NOT certify
// the mechanics of any published feat.
const pinned='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const fleet='feats:Ux73dmoF8KnavyUD',paragon='feats:m7KjpkAAh9PptJsY',assurance='feats:W6Gl9ePmItfDHji0';
const query:ReviewedFeatCatalogFilter={kind:'reviewed-feat-cohort',revision:pinned,candidates:[{target:target(paragon)},{target:target(fleet)},{target:target(assurance)}],
 categories:['general'],allTraits:['general'],rarities:['common'],maxLevel:'actor-level'};
const choicesAt=(level:number,filter=query)=>resolveReviewedFeatCatalogChoice(filter,level,pinned,choiceId);
assert.deepEqual(choicesAt(1).issues,[]);
assert.deepEqual(choicesAt(1).alternatives.map(c=>c.value),[fleet]);
assert.deepEqual(choicesAt(3).alternatives.map(c=>c.value),[paragon,fleet]);
assert.deepEqual(choicesAt(3,{...query,candidates:[...query.candidates].reverse()}),choicesAt(3));
assert.deepEqual(choicesAt(1,{...query,categories:['skill'],anyTraits:['fortune'],excludedTraits:['ancestry']}).alternatives.map(c=>c.value),[assurance]);
assert.deepEqual(choicesAt(1,{...query,excludedTraits:['general']}),{alternatives:[],issues:[]});
assert.equal(choicesAt(1,{...query,revision:'stale'}).issues[0].code,'stale-catalog-choice');
assert.equal(choicesAt(1,{...query,candidates:[...query.candidates,{target:target(fleet)}]}).issues[0].code,'unsupported-catalog-filter');
assert.equal(choicesAt(1,{...query,candidates:[{target:target('feats:NotInTheArchive')}]}).issues[0].code,'unresolved-catalog-candidate');
assert.equal(choicesAt(1,{...query,candidates:[{target:{...target(fleet),identity:'reviewed-name'}}]}).issues[0].code,'unsupported-catalog-filter');
assert.equal(choicesAt(1,{...query,filter:['item:trait:general']} as unknown as ReviewedFeatCatalogFilter).issues[0].code,'unsupported-catalog-filter');
const catalogChoiceRoot={...node(ids.root,[edge(ids.root,1,{choiceOccurrenceId:choiceId})],[{
 occurrenceId:choiceId,rawFingerprint,flag:'fixture-general-feat',catalogFilter:query
}]),revision:pinned};
const queryCatalog=[catalogChoiceRoot,...[fleet,paragon,assurance].map(id=>({...node(id),revision:pinned}))];
const queryApproval={...approved[0],revision:pinned};
const queryDecision:ReviewedChoiceDecision={...queryApproval,occurrenceId:choiceId,rawFingerprint,value:fleet};
const querySheet={...draft,level:1,feats:[a]};
const queryTx=applyReviewedFeatGrantAcquisitions(querySheet,[queryApproval],[queryDecision],queryCatalog);
assert.ok(queryTx.ok);
assert.deepEqual(queryTx.inventory.grants.map(g=>g.acquisition.documentId),[fleet]);
const ineligible=applyReviewedFeatGrantAcquisitions(querySheet,[queryApproval],[{...queryDecision,value:paragon}],queryCatalog);
assert.equal(ineligible.ok,false);
const upper=applyReviewedFeatGrantAcquisitions({...querySheet,level:3},[queryApproval],[{...queryDecision,value:paragon}],queryCatalog);
assert.ok(upper.ok);
assert.deepEqual(upper.inventory.grants.map(g=>g.acquisition.documentId),[paragon]);
const downlevel=collectReviewedFeatGrants({...upper.sheet,level:1},[queryApproval],[{...queryDecision,value:paragon}],queryCatalog);
assert.deepEqual(downlevel.grants,[]);
assert.ok(downlevel.issues.some(i=>i.code==='invalid-grant-choice-value'));
const queryInputs=collectStampedFeatSources(queryTx.sheet,[queryApproval]);
const querySelections=collectReviewedChoices(queryTx.sheet,[queryApproval],[queryDecision]);
assert.ok(projectReviewedGrantInventory(querySheet.id,1,queryInputs.sources,querySelections.choices,queryCatalog).issues.some(i=>i.code==='unbound-catalog-choice'));
console.log('Exact-ID local feat cohort filters: pinned metadata, level, traits, categories, stale and unsupported queries');

// Fixed class, ancestry and heritage roots use independently reviewed exact
// IDs and the actual native builder options. Synthetic graph edges only:
// the native mechanics of the named roots are neither replaced nor certified.
const intrinsicSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),ancestryName:'Human',heritageName:'Versatile Human'});
const classId='classes:8zn3cD6GSmoo1LW4',ancestryId='ancestries:IiG7DgeLWYrSNXuX',heritageId='heritages:hFBwsVcSnNCJoimo';
const fixedReview=(slot:ReviewedIntrinsicAcquisition['slot'],documentId:string):ReviewedIntrinsicAcquisition=>({
 ownerId:intrinsicSheet.id,slot,documentId,revision:pinned,fingerprint,selectionKey:intrinsicSelectionKey(intrinsicSheet,slot)
});
const fixed=[fixedReview('class',classId),fixedReview('ancestry',ancestryId),fixedReview('heritage',heritageId)];
const rootsFixed=collectReviewedIntrinsicGrantSources(intrinsicSheet,intrinsicSheet,fixed);
assert.deepEqual(rootsFixed.issues,[]);
assert.deepEqual(rootsFixed.sources.map(s=>s.acquisition.documentId).sort(),[ancestryId,classId,heritageId].sort());
const classFeature='class-features:Fixture',ancestryFeature='ancestry-features:Fixture',actionId='actions:Fixture';
const fixedNode=(id:string,kind:RuleSource['kind'],edges:ReviewedGrantDocument['edges']=[]):ReviewedGrantDocument=>({
 ...node(id,edges),source:{...source(id),kind},revision:pinned
});
const fixedCatalog=[
 fixedNode(classId,'class',[edge(classId,0,target(classFeature),2)]),
 fixedNode(ancestryId,'ancestry',[edge(ancestryId,0,target(ancestryFeature))]),
 fixedNode(heritageId,'ancestry',[edge(heritageId,0,target(ids.shared))]),
 fixedNode(classFeature,'class',[edge(classFeature,0,target(ids.shared))]),
 fixedNode(ancestryFeature,'ancestry',[edge(ancestryFeature,0,target(actionId))]),
 fixedNode(actionId,'basic'),fixedNode(ids.shared,'feat')
];
const fixedProjection=collectReviewedCharacterGrants(intrinsicSheet,intrinsicSheet,[],[],fixed,fixedCatalog);
assert.deepEqual(fixedProjection.issues,[]);
assert.deepEqual(fixedProjection.grants.map(g=>g.acquisition.documentId).sort(),[classFeature,ancestryFeature,actionId,ids.shared].sort());
assert.equal(fixedProjection.grants.find(g=>g.acquisition.documentId===ids.shared)?.paths.length,2);
const down={...intrinsicSheet,level:1};
const fixedLower=collectReviewedCharacterGrants(down,down,[],[],fixed,fixedCatalog);
assert.deepEqual(fixedLower.issues,[]);
assert.equal(fixedLower.grants.find(g=>g.acquisition.documentId===ids.shared)?.paths.length,1);
assert.ok(!fixedLower.grants.some(g=>g.acquisition.documentId===classFeature));
assert.equal(fixedLower.grants.find(g=>g.acquisition.documentId===ids.shared)?.acquisition.instanceId,fixedProjection.grants.find(g=>g.acquisition.documentId===ids.shared)?.acquisition.instanceId);
const fixedReload=JSON.parse(JSON.stringify(intrinsicSheet)) as CharacterSheet;
assert.deepEqual(collectReviewedCharacterGrants(fixedReload,fixedReload,[],[],fixed,fixedCatalog),fixedProjection);
const fixedActor=initializeCombatants([intrinsicSheet],encounter,[]).find(c=>c.side==='pc')!;
const actorProjection=collectReviewedCharacterGrants(intrinsicSheet,fixedActor,[],[],fixed,fixedCatalog);
assert.deepEqual(actorProjection.issues,[]);
assert.deepEqual(actorProjection.grants.map(g=>g.acquisition.documentId),fixedProjection.grants.map(g=>g.acquisition.documentId));
assert.ok(actorProjection.grants.every(g=>g.acquisition.ownerId===fixedActor.id));
assert.ok(collectReviewedCharacterGrants(intrinsicSheet,{...fixedActor,level:3},[],[],fixed,fixedCatalog).issues.some(i=>i.code==='invalid-intrinsic-owner'));
assert.ok(collectReviewedCharacterGrants(intrinsicSheet,{...fixedActor,sourceCharacterId:'another'},[],[],fixed,fixedCatalog).issues.some(i=>i.code==='invalid-intrinsic-owner'));
assert.ok(collectReviewedIntrinsicGrantSources(intrinsicSheet,intrinsicSheet,[...fixed,fixed[0]]).issues.some(i=>i.code==='invalid-intrinsic-review'));
const wrongHeritage={...intrinsicSheet,heritage:'Ambitious Human'};
assert.ok(collectReviewedCharacterGrants(wrongHeritage,wrongHeritage,[],[],fixed,fixedCatalog).issues.some(i=>i.code==='stale-intrinsic-selection'));
assert.ok(collectReviewedIntrinsicGrantSources(intrinsicSheet,intrinsicSheet,[{...fixed[2],documentId:'heritages:qiYOFL32pzWFJcDG'}]).issues.some(i=>i.code==='stale-intrinsic-selection'));
assert.deepEqual(collectReviewedCharacterGrants(intrinsicSheet,intrinsicSheet,[],[],[],fixedCatalog).grants,[]);
console.log('Fixed intrinsic selection ownership: native builder, exact sources, level/reload and encounter identity');

import './foundry-compat-intrinsic-choices.test';

import './foundry-compat-owned-choices.test';

import './foundry-compat-progression.test';

import './foundry-compat-grant-deletions.test';

import './foundry-compat-grant-manifest.test';

import './foundry-compat-suppression.test';

import './foundry-compat-combined-manifest.test';

import './foundry-compat-owned-root-manifest.test';
