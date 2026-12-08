import test from 'node:test';
import assert from 'node:assert/strict';
import {readSessionSource} from './starstone-session-source.mjs';
import {melodySolved,transferPressure,pressureSolved,triangulationSolved,decodeCipher,cipherSolved,routeProgress,routeSolved,bypassOutcome} from '../src/lib/optionalPuzzleMechanics.ts';
const files=['initialCampaign','sessionTwo','sessionThree','sessionFour','sessionFive','sessionSix'];
const sources=files.map(readSessionSource);
const puzzles=sources.map(s=>s.match(/optionalPuzzle:\s*\{[\s\S]*?\n      \},/)[0]);
const mechanics=puzzles.slice(1).map(s=>JSON.parse(s.match(/mechanic: (\{[^\n]+\}),\n/)[1]));
test('five distinct, solvable mechanics plus original S1 dial puzzle',()=>{
 assert.match(puzzles[0],/dials:\s*\[\s*\{/);
 assert.doesNotMatch(puzzles[0],/mechanic:/);
 assert.deepEqual(mechanics.map(x=>x.kind),['melody','pressure','triangulation','cipher','route']);
 const [m,g,t,c,r]=mechanics;
 assert.ok(melodySolved(m,m.target));assert.equal(melodySolved(m,m.target.slice().reverse()),false);
 assert.equal(melodySolved(m,m.target.slice(1)),false);
 let v=transferPressure(g.initial,0,1);v=transferPressure(v,0,1);v=transferPressure(v,2,1);
 assert.ok(pressureSolved(g,v,3));assert.equal(pressureSolved(g,v,5),false);assert.equal(transferPressure(v,0,0),v);
 assert.equal(v.reduce((a,b)=>a+b,0),g.initial.reduce((a,b)=>a+b,0));
 const solutions=[];for(let y=0;y<t.size;y++)for(let x=0;x<t.size;x++)if(triangulationSolved(t,x,y))solutions.push([x,y]);
 assert.deepEqual(solutions,[[3,1]]);assert.equal(triangulationSolved(t,-1,1),false);
 assert.equal(decodeCipher(c),'PORT');assert.ok(cipherSolved(c,'port'));assert.equal(cipherSolved(c,'SRUW'),false);
 const path=['ledge','arch','wreck','cache','wreck','arch','ledge'];
 assert.ok(routeSolved(r,path));assert.equal(routeProgress(r,path).time,8);
 assert.equal(routeSolved(r,['ledge','lights','cache','lights','ledge']),false);
 assert.equal(routeSolved(r,['ledge','arch','wreck','cache']),false);
});
test('all six bypass checks are Very Hard or harder, and only failure gives a hint',()=>{
 const baseDCs=[16,16,18,19,20,22];
 for(let i=0;i<puzzles.length;i++){
   assert.ok(Number(puzzles[i].match(/bypassDc:\s*(\d+)/)[1])>=baseDCs[i]+5);
   assert.match(puzzles[i],/failureHint:\s*"[^"]+"/);
   assert.match(puzzles[i],/setsFlagOnSolve:/);assert.match(puzzles[i],/lootReward:/);
 }
 assert.deepEqual(bypassOutcome('criticalSuccess','clue'),{solved:true,hint:undefined});
 assert.deepEqual(bypassOutcome('success','clue'),{solved:true,hint:undefined});
 assert.deepEqual(bypassOutcome('failure','clue'),{solved:false,hint:'clue'});
 assert.deepEqual(bypassOutcome('criticalFailure','clue'),{solved:false,hint:undefined});
});

test('each session uses a distinct thematic bypass skill',()=>{
 assert.deepEqual(puzzles.map(p=>p.match(/bypassSkill:\s*'([a-z]+)'/)[1]),['occultism','performance','crafting','society','thievery','nature']);
});

test('later Starstone puzzle bypasses are Very Hard and the switchyard has a valid round trip',()=>{
  for (const [name, id, dc] of [
    ['sessionTen','puz-s10-switchyard-route',31],
    ['sessionTwelve','puz-s12-emerald-chime',32],
    ['sessionEighteen','puz-s18-grand-escapement-chronometer',39],
    ['sessionTwenty','puz-s20-abyssal-ballast-valves',40],
  ]) {
    const source=readSessionSource(name);
    const puzzle=source.slice(source.indexOf("id: '"+id+"'"));
    assert.equal(Number(puzzle.match(/bypassDc: (\d+)/)[1]),dc);
  }
  const src=readSessionSource('sessionTen');
  const puzzle=src.slice(src.indexOf("id: 'puz-s10-switchyard-route'"),src.indexOf("setsFlagOnSolve: 's10_rail_route_solved'"));
  const passages=[...puzzle.matchAll(/\{ from: '([^']+)', to: '([^']+)', cost: (\d+), closesAt: (\d+) \}/g)]
    .map(([,from,to,cost,closesAt])=>({from,to,cost:Number(cost),closesAt:Number(closesAt)}));
  assert.equal(passages.length,6);
  assert.equal(new Set(passages.map(p=>[p.from,p.to].sort().join(':'))).size,passages.length);
  const route={kind:'route',start:'platform',cache:'armory_car',budget:8,passages,places:[]};
  assert.ok(routeSolved(route,['platform','coal_spur','armory_car','signal_gantry','turntable','platform']));
  assert.ok(!routeSolved(route,['platform','coal_spur','armory_car','coal_spur','platform']));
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
