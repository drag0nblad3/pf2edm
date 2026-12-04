import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive,resolveReference} from '../scripts/foundry-content-automation.mjs';
import {EIDOLON_PRESETS,createEidolon,rescaleCompanionToLevel} from '../src/lib/pf2eCompanions';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {parsePathbuilderJson,sliceCharacterFromBlueprint} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CharacterSheet,CombatEncounterData} from '../src/types/pf2e';
const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const archive=loadArchive(root);
assert.equal(archive.manifest.revision,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
const record=(file:string,id:string)=>{
 const info=archive.manifest.packs.flatMap((p:any)=>p.source?.files??[]).find((f:any)=>f.file===file);
 const bytes=fs.readFileSync(root+file);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),info.sha256);
 const row=bytes.toString('utf8').split('\n').filter(Boolean).map(s=>JSON.parse(s)).find(r=>r.id===id);
 assert.ok(row,id);return row;
};
const cls=record('classes-001.jsonl','classes:YtOm245r8GFSFYeD');
const feature=record('class-features-001.jsonl','class-features:QiMlJ33kNEoyh1M0');
const expertise=record('class-features-001.jsonl','class-features:pda6iUaU9waXId5Q');
assert.equal(cls.system.items['4mev6'].level,3);
assert.equal(resolveReference(cls.system.items['4mev6'].uuid,archive).targetId,feature.id);
assert.equal(feature.system.subfeatures.proficiencies.perception.rank,2);
assert.ok(feature.system.description.value.includes("Your proficiency rank in Perception and your eidolon's proficiency rank in Perception increase to expert."));
assert.equal(cls.system.items['oig4n'].level,5);
assert.equal(resolveReference(cls.system.items['oig4n'].uuid,archive).targetId,expertise.id);
assert.ok(expertise.system.description.value.includes('Their proficiency rank for unarmed attacks increases to expert.'));
const encounter:CombatEncounterData={id:'eidolon-progression',title:'Eidolon',subtitle:'Fixture',description:'Linked native companions',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
for(const preset of EIDOLON_PRESETS){
 const seed=createEidolon(preset.subtype,1,30);
 for(const level of [1,2,3,4,5,10,11,13,20]){
  const eid=createEidolon(preset.subtype,level,30);
  const perceptionRank=level>=3?4:2;
  const def=level+(level>=11?4:2);
  const attack=level+(level>=13?6:level>=5?4:2);
  const potency=level>=10?2:level>=2?1:0;
  assert.equal(eid.perception,preset.wisMod+level+perceptionRank);
  assert.equal(eid.ac,preset.acBase+def+potency);
  assert.deepEqual(eid.saves,{fortitude:preset.conMod+def,reflex:preset.dexMod+def,will:preset.wisMod+def});
  assert.deepEqual(eid.skills,{athletics:preset.strMod+def,acrobatics:preset.dexMod+def,intimidation:2+def});
  assert.ok(eid.weapons.every(w=>w.attackBonus===preset.strMod+attack+potency));
  const scaled=rescaleCompanionToLevel(JSON.parse(JSON.stringify(seed)),level,50,20);
  assert.equal(scaled.id,seed.id);
  assert.equal(scaled.perception,eid.perception);
  assert.equal(scaled.maxHp,50);
 }
 for(const level of [1,2,3,4,5]){
  const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',level),subclassName:preset.subtype,attachCompanion:true,companionKind:'eidolon',companionSubtype:preset.subtype,selectedFeats:[]});
  const eid=sheet.companions!.find(c=>c.kind==='eidolon')!;
  const actor=initializeCombatants([JSON.parse(JSON.stringify(sheet)) as CharacterSheet],encounter,[]).find(c=>c.id==='comb-comp-'+eid.id)!;
  assert.equal(sheet.perception,sheet.attributes.wis+level+(level>=3?4:2));
  assert.equal(actor.perception,preset.wisMod+level+(level>=3?4:2));
  // Encounter AC replaces the factory's estimated rune with actual owner potency.
  assert.equal(actor.ac,eid.ac-(level>=2?1:0)+(level>=5?1:0));
 }
}
const imported=parsePathbuilderJson({build:{name:'Summoner',class:'Summoner',level:5,ancestry:'Human',abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},proficiencies:{perception:4},weapons:[]}},undefined,undefined,{auditEquipmentWealth:false});
const first=imported.companions!.find(c=>c.kind==='eidolon')!;
for(const level of [1,2,3,4,5]){
 const sheet=sliceCharacterFromBlueprint(JSON.parse(JSON.stringify(imported)),level);
 const eid=sheet.companions!.find(c=>c.kind==='eidolon')!;
 assert.equal(eid.id,first.id);
 assert.equal(eid.perception,EIDOLON_PRESETS[0].wisMod+level+(level>=3?4:2));
}
console.log('Pinned Shared Vigilance, five native eidolon presets, defense isolation, rescale, builder and import encounter projections passed.');
