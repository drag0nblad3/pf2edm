import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,ConditionInstance,ImportedFeat} from '../../src/types/pf2e';
import {resolveDyingProfile} from '../../src/lib/rules/imports/foundryDyingProfile';
import {identifyRecoveryHeritage,heritageGrantsDiehard,persistentRecoveryDC} from '../../src/lib/rules/imports/foundryHeritageRecovery';
import {planPersistentDamageTicks,removePersistentDamageType} from '../../src/lib/rules/integration/persistentDamage';
import {applyCombatDamage} from '../../src/lib/rules/integration/combatDamage';
import {finishStrikeDamage,applyStrikeChange} from '../../src/lib/rules/integration/atomicStrike';
import type {ActionInstance} from '../../src/lib/rules/core/contracts';
import {SeededRandom} from '../../src/lib/rules/core/transactionSupport';
import {initializeEncounterWithExploration} from '../../src/lib/combatEngine';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../../src/lib/pf2eBuilderData';
const cases=[
 ['Orc','Hold-Scarred Orc','heritages:MTTU2t7x6TjvUDnE'],
 ['Catfolk','Nine Lives Catfolk','heritages:hOPOyyt7qZXYYCOU'],
 ['Goblin','Charhide Goblin','heritages:32oX6hHUY6K8N70Q']
] as const;
const feat=(name:string):ImportedFeat=>({id:name,name,category:'General',level:1,summary:'',ruleStatus:'resolved',actions:'passive',sourceBook:'Pathfinder Player Core'});
const toughness=feat('Toughness'),diehard=feat('Diehard');
const hero={id:'hero',side:'pc',name:'Hero',currentHp:0,maxHp:20,tempHp:0,conditions:[],defeated:false,actionsRemaining:0,reactionAvailable:true} as unknown as Combatant;
let profiles=0;
for(const [ancestry,heritage,id] of cases){
 assert.equal(identifyRecoveryHeritage({ancestry,heritage},'translated'),id);
 assert.equal(identifyRecoveryHeritage({ancestry,heritage},'native'),undefined);
 assert.equal(identifyRecoveryHeritage({ancestry:'Human',heritage},'translated'),undefined);
 for(const feats of [[],[toughness],[diehard],[toughness,diehard,diehard]])for(let dying=0;dying<=5;dying++)for(let doomed=0;doomed<=5;doomed++){
  const a={...hero,foundryHeritageId:id,feats};
  const native=resolveDyingProfile(a,dying,doomed,'native'),pilot=resolveDyingProfile(a,dying,doomed,'translated');
  assert.equal(native.recoveryDC,10+dying-Number(feats.includes(toughness)));
  assert.equal(pilot.recoveryDC,10+(ancestry==='Catfolk'?0:dying)-Number(feats.includes(toughness)));
  assert.equal(pilot.dyingMax,ancestry==='Goblin'&&!feats.includes(diehard)?4:5);
  assert.equal(pilot.deathAt,Math.max(1,pilot.dyingMax-doomed));
  assert.deepEqual(pilot.issues,[]);
  profiles++;
 }
}
assert.equal(heritageGrantsDiehard({...hero,foundryHeritageId:'heritages:unknown'}),false);
assert.equal(persistentRecoveryDC({...hero,foundryHeritageId:cases[2][2]},'fire',5),5);
let ticks=0;
for(const id of [undefined,...cases.map(c=>c[2])])for(const type of ['fire','bleed','cold'])for(let natural=1;natural<=20;natural++){
 const a={...hero,foundryHeritageId:id},conditions:ConditionInstance[]=[{name:'Persistent Damage',damageType:type,damageFormula:'1d6'}];
 const dice=[4,natural];const result=planPersistentDamageTicks(conditions,()=>dice.shift()!,a)[0];
 const dc=id===cases[2][2]&&type==='fire'?10:15;
 assert.equal(result.rawDamage,4);assert.equal(result.recovery.dc,dc);assert.equal(result.recovery.success,natural>=dc);assert.equal(dice.length,0);
 assert.equal(conditions.length,1);if(result.recovery.success)assert.deepEqual(removePersistentDamageType(conditions,type),[]);
 ticks++;
}
function withMode<T>(search:string,fn:()=>T):T{
 const old=Object.getOwnPropertyDescriptor(globalThis,'window');
 Object.defineProperty(globalThis,'window',{configurable:true,value:{location:{search}}});
 try{return fn();}finally{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window');}
}
const encounter={id:'heritage-recovery',gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],enemies:[],pcSpawns:[{x:1,y:1}]} as unknown as CombatEncounterData;
let encounters=0;
for(const [ancestry,heritage,id] of cases)for(const level of [1,5,20]){
 const pc={...buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',level),'native'),ancestry,heritage,portraitUrl:'test-portrait'};
 const original=withMode('',()=>initializeEncounterWithExploration([pc],encounter,[])).combatants[0];
 const projected=withMode('?foundryRules=1',()=>initializeEncounterWithExploration([pc],encounter,[])).combatants[0];
 assert.equal(original.foundryHeritageId,undefined);assert.equal(projected.foundryHeritageId,id);
 assert.equal(original.maxHp,projected.maxHp);assert.deepEqual(original.feats,projected.feats);
 const saved=JSON.parse(JSON.stringify(projected)) as Combatant;
 assert.equal(saved.foundryHeritageId,id);
 const dying={...saved,currentHp:0,conditions:[{name:'Dying' as const,value:3},{name:'Unconscious' as const}]};
 const hit=applyCombatDamage([dying],{targetId:dying.id,rawDamage:1,damageType:'slashing',foundryMode:'translated'},dying.id,()=>{throw Error('Unexpected RNG')});
 assert.equal(hit.state[0].defeated,ancestry==='Goblin');
 assert.equal(resolveDyingProfile(dying,3,0,'translated').recoveryDC,ancestry==='Catfolk'?10:13);
 if(ancestry!=='Goblin'){
  const instance:ActionInstance={id:'heritage-strike',rootId:'heritage-strike',actionId:'basic:strike',actorId:'foe',mode:'ordinary'};
  const plan={targetId:dying.id,damageType:'slashing',packets:[{amount:1,type:'slashing'}],persistent:[],critical:false,attackerId:'foe',turnOwnerId:'foe',foundryDying:true as const};
  const result=finishStrikeDamage([dying],instance,plan,new SeededRandom(42));
  assert.equal(result.state[0].defeated,false);
  assert.deepEqual(withMode('',()=>applyStrikeChange([dying],JSON.parse(JSON.stringify(result.changes[0])))),result.state);
 }
 encounters++;
}
console.log(JSON.stringify({scope:'Heritage Diehard grants, Nine Lives recovery DC and Charhide persistent fire recovery',profiles,ticks,encounters}));
