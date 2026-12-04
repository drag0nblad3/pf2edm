// Independent source and real builder acquisition audit of Fleet, pinned main.
// Native Speed remains authoritative; a successful shadow is not activation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {BUILDER_CLASSES,createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {buildReviewedPilotCharacter} from '../src/lib/rules/integration/reviewedPilotCharacter';
import {buildReviewedGeneralCharacter} from '../src/lib/rules/integration/reviewedGeneralAcquisition';
import {FLEET_PILOT_ROOT,FLEET_PILOT_SOURCE} from '../src/lib/rules/integration/reviewedGeneralPilotRegistry';
import {planReviewedDerivedSpeed} from '../src/lib/rules/integration/reviewedDerivedSpeed';
import {collectStampedFeatSources} from '../src/lib/rules/integration/persistedFeatSources';
import {initializeEncounterWithExploration} from '../src/lib/combatEngine';
const root=new URL('../data/pf2e-source/',import.meta.url),archive=loadArchive(fileURLToPath(root));
assert.equal(archive.integrityVerified,true);
const id='feats:Ux73dmoF8KnavyUD';
const pack=archive.manifest.packs.find(p=>p.pack==='feats');
const raw=pack.source.files.flatMap(f=>readFileSync(new URL(f.file,root),'utf8').trim().split('\n').map(JSON.parse)).find(r=>r.id===id);
assert.ok(raw);
assert.equal(raw.name,'Fleet');assert.equal(raw.system.level.value,1);
assert.equal(raw.system.actionType.value,'passive');assert.ok(raw.system.traits.value.includes('general'));
assert.equal(raw.publication.remaster,true);assert.equal(raw.license,'ORC');assert.deepEqual(raw.system.prerequisites.value,[]);
assert.deepEqual(raw.system.rules,[{key:'FlatModifier',selector:'land-speed',value:5}]);
const canon=x=>Array.isArray(x)?x.map(canon):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canon(x))).digest('hex');
const fingerprint=hash([archive.docs.get(id),archive.documentFingerprints.get(id),null,null]);
assert.equal(FLEET_PILOT_SOURCE.documentId,id);assert.equal(FLEET_PILOT_SOURCE.fingerprint,fingerprint);
assert.equal(FLEET_PILOT_SOURCE.revision,archive.manifest.revision);
assert.deepEqual(FLEET_PILOT_ROOT.inventory,[{id:id+'/rule:0',rawFingerprint:hash(raw.system.rules[0])}]);
const review={documentId:id,revision:archive.manifest.revision,fingerprint};
const encounter={id:'d-fleet',title:'Fleet',subtitle:'Fixture',description:'Independent audit',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
let slots=0,accepted=0,rejected=0,negatives=0,transfers=0;
for(const cls of BUILDER_CLASSES)for(const level of [1,2,3,4,5])for(const heritage of ['Versatile Human','Skilled Human']){
 const draft={...createRecommendedDraft(cls.name,level),ancestryName:'Human',heritageName:heritage,selectedFeats:[],freeArchetypeFeats:[],reviewedGeneralChoices:[]};
 const base=buildCharacterSheetFromDraft(draft);
 for(const slot of ['Versatile Human','General Feat 3']){
  slots++;
  const expected=slot==='Versatile Human'?heritage==='Versatile Human':level>=3;
  const pick={...draft,reviewedGeneralChoices:[{slotLabel:slot,documentId:id}]};
  const actual=buildReviewedPilotCharacter(pick);
  assert.equal(actual.ok,expected,cls.name+' '+level+' '+heritage+' '+slot);
  if(!actual.ok){rejected++;continue;}
  accepted++;
  const sheet=actual.sheet,approval=actual.approvals[0],shadow=actual.fleetShadow;
  assert.equal(actual.approvals.length,1);assert.equal(actual.authority.length,0);
  assert.equal(approval.fingerprint,fingerprint);assert.equal(approval.documentId,id);
  assert.equal(sheet.feats.filter(f=>f.sourceLink?.documentId===id).length,1);
  assert.equal(sheet.feats.find(f=>f.sourceLink?.documentId===id).slot,slot);
  assert.equal(sheet.speedFt,base.speedFt+raw.system.rules[0].value);
  assert.ok(shadow?.ok);assert.equal(shadow.total,sheet.speedFt);
  assert.equal(shadow.unmodified,base.speedFt);assert.equal(shadow.trace.length,1);
  assert.equal(shadow.trace[0].modifier.source,shadow.compiledOccurrence);
  assert.notEqual(shadow.compiledOccurrence,shadow.replacedOccurrence);
  const restored=JSON.parse(JSON.stringify(sheet));
  assert.equal(collectStampedFeatSources(restored,[]).sources.length,0);
  assert.equal(collectStampedFeatSources(restored,actual.approvals).sources.length,1);
  const actor=initializeEncounterWithExploration([restored],encounter,[]).combatants.find(a=>a.side==='pc');
  assert.equal(actor.speedFt,sheet.speedFt);transfers++;
  assert.equal(collectStampedFeatSources(actor,[]).sources.length,0);
  // Rebuilding without Fleet must remove the acquisition and native increment.
  const removed=buildReviewedPilotCharacter(draft);assert.ok(removed.ok);
  assert.equal(removed.sheet.speedFt,base.speedFt);assert.equal(removed.approvals.length,0);
  assert.equal(removed.fleetShadow,undefined);
  assert.equal(collectStampedFeatSources(removed.sheet,actual.approvals).sources.length,0);
  assert.equal(planReviewedDerivedSpeed(restored,undefined,actual.approvals,FLEET_PILOT_ROOT).ok,false);negatives++;
 }
}
// Obtain a fresh, actual builder observation and independent acquisition, not
// a synthesized decomposition of a saved Speed total.
const draft={...createRecommendedDraft('Wizard',3),ancestryName:'Human',heritageName:'Versatile Human',selectedFeats:[],freeArchetypeFeats:[],reviewedGeneralChoices:[{slotLabel:'General Feat 3',documentId:id}]};
let observed;
const a=buildReviewedGeneralCharacter(draft,[review],o=>{observed=o;});assert.ok(a.ok&&observed);
const b=buildReviewedGeneralCharacter(draft,[review]);assert.ok(b.ok);
assert.notEqual(a.sheet.id,b.sheet.id);
assert.ok(planReviewedDerivedSpeed(a.sheet,observed,a.approvals,FLEET_PILOT_ROOT).ok);
for(const [sheet,obs,approvals] of [
 [a.sheet,observed,b.approvals],
 [b.sheet,observed,b.approvals],
 [a.sheet,observed,[]],
 [a.sheet,observed,[...a.approvals,...a.approvals]],
 [{...a.sheet,source:'pathbuilder'},observed,a.approvals],
 [{...a.sheet,feats:a.sheet.feats.filter(f=>f.sourceLink?.documentId!==id)},observed,a.approvals],
 [{...a.sheet,speedFt:a.sheet.speedFt+5},observed,a.approvals],
 [a.sheet,{...observed,ancestry:'foreign'},a.approvals],
 [a.sheet,{...observed,candidates:[...observed.candidates,...observed.candidates]},a.approvals],
 [a.sheet,{...observed,fleetSelectionKeys:['tampered']},a.approvals]
]){
 assert.equal(planReviewedDerivedSpeed(sheet,obs,approvals,FLEET_PILOT_ROOT).ok,false);negatives++;
}
const evidence={revision:archive.manifest.revision,sourceId:id,fingerprint,slots,accepted,rejected,transfers,negatives,scope:'Actual native builder acquisition, bounded exclusive shadow, JSON transfer and rejection. Not compiled Speed activation, browser persistence, movement or full RAW certification.'};
console.log(JSON.stringify(evidence));
