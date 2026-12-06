import assert from 'node:assert/strict';
import type {ActionDefinition,ActionRequest,RuleSource,StateChange,RuleContext,RandomSource,ReactionDecision} from '../src/lib/rules/core/contracts';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {ActionResolver,type ResolverPorts} from '../src/lib/rules/core/actionResolver';
import {EffectRegistry} from '../src/lib/rules/core/effectRegistry';
import {checkedDie,dieRollerFromRandom,evaluateCheckDegree} from '../src/lib/rules/resolution/checks';
import {counteract} from '../src/lib/rules/effects/counteract';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';

type State={actions:number;hp:number;penalty:number;dc:number;save:number;effectRank:number;sourceRank:number;counteracted:boolean};
const initial:RuleSnapshot<State>={revision:0,receipts:[],state:{actions:3,hp:20,penalty:0,dc:17,save:7,effectRank:2,sourceRank:1,counteracted:false}};
const source:RuleSource={id:'fixture:composition',name:'Composition fixture',kind:'spell'};
const creature:RuleSource={...source,id:'fixture:creature',kind:'creature',name:'Creature fixture'};
const degrees=['criticalSuccess','success','failure','criticalFailure'] as const;
const issue=(id:string,message:string)=>[{code:'invalid-effect-data',ruleId:id,message}];
const registry=new RuleRegistry(),effects=new EffectRegistry<State>();
let rolls=0,starts=0,resumes=0;
const change=(id:string,source:RuleSource,entityId:string,type:string,value:number|boolean):StateChange=>({id,source,entityId,type,data:{value}});
effects.register({type:'check.degree',outcomes:degrees,validate:(_s,v)=>Object.keys(v.effect.data).length===0?[]:issue(v.effect.id,'Unexpected input'),
 begin:(s,v,rng)=>{rolls++;const natural=checkedDie(dieRollerFromRandom(rng),20);return {status:'continue',outcome:evaluateCheckDegree(natural,natural+s.save,s.dc),changes:[],events:[],trace:[]};}});
effects.register({type:'state.numeric',validate:(_s,v)=>['hp','penalty'].includes(String(v.effect.data.field))&&typeof v.effect.data.amount==='number'?[]:issue(v.effect.id,'Invalid numeric input'),
 begin:(_s,v)=>({status:'continue',changes:[change(v.occurrenceId,v.action.definition.source,'recipient',String(v.effect.data.field),Number(v.effect.data.amount))],events:[],trace:[]})});
effects.register({type:'effect.counteract',outcomes:['removed','retained'],validate:()=>[],
 begin:(s,v,rng)=>{
  const natural=checkedDie(dieRollerFromRandom(rng),20),degree=evaluateCheckDegree(natural,natural+s.save,s.dc);
  const outcome=counteract(s.sourceRank,{kind:'spell',rank:s.effectRank,dc:s.dc},degree);
  return {status:'continue',outcome:outcome.counteracted?'removed':'retained',changes:[change(v.occurrenceId,v.action.definition.source,'recipient','counteracted',outcome.counteracted)],events:[],trace:[]};
 }});
effects.register({type:'reaction.window',validate:()=>[],begin:(_s,v)=>{starts++;return {status:'pending',windowId:v.occurrenceId+':window',choices:[{id:'react',reactorId:'recipient',eventId:v.occurrenceId,actionId:'fixture:reaction'}],continuation:{ready:true}};},
 resume:(_s,_v,c,d)=>{resumes++;assert.deepEqual(c,{ready:true});assert.equal(d.choiceId,null);return {status:'continue',changes:[],events:[],trace:[]};}});
const base=(id:string,s=source):ActionDefinition=>({id,source:s,automation:'automated',traits:{},target:{kind:'creature',min:1,max:1},costs:[{id:id+':actions',resource:'actions',amount:2}],effects:[]});
const check={id:'check',type:'check.degree',data:{}};
const penalty={id:'penalty',type:'state.numeric',data:{field:'penalty',amount:-1},when:{effectId:'check',outcomes:['failure','criticalFailure']}};
const damage={id:'damage',type:'state.numeric',data:{field:'hp',amount:-4},when:{effectId:'check',outcomes:['failure','criticalFailure']}};
const register=(a:ActionDefinition)=>{registry.registerAction(a);return a;};
const spell=register({...base('fixture:spell'),effects:[check,penalty]});
const ability=register({...base('fixture:ability',creature),effects:[check,{id:'window',type:'reaction.window',data:{}},damage]});
const alternate=register({...base('fixture:counteract'),effects:[
 {id:'counteract',type:'effect.counteract',data:{}},
 {id:'penalty',type:'state.numeric',data:{field:'penalty',amount:-1},when:{effectId:'counteract',outcomes:['retained']}}
]});
const chained=register({...base('fixture:chain'),effects:[check,
 {id:'counteract',type:'effect.counteract',data:{},when:{effectId:'check',outcomes:['failure']}},
 {id:'penalty',type:'state.numeric',data:{field:'penalty',amount:-1},when:{effectId:'counteract',outcomes:['retained']}}
]});
const ports:ResolverPorts<State>={
 context:(_s,a,r,instance):RuleContext=>({actorId:r.actorId,targetIds:r.targetIds,source:a.source,actionId:a.id,traits:a.traits,options:[],facts:{},instance}),
 validate:()=>[],pay:(_s,a)=>[change(a.context.instance!.id+':debit',a.definition.source,a.context.actorId,'actions',-a.costs[0].amount)],
 mutate:(s,c)=>c.type==='counteracted'?{...s,counteracted:c.data.value===true}:['actions','hp','penalty'].includes(c.type)?{...s,[c.type]:s[c.type as 'actions'|'hp'|'penalty']+Number(c.data.value)}:(()=>{throw Error('Unknown mutation');})(),
 onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),resolve:()=>{throw Error('Separate executor prohibited');}
};
const resolver=new ActionResolver(registry,{...ports,...effects.ports(ports.mutate)},'composition-v1');
const request=(a:ActionDefinition,id=a.id):ActionRequest=>({id,actionId:a.id,actorId:'origin',targetIds:['recipient']});
const random=(natural:number):RandomSource=>({next:()=> (natural-.5)/20});
const execute=(a:ActionDefinition,n:number)=>resolver.execute(initial,request(a),0,random(n));
assert.equal(resolver.availability(initial,request(spell)).allowed,true);assert.equal(rolls,0);
const legacy=new ActionResolver(registry,{...ports,effectSupport:()=>[]});
assert.ok(legacy.availability(initial,request(spell)).issues.some(i=>i.code==='effect-composition-unverified'));
assert.equal(legacy.execute(initial,request(spell),0,{next:()=>{throw Error('Legacy must not roll');}}).status,'rejected');
const fail=execute(spell,5);assert.equal(fail.status,'completed');assert.equal(fail.snapshot.state.penalty,-1);assert.equal(fail.snapshot.state.actions,1);
const pass=execute(spell,15);assert.equal(pass.status,'completed');assert.equal(pass.snapshot.state.penalty,0);assert.equal(pass.snapshot.state.actions,1);
assert.ok(pass.snapshot.receipts[0].events.some(e=>e.type==='effect.outcome'&&e.data.effectId==='penalty'&&e.data.status==='skipped'));
assert.equal(execute(alternate,10).snapshot.state.counteracted,true);
assert.equal(execute(alternate,10).snapshot.state.penalty,0);
assert.equal(execute(alternate,9).snapshot.state.penalty,-1);
const skipped=execute(chained,15);assert.equal(skipped.status,'completed');assert.equal(skipped.snapshot.state.counteracted,false);assert.equal(skipped.snapshot.state.penalty,0);
assert.deepEqual(skipped.snapshot.receipts[0].events.filter(e=>e.type==='effect.outcome').map(e=>e.data.status),['completed','skipped','skipped']);
const pending=execute(ability,5);assert.equal(pending.status,'pending');
if(pending.status!=='pending')throw Error('Missing pending fixture');
assert.equal(pending.snapshot.state.actions,3);assert.equal(pending.pending.workingState.actions,1);
const decision:ReactionDecision={id:'decline',transactionId:request(ability).id,windowId:pending.pending.windowId,choiceId:null};
const restored=JSON.parse(JSON.stringify(pending.snapshot)) as RuleSnapshot<State>;
const noRoll={next:()=>{throw Error('Resume/replay must not repeat the check');}};
const resumed=resolver.resume(restored,decision,1,noRoll);
assert.equal(resumed.status,'completed');assert.equal(resumed.snapshot.state.hp,16);assert.equal(resumed.snapshot.state.actions,1);assert.equal(starts,1);assert.equal(resumes,1);
assert.equal(resolver.resume(resumed.snapshot,decision,1,noRoll).status,'replayed');assert.equal(resumes,1);
const corrupt={...restored,pending:{...restored.pending!,events:restored.pending!.events.filter(e=>e.type!=='effect.outcome')}};
assert.equal(resolver.resume(corrupt,decision,1,noRoll).status,'rejected');
const forged={...restored,pending:{...restored.pending!,events:restored.pending!.events.map(e=>e.type==='effect.outcome'?{...e,data:{...e.data,outcome:'invalid'}}:e)}};
assert.equal(resolver.resume(forged,decision,1,noRoll).status,'rejected');
const unsupported=register({...base('fixture:unsupported-branch'),effects:[check,{...penalty,type:'unknown'}]});
const wrong=register({...base('fixture:wrong-outcome'),effects:[check,{...penalty,when:{effectId:'check',outcomes:['unknown']}}]});
const forward=register({...base('fixture:forward'),effects:[penalty,check]});
const malformed=register({...base('fixture:bad-branch'),effects:[check,{...penalty,data:{field:'unknown',amount:1}}]});
for(const a of [unsupported,wrong,forward,malformed]){
 const r=resolver.execute(initial,request(a),0,noRoll);assert.equal(r.status,'rejected',a.id);assert.deepEqual(r.snapshot,initial);
}
effects.register({type:'bad-outcome',outcomes:['yes'],validate:()=>[],begin:()=>({status:'continue',outcome:'no',changes:[],events:[],trace:[]})});
const bad=register({...base('fixture:bad-producer'),effects:[{id:'producer',type:'bad-outcome',data:{}}]});
assert.equal(resolver.execute(initial,request(bad),0,noRoll).status,'rejected');
assert.deepEqual(initial.state,{actions:3,hp:20,penalty:0,dc:17,save:7,effectRank:2,sourceRank:1,counteracted:false});
console.log('Composable effect outcomes: spell/creature branches, shared check/counteract primitives, skip propagation, complete preflight, pending history, atomic rejection and replay.');
