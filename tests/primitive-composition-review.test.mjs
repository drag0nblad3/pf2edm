import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewComposition,makeCompositionCensus} from '../scripts/primitive-composition-review.mjs';
const ids=new Set(['composition.branch','check.roll','damage.combat-application','condition.apply']);
const op=(primitive,input={})=>({primitive,input});
const clause=(degree,steps,status='candidate',scope={})=>({scope:{degree,section:null,heightened:null,...scope},status,steps,requires:[],start:0,end:1,clauseKey:'example',kind:'paragraph',family:'test'});
test('degree blocks are grouped without inventing missing outcomes or flattening rank layers',()=>{
 const row={id:'spell:1',reviewKey:'g',structuredRuleReview:[],profiles:[]};
 const rows=[clause('criticalSuccess',[op('composition.branch',{outcome:'unaffected'})]),clause('success',[op('damage.combat-application')]),clause('failure',[op('condition.apply')]),clause('criticalFailure',[op('condition.apply')]),clause('failure',[op('condition.apply')],'candidate',{heightened:'Heightened (4th)'})];
 const plan=reviewComposition(row,rows,ids);
 assert.equal(plan.coverage.fourDegreeBlocks,1);
 assert.equal(plan.coverage.incompleteDegreeBlocks,1);
 assert.deepEqual(plan.layers[0].segments[1].missingDegrees,['criticalSuccess','success','criticalFailure']);
 assert.equal(plan.executable,false);
 assert.ok(plan.gaps.includes('outcome-check-binding'));
});
test('partial source retains blockers and prevents false complete representation',()=>{
 const row={id:'spell:1',reviewKey:'g',structuredRuleReview:[{status:'lowered'}],profiles:[{status:'structured-candidate'}]};
 const rows=[clause(null,[op('composition.branch',{then:[op('damage.combat-application',{formulaBinding:'requires-review'})]})]),{...clause('failure',[],'unresolved'),partial:{segments:[{status:'candidate-fragment',steps:[op('condition.apply')]}]}}];
 const plan=reviewComposition(row,rows,ids);
 assert.equal(plan.status,'partial-source-review');assert.equal(plan.coverage.fragmentCount,1);
 assert.ok(plan.gaps.includes('cross-source-effect-arbitration'));
 assert.ok(plan.bindings.includes('formulaBinding:requires-review'));
 assert.ok(plan.requirements.includes('condition.apply'));
 const census=makeCompositionCensus();census.add(row,plan,true);assert.equal(census.finish().groupStatuses['partial-source-review'],1);
 assert.throws(()=>reviewComposition(row,[clause(null,[op('unknown')])],ids),/Unregistered nested primitive/);
});
