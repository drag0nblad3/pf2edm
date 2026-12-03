import assert from 'node:assert/strict';
import {parsePathbuilderJson,sliceCharacterFromBlueprint,computePathbuilderUpdateMerge} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CharacterSheet,CombatEncounterData,WeaponGroup} from '../src/types/pf2e';
const weapon=(name:string,prof:string,attack?:number)=>({name,prof,die:'d8',pot:0,str:'',attack});
const raw=(className:string,level=8)=>({
  name:className+' fixture',class:className,level,ancestry:'Human',
  abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10},
  proficiencies:{simple:className==='Fighter'?4:2,martial:className==='Fighter'?4:0,advanced:className==='Fighter'?2:0,unarmed:className==='Fighter'?4:2},
  weapons:[weapon('Longsword','martial',31),weapon('Battle Axe','martial',27),weapon('Dagger','simple',20)],
});
const parse=(build:ReturnType<typeof raw>,targetLevel?:number,fighterWeaponGroup?:WeaponGroup)=>parsePathbuilderJson({build},undefined,undefined,{targetLevel,fighterWeaponGroup,auditEquipmentWealth:false});
const contribution=(sheet:CharacterSheet,index:number)=>{
  const w=sheet.weapons[index];
  return w.attackBonus-sheet.attributes[w.attackAttribute??'str']-(w.potency??0);
};
const encounter:CombatEncounterData={id:'import-weapon-rank',title:'Import rank',subtitle:'Fixture',description:'Source choice',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
for(const group of ['sword','axe','knife'] as const){
  const full=parse(raw('Fighter'),undefined,group);
  assert.deepEqual(full.weapons.map(w=>w.attackBonus),[31,27,20]);
  assert.equal(full.pathbuilderBlueprint?.fighterWeaponGroup,group);
  const saved=JSON.parse(JSON.stringify(full)) as CharacterSheet;
  const at4=sliceCharacterFromBlueprint(saved,4);
  assert.equal(at4.fighterWeaponGroup,undefined);
  assert.equal(at4.pathbuilderBlueprint?.fighterWeaponGroup,group);
  assert.deepEqual(at4.weapons.map((_,i)=>contribution(at4,i)),[8,8,8]);
  const at5=sliceCharacterFromBlueprint(JSON.parse(JSON.stringify(at4)),5);
  assert.equal(at5.fighterWeaponGroup,group);
  assert.deepEqual(at5.weapons.map((_,i)=>contribution(at5,i)),['sword','axe','knife'].map(g=>g===group?11:9));
  const actor=initializeCombatants([at5],encounter,[]).find(a=>a.side==='pc')!;
  assert.deepEqual(actor.weapons.map(w=>w.attackBonus),at5.weapons.map(w=>w.attackBonus));
  const incoming=parse(raw('Fighter'),5,'axe');
  const updated=computePathbuilderUpdateMerge(at5,incoming).merged;
  assert.equal(updated.fighterWeaponGroup,'axe');
  assert.equal(updated.pathbuilderBlueprint?.fighterWeaponGroup,'axe');
  assert.deepEqual(updated.weapons.map((_,i)=>contribution(updated,i)),[9,11,9]);
  const unconfirmed=computePathbuilderUpdateMerge(at5,parse(raw('Fighter'),5)).merged;
  assert.equal(unconfirmed.fighterWeaponGroup,undefined);
  assert.equal(unconfirmed.pathbuilderBlueprint?.fighterWeaponGroup,undefined);
}
const noChoice=parse(raw('Fighter'),5);
assert.deepEqual(noChoice.weapons.map((_,i)=>contribution(noChoice,i)),[9,9,9]);
const unknown=raw('Fighter');
unknown.weapons[0]=weapon('Custom Sword','martial',31);
assert.equal(contribution(parse(unknown,5,'sword'),0),9,'display heuristic cannot authorize group mastery');
const capped=raw('Fighter');capped.proficiencies.martial=2;
assert.equal(contribution(parse(capped,5,'sword'),0),7,'explicit below-base rank cap remains authoritative');
for(const name of ['Wizard','Druid','Monk','Sorcerer','Summoner','Witch','Kineticist']){
  const build=raw(name);
  const sheet=parse(build,5,'sword');
  assert.equal(sheet.fighterWeaponGroup,undefined);
  assert.equal(contribution(sheet,0),0);
  assert.equal(contribution(sheet,1),0);
  assert.equal(contribution(sheet,2),7,'explicit imported trained cap');
  assert.deepEqual(parse(build).weapons.map(w=>w.attackBonus),[31,27,20],'opaque totals are preserved');
}
const advanced=raw('Fighter');
advanced.weapons=[weapon('Longsword','advanced',31)];
assert.equal(contribution(parse(advanced,5,'sword'),0),7,'category/name mismatch cannot authorize group increase');
const absent=raw('Wizard');
delete (absent.proficiencies as Partial<typeof absent.proficiencies>).martial;
assert.equal(contribution(parse(absent,5),0),0,'missing category rank does not borrow simple rank');
console.log('Imported category rank, exact group, explicit cap, source-level totals, encounter, reslice and update boundaries passed.');
