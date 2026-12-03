import assert from 'node:assert/strict';
import {getClassWeaponRank, isFighterWeaponGroup} from '../src/lib/pf2eClassProgression';
import {createRecommendedDraft,buildCharacterSheetFromDraft,WEAPON_CATALOG} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CharacterSheet,CombatEncounterData,WeaponGroup} from '../src/types/pf2e';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';

const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const archive=loadArchive(root);
type Source={name:string;type:string;system:{category?:string;group?:string;level?:{value:number}}};
const pack=(archive.manifest.packs as {pack:string;source:{files:{file:string}[]}}[]).find(p=>p.pack==='equipment');
assert.ok(pack);
const source=pack.source.files.flatMap(f=>readFileSync(root+f.file,'utf8').trim().split('\n').map(line=>JSON.parse(line) as Source));
for(const item of WEAPON_CATALOG){
  if(item.category==='unarmed')continue; // Native unarmed attack, not physical equipment.
  const matches=source.filter(r=>r.type==='weapon'&&r.name===item.name&&r.system.level?.value===0);
  assert.ok(matches.some(r=>r.system.category===item.category&&r.system.group===item.group),item.name+' source category and group');
}
const encounter:CombatEncounterData={id:'weapon-rank-regression',title:'Weapon rank',subtitle:'Fixture',description:'Selected group boundaries',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
const clean=(name:string,level:number)=>({...createRecommendedDraft(name,level),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
const contribution=(sheet:CharacterSheet,id:string)=>{
  const w=sheet.weapons.find(x=>x.id==='wpn-b-'+id)!;assert.ok(w,id);
  return w.attackBonus-sheet.attributes[w.attackAttribute??'str']-(w.potency??0);
};
for(const name of ['Wizard','Druid','Monk','Sorcerer','Summoner','Witch','Kineticist']){
  for(const level of [1,2,3,4,5]){
    const sheet=buildCharacterSheetFromDraft({...clean(name,level),primaryWeaponId:'longsword',secondaryWeaponId:'dagger'});
    assert.equal(contribution(sheet,'longsword'),0,name+' untrained L'+level);
    assert.equal(contribution(sheet,'dagger'),level+(name==='Monk'&&level===5?4:2));
  }
}
for(const group of ['sword','axe','brawling'] as const){
  for(const level of [4,5,13]){
    const sheet=buildCharacterSheetFromDraft({...clean('Fighter',level),fighterWeaponGroup:group,primaryWeaponId:'longsword',secondaryWeaponId:'battleaxe'});
    const base=level>=13?6:4;
    assert.equal(contribution(sheet,'longsword'),level+base+(level>=5&&group==='sword'?2:0));
    assert.equal(contribution(sheet,'battleaxe'),level+base+(level>=5&&group==='axe'?2:0));
    const saved=JSON.parse(JSON.stringify(sheet)) as CharacterSheet;
    assert.equal(saved.fighterWeaponGroup,level>=5?group:undefined);
    const actor=initializeCombatants([saved],encounter,[]).find(a=>a.side==='pc')!;
    assert.deepEqual(actor.weapons.map(w=>w.attackBonus),saved.weapons.map(w=>w.attackBonus));
  }
}
assert.equal(getClassWeaponRank('Fighter',5,'advanced','axe','axe'),4);
assert.equal(getClassWeaponRank('Fighter',5,'advanced','axe','sword'),2);
assert.equal(getClassWeaponRank('Fighter',5,'unarmed','brawling','brawling'),6);
assert.equal(getClassWeaponRank('Fighter',5,'martial','axe'),4);
assert.equal(getClassWeaponRank('Fighter',5,'martial','axe','invalid' as WeaponGroup),4);
assert.equal(isFighterWeaponGroup('other'),false);
const nonFighter=buildCharacterSheetFromDraft({...clean('Rogue',5),fighterWeaponGroup:'axe'});
assert.equal(nonFighter.fighterWeaponGroup,undefined);
console.log('Catalog source categories, untrained checks, Fighter group selection and encounter/save boundaries passed.');
