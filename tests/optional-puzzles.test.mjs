import test from 'node:test';
import assert from 'node:assert/strict';
import {melodySolved,transferPressure,pressureSolved,triangulationSolved,decodeCipher,cipherSolved,routeProgress,routeSolved,bypassOutcome} from '../src/lib/optionalPuzzleMechanics.ts';

// Small synthetic contracts, independent of which puzzle the campaign author
// places in a session, its solution, its reward or its selected bypass DC.
test('melody requires the complete ordered sequence',()=>{
 const m={kind:'melody',target:['a','b','c']};
 assert.ok(melodySolved(m,['a','b','c']));
 assert.equal(melodySolved(m,['c','b','a']),false);
 assert.equal(melodySolved(m,['a','b']),false);
});
test('pressure transfer conserves units and respects the move budget',()=>{
 const g={kind:'pressure',initial:[2,0,1],target:[0,3,0],maxMoves:3};
 let v=transferPressure(g.initial,0,1);v=transferPressure(v,0,1);v=transferPressure(v,2,1);
 assert.ok(pressureSolved(g,v,3));assert.equal(pressureSolved(g,v,4),false);
 assert.equal(transferPressure(v,0,0),v);assert.equal(transferPressure(v,0,1),v);
 assert.equal(v.reduce((a,b)=>a+b,0),g.initial.reduce((a,b)=>a+b,0));
});
test('triangulation requires intersecting forward bearings within the board',()=>{
 const t={kind:'triangulation',size:5,bearings:[{x:0,y:1,dx:1,dy:0},{x:3,y:4,dx:0,dy:-1}]};
 const solutions=[];for(let y=0;y<t.size;y++)for(let x=0;x<t.size;x++)if(triangulationSolved(t,x,y))solutions.push([x,y]);
 assert.deepEqual(solutions,[[3,1]]);assert.equal(triangulationSolved(t,-1,1),false);
});
test('cipher decoding wraps letters and normalizes an answer',()=>{
 const c={kind:'cipher',ciphertext:'CDE',shift:3};
 assert.equal(decodeCipher(c),'ZAB');assert.ok(cipherSolved(c,' zab '));assert.equal(cipherSolved(c,'CDE'),false);
});
test('route requires a reachable cache, return trip, and legal edge deadlines',()=>{
 const r={kind:'route',start:'a',cache:'c',budget:8,passages:[
  {from:'a',to:'b',cost:2,closesAt:8},{from:'b',to:'c',cost:2,closesAt:8},
  {from:'a',to:'c',cost:3,closesAt:3}]};
 assert.ok(routeSolved(r,['a','b','c','b','a']));
 assert.equal(routeProgress(r,['a','b','c','b','a']).time,8);
 assert.equal(routeSolved(r,['a','c','a']),false);
 assert.equal(routeSolved(r,['a','b','c']),false);
 assert.equal(routeSolved(r,['a','missing','a']),false);
});
test('bypass grants a hint only on ordinary failure',()=>{
 assert.deepEqual(bypassOutcome('criticalSuccess','clue'),{solved:true,hint:undefined});
 assert.deepEqual(bypassOutcome('success','clue'),{solved:true,hint:undefined});
 assert.deepEqual(bypassOutcome('failure','clue'),{solved:false,hint:'clue'});
 assert.deepEqual(bypassOutcome('criticalFailure','clue'),{solved:false,hint:undefined});
});

import {puzzleAttemptFlag,puzzleAttemptBudget} from '../src/lib/optionalPuzzleMechanics.ts';
test('direct mechanism attempts persist independently of the one-time skill bypass',()=>{
 const id='puz-s2-example',one=puzzleAttemptFlag(id,1),two=puzzleAttemptFlag(id,2),three=puzzleAttemptFlag(id,3);
 assert.deepEqual(puzzleAttemptBudget(id,undefined,[]),{limit:3,remaining:3,nextFlag:one});
 const flags=[one,one,'puzzle-bypass-attempt:'+id,'puzzle-bypass-hint:'+id,puzzleAttemptFlag('other',2),puzzleAttemptFlag(id,99),'puzzle-mechanism-attempt:'+id+':02'];
 assert.deepEqual(puzzleAttemptBudget(id,3,flags),{limit:3,remaining:2,nextFlag:two});
 assert.deepEqual(puzzleAttemptBudget(id,3,[...flags,three]),{limit:3,remaining:1,nextFlag:two});
 assert.deepEqual(puzzleAttemptBudget(id,3,[...flags,two,three]),{limit:3,remaining:0,nextFlag:undefined});
 assert.equal(puzzleAttemptBudget(id,0,[]).remaining,0);
 assert.equal(puzzleAttemptBudget(id,-1,[]).remaining,0);
});
