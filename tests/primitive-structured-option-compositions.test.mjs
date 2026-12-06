import test from 'node:test';
import assert from 'node:assert/strict';
import {optionComposition} from '../scripts/primitive-structured-option-compositions.mjs';
const shape={status:'syntax-only'};
test('roll notes remain source-only information with explicit visibility and outcome',()=>{
 const note=optionComposition({key:'Note',selector:['{item|slug}-attack','will'],text:'{item|system.description.value}',title:'{item|name}',visibility:'owner',outcome:['failure']},shape);
 assert.equal(note.coverage,'presentation-source-declaration');
 assert.equal(note.steps[0].input.policy,'display-source-note-only');
 assert.equal(note.steps[0].input.selectors[0].kind,'selector-expression-review');
 assert.deepEqual(note.steps[0].input.outcomes,['failure']);
 assert.equal(optionComposition({key:'Note',selector:'will',text:'text',visibility:'anyone'},shape),null);
});
test('finite suboptions retain predicates, source references and explicit disable conditions',()=>{
 const raw={key:'RollOption',option:'go-dark',domain:'all',toggleable:true,suboptions:[{value:'Compendium.pf2e.conditionitems.Item.Invisible',label:'PF2E.Invisible',predicate:['can-hide']},{value:'hidden',label:'Hidden'}],disabledIf:['cannot-act'],disabledValue:false,alwaysActive:true,mergeable:true,phase:'beforeDerived'};
 const p=optionComposition(raw,shape,[{path:['suboptions',0,'value'],targetId:'condition:inv',status:'name-review',identity:{disposition:'upstream-compiled-name'}}]);
 assert.equal(p.family,'stateful-roll-option');
 assert.equal(p.steps[0].input.alternatives[0].sourceReference.targetId,'condition:inv');
 assert.deepEqual(p.steps[0].input.disabledPredicate.requiredOptions,['cannot-act']);
 assert.ok(p.requirements.includes('composition.choice'));
 assert.ok(p.bindings.includes('merged-option-family-arbitration'));
 assert.equal(optionComposition({...raw,toggleable:false},shape),null);
 assert.equal(optionComposition({...raw,selection:'unknown'},shape),null);
});
test('config provider and counted options remain separate lifecycles',()=>{
 const config=optionComposition({key:'RollOption',option:'element',toggleable:true,suboptions:{config:'damageTypes',predicate:['selectable']}},shape);
 assert.equal(config.steps[0].input.provider.kind,'source-config-choice-provider-review');
 assert.ok(config.bindings.includes('config-choice-provider'));
 const count=optionComposition({key:'RollOption',option:'hits',count:true,removeAfterRoll:true},shape);
 assert.ok(count.requirements.includes('composition.counter'));
 assert.ok(count.bindings.includes('post-roll-removal'));
 assert.equal(optionComposition({key:'RollOption',option:'hits',count:true,toggleable:true},shape),null);
});
