import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {melodySolved,transferPressure,pressureSolved,triangulationSolved,decodeCipher,cipherSolved,routeProgress,routeSolved,bypassOutcome} from '../src/lib/optionalPuzzleMechanics.ts';
const files=['initialCampaign','sessionTwo','sessionThree','sessionFour','sessionFive','sessionSix'];
const sources=files.map(file=>readFileSync(new URL('../src/data/'+file+'.ts',import.meta.url),'utf8'));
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
