import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../src/lib/rules/core/contracts';
import {ActionResolver,type ResolverPorts} from '../src/lib/rules/core/actionResolver';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {planCombatActionDebit,applyCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
import {retainedHpCost,nativeHpCostIssue,planNativeHpCost,applyNativeHpCost,HP_COST_CHANGE,type HpCostAuthority} from '../src/lib/rules/integration/nativeHpCost';
import {hero,enemy} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const definition:ActionDefinition={id:'fixture:hp-payment',source:{id:'fixture:hp-payment',kind:'feat',name:'Reviewed synthetic cost'},automation:'automated',traits:{},target:{kind:'none',min:0,max:0},costs:[{id:'ordinary-action',resource:'actions',amount:1},retainedHpCost('actual-hp',3)],effects:[]};
const registry=new RuleRegistry();
registry.registerAction(definition);
const actor:Combatant={...hero,currentHp:10,maxHp:20,tempHp:9,resistances:[{type:'all',value:100}],heroPoints:0};
const authority:HpCostAuthority={encounterId:'hp-cost-fixture',turnOwnerId:actor.id,lookup:id=>registry.action(id),eligible:(a,s)=>a.id===actor.id&&s.id===definition.source.id,
 regeneration:{encounterId:'hp-cost-fixture',grants:[{recipientId:actor.id,sourceId:'fixture:regen',amount:2,deactivationTypes:['fire'],activation:'active'}],recipientTurnIndices:new Map([[actor.id,0]])}};
const ports:ResolverPorts<Combatant[]>={
 context:(_state,d,r)=>({actorId:r.actorId,targetIds:r.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
 validate:(state,a)=>{
  const issue=nativeHpCostIssue(state,a,authority);
  return issue?[{code:'hp-cost-unavailable',ruleId:definition.id,message:issue}]:!planCombatActionDebit(state,a.context.actorId,1)?[{code:'no-action',ruleId:definition.id,message:'No action'}]:[];
 },
 pay:(state,a)=>[{id:a.context.instance!.id+':action',entityId:a.context.actorId,type:'fixture.action-debit',source:definition.source,data:{}},planNativeHpCost(state,a,authority)],
 mutate:(state,change)=>{
  if(change.type===HP_COST_CHANGE)return applyNativeHpCost(state,change,authority);
  const debit=planCombatActionDebit(state,change.entityId,1);
  if(change.type!=='fixture.action-debit'||!debit)throw Error('Invalid fixture action debit');
  return applyCombatActionDebit(state,debit);
 },
 onStart:state=>({status:state.some(a=>a.id===actor.id&&a.conditions.some(c=>c.name==='Deafened'))?'disrupted':'continue',changes:[],events:[],trace:[]}),
 resolve:()=>({changes:[],events:[],trace:[]})
};
const resolver=new ActionResolver(registry,ports);
const request:ActionRequest={id:'hp-payment',actorId:actor.id,actionId:definition.id,targetIds:[]};
const initial=initialCombatantSnapshot([actor,enemy]);
const never={next:()=>{throw Error('Cost and fixture must not roll');}};
assert.ok(resolver.availability(initial,request).allowed);
const done=resolver.execute(initial,request,0,never);
assert.equal(done.status,'completed',JSON.stringify(done));
if(done.status!=='completed')throw Error('Missing HP receipt');
assert.equal(done.snapshot.state[0].currentHp,7);
assert.equal(done.snapshot.state[0].tempHp,9);
assert.equal(done.snapshot.state[0].actionsRemaining,2);
assert.equal(done.snapshot.state[0].regenerationState,undefined);
assert.equal(initial.state[0].currentHp,10);
assert.equal(done.receipt.events.some(e=>e.type.startsWith('damage.')),false);
assert.equal(done.receipt.changes.filter(c=>c.type===HP_COST_CHANGE).length,1);
assert.equal(resolver.execute(done.snapshot,request,0,never).status,'replayed');
const receipt=done.receipt.changes.find(c=>c.type===HP_COST_CHANGE)!;
assert.deepEqual(applyNativeHpCost(initial.state,receipt,authority).map(c=>c.currentHp),[7,enemy.currentHp]);
for(const changed of [
 {...receipt,data:{...receipt.data,amount:1}},
 {...receipt,data:{...receipt.data,costId:'other'}},
 {...receipt,entityId:enemy.id},
 {...receipt,source:{...receipt.source,id:'forged'}}
] as StateChange[])assert.throws(()=>applyNativeHpCost(initial.state,changed,authority));
for(const low of [3,2,0]){
 const state=initialCombatantSnapshot([{...actor,currentHp:low},enemy]);
 assert.equal(resolver.availability(state,request).allowed,false);
 assert.equal(resolver.execute(state,request,0,never).status,'rejected');
 assert.equal(state.state[0].tempHp,9);
}
const disrupted=resolver.execute(initialCombatantSnapshot([{...actor,conditions:[{name:'Deafened'}]},enemy]),{...request,id:'hp-disrupted'},0,never);
assert.equal(disrupted.status,'disrupted');
assert.equal(disrupted.snapshot.state[0].currentHp,7);
assert.equal(disrupted.snapshot.state[0].actionsRemaining,2);
assert.throws(()=>applyNativeHpCost(initial.state,receipt,{...authority,turnOwnerId:enemy.id}));
console.log('Native HP cost: source-bound payment, actual HP only, regeneration, rejection, disruption and replay passed.');
