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

/** Target scope uses the same resolver, payment, event history and mutation path. */
effects.register({type:'target.check',targetScoped:true,repeatedTargetScoped:true,outcomes:degrees,validate:(_s,v)=>v.targetId&&v.action.context.targetIds.includes(v.targetId)?[]:issue(v.effect.id,'Missing target'),
 begin:(s,v,rng)=>{rolls++;const natural=checkedDie(dieRollerFromRandom(rng),20);return {status:'continue',outcome:evaluateCheckDegree(natural,natural+s.save,s.dc),changes:[],events:[],trace:[]};}});
effects.register({type:'target.window',targetScoped:true,validate:(_s,v)=>v.targetId?[]:issue(v.effect.id,'Missing target'),
 begin:(_s,v)=>v.targetId==='a'?{status:'continue',changes:[],events:[],trace:[]}:
 {status:'pending',windowId:v.occurrenceId+':window',choices:[{id:'target-reaction',reactorId:v.targetId!,eventId:v.occurrenceId,actionId:'fixture:reaction'}],continuation:{target:v.targetId!}},
 resume:(_s,v,c,d)=>{assert.deepEqual(c,{target:v.targetId});assert.equal(d.choiceId,null);return {status:'continue',changes:[],events:[],trace:[]};}});
effects.register({type:'target.damage',targetScoped:true,repeatedTargetScoped:true,validate:(_s,v)=>v.targetId?[]:issue(v.effect.id,'Missing target'),
 begin:(_s,v)=>({status:'continue',changes:[change(v.occurrenceId,v.action.definition.source,v.targetId!,'hp',-4)],events:[],trace:[]})});
const targetCheck={id:'target-check',type:'target.check',scope:'target' as const,data:{}};
const targetDamage={id:'target-damage',type:'target.damage',scope:'target' as const,data:{},when:{effectId:'target-check',outcomes:['failure','criticalFailure']}};
const areaBase={...base('fixture:area'),target:{kind:'creature',min:2,max:3}};
const area=register({...areaBase,effects:[targetCheck,{id:'target-window',type:'target.window',scope:'target',data:{}},targetDamage]});
const areaRequest={...request(area),targetIds:['a','b','c']};
let nextRoll=0;const naturals=[5,15,5];
const areaPending=resolver.execute(initial,areaRequest,0,{next:()=> (naturals[nextRoll++]-.5)/20});
assert.equal(areaPending.status,'pending');
if(areaPending.status!=='pending')throw Error('Missing target pending fixture');
assert.equal(nextRoll,3);assert.equal(areaPending.pending.workingState.actions,1);
const areaDecision:ReactionDecision={id:'area-decline-b',transactionId:areaRequest.id,windowId:areaPending.pending.windowId,choiceId:null};
const areaSaved=JSON.parse(JSON.stringify(areaPending.snapshot)) as RuleSnapshot<State>;
const areaNext=resolver.resume(areaSaved,areaDecision,1,noRoll);
assert.equal(areaNext.status,'pending');
if(areaNext.status!=='pending')throw Error('Missing second target pending fixture');
const lastDecision:ReactionDecision={id:'area-decline-c',transactionId:areaRequest.id,windowId:areaNext.pending.windowId,choiceId:null};
const areaDone=resolver.resume(areaNext.snapshot,lastDecision,2,noRoll);
assert.equal(areaDone.status,'completed');
if(areaDone.status!=='completed')throw Error('Area did not complete');
assert.equal(areaDone.snapshot.state.actions,1);assert.equal(areaDone.snapshot.state.hp,12);
assert.deepEqual(areaDone.receipt.changes.filter(c=>c.type==='hp').map(c=>c.entityId),['a','c']);
const targetReceipts=areaDone.receipt.events.filter(e=>e.type==='effect.outcome');
assert.deepEqual(targetReceipts.map(e=>[e.data.effectId,e.targetIds[0],e.data.status]),[
 ['target-check','a','completed'],['target-check','b','completed'],['target-check','c','completed'],
 ['target-window','a','completed'],['target-window','b','completed'],['target-window','c','completed'],
 ['target-damage','a','completed'],['target-damage','b','skipped'],['target-damage','c','completed']]);
assert.equal(new Set(targetReceipts.map(e=>e.id)).size,9);
const omitted={...areaSaved,pending:{...areaSaved.pending!,events:areaSaved.pending!.events.filter(e=>!(e.type==='effect.outcome'&&e.data.effectId==='target-window'))}};
assert.equal(resolver.resume(omitted,areaDecision,1,noRoll).status,'rejected');
const swapped={...areaSaved,pending:{...areaSaved.pending!,events:areaSaved.pending!.events.map(e=>e.type==='effect.outcome'&&e.targetIds[0]==='a'?{...e,targetIds:['b']}:e)}};
assert.equal(resolver.resume(swapped,areaDecision,1,noRoll).status,'rejected');
const rootProducer=register({...areaBase,id:'fixture:root-to-target',effects:[check,{...targetDamage,when:{effectId:'check',outcomes:['failure']}}]});
const rootResult=resolver.execute(initial,{...request(rootProducer),targetIds:['a','b']},0,random(5));
assert.equal(rootResult.status,'completed');assert.equal(rootResult.snapshot.state.hp,12);
const invalidScope=register({...areaBase,id:'fixture:bad-scope',effects:[{...check,scope:'target'}]});
const invalidDependency=register({...areaBase,id:'fixture:bad-cross-scope',effects:[targetCheck,{...damage,when:{effectId:'target-check',outcomes:['failure']}}]});
for(const a of [invalidScope,invalidDependency]){
 const out=resolver.execute(initial,{...request(a),targetIds:['a','b']},0,noRoll);
 assert.equal(out.status,'rejected');assert.deepEqual(out.snapshot,initial);
}
const targetOnly=register({...areaBase,id:'fixture:legacy-target',effects:[targetCheck]});
assert.equal(legacy.execute(initial,{...request(targetOnly),targetIds:['a','b']},0,noRoll).status,'rejected');
console.log('Target-local effect outcomes: independent saves, explicit scope, repeated pending windows, root fan-out, target receipt validation, and one payment.');

// Numeric edges reuse exact native change evidence even after a suspended
// target choice. The consumer cannot read a different target or a future
// value. A tampered event disagrees with reconstructed native output.
effects.register({type:'target.numeric-producer',targetScoped:true,numericOutputs:['amount'],
 validate:()=>[],begin:(_s,v)=>({status:'continue',changes:[change(v.occurrenceId+':numeric',v.action.definition.source,v.targetId!,'penalty',v.targetId==='a'?2:3)],events:[],trace:[]}),
 readNumericOutputs(v,changes){const c=changes.filter(c=>c.id===v.occurrenceId+':numeric'&&c.entityId===v.targetId);if(c.length!==1)throw Error('Missing numeric delta');return {amount:Number(c[0].data.value)};}});
effects.register({type:'target.numeric-consumer',targetScoped:true,numericInput:true,validate:()=>[],begin:(_s,v)=>({status:'continue',changes:[change(v.occurrenceId,v.action.definition.source,v.targetId!,'hp',-v.inputValue!)],events:[],trace:[]})});
const numericProducer={id:'value',type:'target.numeric-producer',scope:'target' as const,data:{}};
const numericConsumer={id:'consume',type:'target.numeric-consumer',scope:'target' as const,read:{effectId:'value',output:'amount'},data:{}};
const numericAction=register({...areaBase,id:'fixture:numeric-resume',effects:[numericProducer,{id:'numeric-window',type:'target.window',scope:'target',data:{}},numericConsumer]});
const numericReq={...request(numericAction),targetIds:['a','b']};
const numericPending=resolver.execute(initial,numericReq,0,noRoll);
assert.equal(numericPending.status,'pending');
if(numericPending.status!=='pending')throw Error('Missing numeric suspension');
const numericDecision:ReactionDecision={id:'numeric-decline',transactionId:numericReq.id,windowId:numericPending.pending.windowId,choiceId:null};
const numericSaved:RuleSnapshot<State>=JSON.parse(JSON.stringify(numericPending.snapshot));
const numericDone=resolver.resume(numericSaved,numericDecision,numericSaved.revision,noRoll);
assert.equal(numericDone.status,'completed',JSON.stringify(numericDone));assert.equal(numericDone.snapshot.state.hp,15);
const numericBad={...numericSaved,pending:{...numericSaved.pending!,events:numericSaved.pending!.events.map(e=>e.type==='effect.outcome'&&e.data.effectId==='value'?{...e,data:{...e.data,values:{amount:999}}}:e)}};
assert.equal(resolver.resume(numericBad,numericDecision,numericSaved.revision,noRoll).status,'rejected');
for(const badRead of [{effectId:'missing',output:'amount'},{effectId:'value',output:'missing'}]){
 const bad=register({...areaBase,id:'fixture:bad-numeric:'+badRead.effectId+badRead.output,effects:[numericProducer,{...numericConsumer,read:badRead}]});
 assert.equal(resolver.execute(initial,{...request(bad),targetIds:['a','b']},0,noRoll).status,'rejected');
}

import {nativeActionChoice} from '../src/lib/rules/core/nativeActionChoice';
import {selectRecipientGroup,selectRecipientGroups} from '../src/lib/rules/core/recipientGroups';
{
 effects.register(nativeActionChoice<State,unknown>().handler);
 const action=register({...base('fixture:ordinary-choice'),effects:[check,{id:'choice',type:'primitive.action-choice',scope:'action',data:{options:[{key:'option-1',label:'Apply penalty'},{key:'option-2',label:'Deal damage'}]}},{...damage,when:{effectId:'choice',outcomes:['option-2']}},{...penalty,when:{effectId:'choice',outcomes:['option-1']}}]});
 const pending=execute(action,5);
 assert.equal(pending.status,'pending');
 if(pending.status!=='pending')throw Error('Missing action choice');
 assert.equal(pending.snapshot.state.actions,3);
 const offered=pending.pending.choices[1];
 assert.equal(offered.decisionLabel,'Deal damage');
 const response={id:'ordinary-choice-response',transactionId:action.id,windowId:pending.pending.windowId,choiceId:offered.id};
 assert.equal(resolver.resume(pending.snapshot,{...response,choiceId:null},pending.snapshot.revision,noRoll).status,'rejected');
 const completed=resolver.resume(pending.snapshot,response,pending.snapshot.revision,noRoll);
 assert.equal(completed.status,'completed');
 assert.equal(completed.snapshot.state.actions,1);
 assert.equal(completed.snapshot.state.hp,16);
 assert.equal(completed.snapshot.state.penalty,0);
}
{
 const actors=[{id:'a',x:0},{id:'b',x:1},{id:'c',x:2}];
 assert.deepEqual(selectRecipientGroup(actors,['a','b','c'],{min:1,max:3,next:(a,b)=>Math.abs(a.x-b.x)<=1}),{ok:true,targets:actors});
 assert.equal(selectRecipientGroup(actors,['a','c'],{min:1,max:3,next:(a,b)=>Math.abs(a.x-b.x)<=1}).ok,false);
 assert.equal(selectRecipientGroup(actors.slice(0,2),['c'],{min:1,max:2}).ok,false);
 assert.equal(selectRecipientGroup(actors,['a','a'],{min:1,max:2}).ok,false);
 assert.equal(selectRecipientGroup(actors,['a','a'],{min:1,max:2,repeat:true}).ok,true);
 const groups=[{key:'primary',candidates:actors,ids:['a'],policy:{min:1,max:1}},{key:'secondary',candidates:actors.slice(0,2),ids:['a','b'],policy:{min:1,max:2}}];
 assert.equal(selectRecipientGroups(groups,'disjoint').ok,false);
 const allowed=selectRecipientGroups(groups,'allow');
 assert.ok(allowed.ok);
 assert.deepEqual(allowed.groups.map(g=>g.targets.map(t=>t.id)),[['a'],['a','b']]);
}

// Named recipient groups bind independent leaves through the same registry.
{
 const action=register({...base('fixture:named-groups'),target:{kind:'creature',min:2,max:2,groups:[{key:'primary',min:1,max:1},{key:'secondary',min:1,max:1}],groupOverlap:'disjoint'},effects:[{id:'primary-check',type:'target.check',scope:'target',recipientGroup:'primary',data:{}},{id:'secondary-check',type:'target.check',scope:'target',recipientGroup:'secondary',data:{}}]});
 const grouped=new ActionResolver(registry,{...ports,...effects.ports(ports.mutate),context:(s,a,r,i)=>({...ports.context(s,a,r,i),recipientGroups:{primary:['a'],secondary:['b']}})});
 const req={...request(action),targetIds:['a','b']};
 const result=grouped.execute(initial,req,0,random(5));
 assert.equal(result.status,'completed');
 assert.deepEqual(result.snapshot.receipts[0].events.filter(e=>e.type==='effect.outcome').map(e=>e.targetIds),[['a'],['b']]);
 assert.equal(result.snapshot.state.actions,1);
 const invalid=new ActionResolver(registry,{...ports,...effects.ports(ports.mutate),context:(s,a,r,i)=>({...ports.context(s,a,r,i),recipientGroups:{primary:['a'],secondary:['a']}})});
 assert.equal(invalid.execute(initial,req,0,noRoll).status,'rejected');
 assert.equal(resolver.execute(initial,req,0,noRoll).status,'rejected');
}

// A required target choice after an earlier check restricts subsequent leaves.
import {nativeTargetSelection} from '../src/lib/rules/core/nativeTargetSelection';
{
 effects.register(nativeTargetSelection<State,unknown>((s)=>s.hp===20?[{id:'a',label:'A'},{id:'b',label:'B'},{id:'c',label:'C'}]:[]).handler);
 const action=register({...base('fixture:dynamic-recipients'),target:{kind:'creature',min:3,max:3},effects:[check,{id:'choose',type:'primitive.target-select',scope:'action',data:{min:2,max:2}},{...targetCheck,selectedBy:'choose'}]});
 const req={...request(action),targetIds:['a','b','c']};
 const first=resolver.execute(initial,req,0,random(5));
 assert.equal(first.status,'pending');if(first.status!=='pending')throw Error('Missing target choice');
 const pick=(p:NonNullable<typeof first.snapshot.pending>,label:string,n:number)=>({id:'select-'+n,transactionId:req.id,windowId:p.windowId,choiceId:p.choices.find(c=>c.decisionLabel===label)!.id});
 const second=resolver.resume(first.snapshot,pick(first.pending,'C',1),first.snapshot.revision,noRoll);
 assert.equal(second.status,'pending');if(second.status!=='pending')throw Error('Missing second choice');
 assert.ok(!second.pending.choices.some(c=>c.decisionLabel==='C'));
 assert.equal(second.pending.choices.find(c=>c.decisionLabel==='B')?.decisionTargetId,'b');
 const result=resolver.resume(second.snapshot,pick(second.pending,'B',2),second.snapshot.revision,random(5));
 assert.equal(result.status,'completed');
 assert.equal(result.snapshot.state.actions,1);
 const events=result.snapshot.receipts[0].events.filter(e=>e.type==='effect.outcome'&&e.data.effectId==='target-check');
 assert.deepEqual(events.map(e=>[e.targetIds[0],e.data.status]),[['c','completed'],['b','completed'],['a','skipped']]);
 assert.deepEqual(result.snapshot.receipts[0].events.find(e=>e.type==='effect.outcome'&&e.data.effectId==='choose')?.data.recipients,['c','b']);
}

// The same creature can receive independent checked occurrences without
// duplicate receipt IDs or applying one check's degree to another hit.
{
 const action=register({...base('fixture:repeat-target'),target:{kind:'creature',min:2,max:2,groups:[{key:'hits',min:3,max:3,repeat:true}],groupOverlap:'disjoint'},effects:[{...targetCheck,recipientGroup:'hits'},{...targetDamage,recipientGroup:'hits'}]});
 const grouped=new ActionResolver(registry,{...ports,...effects.ports(ports.mutate),context:(s,a,r,i)=>({...ports.context(s,a,r,i),recipientGroups:{hits:['a','b','a']}})});
 let i=0;const result=grouped.execute(initial,{...request(action),targetIds:['a','b']},0,{next:()=>[.2,.8,.2][i++]});
 assert.equal(result.status,'completed',JSON.stringify(result));assert.equal(i,3);assert.equal(result.snapshot.state.hp,12);assert.equal(result.snapshot.state.actions,1);
 const events=result.snapshot.receipts[0].events.filter(e=>e.type==='effect.outcome');
 assert.equal(new Set(events.map(e=>e.id)).size,6);
 assert.deepEqual(events.filter(e=>e.data.effectId==='target-damage').map(e=>[e.targetIds[0],e.data.targetOccurrence,e.data.status]),[['a',0,'completed'],['b',1,'skipped'],['a',2,'completed']]);
}

// A chain constrains each next pick to the preceding creature, not the
// initial caster. When the chain cannot extend, finish the legal prefix.
{
 const chainEffects=new EffectRegistry<State>();
 const position:Record<string,number>={a:0,b:5,c:10};
 chainEffects.register(nativeTargetSelection<State,unknown>(()=>Object.keys(position).map(id=>({id,label:id})),(_s,a,b)=>Math.abs(position[a]-position[b])).handler);
 chainEffects.register({type:'chain.hit',targetScoped:true,validate:()=>[],begin:(_s,v)=>({status:'continue',changes:[change(v.occurrenceId,v.action.definition.source,v.targetId!,'hp',-1)],events:[],trace:[]})});
 const action=register({...base('fixture:chain-picks'),target:{kind:'creature',min:3,max:3},effects:[{id:'choose',type:'primitive.target-select',scope:'action',data:{min:1,max:3,chainWithinFt:5}},{id:'hit',type:'chain.hit',scope:'target',selectedBy:'choose',data:{}}]});
 const chain=new ActionResolver(registry,{...ports,...chainEffects.ports(ports.mutate)});
 const req={...request(action),targetIds:['a','b','c']};
 const first=chain.execute(initial,req,0,noRoll);assert.equal(first.status,'pending');if(first.status!=='pending')throw Error('Missing chain choice');
 const choose=(p:NonNullable<typeof first.snapshot.pending>,label:string)=>({id:p.windowId+':pick',transactionId:req.id,windowId:p.windowId,choiceId:p.choices.find(c=>c.decisionLabel===label)!.id});
 const second=chain.resume(first.snapshot,choose(first.pending,'c'),first.snapshot.revision,noRoll);assert.equal(second.status,'pending');if(second.status!=='pending')throw Error('Missing second chain choice');
 assert.deepEqual(second.pending.choices.map(c=>c.decisionLabel),['b','Confirm selection']);
 const third=chain.resume(second.snapshot,choose(second.pending,'b'),second.snapshot.revision,noRoll);assert.equal(third.status,'pending');if(third.status!=='pending')throw Error('Missing third chain choice');
 const done=chain.resume(third.snapshot,choose(third.pending,'a'),third.snapshot.revision,noRoll);
 assert.equal(done.status,'completed',JSON.stringify(done));assert.equal(done.snapshot.state.hp,17);assert.equal(done.snapshot.state.actions,1);
 assert.deepEqual(done.snapshot.receipts[0].events.filter(e=>e.type==='effect.outcome'&&e.data.effectId==='hit').map(e=>e.targetIds[0]),['c','b','a']);
}
