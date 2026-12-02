// Integration gate: run after A/B/C/H PRs are combined in an integration checkout.
// No fallback implementations: a missing dependency fails the test.
import assert from 'node:assert/strict';
import {compareExecutionPaths} from '../src/lib/rules/diagnostics/executionParity.mjs';
const {normalizeTraits,hasTrait}=await import('../src/lib/rules/traits/traitRegistry.ts');
const {incapacitationDirective}=await import('../src/lib/rules/traits/incapacitation.ts');
const {resolveCheck,checkDistribution,multipleAttackPenalty,dieRollerFromRandom}=await import('../src/lib/rules/resolution/checks.ts');
const {ActionResolver}=await import('../src/lib/rules/core/actionResolver.ts');
const {RuleRegistry}=await import('../src/lib/rules/core/ruleRegistry.ts');
const {MemoryRuleSnapshotStore}=await import('../src/lib/rules/core/transactionSupport.ts');
const {createLegacyAdapter}=await import('../src/lib/rules/integration/legacyAdapter.ts');

// B -> C: contextual trait flags, not substring matching or source kind exceptions.
const normal=normalizeTraits(['not-agile'],'weapon');
const agile=normalizeTraits(['Agile'],'weapon');
assert.equal(hasTrait(normal,'agile'),false);
assert.equal(hasTrait(agile,'agile'),true);
assert.equal(hasTrait(normalizeTraits(['agile'],'creature'),'agile'),false);
for(const [n,plain,reduced] of [[0,0,0],[1,-5,-4],[2,-10,-8],[3,-10,-8]]){
 assert.equal(multipleAttackPenalty({previousAttacks:n,onOwnTurn:true,agile:hasTrait(normal,'agile')}),plain);
 assert.equal(multipleAttackPenalty({previousAttacks:n,onOwnTurn:true,agile:hasTrait(agile,'agile')}),reduced);
 assert.equal(multipleAttackPenalty({previousAttacks:n,onOwnTurn:false,agile:true}),0);
}
assert.equal(multipleAttackPenalty({previousAttacks:2,onOwnTurn:true,agile:true,flurry:'masterful'}),-2);

// B -> C: rank/level threshold and opposing check directions. Fixture source names
// are synthetic; non-spell sources share the same generating-level contract.
const tags=normalizeTraits(['incapacitation'],'effect');
for(const source of [{kind:'spell',effectiveRank:2},{kind:'non-spell',generatingLevel:4}]){
 for(const [role,shift,expected] of [['target-resisting',1,'success'],['source-incapacitating',-1,'criticalFailure']]){
  const boundary=incapacitationDirective(tags,{source,targetLevel:4,checkRole:role});
  assert.equal(boundary.status,'not-applicable');
  const directive=incapacitationDirective(tags,{source,targetLevel:5,checkRole:role});
  assert.equal(directive.status,'apply');
  assert.equal(directive.shift,shift);
  const result=resolveCheck({baseModifier:0,dc:15,degreeAdjustments:[{source:directive.source,shift:directive.shift}]},()=>10);
  assert.equal(result.initialDegree,'failure');
  assert.equal(result.degree,expected);
 }
}
assert.equal(incapacitationDirective(tags,{source:{kind:'spell',effectiveRank:3},targetLevel:5,checkRole:'target-resisting'}).status,'not-applicable');
assert.equal(incapacitationDirective(tags,{source:{kind:'spell',effectiveRank:0},targetLevel:5,checkRole:'target-resisting'}).status,'unresolved');
assert.equal(incapacitationDirective(tags,{source:{kind:'non-spell',generatingLevel:4},targetLevel:9,checkRole:'unrelated'}).status,'not-applicable');

// C: independent enumeration validates execution versus AI probability previews.
const check={baseModifier:5,dc:16,modifiers:[
 {source:'feat:status',type:'status',value:1},
 {source:'spell:status',type:'status',value:2},
 {source:'condition:status',type:'status',value:-1},
 {source:'item:bonus',type:'item',value:1}
]};
for(const mode of [{},{fortune:'feat'},{misfortune:'effect'},{fortune:'feat',misfortune:'effect'}]){
 const input={...check,...mode},prediction=checkDistribution(input);
 const counts={criticalFailure:0,failure:0,success:0,criticalSuccess:0};
 const two=Boolean(mode.fortune)!==Boolean(mode.misfortune);
 for(let a=1;a<=20;a++)for(let b=1;b<=(two?20:1);b++){
   const dice=[a,b];let cursor=0;
   const result=resolveCheck(input,()=>dice[cursor++]);
   assert.equal(result.modifier,7);
   assert.equal(cursor,two?2:1);
   counts[result.degree]++;
 }
 assert.deepEqual(prediction.counts,counts);
 assert.equal(prediction.denominator,two?400:20);
}

// A + H + C: verify the production gateway contract with a minimal synthetic
// action definition and test state ports, not actual UI/AI/simulator callers.
const source={id:'fixture:attack',kind:'basic',name:'Fixture Strike'};
const definition={id:'fixture:strike',source,automation:'automated',traits:{action:[{id:'attack'}],weapon:[{id:'agile'}]},
 target:{min:1,max:1,kind:'creature'},costs:[{id:'cost:action',resource:'actions',amount:1}],effects:[]};
const change=(id,type,delta)=>({id,type,entityId:'actor',source,data:{delta}});
const make=(initial,rng)=>{
 const registry=new RuleRegistry();registry.registerAction(definition);
 const ports={
  context:(state,d,req)=>({actorId:req.actorId,targetIds:req.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{actions:state.actions}}),
  validate:(state,a)=>a.costs.reduce((n,c)=>n+c.amount,0)>state.actions?[{code:'insufficient-actions',ruleId:'cost:action',message:'Insufficient actions'}]:[],
  pay:(_state,a)=>a.costs.map(c=>change(c.id,'actions',-c.amount)),
  mutate:(s,c)=>({...s,[c.type]:s[c.type]+Number(c.data.delta)}),
  onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
  resolve:(s,_a,random)=>{
   const result=resolveCheck({baseModifier:7,dc:15},dieRollerFromRandom(random));
   const hit=result.degree==='success'||result.degree==='criticalSuccess';
   return {changes:[change('hit','hits',hit?1:0)],events:[],trace:[{phase:'check',ruleId:'fixture:attack',outcome:'applied',detail:result.degree}]};
  }
 };
 const resolver=new ActionResolver(registry,ports);
 const store=new MemoryRuleSnapshotStore(initial);
 const gateway=createLegacyAdapter(store,resolver,new Map([[definition.id,'resolver']]));
 return {snapshot:()=>store.read(),step:(input,op)=>op==='preview'?gateway.preview(input.request):gateway.dispatch(input.request,input.revision,rng)};
};
const initial={revision:0,state:{actions:3,hits:0},receipts:[]};
const req={id:'tx:one',actionId:definition.id,actorId:'actor',targetIds:['target']};
const scenario={id:'core-gateway-retry',initial,random:[0.5],steps:[
 {operation:'preview',input:{request:req},expect:{draws:0,snapshot:initial}},
 {operation:'execute',input:{request:{...req,targetIds:[]},revision:0},expect:{draws:0,snapshot:initial}},
 {operation:'execute',input:{request:req,revision:0},expect:{draws:1}},
 {operation:'execute',input:{request:req,revision:0},expect:{draws:0}}
]};
const parity=compareExecutionPaths(scenario,{player:make,ai:make,simulator:make});
assert.equal(parity.passed,true,JSON.stringify(parity.issues));
const observations=parity.runs.player.observations;
assert.equal(observations[0].result.route,'resolver');
assert.equal(observations[0].result.result.allowed,true);
assert.equal(observations[1].result.result.status,'rejected');
assert.equal(observations[2].result.result.status,'completed');
assert.equal(observations[3].result.result.status,'replayed');
assert.deepEqual(observations[2].snapshot.state,{actions:2,hits:1});
assert.deepEqual(observations[3].snapshot,observations[2].snapshot);
assert.equal(observations[2].snapshot.revision,1);
console.log('A/B/C/H cross-module integration fixtures passed (synthetic state ports; live caller parity not established)');
