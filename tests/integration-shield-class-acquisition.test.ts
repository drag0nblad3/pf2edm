import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {parsePathbuilderJson,sliceCharacterFromBlueprint} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/combatEngine';
import {classGrantsShieldBlock,collectActionGrants,inheritedClassGrants} from '../src/lib/rules/imports/actionGrants';
import type {CharacterSheet,CombatEncounterData} from '../src/types/pf2e';
const encounter:CombatEncounterData={id:'shield-grant',title:'Shield grant',subtitle:'Fixture',description:'Class ownership without equipment',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
const direct=['Fighter','Champion','Druid','Guardian','Inventor','Runesmith','Commander','Exemplar'];
const target='feats:jM72TjJ965jocBV8';
for(const cls of direct){
  assert.equal(classGrantsShieldBlock(cls,0),false);
  for(const level of [1,2,3,4,5]){
    assert.equal(classGrantsShieldBlock(cls,level),true);
    const raw={name:cls+' test',class:cls,level:6,ancestry:'Human',abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},weapons:[]};
    const full=parsePathbuilderJson({build:raw},undefined,undefined,{auditEquipmentWealth:false});
    const sheet=sliceCharacterFromBlueprint(JSON.parse(JSON.stringify(full)) as CharacterSheet,level);
    assert.equal(sheet.hasShieldBlock,true);
    assert.equal(sheet.shield,undefined);
    const actor=initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
    const pure={...actor,feats:[],hasShieldBlock:false};
    const grants=collectActionGrants(pure).filter(g=>g.actionId==='reaction:shield-block');
    assert.equal(grants.length,1);
    assert.equal(grants[0].source.id,target);
    assert.equal(grants[0].provenance,'class-progression');
    assert.equal(inheritedClassGrants(pure).grants.find(g=>g.sourceId===target)?.paths.length,1);
    assert.equal(collectActionGrants({...pure,hasShieldBlock:true,feats:[{id:'legacy-shield',name:'Shield Block',category:'Feature',level:1,summary:'Legacy Shield Block fixture',ruleStatus:'resolved'}]}).filter(g=>g.actionId==='reaction:shield-block').length,1);
    assert.equal(collectActionGrants({...pure,className:'Wizard'}).filter(g=>g.actionId==='reaction:shield-block').length,0);
  }
}
for(const cls of ['Fighter','Champion','Druid']){
  for(const shieldId of ['none','steel_shield']){
    const draft=createRecommendedDraft(cls,3);
    const sheet=buildCharacterSheetFromDraft({...draft,shieldId,selectedFeats:[]});
    assert.equal(sheet.hasShieldBlock,true);
    assert.equal(sheet.feats.filter(f=>f.name==='Shield Block').length,1);
    const actor=initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
    assert.equal(collectActionGrants(actor).filter(g=>g.actionId==='reaction:shield-block').length,1);
  }
}
for(const cls of ['Wizard','Rogue','Cleric','Magus'])assert.equal(classGrantsShieldBlock(cls,5),false);
console.log('Direct Shield Block class ownership across all eight roots, 40 imported reslices, equipment independence and duplicate grant rejection passed.');
