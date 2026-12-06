import assert from 'node:assert/strict';
import { ActionResolver } from '../src/lib/rules/core/actionResolver';
import { RuleRegistry } from '../src/lib/rules/core/ruleRegistry';
import { EffectRegistry } from '../src/lib/rules/core/effectRegistry';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import type { ActionDefinition, ActionRequest, ReactionDecision, StateChange } from '../src/lib/rules/core/contracts';
import type { RuleSnapshot } from '../src/lib/rules/core/transactions';
import { createMovementWindowHandler } from '../src/lib/rules/integration/movementWindows';

type State={x:number;actions:number;hp:number;reaction:boolean;speedFt?:number};
const source={id:'test:stride',kind:'basic',name:'Stride'} as const;
const definition:ActionDefinition={id:source.id,source,traits:{action:[{id:'move'}]},costs:[{id:'action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:'movement',type:'ground.move',data:{}}],automation:'automated'};
const registry=new RuleRegistry();registry.registerAction(definition);
const mutate=(state:Readonly<State>,change:StateChange):State=>{
 switch(change.type){
  case 'pay':return {...state,actions:state.actions-1};
  case 'move':return {...state,x:Number(change.data.x)};
  case 'hazard':return {...state,hp:Math.max(0,state.hp-2)};
  case 'reaction':return {...state,reaction:false,hp:Math.max(0,state.hp-Number(change.data.damage)),...(state.speedFt===undefined?{}:{speedFt:5})};
  default:throw Error('Unknown change');
 }
};
const effects=new EffectRegistry<State>();
effects.register(createMovementWindowHandler<State>({
 path:()=>({points:[0,1,2,3].map(x=>({x,y:0,zFt:0})),cost:15,suppressReactions:false}),
 position:s=>({x:s.x,y:0,zFt:0}),
 canContinue:s=>s.hp>0,
 step:(s,_i,_from,_to,p)=>p.spentFt+5<=(s.speedFt??15)?{spentFt:p.spentFt+5,ruggedUsed:p.ruggedUsed}:null,
 move:(_s,i,_from,to,index)=>[{id:i.occurrenceId+':move:'+index,type:'move',source,entityId:'mover',data:{x:to.x}}],
 enter:(s,i,_from,to,index)=>to.x===1?{status:s.hp<=2?'disrupted':'continue',changes:[{id:i.occurrenceId+':hazard:'+index,type:'hazard',source,entityId:'mover',data:{}}],events:[],trace:[]}:{status:'continue',changes:[],events:[],trace:[]},
 // Fixture provider, not a production Strike implementation. The same reactor
 // threatens two successive squares; the scheduler must offer only once.
 candidates:(s,_a,event)=>s.reaction&&s.x>=1?[{id:event.id+':reaction',eventId:event.id,reactorId:'foe',actionId:'reactive-strike'}]:[],
 beginReaction:(_s,_a,choice,_e,random)=>({status:'finished',changes:[{id:choice.id,type:'reaction',source,entityId:'mover',data:{damage:Math.floor(random.next()*6)+1}}]}),
 resumeReaction:()=>{throw Error('Unexpected nested reaction');},
 mutate,
}));
const resolver=new ActionResolver(registry,{
 context:(_s,d,r)=>({actorId:r.actorId,actionId:d.id,targetIds:r.targetIds,source:d.source,traits:d.traits,options:[],facts:{}}),
 validate:s=>s.actions>0?[]:[{code:'no-actions',ruleId:source.id,message:'No actions'}],
 pay:(_s,a)=>[{id:a.context.instance!.id+':pay',type:'pay',source,entityId:'mover',data:{}}],
 mutate,...effects.ports(mutate),
 onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
 resolve:()=>{throw Error('Use registered effect');},
},'movement-test-v1');
const request:ActionRequest={id:'move-tx',actionId:source.id,actorId:'mover',targetIds:[]};
const initial:RuleSnapshot<State>={revision:0,state:{x:0,actions:3,hp:10,reaction:true},receipts:[]};
const pending=resolver.execute(initial,request,0,new SeededRandom(42));
assert.equal(pending.status,'pending');
if(pending.status!=='pending')throw Error('Expected pending');
assert.deepEqual(pending.snapshot.state,initial.state);
assert.equal(pending.pending.workingState.x,1);
assert.equal(pending.pending.workingState.actions,2);
assert.equal(pending.pending.workingState.hp,8);
const restored=JSON.parse(JSON.stringify(pending.snapshot)) as RuleSnapshot<State>;
const decline:ReactionDecision={id:'decision',transactionId:request.id,windowId:pending.pending.windowId,choiceId:null};
const done=resolver.resume(restored,decline,1,new SeededRandom(999));
assert.equal(done.status,'completed');
assert.deepEqual(done.snapshot.state,{x:3,actions:2,hp:8,reaction:true});
assert.equal(done.snapshot.receipts[0].events.filter(e=>e.type==='movement.leave').length,3);
assert.equal(done.snapshot.receipts[0].events.filter(e=>e.type==='movement.enter').length,3);
assert.equal(resolver.resume(done.snapshot,decline,1,new SeededRandom(1)).status,'replayed');
assert.equal(resolver.resume(restored,{...decline,windowId:'wrong'},1,new SeededRandom(1)).status,'rejected');
const accepted={...decline,id:'accept',choiceId:pending.pending.choices[0].id};
const hit=resolver.resume(restored,accepted,1,new SeededRandom(99));
assert.equal(hit.status,'completed');
assert.equal(hit.snapshot.state.reaction,false);
assert.equal(hit.snapshot.state.actions,2);
assert.equal(hit.snapshot.state.x,3);
assert.ok(hit.snapshot.state.hp<10);
const fragile=resolver.execute({...initial,state:{...initial.state,hp:3}},request,0,new SeededRandom(42));
if(fragile.status!=='pending')throw Error('Expected pending');
const interrupted=resolver.resume(fragile.snapshot,{...accepted,windowId:fragile.pending.windowId,choiceId:fragile.pending.choices[0].id},1,new SeededRandom(99));
assert.equal(interrupted.status,'disrupted');
assert.deepEqual(interrupted.snapshot.state,{x:1,actions:2,hp:0,reaction:false});
assert.equal(interrupted.snapshot.receipts[0].events.filter(e=>e.type==='movement.enter').length,1);
console.log('Movement reaction window integration passed: suspension, JSON restore, decline deduplication, acceptance, interruption and replay.');

const hazardKnockout=resolver.execute({...initial,state:{...initial.state,hp:2}},request,0,new SeededRandom(42));
assert.equal(hazardKnockout.status,'disrupted');
assert.deepEqual(hazardKnockout.snapshot.state,{x:1,actions:2,hp:0,reaction:true});
assert.equal(hazardKnockout.snapshot.receipts[0].events.filter(e=>e.type==='movement.enter').length,1);

const slowed=resolver.execute({...initial,state:{...initial.state,speedFt:15}},request,0,new SeededRandom(42));
assert.equal(slowed.status,'pending');
if(slowed.status!=='pending')throw Error('Expected movement reaction');
const afterSlow=resolver.resume(JSON.parse(JSON.stringify(slowed.snapshot)),{...accepted,windowId:slowed.pending.windowId,choiceId:slowed.pending.choices[0].id},1,new SeededRandom(99));
assert.equal(afterSlow.status,'disrupted');
assert.equal(afterSlow.snapshot.state.x,1);
assert.equal(afterSlow.snapshot.state.actions,2);
assert.deepEqual(afterSlow.snapshot.receipts[0].events.filter(e=>e.type==='movement.enter').map(e=>e.data.spentFt),[5]);
