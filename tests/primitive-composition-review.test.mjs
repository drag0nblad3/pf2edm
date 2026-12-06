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

test('supplements enter review plan without promoting blocked rules or presentation to mechanical readiness',()=>{
 const supplement={family:'test',coverage:'partial-source-declaration',steps:[op('condition.apply')],requirements:['condition.apply'],bindings:['source-binding']};
 const row={id:'test',reviewKey:'g',structuredRuleReview:[{id:'rule:0',status:'blocked',supplement}]};
 const plan=reviewComposition(row,[],ids);
 assert.equal(plan.status,'partial-source-review');
 assert.equal(plan.coverage.mechanicalSupplements,1);
 assert.equal(plan.coverage.partialSupplements,1);
 assert.equal(plan.coverage.ruleLowered,0);
 assert.ok(plan.gaps.includes('structured-supplement-incomplete'));
 assert.equal(plan.supplementalRules[0].id,'rule:0');
 const presentation=reviewComposition({...row,structuredRuleReview:[{id:'rule:0',status:'unsupported',supplement:{...supplement,coverage:'presentation-source-declaration'}}]},[],ids);
 assert.equal(presentation.status,'no-composition-candidate');
 assert.equal(presentation.coverage.presentationSupplements,1);
});

test('positively classified description is retained in the census, not a missing rule or separator',()=>{
 const row={id:'spell:description',reviewKey:'g'};
 const plan=reviewComposition(row,[clause(null,[],'descriptive'),clause(null,[op('check.roll')]),clause(null,[],'descriptive'),...['criticalSuccess','success','failure','criticalFailure'].map(d=>clause(d,[op('condition.apply')]))],ids);
 assert.equal(plan.coverage.descriptiveCount,2);assert.equal(plan.coverage.unresolvedCount,0);
 assert.equal(plan.layers[0].segments.length,2);assert.equal(plan.coverage.fourDegreeBlocks,1);
 assert.ok(!plan.gaps.includes('unresolved-source-span'));assert.equal(plan.executable,false);
 assert.equal(reviewComposition(row,[clause(null,[],'descriptive')],ids).status,'no-composition-candidate');
});

test('separator boundaries are preserved even between candidate blocks',()=>{
 const row={id:'spell:separator',reviewKey:'g'};
 const plan=reviewComposition(row,[clause(null,[op('check.roll')]),{...clause(null,[],'structural'),kind:'separator'},clause('failure',[op('condition.apply')])],ids);
 assert.equal(plan.layers[0].segments[1].separatorBefore,true);
});

test('one exact evidence inventory covers prose, native rule rows, profiles and dependencies without assuming execution or ownership',()=>{
 const row={id:'feats:multi',reviewKey:'multi',sourceFingerprint:'a'.repeat(64),
 structuredRuleReview:[{id:'feats:multi/rule:0',index:0,key:'FlatModifier',status:'lowered',sourceFingerprint:'b'.repeat(64)}],
 operations:[{evidence:'system.rules.0',primitive:'condition.apply',status:'review-required'},{evidence:'system.actionType/actions/time',primitive:'resource.cost',status:'review-required'},{evidence:'description.prose-signal',status:'hypothesis'}],
 profiles:[{rank:2,overlayId:null,status:'structured-candidate'}],
 sourceDependencies:[{id:'reference:0',targetId:'effects:other'}]};
 const clauses=[clause(null,[],'descriptive'),clause(null,[op('condition.apply')]),clause(null,[op('condition.apply')],'candidate',{sourceLayer:'rank-mode',rankModes:[{rank:2}]})];
 const p=reviewComposition(row,clauses,ids),e=p.entryEvidence;
 assert.equal(e.inventoryComplete,false);assert.equal(e.sourceFingerprint,row.sourceFingerprint);
 assert.equal(e.evidenceIds.length,7);
 assert.equal(e.mechanicalEvidenceIds.length,5);assert.equal(e.supportingEvidenceIds.length,2);assert.equal(new Set(e.evidenceIds).size,7);
 assert.equal(e.evidence.filter(x=>x.lane==='structured-rule').length,1);
 assert.ok(e.evidenceIds.includes('feats:multi/rule:0'));
 assert.equal(e.evidence.filter(x=>x.lane==='declaration').length,1);
 assert.equal(e.evidence.find(x=>x.status==='descriptive').lane,'prose');
 assert.deepEqual(reviewComposition(row,clauses,ids).entryEvidence,e);
 assert.equal(p.executable,false);
 const census=makeCompositionCensus();census.add(row,p,true);
 assert.equal(census.finish().multiEvidenceRecords,1);assert.equal(census.finish().entryEvidenceRows,7);
});
