import assert from 'node:assert/strict';
import type {CombatEncounterData,Combatant,ConditionInstance} from '../../src/types/pf2e';
import {resolveHeritageResistance,resolveFrostbiteWeakness} from '../../src/lib/rules/imports/foundryDamageDefenses';
import {initializeEncounterWithExploration} from '../../src/lib/combatEngine';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../../src/lib/pf2eBuilderData';
import {resolveDamagePackets} from '../../src/lib/damagePackets';
import {applyCombatDamage} from '../../src/lib/rules/integration/combatDamage';
const sources=[['Dwarf','Forge Dwarf','fire'],['Goblin','Charhide Goblin','fire'],['Goblin','Snow Goblin','cold'],['Dwarf','Strong-Blooded Dwarf','poison'],['Elf','Arctic Elf','cold'],['Elf','Desert Elf','fire']] as const;
let heritageCases=0;
for(const [ancestry,heritage,type] of sources)for(let level=1;level<=20;level++){
 const pc={id:'hero',ancestry,heritage,level};
 const result=resolveHeritageResistance(pc,'translated');
 assert.deepEqual(result.resistances,[{type,value:Math.max(1,Math.floor(level/2))}],JSON.stringify(result.issues));
 assert.deepEqual(result.issues,[]);
 assert.deepEqual(resolveHeritageResistance(pc,'native').resistances,[]);
 assert.deepEqual(resolveHeritageResistance({...pc,ancestry:'Human'},'translated').resistances,[]);
 assert.deepEqual(resolveHeritageResistance({...pc,heritage:'Custom'},'translated').resistances,[]);
 heritageCases++;
}
function withMode<T>(search:string,fn:()=>T):T{
 const old=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{search}}});
 try{return fn();}finally{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window');}
}
const encounter={id:'heritage-test',gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],enemies:[],pcSpawns:[{x:1,y:1}]} as unknown as CombatEncounterData;
let encounterCases=0;
for(const [ancestry,heritage,type] of sources)for(const level of [1,5,20]){
 const draft=createRecommendedDraft('Fighter',level);
 const sheet={...buildCharacterSheetFromDraft(draft,'native'),ancestry,heritage,explorationActivity:'None' as const,portraitUrl:'test-portrait'};
 const pc={...sheet,explorationActivity:sheet.explorationActivity as ReturnType<typeof buildCharacterSheetFromDraft>['explorationActivity']};
 const base=withMode('',()=>initializeEncounterWithExploration([pc],encounter,[])).combatants[0];
 const pilot=withMode('?foundryRules=1',()=>initializeEncounterWithExploration([pc],encounter,[])).combatants[0];
 const resistance=Math.max(1,Math.floor(level/2));
 assert.equal(base.resistances,undefined);
 assert.deepEqual(pilot.resistances,[{type,value:resistance}]);
 const restored=JSON.parse(JSON.stringify(pilot)) as Combatant;
 const hit=applyCombatDamage([restored],{targetId:restored.id,damageType:type,rawDamage:resistance+2},restored.id,()=>{throw Error('Unexpected roll')});
 assert.equal(hit.damage,2);assert.equal(hit.state[0].currentHp,restored.currentHp-2);
 assert.deepEqual(hit.state[0].resistances,restored.resistances);
 assert.equal(resolveDamagePackets(restored,[{type:'slashing',amount:3}]).total,3);
 encounterCases++;
}
let weaknessCases=0;
for(let rank=1;rank<=10;rank++)for(const amount of [1,5,20])for(const permanent of [0,3,12])for(const type of ['bludgeoning','fire'])for(const immune of [false,true]){
 const target={id:'target',conditions:[{name:'Frostbite Weakness',value:rank}] as ConditionInstance[],weaknesses:permanent?[{type:'bludgeoning',value:permanent}]:[],resistances:[{type:'bludgeoning',value:2}],immunities:immune?[type]:[]};
 const r=resolveFrostbiteWeakness(target.id,rank,'translated');
 assert.equal(r.mode,'translated',JSON.stringify(r.issues));assert.deepEqual(r.entry,{type:'bludgeoning',value:rank});
 const packets=[{type,amount}];
 const native=withMode('',()=>resolveDamagePackets(target,packets)),pilot=withMode('?foundryRules=1',()=>resolveDamagePackets(target,packets));
 assert.deepEqual(pilot,native);assert.equal(pilot.total,immune?0:type==='bludgeoning'?Math.max(0,amount+Math.max(permanent,rank)-2):amount);
 assert.equal(target.conditions.length,1);
 weaknessCases++;
}
assert.equal(resolveFrostbiteWeakness('hero',11,'translated').mode,'fallback');
assert.equal(resolveFrostbiteWeakness('hero',0,'translated').entry.value,0);
const expired={id:'hero',conditions:[]};
assert.equal(withMode('?foundryRules=1',()=>resolveDamagePackets(expired,[{type:'bludgeoning',amount:5}])).total,5);
console.log(JSON.stringify({scope:'Six heritage resistances at all levels, real encounter initialization and Frostbite packet mitigation',heritageCases,encounterCases,weaknessCases}));
