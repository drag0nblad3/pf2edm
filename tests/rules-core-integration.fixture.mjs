// Cross-agent compatibility fixture. Run only with pinned B/C/D/E/F/H files
// overlaid by rules-core-integration.yml. Synthetic mechanics; no RAW coverage claim.
import assert from 'node:assert/strict';
import { ActionResolver } from '../src/lib/rules/core/actionResolver.ts';
import { RuleRegistry } from '../src/lib/rules/core/ruleRegistry.ts';
import { EffectRegistry } from '../src/lib/rules/core/effectRegistry.ts';
import { MemoryRuleSnapshotStore, SeededRandom } from '../src/lib/rules/core/transactionSupport.ts';
import { matchesPredicate } from '../src/lib/rules/core/predicates.ts';
import { contributeActionTraits } from '../src/lib/rules/traits/coreContributions.ts';
import { stackModifiers } from '../src/lib/rules/resolution/modifiers.ts';
import { conditionModifiers } from '../src/lib/rules/effects/conditions.ts';
import { spendAction } from '../src/lib/rules/resolution/resources.ts';
import { createReactionDriver } from '../src/lib/rules/resolution/reactions.mjs';
import { translateRule } from '../scripts/foundry-rule-preflight.mjs';
import { createLegacyAdapter } from '../src/lib/rules/integration/legacyAdapter.ts';

const source = { id:'fixture:press',kind:'basic',name:'Synthetic Press action' };
const definition = {
  id:source.id,source,automation:'automated',traits:{action:[{id:'attack'},{id:'press'}]},
  target:{min:1,max:1,kind:'creature'},costs:[{id:'action-cost',resource:'actions',amount:1}],
  effects:[{id:'numeric-effect',type:'fixture-check',data:{}}],
};
const registry=new RuleRegistry();registry.registerAction(definition);
const passive=translateRule({
  id:'fixture:feat',name:'Synthetic passive modifier',type:'feat',file:'fixture.json',
  publication:{remaster:true},system:{actionType:{value:'passive'}},
},{key:'FlatModifier',selector:'attack',type:'circumstance',value:2,predicate:['fixture:active']},0,
  {selectors:new Map([['attack','attack']]),options:new Map([['fixture:active','fixture:active']])});
assert.equal(passive.status,'candidate');
const initial={revision:0,receipts:[],state:{
  map:false, score:0, pool:{regular:3,quickened:0,quickenedActions:[],reactionAvailable:true},
  effects:[{id:'fear1',name:'frightened',value:1,sourceId:'fixture:fear',duration:{kind:'unlimited'}},
    {id:'sick2',name:'sickened',value:2,sourceId:'fixture:sick',duration:{kind:'unlimited'}}],
}};
const change=(id,type,data)=>({id,type,entityId:'a',source,data});
const mutate=(state,c)=>{
  if(c.type==='pool')return {...state,pool:c.data.pool};
  if(c.type==='score')return {...state,score:c.data.score};
  throw Error('Unexpected mutation '+c.type);
};
const driver=createReactionDriver({
  mutate,
  candidates:(state,_action,event)=>state.pool.reactionAvailable?[{id:'react-choice',reactorId:'b',eventId:event.id,actionId:'fixture:reaction'}]:[],
  beginReaction:(state)=>{
    const spent=spendAction(state.pool,'fixture:reaction','reaction');
    assert.equal(spent.ok,true);
    return {status:'finished',changes:[change('reaction-debit','pool',{pool:spent.pool})]};
  },
  resumeReaction:()=>{throw Error('No nested reaction in this fixture');},
});
let resolver;
const effectRegistry=new EffectRegistry();
effectRegistry.register({
  type:'fixture-check',validate:()=>[],
  begin:(state,invocation,rng)=>{
    const scope={id:invocation.occurrenceId,kind:'attack',selector:'attack',subjectId:'a',opposingId:'b'};
    const collected=resolver.collectForRoll(state,request,scope);
    assert.deepEqual(collected.issues,[]);
    const stacked=stackModifiers(collected.modifiers.filter(m=>m.selector===scope.selector)
      .map(m=>({source:m.id,type:m.type,value:m.value,applicable:matchesPredicate(m.predicate,collected.context)})));
    assert.equal(stacked.total,0); // +2 circumstance, -2 status; frightened -1 suppressed
    assert.equal(stacked.trace.filter(t=>t.applied).length,2);
    return {status:'continue',changes:[change(invocation.occurrenceId,'score',{score:Math.floor(rng.next()*20)+1+stacked.total})],events:[],trace:[]};
  },
});
const ports={
  context:(state,d,r)=>({actorId:r.actorId,targetIds:r.targetIds,source:d.source,actionId:d.id,traits:d.traits,
    options:['fixture:active'],facts:{'trait.attackLocked':false,'trait.onOwnTurn':true,'trait.affectedByMAP':state.map}}),
  contextForRoll:(state,d,r)=>ports.context(state,d,r),
  contribute:(state,_d,ctx,phase)=>{
    const inherited=contributeActionTraits(ctx,phase);
    if(!ctx.roll)return inherited;
    const modifiers=conditionModifiers(state.effects,{kind:'check',selector:'attack'}).map(m=>({
      id:'condition:'+m.source,source:{id:'condition:'+m.source,kind:'condition',name:m.source},selector:'attack',type:m.type,value:m.value,
    }));
    return {...inherited,modifiers:[passive.modifier,...modifiers]};
  },
  validate:(state,action)=>spendAction(state.pool,action.definition.id,action.costs[0].amount).ok?[]:[{code:'actions',ruleId:action.definition.id,message:'Insufficient actions'}],
  pay:(state,action)=>{
    const paid=spendAction(state.pool,action.definition.id,action.costs[0].amount);assert.equal(paid.ok,true);
    return [change('action-debit','pool',{pool:paid.pool})];
  },
  mutate,onStart:driver.onStart,resumeStart:driver.resumeStart,
  resolve:()=>{throw Error('Legacy execution would duplicate effects');},
  ...effectRegistry.ports(mutate),
};
resolver=new ActionResolver(registry,ports,'integration-fixture-v1');
const request={id:'root:1',actionId:definition.id,actorId:'a',targetIds:['b']};
const badStore=new MemoryRuleSnapshotStore(initial);
const badGateway=createLegacyAdapter(badStore,resolver,new Map([[definition.id,'resolver']]));
const invalid=badGateway.dispatch(request,0,new SeededRandom(5));
assert.equal(invalid.result.status,'rejected');
assert.ok(invalid.result.issues.some(i=>i.ruleId==='trait:press:map'));
assert.equal(badStore.read().state.pool.regular,3);
const store=new MemoryRuleSnapshotStore({...initial,state:{...initial.state,map:true}});
const gateway=createLegacyAdapter(store,resolver,new Map([[definition.id,'resolver'],['legacy-action','legacy']]));
assert.equal(gateway.preview(request).result.allowed,true);
const rng=new SeededRandom(5), expected=new SeededRandom(5);
const pending=gateway.dispatch(request,0,rng);
assert.equal(pending.result.status,'pending');
assert.equal(store.read().pending.workingState.pool.regular,2);
assert.equal(gateway.dispatch({...request,actionId:'legacy-action'},1,rng).reason,'pending-transaction');
const decision={id:'answer',transactionId:request.id,windowId:pending.result.pending.windowId,choiceId:'react-choice'};
const done=gateway.resume(decision,1,rng);
assert.equal(done.result.status,'completed');
assert.equal(store.read().state.pool.regular,2);
assert.equal(store.read().state.pool.reactionAvailable,false);
assert.equal(store.read().state.score,Math.floor(expected.next()*20)+1);
assert.equal(gateway.resume(decision,1,rng).result.status,'replayed');
assert.equal(store.read().revision,2);
console.log('Pinned B/C/D/E/F/H integration fixture passed');
