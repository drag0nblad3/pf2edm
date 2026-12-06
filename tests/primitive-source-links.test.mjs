import test from 'node:test';
import assert from 'node:assert/strict';
import {embeddedSpellLink,strikeSource,lowLevelRecord} from '../scripts/primitive-source-links.mjs';
const source={id:'spells:s',type:'spell',name:'Spell',publication:{remaster:true},license:'ORC',system:{description:{value:'text'},level:{value:1},rules:[],traits:{value:['fire']}}};
const report={sourceFingerprint:'source-hash',rows:[{rank:1,variant:{actions:2}},{rank:2,blockers:['missing']}]};
const sources=new Map([[source.id,source]]),reports=new Map([[source.id,report]]);
const ref=x=>x==='exact'?{status:'exact-source',targetId:source.id}:{status:'name-review',targetId:source.id};
const instance={...source,id:'actor/item:s',parentId:'actor',sourceIdReference:'exact',system:{...source.system,location:{value:'entry'},slug:'spell'}};
test('embedded spell profile link preserves source and instance authority, refuses changed mechanics',()=>{
 const link=embeddedSpellLink(instance,sources,reports,ref);
 assert.equal(link.status,'profile-review-link');assert.equal(link.profileCount,2);assert.equal(link.candidateProfiles,1);
 assert.deepEqual(link.instanceFields,{location:{value:'entry'},slug:'spell'});
 for(const change of [{level:{value:2}},{description:{value:'other'}},{rules:[{key:'RollOption'}]},{traits:{value:['cold']}},{location:{value:'entry',signature:true}}]){
  assert.equal(embeddedSpellLink({...instance,system:{...instance.system,...change}},sources,reports,ref).status,'source-diff-review');
 }
 assert.equal(embeddedSpellLink({...instance,sourceIdReference:'name'},sources,reports,ref).status,'unresolved-source-reference');
 assert.equal(embeddedSpellLink({...instance,sourceIdReference:null},sources,reports,ref).status,'missing-source-reference');
 assert.equal(embeddedSpellLink(source,sources,reports,ref),null);
});
test('NPC strike preserves total bonus, packet categories, and actor-specific attack effect references',()=>{
 const r={id:'actor/item:claw',parentId:'actor',type:'melee',system:{bonus:{value:23},traits:{value:['agile']},damageRolls:{a:{damage:'2d8+13',damageType:'slashing'},b:{damage:'1d6',damageType:'fire',category:'persistent'},c:{damage:'@actor.level',damageType:'cold'}},attackEffects:{value:['grab','missing','shared']}}};
 const siblings=[{id:'actor/item:grab',parentId:'actor',name:'Grab',type:'action',system:{slug:'grab'}},{id:'other/item:grab',parentId:'other',name:'Grab',type:'action',system:{slug:'grab'}},{id:'actor/item:one',parentId:'actor',name:'shared',type:'action',system:{}},{id:'actor/item:two',parentId:'actor',name:'shared',type:'action',system:{}}];
 const p=strikeSource(r,siblings);
 assert.equal(p.attack.bonusBinding,'source-total-not-additive');assert.equal(p.attack.bonus,23);
 assert.equal(p.packets[0].formula,'2d8+13');assert.equal(p.packets[2].status,'review-required');
 assert.ok(p.requirements.includes('damage.persistent-recovery'));assert.ok(p.requirements.includes('action.strike'));
 assert.deepEqual(p.effects.map(e=>e.status),['sibling-review-candidate','unresolved','ambiguous']);
 assert.deepEqual(p.effects[0].candidateIds,['actor/item:grab']);
});
test('standalone spell rank and embedded actor level are distinct priority cohorts',()=>{
 assert.equal(lowLevelRecord(source,{level:3,priorityLevel:3}),true);
 assert.equal(lowLevelRecord(source,{level:4,priorityLevel:4}),false);
 assert.equal(lowLevelRecord(instance,{level:4,priorityLevel:6}),true);
 assert.equal(lowLevelRecord(instance,{level:1,priorityLevel:7}),false);
 assert.equal(lowLevelRecord(instance,{priorityLevel:null}),false);
});

test('explicit heightened locator links only the corresponding canonical rank',()=>{
 const r={...instance,system:{...instance.system,location:{value:'entry',heightenedLevel:2}}};
 const link=embeddedSpellLink(r,sources,reports,ref);
 assert.equal(link.status,'rank-profile-review-link');assert.equal(link.requestedRank,2);assert.equal(link.profileCount,1);assert.equal(link.candidateProfiles,0);
 assert.equal(link.instanceFields.location.heightenedLevel,2);
 const noProfile={...r,system:{...r.system,location:{value:'entry',heightenedLevel:3}}};
 assert.equal(embeddedSpellLink(noProfile,sources,reports,ref).status,'source-match-no-profiles');
 const invalid={...r,system:{...r.system,location:{value:'entry',heightenedLevel:11}}};
 assert.equal(embeddedSpellLink(invalid,sources,reports,ref).status,'source-diff-review');
 const extra={...r,system:{...r.system,location:{value:'entry',heightenedLevel:2,signature:true}}};
 assert.equal(embeddedSpellLink(extra,sources,reports,ref).status,'source-diff-review');
});
test('field evidence identifies reusable review work without merging changed mechanics',()=>{
 const different={...instance,name:'Renamed Spell'};
 const meta=embeddedSpellLink(different,sources,reports,ref);
 assert.equal(meta.status,'provenance-diff-review');
 assert.ok(meta.differingFields.includes('$name'));assert.deepEqual(meta.fieldEvidence.changed,[]);
 const changed={...different,system:{...different.system,description:{value:'different'}}};
 const link=embeddedSpellLink(changed,sources,reports,ref);
 assert.equal(link.status,'source-diff-review');assert.deepEqual(link.fieldEvidence.changed,['description']);assert.ok(link.fieldEvidence.matched.includes('traits'));
 const version={...different,publication:{remaster:false}};
 assert.equal(embeddedSpellLink(version,sources,reports,ref).status,'source-diff-review');
});
