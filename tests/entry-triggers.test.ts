import assert from 'node:assert/strict';
import type {CompiledEntry,EventResolution,RuleEvent} from '../src/lib/rules/core/contracts';
import {createReactionDriver} from '../src/lib/rules/resolution/reactions.mjs';
import {entryReactionBindings,entryReactionChoices,entryTriggerBindings,entryTriggerHandler} from '../src/lib/rules/core/entryTriggers';
import type {Combatant} from '../src/types/pf2e';
import type {CompiledResource} from '../src/lib/rules/core/contracts';
import {entryPaymentIssue,payEntryAction} from '../src/lib/rules/resolution/entryPayment';
import {spendItemUse} from '../src/lib/rules/resolution/itemUses';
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

// Payment: each pool uses its saved ledger, and nothing is spent unless every
// cost can be paid.
const pool=(id:string,max:number,recovery:CompiledResource['recovery'],scope:CompiledResource['scope']='owner')=>({id,scope,max,recovery});
const pays=(resources:CompiledResource[],...costs:[string,number][]):CompiledEntry=>({...entry,triggers:[],resources,
 actions:[{...action('x:pay','automated'),costs:costs.map(([resource,amount],i)=>({id:'c'+i,resource,amount}))}]});
const owner={id:'a',reactionAvailable:true,conditions:[]} as unknown as Combatant;
const at=(round:number,nowSeconds=round*6)=>({encounterId:'e',round,nowSeconds});
const issue=(e:CompiledEntry,actor:Combatant,clock?:ReturnType<typeof at>,applicationId?:string)=>entryPaymentIssue({actor,entry:e,actionId:'x:pay',clock,applicationId});
const pay=(e:CompiledEntry,actor:Combatant,clock?:ReturnType<typeof at>,applicationId?:string)=>payEntryAction({actor,entry:e,actionId:'x:pay',clock,applicationId});
const twiceDaily=pays([pool('x/day',2,{kind:'daily-preparations'})],['x/day',1]);
const spentTwice=pay(twiceDaily,pay(twiceDaily,owner));
assert.deepEqual(spentTwice.daily?.classFeatureDailyUses,['x/day','x/day']);
assert.equal(issue(twiceDaily,spentTwice),'No uses left today');
assert.throws(()=>pay(twiceDaily,spentTwice),/No uses left/);
const perRound=pays([pool('x/round',1,{kind:'round'})],['x/round',1]),usedRound=pay(perRound,owner,at(1));
assert.ok(issue(perRound,usedRound,at(1)));assert.equal(issue(perRound,usedRound,at(2)),undefined);
const perFight=pays([pool('x/fight',1,{kind:'encounter'})],['x/fight',1]);
assert.ok(issue(perFight,pay(perFight,owner,at(1)),at(9)));
const perMinute=pays([pool('x/minute',1,{kind:'seconds',seconds:60})],['x/minute',1]),usedMinute=pay(perMinute,owner,at(1));
assert.ok(issue(perMinute,usedMinute,at(10)));assert.equal(issue(perMinute,usedMinute,at(11)),undefined);
// Two copies of an item have separate pools; an unnamed copy cannot pay.
const item=pays([pool('x/item',1,{kind:'daily-preparations'},'source')],['x/item',1]),usedOne=pay(item,owner,undefined,'copy-1');
assert.ok(issue(item,usedOne,undefined,'copy-1'));assert.equal(issue(item,usedOne,undefined,'copy-2'),undefined);assert.ok(issue(item,owner));
const both=pays([pool('x/day',1,{kind:'daily-preparations'})],['reaction',1],['x/day',1]),paidBoth=pay(both,owner);
assert.equal(paidBoth.reactionAvailable,false);assert.deepEqual(paidBoth.daily?.classFeatureDailyUses,['x/day']);
const noReaction={...owner,reactionAvailable:false};
assert.throws(()=>pay(both,noReaction),/Reaction unavailable/);assert.equal(noReaction.daily,undefined);
// A single-use item is paid with one copy of its own stack, and its action cost
// is taken here only when the action pipeline has not already done so.
const potion=pays([pool('items:p/uses',1,{kind:'never'},'source')],['actions',1],['items:p/uses',1]);
const stack=(over:object={})=>({...owner,consumables:[{id:'mine',equipmentSourceId:'items:p',quantity:2,usedThisSession:1,...over}]}) as unknown as Combatant;
const use=(actor:Combatant,applicationId='mine')=>({actor,entry:potion,actionId:'x:pay',applicationId,actionsPaid:true as const});
assert.equal(payEntryAction(use(stack())).consumables![0].usedThisSession,2);
for(const [actor,id] of [[stack({usedThisSession:2}),'mine'],[stack({equipmentSourceId:'items:other'}),'mine'],[stack(),'theirs'],[stack({usedThisSession:-1}),'mine'],[owner,'mine']] as const)
 assert.match(entryPaymentIssue(use(actor,id))??'',/^No unused copy/);
assert.match(issue(potion,stack(),undefined,'mine')??'',/^Unsupported cost: actions/);
assert.throws(()=>spendItemUse(stack(),'mine',2),/No unused copy/);
// Costs without an owner here are refused, not skipped.
for(const e of [pays([],['actions',1]),pays([pool('x/turn',1,{kind:'turn'})],['x/turn',1]),pays([pool('x/uses',1,{kind:'never'})],['x/uses',1]),
 pays([pool('x/minutes',2,{kind:'seconds',seconds:60})],['x/minutes',1])])assert.match(issue(e,owner,at(1))??'',/^Unsupported/);
assert.match(issue(perRound,owner)??'',/^Clock required/);
console.log('Entry triggers and payment pass');
