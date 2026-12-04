import assert from 'node:assert/strict';
import {createRecommendedDraft, buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {parsePathbuilderJson, sliceCharacterFromBlueprint} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CharacterSheet, CombatEncounterData} from '../src/types/pf2e';

type Stat = 'fortitude' | 'reflex' | 'will' | 'perception';
// Boundary regressions for the focused correction; the separate Agent D
// archive-backed audit is the independent minimum-rank oracle.
const cases: Array<[string, Stat, number]> = [
  ['Cleric','perception',5], ['Bard','reflex',3],
  ['Druid','fortitude',3], ['Druid','perception',3],
  ['Sorcerer','fortitude',5], ['Summoner','perception',3],
  ['Magus','reflex',5], ['Swashbuckler','fortitude',3],
  ['Thaumaturge','reflex',3], ['Witch','fortitude',5],
  ['Kineticist','will',3],
];
const rank = (sheet: CharacterSheet, stat: Stat) => {
  if (stat === 'perception') return sheet.perception - sheet.attributes.wis - sheet.level;
  return sheet.saves[stat] - sheet.attributes[stat === 'fortitude' ? 'con' : stat === 'reflex' ? 'dex' : 'wis'] - sheet.level;
};
const encounter: CombatEncounterData = {
  id:'early-rank-regression', title:'Rank regression', subtitle:'Fixture', description:'Rank boundary',
  severity:'Low', xpReward:0, gridWidth:12, gridHeight:12, ambientLight:'bright',
  terrainTiles:[], pcSpawns:[{x:1,y:1}], enemies:[],
};
for (const [className, stat, gate] of cases) {
  const raw = {
    name: className + ' rank fixture', class: className, level: 6, ancestry:'Human',
    abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},
    proficiencies:{fortitude:4,reflex:4,will:4,perception:4},
  };
  const imported = parsePathbuilderJson({build:raw});
  for (const level of [1,2,3,4,5]) {
    const expected = level >= gate ? 4 : 2;
    const draft = createRecommendedDraft(className,level);
    const sheet = buildCharacterSheetFromDraft({...draft,selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
    assert.equal(rank(sheet,stat),expected,className+' builder '+stat+' L'+level);
    const actor = initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc');
    assert.ok(actor);
    assert.equal(stat==='perception'?actor.perception:actor.saves[stat],stat==='perception'?sheet.perception:sheet.saves[stat]);
    const restored = JSON.parse(JSON.stringify(imported)) as CharacterSheet;
    const sliced = sliceCharacterFromBlueprint(restored,level);
    assert.equal(rank(sliced,stat),expected,className+' reslice '+stat+' L'+level);
  }
  const capped = parsePathbuilderJson({build:{...raw,proficiencies:{...raw.proficiencies,[stat]:2}}},undefined,undefined,{targetLevel:5});
  assert.equal(rank(capped,stat),2,className+' explicit imported cap '+stat);
  const opaque = parsePathbuilderJson({build:{...raw,proficiencies:{...raw.proficiencies,[stat]:6}}});
  assert.equal(rank(opaque,stat),6,className+' unsliced imported rank retained '+stat);
}
console.log('11 reviewed rank edges: builder, encounter, serialized import/reslice and provenance boundaries passed.');

 
// Native level-three land-Speed features: actual builder -> encounter -> path search.
// No extra status bonus on an opaque imported baseline, another class, or an armored Monk.
import {buildTileMap} from '../src/lib/rules/combat/gridGeometry';
import {computeReachableCells,nativeClassLandSpeedBonus} from '../src/lib/rules/combat/reachability';
import type {Combatant} from '../src/types/pf2e';
const speedEncounter={...encounter,gridWidth:24,gridHeight:4};
const speedTiles=buildTileMap(speedEncounter.terrainTiles);
function speedActor(className:string,level:number,armorId?:string){
 const draft=createRecommendedDraft(className,level);
 const sheet=buildCharacterSheetFromDraft({...draft,...(armorId?{armorId}:{}),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
 const actor=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc');
 assert.ok(actor);
 return {sheet,actor};
}
function reaches(actor:Combatant,extra:number){
 const cells=computeReachableCells(actor,speedEncounter,speedTiles,[actor],'stride');
 const x=actor.x+(actor.speedFt+extra)/5;
 assert.equal(cells.get(x+','+actor.y)?.cost,actor.speedFt+extra);
 assert.equal(cells.has((x+1)+','+actor.y),false);
}
for(const level of [1,2,3]){
 const monk=speedActor('Monk',level,'explorers_clothing');
 assert.equal(monk.sheet.feats.some(f=>f.name==='Incredible Movement'),level>=3);
 assert.equal(nativeClassLandSpeedBonus(monk.actor),level>=3?10:0);
 reaches(monk.actor,level>=3?10:0);
 const barbarian=speedActor('Barbarian',level);
 assert.equal(barbarian.sheet.feats.some(f=>f.name==='Furious Footfalls'),level>=3);
 // Initiative can apply Quick-Tempered automatically; explicitly test both states.
 const calm={...barbarian.actor,conditions:barbarian.actor.conditions.filter(c=>c.name!=='Raging')};
 const raging:Combatant={...calm,conditions:[...calm.conditions,{name:'Raging',value:1}]};
 reaches(calm,level>=3?5:0);
 reaches(raging,level>=3?10:0);
 reaches({...calm,conditions:[...calm.conditions,{name:'Bosun Command Speed',value:1}]},10);
}
const armored=speedActor('Monk',3,'leather');
reaches(armored.actor,0);
const monk=speedActor('Monk',3,'unarmored');
reaches({...monk.actor,nativeClassLandSpeed:undefined},0);
reaches({...monk.actor,className:'Rogue'},0);
reaches(JSON.parse(JSON.stringify(monk.actor)),10);
const opaque=initializeCombatants([{...monk.sheet,source:'pathbuilder'}],speedEncounter,[]).find(c=>c.side==='pc');
assert.ok(opaque);
reaches(opaque,0);
console.log('Level 3 native class land-Speed acquisition, movement and status stacking regressions passed.');
