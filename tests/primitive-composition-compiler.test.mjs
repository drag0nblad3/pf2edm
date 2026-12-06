import test from 'node:test';
import assert from 'node:assert/strict';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
import {compilePrimitiveSteps,primitiveCompilationRegistry} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {makePrimitiveCompilationCensus} from '../scripts/primitive-compilation-census.mjs';
const ctx={resolveRef:()=>({status:'missing'}),getDocument:()=>undefined};
const op=(primitive,input)=>({primitive,input});
const compile=body=>{const [clause]=translateProse(body,ctx);assert.equal(clause.status,'candidate',body);return compilePrimitiveSteps(clause.steps);};
test('actual translated retry compiles recursively into isolated schedule and outcome edge',()=>{
 const plan=compile('The target can attempt another Will save at the end of each of its turns, ending the effect on a success.');
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.equal(plan.executable,false);assert.equal(plan.operations.length,0);
 const schedule=plan.schedules[0];assert.equal(schedule.optional,true);
 assert.equal(schedule.event,'turn-end');assert.deepEqual(schedule.operations.map(o=>o.type),['check.save','effect.remove-owning']);
 assert.deepEqual(schedule.operations[1].when,{effectId:schedule.operations[0].id,outcomes:['success','criticalSuccess']});
 assert.deepEqual(schedule.operations[0].data.dc,{kind:'original-save'});
});
test('actual translated basic save damage binds prior output, not a name list',()=>{
 const plan=compile('Each creature takes 2d6 fire damage (basic Reflex save).');
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.equal(plan.operations[1].data.producerId,plan.operations[0].id);
 assert.equal(plan.operations[1].scope,'target');
});
test('generic branch composition accepts a different leaf without a new family handler',()=>{
 const plan=compilePrimitiveSteps([op('check.roll',{kind:'save',statistic:'will',actor:'recipient',dc:20,basic:false}),op('composition.branch',{on:'defender-degree',when:{degreeAtMost:'failure'},then:[op('vitality.healing',{recipient:'recipient',formula:'2d6'})],otherwise:[op('damage.combat-application',{recipient:'recipient',formula:'1d4',type:'fire'})]})]);
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.deepEqual(plan.operations[1].when.outcomes,['criticalFailure','failure']);
 assert.deepEqual(plan.operations[2].when.outcomes,['success','criticalSuccess']);
});
test('unbound outcomes, unknown mechanics and conflicting scopes fail closed',()=>{
 for(const steps of [[op('composition.branch',{on:'defender-degree',when:{degreeAtLeast:'success'},then:[op('effect.duration',{policy:'end-owning-effect'})]})],[op('unknown',{})],[op('damage.combat-application',{recipient:'recipient',formula:'2d6',type:'fire',multiplierBinding:'basic-save-degree'})],[op('check.roll',{kind:'save',statistic:'will',actor:'recipient',dc:20}),op('composition.branch',{on:'defender-degree',when:{degreeAtLeast:'success'},then:[op('vitality.healing',{recipient:'origin',formula:'2d6'})]})]]){
  const plan=compilePrimitiveSteps(steps);assert.equal(plan.status,'blocked');assert.equal(plan.executable,false);assert.ok(plan.issues[0].path.startsWith('steps.'));
 }
 assert.throws(()=>primitiveCompilationRegistry({'check.roll':()=>({})}));
});
test('census separates compiled clauses from entire executable records',()=>{
 const [clause]=translateProse('The target regains 3 Hit Points.',ctx);
 const c=makePrimitiveCompilationCensus();
 c.add({id:'fixture',compositionReview:{layers:[{segments:[{clauses:[clause,{clauseKey:'missing',steps:[op('unknown',{})]}],unresolved:[{}]}]}]}});
 const r=c.finish();assert.equal(r.records,1);assert.equal(r.compiledUnbound,1);assert.equal(r.blocked,1);assert.equal(r.unresolvedSpans,1);assert.equal(r.executableRecords,0);
});

test('actual periodic healing keeps effect body inside schedule and binds listed values',()=>{
 const plan=compile('A monster with this ability regains the given number of Hit Points each round at the beginning of its turn.');
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.equal(plan.operations.length,0);
 assert.equal(plan.schedules[0].actor,'origin');
 assert.deepEqual(plan.schedules[0].operations[0].data.value,{kind:'source-instance-listed-value'});
 assert.ok(plan.requirements.includes('source-instance-listed-value'));
 const fixed=compile('The creature regains 5 Hit Points each round at the beginning of its turn.');
 assert.deepEqual(fixed.schedules[0].operations[0].data.value,{kind:'formula',formula:'5'});
});
test('immunity window independently compiles and retains duration/source policy',()=>{
 const p=compilePrimitiveSteps([op('composition.immunity-window',{recipient:'recipient',sourceBinding:'owning-spell',duration:{value:1,unit:'minute'},outcomePolicy:'all-degrees'})]);
 assert.equal(p.status,'compiled-unbound');assert.equal(p.operations[0].type,'effect.immunity-window');
 assert.ok(p.requirements.includes('immunity-source-scope'));
});
