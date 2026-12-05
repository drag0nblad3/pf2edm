import assert from 'node:assert/strict';
import type { CharacterSheet } from '../src/types/pf2e';
import type { RuleSource } from '../src/lib/rules/core/contracts';
import type { ReviewedGrantDocument, ReviewedGrantTarget } from '../src/lib/rules/core/reviewedGrantInventory';
import { applyReviewedCharacterGrantAcquisitions,collectReviewedCharacterGrants } from '../src/lib/rules/integration/reviewedFeatGrants';
import { intrinsicSelectionKey,type ReviewedIntrinsicAcquisition,type ReviewedIntrinsicChoiceDecision } from '../src/lib/rules/integration/reviewedIntrinsicGrants';
import { carryIntrinsicChoiceHints } from '../src/lib/rules/integration/reviewedChoiceSelections';
import { createRecommendedDraft,buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { computePathbuilderUpdateMerge } from '../src/lib/pathbuilderParser';
import { initializeCombatants } from '../src/lib/combatEngine';
import type { CombatEncounterData } from '../src/types/pf2e';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7',fingerprint='a'.repeat(64),rawFingerprint='b'.repeat(64);
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),ancestryName:'Human',heritageName:'Versatile Human'});
const classId='classes:8zn3cD6GSmoo1LW4',ancestryId='ancestries:IiG7DgeLWYrSNXuX';
const heritageId='heritages:hFBwsVcSnNCJoimo',left='feats:FixtureLeft',right='feats:FixtureRight';
const target=(documentId:string):ReviewedGrantTarget=>({documentId,fingerprint,referenceId:documentId,identity:'exact-id'});
const node=(id:string,kind:RuleSource['kind'],choices:ReviewedGrantDocument['choices']=[],edges:ReviewedGrantDocument['edges']=[]):ReviewedGrantDocument=>({
 source:{id,name:id,kind,origin:'synthetic-fixture'},revision,fingerprint,reviewId:'fixture',inventoryComplete:true,choices,edges
});
const classOccurrence=classId+'/rule:0',heritageOccurrence=heritageId+'/rule:0';
const alternatives=[{value:'left',target:target(left)},{value:'right',target:target(right)}];
const grant=(id:string,choiceOccurrenceId:string)=>({occurrenceId:id+'/rule:1',rawFingerprint,minLevel:1,lifecycle:'derived-cascade-no-duplicates' as const,target:{choiceOccurrenceId}});
const catalog=[node(classId,'class',[{occurrenceId:classOccurrence,rawFingerprint,flag:'fixture-choice',alternatives}],[grant(classId,classOccurrence)]),
 node(heritageId,'ancestry',[{occurrenceId:heritageOccurrence,rawFingerprint,flag:'heritage-choice',alternatives}],[grant(heritageId,heritageOccurrence)]),
 node(ancestryId,'ancestry'),node(left,'feat'),node(right,'feat')];
const approval=(slot:ReviewedIntrinsicAcquisition['slot'],documentId:string):ReviewedIntrinsicAcquisition=>({
 ownerId:sheet.id,slot,documentId,revision,fingerprint,selectionKey:intrinsicSelectionKey(sheet,slot)
});
const approved=[approval('class',classId),approval('ancestry',ancestryId),approval('heritage',heritageId)];
const decision=(a:ReviewedIntrinsicAcquisition,occurrenceId:string,value:string):ReviewedIntrinsicChoiceDecision=>({...a,occurrenceId,rawFingerprint,value});
const decisions=[decision(approved[0],classOccurrence,'left'),decision(approved[2],heritageOccurrence,'left')];
const run=(s:CharacterSheet,d=decisions)=>applyReviewedCharacterGrantAcquisitions(s,[],[],approved,d,catalog);
const before=JSON.stringify(sheet);
assert.equal(run(sheet,[]).ok,false);
assert.equal(run(sheet,[decisions[0]]).ok,false);
assert.equal(run(sheet,[...decisions,decisions[0]]).ok,false);
assert.equal(run(sheet,[{...decisions[0],value:'invalid'},decisions[1]]).ok,false);
assert.equal(JSON.stringify(sheet),before);
const applied=run(sheet);assert.ok(applied.ok);
assert.equal(applied.inventory.grants.length,1);
assert.equal(applied.inventory.grants[0].acquisition.documentId,left);
assert.equal(applied.inventory.grants[0].paths.length,2);
assert.equal(applied.sheet.intrinsicGrantChoices?.length,2);
assert.equal(JSON.stringify(sheet),before);
const reloaded=JSON.parse(JSON.stringify(applied.sheet)) as CharacterSheet;
assert.deepEqual(collectReviewedCharacterGrants(reloaded,reloaded,[],[],approved,catalog,undefined,decisions),applied.inventory);
assert.ok(collectReviewedCharacterGrants(reloaded,reloaded,[],[],approved,catalog).issues.length);
const forged={...reloaded,intrinsicGrantChoices:reloaded.intrinsicGrantChoices!.map(h=>({...h,choices:h.choices.map(c=>({...c,value:'right'}))}))};
assert.ok(collectReviewedCharacterGrants(forged,forged,[],[],approved,catalog,undefined,decisions).issues.length);
const switched=[{...decisions[0],value:'right'},decisions[1]];
const changed=run(applied.sheet,switched);assert.ok(changed.ok);
assert.equal(changed.inventory.grants.length,2);
assert.equal(changed.inventory.grants.find(g=>g.acquisition.documentId===left)?.paths.length,1);
assert.equal(changed.inventory.grants.find(g=>g.acquisition.documentId===left)?.acquisition.instanceId,applied.inventory.grants[0].acquisition.instanceId);
const synced=computePathbuilderUpdateMerge(applied.sheet,{...sheet,id:'incoming',level:3,intrinsicGrantChoices:forged.intrinsicGrantChoices}).merged;
assert.deepEqual(synced.intrinsicGrantChoices,applied.sheet.intrinsicGrantChoices);
assert.deepEqual(collectReviewedCharacterGrants(synced,synced,[],[],approved,catalog,undefined,decisions).issues,[]);
const next={...sheet,heritage:'Ambitious Human'};
assert.deepEqual(carryIntrinsicChoiceHints(applied.sheet,next)?.map(h=>h.slot),['class']);
assert.equal(carryIntrinsicChoiceHints(applied.sheet,{...sheet,id:'other'}),undefined);
assert.equal(carryIntrinsicChoiceHints({...applied.sheet,intrinsicGrantChoices:[...applied.sheet.intrinsicGrantChoices!,applied.sheet.intrinsicGrantChoices![0]]},sheet),undefined);
const encounter={id:'intrinsic-choice-fixture',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
const actor=initializeCombatants([applied.sheet],encounter,[]).find(c=>c.side==='pc')!;
const projected=collectReviewedCharacterGrants(applied.sheet,actor,[],[],approved,catalog,undefined,decisions);
assert.deepEqual(projected.issues,[]);
assert.equal(projected.grants[0].acquisition.ownerId,actor.id);
assert.deepEqual(projected.grants[0].paths,applied.inventory.grants[0].paths);
console.log('Intrinsic choices: atomic independent review, exact saved hints, rebuild, retraining and encounter identity');

assert.ok(collectReviewedCharacterGrants(applied.sheet,{...actor,playerAncestry:'Elf'},[],[],approved,catalog,undefined,decisions).issues.some(i=>i.code==='invalid-intrinsic-owner'));
assert.ok(collectReviewedCharacterGrants(applied.sheet,{...actor,playerHeritage:'Ambitious Human'},[],[],approved,catalog,undefined,decisions).issues.some(i=>i.code==='invalid-intrinsic-owner'));
assert.ok(collectReviewedCharacterGrants(applied.sheet,{...actor,playerSubclass:'Different subclass'},[],[],approved,catalog,undefined,decisions).issues.some(i=>i.code==='invalid-intrinsic-owner'));
