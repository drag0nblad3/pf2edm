import test from 'node:test';
import assert from 'node:assert/strict';
import {bindReviewedEffectTraits,summarizeBridgeGaps} from './automatic-bridge-domains.mjs';
test('reviewed save trait conversion preserves nested boolean structure and unknown tokens',()=>{
 const p={all:[{option:'effect:trait:fear'},{not:{any:[{option:'effect:trait:poison'},{option:'effect:trait:unknown'}]}},{option:'self:condition:frightened'}]};
 const result=bindReviewedEffectTraits(p,'will');
 assert.deepEqual(result,{predicate:{all:[{trait:{domain:'effect',id:'fear'}},{not:{any:[{trait:{domain:'effect',id:'poison'}},{option:'effect:trait:unknown'}]}},{option:'self:condition:frightened'}]},traits:['fear','poison']});
 assert.deepEqual(bindReviewedEffectTraits(p,'attack'),{predicate:p,traits:[]});
 assert.equal(p.all[0].option,'effect:trait:fear');
});
test('gap ranking counts distinct source identities and distinguishes sole-group requirements',()=>{
 const rows=[{id:'a/0',sourceId:'a',requirements:['option:target:trait:elf','option:target:trait:elf','option:target:trait:orc']},{id:'a/1',sourceId:'a',requirements:['option:target:trait:orc','selector:ac']},{id:'b/0',sourceId:'b',requirements:['option:target:trait:elf']}];
 const r=summarizeBridgeGaps(rows);
 assert.deepEqual(r.groups[0],{key:'option:target:trait',occurrences:3,sources:2,soleGroupOccurrences:2});
 assert.equal(r.exact.find(x=>x.key==='option:target:trait:orc').sources,1);
 assert.deepEqual(summarizeBridgeGaps([...rows].reverse()),r);
});
