import test from 'node:test';
import assert from 'node:assert/strict';
import {compileValue} from './dynamic-value.mjs';
import {compileDieSize} from './die-size.mjs';
import {compileDamageDice,materializeDamageDice} from './damage-dice.mjs';
const sly='ternary(gte(@actor.level,14),ternary(gte(@actor.flags.system.sneakAttackDamage.number,3),2,1),1)';
const artery='match(when(lte(@actor.system.skills.medicine.rank, 3), "d6"), when(gte(@actor.system.skills.medicine.rank, 4), "d10"))';
test('typed conditional arithmetic matches reviewed Sly Striker breakpoints',()=>{
 const c=compileValue(sly);
 for(let level=1;level<=20;level++)for(let dice=0;dice<=6;dice++){
  const facts=new Map([['@actor.level',level],['@actor.flags.system.sneakAttackDamage.number',dice]]);
  assert.equal(c.evaluate(facts),level>=14&&dice>=3?2:1);
 }
 assert.throws(()=>c.evaluate(new Map([['@actor.level',1]])),/Missing/);
});
test('boolean conditions never implicitly become numbers',()=>{
 for(const raw of ['gte(@actor.level,14)','1+gte(@actor.level,14)','ternary(@actor.level,1,2)','ternary(gte(@actor.level,14),gte(@actor.level,1),2)','floor(gte(@actor.level,14))'])
  assert.throws(()=>compileValue(raw),/type|operand|arguments|condition/i);
 assert.equal(compileValue('gte(@actor.level,14)',{resultKind:'boolean'}).evaluate(new Map([['@actor.level',14]])),true);
});
test('conditional dice retain exact medicine rank bounds and fail on ambiguous matches',()=>{
 const c=compileDieSize(artery),facts=rank=>new Map([['@actor.system.skills.medicine.rank',rank]]);
 for(let rank=0;rank<=4;rank++)assert.equal(c.evaluate(facts(rank)),rank===4?'d10':'d6');
 assert.throws(()=>c.evaluate(new Map()),/Missing/);
 assert.throws(()=>c.evaluate(facts(3.5)),/ambiguous-die-match/);
 assert.throws(()=>compileDieSize('match(when(gte(@x,1), "d6"), when(lte(@x,2), "d8"))').evaluate(new Map([['@x',1]])),/ambiguous-die-match/);
 assert.throws(()=>compileDieSize('match(when(gte(@x,1), "d20"))'),/unsupported/);
});
test('damage materialization resolves count and die independently with explicit facts',()=>{
 const r={key:'DamageDice',selector:'strike-damage',diceNumber:sly,dieSize:artery,category:'precision'};
 const c=compileDamageDice(r,{selectors:new Map([['strike-damage','strike']]),selectedSelector:'strike'});
 assert.equal(c.status,'candidate');
 const result=materializeDamageDice(c,{id:'1',sourceId:'feat',base:{type:'slashing',dieSize:'d8'},applicable:true,facts:new Map([['@actor.level',14],['@actor.flags.system.sneakAttackDamage.number',3],['@actor.system.skills.medicine.rank',4]])});
 assert.equal(result.count,2);assert.equal(result.sides,10);
});
