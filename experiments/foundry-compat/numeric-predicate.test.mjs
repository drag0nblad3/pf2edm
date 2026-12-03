import test from 'node:test';
import assert from 'node:assert/strict';
import {lowerNumericPredicate} from './numeric-predicate.mjs';

// Independent test oracle for the native all/any/not/option output. This
// is deliberately test-only; production continues to use matchesPredicate.
function matches(p,active){
 if('all' in p)return p.all.every(x=>matches(x,active));
 if('any' in p)return p.any.some(x=>matches(x,active));
 if('not' in p)return !matches(p.not,active);
 if('option' in p)return active.includes(p.option);
 throw Error('Unexpected native predicate');
}
function check(raw,domains,expected,options=new Map(),active=[]){
 const lowered=lowerNumericPredicate(raw,{domains:new Map(domains),options});
 assert.equal(lowered.status,'candidate');
 assert.equal(matches(lowered.predicate,[...active,...lowered.activeOptions]),expected);
}
test('all numeric comparison operators, multiple values, and known empty domains',()=>{
 const domains=[['actor:level',[2,6]],['target:level',[3,5]],['empty',[]]];
 for(const [raw,expected] of [
  [{gt:['actor:level','target:level']},true],
  [{gte:['actor:level',6]},true],
  [{lt:['actor:level','target:level']},true],
  [{lte:['actor:level',2]},true],
  [{gt:['target:level','actor:level']},false],
  [{lt:['target:level','actor:level']},false],
  [{gt:['actor:level','empty']},false],
  [{gt:['empty',1]},false],
  [{gte:['5',5]},true],
  [{gt:['-1.5',-2]},true],
  [{not:{gt:['empty',1]}},true]
 ])check([raw],domains,expected);
});
test('native boolean and equality lowering compose with comparisons',()=>{
 const d=[['actor:level',[5]]], options=new Map([['action:trip','action:trip'],['actor:rank:2','rank:2']]);
 const raw=[{if:'action:trip',then:{and:[{gt:['actor:level',4]},{eq:['actor:rank',2]}]}}];
 check(raw,d,true,options,['action:trip','rank:2']);
 check(raw,d,false,options,['action:trip']);
 check(raw,d,true,options,[]);
 check([{xor:[{gte:['actor:level',5]},{lt:['actor:level',5]}]}],d,true);
});
test('incomplete or malformed domains block even under negation and short circuits',()=>{
 for(const raw of [
  [{not:{gt:['missing',1]}}],
  [{or:[{eq:['a','a']},{gt:['missing',0]}]}],
  [{gt:['actor:.*',0]}],
  [{gt:['1e2',0]}],
  [{gt:['actor:level',Infinity]}],
  [{gt:[2,1]}],
  [{gt:['actor:level','@actor.level']}],
  [{unknown:'x'}]
 ])assert.equal(lowerNumericPredicate(raw,{domains:new Map([['actor:level',[5]]])}).status,'unsupported');
 assert.equal(lowerNumericPredicate([{gt:['actor:level',1]}],{domains:new Map([['actor:level',[NaN]]])}).status,'unsupported');
 assert.equal(lowerNumericPredicate([{gt:['actor:level',1]}],{domains:new Map([['actor:level',Array(1)]])}).status,'unsupported');
});
test('synthetic options never alias user-supplied options or equality statements',()=>{
 for(const raw of [
  [{gt:['2',1]},'experiment:numeric:0'],
  [{gt:['2',1]},{eq:['experiment:numeric',0]}]
 ])assert.equal(lowerNumericPredicate(raw).status,'unsupported');
 assert.equal(lowerNumericPredicate([],{options:new Map([['x','experiment:numeric:0']])}).status,'unsupported');
});
