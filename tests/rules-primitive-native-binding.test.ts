import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {isJson} from '../src/lib/rules/core/predicates';
import {ctx,base,initial,req} from './rules-primitive-healing.cases';
import {removeLiveConditionSource} from '../src/lib/rules/combat/conditionState';
import {reconcileConditionDependencies} from '../src/lib/rules/integration/conditionDependencies';
import type {NativeConditionReview} from '../src/lib/rules/integration/nativePrimitiveCondition';
import {conditionReview,conditionCandidate,conditionRegistry,conditionRules,conditionResolver,fearReq,noDie} from './rules-primitive-native-condition-base.cases';
import './rules-primitive-predicate.cases';

import './rules-primitive-listed-healing.cases';
import './rules-authored-forced-movement.cases';

 // A dependent condition uses the exact earlier grant, not a same-name
 // condition already present on the recipient.
 {
  const steps=[{primitive:'condition.apply',result:'parent',input:{recipient:'recipient',conditionId:'conditions:frightened',name:'Frightened',value:2}},
   {primitive:'condition.apply',using:'parent',input:{recipient:'recipient',conditionId:'conditions:slowed',name:'Slowed',value:1,lifetimeBinding:{kind:'prior-condition',conditionId:'conditions:frightened',name:'Frightened'}}}];
  assert.ok(isJson(steps));
  const review:PrimitiveActionReview={...conditionReview,steps,action:{...conditionReview.action,id:'condition-dependent'}};
  const authority:NativeConditionReview={identities:{'conditions:frightened':'Frightened','conditions:slowed':'Slowed'}};
  const bound=conditionRegistry.bind({...conditionCandidate,steps},review,authority);
  assert.ok(bound.ok,JSON.stringify(bound));conditionRules.registerAction(bound.definition);
  const tx={...fearReq,id:'linked-condition-tx',actionId:review.action.id};
  const result=conditionResolver.execute(initial,tx,0,noDie);
  assert.equal(result.status,'completed',JSON.stringify(result));
  const target=result.snapshot.state[1],parent=target.conditions.find(c=>c.name==='Frightened')!,child=target.conditions.find(c=>c.name==='Slowed')!;
  assert.ok(parent&&child);
  assert.deepEqual(child.expiresWithCondition,{name:'Frightened',sourceId:'caster',applicationId:parent.applicationId});
  const other={...parent,sourceId:'other',applicationId:'other-fear'};
  assert.deepEqual(removeLiveConditionSource([...target.conditions,other],'Frightened','caster',parent.applicationId),[other]);
  const immune={...initial,state:initial.state.map(a=>a.id==='target'?{...a,conditions:[other],immunities:['frightened']}:a)};
  const skipped=conditionResolver.execute(immune,tx,0,noDie);
  assert.equal(skipped.status,'completed');assert.equal(skipped.snapshot.state[1].conditions.some(c=>c.name==='Slowed'),false);
  assert.equal(conditionResolver.execute(result.snapshot,tx,0,noDie).status,'replayed');
 }

 // Effective lifetime survives another source's active parent, but expires
 // permanently at the first boundary where the last parent is gone.
 {
  const steps=[{primitive:'condition.apply',result:'parent',input:{recipient:'recipient',conditionId:'conditions:frightened',name:'Frightened',value:2}},
   {primitive:'condition.apply',using:'parent',input:{recipient:'recipient',conditionId:'conditions:slowed',name:'Slowed',value:1,lifetimeBinding:{kind:'effective-condition',conditionId:'conditions:frightened',name:'Frightened'}}}];
  assert.ok(isJson(steps));
  const review:PrimitiveActionReview={...conditionReview,steps,action:{...conditionReview.action,id:'effective-condition'}};
  const authority:NativeConditionReview={identities:{'conditions:frightened':'Frightened','conditions:slowed':'Slowed'}};
  const bound=conditionRegistry.bind({...conditionCandidate,steps},review,authority);
  assert.ok(bound.ok,JSON.stringify(bound));conditionRules.registerAction(bound.definition);
  const tx={...fearReq,id:'effective-condition-tx',actionId:review.action.id};
  const result=conditionResolver.execute(initial,tx,0,noDie);
  assert.equal(result.status,'completed',JSON.stringify(result));
  const target=result.snapshot.state[1],parent=target.conditions.find(c=>c.name==='Frightened')!,child=target.conditions.find(c=>c.name==='Slowed')!;
  assert.ok(parent&&child);assert.equal(child.expiresWhileCondition,'Frightened');assert.equal(child.expiresWithCondition,undefined);
  const other={...parent,sourceId:'other',applicationId:'other-fear'};
  const retained=removeLiveConditionSource([...target.conditions,other],'Frightened','caster',parent.applicationId);
  assert.ok(retained.includes(child));assert.ok(retained.includes(other));
  assert.deepEqual(removeLiveConditionSource(retained,'Frightened','other',other.applicationId),[]);
  assert.deepEqual(reconcileConditionDependencies([child,{...other,value:0}]),[{...other,value:0}]);
  const cycleParent={...parent,expiresWhileCondition:'Slowed' as const};
  assert.deepEqual(reconcileConditionDependencies([cycleParent,child]),[]);
  assert.deepEqual(reconcileConditionDependencies([cycleParent,child,other]),[cycleParent,child,other]);
  assert.equal(conditionResolver.execute(result.snapshot,tx,0,noDie).status,'replayed');
 }

import {nativePrimitiveTerrain,type NativeTerrainReview} from '../src/lib/rules/integration/nativePrimitiveTerrain';
import {combatTerrainRoster,planTemporaryTerrainDamage,advanceCombatTerrain,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
{
 const encounter={id:'terrain-test',gridWidth:8,gridHeight:8} as import('../src/types/pf2e').CombatEncounterData;
 const tileMap=new Map<string,import('../src/types/pf2e').GridTile>();
 const rules=new RuleRegistry(),native=nativePrimitiveTerrain(id=>rules.action(id),(_s,o,t)=>o==='caster'&&t==='target',{encounter,tileMap,turnOwnerId:'caster'});
 const registry=new PrimitiveNativeRegistry<Combatant[],NativeTerrainReview>();registry.register('terrain.zone',native.contract);
 const steps=[{primitive:'effect.terrain-zone',input:{anchor:'target-space',difficult:false,duration:{boundary:'end',owner:'recipient',turn:'next'},damage:{formula:'2d6',type:'fire',trigger:'end-turn'}}}];
 assert.ok(isJson(steps));
 const review:PrimitiveActionReview={...conditionReview,steps,action:{...conditionReview.action,id:'terrain-test'}};
 const bound=registry.bind({...conditionCandidate,steps},review,{ordinaryTargetTerrain:true});assert.ok(bound.ok,JSON.stringify(bound));rules.registerAction(bound.definition);
 const resolver=new ActionResolver(rules,{...registry.effects.ports(native.mutate),mutate:native.mutate,context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,source:d.source,targetIds:r.targetIds,traits:d.traits,options:[],facts:{}}),validate:()=>[],pay:()=>[],onStart:()=>({status:'continue',events:[],changes:[],trace:[]}),resolve:()=>{throw Error('Expected native terrain');}});
 const snapshot={...initial,state:initial.state.map((a,i)=>({...a,x:i+1,y:2,zFt:0}))};
 const tx={...req,id:'terrain-cast',actionId:review.action.id};
 const result=resolver.execute(snapshot,tx,0,noDie);assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Terrain cast failed');
 const zones=combatTerrainRoster(result.snapshot.state,encounter);assert.equal(zones.length,1);assert.deepEqual(zones[0].cells,[{x:2,y:2,elevationFt:0}]);
 validateCombatTerrainHistory(result.snapshot.state,result.snapshot.receipts,encounter);
 const moved=result.snapshot.state.map(a=>a.id==='caster'?{...a,x:5,y:5,defeated:true}:a);
 assert.equal(planTemporaryTerrainDamage(combatTerrainRoster(moved,encounter),encounter,tileMap,{kind:'turn-end',actor:moved[1]}).length,1);
 assert.equal(planTemporaryTerrainDamage(zones,encounter,tileMap,{kind:'turn-end',actor:{...moved[1],x:4}}).length,0);
 const expired=advanceCombatTerrain(moved,encounter,[{kind:'turn',actorId:'target',boundary:'end'}]);
 assert.equal(combatTerrainRoster(expired,encounter).length,0);
 assert.equal(resolver.execute(result.snapshot,tx,0,noDie).status,'replayed');
 assert.throws(()=>validateCombatTerrainHistory(expired,result.snapshot.receipts,encounter));
}

import './rules-native-environmental-composition.cases';
import './rules-native-noose-composition.cases';

import './rules-primitive-class-save.cases';
