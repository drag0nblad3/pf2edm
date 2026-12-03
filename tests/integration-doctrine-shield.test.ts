import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive,resolveReference} from '../scripts/foundry-content-automation.mjs';
import {reviewedDoctrineShieldGrant} from '../src/lib/classFeatSlots';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {collectActionGrants} from '../src/lib/rules/imports/actionGrants';
import type {CombatEncounterData,CharacterSheet} from '../src/types/pf2e';
const archive=loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)));
const route=reviewedDoctrineShieldGrant('Cleric','Warpriest',1)!;
assert.equal(archive.manifest.revision,route.revision);
const records=new Map(archive.rules.map(({record})=>[record.id,record]));
const cls=records.get(route.classId)!;
const choice=records.get(route.choiceId)!;
const provider=records.get(route.selectionId)!;
const wrapper=records.get(route.wrapperId)!;
const doctrine=records.get(route.doctrineId)!;
// Feats without rule elements are in the document census, not the rule-bearing subset.
const target=archive.docs.get(route.targetId)!;
assert.equal(cls.name,'Cleric');
assert.equal(cls.system.items[route.choiceEdge].level,1);
assert.equal(resolveReference(cls.system.items[route.choiceEdge].uuid,archive).targetId,route.choiceId);
assert.equal(cls.system.items[route.progressionEdge].level,1);
assert.equal(resolveReference(cls.system.items[route.progressionEdge].uuid,archive).targetId,route.wrapperId);
assert.equal(choice.system.rules[0].key,'ChoiceSet');
assert.equal(choice.system.rules[0].flag,'doctrine');
assert.deepEqual(choice.system.rules[0].choices,{filter:['item:tag:cleric-doctrine']});
assert.equal(choice.system.rules[1].uuid,'{item|flags.system.rulesSelections.doctrine}');
assert.equal(provider.name,'Warpriest');
assert.ok(provider.system.traits.otherTags.includes('cleric-doctrine'));
assert.equal(provider.system.rules[0].mode,'override');
assert.equal(provider.system.rules[0].path,'flags.system.cleric');
assert.equal(resolveReference(provider.system.rules[0].value.firstDoctrine,archive).targetId,route.doctrineId);
assert.equal(wrapper.system.rules[0].uuid,'{actor|flags.system.cleric.firstDoctrine}');
assert.equal(doctrine.system.rules[0].key,'GrantItem');
assert.equal(resolveReference(doctrine.system.rules[0].uuid,archive).targetId,route.targetId);
assert.equal(target.name,'Shield Block');
assert.equal(target.publication.remaster,true);
for(const level of [0,-1,1.5,NaN,21])assert.equal(reviewedDoctrineShieldGrant('Cleric','Warpriest',level),undefined);
for(const sub of ['','Cloistered Cleric','Not a Warpriest','Warpriest of Sarenrae','warpriest'])assert.equal(reviewedDoctrineShieldGrant('Cleric',sub,1),undefined);
assert.equal(reviewedDoctrineShieldGrant('Wizard','Warpriest',1),undefined);
const encounter:CombatEncounterData={id:'doctrine-grant',title:'Doctrine',subtitle:'Fixture',description:'Native subclass selection',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
for(const level of [1,2,3,4,5])for(const shieldId of ['none','steel_shield']){
 const draft={...createRecommendedDraft('Cleric',level),shieldId,selectedFeats:[]};
 for(const [subclassName,expected] of [['Warpriest',true],['Cloistered Cleric',false],['Not a Warpriest',false],['',false]] as const){
  const sheet=buildCharacterSheetFromDraft({...draft,subclassName});
  assert.equal(sheet.hasShieldBlock,expected);
  const feat=sheet.feats.filter(f=>f.name==='Shield Block');
  assert.equal(feat.length,Number(expected));
  if(expected){assert.equal(feat[0].slot,'Subclass grant');assert.equal(feat[0].level,1);}
  const restored=JSON.parse(JSON.stringify(sheet)) as CharacterSheet;
  const actor=initializeCombatants([restored],encounter,[]).find(c=>c.side==='pc')!;
  assert.equal(collectActionGrants(actor).filter(g=>g.actionId==='reaction:shield-block').length,Number(expected));
 }
 const duplicate=buildCharacterSheetFromDraft({...draft,subclassName:'Warpriest',selectedFeats:['Shield Block']});
 assert.equal(duplicate.feats.filter(f=>f.name==='Shield Block').length,1);
}
console.log('Pinned doctrine choice path and 40 native builder projections, gear independence, changed choice and duplicate selection passed.');
