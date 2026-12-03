import test from 'node:test';
import assert from 'node:assert/strict';
import {compileDamageDice,materializeDamageDice} from './damage-dice.mjs';
const rule={key:'DamageDice',selector:['strike-damage','damage'],diceNumber:2,dieSize:'d6'};
const ctx={selectors:new Map([['strike-damage','strike']]),selectedSelector:'strike'};
const base={id:'pc:source:rule0',sourceId:'source',facts:new Map(),base:{type:'slashing',dieSize:'d8'},applicable:true};
test('preserve all three critical policies and precision type',()=>{
 for(const [critical,policy] of [[null,'normal'],[true,'critical-only'],[false,'never-double']]){
  const c=compileDamageDice({...rule,critical,category:'precision'},ctx);
  const p=materializeDamageDice(c,base);
  assert.equal(p.criticalPolicy,policy);assert.equal(p.count,2);assert.equal(p.sides,6);assert.equal(p.type,'slashing');assert.equal(p.category,'precision');
 }
});
test('deferred dice require facts and authoritative base when omitted',()=>{
 const c=compileDamageDice({...rule,diceNumber:'@weapon.dice',dieSize:null},ctx);
 assert.throws(()=>materializeDamageDice(c,base),/Missing/);
 const facts=new Map([['@weapon.dice',3]]);
 assert.equal(materializeDamageDice(c,{...base,facts}).sides,8);
 assert.throws(()=>materializeDamageDice(c,{...base,facts,base:null}),/Missing authoritative/);
 assert.equal(materializeDamageDice(c,{...base,applicable:false}),null);
 const bleed=compileDamageDice({...rule,damageType:'bleed'},ctx);
 assert.equal(materializeDamageDice(bleed,base).category,'persistent');
});
test('unknown selectors, alterations, dynamic types and unsupported predicate fail closed',()=>{
 for(const r of [{...rule,override:{upgrade:true}},{...rule,damageType:'{item|type}'},{...rule,critical:1},{...rule,selector:['strike-damage','strike-damage']},{...rule,category:'unknown'},{...rule,predicate:null},{...rule,predicate:[{not:'unknown'}]},{...rule,diceNumber:-1}])
  assert.equal(compileDamageDice(r,ctx).status,'unsupported');
 assert.equal(compileDamageDice(rule,{...ctx,selectedSelector:'other'}).code,'unbound-selector');
});
