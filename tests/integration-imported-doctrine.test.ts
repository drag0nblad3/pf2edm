import assert from 'node:assert/strict';
import {parsePathbuilderJson,sliceCharacterFromBlueprint,computePathbuilderUpdateMerge} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/combatEngine';
import {collectActionGrants} from '../src/lib/rules/imports/actionGrants';
import type {CharacterSheet,CombatEncounterData,ClericDoctrineChoice} from '../src/types/pf2e';
const base={name:'Cleric fixture',class:'Cleric',level:6,ancestry:'Human',abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},proficiencies:{fortitude:4,medium:2,light:2,unarmored:2},armor:[{name:'Breastplate',prof:'medium',dexCap:1,worn:true,pot:0,res:''}],acTotal:{acTotal:29,acItemBonus:4},specials:['Warpriest of Sarenrae'],weapons:[]};
const parse=(doctrine?:ClericDoctrineChoice,raw=base,targetLevel?:number)=>parsePathbuilderJson({build:raw},undefined,undefined,{clericDoctrine:doctrine,targetLevel,auditEquipmentWealth:false});
const encounter:CombatEncounterData={id:'import-doctrine',title:'Doctrine',subtitle:'Fixture',description:'Imported ownership',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
for(const doctrine of ['Warpriest','Cloistered Cleric'] as const){
 const full=parse(doctrine);
 assert.equal(full.ac,29);
 assert.equal(full.saves.fortitude,full.attributes.con+6+4);
 assert.equal(full.pathbuilderBlueprint?.clericDoctrine,doctrine);
 const war=doctrine==='Warpriest';
 for(const level of [1,2,3,4,5]){
  const slice=sliceCharacterFromBlueprint(JSON.parse(JSON.stringify(full)) as CharacterSheet,level);
  assert.equal(slice.subclass,doctrine);
  assert.equal(slice.saves.fortitude,slice.attributes.con+level+(war||level>=3?4:2));
  assert.equal(slice.ac,10+Math.min(slice.attributes.dex,1)+4+(war?level+2:0));
  assert.equal(slice.hasShieldBlock,war);
  const actor=initializeCombatants([slice],encounter,[]).find(c=>c.side==='pc')!;
  assert.equal(collectActionGrants(actor).filter(g=>g.actionId==='reaction:shield-block').length,Number(war));
 }
}
const unknown=parse(undefined,base,1);
assert.equal(unknown.subclass,undefined);
assert.equal(unknown.hasShieldBlock,false);
assert.equal(unknown.pathbuilderBlueprint?.clericDoctrine,undefined);
const foreign=parse('Warpriest',{...base,class:'Wizard'},1);
assert.equal(foreign.hasShieldBlock,false);
assert.equal(foreign.pathbuilderBlueprint?.clericDoctrine,undefined);
const capped=parse('Warpriest',{...base,proficiencies:{...base.proficiencies,fortitude:2}},1);
assert.equal(capped.saves.fortitude,capped.attributes.con+1+2);
assert.ok(capped.importReport?.warnings.some(x=>x.includes('below reviewed class rank')));
const existing=parse('Warpriest',base,1),incoming=parse('Cloistered Cleric',base,1);
const {merged,diffs}=computePathbuilderUpdateMerge(existing,incoming);
assert.equal(merged.id,existing.id);
assert.equal(merged.pathbuilderBlueprint?.clericDoctrine,'Cloistered Cleric');
assert.equal(merged.hasShieldBlock,false);
assert.ok(diffs.some(x=>x.field==='Confirmed Cleric doctrine'));
assert.equal(sliceCharacterFromBlueprint(merged,2).hasShieldBlock,false);
const cleared=computePathbuilderUpdateMerge(existing,unknown).merged;
assert.equal(cleared.pathbuilderBlueprint?.clericDoctrine,undefined);
assert.equal(cleared.hasShieldBlock,false);
console.log('Confirmed imported doctrine: source totals, levels 1–5, armor category, source cap, JSON reslice, foreign class, changed and removed choice passed.');
