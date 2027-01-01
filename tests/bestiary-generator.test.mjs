import test from 'node:test';
import assert from 'node:assert/strict';
import {convert,picks} from '../scripts/build-pf2e-bestiary.mjs';
import fs from 'node:fs';
const base=()=>({_id:'test',name:'Test',type:'npc',system:{details:{level:{value:1},publication:{license:'ORC',title:'Test'}},attributes:{hp:{max:24},ac:{value:15},speed:{value:35}},perception:{mod:7,senses:[]},saves:{fortitude:{value:6},reflex:{value:9},will:{value:5}},skills:{athletics:{base:6}},traits:{value:['animal']}},items:[{name:'Jaws',type:'melee',system:{bonus:{value:9},damageRolls:{x:{damage:'1d6+2',damageType:'piercing'}},range:null}}]});
test('numeric fields and stable ID',()=>{const c=convert(base(),'pack');assert.equal(c.id,'pack:test');assert.equal(c.hp,24);assert.equal(c.strikes[0].damageBonus,2);assert.equal(c.skills.athletics,6);});
test('keeps the open license and rejects invalid or unlicensed records',()=>{const d=base();d.system.details.publication.license='OGL';assert.equal(convert(d,'pack').license,'OGL');d.system.details.publication.license='';assert.equal(convert(d,'pack'),null);const e=base();delete e.system.saves.will;assert.equal(convert(e,'pack'),null);});
test('flags conditional defense and extra damage',()=>{const d=base();d.system.attributes.resistances=[{type:'fire',value:5,exceptions:['magic']}];d.items[0].system.damageRolls.y={damage:'1d4',damageType:'fire'};const c=convert(d,'pack');assert.equal(c.resistances.length,0);assert.equal(c.strikes[0].damageComponents.length,2);assert.equal(c.notes.length,2);});
test('ranged attack',()=>{const d=base();d.items[0].system.range={increment:60};assert.equal(convert(d,'pack').strikes[0].rangeIncrementFt,60);});

test('preserves all published attributes, alternate movement, languages and embedded mechanical source',()=>{
 const d=base();
 d.system.abilities=Object.fromEntries(['str','dex','con','int','wis','cha'].map((k,i)=>[k,{mod:i-2}]));
 d.system.details.languages={value:['common'],details:'telepathy'};
 d.system.details.publicNotes='Excluded lore';
 d.system.attributes.speed.otherSpeeds=[{type:'climb',value:20}];
 d.system.attributes.resistances=[{type:'physical',value:5,exceptions:['silver']}];
 d.items[0]._id='jaws';d.items[0].system.rules=[{key:'DamageDice',selector:'strike-damage',predicate:['target:trait:undead']}];
 const c=convert(d,'pack',{includeRawRules:true});
 assert.deepEqual(c.attributes,{str:-2,dex:-1,con:0,int:1,wis:2,cha:3});
 assert.deepEqual(c.alternateSpeeds,[{type:'climb',value:20}]);
 assert.deepEqual(c.languages,['common']);assert.equal(c.intelligenceMod,1);
 assert.deepEqual(c.rawRules.system.attributes.resistances,d.system.attributes.resistances);
 assert.deepEqual(c.rawRules.items[0].system.rules,d.items[0].system.rules);
 assert.equal(c.rawRules.system.details.publicNotes,undefined);
 assert.equal(d.system.details.publicNotes,'Excluded lore');
 assert.equal(convert(d,'pack').rawRules,undefined);
});

test('older packs import only the picked creatures',()=>{
 const pack=Object.keys(picks)[0],[id]=Object.keys(picks[pack]);
 assert.equal(convert(base(),pack),null);
 assert.equal(convert({...base(),_id:id},pack).id,`${pack}:${id}`);
});

// Admission is a shared catalog contract, not a campaign-specific roster.
// Check every explicitly admitted older-pack root against the materialized
// catalog, including the unique identity and matching pinned display name.
test('every explicitly picked older-pack creature is available under its stable source ID',()=>{
 const creatures=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/creatures.json',import.meta.url),'utf8'));
 for(const [pack,selected] of Object.entries(picks)){
  for(const [id,name] of Object.entries(selected)){
   const matches=creatures.filter(row=>row.id===pack+':'+id);
   assert.equal(matches.length,1,pack+':'+id);
   assert.equal(matches[0].name,name);
   assert.ok(['ORC','OGL'].includes(matches[0].license),name);
  }
 }
});
