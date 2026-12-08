import {test} from 'node:test';
import {createTerritoryScore,scoreTerritoryRound,createRelicScore,recordSecuredRelic,closeRelicRound} from '../src/lib/campaigns/tournament/objectiveScoring.mjs';

function requireCondition(ok,msg){if(!ok)throw Error(msg);}

function eq(a,b){requireCondition(JSON.stringify(a)===JSON.stringify(b),`Expected ${JSON.stringify(b)}; got ${JSON.stringify(a)}`);}

function rejects(f){let failed=false;try{f()}catch{failed=true}requireCondition(failed,"Expected rejection");}

function territoryContest(){
  const state=createTerritoryScore({teamIds:["a","b"],zoneIds:["x","y","z"],scoreTarget:2});
  const zones=[{zoneId:"x",eligibleTeamIds:["a","a"]},{zoneId:"y",eligibleTeamIds:["a","b"]},{zoneId:"z",eligibleTeamIds:["b"]}];
  let s=scoreTerritoryRound(state,{round:1,zones});eq(s.scores,[1,1]);eq(s.outcome,null);
  eq(scoreTerritoryRound(s,{round:1,zones:[...zones].reverse()})===s,true);
  rejects(()=>scoreTerritoryRound(s,{round:1,zones:zones.map(z=>({...z,eligibleTeamIds:[]}))}));
  s=scoreTerritoryRound(JSON.parse(JSON.stringify(s)),{round:2,zones});eq(s.scores,[2,2]);eq(s.outcome,null);
  s=scoreTerritoryRound(s,{round:3,zones:[{zoneId:"x",eligibleTeamIds:["a"]},{zoneId:"y",eligibleTeamIds:[]},{zoneId:"z",eligibleTeamIds:[]}]});eq(s.outcome,{type:"win",teamId:"a",reason:"objective-score"});rejects(()=>scoreTerritoryRound(s,{round:4,zones}));
}

function territoryDraw(){
  let s=createTerritoryScore({teamIds:["a","b"],zoneIds:["x"],scoreTarget:7,roundLimit:1,suddenDeathRounds:2});const zones=[{zoneId:"x",eligibleTeamIds:[]}];
  rejects(()=>scoreTerritoryRound(s,{round:2,zones}));rejects(()=>scoreTerritoryRound(s,{round:1,zones:[{zoneId:"x",eligibleTeamIds:["c"]}]}));
  for(let round=1;round<=3;round++)s=scoreTerritoryRound(s,{round,zones});eq(s.outcome,{type:"draw",reason:"round-limit"});
}

function relicMajority(){
  let s=createRelicScore({teamIds:["a","b"],relicIds:["r1","r2","r3","r4","r5"]});
  const deposit={receiptId:"e1",relicId:"r1",teamId:"a",round:1};s=recordSecuredRelic(s,deposit);eq(recordSecuredRelic(s,deposit)===s,true);
  rejects(()=>recordSecuredRelic(s,{...deposit,receiptId:"e2",teamId:"b"}));rejects(()=>recordSecuredRelic(s,{...deposit,teamId:"b"}));
  s=closeRelicRound(s,1);s=recordSecuredRelic(s,{receiptId:"e2",relicId:"r2",teamId:"a",round:2});s=recordSecuredRelic(s,{receiptId:"e3",relicId:"r3",teamId:"a",round:2});eq(s.outcome,{type:"win",teamId:"a",reason:"relic-majority"});rejects(()=>recordSecuredRelic(s,{receiptId:"e4",relicId:"r4",teamId:"b",round:2}));
}

function relicTimeout(){
  let s=createRelicScore({teamIds:["a","b"],relicIds:["r1","r2","r3"],roundLimit:1});s=recordSecuredRelic(s,{receiptId:"one",relicId:"r1",teamId:"b",round:1});s=closeRelicRound(s,1);eq(s.outcome,{type:"win",teamId:"b",reason:"objective-score"});eq(closeRelicRound(s,1)===s,true);
}
test('territoryContest', territoryContest);
test('territoryDraw', territoryDraw);
test('relicMajority', relicMajority);
test('relicTimeout', relicTimeout);
