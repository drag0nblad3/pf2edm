import test from 'node:test';
import assert from 'node:assert/strict';
import {convert} from '../scripts/build-pf2e-bestiary.mjs';
const base=()=>({_id:'test',name:'Test',type:'npc',system:{details:{level:{value:1},publication:{license:'ORC',title:'Test'}},attributes:{hp:{max:24},ac:{value:15},speed:{value:35}},perception:{mod:7,senses:[]},saves:{fortitude:{value:6},reflex:{value:9},will:{value:5}},skills:{athletics:{base:6}},traits:{value:['animal']}},items:[{name:'Jaws',type:'melee',system:{bonus:{value:9},damageRolls:{x:{damage:'1d6+2',damageType:'piercing'}},range:null}}]});
test('numeric fields and stable ID',()=>{const c=convert(base(),'pack');assert.equal(c.id,'pack:test');assert.equal(c.hp,24);assert.equal(c.strikes[0].damageBonus,2);assert.equal(c.skills.athletics,6);});
test('rejects invalid and non-ORC records',()=>{const d=base();d.system.details.publication.license='OGL';assert.equal(convert(d,'pack'),null);const e=base();delete e.system.saves.will;assert.equal(convert(e,'pack'),null);});
test('flags conditional defense and extra damage',()=>{const d=base();d.system.attributes.resistances=[{type:'fire',value:5,exceptions:['magic']}];d.items[0].system.damageRolls.y={damage:'1d4',damageType:'fire'};const c=convert(d,'pack');assert.equal(c.resistances.length,0);assert.equal(c.strikes[0].damageComponents.length,2);assert.equal(c.notes.length,2);});
test('ranged attack',()=>{const d=base();d.items[0].system.range={increment:60};assert.equal(convert(d,'pack').strikes[0].rangeIncrementFt,60);});

test('preserves published intelligence including zero and negative modifiers',()=>{for(const mod of [-5,-4,0,6]){const d=base();d.system.abilities={int:{mod}};assert.equal(convert(d,'pack').intelligenceMod,mod);}assert.equal(convert(base(),'pack').intelligenceMod,undefined);});
