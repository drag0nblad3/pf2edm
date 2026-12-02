import assert from 'node:assert/strict';
// These imports use the real sibling PR implementations, checked out at pinned
// commits by rules-traits.yml. No duplicate core or resource implementations.
import { ActionResolver } from '../.rules-deps/core/src/lib/rules/core/actionResolver.ts';
import { RuleRegistry } from '../.rules-deps/core/src/lib/rules/core/ruleRegistry.ts';
import { recordUse } from '../.rules-deps/effects/src/lib/rules/resolution/resources.ts';
import { contributeActionTraits, flourishUse } from '../src/lib/rules/traits/coreContributions.ts';

const registry=new RuleRegistry();
const source={id:'fixture:source',kind:'basic',name:'Fixture'};
const exception={id:'fixture:clarity',source,domain:'restriction',targetRuleId:'trait:concentrate:rage',priority:1,operation:{type:'suppress'}};
function register(id,traits,exceptions=[]){
  registry.registerAction({id,source,automation:'automated',traits:{action:traits.map(id=>({id}))},target:{min:0,max:0,kind:'self'},
    costs:[{id:id+':cost',resource:'actions',amount:1}],effects:[],exceptions});
}
register('focus',['concentrate']);
register('clarity',['concentrate'],[exception]);
register('clarity-flourish',['concentrate','flourish'],[exception]);
register('flourish-one',['flourish']);
register('flourish-two',['flourish']);
register('rage-technique',['rage','concentrate']);
register('strike',['attack']);
register('parent',[]);
const scope={actorId:'a',encounterId:'encounter',roundId:'r1',turnId:'t1'};
const frequency=(state)=>flourishUse(state.edition,{...scope,roundId:state.roundId,turnId:state.turnId});
const use=(state)=>{const f=frequency(state);return recordUse(state.history,f.key,f.frequency,0)};
const initial={revision:0,receipts:[],state:{actions:3,raging:true,attackLocked:false,history:[],edition:'remaster',roundId:'r1',turnId:'t1',disrupt:false}};
let draws=0;
const rng={next:()=>{draws++;return 0.5}};
const ports={
  authorizeChild:()=>[], // fixture authorization only; E owns real activity permission.
  context:(state,d,request)=>({source:d.source,actionId:d.id,actorId:request.actorId,targetIds:request.targetIds,traits:d.traits,options:[],
    facts:{'trait.raging':state.raging,'trait.attackLocked':state.attackLocked,'trait.flourishAvailable':use(state).ok}}),
  contribute:(_state,_definition,context,phase)=>contributeActionTraits(context,phase),
  validate:(state,action)=>action.costs.reduce((sum,c)=>sum+c.amount,0)>state.actions?[{code:'no-actions',ruleId:'actions',message:'No actions'}]:[],
  pay:(_state,action)=>action.costs.map(c=>({id:c.id,type:'spend',entityId:'a',source,data:{amount:c.amount}})),
  mutate:(state,c)=>{
    if(c.type==='spend')return {...state,actions:state.actions-c.data.amount};
    if(c.type==='flourish-used')return {...state,history:c.data.history};
    throw Error('Unexpected fixture change '+c.type);
  },
  onStart:(state,action,event)=>{
    // Test fixture convention: record once at action start using the actual D
    // history helper. This is not a production timing policy.
    const changes=[];
    if(action.context.traits.action.some(t=>t.id==='flourish')){
      const used=use(state);assert.equal(used.ok,true);
      changes.push({id:event.id+':flourish',type:'flourish-used',entityId:'a',source,data:{history:used.history}});
    }
    return {status:state.disrupt?'disrupted':'continue',changes,events:[],trace:[]};
  },
  resolve:(_state,_action,random)=>{random.next();return {changes:[],events:[],trace:[]}},
};
const resolver=new ActionResolver(registry,ports);
const request=(id,actionId)=>({id,actionId,actorId:'a',targetIds:[]});
assert.equal(resolver.availability(initial,request('focus','focus')).allowed,false);
assert.equal(resolver.availability(initial,request('clarity','clarity')).allowed,true);
assert.equal(resolver.availability(initial,request('rage','rage-technique')).allowed,true);
assert.equal(draws,0);
assert.equal(initial.state.history.length,0);
const first=resolver.execute(initial,request('first','flourish-one'),0,rng);
assert.equal(first.status,'completed');
assert.equal(first.snapshot.state.actions,2);
assert.equal(first.snapshot.state.history.length,1);
assert.equal(draws,1);
const denied=resolver.availability(first.snapshot,request('second','flourish-two'));
assert.equal(denied.allowed,false);
assert.ok(denied.issues.some(i=>i.ruleId==='trait:flourish:frequency'));
// Suppressing Concentrate while raging must not suppress Flourish.
assert.equal(resolver.availability(first.snapshot,request('third','clarity-flourish')).allowed,false);
assert.equal(resolver.execute(first.snapshot,request('first','flourish-one'),0,rng).status,'replayed');
assert.equal(draws,1);
assert.equal(resolver.availability({...first.snapshot,state:{...first.snapshot.state,turnId:'t2'}},request('other-turn','flourish-two')).allowed,false);
assert.equal(resolver.availability({...first.snapshot,state:{...first.snapshot.state,roundId:'r2',turnId:'t2'}},request('other-round','flourish-two')).allowed,true);
const legacy={...initial,state:{...initial.state,edition:'legacy'}};
const legacyUsed=resolver.execute(legacy,request('legacy','flourish-one'),0,rng);
assert.equal(legacyUsed.status,'completed');
assert.equal(resolver.availability({...legacyUsed.snapshot,state:{...legacyUsed.snapshot.state,turnId:'t2'}},request('legacy-next','flourish-two')).allowed,true);
const locked={...initial,state:{...initial.state,attackLocked:true}};
assert.equal(resolver.availability(locked,request('attack','strike')).allowed,false);
const child=resolver.prepareChild(locked.state,{parent:{id:'parent-run',rootId:'parent-run',actionId:'parent',actorId:'a',mode:'ordinary'},mode:'subordinate',request:request('child','strike'),coveredActionCostIds:['strike:cost']});
assert.equal(child.allowed,false);
assert.ok(child.issues.some(i=>i.ruleId==='trait:attack:finisher-lock'));
const disrupted=resolver.execute({...initial,state:{...initial.state,disrupt:true}},request('disrupted','flourish-one'),0,rng);
assert.equal(disrupted.status,'disrupted');
assert.equal(disrupted.snapshot.state.actions,2);
assert.equal(disrupted.snapshot.state.history.length,1);
assert.equal(draws,2);
console.log('Real Agent A resolver + Agent D frequency helper + Agent B inherited restrictions integration passed.');
