// Independent landed registry verification. No production UI or persisted
// approval service is asserted; exercise the actual trusted creation port.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {createRecommendedDraft,BUILDER_CLASSES} from '../src/lib/pf2eBuilderData';
import {buildReviewedPilotCharacter} from '../src/lib/rules/integration/reviewedPilotCharacter';
import {GENERAL_PILOT_SOURCES,INITIATIVE_PILOT_ROOT} from '../src/lib/rules/integration/reviewedGeneralPilotRegistry';
import {initializeEncounterWithExploration} from '../src/lib/combatEngine';
import {nativeArmorCheckProfile,armorSkillCandidates} from '../src/lib/armorCheckRules';
import {collectStampedFeatSources} from '../src/lib/rules/integration/persistedFeatSources';
const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)));
const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const ids=['feats:2kwXTUjYYhoAGySr','feats:jM72TjJ965jocBV8'];
const pack=archive.manifest.packs.find(p=>p.pack==='feats');assert.ok(pack);
const rows=pack.source.files.flatMap(f=>readFileSync(new URL('../data/pf2e-source/'+f.file,import.meta.url),'utf8').trim().split('\n').map(JSON.parse));
assert.deepEqual(GENERAL_PILOT_SOURCES.map(s=>s.documentId),ids);
for(const s of GENERAL_PILOT_SOURCES){
 const row=rows.find(r=>r.id===s.documentId);assert.ok(row);assert.equal(row.publication.remaster,true);
 assert.equal(s.revision,archive.manifest.revision);
 assert.equal(s.fingerprint,hash([archive.docs.get(s.documentId),archive.documentFingerprints.get(s.documentId),null,null]));
}
const raw=rows.find(r=>r.id===ids[0]).system.rules;
assert.deepEqual(raw,[{key:'FlatModifier',selector:'initiative',type:'circumstance',value:2}]);
assert.equal(INITIATIVE_PILOT_ROOT.fingerprint,GENERAL_PILOT_SOURCES[0].fingerprint);
assert.deepEqual(INITIATIVE_PILOT_ROOT.inventory,[{id:ids[0]+'/rule:0',rawFingerprint:hash(raw[0])}]);
const encounter={id:'d-landed-pilot',title:'Pilot',subtitle:'Fixture',description:'Independent scope',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[],flagEffects:[{flag:'d-flag',effectType:'pc_bonus_initiative'}]};
let contexts=0,exclusive=0,fallback=0,invalid=0;
const rng=Math.random;
try{
 Math.random=()=>0.45;
 for(const cls of BUILDER_CLASSES)for(const level of [1,2,3,4,5]){
  const base={...createRecommendedDraft(cls.name,level),ancestryName:'Human',heritageName:'Versatile Human',selectedFeats:[],freeArchetypeFeats:[]};
  const slot=level>=3?'General Feat 3':'Versatile Human';
  const draft={...base,reviewedGeneralChoices:[{slotLabel:slot,documentId:ids[0]}]};
  const created=buildReviewedPilotCharacter(draft);assert.ok(created.ok,cls.name+' '+level);
  assert.equal(created.authority.length,1);assert.equal(created.approvals.length,1);
  assert.equal(created.approvals[0].fingerprint,GENERAL_PILOT_SOURCES[0].fingerprint);
  contexts++;
  const invalidDraft={...draft,heritageName:'Skilled Human',reviewedGeneralChoices:[{slotLabel:'Versatile Human',documentId:ids[0]}]};
  assert.equal(buildReviewedPilotCharacter(invalidDraft).ok,false);invalid++;
  for(const activity of ['Scout','Avoid Notice'])for(const flags of [[],['d-flag']]){
   const sheet={...created.sheet,explorationActivity:activity};
   const selected=initializeEncounterWithExploration([sheet],encounter,flags,'none',created.authority);
   const legacy=initializeEncounterWithExploration([sheet],encounter,flags);
   const result=selected.initiativeSettlements[0].selection;
   assert.equal(result.provider,'reviewed-compiled');
   const actor=selected.combatants.find(a=>a.sourceCharacterId===sheet.id);
   const stat=activity==='Scout'?sheet.perception:sheet.skills.stealth.modifier;
   const armor=activity==='Scout'?0:armorSkillCandidates(nativeArmorCheckProfile(sheet),sheet.attributes.str,'stealth').reduce((n,m)=>n+m.value,0);
   assert.equal(actor.initiative,10+stat+2+armor);
   assert.equal(actor.initiative,legacy.combatants.find(a=>a.id===actor.id).initiative);
   assert.equal(result.trace.filter(t=>t.modifier.source===result.compiledOccurrence).length,1);
   assert.equal(result.trace.filter(t=>t.modifier.source===result.replacedOccurrence).length,0);exclusive++;
   const restored=JSON.parse(JSON.stringify(sheet));
   assert.equal(collectStampedFeatSources(restored,[]).sources.length,0);
   assert.equal(initializeEncounterWithExploration([restored],encounter,flags).initiativeSettlements[0].selection.provider,'native');fallback++;
  }
 }
}finally{Math.random=rng;}
console.log(JSON.stringify({scope:'landed pinned registry and native trusted creation-to-settlement port; no production authorization persistence',contexts,exclusive,fallback,invalid,revision:archive.manifest.revision}));
