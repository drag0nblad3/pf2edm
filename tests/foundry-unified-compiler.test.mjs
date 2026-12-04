import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadArchive,catalogSources} from '../scripts/foundry-content-automation.mjs';
import {buildItemHandoff,buildRunicHandoff} from '../scripts/foundry-item-handoff.mjs';
import {buildSuppressionHandoff,buildSuppressionReviewIndex} from '../scripts/foundry-suppression-handoff.mjs';
import {collectProgressionSource,buildProgressionReviewIndex} from '../scripts/foundry-progression-review.mjs';
import {buildDerivedHandoff,derivedSlotEntries} from '../scripts/foundry-derived-handoff.mjs';
import {buildGrantHandoff,buildGrantReviewIndex,buildGrantClosureIndex} from '../scripts/foundry-grant-handoff.mjs';
import {collectAdditionalSourceReferences} from '../scripts/foundry-source-relationships.mjs';
import {parseContextualNumber,bindContextualNumber} from '../scripts/foundry-contextual-number.mjs';
import {buildNativeHandoff} from '../scripts/foundry-native-handoff.mjs';
import {compileArchive,compilerDelta} from '../scripts/foundry-unified-compiler.mjs';

const revision='a'.repeat(40);
const flat={key:'FlatModifier',selector:'initiative',type:'circumstance',value:2};
const grant={key:'GrantItem',uuid:'Compendium.pf2e.feats-srd.Item.target'};
const fixture=(rules=[flat,grant],targetName='Target')=>{
 const meta=(id,name)=>({id:'feats:'+id,sourceId:id,name,pack:'feats',type:'feat',parentId:null,priorityLevel:1,level:1,publication:{remaster:true},file:id+'.json'});
 const owner=meta('owner','Owner'),target=meta('target',targetName);
 const record={...owner,system:{actionType:{value:'passive'},rules}};
 const archive={manifest:{revision,totals:{ruleElements:rules.length}},docs:new Map([[owner.id,owner],[target.id,target]]),collections:new Map([['pf2e.feats-srd','feats']]),nameIndex:new Map([[JSON.stringify(['feats',targetName]),[target]]]),rules:[{meta:owner,record}],spellSources:[],spellEffectSources:[]};
 return archive;
};
test('existing translation, exact grant, stages and provenance remain separate',()=>{
 const report=compileArchive(fixture());
 assert.equal(report.summary.documents,2);
 assert.equal(report.summary.occurrences,2);
 const [a,b]=report.occurrences;
 assert.equal(a.stages.translation,'translated-candidate');
 assert.equal(b.stages.translation,'blocked');
 assert.equal(report.dependencies[0].targetId,'feats:target');
 assert.equal(report.dependencies[0].status,'exact-source');
 assert.equal(report.documents[0].stages.translation,'partial');
 assert.equal(report.definitions.length,1);
 for(const x of [...report.documents,...report.occurrences,...report.definitions])assert.deepEqual([x.stages.runtimeBound,x.stages.executable,x.stages.verified],[false,false,false]);
});
test('priority family shapes are preserved, not prematurely executable',()=>{
 const rules=[
  {key:'RollOption',option:'self:stance',toggleable:true},
  {key:'ActiveEffectLike',mode:'add',path:'system.attributes.hp.max',value:2},
  {key:'ItemAlteration',mode:'override',property:'damage-dice-faces',value:6},
  {key:'DamageDice',selector:'strike-damage',diceNumber:1,dieSize:'d6'},
  {key:'Aura',effects:[{uuid:grant.uuid}]},
  {key:'ChoiceSet',choices:[{value:grant.uuid,label:'Target'}]},
  {key:'FlatModifier',selector:'initiative',value:1,predicate:[{not:'unknown'}]},
  {key:'FlatModifier',selector:'initiative',value:1,predicate:[{gte:['foo',2]}]},
  null,{key:'FlatModifier',ignored:true}
 ];
 const report=compileArchive(fixture(rules));
 assert.equal(report.occurrences.length,rules.length);
 assert.equal(report.occurrences[0].syntax.option,'self:stance');
 assert.equal(report.occurrences[1].syntax.path,'system.attributes.hp.max');
 assert.equal(report.occurrences[2].syntax.property,'damage-dice-faces');
 assert.deepEqual(report.occurrences[3].syntax.selectors,['strike-damage']);
 assert.equal(report.dependencies.filter(x=>x.kind==='aura').length,1);
 assert.equal(report.dependencies.filter(x=>x.kind==='choice').length,1);
 assert.deepEqual(report.occurrences[6].syntax.predicate.requiredOptions,['unknown']);
 assert.equal(report.occurrences[6].stages.translation,'blocked');
 assert.equal(report.occurrences[7].syntax.predicate.status,'syntax-only');
 assert.deepEqual(report.occurrences[7].syntax.predicate.requiredNumericDomains,['foo']);
 assert.equal(report.occurrences[7].stages.runtimeBound,false);
 assert.equal(report.occurrences[8].syntax.code,'malformed-rule');
 assert.equal(report.occurrences[9].stages.translation,'disabled');
 assert.equal(report.summary.verified,0);
});
test('name review and unresolved references are never treated as exact',()=>{
 const report=compileArchive(fixture([{...grant,uuid:'Compendium.pf2e.feats-srd.Item.Target'},{...grant,uuid:'Compendium.pf2e.feats-srd.Item.missing'}]));
 assert.equal(report.dependencies[0].status,'name-review');
 assert.equal(report.dependencies[1].status,'blocked');
 assert.ok(report.documents[0].blockers.includes('dependency-name-review'));
 assert.ok(report.documents[0].blockers.includes('dependency-target-not-in-snapshot'));
});
test('determinism and dependency-aware incremental publication',()=>{
 const before=compileArchive(fixture());
 const same=compileArchive(fixture(),{previous:JSON.parse(JSON.stringify(before))});
 assert.deepEqual(same,before);
 assert.deepEqual(compilerDelta(before,same).affected,[]);
 const after=compileArchive(fixture([flat,grant],'Renamed'),{previous:before});
 assert.deepEqual(compilerDelta(before,after).affected,['feats:owner','feats:target']);
 const noGrant=compileArchive(fixture([flat]));
 const d=compilerDelta(before,noGrant);
 assert.deepEqual(d.affected,['feats:owner']);
 assert.equal(d.dependencies.length,0);
 const malicious=structuredClone(before);
 malicious.occurrences[0].syntax={status:'disabled'};
 assert.deepEqual(compileArchive(fixture(),{previous:malicious}),before);
});
test('census and stale translator revisions fail closed',()=>{
 const a=fixture();
 a.manifest.totals.ruleElements=3;
 assert.throws(()=>compileArchive(a),/census mismatch/);
 assert.throws(()=>compileArchive(fixture(),{automation:{revision:'stale'}}),/revision mismatch/);
});
test('full pinned archive coverage and deterministic incremental publication',{skip:process.env.FOUNDRY_FULL_ARCHIVE!=='1'},()=>{
 const root=fileURLToPath(new URL('../',import.meta.url));
 const archive=loadArchive(path.join(root,'data/pf2e-source'));
 const report=compileArchive(archive,{catalogs:catalogSources(path.join(root,'src/data/compendium'),archive.manifest.revision)});
 assert.equal(report.summary.documents,archive.manifest.totals.documents);
 assert.equal(report.progressionReview.reduce((n,d)=>n+d.progression.length,0),report.dependencies.filter(e=>e.kind==='progression').length);
 assert.equal(Object.values(report.summary.suppressionReferenceScope).reduce((n,v)=>n+v,0),report.dependencies.filter(e=>e.kind==='suppressed-feature').length);
 assert.ok(report.itemReview.some(d=>d.id==='spell-effects:GnWkI3T3LYRlm3X8'&&d.status==='runic-root-shape-review'));
 assert.equal(report.progressionReview.filter(d=>d.kind==='class').length,[...archive.docs.values()].filter(d=>!d.parentId&&d.type==='class').length);
 assert.ok(report.progressionReview.filter(d=>d.kind==='class').every(d=>d.classBase.status==='structured-base-review'));
 assert.equal(report.summary.occurrences,archive.manifest.totals.ruleElements);
 assert.equal(report.summary.verified,0);
 assert.equal(new Set(report.occurrences.map(x=>x.id)).size,report.occurrences.length);
 assert.equal(report.definitions.some(x=>x.stages.executable),false);
 assert.deepEqual(compilerDelta(report,report).affected,[]);
 console.log(JSON.stringify({summary:report.summary,mutationPriorities:report.mutationReview.families.slice(0,15),capabilityImpact:report.dependencyAnalysis.capabilityImpact,graphCounts:{cycles:report.dependencyAnalysis.potentialDependencyCycles.length,choiceConsumers:report.dependencyAnalysis.localChoiceConsumers.length,optionCycles:report.dependencyAnalysis.localOptionCycles.length},priorities:report.priorities.slice(0,10)},null,2));
});


test('review lowering preserves explicit fields and never advances readiness',()=>{
 const rules=[flat,{key:'RollOption',option:'foo',domain:'all'},
  {key:'ActiveEffectLike',mode:'add',path:'system.attributes.hp.max',value:2},
  {key:'ItemAlteration',mode:'override',itemType:'weapon',property:'damage-dice-faces',value:6},
  {key:'DamageDice',selector:'strike-damage',diceNumber:1,dieSize:'d6'},
  grant,{key:'Aura',radius:10,effects:[{uuid:grant.uuid}]},
  {key:'ChoiceSet',flag:'selection',choices:[{value:grant.uuid,label:'Target'}]}];
 const report=compileArchive(fixture(rules));
 for(const row of report.occurrences){
  assert.equal(row.reviewOperation.status,'lowered-review',JSON.stringify(row.reviewOperation));
  assert.equal(row.stages.runtimeBound,false);
  assert.equal(row.stages.executable,false);
  assert.equal(row.stages.verified,false);
 }
 const blocked=compileArchive(fixture([
  {...flat,removeAfterRoll:true},
  {key:'ActiveEffectLike',mode:'override',path:'system.__proto__.bad',value:1},
  {...grant,uuid:'Compendium.pf2e.feats-srd.Item.Target'},
  {key:'ChoiceSet',choices:[{value:'x',label:'A'},{value:'x',label:'B'}]},
  {key:'RollOption',option:'foo',disabledIf:['bar']}
 ]));
 assert.ok(blocked.occurrences.filter((_,i)=>i!==2).every(row=>row.reviewOperation.status==='blocked'));
 assert.equal(blocked.occurrences[2].reviewOperation.status,'lowered-review');
 assert.equal(blocked.occurrences[2].reviewOperation.referenceReviewRequired.length,1);
});
test('dependency graph resolves local flags and diagnoses cycles without activation',()=>{
 const rules=[
  {key:'ChoiceSet',flag:'selection',choices:[{value:grant.uuid,label:'Target'}]},
  {key:'GrantItem',uuid:'{item|flags.system.rulesSelections.selection}'},
  {key:'GrantItem',uuid:'{item|flags.pf2e.rulesSelections.missing}'},
  {key:'RollOption',option:'a',predicate:['b']},
  {key:'RollOption',option:'b',predicate:[{not:'a'}]},
  {...grant,uuid:'Compendium.pf2e.feats-srd.Item.owner'}
 ];
 const r=compileArchive(fixture(rules));
 assert.equal(r.dependencyAnalysis.localChoiceConsumers[0].status,'local-provider-review');
 assert.equal(r.dependencyAnalysis.localChoiceConsumers[0].explicitUuidAlternatives,true);
 assert.equal(r.dependencyAnalysis.localChoiceConsumers[0].alternatives[0].targetId,'feats:target');
 assert.equal(r.dependencyAnalysis.localChoiceConsumers[0].selectionRequired,true);
 assert.equal(r.dependencyAnalysis.localChoiceConsumers[1].status,'missing-provider');
 assert.deepEqual(r.dependencyAnalysis.localOptionCycles,[{sourceId:'feats:owner',options:['a','b']}]);
 assert.deepEqual(r.dependencyAnalysis.potentialDependencyCycles,[['feats:owner']]);
 assert.ok(r.dependencyAnalysis.capabilityImpact.some(x=>x.need==='grant-ownership'&&x.lowRoots===1));
 assert.equal(r.summary.executable,0);
});
test('native handoff requires explicit maps and exact fingerprint; one modifier per roll',()=>{
 const r=compileArchive(fixture([{...flat,selector:['initiative','perception'],predicate:['known']}]));
 const doc=r.documents[0],row=r.occurrences[0];
 const binding={sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,
  selectors:new Map([['initiative',['initiative']],['perception',['initiative','perception']]]),
  options:new Map([['known','native:known']]),rollSelector:'initiative'};
 const handoff=buildNativeHandoff(doc,row,revision,binding);
 assert.equal(handoff.status,'native-shape-review');
 assert.equal(handoff.modifier.selector,'initiative');
 assert.equal(handoff.occurrence.path,'system.rules.0');
 assert.deepEqual(handoff.modifier.predicate,{all:[{option:'native:known'}]});
 assert.equal(buildNativeHandoff(doc,row,revision,{...binding,rawFingerprint:'stale'}).code,'stale-or-invalid-binding');
 assert.equal(buildNativeHandoff(doc,row,revision,{...binding,options:new Map()}).code,'unmapped-option');
 assert.equal(buildNativeHandoff(doc,row,revision,{...binding,selectors:new Map()}).code,'unmapped-selector');
 const opt=compileArchive(fixture([{key:'RollOption',option:'foo',domain:'all',toggleable:true}]));
 const d=opt.documents[0],o=opt.occurrences[0];
 const b={sourceFingerprint:d.sourceFingerprint,rawFingerprint:o.rawFingerprint,sourceDomain:'all',
  domainSelectors:['initiative','initiative'],options:new Map([['foo','native:foo']])};
 const out=buildNativeHandoff(d,o,revision,b);
 assert.equal(out.status,'native-shape-review');assert.deepEqual(out.selectors,['initiative']);assert.equal(out.toggle,'explicit');
 assert.equal(buildNativeHandoff(d,o,revision,{...b,sourceDomain:'wrong'}).code,'unmapped-option-domain');
});

test('pinned name review requires exact source and target fingerprints, and never changes UUID status',()=>{
 const a=fixture([{...grant,uuid:'Compendium.pf2e.feats-srd.Item.Target'}]);
 a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],['feats:target','b'.repeat(64)]]);
 const before=compileArchive(a),edge=before.dependencies[0];
 assert.equal(edge.status,'name-review');
 assert.equal(edge.identity.disposition,'unique-name-candidate');
 assert.equal(before.occurrences[0].reviewOperation.referenceReviewRequired.length,1);
 const approval={schemaVersion:1,revision,approvals:[{edgeId:edge.id,fingerprint:edge.identity.evidence.fingerprint,targetId:edge.targetId,reviewEvidence:'fixture: exact source inspection'}]};
 const after=compileArchive(a,{referenceApprovals:approval});
 assert.equal(after.dependencies[0].status,'name-review');
 assert.equal(after.dependencies[0].identity.disposition,'reviewed-name');
 assert.equal(after.occurrences[0].reviewOperation.referenceReviewRequired.length,0);
 assert.equal(after.occurrences[0].stages.runtimeBound,false);
 assert.ok(after.documents[0].blockers.includes('dependency-lifecycle-not-certified'));
 assert.equal(after.dependencyAnalysis.exactDependencyEdges,0);
 assert.equal(after.dependencyAnalysis.reviewedNameDependencyEdges,1);
 assert.equal(after.dependencyAnalysis.pinnedDependencyEdges,1);
 assert.deepEqual(compilerDelta(before,after).affected,['feats:owner','feats:target']);
 assert.ok(compilerDelta(before,after).grantReview.some(d=>d.id==='feats:target'));
 a.documentFingerprints.set('feats:target','c'.repeat(64));
 assert.throws(()=>compileArchive(a,{referenceApprovals:approval}),/Stale or invalid/);
 assert.throws(()=>compileArchive(a,{referenceApprovals:{...approval,revision:'stale'}}),/revision or schema/);
 assert.throws(()=>compileArchive(a,{referenceApprovals:{...approval,approvals:[{...approval.approvals[0],edgeId:'missing'}]}}),/Unknown reference approvals/);
});

test('pinned upstream build resolves source names in complete verified item packs only',()=>{
 const a=fixture([{...grant,uuid:'Compendium.pf2e.feats-srd.Item.Target'}]);
 const upstream='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
 a.manifest={...a.manifest,upstream:'foundryvtt/pf2e',revision:upstream,packs:[{pack:'feats',collection:'pf2e.feats-srd',type:'Item',exclusions:0,rejects:{count:0},inputFiles:2,rootDocuments:2,source:{count:2}}]};
 a.integrityVerified=true;
 const target=a.docs.get('feats:target');a.docs.delete(target.id);
 target.sourceId='1234567890abcdef';target.id='feats:'+target.sourceId;a.docs.set(target.id,target);
 a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],[target.id,'b'.repeat(64)]]);
 const report=compileArchive(a),edge=report.dependencies[0];
 assert.equal(edge.status,'name-review');
 assert.equal(edge.identity.disposition,'upstream-compiled-name');
 assert.equal(edge.identity.upstream.compiledUuid,'Compendium.pf2e.feats-srd.Item.1234567890abcdef');
 assert.equal(report.dependencyAnalysis.upstreamCompiledNameDependencyEdges,1);
 assert.equal(report.occurrences[0].reviewOperation.referenceReviewRequired.length,0);
 assert.equal(report.summary.executable,0);
 a.manifest.packs[0].exclusions=1;
 assert.equal(compileArchive(a).dependencies[0].identity.disposition,'unique-name-candidate');
 a.manifest.packs[0].exclusions=0;a.integrityVerified=false;
 assert.equal(compileArchive(a).dependencies[0].identity.disposition,'unique-name-candidate');
});
test('bounded contextual arithmetic uses explicit native facts and preserves precedence',()=>{
 const result=parseContextualNumber('5 + floor(@item.level / 2) * 10');
 assert.equal(result.status,'review-expression');
 assert.deepEqual(result.requiredReferences,['@item.level']);
 assert.deepEqual(result.expression,{op:'add',args:[{constant:5},{op:'multiply',args:[{op:'floor',args:[{op:'divide',args:[{reference:'@item.level'},{constant:2}]}]},{constant:10}]}]});
 assert.equal(bindContextualNumber('@actor.level',new Map()).code,'unmapped-contextual-reference');
 assert.deepEqual(bindContextualNumber('-@actor.level',new Map([['@actor.level','actor-level']])).expression,{op:'negate',args:[{fact:'actor-level'}]});
 for(const raw of ['@actor.__proto__.value','2d6','ternary(gte(@actor.level,2),2,1)','foo(1)','@actor.level;1','{item|flags.x}','1e2','2**3','1 2','max(1,2,3)','1+'.repeat(100)+'1'])assert.equal(parseContextualNumber(raw).status,'blocked',raw);
 const r=compileArchive(fixture([{...flat,value:'floor(@actor.level/2)'}]));
 const doc=r.documents[0],row=r.occurrences[0];
 assert.equal(row.reviewOperation.status,'lowered-review');
 assert.equal(row.stages.runtimeBound,false);
 const binding={sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,
 selectors:new Map([['initiative',['initiative']]]),options:new Map(),rollSelector:'initiative'};
 assert.equal(buildNativeHandoff(doc,row,revision,binding).code,'explicit-fact-map-required');
 const native=buildNativeHandoff(doc,row,revision,{...binding,contextualFacts:new Map([['@actor.level','actor-level']])});
 assert.equal(native.status,'native-shape-review');
 assert.deepEqual(native.modifier.value,{op:'floor',args:[{op:'divide',args:[{fact:'actor-level'},{constant:2}]}]});
});
test('literal UUIDs outside named uuid fields are inventoried exactly once',()=>{
 const r=compileArchive(fixture([{key:'ChoiceSet',choices:[grant.uuid,{value:grant.uuid,label:'target'}]},{key:'EphemeralEffect',effects:[grant.uuid]}]));
 assert.equal(r.dependencies.length,3);
 assert.equal(r.dependencies.filter(e=>e.kind==='choice').length,2);
 assert.equal(r.dependencies.filter(e=>e.kind==='reference').length,1);
});

test('numeric predicate shape uses A translator but native handoff requires explicit domain mappings',()=>{
 const r=compileArchive(fixture([{...flat,predicate:[{gte:['self:level',5]},{not:{lt:['target:level','self:level']}}],value:'ceil(@actor.level/2)'}]));
 const doc=r.documents[0],row=r.occurrences[0];
 assert.equal(row.reviewOperation.status,'lowered-review');
 assert.deepEqual(row.reviewOperation.operation.requiredNumericDomains,['self:level','target:level']);
 assert.ok(row.reviewOperation.capabilityNeeds.includes('authoritative-numeric-predicate-domain'));
 const binding={sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,
 selectors:new Map([['initiative',['initiative']]]),options:new Map(),rollSelector:'initiative',
 contextualFacts:new Map([['@actor.level','subject-level']])};
 assert.equal(buildNativeHandoff(doc,row,revision,binding).code,'unsupported-comparison');
 assert.equal(buildNativeHandoff(doc,row,revision,{...binding,numericFacts:new Map([['self:level','subject-level']])}).code,'unmapped-numeric-domain');
 const out=buildNativeHandoff(doc,row,revision,{...binding,numericFacts:new Map([['self:level','subject-level'],['target:level','opponent-level']])});
 assert.equal(out.status,'native-shape-review');
 assert.deepEqual(out.modifier.predicate,{all:[{numeric:{operator:'gte',left:{fact:'subject-level'},right:{constant:5}}},{not:{numeric:{operator:'lt',left:{fact:'opponent-level'},right:{fact:'subject-level'}}}}]});
 assert.deepEqual(out.modifier.value,{op:'ceil',args:[{op:'divide',args:[{fact:'subject-level'},{constant:2}]}]});
 assert.equal(r.summary.executable,0);
 const malformed=compileArchive(fixture([{...flat,predicate:[{gte:['@actor.level',5]}]}]));
 assert.equal(malformed.occurrences[0].reviewOperation.status,'blocked');
});

test('non-rule relationships retain exact source paths and distinct review semantics',()=>{
 const target=grant.uuid;
 const records=[
  {id:'feat',type:'feat',system:{subfeatures:{suppressedFeatures:[target]},selfEffect:{uuid:target}}},
  {id:'action',type:'action',system:{selfEffect:{uuid:target}}},
  {id:'class',type:'class',system:{items:{grant:{uuid:target,items:{child:{uuid:target}}}}}},
  {id:'kit',type:'kit',system:{items:{grant:{uuid:target,items:{child:{uuid:target}}}}}},
  {id:'embedded',parentId:'owner',type:'background',system:{items:{grant:{uuid:target}}}},
  {id:'deity',type:'deity',system:{spells:{1:target,2:'not-a-compendium-reference'}}}
 ];
 const by=records.map(r=>collectAdditionalSourceReferences(r));
 assert.deepEqual(by.map(xs=>xs.map(x=>x.kind)),[['suppressed-feature','self-effect'],['self-effect'],['nested-progression'],['additional-progression','nested-progression'],['additional-progression'],['deity-spell']]);
 assert.deepEqual(by[0][0].path,['system','subfeatures','suppressedFeatures',0]);
 assert.deepEqual(by[2][0].path,['system','items','grant','items','child','uuid']);
 assert.deepEqual(by[5][0].path,['system','spells','1']);
 const a=fixture([]);
 a.sourceRelationships=new Map([['feats:owner',by[0]],['feats:target',by[5]]]);
 const report=compileArchive(a);
 assert.equal(report.occurrences.length,0);
 assert.equal(report.dependencies.length,3);
 assert.deepEqual(report.summary.relationshipCounts,{'self-effect':1,'suppressed-feature':1,'deity-spell':1});
 assert.ok(report.documents[0].blockers.includes('dependency-feature-suppression-lifecycle-not-certified'));
 assert.ok(report.documents[0].blockers.includes('dependency-self-effect-action-composition-not-certified'));
 assert.equal(report.documents[0].blockers.includes('dependency-lifecycle-not-certified'),false);
 assert.equal(report.dependencyAnalysis.nonRuleRelationships.pinned,3);
 assert.equal(report.dependencyAnalysis.pinnedDependencyEdges,0);
 assert.equal(report.dependencyAnalysis.potentialDependencyCycles.length,0);
 assert.ok(report.dependencyAnalysis.capabilityImpact.some(x=>x.need==='deity-spell-eligibility'&&x.affectedRoots===2));
 assert.equal(report.summary.executable,0);
});

test('bounded ternary enters native grammar while other conditional syntax remains review-only',()=>{
 const source='2 + ternary(gte(@actor.level,7),3,ternary(lt(@actor.level,3),1,2))';
 const parsed=parseContextualNumber(source,{reviewConditionals:true});
 assert.equal(parsed.status,'review-expression');
 assert.equal(parsed.nativeGrammar,'native-ternary');
 assert.deepEqual(parsed.requiredReferences,['@actor.level']);
 assert.equal(parsed.expression.args[1].reviewFunction,'ternary');
 assert.deepEqual(parsed.expression.args[1].args[0],{comparison:'gte',args:[{reference:'@actor.level'},{constant:7}]});
 assert.equal(bindContextualNumber(source,new Map([['@actor.level','level']])).status,'native-shape-review');
 assert.equal(bindContextualNumber(source,new Map()).code,'unmapped-contextual-reference');
 const match=parseContextualNumber('match(when(eq(@item.level,10),70),when(gte(@item.level,8),60),40)',{reviewConditionals:true});
 assert.equal(match.expression.explicitFallback,true);
 assert.equal(match.expression.args[1].reviewFunction,'when');
 const noFallback=parseContextualNumber('match(when(btwn(@item.level,2,3),1))',{reviewConditionals:true});
 assert.equal(noFallback.expression.explicitFallback,false);
 assert.equal(noFallback.expression.args[0].args[0].comparison,'btwn');
 assert.equal(parseContextualNumber('clamp(ceil(@item.level/2),1,4)',{reviewConditionals:true}).expression.reviewFunction,'clamp');
 for(const bad of ['ternary(1,2,3)','ternary(gte(@actor.level,2),1)','match(1,2)','match(when(eq(@actor.level,1),2),)','match(when(eq(@actor.level,1),2),3,4)','when(eq(1,2),3)','clamp(1,2)','ternary(gte(@actor.constructor.level,2),1,2)']){
  assert.equal(parseContextualNumber(bad,{reviewConditionals:true}).status,'blocked',bad);
 }
 const r=compileArchive(fixture([{...flat,value:source}]));
 const doc=r.documents[0],row=r.occurrences[0];
 assert.equal(row.reviewOperation.status,'lowered-review');
 assert.ok(row.reviewOperation.capabilityNeeds.includes('eager-conditional-fact-completeness'));
 assert.deepEqual(r.summary.conditionalValueCounts.FlatModifier,{occurrences:1,lowered:1});
 const handoff=buildNativeHandoff(doc,row,revision,{sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,
 selectors:new Map([['initiative',['initiative']]]),options:new Map(),rollSelector:'initiative',contextualFacts:new Map([['@actor.level','level']])});
 assert.equal(handoff.status,'native-shape-review');
 assert.deepEqual(handoff.modifier.value,{op:'add',args:[{constant:2},{op:'ternary',test:{operator:'gte',args:[{fact:'level'},{constant:7}]},args:[{constant:3},{op:'ternary',test:{operator:'lt',args:[{fact:'level'},{constant:3}]},args:[{constant:1},{constant:2}]}]}]});
 assert.equal(bindContextualNumber('match(when(eq(@item.level,10),70),40)',new Map([['@item.level','rank']])).code,'conditional-value-runtime-contract');
 assert.equal(bindContextualNumber('ternary(ne(@actor.level,2),1,2)',new Map([['@actor.level','level']])).code,'conditional-value-runtime-contract');
 assert.equal(bindContextualNumber('ternary(eq(@actor.level,2),1,@target.level)',new Map([['@actor.level','level']])).code,'unmapped-contextual-reference');
 assert.equal(r.summary.executable,0);
});
test('mutation diagnostics distinguish typed literal shapes, flags, and unknown properties without mapping',()=>{
 const rules=[
 {key:'ActiveEffectLike',path:'system.skills.deception.rank',mode:'upgrade',value:2},
 {key:'ActiveEffectLike',path:'system.skills.performance.rank',mode:'upgrade',value:3},
 {key:'ActiveEffectLike',path:'system.skills.deception.rank',mode:'upgrade',value:5},
 {key:'ActiveEffectLike',path:'system.attributes.flanking.canFlank',mode:'override',value:false},
 {key:'ActiveEffectLike',path:'flags.system.example',mode:'override',value:1},
 {key:'ActiveEffectLike',path:'system.__proto__.x',mode:'override',value:1},
 {key:'ItemAlteration',property:'traits',itemType:'weapon',mode:'add',value:'agile'},
 {key:'ItemAlteration',property:'unknown',itemType:'weapon',mode:'add',value:1},
 {key:'ItemAlteration',property:'traits',itemType:'weapon',mode:'add',value:'agile',ignored:true}
 ];
 const r=compileArchive(fixture(rules));
 const skills=r.mutationReview.families.find(x=>x.family==='skill-proficiency');
 assert.equal(skills.occurrences,3);assert.equal(skills.literalShapeReview,2);assert.equal(skills.lowRoots,1);
 assert.equal(r.occurrences[2].mutationReview.mappingStatus,'mapping-required');
 assert.equal(r.occurrences[3].mutationReview.expectedShape,'boolean');
 assert.equal(r.occurrences[4].mutationReview.family,'source-specific-flags');
 assert.equal(r.occurrences[5].mutationReview.family,'dynamic-or-invalid-path');
 assert.equal(r.occurrences[6].mutationReview.family,'item-traits');
 assert.equal(r.occurrences[6].mutationReview.mappingStatus,'mapping-required');
 assert.equal(r.occurrences[7].mutationReview.family,'unmapped-item-property');
 assert.equal(r.occurrences[8].mutationReview,undefined);
 assert.equal(r.summary.executable,0);
 assert.deepEqual(compilerDelta(r,r).affected,[]);
});
test('Agent A corrected decimal predicate strings retain literal comparison threshold',()=>{
 const r=compileArchive(fixture([{...flat,predicate:[{gte:['target:distance','2.5']}]}]));
 const doc=r.documents[0],row=r.occurrences[0];
 const out=buildNativeHandoff(doc,row,revision,{sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,
 selectors:new Map([['initiative',['initiative']]]),options:new Map(),numericFacts:new Map([['target:distance','distance']]),rollSelector:'initiative'});
 assert.equal(out.status,'native-shape-review');
 assert.deepEqual(out.modifier.predicate,{all:[{numeric:{operator:'gte',left:{fact:'distance'},right:{constant:2.5}}}]});
});

test('grant handoff emits exact stamped direct and same-root choice targets but never acquisition authority',()=>{
 const a=fixture([grant,{key:'ChoiceSet',flag:'selection',choices:[{value:'Compendium.pf2e.feats-srd.Item.zother',label:'Other'}]},
 {key:'GrantItem',uuid:'{item|flags.system.rulesSelections.selection}'},flat]);
 a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],['feats:target','b'.repeat(64)]]);
 const other={...a.docs.get('feats:target'),id:'feats:zother',sourceId:'zother',name:'Other',file:'other.json'};
 a.docs.set(other.id,other);a.documentFingerprints.set(other.id,'c'.repeat(64));
 const r=compileArchive(a),doc=r.documents[0],target=r.documents[1],otherDoc=r.documents[2],entry=r.grantReview[0];
 assert.equal(entry.id,doc.id);
 assert.equal(doc.archiveFingerprint,'a'.repeat(64));
 assert.equal(entry.status,'grant-shape-review');
 assert.equal(entry.inventoryComplete,false);
 assert.deepEqual(entry.siblingIds,[doc.id+'/rule:3']);
 assert.equal(entry.edges.length,2);
 assert.equal(entry.edges[0].target.documentId,target.id);
 assert.equal(entry.edges[0].target.fingerprint,target.sourceFingerprint);
 assert.equal(entry.edges[0].target.identity,'exact-id');
 assert.equal(entry.choices[0].alternatives[0].target.fingerprint,otherDoc.sourceFingerprint);
 assert.deepEqual(entry.edges[1].target,{choiceOccurrenceId:doc.id+'/rule:1'});
 assert.equal(r.grantReview[1].id,target.id);
 assert.deepEqual(r.grantReview[1].edges,[]);
 const policy=new Map(entry.edges.map(e=>[e.occurrenceId,{rawFingerprint:e.rawFingerprint,lifecycle:'derived-cascade-no-duplicates',minLevel:1}]));
 const binding={sourceFingerprint:doc.sourceFingerprint,edgePolicies:policy};
 const out=buildGrantHandoff(doc,entry,binding);
 assert.equal(out.status,'native-grant-shape-review');
 assert.equal(out.draft.edges[0].minLevel,1);
 assert.equal(out.draft.edges[0].lifecycle,'derived-cascade-no-duplicates');
 assert.equal(out.draft.source.kind,'feat');
 assert.equal(out.inventoryComplete,false);
 assert.equal(Object.hasOwn(out.draft,'reviewId'),false);
 assert.equal(Object.hasOwn(out.draft,'inventoryComplete'),false);
 assert.equal(buildGrantHandoff(doc,entry,{...binding,edgePolicies:new Map()}).code,'explicit-grant-policy-required');
 assert.equal(buildGrantHandoff(doc,entry,{...binding,sourceFingerprint:'stale'}).code,'stale-or-blocked-grant-document');
 const wrong=new Map(policy);wrong.set(entry.edges[0].occurrenceId,{...policy.get(entry.edges[0].occurrenceId),rawFingerprint:'stale'});
 assert.equal(buildGrantHandoff(doc,entry,{...binding,edgePolicies:wrong}).code,'unsupported-or-stale-grant-policy');
 assert.equal(r.summary.executable,0);
 const altered=structuredClone(r.dependencies);altered[0].identity.evidence.targetFingerprint='c'.repeat(64);
 const bad=buildGrantReviewIndex(r.documents,r.occurrences,altered)[0];
 assert.equal(bad.status,'blocked');
});
test('grant review fails closed for unpinned names, conditional lifecycle, duplicate choices, and non-rule relationships',()=>{
 const a=fixture([{...grant,uuid:'Compendium.pf2e.feats-srd.Item.Target'},
 {...grant,predicate:['unknown']},{...grant,onDeleteActions:{granter:'detach'}},
 {key:'ChoiceSet',flag:'same',choices:['x']},{key:'ChoiceSet',flag:'same',choices:['y']},
 {key:'GrantItem',uuid:'{item|flags.system.rulesSelections.same}'}]);
 a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],['feats:target','b'.repeat(64)]]);
 a.sourceRelationships=new Map([['feats:owner',[{kind:'suppressed-feature',path:['system','subfeatures','suppressedFeatures',0],reference:grant.uuid,upstreamNameField:true}]]]);
 const r=compileArchive(a),entry=r.grantReview[0];
 assert.equal(entry.status,'blocked');
 const codes=entry.issues.map(x=>x.code);
 for(const code of ['unresolved-direct-grant-target','unsupported-grant-lifecycle-or-fields','duplicate-choice-flag','unsupported-or-unresolved-choice-grant','unreviewed-non-rule-relationships'])assert.ok(codes.includes(code),code);
 assert.equal(buildGrantHandoff(r.documents[0],entry,{sourceFingerprint:entry.fingerprint,edgePolicies:new Map()}).status,'blocked');
 const cls=fixture([]);
 const meta=cls.docs.get('feats:owner');meta.type='class';cls.rules[0].record.type='class';
 cls.rules[0].record.system.items={feature:{uuid:grant.uuid,level:1}};
 const report=compileArchive(cls);
 assert.equal(report.grantReview[0].status,'blocked');
 assert.ok(report.grantReview[0].issues.some(x=>x.code==='progression-contract-requires-source-path'));
 assert.equal(report.grantReview[0].edges.length,0);
});

test('potential same-parent duplicate grants are not emitted as compatible handoff',()=>{
 const a=fixture([grant,{key:'ChoiceSet',flag:'selection',choices:[grant.uuid]},
 {key:'GrantItem',uuid:'{item|flags.system.rulesSelections.selection}'}]);
 a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],['feats:target','b'.repeat(64)]]);
 const r=compileArchive(a),entry=r.grantReview[0];
 assert.equal(entry.status,'blocked');
 assert.ok(entry.issues.some(x=>x.code==='possible-duplicate-grant-target'));
});

test('grant draft delta publishes newly referenced and removed terminal target entries',()=>{
 const stamped=rules=>{
  const a=fixture(rules);
  a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],['feats:target','b'.repeat(64)]]);
  return compileArchive(a);
 };
 const before=stamped([flat]),after=stamped([flat,grant]);
 assert.equal(before.grantReview.length,0);
 assert.equal(after.summary.grantReviewDetails.compatibleDocumentsWithOperations,1);
 assert.equal(after.summary.grantReviewDetails.compatibleTerminalDocuments,1);
 assert.deepEqual(compilerDelta(before,after).affected,['feats:owner','feats:target']);
 assert.equal(compilerDelta(before,after).grantReview.length,2);
 assert.deepEqual(compilerDelta(after,before).removedGrantReview,['feats:owner','feats:target']);
 assert.deepEqual(compilerDelta(after,before).affected,['feats:owner','feats:target']);
});

test('derived handoff preserves complete rule census and exact choice paths without ownership',()=>{
 const a=fixture([
  {key:'ChoiceSet',flag:'rank',choices:[{value:'system.saves.fortitude.rank',label:'Fortitude'},'system.perception.rank']},
  {key:'ActiveEffectLike',path:'{item|flags.system.rulesSelections.rank}',mode:'upgrade',value:'ternary(gte(@actor.level,17),3,2)',phase:'applyAEs',priority:40},
  {key:'ActiveEffectLike',path:'system.attributes.dying.max',mode:'add',value:1},
  flat,{...flat,ignored:true}
 ]);
 const report=compileArchive(a),doc=report.documents[0],entry=report.derivedReview[0],row=report.occurrences[1];
 assert.equal(entry.status,'derived-shape-review');
 assert.equal(entry.inventoryComplete,false);
 assert.equal(entry.inventory.length,5);
 assert.deepEqual(entry.siblingIds,[doc.id+'/rule:3']);
 assert.deepEqual(entry.disabledIds,[doc.id+'/rule:4']);
 assert.deepEqual(entry.choices[0].alternatives,['system.saves.fortitude.rank','system.perception.rank']);
 assert.deepEqual(entry.candidates[0].slots,['rank:fortitude','rank:perception']);
 assert.ok(derivedSlotEntries().some(([p,s])=>p==='system.attributes.dying.recoveryDC'&&s==='dying:recovery-base'));
 const binding={sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,phase:'applyAEs',priority:40,order:1,
  options:new Map(),contextualFacts:new Map([['@actor.level','level']])};
 const out=buildDerivedHandoff(doc,row,entry,binding);
 assert.equal(out.status,'native-derived-shape-review');
 assert.deepEqual(out.binding.path,{choiceOccurrenceId:doc.id+'/rule:0',injectedPath:row.raw.path});
 assert.deepEqual(out.binding.value,{op:'ternary',test:{operator:'gte',args:[{fact:'level'},{constant:17}]},args:[{constant:3},{constant:2}]});
 assert.equal(out.binding.mode,'upgrade');
 assert.equal(Object.hasOwn(out,'ownership'),false);
 assert.equal(Object.hasOwn(out,'evidence'),false);
 assert.equal(buildDerivedHandoff(doc,row,entry,{...binding,priority:50}).code,'explicit-reviewed-phase-order-required');
 assert.equal(buildDerivedHandoff(doc,row,entry,{...binding,contextualFacts:new Map()}).code,'unmapped-contextual-reference');
 assert.equal(buildDerivedHandoff(doc,row,entry,{...binding,rawFingerprint:'stale'}).code,'stale-derived-binding');
 assert.equal(report.summary.executable,0);
});
test('derived candidates reject invalid rank, wrong phase, unsupported paths, and ambiguous choices',()=>{
 const r=compileArchive(fixture([
  {key:'ActiveEffectLike',path:'system.skills.acrobatics.rank',mode:'add',value:1},
  {key:'ActiveEffectLike',path:'system.skills.acrobatics.rank',mode:'upgrade',value:5},
  {key:'ActiveEffectLike',path:'system.attributes.dying.max',mode:'add',value:1,phase:'beforeDerived'},
  {key:'ActiveEffectLike',path:'system.attributes.hp.negativeHealing',mode:'override',value:true},
  {key:'ChoiceSet',flag:'rank',choices:['system.saves.fortitude.rank']},
  {key:'ChoiceSet',flag:'rank',choices:['system.perception.rank']},
  {key:'ActiveEffectLike',path:'{item|flags.system.rulesSelections.rank}',mode:'upgrade',value:2},
  {key:'ActiveEffectLike',path:'system.attributes.dying.recoveryDC',mode:'subtract',value:1}
 ]));
 const entry=r.derivedReview[0];
 assert.equal(entry.status,'partial-derived-review');
 assert.equal(entry.candidates.length,1);
 assert.deepEqual(entry.issues.map(x=>x.code),['unsupported-derived-mode','unsupported-derived-operand','unsupported-derived-phase-or-priority','unsupported-derived-path','unsupported-derived-path']);
 assert.equal(entry.choices.length,0);
 assert.equal(r.summary.executable,0);
 const empty=compileArchive(fixture([flat]));
 assert.deepEqual(compilerDelta(r,empty).removedDerivedReview,['feats:owner']);
});

test('grant closure enumerates all possible target branches and fails closed for cycles and nested choices',()=>{
 const fp='a'.repeat(64),rev='r';
 const entry=(id,edges=[],choices=[],siblings=[])=>({id,revision:rev,fingerprint:fp,status:'grant-shape-review',edges,choices,siblingIds:siblings,otherDependencyIds:[]});
 const target=id=>({documentId:id,fingerprint:fp,referenceId:'ref:'+id,identity:'exact-id'});
 const a=entry('a',[{occurrenceId:'a/rule:1',target:{choiceOccurrenceId:'a/rule:0'}}],[{occurrenceId:'a/rule:0',alternatives:[{target:target('b')},{target:target('c')}]}]);
 const b=entry('b',[{occurrenceId:'b/rule:0',target:target('d')}]);
 const c=entry('c',[{occurrenceId:'c/rule:0',target:target('d')}]);
 const d=entry('d',[],[],['d/rule:0']);
 const p=buildGrantClosureIndex([a,b,c,d]).find(x=>x.id==='a');
 assert.equal(p.status,'closed-grant-shape-review');
 assert.deepEqual(p.documentIds,['a','b','c','d']);
 assert.deepEqual(p.siblingIds,['d/rule:0']);
 assert.equal(p.inventoryComplete,false);
 assert.equal(p.levelPoliciesRequired,true);
 assert.equal(p.choiceDecisionsRequired,true);
 const nested=buildGrantClosureIndex([a,b,{...c,choices:[{occurrenceId:'c/rule:1',alternatives:[{value:1}]}]},d]).find(x=>x.id==='a');
 assert.ok(nested.issues.some(i=>i.code==='nested-choice-unsupported'));
 const cycle=buildGrantClosureIndex([a,b,c,{...d,edges:[{occurrenceId:'d/rule:1',target:target('a')}]}]).find(x=>x.id==='a');
 assert.ok(cycle.issues.some(i=>i.code==='potential-grant-cycle'));
 const stale=buildGrantClosureIndex([a,b,c,{...d,fingerprint:'b'.repeat(64)}]).find(x=>x.id==='a');
 assert.ok(stale.issues.some(i=>i.code==='stale-or-missing-grant-target'));
 const missing=buildGrantClosureIndex([a,b,c]).find(x=>x.id==='a');
 assert.equal(missing.status,'blocked');
 assert.ok(missing.issues.some(i=>i.code==='missing-grant-review-target'));
});
test('contextual reference lexical ambiguity is fail-closed',()=>{
 assert.equal(parseContextualNumber('@actor.level-1').code,'ambiguous-reference-hyphen');
 assert.deepEqual(bindContextualNumber('@actor.level - 1',new Map([['@actor.level','level']])).expression,{op:'subtract',args:[{fact:'level'},{constant:1}]});
});

test('class source review retains starting ranks, exact progression paths, and unverified feature evidence',()=>{
 const a=fixture([]);
 const doc=a.docs.get('feats:owner'),record=a.rules[0].record;
 doc.type='class';record.type='class';
 Object.assign(record.system,{
  hp:8,perception:1,savingThrows:{fortitude:1,reflex:2,will:1},
  attacks:{unarmed:1,simple:1,martial:1,advanced:0,other:{name:'',rank:0}},
  defenses:{unarmored:1,light:1,medium:0,heavy:0},
  ancestryFeatLevels:{value:[1,5,9,13,17]},classFeatLevels:{value:[1,2,4,6]},
  items:{feature:{uuid:grant.uuid,level:3,name:'Feature'},later:{uuid:grant.uuid,level:9,name:'Feature'}}
 });
 a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],['feats:target','b'.repeat(64)]]);
 const p=collectProgressionSource(record);
 a.progressionSources=new Map([[doc.id,p]]);
 const r=compileArchive(a),entry=r.progressionReview[0];
 assert.equal(entry.status,'progression-shape-review');
 assert.equal(entry.classBase.status,'structured-base-review');
 assert.equal(entry.classBase.hpPerLevel,8);
 assert.deepEqual(entry.classBase.ranks,{perception:1,fortitude:1,reflex:2,will:1});
 assert.equal(entry.classBase.rankEncoding,'foundry-0-to-4');
 assert.deepEqual(entry.classBase.schedules.classFeatLevels,[1,2,4,6]);
 assert.equal(entry.progression[0].referenceId,doc.id+'/progression:feature');
 assert.deepEqual(entry.progression[0].sourcePath,['system','items','feature']);
 assert.equal(entry.progression[0].level,3);
 assert.equal(entry.progression[0].target.fingerprint,r.documents[1].sourceFingerprint);
 assert.equal(entry.progression[0].targetReview.evidence,'no-active-rule-elements');
 assert.equal(entry.inventoryComplete,false);
 assert.deepEqual(r.summary.progressionReviewCounts.class,{documents:1,shapeCompatible:1,baseShapeCompatible:1,edges:2,edgeShapeCompatible:2,lowEdges:1,lowEdgeShapeCompatible:1,lowTargetsWithoutActiveRules:1});
 assert.equal(r.summary.executable,0);
 const altered=structuredClone(r.dependencies);altered[0].identity.evidence.targetFingerprint='c'.repeat(64);
 const bad=buildProgressionReviewIndex(r.documents,r.occurrences,altered,a.progressionSources,r.grantReview,r.derivedReview)[0];
 assert.equal(bad.status,'blocked');
 assert.ok(bad.progression[0].issues.includes('unresolved-progression-target'));
 record.system.savingThrows.reflex=6;
 record.system.items.feature.level=4;
 a.progressionSources.set(doc.id,collectProgressionSource(record));
 const after=compileArchive(a);
 assert.equal(after.progressionReview[0].classBase.status,'blocked');
 assert.deepEqual(compilerDelta(r,after).progressionReview.map(x=>x.id),[doc.id]);
});
test('unresolved or malformed progression does not produce native grant authority',()=>{
 const a=fixture([]);
 const doc=a.docs.get('feats:owner'),record=a.rules[0].record;
 doc.type='ancestry';record.type='ancestry';
 record.system.items={bad:{uuid:'Compendium.pf2e.feats-srd.Item.Target',level:'3',unknown:true}};
 a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],['feats:target','b'.repeat(64)]]);
 const r=compileArchive(a),entry=r.progressionReview[0];
 assert.equal(entry.status,'blocked');
 assert.equal(entry.progression[0].target,null);
 assert.equal(entry.progression[0].level,null);
 assert.ok(entry.progression[0].issues.includes('invalid-progression-entry'));
 assert.ok(entry.progression[0].issues.includes('unhandled-progression-fields'));
 assert.equal(entry.inventoryComplete,false);
 assert.equal(r.summary.runtimeBound,0);
 assert.deepEqual(compilerDelta(r,compileArchive(fixture([]))).removedProgressionReview,[doc.id]);
});

test('typed item handoff requires explicit physical target and mapping without ownership',()=>{
 const report=compileArchive(fixture([
  {key:'ItemAlteration',itemType:'armor',property:'check-penalty',mode:'add',value:1,priority:20},
  {key:'ItemAlteration',itemType:'weapon',property:'runes-potency',mode:'upgrade',value:4},
  {key:'ItemAlteration',itemType:'shield',property:'dex-cap',mode:'upgrade',value:2},
  {key:'ItemAlteration',itemType:'weapon',property:'runes-striking',mode:'upgrade',value:1},
  {key:'ItemAlteration',itemType:'armor',property:'speed-penalty',mode:'add',value:5,itemId:'unknown'},
  flat
 ]));
 const doc=report.documents[0],row=report.occurrences[0],entry=report.itemReview[0];
 assert.equal(entry.status,'partial-item-review');
 assert.equal(entry.candidates.length,1);
 assert.equal(entry.inventoryComplete,false);
 const b={sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,sourceProperty:'check-penalty',
  nativeProperty:'check-penalty',target:{ownerId:'owner',itemId:'armor-1',type:'armor'},priority:20,order:0,options:new Map()};
 const draft=buildItemHandoff(doc,row,entry,b);
 assert.equal(draft.status,'native-item-shape-review');
 assert.deepEqual(draft.target,b.target);
 assert.equal(draft.value,1);
 assert.equal(Object.hasOwn(draft,'ownership'),false);
 assert.equal(Object.hasOwn(draft,'stamp'),false);
 assert.equal(buildItemHandoff(doc,row,entry,{...b,target:{...b.target,type:'weapon'}}).code,'explicit-item-property-and-instance-required');
 assert.equal(buildItemHandoff(doc,row,entry,{...b,priority:10}).code,'explicit-reviewed-item-order-required');
 assert.equal(buildItemHandoff(doc,row,entry,{...b,nativeProperty:'speed-penalty'}).code,'explicit-item-property-and-instance-required');
 assert.equal(buildItemHandoff(doc,row,entry,{...b,rawFingerprint:'stale'}).code,'stale-item-binding');
 assert.equal(report.summary.executable,0);
 assert.deepEqual(compilerDelta(report,compileArchive(fixture([flat]))).removedItemReview,[doc.id]);
});
test('exact published Runic Weapon shape requires separate rank and application review',()=>{
 const value='ternary(gte(@item.level,9),3,ternary(gte(@item.level,6),2,1))';
 const rules=[{choices:{ownedItems:true,types:['weapon']},flag:'weapon',key:'ChoiceSet',prompt:'PF2E.SpecificRule.Prompt.Weapon'},
  ...['runes-potency','runes-striking'].map(property=>({fromEquipment:false,itemId:'{item|flags.system.rulesSelections.weapon}',key:'ItemAlteration',mode:'upgrade',property,value}))];
 const a=fixture(rules),{meta,record}=a.rules[0],id='spell-effects:GnWkI3T3LYRlm3X8';
 a.docs.delete(meta.id);
 Object.assign(meta,{id,sourceId:'GnWkI3T3LYRlm3X8',pack:'spell-effects',type:'effect',name:'Spell Effect: Runic Weapon'});
 Object.assign(record,meta);
 a.docs.set(id,meta);a.manifest.revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
 a.documentFingerprints=new Map([[id,'a'.repeat(64)]]);
 const r=compileArchive(a),doc=r.documents.find(d=>d.id===id),entry=r.itemReview[0],rows=r.occurrences;
 assert.equal(entry.status,'runic-root-shape-review');
 const b={sourceFingerprint:doc.sourceFingerprint,choiceRawFingerprint:rows[0].rawFingerprint,
  contextualFacts:new Map([['@item.level','effect:rank']]),orders:new Map(rows.slice(1).map((r,i)=>[r.id,{rawFingerprint:r.rawFingerprint,priority:40,order:i}]))};
 const handoff=buildRunicHandoff(doc,rows,entry,b);
 assert.equal(handoff.status,'native-runic-root-shape-review');
 assert.equal(handoff.draft.rows[1].property,'runes-striking');
 assert.deepEqual(handoff.draft.rows[0].value.test.args,[{fact:'effect:rank'},{constant:9}]);
 assert.equal(Object.hasOwn(handoff.draft,'reviewId'),false);
 assert.equal(handoff.inventoryComplete,false);
 assert.equal(buildRunicHandoff(doc,rows,entry,{...b,contextualFacts:new Map([['@item.level','actor-level']])}).code,'explicit-runic-rank-and-order-required');
 assert.equal(buildRunicHandoff(doc,rows,entry,{...b,choiceRawFingerprint:'stale'}).code,'stale-runic-choice');
 assert.equal(r.summary.runtimeBound,0);
 const changed=structuredClone(rows);changed[1].raw.value=2;
 assert.equal(buildRunicHandoff(doc,changed,entry,b).code,'stale-or-unsupported-runic-root');
});
test('suppression handoff preserves exact non-rule paths and terminal inventory, rejects unmatched references',()=>{
 const a=fixture([flat]);
 const record=a.rules[0].record;record.system.subfeatures={suppressedFeatures:[grant.uuid]};
 a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],['feats:target','b'.repeat(64)]]);
 const r=compileArchive(a),doc=r.documents[0],entry=r.suppressionReview[0];
 assert.equal(entry.status,'suppression-shape-review');
 assert.equal(entry.relationships.length,1);
 assert.equal(entry.relationships[0].relationshipId,'feats:owner/relationship:["system","subfeatures","suppressedFeatures",0]');
 assert.equal(entry.relationships[0].target.referenceId,entry.relationships[0].relationshipId);
 assert.equal(entry.relationships[0].target.fingerprint,r.documents[1].sourceFingerprint);
 assert.deepEqual(r.suppressionReview[1].relationships,[]);
 const out=buildSuppressionHandoff(doc,entry,{sourceFingerprint:doc.sourceFingerprint});
 assert.equal(out.status,'native-suppression-shape-review');
 assert.equal(Object.hasOwn(out.draft,'reviewId'),false);
 assert.equal(out.inventoryComplete,false);
 const bad=buildSuppressionReviewIndex(r.documents,r.dependencies,new Map([[doc.id,{value:[grant.uuid,grant.uuid]}]]));
 assert.equal(bad[0].status,'blocked');
 assert.ok(bad[0].issues.some(x=>x.code==='unresolved-suppression-target'));
 assert.equal(buildSuppressionHandoff(doc,bad[0],{sourceFingerprint:doc.sourceFingerprint}).status,'blocked');
 assert.equal(r.summary.executable,0);
});

test('suppression source scope stays distinct from pinned identity and empty inventory',()=>{
 const a=fixture([flat]);
 const {record,meta}=a.rules[0];
 record.system.subfeatures={suppressedFeatures:[grant.uuid]};
 a.docs.delete(meta.id);Object.assign(meta,{id:'class-features:owner',pack:'class-features'});Object.assign(record,meta);a.docs.set(meta.id,meta);
 a.documentFingerprints=new Map([[meta.id,'a'.repeat(64)],['feats:target','b'.repeat(64)]]);
 const r=compileArchive(a),entry=r.suppressionReview.find(d=>d.id===meta.id);
 assert.equal(entry.status,'blocked');
 assert.equal(entry.relationships.length,0);
 assert.ok(entry.issues.some(x=>x.code==='unsupported-suppression-source-scope'));
 assert.equal(r.summary.suppressionReviewEdges,0);
});
