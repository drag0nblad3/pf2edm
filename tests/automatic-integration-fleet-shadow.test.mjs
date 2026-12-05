import {archiveHeritageLandSpeed} from '../src/data/characterBuilder/ancestryArchive';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {buildGeneralFeatSourceReview} from '../scripts/foundry-general-feat-source-review.mjs';
import {buildNativeHandoff} from '../scripts/foundry-native-handoff.mjs';
import {BUILDER_ANCESTRIES,buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {applyReviewedFeatAcquisitions,collectStampedFeatSources,featSelectionKey} from '../src/lib/rules/integration/persistedFeatSources';
import {projectReviewedRoll} from '../src/lib/rules/core/reviewedRollProjection';
import {reconcileOwnedStatistic} from '../src/lib/rules/core/runtimeOwnership';
import {initializeEncounterWithExploration} from '../src/lib/combatEngine';
import {planReviewedDerivedSpeed} from '../src/lib/rules/integration/reviewedDerivedSpeed';
import catalog from '../src/data/compendium/runtime-feat-rules.json';
import {buildReviewedPilotCharacter} from '../src/lib/rules/integration/reviewedPilotCharacter';
import {FLEET_PILOT_SOURCE,FLEET_PILOT_ROOT,INITIATIVE_PILOT_ROOT} from '../src/lib/rules/integration/reviewedGeneralPilotRegistry';
import {exactGeneralFeat} from '../src/lib/generalFeatSlots';

const report=JSON.parse(readFileSync(process.argv[2],'utf8'));
const rootDir=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const archive=loadArchive(rootDir);
const compact=JSON.parse(readFileSync(new URL('../src/data/compendium/feats.json',import.meta.url),'utf8'));
const review=buildGeneralFeatSourceReview(rootDir,archive,report,compact);
const id='feats:Ux73dmoF8KnavyUD';
const record=review.records.find(r=>r.source.documentId===id);
assert.ok(record);assert.equal(record.name,'Fleet');assert.equal(record.level,1);
assert.equal(record.publication.title,'Pathfinder Player Core');assert.equal(record.publication.remaster,true);
assert.equal(record.ordinaryGeneralShape,true);assert.equal(record.actionType,'passive');
assert.equal(record.printing.ownMatch,true);assert.deepEqual(record.printing.matchingIds,[id]);
assert.deepEqual(record.dependencyIds,[]);assert.deepEqual(record.occurrenceIds,[id+'/rule:0']);
const doc=report.documents.find(x=>x.id===id),rows=report.occurrences.filter(x=>x.sourceId===id);
assert.ok(doc);assert.equal(rows.length,1);
assert.equal(doc.sourceFingerprint,record.source.fingerprint);assert.equal(doc.revision,review.revision);
assert.equal(doc.archiveFingerprint,record.source.archiveFingerprint);
const local=catalog.records.find(r=>r.id===id);
assert.equal(local.publication.license,'ORC');assert.equal(local.file,doc.file);
assert.deepEqual(rows[0].raw,{key:'FlatModifier',selector:'land-speed',value:5});
assert.deepEqual(local.system.rules,[rows[0].raw]);
const h=buildNativeHandoff(doc,rows[0],report.revision,{sourceFingerprint:doc.sourceFingerprint,rawFingerprint:rows[0].rawFingerprint,options:new Map(),selectors:new Map([['land-speed',['land-speed']]]),rollSelector:'land-speed'});
assert.equal(h.status,'native-shape-review');assert.equal(h.modifier.type,'untyped');
assert.equal(h.modifier.value,5);assert.equal(h.modifier.selector,'land-speed');
const occurrence={id:rows[0].id,rawFingerprint:rows[0].rawFingerprint};
const root={source:h.occurrence.source,revision:doc.revision,fingerprint:doc.sourceFingerprint,reviewId:'fixture:fleet-derived-speed',
 inventory:[occurrence],rows:[{...occurrence,disposition:'disjoint',evidence:'Separate fixture shadow substitutes only builder-owned Fleet increment; no live replacement.',handoffs:[h]}]};
const encounter={id:'fleet-speed',title:'Fleet speed',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
let cases=0;
for(const ancestry of BUILDER_ANCESTRIES)for(const level of [3,4,5]){
 const draft={...createRecommendedDraft('Fighter',level),ancestryName:ancestry.name,heritageName:ancestry.heritages[0].name,selectedFeats:[]};
 const base=buildCharacterSheetFromDraft(draft);
 let observation;
 const native=buildCharacterSheetFromDraft({...draft,selectedFeats:['Fleet']},o=>{assert.equal(observation,undefined);observation=o;});
 assert.ok(observation);assert.equal(observation.unmodified,base.speedFt);assert.equal(observation.total,native.speedFt);
 const feat=native.feats.find(f=>f.name==='Fleet');assert.ok(feat);
 assert.equal(feat.category,'General');assert.equal(feat.sourceLink,undefined);
 assert.equal(base.speedFt,archiveHeritageLandSpeed(ancestry.name,draft.heritageName,ancestry.speedFt));assert.equal(native.speedFt,base.speedFt+5);
 // Fixture approval only; actual exact Fleet selection isn't exposed yet.
 const approval={documentId:id,revision:doc.revision,fingerprint:doc.sourceFingerprint,ownerId:native.id,acquisitionId:'fixture:fleet:'+native.id,selectionKey:featSelectionKey(feat)};
 const stamped=applyReviewedFeatAcquisitions(native,[approval]);assert.equal(stamped.ok,true);
 const sources=collectStampedFeatSources(stamped.sheet,[approval]);assert.equal(sources.sources.length,1);
 const scope={context:{actorId:native.id,targetIds:[],source:root.source,actionId:'derived:land-speed',traits:{},options:[],facts:{},roll:{id:'fixture:derived-speed',kind:'other',selector:'land-speed',subjectId:native.id}},selectors:['land-speed'],knownOptions:[],completeTraits:[]};
 const projection=projectReviewedRoll(scope,sources.sources,[root],[],[]).projection;
 assert.deepEqual(projection.issues,[]);assert.equal(projection.candidates.length,1);
 const replacement=reconcileOwnedStatistic({kind:'unmodified',total:base.speedFt},[],projection);
 assert.equal(replacement.ok,true);assert.equal(replacement.total,native.speedFt);
 const planned=planReviewedDerivedSpeed(stamped.sheet,observation,[approval],root);
 assert.equal(planned.ok,true);assert.equal(planned.total,native.speedFt);assert.equal(planned.unmodified,base.speedFt);
 assert.equal(planned.trace.length,1);assert.equal(planned.trace[0].modifier.source,planned.compiledOccurrence);
 assert.equal(planned.trace[0].modifier.value,5);assert.equal(planned.trace.some(t=>t.modifier.source===planned.replacedOccurrence),false);
 const reject=(sheet=stamped.sheet,obs=observation,approvals=[approval],review=root)=>assert.equal(planReviewedDerivedSpeed(sheet,obs,approvals,review).ok,false);
 assert.equal(planReviewedDerivedSpeed(stamped.sheet,undefined,[approval],root).ok,false);
 reject({...stamped.sheet,source:'pathbuilder'});
 reject({...stamped.sheet,speedFt:stamped.sheet.speedFt+5});
 reject(stamped.sheet,{...observation,characterId:'foreign'});
 reject(stamped.sheet,{...observation,unmodified:observation.unmodified+5});
 reject(stamped.sheet,{...observation,candidates:[]});
 reject(stamped.sheet,{...observation,candidates:[...observation.candidates,...observation.candidates]});
 reject(stamped.sheet,{...observation,fleetSelectionKeys:['foreign-selection']});
 reject(stamped.sheet,observation,[]);
 reject(stamped.sheet,observation,[{...approval,fingerprint:'0'.repeat(64)}]);
 reject(native);
 reject(stamped.sheet,observation,[approval],{...root,rows:[{...root.rows[0],handoffs:[{...h,modifier:{...h.modifier,value:10}}]}]});
 assert.equal(reconcileOwnedStatistic({kind:'unknown'},[],projection).ok,false);
 assert.equal(collectStampedFeatSources(stamped.sheet,[]).sources.length,0);
 const removed={...stamped.sheet,feats:stamped.sheet.feats.filter(f=>f.name!=='Fleet')};
 assert.equal(collectStampedFeatSources(removed,[approval]).sources.length,0);
 reject(removed);
 const actor=initializeEncounterWithExploration([native],encounter,[]).combatants.find(c=>c.sourceCharacterId===native.id);
 assert.equal(actor.speedFt,native.speedFt);
 const without=initializeEncounterWithExploration([base],encounter,[]).combatants.find(c=>c.sourceCharacterId===base.id);
 assert.equal(without.speedFt,base.speedFt);
 cases++;
}
console.log(JSON.stringify({source:record.source,printing:record.printing,occurrence,scope:'builder-derived land-speed shadow only',cases,runtimeActivation:false}));

assert.equal(FLEET_PILOT_SOURCE.documentId,id);
assert.equal(FLEET_PILOT_SOURCE.revision,record.source.revision);
assert.equal(FLEET_PILOT_SOURCE.fingerprint,record.source.fingerprint);
assert.equal(FLEET_PILOT_SOURCE.compactFingerprint,record.printing.compactFingerprint);
assert.deepEqual(FLEET_PILOT_ROOT.inventory,[occurrence]);
assert.deepEqual(FLEET_PILOT_ROOT.rows[0].handoffs,[h]);
assert.ok(exactGeneralFeat(id));
let acquired=0,combined=0;
for(const ancestry of BUILDER_ANCESTRIES)for(const level of [3,4,5]){
 const draft={...createRecommendedDraft('Fighter',level),ancestryName:ancestry.name,heritageName:ancestry.heritages[0].name,selectedFeats:[],freeArchetypeFeats:[],reviewedGeneralChoices:[{slotLabel:'General Feat 3',documentId:id}]};
 const built=buildReviewedPilotCharacter(draft);assert.ok(built.ok);
 assert.equal(built.approvals.length,1);assert.equal(built.approvals[0].ownerId,built.sheet.id);assert.equal(built.approvals[0].documentId,id);
 assert.equal(built.sheet.feats.find(f=>f.sourceLink?.documentId===id).slot,'General Feat 3');
 assert.equal(built.sheet.speedFt,archiveHeritageLandSpeed(ancestry.name,draft.heritageName,ancestry.speedFt)+5);assert.ok(built.fleetShadow?.ok);
 assert.equal(built.fleetShadow.total,built.sheet.speedFt);assert.equal(built.fleetShadow.trace.length,1);
 assert.equal(built.fleetShadow.trace[0].modifier.source,built.fleetShadow.compiledOccurrence);
 const restored=JSON.parse(JSON.stringify(built.sheet));
 assert.equal(collectStampedFeatSources(restored,built.approvals).sources.length,1);assert.equal(collectStampedFeatSources(restored,[]).sources.length,0);
 const named=buildReviewedPilotCharacter({...draft,reviewedGeneralChoices:[],selectedFeats:['Fleet']});
 assert.ok(named.ok);assert.equal(named.sheet.speedFt,built.sheet.speedFt);assert.equal(named.fleetShadow,undefined);assert.equal(named.approvals.length,0);
 assert.equal(buildReviewedPilotCharacter({...draft,level:2}).ok,false);
 assert.equal(buildReviewedPilotCharacter({...draft,reviewedGeneralChoices:[...draft.reviewedGeneralChoices,...draft.reviewedGeneralChoices]}).ok,false);
 acquired++;
}
for(const level of [1,3,5]){
 const draft={...createRecommendedDraft('Fighter',level),ancestryName:'Human',heritageName:'Versatile Human',selectedFeats:[],freeArchetypeFeats:[],reviewedGeneralChoices:[{slotLabel:'Versatile Human',documentId:id},...(level>=3?[{slotLabel:'General Feat 3',documentId:INITIATIVE_PILOT_ROOT.source.id}]:[])]};
 const built=buildReviewedPilotCharacter(draft);assert.ok(built.ok);assert.ok(built.fleetShadow?.ok);
 assert.equal(built.approvals.length,level>=3?2:1);assert.equal(built.authority.length,level>=3?1:0);
 if(level>=3){
  const roll=initializeEncounterWithExploration([built.sheet],encounter,[],'none',built.authority);
  assert.equal(roll.initiativeSettlements[0].selection.provider,'reviewed-compiled');assert.equal(roll.combatants[0].speedFt,built.sheet.speedFt);
  combined++;
 }
 acquired++;
}
console.log(JSON.stringify({exactSlotAcquisitions:acquired,combinedInitiativeAndFleet:combined,fixtureOnlyApproval:false,compiledSpeedActivation:false}));

const nimbleDraft={...createRecommendedDraft('Fighter',3),ancestryName:'Elf',heritageName:'Cavern Elf',selectedFeats:['Nimble Elf'],freeArchetypeFeats:[],reviewedGeneralChoices:[{slotLabel:'General Feat 3',documentId:id}]};
const nimbleBuilt=buildReviewedPilotCharacter(nimbleDraft);
assert.ok(nimbleBuilt.ok);assert.equal(nimbleBuilt.sheet.speedFt,40);
assert.ok(nimbleBuilt.fleetShadow?.ok);assert.equal(nimbleBuilt.fleetShadow.total,40);
assert.equal(nimbleBuilt.fleetShadow.trace.length,2);
