import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import archive from '../src/data/compendium/source-databases/hazards-001.json';
import {compilePublishedBladeHazard} from '../src/lib/rules/integration/publishedEnvironmentalStrike';
import {settleEnvironmentalStrike} from '../src/lib/rules/integration/environmentalStrike';
const id='hazards:7VqibTAEXXX6PIhh';
const source=(archive.records as Record<string,unknown>)[id];
const blades=compilePublishedBladeHazard(id,source)!;
assert.ok(blades);
assert.equal(blades.components.length,2);assert.equal(blades.resetSeconds,900);
assert.notEqual(blades.components[0].componentId,blades.components[1].componentId);
assert.deepEqual(blades.components[0].profile,{bonus:17,formula:'2d12+4',damageType:'slashing',deadlyDie:12});
const actor=(id:string)=>({id,name:id,level:4,side:'pc',currentHp:100,maxHp:100,tempHp:0,conditions:[],defeated:false,actionsRemaining:3,attacksThisTurn:2} as unknown as Combatant);
const initial=['a','b'].map(actor);
const authority={targetId:'a',turnOwnerId:'a',effectiveAc:22,ordinarySettlementAuthorized:true as const};
const critical=settleEnvironmentalStrike(initial,blades.components[0].profile,authority,sides=>sides===20?20:6)!;
assert.equal(critical.check.degree,'criticalSuccess');assert.equal(critical.rolled,16);assert.equal(critical.amount,38);
assert.equal(critical.state[0].currentHp,62);assert.equal(critical.state[1].currentHp,100);
const second=settleEnvironmentalStrike(critical.state,blades.components[1].profile,authority,sides=>sides===20?10:6)!;
assert.equal(second.check.total,27);assert.equal(second.amount,16);assert.equal(second.state[0].currentHp,46);
assert.equal(second.state[0].actionsRemaining,3);assert.equal(second.state[0].attacksThisTurn,2);
assert.equal(initial[0].currentHp,100);
console.log('Published blade profiles: independent fixed attack bonuses, deadly critical die, native physical damage and no creature MAP/action debit.');

import {activateCompiledEffect,emptyCompiledEffects,type CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
{
 const def:CompiledEffectDefinition={
  source:{id:'spell-effects:environmental-strike-clock',kind:'spell',name:'Timed physical resistance',origin:'fixture:clock'},
  duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},
  members:[{kind:'damage-defense',id:'spell-effects:environmental-strike-clock/rule:0',defense:'resistance',damageType:'slashing',value:5}]
 };
 const protectedActor={...initial[0],compiledEffects:activateCompiledEffect(emptyCompiledEffects(),def,{id:'environmental-strike-clock',originId:'a',recipientId:'a',clock:{kind:'elapsed',nowSeconds:100}})};
 for(const [nowSeconds,damage] of [[159,11],[160,16],[undefined,16]] as const){
  let preview=-1;
  const r:NonNullable<ReturnType<typeof settleEnvironmentalStrike>>=settleEnvironmentalStrike([protectedActor,initial[1]],blades.components[0].profile,{...authority,nowSeconds},sides=>sides===20?10:6,(_target,mitigated)=>{preview=mitigated;return undefined;})!;
  assert.equal(preview,damage);
  assert.equal(r.state[0].currentHp,100-damage);
 }
}

import {hazardEffectClock,projectHazardDefenses} from '../src/lib/campaigns/hazardEffectProjection';
{
 const source={id:'spell-effects:portable-hazard-defense',kind:'spell' as const,name:'Carried defense',origin:'fixture:clock'};
 const recipient='comb-pc-a';
 const def:CompiledEffectDefinition={source,duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{kind:'damage-defense',id:source.id+'/rule:0',defense:'resistance',damageType:'slashing',value:5}]};
 const state=activateCompiledEffect(emptyCompiledEffects(),def,{id:'portable-hazard',originId:recipient,recipientId:recipient,clock:{kind:'elapsed',nowSeconds:3700}});
 const pc={id:'a',sessionEffectClock:{sessionStartSeconds:3600},explorationCompiledEffects:{state,nowSeconds:3754}};
 const target={...initial[0],id:recipient};
 for(const [minutes,damage] of [[2.6,11],[2.7,16]] as const){
  const nowSeconds=hazardEffectClock(pc,{totalMinutes:minutes});
  const compiledEffects=projectHazardDefenses(pc,nowSeconds);
  const result:NonNullable<ReturnType<typeof settleEnvironmentalStrike>>=settleEnvironmentalStrike([{...target,compiledEffects}],blades.components[0].profile,{...authority,targetId:recipient,turnOwnerId:recipient,nowSeconds},sides=>sides===20?10:6)!;
  assert.equal(result.state[0].currentHp,100-damage);
 }
 assert.equal(hazardEffectClock({sessionEffectClock:{}},{totalMinutes:2.6}),undefined);
 assert.equal(projectHazardDefenses(pc,undefined),undefined);
 assert.ok(projectHazardDefenses(pc,3759));
 assert.equal(projectHazardDefenses(pc,3760),undefined);
}
