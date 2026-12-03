import test from 'node:test';
import assert from 'node:assert/strict';
import {compileValue} from './dynamic-value.mjs';
const facts=new Map([['@actor.level',7],['@item.system.badge.value',2],['@actor.abilities.str.mod',-1]]);
test('direct facts and bounded arithmetic preserve precedence and signed values',()=>{
 for(const [value,expected] of [[3,3],['-2',-2],['@actor.level',7],['2 + @actor.level * 3',23],['(@actor.level + 2) * 3',27],['-@item.system.badge.value',-2],['floor(@actor.level / 2)',3],['ceil(@actor.level / 2)',4],['max(1, @actor.abilities.str.mod)',1],['min(3, abs(@actor.abilities.str.mod))',1]])
  assert.equal(compileValue(value).evaluate(facts),expected);
 assert.deepEqual(compileValue('@actor.level + @actor.level + @item.system.badge.value').references,['@actor.level','@item.system.badge.value']);
});
test('never evaluate unknown functions, dice, arbitrary access or unsupported syntax',()=>{
 for(const value of ['1d6 + @actor.level','random(@actor.level)','@actor.level; 2','@actor["level"]','@actor..level','@actor.level ** 2','@actor.level % 2','floor(@actor.level, 2)','@actor.level +','1+2',{brackets:[]},true,null])
  assert.throws(()=>compileValue(value));
});
test('missing, nonnumeric and nonfinite facts fail closed, not default zero',()=>{
 for(const value of [undefined,null,'7',NaN,Infinity])
  assert.throws(()=>compileValue('@actor.level').evaluate(new Map([['@actor.level',value]])),/Missing or invalid/);
 assert.throws(()=>compileValue('@actor.level').evaluate({actor:{level:7}}),/Map/);
 assert.throws(()=>compileValue('@actor.level / 0').evaluate(facts),/Invalid numeric/);
 assert.throws(()=>compileValue('@actor.level / 2').evaluate(facts),/safe integer/);
 assert.throws(()=>compileValue('@actor.level * 9007199254740991').evaluate(facts),/Invalid numeric/);
});
test('budget limits apply before evaluation',()=>{
 assert.throws(()=>compileValue('@actor.level + '.repeat(100)+'1'));
 assert.throws(()=>compileValue('('.repeat(20)+'@actor.level'+')'.repeat(20)),/Nesting/);
});
