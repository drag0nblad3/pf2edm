import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {buildNativeHandoff} from '../scripts/foundry-native-handoff.mjs';
import {applyReviewedFeatAcquisitions,featSelectionKey} from '../src/lib/rules/integration/persistedFeatSources';
import {initializeEncounterWithExploration} from '../src/lib/combatEngine';
// Cross-agent contract test: exact review packet, original archive compiler
// report, real builder and actual settlement. Fixture-only authority.
const [packetFile,reportFile]=process.argv.slice(2);assert.ok(packetFile&&reportFile);
const packet=JSON.parse(readFileSync(packetFile,'utf8')),report=JSON.parse(readFileSync(reportFile,'utf8'));
assert.equal(packet.status,'review-only');assert.equal(packet.revision,report.revision);
assert.deepEqual(packet.readiness,{runtimeBound:0,executable:0,verified:0});
assert.deepEqual(packet.sources.map(r=>r.source.documentId),['feats:2kwXTUjYYhoAGySr','feats:jM72TjJ965jocBV8']);
const [initiative,shield]=packet.sources;
assert.equal(shield.modifierDraft,null);assert.equal(shield.actionType,'reaction');
for(const source of packet.sources){
 const doc=report.documents.find(x=>x.id===source.source.documentId);assert.ok(doc);
 assert.equal(source.source.fingerprint,doc.sourceFingerprint);
 assert.equal(source.source.archiveFingerprint,doc.archiveFingerprint);
 assert.deepEqual(source.occurrences.map(x=>x.id),doc.occurrenceIds);
 assert.deepEqual(source.dependencyIds,doc.dependencyIds);
 const compact=lookupCompendiumFeat(source.name);assert.ok(compact);
 assert.equal(compact.n,source.name);assert.equal(compact.l,source.minLevel);
 assert.equal(compact.src,source.publication.title);
 assert.equal(Object.hasOwn(source,'sourceLink'),false);assert.equal(Object.hasOwn(source,'reviewId'),false);
}
const fighter=packet.classSchedules.filter(c=>c.name==='Fighter');assert.equal(fighter.length,1);assert.deepEqual(fighter[0].lowLevelSlots,[3]);
const draft=createRecommendedDraft('Fighter',3);
const sheet=buildCharacterSheetFromDraft({...draft,selectedFeats:[initiative.name]});
const feat=sheet.feats.find(f=>f.name===initiative.name);assert.ok(feat);assert.equal(feat.category,'General');
assert.equal(feat.sourceLink,undefined); // packet alone is not acquisition
const id=initiative.source.documentId,doc=report.documents.find(x=>x.id===id),raw=report.occurrences.find(x=>x.sourceId===id);
assert.deepEqual(initiative.modifierDraft,buildNativeHandoff(doc,raw,report.revision,{sourceFingerprint:doc.sourceFingerprint,rawFingerprint:raw.rawFingerprint,options:new Map(),selectors:new Map([['initiative',['initiative']]]),rollSelector:'initiative'}));
const h=initiative.modifierDraft;
const review={source:h.occurrence.source,revision:packet.revision,fingerprint:initiative.source.fingerprint,reviewId:'fixture:general-pilot-crosscheck',inventory:initiative.occurrences,rows:initiative.occurrences.map(r=>({...r,disposition:'disjoint',evidence:'Fixture-only exclusive reviewed pilot; not authorization from packet',handoffs:[h]}))};
const approval={...initiative.source,ownerId:sheet.id,acquisitionId:'fixture:ordinary-general-3',selectionKey:featSelectionKey(feat)};
const applied=applyReviewedFeatAcquisitions(sheet,[approval]);assert.equal(applied.ok,true);
const enc={id:'handoff',title:'Handoff',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
const rng=Math.random;
try{
 Math.random=()=>0.45;
 const native=initializeEncounterWithExploration([applied.sheet],enc,[]);
 const compiled=initializeEncounterWithExploration([applied.sheet],enc,[],'none',[{characterId:sheet.id,approvals:[approval],root:review}]);
 assert.equal(native.initiativeSettlements[0].selection.provider,'native');
 assert.equal(compiled.initiativeSettlements[0].selection.provider,'reviewed-compiled');
 assert.equal(compiled.combatants[0].initiative,native.combatants[0].initiative);
 const rejected=initializeEncounterWithExploration([sheet],enc,[],'none',[{characterId:sheet.id,approvals:[approval],root:review}]);
 assert.equal(rejected.initiativeSettlements[0].selection.provider,'native');
 assert.equal(rejected.initiativeSettlements[0].selection.rejected,'missing-or-ambiguous-acquisition');
}finally{Math.random=rng;}
console.log('Pinned general feat printing/slot packet -> actual builder -> explicit exclusive initiative settlement passed; no automatic authority or stage promotion.');
