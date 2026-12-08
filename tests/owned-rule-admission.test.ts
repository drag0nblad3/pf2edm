import assert from 'node:assert/strict';
import {defaultOwnedSourceIssues,defaultOwnedRules,defaultOwnedRuleDisposition} from '../src/lib/rules/imports/ownedRuleAdmission';
import {inheritedEffectSaveModifiers} from '../src/lib/rules/imports/inheritedCheckEffects';
import type {FeatOwner,SourceRecord} from '../src/lib/rules/imports/runtimeModifiers';
import inventory from '../src/data/compendium/owned-rule-inventory.json';

const ember='feats:l6Atklyi9p93IFRj', anatomy='ancestry-features:mEDTJi7d1bTEiwUD';
const owner:FeatOwner={id:'hero',level:2,feats:[
 {id:'ember',name:'Emberkin',level:1,publishedFeatSourceId:ember,actions:'passive'},
 {id:'anatomy',name:'Unusual Anatomy',level:0,publishedFeatSourceId:anatomy,actions:'passive'},
]};
assert.deepEqual(defaultOwnedRuleDisposition(ember),[]);
assert.deepEqual(defaultOwnedRuleDisposition(anatomy),[]);
const candidates=(who:FeatOwner,save:'fortitude'|'will',traits?:string[])=>inheritedEffectSaveModifiers(who,save,traits).candidates;
assert.equal(candidates(owner,'will',['fire']).filter(m=>m.value===1).length,1);
assert.equal(candidates(owner,'fortitude',['poison']).filter(m=>m.value===1).length,1);
assert.equal(candidates(owner,'will',['poison']).length,0);
assert.equal(candidates(owner,'fortitude',[]).length,0);
assert.equal(candidates(owner,'fortitude',undefined).length,0);
assert.equal(candidates({...owner,feats:[]},'will',['fire']).length,0);
assert.equal(candidates({...owner,feats:[{name:'Reactive Shield'}] as unknown as FeatOwner['feats']},'will',['fire']).length,0);
assert.equal(candidates({...owner,feats:[...owner.feats!,owner.feats![0]]},'will',['fire']).length,1);
assert.equal(candidates({...owner,feats:[{...owner.feats![0],name:'Wrong'}]},'will',['fire']).length,0);
assert.equal(candidates({...owner,level:0},'will',['fire']).length,0);
assert.equal(candidates({...owner,feats:[{...owner.feats![0],publishedFeatSourceId:undefined}]},'will',['fire']).length,0);
const raw=(inventory.records as unknown as SourceRecord[]).find(r=>r.id===ember)!;
const mixed={...raw,system:{...raw.system,rules:[...raw.system.rules,{key:'GrantItem',uuid:'unknown'}]}};
assert.ok(defaultOwnedSourceIssues(mixed).some(i=>i.code==='unsupported-element'));
const unknown={...raw,system:{...raw.system,rules:[...raw.system.rules,{key:'FlatModifier',selector:'saving-throw',type:'status',value:1,predicate:['unknown-option']}]}};
assert.ok(defaultOwnedSourceIssues(unknown).some(i=>i.code==='unmapped-option'));
const missingConsumer={...raw,system:{...raw.system,rules:[...raw.system.rules,{key:'DamageDice'}]}};
assert.ok(defaultOwnedSourceIssues(missingConsumer).some(i=>i.code==='unbound-element-consumer'));
assert.equal(defaultOwnedRules(owner,new Set([ember]),inventory.revision).records.some(r=>r.id===ember),false);
assert.throws(()=>defaultOwnedRules(owner,new Set(),'stale'),/revision mismatch/);
console.log('Default owned rule admission: published passive save checks, exact ownership, predicates, duplicate grants, whole-source blockers and overrides passed');
