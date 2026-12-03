import test from 'node:test';
import assert from 'node:assert/strict';
import {probeRollOption,createRollOptionCensus} from './roll-option-audit.mjs';
const raw=(extra={})=>({key:'RollOption',option:'active',domain:'damage',...extra});
test('literal and numeric predicate shapes remain separate from unsupported lifecycle fields',()=>{
 const r=raw({predicate:[{gte:['self:level',5]}]});
 const p=probeRollOption(r);
 assert.equal(p.initial.code,'predicate:unsupported-comparison');assert.equal(p.result.status,'candidate');
 assert.equal(probeRollOption({...r,removeAfterRoll:true}).result.code,'extra-field');
});
test('roll option counts distinguish roots, toggles and disabled entries',()=>{
 const c=createRollOptionCensus();
 c.observe({id:'f',type:'feat',system:{level:{value:1},rules:[raw(),raw({toggleable:true}),raw({ignored:true})]},items:[{id:'e',parentId:'f',system:{rules:[raw()]}}]});
 const r=c.result();
 assert.equal(r.occurrences,4);assert.equal(r.candidates,3);assert.equal(r.constantCandidates,2);assert.equal(r.toggleCandidates,1);assert.equal(r.rootDocuments,1);assert.equal(r.lowRootDocuments,1);assert.equal(r.blockers.disabled,1);
});
