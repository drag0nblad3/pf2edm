import test from 'node:test';
import assert from 'node:assert/strict';
import {compileNaturalStrike,materializeNaturalStrike} from './unarmed-strike.mjs';
const rule={key:'Strike',category:'unarmed',group:'brawling',label:'Jaws',baseType:'jaws',damage:{base:{dice:1,die:'d6',damageType:'piercing'}},traits:['finesse']};
const bindings={labels:new Map([['Jaws','Jaws']]),baseTypes:new Set(['jaws'])};
test('natural Strike maps an exact reviewed identity and derives unarmed weapon stats',()=>{
 const c=compileNaturalStrike(rule,bindings);
 assert.equal(c.status,'candidate');
 const w=materializeNaturalStrike(c,{id:'source:1',level:5,rank:4,str:2,dex:4,specialization:2,thief:false});
 assert.equal(w.attackBonus,13);assert.equal(w.damageBonus,4);assert.equal(w.attackAttribute,'dex');
 assert.deepEqual(w.traits,['Finesse','Unarmed']);assert.equal(w.handsRequired,0);assert.equal(w.damageDice,1);assert.equal(w.potency,0);
 assert.equal(materializeNaturalStrike(c,{id:'source:2',level:5,rank:0,str:2,dex:4,specialization:0,thief:true}).attackBonus,4);
 assert.equal(materializeNaturalStrike(c,{id:'source:2',level:5,rank:2,str:2,dex:4,specialization:0,thief:true}).damageBonus,4);
});
test('reject transformations, unsupported traits, ranged, dynamic and unbound natural attack rules',()=>{
 for(const r of [{...rule,replaceAll:true},{...rule,fist:true},{...rule,range:{increment:30}},{...rule,attackModifier:20},{...rule,traits:['grapple']},{...rule,traits:['finesse','finesse']},{...rule,baseType:'other'},{...rule,slug:'other'},{...rule,predicate:['stance']},{...rule,damage:{base:{...rule.damage.base,dice:'@actor.level'}}},{...rule,damage:{base:{...rule.damage.base,modifier:2}}}])assert.notEqual(compileNaturalStrike(r,bindings).status,'candidate',JSON.stringify(r));
 assert.equal(compileNaturalStrike(rule).status,'unsupported');
 assert.equal(compileNaturalStrike({...rule,ignored:true},bindings).status,'disabled');
});
