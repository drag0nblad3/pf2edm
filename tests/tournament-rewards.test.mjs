import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {buildRewardPlan,projectReward,placementPercent,entryPerformancePercent} from '../src/lib/campaigns/tournament/rewardPlan.mjs';
const config=JSON.parse(readFileSync(new URL('../src/data/campaigns/fightin-round-the-world/economy.json',import.meta.url),'utf8'));

function need(ok,msg){if(!ok)throw Error(msg);}

function eq(a,b,msg){need(a===b,`${msg}: ${a} != ${b}`);}

function reject(fn){let failed=false;try{fn()}catch{failed=true}need(failed,"Expected rejection");}

function testEveryLevel(config){
  for(let level=1;level<=20;level++){
    const p=buildRewardPlan(config,level);
    eq(p.slots.reduce((n,r)=>n+r.maxCp,0),p.capCp,"Exact cap");
    const loss=projectReward(p,{appearanceCount:3,completed:true,exhibitionCount:2});
    eq(loss.totalValueCp,Math.floor(p.capCp*.8),"Loss path with optional contracts");
    const skip=projectReward(p,{appearanceCount:3,completed:true});
    eq(skip.totalValueCp,Math.floor(p.capCp*.65),"Mandatory completion floor");
    const champion=projectReward(p,{appearanceCount:3,completed:true,exhibitionCount:2,performancePercent:100});
    eq(champion.totalValueCp,p.capCp,"Maximum campaign payout");
  }
}

function testNoStacking(config){
  const p=buildRewardPlan(config,1),normal=projectReward(p,{appearanceCount:3,completed:true,exhibitionCount:2,performancePercent:100});
  const sponsored=projectReward(p,{appearanceCount:3,completed:true,exhibitionCount:2,performancePercent:100,sponsorCp:1000});
  eq(sponsored.cashCp+1000,normal.cashCp,"Sponsor replaces cash");
  eq(sponsored.totalValueCp,normal.totalValueCp,"Sponsor cannot stack");
  reject(()=>projectReward(p,{appearanceCount:4}));
  reject(()=>projectReward(p,{completed:true,appearanceCount:2}));
  reject(()=>projectReward(p,{performancePercent:100}));
  reject(()=>projectReward(p,{sponsorCp:1}));
}

function testPerformance(config){
  const p=buildRewardPlan(config,2);
  eq(placementPercent(p,"runnerUp"),75,"Runner-up fraction");eq(placementPercent(p,"participant"),0,"Participant bonus");
  eq(entryPerformancePercent(["win","draw","loss"]),50,"Entry performance");eq(entryPerformancePercent(["loss","withdrawal","loss"]),0,"Losing team");
  reject(()=>placementPercent(p,"unknown"));reject(()=>entryPerformancePercent([]));
}
test('testEveryLevel',()=>testEveryLevel(config));
test('testNoStacking',()=>testNoStacking(config));
test('testPerformance',()=>testPerformance(config));
