import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as ledger from '../prototypes/settlementLedger.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../'+name,import.meta.url),'utf8'));
const settlement=read('settlement.json'),regions=read('regions.json'),economy=read('economy-scenarios.json');
function simulateOpeningEconomy(settlement,regions,scenario,ledger){
 const WEEK=604800;
 const tiers=new Map(settlement.buildingFamilies.flatMap(f=>f.tiers.map(t=>[t.id,{...t,requiredCapability:f.requiredCapability}])));
 const stockCaps=settlement.initialStockCaps;
 let state=ledger.createSettlementLedger({saveId:scenario.id,campaignId:"beyond-the-frontier",caps:stockCaps,stock:settlement.initialStock,crews:settlement.initialCrews,atSeconds:0});
 const farm=regions.sites.find(x=>x.id==="millbrook-homestead").weeklyYield;
 const quarry=regions.sites.find(x=>x.id==="old-kings-quarry").weeklyYield;
 const trade=settlement.tradeRouteExamples.find(x=>x.id==="crosswater-trade").weeklyYield;
 const steps=[];
 for(let week=1;week<=8;week++){
  const at=(week-1)*WEEK;
  const projectId=scenario.projectsByWeek[String(week)];
  if(projectId){
   const t=tiers.get(projectId);if(!t)throw Error("unknown project "+projectId);
   const q=ledger.queueSettlementProject(state,{tierId:t.id,previousTierId:t.previousTierId,requiredCapability:t.requiredCapability,durationSeconds:t.provisionalDays*86400,cost:t.provisionalCost},{saveId:scenario.id,campaignId:"beyond-the-frontier",atSeconds:at,projectId:`${scenario.id}-${week}`,capabilityIds:settlement.specialists.flatMap(n=>n.capabilities)});
   if(!q.ok)throw Error(`${scenario.id} week ${week}: ${q.reason}`);state=q.state;
  }
  const flow={};
  const add=yieldMap=>{for(const [key,value] of Object.entries(yieldMap))flow[key]=(flow[key]??0)+value};
  if(week>=scenario.farmReadyWeek&&state.completedTierIds.includes("agriculture-1"))add(farm);
  if(week>=scenario.quarryReadyWeek)add(quarry);
  if(week>=scenario.tradeReadyWeek&&state.completedTierIds.includes("commerce-1"))add(trade);
  const result=ledger.settleSettlementTime(state,{saveId:scenario.id,campaignId:"beyond-the-frontier",fromSeconds:at,throughSeconds:at+WEEK},{productionPerWeek:flow,upkeepPerWeek:settlement.weeklyUpkeep});
  if(!result.ok)throw Error(`${scenario.id} week ${week}: ${result.reason}`);
  state=result.state;
  const completed=state.completedTierIds.slice();
  steps.push({week,project:projectId??null,stock:{...state.stock},shortfall:{...state.lastShortfall},completed});
  if(Object.values(state.lastShortfall).some(n=>n>0))throw Error(`${scenario.id} week ${week}: upkeep shortfall`);
 }
 return steps;
}
for(const scenario of economy.scenarios)test('eight-week opening budget: '+scenario.id,()=>{
 const actual=simulateOpeningEconomy(settlement,regions,scenario,ledger);
 const expected=economy.referenceResults.find(x=>x.id===scenario.id).steps;
 assert.deepEqual(actual,expected);
 assert.ok(actual.every(x=>Object.values(x.shortfall).every(n=>n===0)));
});
