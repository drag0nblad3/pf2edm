import assert from 'node:assert/strict';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import {ActionResolver} from '../src/lib/rules/core/actionResolver';
import {validateCompiledEntry} from '../src/lib/rules/core/compiledEntryValidation';
import {effectItemIds,effectItemEntry} from '../src/lib/rules/effects/effectItems';

for(const id of effectItemIds())assert.deepEqual(validateCompiledEntry(effectItemEntry(id)),[],id);

const source={id:'feats:x',kind:'feat' as const,name:'X'};
const action={id:'x:act',source,traits:{},costs:[],target:{min:0,max:0,kind:'self'},effects:[],automation:'automated'};
const entry={sourceId:'feats:x',sourceKind:'feat',status:'automated',unresolvedClauses:[] as string[],
 rules:[{id:'x:rule',type:'FlatModifier',source,data:{selector:'ac',type:'status',value:1}}],actions:[action],
 triggers:[{id:'x:trigger',event:'turn.start',activation:'reaction',actionId:'x:act'}],
 resources:[{id:'x:pool',scope:'owner',max:1,recovery:{kind:'seconds',seconds:600}}]};
assert.deepEqual(validateCompiledEntry(entry),[]);
const bad=(change:object,label:string)=>assert.ok(validateCompiledEntry({...entry,...change}).length,label);
bad({extra:1},'unknown field');
bad({status:'partial'},'partial needs an unresolved clause');
bad({unresolvedClauses:['text']},'automated keeps none');
bad({status:'dni'},'DNI carries no mechanics');
bad({status:'uncompiled'},'uncompiled carries no mechanics');
bad({rules:[{...entry.rules[0],source:{...source,id:'feats:y'}}]},'rule from another source');
bad({triggers:[{...entry.triggers[0],actionId:'missing'}]},'dangling action reference');
bad({triggers:[{...entry.triggers[0],event:'turn.sideways'}]},'unknown event');
bad({resources:[{...entry.resources[0],max:0}]},'empty pool');
bad({resources:[{...entry.resources[0],recovery:{kind:'encounter',seconds:1}}]},'recovery shape');
bad({resources:[{...entry.resources[0],id:'x:rule'}]},'duplicate ID');
bad({rules:undefined},'arrays required');
const registry=new RuleRegistry();
const compiled=entry as unknown as CompiledEntry;
registry.registerEntries([compiled]);
assert.deepEqual(registry.actionIds(),['x:act']);
assert.throws(()=>new RuleRegistry().registerEntries([{...compiled,rules:[{...compiled.rules[0],type:'NoSuchRule'}]}]),/No handler/);
// A registered entry action runs through the shared resolver.
const spending={...compiled,actions:[{...compiled.actions[0],costs:[{id:'x:cost',resource:'actions',amount:1}]}]};
const running=new RuleRegistry();running.registerEntries([spending]);
const resolver=new ActionResolver<{actions:number}>(running,{
 context:(_state,d,request)=>({source:d.source,actionId:d.id,actorId:request.actorId,targetIds:request.targetIds,traits:d.traits,options:[],facts:{}}),
 validate:(state,action)=>action.costs[0].amount>state.actions?[{code:'no-actions',ruleId:'actions',message:'No actions'}]:[],
 pay:(_state,action)=>action.costs.map(c=>({id:c.id,type:'spend',entityId:'a',source:action.definition.source,data:{amount:c.amount}})),
 mutate:(state,change)=>({actions:state.actions-Number(change.data.amount)}),
 onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),
 resolve:()=>({changes:[],events:[],trace:[]}),
});
const ran=resolver.execute({revision:0,state:{actions:3},receipts:[]},{id:'r1',actionId:'x:act',actorId:'a',targetIds:[]},0,{next:()=>0.5});
assert.equal(ran.status,'completed',JSON.stringify(ran));
assert.equal(ran.snapshot.state.actions,2);
// All or none: a bad or repeated entry publishes nothing.
for(const batch of [[compiled,compiled],[compiled,{...compiled,sourceId:'feats:z'}]]){
 const fresh=new RuleRegistry();
 assert.throws(()=>fresh.registerEntries(batch));
 assert.deepEqual(fresh.actionIds(),[]);
}
console.log('Compiled entries: effect items and schema cases pass');
