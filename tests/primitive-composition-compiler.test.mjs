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

test('source links and frequencies compile as declarations, never immediate effects',()=>{
 const sourceCtx={resolveRef:()=>({status:'exact-source',targetId:'effect:1'}),getDocument:()=>({id:'effect:1',type:'effect',name:'Fixture'})};
 const [link]=translateProse('@UUID[fixture]{Fixture}',sourceCtx);
 const plan=compilePrimitiveSteps(link.steps);
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));assert.equal(plan.operations.length,0);
 assert.equal(plan.declarations[0].type,'source-reference');
 const [freq]=translateProse('<p><strong>Frequency</strong> once per day</p>',ctx);
 const frequency=compilePrimitiveSteps(freq.steps);
 assert.equal(frequency.status,'compiled-unbound');assert.equal(frequency.declarations[0].type,'frequency');
 assert.equal(frequency.operations.length,0);
 const census=makePrimitiveCompilationCensus();
 census.add({id:'fixture',compositionReview:{layers:[{segments:[{clauses:[link,freq]}]}]}});
 assert.equal(census.finish().declarationOnly,2);assert.equal(census.finish().compiledUnbound,0);
});
test('explicit four degree table compiles conditions with exact gates and empty branches',()=>{
 const sourceCtx={resolveRef:()=>({status:'exact-source',targetId:'conditions:1'}),getDocument:()=>({id:'conditions:1',type:'condition',name:'Frightened'})};
 const [clause]=translateProse('The target must attempt a Will save or become @UUID[fixture]{Frightened 1}.',sourceCtx);
 assert.equal(clause.family,'save-or-condition');
 const plan=compilePrimitiveSteps(clause.steps);
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.deepEqual(plan.operations.slice(1).map(o=>o.when.outcomes),[['criticalFailure'],['failure']]);
 assert.equal(plan.outcomeMarkers.length,2);
 assert.equal(plan.operations[1].data.conditionId,'conditions:1');
 assert.equal(plan.operations[1].data.value,1);
 assert.equal(compilePrimitiveSteps([op('composition.branch',{recipient:'recipient',outcome:'unaffected'})]).status,'blocked');
});
test('declarations under events are not executed and incomplete outcome tables reject',()=>{
 const check=op('check.roll',{kind:'save',statistic:'will',actor:'recipient',dc:20});
 assert.equal(compilePrimitiveSteps([check,op('composition.branch',{on:'defender-degree',branches:{success:[]}})]).status,'blocked');
 assert.equal(compilePrimitiveSteps([op('composition.event-trigger',{event:'turn-start',actor:'origin',occurrence:'each-matching',then:[op('resource.frequency',{count:1,period:'day',owner:'origin'})]})]).status,'blocked');
});

import {reviewComposition} from '../scripts/primitive-composition-review.mjs';
import {compileReviewedOutcomeComponent} from '../src/lib/rules/core/primitiveOutcomeBinding.mjs';
test('reviewed cross-clause producer binds actual translated four-degree source paragraphs',()=>{
 const sourceCtx={resolveRef:()=>({status:'exact-source',targetId:'conditions:1'}),getDocument:()=>({id:'conditions:1',type:'condition',name:'Frightened'})};
 const raw='<p>The target must attempt a Will save.</p><p><strong>Critical Success</strong> The target is unaffected.</p><p><strong>Success</strong> The target is unaffected.</p><p><strong>Failure</strong> The target is @UUID[fixture]{Frightened 1}.</p><p><strong>Critical Failure</strong> The target is @UUID[fixture]{Frightened 2}.</p>';
 const prose=translateProse(raw,sourceCtx);
 assert.ok(prose.every(c=>c.status==='candidate'),JSON.stringify(prose));
 const row={id:'spell:fixture',sourceFingerprint:'a'.repeat(64),prose};
 row.compositionReview=reviewComposition(row,prose,new Set(['check.roll','check.dc','check.degree','composition.branch','condition.apply','composition.instance-state','effect.duration','composition.source-reference']));
 const layer=row.compositionReview.layers[0];
 const pin=c=>({ref:{index:c.index,start:c.start,end:c.end,clauseKey:c.clauseKey,sourceLayer:c.sourceLayer},raw:prose[c.index].raw,steps:structuredClone(c.steps)});
 const review={approval:'explicit-check-and-outcomes',rowId:row.id,sourceFingerprint:row.sourceFingerprint,layerKey:layer.key,checkSegment:0,outcomeSegment:1,check:pin(layer.segments[0].clauses[0]),outcomes:Object.fromEntries(Object.entries(layer.segments[1].branches).map(([degree,cs])=>[degree,cs.map(pin)]))};
 const result=compileReviewedOutcomeComponent(row,review);
 assert.equal(result.ok,true,JSON.stringify(result));
 assert.equal(result.plan.operations.filter(o=>o.type==='check.save').length,1);
 assert.equal(result.plan.outcomeMarkers.length,2);
 assert.deepEqual(result.plan.operations.slice(1).map(o=>o.data.value),[2,1]);
 assert.equal(compileReviewedOutcomeComponent(row,{...review,approval:'guessed'}).ok,false);
 assert.equal(compileReviewedOutcomeComponent(row,{...review,sourceFingerprint:'b'.repeat(64)}).ok,false);
 const changed=structuredClone(row);changed.compositionReview.layers[0].segments[1].branches.failure[0].steps[0].input.value=3;
 assert.equal(compileReviewedOutcomeComponent(changed,review).ok,false);
 const incomplete=structuredClone(row);delete incomplete.compositionReview.layers[0].segments[1].branches.criticalSuccess;
 assert.equal(compileReviewedOutcomeComponent(incomplete,review).ok,false);
});

import {semanticProse} from '../scripts/primitive-prose-semantic.mjs';
test('semantic save modality survives generic compilation without implicit choice',()=>{
 const scope={degree:null,heightened:null,section:null};
 const parse=body=>semanticProse(body,scope,ctx,()=>null);
 const required=compilePrimitiveSteps(parse('The target must roll a Will saving throw.').steps);
 assert.equal(required.status,'compiled-unbound');
 const optional=compilePrimitiveSteps(parse('The target may roll a Will saving throw.').steps);
 assert.equal(optional.status,'blocked');assert.equal(optional.issues[0].code,'optional-check-authority');
 const retry=compilePrimitiveSteps(parse('The target may roll another Will save at the beginning of each of its turns, ending the spell on a success.').steps);
 assert.equal(retry.status,'compiled-unbound',JSON.stringify(retry.issues));assert.equal(retry.schedules[0].optional,true);
 assert.equal(retry.schedules[0].operations[0].data.optional,true);
 const scheduled=compilePrimitiveSteps(parse('The target suffers 2d6 - 3 fire damage at the beginning of its next turn.').steps);
 assert.equal(scheduled.status,'compiled-unbound',JSON.stringify(scheduled.issues));
 assert.equal(scheduled.schedules[0].operations[0].data.formula,'2d6-3');
});
test('semantic comparison disagreement is preserved in composition review and census',()=>{
 const refined=translateProse('The target must attempt a Will save.',ctx);
 assert.equal(refined[0].parserComparison.status,'semantic-refinement');
 assert.equal(compilePrimitiveSteps(refined[0].steps).status,'compiled-unbound');
 // Use an explicitly divergent review fixture; a recognized semantic
 // refinement should no longer be counted as disagreement.
 const prose=structuredClone(refined);
 prose[0].parserComparison.status='different-operations-review';
 const row={id:'fixture',prose};
 row.compositionReview=reviewComposition(row,prose,new Set(['check.roll','check.dc','check.degree']));
 assert.ok(row.compositionReview.gaps.includes('parser-disagreement-review'));
 assert.equal(row.compositionReview.layers[0].segments[0].clauses[0].parserComparison,'different-operations-review');
 const census=makePrimitiveCompilationCensus();census.add(row);assert.equal(census.finish().parserDisagreements,1);
});

test('activation and variable action costs are declarations, not payment effects',()=>{
 const [activation]=translateProse('<p><strong>Activate</strong> <span class="action-glyph">2</span> (concentrate)</p>',ctx);
 const fixed=compilePrimitiveSteps(activation.steps);
 assert.equal(fixed.status,'compiled-unbound',JSON.stringify(fixed.issues));
 assert.equal(fixed.operations.length,0);assert.equal(fixed.declarations[0].data.actions,2);
 const variable=compilePrimitiveSteps([op('resource.cost',{kind:'choice',min:1,max:3,source:'action-glyph'})]);
 assert.equal(variable.status,'compiled-unbound');assert.equal(variable.declarations[0].type,'variable-action-cost');
 const ambiguous=compilePrimitiveSteps([op('resource.cost',{kind:'unresolved-glyph',glyph:'A',source:'activation',action:null,traits:[],costBinding:'requires-review'})]);
 assert.equal(ambiguous.status,'blocked');
});

test('legacy null DC sentinel may corroborate a reviewed dynamic DC, literal conflict still rejects',()=>{
 const step=op('check.roll',{kind:'save',statistic:'will',actor:'recipient',dc:null,dcBinding:'requires-review',basic:false,optional:false});
 assert.equal(compilePrimitiveSteps([step]).status,'compiled-unbound');
 assert.equal(compilePrimitiveSteps([{...step,input:{...step.input,dc:20}}]).status,'blocked');
});

test('nested outcomes narrow one native gate and named producers preserve exact result identity',()=>{
 const save=(result,statistic='will')=>({...op('check.roll',{kind:'save',statistic,actor:'recipient',dc:20}),result});
 const branch=(on,when,then,otherwise)=>op('composition.branch',{on,when,then,...(otherwise?{otherwise}:{})});
 const heal=op('vitality.healing',{recipient:'recipient',formula:'2'});
 const hit=op('damage.combat-application',{recipient:'recipient',formula:'1d6',type:'fire'});
 const nested=compilePrimitiveSteps([save('first'),branch('first',{degreeAtMost:'failure'},[branch('first',{degree:'criticalFailure'},[hit],[heal])])]);
 assert.equal(nested.status,'compiled-unbound',JSON.stringify(nested.issues));
 assert.deepEqual(nested.operations.slice(1).map(o=>o.when),[{effectId:nested.operations[0].id,outcomes:['criticalFailure']},{effectId:nested.operations[0].id,outcomes:['failure']}]);
 const dependent=compilePrimitiveSteps([save('first'),branch('first',{degreeAtMost:'failure'},[save('second','reflex'),branch('second',{degreeAtMost:'failure'},[hit])])]);
 assert.equal(dependent.status,'compiled-unbound',JSON.stringify(dependent.issues));
 assert.equal(dependent.operations[1].when.effectId,dependent.operations[0].id);
 assert.equal(dependent.operations[2].when.effectId,dependent.operations[1].id);
 const sequential=compilePrimitiveSteps([save('first'),save('second','reflex'),branch('first',{degree:'failure'},[heal]),branch('second',{degree:'success'},[hit])]);
 assert.equal(sequential.status,'compiled-unbound',JSON.stringify(sequential.issues));
 assert.equal(sequential.operations[2].when.effectId,sequential.operations[0].id);
 assert.equal(sequential.operations[3].when.effectId,sequential.operations[1].id);
 for(const steps of [
  [save('first'),save('first')],
  [save('recipient-save-degree')],
  [{...heal,result:'not-a-producer'}],
  [save('first'),branch('first',{degree:'failure'},[save('local')]),branch('local',{degree:'failure'},[hit])],
  [save('first'),save('second'),branch('first',{degree:'failure'},[branch('missing',{degree:'failure'},[hit])])],
  [save('first'),branch('first',{degree:'failure'},[branch('first',{degree:'success'},[hit])])]
 ])assert.equal(compilePrimitiveSteps(steps).status,'blocked',JSON.stringify(steps));
});

test('independent nested result gates retain both dependencies, and named values bind exactly',()=>{
 const save=(result,basic=false)=>({...op('check.roll',{kind:'save',statistic:'reflex',actor:'recipient',dc:20,basic}),result});
 const branch=(on,then)=>op('composition.branch',{on,when:{degreeAtMost:'failure'},then});
 const hit=op('damage.combat-application',{recipient:'recipient',formula:'1d6',type:'fire'});
 const plan=compilePrimitiveSteps([save('a'),save('b'),branch('a',[branch('b',[hit])])]);
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.deepEqual(plan.operations[2].when,{effectId:plan.operations[0].id,outcomes:['criticalFailure','failure'],and:[{effectId:plan.operations[1].id,outcomes:['criticalFailure','failure']}]});
 const scaled={...op('damage.combat-application',{recipient:'recipient',formula:'1d6',type:'fire',multiplierBinding:'basic-save-degree'}),using:'b'};
 const value=compilePrimitiveSteps([save('a'),save('b',true),branch('a',[scaled])]);
 assert.equal(value.status,'compiled-unbound',JSON.stringify(value.issues));
 assert.equal(value.operations[2].data.producerId,value.operations[1].id);
 assert.equal(compilePrimitiveSteps([save('a'),{...scaled,using:'a'}]).status,'blocked');
 assert.equal(compilePrimitiveSteps([save('a'),{...hit,using:'a'}]).status,'blocked');
});

test('actual translated recipient condition compiles to one native predicate producer and a dependent leaf',()=>{
 const [clause]=translateProse('If the target is a willing living creature, you restore 2d6 Hit Points.',ctx);
 assert.equal(clause.status,'candidate',JSON.stringify(clause));
 const plan=compilePrimitiveSteps(clause.steps);
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.equal(plan.operations[0].type,'context.predicate');
 assert.deepEqual(plan.operations[1].when,{effectId:plan.operations[0].id,outcomes:['match']});
 const hit=op('damage.combat-application',{recipient:'recipient',formula:'1d6',type:'fire',formulaBinding:null});
 const branch=op('composition.branch',{when:{recipient:{trait:'construct'}},then:[hit],otherwise:[op('vitality.healing',{recipient:'recipient',formula:'2'})]});
 const alternative=compilePrimitiveSteps([branch]);
 assert.equal(alternative.status,'compiled-unbound',JSON.stringify(alternative.issues));
 assert.deepEqual(alternative.operations.slice(1).map(o=>o.when.outcomes),[['match'],['no-match']]);
 assert.equal(compilePrimitiveSteps([op('composition.branch',{when:{recipient:{trait:'unknown'}},then:[hit]})]).status,'blocked');
 assert.equal(compilePrimitiveSteps([op('damage.combat-application',{recipient:'recipient',formula:'1d6',type:'fire',formulaBinding:'prior-amount-review'})]).status,'blocked');
});

test('exact prior condition lifetimes and trait-selected damage packets compile fail closed',()=>{
 const parent={...op('condition.apply',{recipient:'recipient',conditionId:'conditions:frightened',name:'Frightened',value:2}),result:'parent'};
 const child={...op('condition.apply',{recipient:'recipient',conditionId:'conditions:slowed',name:'Slowed',value:1,lifetimeBinding:{kind:'prior-condition',conditionId:'conditions:frightened',name:'Frightened'}}),using:'parent'};
 const linked=compilePrimitiveSteps([parent,child]);
 assert.equal(linked.status,'compiled-unbound',JSON.stringify(linked.issues));
 assert.equal(linked.operations[1].data.producerId,linked.operations[0].id);
 assert.equal(compilePrimitiveSteps([child,parent]).status,'blocked');
 assert.equal(compilePrimitiveSteps([parent,{...child,input:{...child.input,duration:{value:1,unit:'round'}}}]).status,'blocked');
 const grouped=(packets)=>op('damage.combat-application',{recipient:'recipient',packets,multiplier:2,rounding:'whole-roll'});
 const base={formula:'1d6',type:'cold'},extra={formula:'1d6',type:'spirit',recipientTrait:'holy'};
 const plan=compilePrimitiveSteps([grouped([base,extra])]);
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.deepEqual(plan.operations[0].data.packets,[base,extra]);
 assert.equal(compilePrimitiveSteps([grouped([extra])]).status,'blocked');
 assert.equal(compilePrimitiveSteps([grouped([base,{...extra,recipientTrait:'unknown'}])]).status,'blocked');
});

test('effective condition lifetime requires an earlier condition producer and rejects conflicting duration',()=>{
 const parent={...op('condition.apply',{recipient:'recipient',conditionId:'conditions:frightened',name:'Frightened',value:2}),result:'parent'};
 const child={...op('condition.apply',{recipient:'recipient',conditionId:'conditions:slowed',name:'Slowed',value:1,lifetimeBinding:{kind:'effective-condition',conditionId:'conditions:frightened',name:'Frightened'}}),using:'parent'};
 const plan=compilePrimitiveSteps([parent,child]);
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.equal(plan.operations[1].data.producerId,plan.operations[0].id);
 assert.equal(compilePrimitiveSteps([child,parent]).status,'blocked');
 assert.equal(compilePrimitiveSteps([parent,{...child,input:{...child.input,duration:{value:1,unit:'round'}}}]).status,'blocked');
});

test('temporary terrain lowers only explicit finite ground zone policies',()=>{
 const policy={anchor:'target-space',difficult:false,duration:{boundary:'end',owner:'recipient',turn:'next'},damage:{formula:'2d6',type:'fire',trigger:'end-turn'}};
 const plan=compilePrimitiveSteps([op('effect.terrain-zone',policy)]);
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));assert.equal(plan.operations[0].type,'terrain.zone');assert.equal(plan.operations[0].scope,'target');
 const area={...policy,anchor:'cast-area',difficult:true,duration:{value:1,unit:'round'},damage:{formula:'1d4',type:'piercing',trigger:'enter-square',save:{statistic:'reflex',basic:true}}};
 const result=compilePrimitiveSteps([op('effect.terrain-zone',area)]);assert.equal(result.status,'compiled-unbound');assert.equal(result.operations[0].scope,'action');
 assert.equal(compilePrimitiveSteps([op('effect.terrain-zone',{...policy,anchor:'cast-area'})]).status,'blocked');
 assert.equal(compilePrimitiveSteps([op('effect.terrain-zone',{...policy,damage:{...policy.damage,trigger:'anything'}})]).status,'blocked');
});

test('source reviewed mid-action option branches compile to a prior action-wide outcome',()=>{
 const steps=[{primitive:'choice.select',input:{options:[{key:'option-1',label:'Fire'},{key:'option-2',label:'Cold'}]},result:'element'},
 op('composition.branch',{on:'element',when:{choice:'option-1'},then:[op('damage.combat-application',{recipient:'recipient',formula:'1d6',type:'fire'})],otherwise:[op('damage.combat-application',{recipient:'recipient',formula:'1d6',type:'cold'})]})];
 const plan=compilePrimitiveSteps(steps);
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.equal(plan.operations[0].type,'choice.select');
 assert.deepEqual(plan.operations[1].when,{effectId:plan.operations[0].id,outcomes:['option-1']});
 assert.deepEqual(plan.operations[2].when,{effectId:plan.operations[0].id,outcomes:['option-2']});
 assert.equal(compilePrimitiveSteps([{...steps[0],input:{options:[{key:'forged',label:'Fire'},{key:'option-2',label:'Cold'}]}}]).status,'blocked');
});
test('named recipient groups lower only on target leaves',()=>{
 const leaf={...op('damage.combat-application',{recipient:'recipient',formula:'1d6',type:'fire'}),recipientGroup:'secondary'};
 const plan=compilePrimitiveSteps([leaf]);
 assert.equal(plan.status,'compiled-unbound');
 assert.equal(plan.operations[0].recipientGroup,'secondary');
 assert.ok(plan.requirements.includes('recipient-group-authority'));
 assert.equal(compilePrimitiveSteps([{...leaf,recipientGroup:'Invalid Group'}]).status,'blocked');
});

test('dynamic target selections bind a later target leaf to a named producer',()=>{
 const select={...op('target.select',{min:1,max:2}),result:'picked'};
 const damage={...op('damage.combat-application',{recipient:'recipient',formula:'1d6',type:'fire'}),selectedBy:'picked'};
 const plan=compilePrimitiveSteps([select,damage]);
 assert.equal(plan.status,'compiled-unbound',JSON.stringify(plan.issues));
 assert.equal(plan.operations[1].selectedBy,plan.operations[0].id);
 assert.equal(compilePrimitiveSteps([damage,select]).status,'blocked');
});

test('chain target selection requires explicit next-hop distance',()=>{
 const step={...op('target.select',{min:1,max:4,chainWithinFt:15}),result:'chain'};
 const plan=compilePrimitiveSteps([step]);assert.equal(plan.status,'compiled-unbound');assert.ok(plan.requirements.includes('chain-distance-authority'));
 assert.equal(compilePrimitiveSteps([{...step,input:{min:2,max:4,chainWithinFt:15}}]).status,'blocked');
});

test('recipient-scoped critical choice can gate directional movement',()=>{
 const check={primitive:'check.roll',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged'},result:'attack-degree'};
 const choose={primitive:'choice.select',input:{recipient:'recipient',options:[{key:'option-1',label:'North'},{key:'option-2',label:'South'}]},result:'direction'};
 const move=op('movement.forced',{recipient:'recipient',direction:'away',feet:5,vector:[0,1]});
 const branch=op('composition.branch',{on:'attack-degree',branches:{criticalFailure:[],failure:[],success:[],criticalSuccess:[choose,op('composition.branch',{on:'direction',when:{choice:'option-2'},then:[move]})]}});
 const result=compilePrimitiveSteps([check,branch]);assert.equal(result.status,'compiled-unbound',JSON.stringify(result.issues));
 assert.equal(result.operations[1].scope,'target');assert.deepEqual(result.operations[2].data.vector,[0,1]);assert.equal(result.operations[2].when.and.length,1);
 assert.equal(compilePrimitiveSteps([op('movement.forced',{recipient:'recipient',direction:'away',feet:5,vector:[0,0]})]).status,'blocked');
});
