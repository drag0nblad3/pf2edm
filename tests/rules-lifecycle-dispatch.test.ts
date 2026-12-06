import assert from 'node:assert/strict';
import {LifecycleDispatch,type LifecycleSubscription} from '../src/lib/rules/core/lifecycleDispatch';
import {ActionResolver,type ResolverPorts} from '../src/lib/rules/core/actionResolver';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import type {ActionDefinition,ActionRequest,RuleSource,StateChange,RuleEvent,ResolutionOutput} from '../src/lib/rules/core/contracts';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';

const source:RuleSource={id:'fixture:field',kind:'feat',name:'Fixture source'};
type State={actions:number;x:number;hp:number;count:number;subscriptions:LifecycleSubscription[]};
const sub=(id:string,events:RuleEvent['type'][],order:number,type='observe'):LifecycleSubscription=>({id,ownerId:'owner',source,applicationId:id+':application',type,events,order});
const initial:RuleSnapshot<State>={revision:0,receipts:[],state:{actions:3,x:0,hp:10,count:0,subscriptions:[sub('z',['movement.enter','damage.after'],2),sub('a',['movement.enter'],1),sub('end',['action.completed'],3)]}};
const mutate:ResolverPorts<State>['mutate']=(s,c)=>{
 if(c.type==='remove-subscription')return {...s,subscriptions:s.subscriptions.filter(x=>x.id!==c.data.id)};
 if(c.type==='add-subscription')return {...s,subscriptions:[...s.subscriptions,sub(String(c.data.id),['movement.enter'],5)]};
 if(!['actions','hp','x','count'].includes(c.type))throw Error('Unknown fixture mutation');
 const k=c.type as 'actions'|'hp'|'x'|'count';
 return {...s,[k]:s[k]+Number(c.data.amount)};
};
const change=(id:string,type:string,amount:number):StateChange=>({id,type,source,entityId:'owner',data:{amount}});
const dispatcher=new LifecycleDispatch<State>();
const observed:string[]=[];
dispatcher.register({type:'observe',settle(s,v){
 observed.push(v.subscription.id+':'+v.event.type);
 const changeId=v.occurrenceId+':count';
 assert.ok(s.x>=0);
 return {changes:[change(changeId,'count',1)],events:[{...v.event,id:v.occurrenceId+':note',parentEventId:v.event.id,type:'check.after'}],trace:[]};
}});
dispatcher.register({type:'remove',settle(_s,v){
 return {changes:[{id:v.occurrenceId+':remove',type:'remove-subscription',source,entityId:'owner',data:{id:'z'}},{id:v.occurrenceId+':new',type:'add-subscription',source,entityId:'owner',data:{id:'new'}}],events:[],trace:[]};
}});
const registry=new RuleRegistry();
const action=(id:string):ActionDefinition=>({id,source,automation:'automated',traits:{},costs:[{id:'cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[]});
for(const id of ['step','strike','reaction'])registry.registerAction(action(id));
const request=(id:string):ActionRequest=>({id:'tx:'+id,actionId:id,actorId:'owner',targetIds:[]});
const event=(r:ActionRequest,type:RuleEvent['type']):RuleEvent=>({id:r.id+':'+type,type,transactionId:r.id,actorId:r.actorId,actionId:r.actionId,targetIds:[],data:{}});
const ports:ResolverPorts<State>={
 context:(_s,a,r,instance)=>({source:a.source,actorId:r.actorId,actionId:a.id,targetIds:r.targetIds,traits:{},options:[],facts:{},instance}),
 validate:()=>[],pay:(_s,a)=>[change(a.context.instance!.id+':cost','actions',-1)],mutate,
 onStart:(_s,a)=>a.definition.id==='reaction'?{status:'pending',windowId:'reaction-window',choices:[{id:'one',reactorId:'owner',eventId:'started',actionId:'reaction'}],continuation:{ready:true}}:{status:'continue',changes:[],events:[],trace:[]},
 resumeStart:()=>({status:'disrupted',changes:[],events:[],trace:[]}),
 resolve:(_s,a)=>{const r=request(a.definition.id);return a.definition.id==='step'?{changes:[change(r.id+':move','x',1)],events:[event(r,'movement.enter')],trace:[]}:{changes:[change(r.id+':damage','hp',-2)],events:[event(r,'damage.after')],trace:[]};},
 settleLifecycle:dispatcher.ports(mutate,s=>s.subscriptions)
};
const resolver=new ActionResolver(registry,ports);
const noRoll={next:()=>{throw Error('Deterministic lifecycle must not roll');}};
const step=resolver.execute(initial,request('step'),0,noRoll);
assert.equal(step.status,'completed');assert.equal(step.snapshot.state.x,1);assert.equal(step.snapshot.state.count,3);
assert.deepEqual(observed,['a:movement.enter','z:movement.enter','end:action.completed']);
assert.equal(step.snapshot.receipts[0].events.filter(e=>e.parentEventId).length,3);
const strike=resolver.execute(step.snapshot,request('strike'),1,noRoll);
assert.equal(strike.status,'completed');assert.equal(strike.snapshot.state.hp,8);assert.equal(strike.snapshot.state.count,5);
assert.equal(resolver.execute(strike.snapshot,request('strike'),1,noRoll).status,'replayed');assert.equal(observed.length,5);
const pending=resolver.execute(initial,request('reaction'),0,noRoll);
assert.equal(pending.status,'pending');assert.equal(observed.length,5);
const resumed=resolver.resume(pending.snapshot,{id:'decline',transactionId:'tx:reaction',windowId:'reaction-window',choiceId:null},1,noRoll);
assert.equal(resumed.status,'disrupted');assert.equal(resumed.snapshot.state.actions,2);assert.equal(observed.length,5);
const modified={...initial,state:{...initial.state,subscriptions:[sub('remove',['movement.enter'],0,'remove'),...initial.state.subscriptions]}};
const removed=resolver.execute(modified,request('step'),0,noRoll);
assert.equal(removed.status,'completed');assert.equal(removed.snapshot.state.count,2);
assert.ok(removed.snapshot.state.subscriptions.some(s=>s.id==='new'));assert.ok(!removed.snapshot.state.subscriptions.some(s=>s.id==='z'));
const unsupported={...initial,state:{...initial.state,subscriptions:[...initial.state.subscriptions,sub('unknown',['turn.start'],5,'unsupported')]}};
const rejected=resolver.execute(unsupported,request('step'),0,noRoll);assert.equal(rejected.status,'rejected');assert.deepEqual(rejected.snapshot,unsupported);
assert.deepEqual(initial.state.count,0);assert.equal(initial.state.actions,3);
console.log('Shared lifecycle dispatch: ordinary move/strike, stable subscription order, exact receipt IDs, source removal, no retroactive subscribers, pending/disrupted behavior and atomic rejection.');
