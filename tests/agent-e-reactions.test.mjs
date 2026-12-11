import test from 'node:test';
import assert from 'node:assert/strict';
import {createReactionDriver} from '../src/lib/rules/resolution/reactions.mjs';
const event=(id,parentEventId)=>({id,type:'action.started',transactionId:'tx',actorId:'hero',actionId:'interact',targetIds:[],data:{},...(parentEventId?{parentEventId}:{})});
const choice=(eventId,reactorId)=>({id:eventId+':'+reactorId,eventId,reactorId,actionId:'test-reaction'});
const change=(id,entityId)=>({id,entityId,type:'spend',source:{id:'test',kind:'feat',name:'Test'},data:{}});
const mutate=(state,c)=>({...state,[c.entityId]:false});
const rng={next:()=>{throw Error('Unexpected roll')}};
const decision=(result,id,choiceId)=>({id,transactionId:'tx',windowId:result.windowId,choiceId});
const apply=(state,result)=>result.changes.reduce(mutate,state);
function driver(overrides={}) {
 return createReactionDriver({
  candidates:(state,action,e)=>['a','b'].filter(r=>state[r]).map(r=>choice(e.id,r)),
  beginReaction:(state,action,c)=>({status:'finished',changes:[change(c.id,c.reactorId)]}),
  resumeReaction:()=>{throw Error('Unexpected nested resume')},
  mutate,...overrides,
 });
}
test('onStart and resumeStart match resolver port shape and revalidate next reactor',()=>{
 const d=driver(), state={a:true,b:true};
 const onStart=d.onStart, resumeStart=d.resumeStart;
 const p=onStart(state,{},event('root'),rng);
 assert.equal(p.status,'pending'); assert.equal(p.choices[0].reactorId,'a');
 assert.deepEqual(state,{a:true,b:true});
 const q=resumeStart(state,{},JSON.parse(JSON.stringify(p.continuation)),decision(p,'d1',p.choices[0].id),rng);
 assert.equal(q.status,'pending'); assert.equal(q.choices[0].reactorId,'b');
 assert.notEqual(p.windowId,q.windowId);
 assert.equal(q.changes.length,1);
 const s=apply(state,q);
 const done=resumeStart(s,{},q.continuation,decision(q,'d2',null),rng);
 assert.equal(done.status,'continue'); assert.equal(done.changes.length,0); assert.deepEqual(s,{a:false,b:true});
 assert.throws(()=>resumeStart(s,{},q.continuation,decision(p,'stale',null),rng),/Stale/);
});
test('nested windows apply partial effects once, then resume outer reaction',()=>{
 const d=driver({
  candidates:(s,a,e)=>e.id==='root'?(s.a?[choice(e.id,'a')]:[]):(s.b?[choice(e.id,'b')]:[]),
  beginReaction:(s,a,c,e)=>e.id==='root'?{status:'window',changes:[change('outer-spend','a')],event:event('nested','root'),continuation:{step:2}}:{status:'finished',changes:[change('inner-spend','b')],disruptsTrigger:true},
  resumeReaction:(s,a,c,k,n)=>{assert.deepEqual(k,{step:2});assert.equal(n.disrupted,true);assert.deepEqual(s,{a:false,b:false});return {status:'finished',disruptsTrigger:true};},
 });
 let s={a:true,b:true};
 const p=d.onStart(s,{},event('root'),rng);
 const q=d.resumeStart(s,{},p.continuation,decision(p,'d1',p.choices[0].id),rng);
 assert.equal(q.status,'pending');assert.equal(q.events[0].id,'nested');assert.equal(q.changes[0].id,'outer-spend');s=apply(s,q);
 const done=d.resumeStart(s,{},q.continuation,decision(q,'d2',q.choices[0].id),rng);
 assert.equal(done.status,'disrupted');assert.deepEqual(done.changes.map(c=>c.id),['inner-spend']);assert.equal(done.events.length,0);
});
test('ineligible and forged choice cannot spend resources',()=>{
 const d=driver(),s={a:true,b:true};
 const p=d.onStart(s,{},event('root'),rng);
 assert.throws(()=>d.resumeStart(s,{},p.continuation,decision(p,'d','fake'),rng),/not offered/);
 assert.throws(()=>d.resumeStart({a:false,b:true},{},p.continuation,decision(p,'d',null),rng),/no longer eligible/);
});
test('closed schedule retains movement opportunity across separate root windows',()=>{
 const d=driver(),s={a:true,b:false};
 const p=d.open(s,{},event('exit1'),rng,undefined,'stride1');
 const q=d.resume(s,{},p.resolution.continuation,decision(p.resolution,'d',null),rng);
 assert.equal(q.resolution.status,'continue');
 const same=d.open(s,{},event('exit2'),rng,q.schedule,'stride1');
 assert.equal(same.resolution.status,'continue');
 const other=d.open(s,{},event('exit3'),rng,same.schedule,'stride2');
 assert.equal(other.resolution.status,'pending');
});
test('duplicate nested event and wrong parent reject',()=>{
 const d=driver({beginReaction:()=>({status:'window',event:event('nested','wrong'),continuation:{}})});
 const p=d.onStart({a:true},{},event('root'),rng);
 assert.throws(()=>d.resumeStart({a:true},{},p.continuation,decision(p,'d',p.choices[0].id),rng),/link to parent/);
});
test('fresh eligibility sees effects before another reaction is offered',()=>{
 const d=driver({beginReaction:()=>({status:'finished',changes:[change('a','a'),change('b','b')]})});
 const p=d.onStart({a:true,b:true},{},event('root'),rng);
 const done=d.resumeStart({a:true,b:true},{},p.continuation,decision(p,'d',p.choices[0].id),rng);
 assert.equal(done.status,'continue');assert.equal(done.changes.length,2);
});

test('exclusive response closes after one accepted reactor, but decline offers the next',()=>{
 const d=driver(),state={a:true,b:true},e={...event('redirect'),data:{responsePolicy:'first-accepted'}};
 const p=d.onStart(state,{},e,rng);
 const accepted=d.resumeStart(state,{},p.continuation,decision(p,'accept',p.choices[0].id),rng);
 assert.equal(accepted.status,'continue');assert.deepEqual(apply(state,accepted),{a:false,b:true});
 const declined=d.resumeStart(state,{},p.continuation,decision(p,'decline',null),rng);
 assert.equal(declined.status,'pending');assert.equal(declined.choices[0].reactorId,'b');
});
