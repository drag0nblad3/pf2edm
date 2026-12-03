import assert from 'node:assert/strict';
import {resolveInitiativeModifier,resolveContextualFeatCheck,hasImprovedScout,type FeatOwner} from '../src/lib/rules/imports/runtimeModifiers';
import data from '../src/data/compendium/runtime-contextual-feat-rules.json';
const owner=(...names:string[]):FeatOwner=>({id:'actor',feats:names.map((name,index)=>{
 const record=data.records.find(r=>r.name===name)!;
 assert.ok(record,name);
 return {id:'owned:'+index,name,level:1,actions:'passive',sourceBook:record.publication.title};
})});
for(const name of ['Elven Instincts','Ambush Awareness','Eye of Ozem','Proximity Alert']){
 const actor=owner(name);
 assert.equal(resolveInitiativeModifier(actor,7,[],'perception').total,9,name);
 assert.equal(resolveInitiativeModifier(actor,7,[],'stealth').total,7,name);
 assert.equal(resolveInitiativeModifier(actor,7).total,7,name);
 assert.equal(resolveInitiativeModifier(actor,7,[{source:'scout',type:'circumstance',value:1}],'perception').total,9);
}
assert.equal(resolveInitiativeModifier(owner('Divine Dragonblood'),7,[],'stealth').total,8);
assert.equal(hasImprovedScout(owner('Eye of Ozem')),true);
assert.equal(hasImprovedScout(owner('Elven Instincts')),false);
assert.equal(resolveContextualFeatCheck(owner('Climbing Tail'),'climb','athletics',7).total,9);
assert.equal(resolveContextualFeatCheck(owner('Climbing Tail'),'escape','athletics',7).total,7);
assert.equal(resolveContextualFeatCheck(owner('Bouncy Goblin'),'tumble-through','acrobatics',7,[{source:'stylish',type:'circumstance',value:1},{source:'guidance',type:'status',value:1}]).total,10);
assert.equal(resolveContextualFeatCheck(owner('Bouncy Goblin'),'climb','athletics',7).total,7);
for(const selector of ['acrobatics','athletics'] as const){
 const actor=owner('Amorphous Aspect','Amorphous Aspect');
 const result=resolveContextualFeatCheck(actor,'escape',selector,7);
 assert.equal(result.total,8);
 assert.equal(result.modifiers.length,1);
 assert.equal(resolveContextualFeatCheck(actor,'aid',selector,7).total,7);
}
for(const selector of ['acrobatics','athletics','attack'] as const){
 const actor=owner('Cooperative Nature','It Takes a Village');
 assert.equal(resolveContextualFeatCheck(actor,'aid',selector,7).total,11);
 assert.equal(resolveContextualFeatCheck(actor,'aid',selector,7,[{source:'penalty',type:'circumstance',value:-1}]).total,10);
}
const wrong=owner('Climbing Tail');
assert.equal(resolveContextualFeatCheck({...wrong,feats:wrong.feats?.map(f=>({...f,sourceBook:'Homebrew'}))},'climb','athletics',7).total,7);
assert.equal(resolveContextualFeatCheck({...wrong,feats:wrong.feats?.map(f=>({...f,actions:1}))},'climb','athletics',7).total,7);
console.log('Contextual initiative, exploration and skill modifiers: predicate scope, provenance, multi-selector deduplication and stacking passed.');
