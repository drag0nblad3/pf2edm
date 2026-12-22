import assert from 'node:assert/strict';
import type {CompiledEntry,EventResolution,RuleEvent} from '../src/lib/rules/core/contracts';
import {createReactionDriver} from '../src/lib/rules/resolution/reactions.mjs';
import {entryReactionBindings,entryReactionChoices,entryTriggerBindings,entryTriggerHandler} from '../src/lib/rules/core/entryTriggers';
import {LifecycleDispatch} from '../src/lib/rules/core/lifecycleDispatch';

const source={id:'feats:x',kind:'feat' as const,name:'X'};
const action=(id:string,automation:'automated'|'manual')=>({id,source,traits:{},costs:[],target:{min:0,max:0,kind:'self'},effects:[],automation});
const trigger=(id:string,activation:'automatic'|'reaction',actionId:string,predicate?:{option:string})=>({id,event:'turn.start' as const,activation,actionId,...(predicate?{predicate}:{})});
const entry:CompiledEntry={sourceId:'feats:x',sourceKind:'feat',status:'partial',unresolvedClauses:['other text'],rules:[],resources:[],
 actions:[action('x:heal','automated'),action('x:note','manual')],
 triggers:[trigger('always','automatic','x:heal'),trigger('wounded','automatic','x:heal',{option:'self:wounded'}),
  trigger('choose','reaction','x:heal'),trigger('by-hand','automatic','x:note')]};
const bindings=entryTriggerBindings({entry,ownerId:'a',applicationId:'item-1',order:1});
// Reactions wait for a choice and manual actions never fire by themselves.
assert.deepEqual(bindings.map(b=>b.trigger.id),['always','wounded']);
assert.throws(()=>entryTriggerBindings({entry:{...entry,status:'dni'},ownerId:'a',applicationId:'item-1',order:1}));

type State={hp:number;options:string[]};
const dispatch=new LifecycleDispatch<State>();
dispatch.register(entryTriggerHandler<State>({
 bindings:()=>bindings,
 context:(state,binding,{event})=>({source:binding.action.source,actionId:binding.action.id,actorId:event.actorId,targetIds:[],traits:{},options:state.options,facts:{}}),
 settle:(_state,binding,{occurrenceId})=>({changes:[{id:occurrenceId+':heal',type:'heal',entityId:'a',source:binding.action.source,data:{amount:1}}],events:[],trace:[]}),
}));
const settle=dispatch.ports((state,change)=>({...state,hp:state.hp+Number(change.data.amount)}),()=>bindings.map(b=>b.subscription));
const request={id:'r',actionId:'turn',actorId:'a',targetIds:[]};
const event:RuleEvent={id:'r:start',type:'turn.start',transactionId:'r',actorId:'a',actionId:'turn',targetIds:[],data:{}};
const run=(options:string[])=>settle({hp:5,options},request,{changes:[],events:[event],trace:[]}).changes.length;
assert.equal(run([]),1);
assert.equal(run(['self:wounded']),2);
const offered=entryReactionBindings({entry,ownerId:'a',applicationId:'item-1',order:1});
assert.deepEqual(offered.map(b=>b.trigger.id),['choose']);
let affordable=true,used=0;
const driver=createReactionDriver({
 candidates:(_state:unknown,_action:unknown,e:RuleEvent)=>entryReactionChoices(offered,e,{
  context:binding=>({source:binding.action.source,actionId:binding.action.id,actorId:e.actorId,targetIds:[],traits:{},options:[],facts:{}}),
  affordable:()=>affordable}),
 beginReaction:()=>{used++;affordable=false;return {status:'finished',changes:[],events:[],trace:[]};},
 resumeReaction:()=>{throw Error('No nested window');},
 mutate:(state:unknown)=>state,
});
const open=(e:RuleEvent)=>driver.open({},{},e,{next:()=>0.5},undefined,undefined).resolution as EventResolution;
const opened=open(event);
assert.equal(opened.status,'pending');
if(opened.status==='pending'){
 const done=driver.resume({},{},opened.continuation,{id:'d',transactionId:'r',windowId:opened.windowId!,choiceId:opened.choices[0].id},{next:()=>0.5}).resolution;
 assert.equal(done.status,'continue');assert.equal(used,1);
}
assert.equal(open({...event,id:'r:again'}).status,'continue','spent reaction is not offered');
console.log('Entry triggers: automatic binding, predicates and dispatch pass');
