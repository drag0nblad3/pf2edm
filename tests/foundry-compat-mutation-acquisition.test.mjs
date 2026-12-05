import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,flat,grant,revision} from './foundry-capability-inventory.test.mjs';
import {compileArchive} from '../scripts/foundry-unified-compiler.mjs';
import {buildOwnedWeaponChoiceDraft} from '../scripts/foundry-choice-query-review.mjs';
import {inspectEphemeralTarget} from '../scripts/foundry-lifecycle-review.mjs';
import {buildPreparationHandoff} from '../scripts/foundry-preparation-handoff.mjs';
import {buildDerivedHandoff} from '../scripts/foundry-derived-handoff.mjs';
import {buildItemHandoff} from '../scripts/foundry-item-handoff.mjs';
import {buildGrantHandoff,buildGrantClosureIndex} from '../scripts/foundry-grant-handoff.mjs';
test('D rank and HP slots preserve source phase and unconverted rank operand',()=>{
 const r=compileArchive(fixture([
  {key:'ActiveEffectLike',path:'system.proficiencies.attacks.martial.rank',mode:'upgrade',value:2,phase:'beforeDerived'},
  {key:'ActiveEffectLike',path:'system.proficiencies.defenses.light.rank',mode:'override',value:1},
  {key:'ActiveEffectLike',path:'system.attributes.hp.recoveryMultiplier',mode:'remove',value:1},
  {key:'ActiveEffectLike',path:'system.attributes.hp.recoveryMultiplier',mode:'add',value:1,phase:'beforeDerived'}
 ]));
 const e=r.derivedReview[0],doc=r.documents.find(d=>d.id===e.id),row=r.occurrences[0];
 assert.equal(e.candidates.length,3);assert.equal(e.issues[0].code,'unsupported-derived-phase-or-priority');
 assert.deepEqual(e.candidates.map(c=>c.slots[0]),['rank:attack:martial','rank:defense:light','hp:recovery-multiplier']);
 const binding={sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,phase:'beforeDerived',priority:40,order:0,options:new Map()};
 const out=buildDerivedHandoff(doc,row,e,binding);
 assert.equal(out.status,'native-derived-shape-review');assert.equal(out.binding.value,2);
 assert.equal(buildDerivedHandoff(doc,row,e,{...binding,phase:'applyAEs'}).code,'explicit-reviewed-phase-order-required');
 assert.equal(r.summary.executable,0);
});
test('D item operands preserve explicit die steps and reject unsupported selection',()=>{
 const rules=[
  {key:'ItemAlteration',property:'damage-dice-faces',itemType:'weapon',mode:'upgrade',value:null},
  {key:'ItemAlteration',property:'damage-dice-faces',itemType:'weapon',mode:'override',value:8},
  {key:'ItemAlteration',property:'range-increment',itemType:'weapon',mode:'multiply',value:2},
  {key:'ItemAlteration',property:'strength',itemType:'armor',mode:'remove',value:1},
  {key:'ItemAlteration',property:'damage-dice-faces',itemType:'weapon',mode:'upgrade',value:8},
  {key:'ItemAlteration',property:'strength',itemType:'armor',mode:'add',value:0},
  {key:'ItemAlteration',property:'range-increment',itemType:'weapon',mode:'add',value:5,itemId:'unknown'}
 ];
 const r=compileArchive(fixture(rules)),e=r.itemReview[0],doc=r.documents.find(d=>d.id===e.id),row=r.occurrences[0];
 assert.equal(e.candidates.length,4);assert.equal(e.issues.length,3);
 const b={sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,sourceProperty:'damage-dice-faces',nativeProperty:'damage-dice-faces',target:{ownerId:'owner',itemId:'weapon-1',type:'weapon'},priority:40,order:0,options:new Map()};
 const out=buildItemHandoff(doc,row,e,b);assert.equal(out.status,'native-item-shape-review');assert.equal(out.value,null);
 assert.equal(r.summary.verified,0);
});

test('conditional acquisition draft requires exact predicate mappings and reevaluating grant lifecycle',()=>{
 const rules=[
  {...grant,reevaluateOnUpdate:true,predicate:['eligible'],allowDuplicate:false},
  {key:'ChoiceSet',flag:'option',allowNoSelection:true,predicate:['eligible'],choices:[{value:'one',label:'One',predicate:['available']},{value:'two',label:'Two'}]}
 ];
 const a=fixture(rules);
 a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],['feats:target','b'.repeat(64)]]);
 const r=compileArchive(a),entry=r.grantReview[0],doc=r.documents.find(d=>d.id===entry.id);
 assert.equal(entry.status,'grant-shape-review',JSON.stringify(entry.issues));
 assert.deepEqual(entry.edges[0].predicateSource,['eligible']);
 assert.deepEqual(entry.choices[0].alternatives[0].predicateSource,['available']);
 assert.equal(entry.choices[0].allowNoSelection,true);
 const b={sourceFingerprint:doc.sourceFingerprint,edgePolicies:new Map(entry.edges.map(e=>[e.occurrenceId,{rawFingerprint:e.rawFingerprint,lifecycle:'derived-cascade-no-duplicates',minLevel:1}]))};
 assert.equal(buildGrantHandoff(doc,entry,b).code,'explicit-acquisition-predicate-mapping-required');
 assert.equal(buildGrantHandoff(doc,entry,{...b,options:new Map([['eligible','native:eligible']])}).code,'unmapped-option');
 const out=buildGrantHandoff(doc,entry,{...b,options:new Map([['eligible','native:eligible'],['available','native:available']])});
 assert.equal(out.status,'native-grant-shape-review');
 assert.deepEqual(out.draft.edges[0].predicate,{all:[{option:'native:eligible'}]});
 assert.deepEqual(out.draft.choices[0].alternatives[0].predicate,{all:[{option:'native:available'}]});
 assert.equal(Object.hasOwn(out.draft.edges[0],'predicateSource'),false);
 assert.equal(out.inventoryComplete,false);assert.equal(r.summary.executable,0);
 for(const raw of [{...rules[0],reevaluateOnUpdate:false},{...rules[0],predicate:[]},{...rules[0],allowDuplicate:true},{...rules[0],inMemoryOnly:true}]){
  const bad=fixture([raw]);bad.documentFingerprints=a.documentFingerprints;
  assert.equal(compileArchive(bad).grantReview[0].status,'blocked');
 }
});

test('literal grant preselections match exact target choices and remain inactive review drafts',()=>{
 const make=preselectChoices=>{
  const a=fixture([{...grant,allowDuplicate:false,preselectChoices}]);
  const meta=a.docs.get('feats:target');
  a.rules.push({meta,record:{...meta,system:{rules:[{key:'ChoiceSet',flag:'training',choices:['one','two']}]}}});
  a.manifest.totals.ruleElements=2;
  a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],['feats:target','b'.repeat(64)]]);
  return compileArchive(a);
 };
 const r=make({training:'one'}),entry=r.grantReview.find(e=>e.id==='feats:owner'),doc=r.documents.find(d=>d.id===entry.id);
 assert.equal(entry.status,'grant-shape-review',JSON.stringify(entry.issues));
 assert.deepEqual(entry.edges[0].preselectChoices,[{flag:'training',value:'one'}]);
 assert.equal(r.grantClosure.find(e=>e.id===entry.id).status,'closed-grant-shape-review');
 const b={sourceFingerprint:doc.sourceFingerprint,edgePolicies:new Map(entry.edges.map(e=>[e.occurrenceId,{rawFingerprint:e.rawFingerprint,lifecycle:'derived-cascade-no-duplicates',minLevel:1}]))};
 const out=buildGrantHandoff(doc,entry,b);assert.equal(out.status,'native-grant-shape-review');
 assert.deepEqual(out.draft.edges[0].preselectChoices,[{flag:'training',value:'one'}]);assert.equal(out.inventoryComplete,false);
 assert.equal(r.summary.runtimeBound,0);
 for(const preset of [{training:'unknown'},{other:'one'},{training:'{actor|flags.x}'},{training:grant.uuid}]){
  assert.equal(make(preset).grantReview.find(e=>e.id==='feats:owner').status,'blocked');
 }
 assert.equal(make({}).grantClosure.find(e=>e.id==='feats:owner').status,'blocked');
});
test('shared grant paths require identical nested preselections',()=>{
 const fp='a'.repeat(64),revision='r',target=id=>({documentId:id,fingerprint:fp,referenceId:'ref:'+id,identity:'exact-id'});
 const entry=(id,edges=[],choices=[])=>({id,revision,fingerprint:fp,status:'grant-shape-review',edges,choices,siblingIds:[],otherDependencyIds:[]});
 const edge=(id,to,preset)=>({occurrenceId:id+'/rule:0',target:target(to),...(preset?{preselectChoices:[{flag:'training',value:preset}]}:{})});
 const a=entry('a',[edge('a','b'),{...edge('a','c'),occurrenceId:'a/rule:1'}]),b=entry('b',[edge('b','d','one')]),c=entry('c',[edge('c','d','two')]);
 const d=entry('d',[],[{occurrenceId:'d/rule:0',flag:'training',alternatives:[{value:'one'},{value:'two'}]}]);
 assert.ok(buildGrantClosureIndex([a,b,c,d]).find(e=>e.id==='a').issues.some(i=>i.code==='conflicting-nested-preselection'));
 assert.equal(buildGrantClosureIndex([a,b,entry('c',[edge('c','d','one')]),d]).find(e=>e.id==='a').status,'closed-grant-shape-review');
});
test('C intrinsic source kinds extend review without granting physical ownership',()=>{
 for(const [pack,type,kind] of [['ancestries','ancestry','ancestry'],['heritages','heritage','ancestry'],['actions','action','basic']]){
  const a=fixture([{...grant,allowDuplicate:false}]),{meta,record}=a.rules[0],old=meta.id;
  a.docs.delete(old);Object.assign(meta,{id:pack+':owner',pack,type});Object.assign(record,meta);a.docs.set(meta.id,meta);
  a.documentFingerprints=new Map([[meta.id,'a'.repeat(64)],['feats:target','b'.repeat(64)]]);
  const r=compileArchive(a),entry=r.grantReview.find(e=>e.id===meta.id),doc=r.documents.find(d=>d.id===meta.id);
  assert.equal(entry.status,'grant-shape-review',JSON.stringify(entry.issues));
  const out=buildGrantHandoff(doc,entry,{sourceFingerprint:doc.sourceFingerprint,edgePolicies:new Map(entry.edges.map(e=>[e.occurrenceId,{rawFingerprint:e.rawFingerprint,lifecycle:'derived-cascade-no-duplicates',minLevel:1}]))});
  assert.equal(out.draft.source.kind,kind);assert.equal(out.inventoryComplete,false);
 }
});

test('D preparation and martial candidate shapes require distinct fact scopes and owner evidence',()=>{
 const r=compileArchive(fixture([
  {key:'BaseSpeed',selector:'land',value:0,force:true},
  {key:'BaseSpeed',selector:'fly',value:'@actor.level * 5'},
  {key:'Sense',selector:'darkvision'},
  {key:'Sense',selector:'scent',acuity:'imprecise',range:30},
  {key:'CreatureSize',value:'lg',maximumSize:'huge',reach:{upgrade:10},resizeEquipment:false},
  {key:'DexterityModifierCap',value:2},
  {key:'MartialProficiency',slug:'specific-weapon',definition:['item:group:sword'],predicate:['trained'],sameAs:'martial',maxRank:'expert'}
 ]));
 const d=r.documents.find(d=>d.id==='feats:owner');
 assert.ok(r.occurrences.every(row=>row.reviewOperation.status==='lowered-review'),JSON.stringify(r.occurrences.map(x=>x.reviewOperation?.issues)));
 const bind=(i,extra={})=>buildPreparationHandoff(d,r.occurrences[i],{sourceFingerprint:d.sourceFingerprint,rawFingerprint:r.occurrences[i].rawFingerprint,phase:i===6?'applyAEs':'beforeDerived',priority:10,order:i,options:new Map([['trained','native:trained']]),...extra});
 assert.equal(bind(0).contribution.value,0);
 assert.equal(bind(0).contribution.force,true);
 assert.equal(bind(1,{contextualFacts:new Map([['@actor.level','self:level']])}).status,'native-preparation-shape-review');
 assert.equal(bind(1,{contextualFacts:new Map([['@actor.level','target:level']])}).code,'unmapped-static-speed-fact');
 assert.equal(bind(2).contribution.range,null);
 assert.equal(bind(2).contribution.acuity,'precise');
 assert.equal(bind(3).contribution.range,30);
 assert.equal(bind(4).code,'explicit-source-polymorph-provenance-required');
 assert.equal(bind(4,{polymorph:false}).contribution.value,'Large');
 assert.equal(bind(5).contribution.value,2);
 assert.equal(bind(6).code,'explicit-item-definition-domain-required');
 const out=bind(6,{definitionOptions:new Map([['item:group:sword','weapon:group:sword']])});
 assert.equal(out.contribution.maxRank,4);
 assert.deepEqual(out.contribution.definition,{all:[{option:'weapon:group:sword'}]});
 assert.deepEqual(out.contribution.predicate,{all:[{option:'native:trained'}]});
 assert.equal(Object.hasOwn(out,'stamp'),false);assert.equal(r.summary.executable,0);
});
test('preparation review rejects unknown siblings, dynamic speed, resize, invalid ranks and ambiguous reach',()=>{
 const r=compileArchive(fixture([
  {key:'BaseSpeed',selector:'fly',value:'@actor.system.attributes.speed.total'},
  {key:'BaseSpeed',selector:'land',value:30,unexpected:true},
  {key:'Sense',selector:'scent',range:30},
  {key:'CreatureSize',value:'lg',resizeEquipment:true},
  {key:'CreatureSize',value:1,reach:{add:5,upgrade:10}},
  {key:'DexterityModifierCap',value:101},
  {key:'MartialProficiency',slug:'martial',definition:[],value:1},
  {key:'MartialProficiency',slug:'test',definition:['known'],sameAs:'light'},
  {key:'MartialProficiency',slug:'test',definition:[{not:{bad:1}}]}
 ]));
 assert.ok(r.occurrences.every(row=>row.reviewOperation.status==='blocked'),JSON.stringify(r.occurrences.map(x=>x.reviewOperation)));
});

test('bounded lifecycle and simple defense candidates preserve event and source value distinctions',()=>{
 const r=compileArchive(fixture([
  {key:'TempHP',value:5,events:{onCreate:false,onTurnStart:true}},
  {key:'TempHP',value:4},
  {key:'FastHealing',value:3},
  {key:'LoseHitPoints',value:-4},
  {key:'SpecialResource',slug:'focus-example',max:3,value:null,renew:false},
  {key:'Resistance',type:['fire','cold'],value:5},
  {key:'Weakness',type:'fire',value:2},
  {key:'Immunity',type:'cold'}
 ]));
 assert.ok(r.occurrences.every(row=>row.reviewOperation.status==='lowered-review'),JSON.stringify(r.occurrences.map(x=>x.reviewOperation?.issues)));
 const c=r.occurrences.map(x=>x.reviewOperation.operation.lifecycle);
 assert.deepEqual(c[0].eventCandidates,['turn-start']);assert.deepEqual(c[1].eventCandidates,['on-create']);assert.equal(c[1].sourceEvents,null);
 assert.equal(c[2].familyIdentity,'review-required');assert.equal(c[3].absolute,true);
 assert.equal(c[4].sourceValue,null);assert.equal(c[4].renew,false);
 assert.deepEqual(c[5].types,['fire','cold']);assert.equal(c[5].typeMappingRequired,true);assert.equal(r.summary.verified,0);
 const bad=compileArchive(fixture([
  {key:'TempHP',value:5,events:{turnStart:true}},
  {key:'FastHealing',value:5,type:'regeneration',deactivatedBy:['fire']},
  {key:'FastHealing',value:'1d6'},
  {key:'LoseHitPoints',value:5,recoverable:false},
  {key:'LoseHitPoints',value:5,reevaluateOnUpdate:true},
  {key:'SpecialResource',slug:'resource',max:2,value:3},
  {key:'SpecialResource',slug:'resource',max:2,itemUUID:grant.uuid},
  {key:'Resistance',type:'fire',value:5,exceptions:['magical']},
  {key:'Weakness',type:'custom',value:5,definition:['test'],applyOnce:true},
  {key:'Immunity',type:'cold',mode:'remove'}
 ]));
 assert.ok(bad.occurrences.every(row=>row.reviewOperation.status==='blocked'));
 assert.ok(bad.dependencies.some(e=>e.kind==='resource-item'&&e.path[0]==='itemUUID'));
});
test('ephemeral effects need exact contextual target type and complete synchronous rule inventory',()=>{
 const a=fixture([{key:'EphemeralEffect',uuid:'Compendium.pf2e.spell-effects.Item.target',selectors:['attack-roll'],affects:'origin'}]);
 const target=a.docs.get('feats:target');a.docs.delete(target.id);Object.assign(target,{id:'spell-effects:target',pack:'spell-effects',type:'effect'});a.docs.set(target.id,target);
 a.collections.set('pf2e.spell-effects','spell-effects');a.rules.push({meta:target,record:{...target,system:{rules:[flat]}}});a.manifest.totals.ruleElements=2;
 a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],[target.id,'b'.repeat(64)]]);
 const r=compileArchive(a),row=r.occurrences.find(x=>x.key==='EphemeralEffect'),source=r.documents.find(d=>d.id===row.sourceId),dest=r.documents.find(d=>d.id===target.id),edge=r.dependencies.find(e=>e.kind==='ephemeral-effect'),members=r.occurrences.filter(x=>x.sourceId===dest.id);
 assert.equal(row.reviewOperation.status,'lowered-review',JSON.stringify(row.reviewOperation));
 assert.equal(row.reviewOperation.operation.lifecycle.affects,'origin');
 const packet=inspectEphemeralTarget(row,source,dest,members,edge);assert.equal(packet.status,'ephemeral-target-shape-review');assert.equal(packet.inventoryComplete,false);
 assert.equal(inspectEphemeralTarget(row,source,dest,[],edge).code,'ephemeral-target-inventory');
 assert.equal(inspectEphemeralTarget(row,source,{...dest,type:'feat'},members,edge).code,'ephemeral-source-target-identity');
 assert.equal(inspectEphemeralTarget(row,source,dest,[{...members[0],key:'GrantItem'}],edge).code,'ephemeral-target-rule-or-dependency-unsupported');
 assert.equal(r.summary.executable,0);
});

test('owned weapon and bounded feat query filters remain review-only',()=>{
 const raw={key:'ChoiceSet',flag:'weapon',choices:{ownedItems:true,types:['weapon'],predicate:['item:category:martial',{or:['item:trait:agile','item:trait:finesse']},{not:'item:trait:unarmed'}]},predicate:['eligible']};
 const feat={key:'ChoiceSet',flag:'feat',choices:{itemType:'feat',pack:'pf2e.feats-srd',filter:['item:category:skill','item:trait:general',{lte:['item:level','self:level']},{gte:['item:level',1]}]}};
 const r=compileArchive(fixture([raw,feat])),row=r.occurrences[0],d=r.documents.find(d=>d.id===row.sourceId);
 assert.equal(row.reviewOperation.status,'lowered-review',JSON.stringify(row.reviewOperation));
 assert.deepEqual(row.reviewOperation.operation.choiceQuery.filter,{kind:'owned-weapon-cohort',categories:['martial'],anyTraits:['agile','finesse'],excludedTraits:['unarmed']});
 assert.deepEqual(r.occurrences[1].reviewOperation.operation.choiceQuery.filter,{kind:'reviewed-feat-cohort',categories:['skill'],allTraits:['general'],maxLevel:'actor-level',minLevel:1});
 assert.ok(r.occurrences[1].reviewOperation.capabilityNeeds.includes('maximum-feat-takability'));
 assert.equal(r.grantReview[0].status,'blocked'); // query is not an exact grant target
 const b={sourceFingerprint:d.sourceFingerprint,rawFingerprint:row.rawFingerprint,options:new Map([['eligible','native:eligible']])};
 const draft=buildOwnedWeaponChoiceDraft(d,row,b);assert.equal(draft.status,'native-owned-weapon-choice-shape-review');assert.equal(draft.inventoryComplete,false);
 assert.equal(draft.choice.ownedWeaponFilter.revision,d.revision);
 assert.equal(Object.hasOwn(draft.choice,'alternatives'),false);
 assert.equal(buildOwnedWeaponChoiceDraft(d,row,{...b,options:new Map()}).code,'unmapped-option');
 assert.equal(r.summary.executable,0);
 const bad=compileArchive(fixture([
  {...raw,choices:{...raw.choices,includeHandwraps:true}},
  {...raw,choices:{...raw.choices,predicate:['self:level:3']}},
  {...raw,choices:{...raw.choices,predicate:[{or:['item:trait:agile','item:category:martial']}]}},
  {...raw,choices:{...raw.choices,predicate:['item:category:simple','item:category:martial']}},
  {...feat,choices:{itemType:'feat',filter:feat.choices.filter}},
  {...feat,choices:{...feat.choices,filter:[{lte:['item:level','self:level']}]}},
  {...feat,choices:{...feat.choices,slugsAsValues:true}}
 ]));
 assert.ok(bad.occurrences.every(x=>x.reviewOperation.status==='blocked'));
});
