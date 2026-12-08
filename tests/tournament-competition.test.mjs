import { test } from 'node:test';
import { createCompetition, recordResult, groupStandings, finalGroupPairings, rankCircuit, planChampionshipQualification, completeChampionshipQualification, localGroupSchedule } from '../src/lib/campaigns/tournament/competition.mjs';

function requireCondition(ok, message) { if (!ok) throw new Error(message); }

function checkEqual(actual, expected) { requireCondition(JSON.stringify(actual)===JSON.stringify(expected), `Expected ${JSON.stringify(expected)}; got ${JSON.stringify(actual)}`); }

function checkThrows(fn) { let thrown=false; try{fn()}catch{thrown=true} requireCondition(thrown,"Expected rejection"); }

function testLocalGroup() {
  const ids=["player","iron-wall","scrapyard-saints","red-tide"];
  const schedule=localGroupSchedule(ids[0],ids.slice(1));
  let state=createCompetition(ids,schedule,ids);
  checkThrows(()=>finalGroupPairings(state));
  state=recordResult(state,{matchId:schedule[0].id,outcome:"b-win",differential:-2});
  checkEqual(recordResult(state,{matchId:schedule[0].id,outcome:"b-win",differential:-2})===state,true);
  checkThrows(()=>recordResult(state,{matchId:schedule[0].id,outcome:"draw"}));
  state=recordResult(state,{matchId:schedule[1].id,outcome:"draw"});
  state=recordResult(state,{matchId:schedule[2].id,outcome:"a-withdrawal"});
  state=recordResult(state,{matchId:schedule[3].id,outcome:"a-win",differential:1});
  checkEqual(finalGroupPairings(JSON.parse(JSON.stringify(state))),{championship:["iron-wall","scrapyard-saints"],placement:["red-tide","player"]});
  checkEqual(groupStandings(state).find(r=>r.teamId==="player").withdrawals,1);
}

function testWinningRoute() {
  const ids=["p","a","b","c"];const schedule=localGroupSchedule("p",["a","b","c"]);let state=createCompetition(ids,schedule,["c","b","a","p"]);
  for(const m of schedule)state=recordResult(state,{matchId:m.id,outcome:"a-win"});
  checkEqual(finalGroupPairings(state),{championship:["p","b"],placement:["a","c"]});
}

function testInvalid() {
  checkThrows(()=>createCompetition(["a","a"],[]));
  checkThrows(()=>createCompetition(["a","b","c"],[{id:"x",round:1,a:"a",b:"b"},{id:"y",round:1,a:"a",b:"c"}]));
  const state=createCompetition(["a","b"],[{id:"x",round:1,a:"a",b:"b"}]);
  checkThrows(()=>recordResult(state,{matchId:"other",outcome:"draw"}));
  checkThrows(()=>recordResult(state,{matchId:"x",outcome:"a-win",differential:-1}));
  checkThrows(()=>recordResult(state,{matchId:"x",outcome:"draw",differential:2}));
  checkEqual(groupStandings(recordResult(state,{matchId:"x",outcome:"double-withdrawal"})).map(r=>[r.points,r.withdrawals]),[[0,1],[0,1]]);
}

function testCircuit() {
  const ids=["a","b","c","d","e"];
  const results=Array.from({length:7},(_,i)=>({teamId:"a",regionId:`r${i}`,placement:"participant"}));
  results.push({teamId:"b",regionId:"r0",placement:"champion"},{teamId:"c",regionId:"r1",placement:"champion"});
  const ranked=rankCircuit(ids,results,ids);
  checkEqual(ranked.map(r=>[r.teamId,r.points]),[["b",12],["c",12],["a",12],["d",0],["e",0]]);
  results.push({teamId:"d",regionId:"r0",placement:"participant"},{teamId:"e",regionId:"r1",placement:"participant"});
  const updated=rankCircuit(ids,results,ids);
  const plan=planChampionshipQualification(updated,results,{ranked:1,regionalChampions:2,wildcard:1});
  checkEqual(plan.direct,[{teamId:"b",route:"ranked"},{teamId:"c",route:"regional-champion"}]);
  checkEqual(plan.wildcardSlots,2);
  checkEqual(plan.wildcardPool,["a","d","e"]);
  checkEqual(completeChampionshipQualification(plan,["a","e"]),[{teamId:"b",route:"ranked"},{teamId:"c",route:"regional-champion"},{teamId:"a",route:"wildcard"},{teamId:"e",route:"wildcard"}]);
  checkThrows(()=>completeChampionshipQualification(plan,["b","e"]));
  checkThrows(()=>rankCircuit(ids,[...results,results[0]]));
  checkThrows(()=>rankCircuit(ids,[...results,{teamId:"d",regionId:"r0",placement:"champion"}]));
}

test('testLocalGroup', testLocalGroup);
test('testWinningRoute', testWinningRoute);
test('testInvalid', testInvalid);
test('testCircuit', testCircuit);
