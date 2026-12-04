import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {compileArchive} from '../scripts/foundry-unified-compiler.mjs';
import {buildPassiveBatch} from '../scripts/build-passive-batch.mjs';
import {buildCompositionBatch} from '../scripts/build-passive-composition.mjs';
import {buildItemSetReview} from '../scripts/foundry-passive-item-set-review.mjs';
import {buildTraitMutationReview} from '../scripts/foundry-passive-trait-mutation-review.mjs';
import * as registry from '../src/lib/rules/traits/traitRegistry';
import {projectOwnedItemSets,itemTraitCapabilityInventory,projectReviewedTagOptions} from '../src/lib/rules/core/ownedItemSets';

const revision='fixture-revision',ownerId='fixture:owner';
const item=(scope,traits=[],otherTags=[],itemId='fixture:item')=>({ownerId,itemId,scope,provenance:'fresh-native',traits,otherTags});
const row=(base,property,mode,token,order=0,priority=20,sourceOverride)=>{
 const source=sourceOverride??{id:'fixture:source:'+order,kind:'feat',name:'Fixture only',origin:'fixture'};
 return {occurrence:{source,revision,path:'system.rules.0'},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,instanceId:'fixture:acq:'+order,documentId:source.id,kind:'intrinsic',activation:'active'}},
  target:{ownerId,itemId:base.itemId,scope:base.scope},property,mode,token,priority,order,ownership:'disjoint'};
};
const context=(base,r)=>({context:{actorId:ownerId,targetIds:[],source:r.occurrence.source,actionId:'fixture:sets',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[],itemInstanceId:base.itemId});
const project=(items,rows,scope=context)=>projectOwnedItemSets(ownerId,items,rows,scope);
let synthetic=0,negative=0;
const base=item('weapon',['agile','deadly-d8','unmapped-original'],['old']);
const sibling=item('weapon',['finesse'],[],'fixture:sibling');
const rows=[row(base,'traits','remove','agile'),row(base,'traits','add','finesse',1),row(base,'other-tags','add','new',2),row(base,'other-tags','remove','old',3)];
const result=project([base,sibling],rows);
assert.deepEqual(result.issues,[]);assert.deepEqual(result.items[0].traits,['deadly-d8','unmapped-original','finesse']);
assert.deepEqual(result.items[0].otherTags,['new']);assert.deepEqual(result.items[1],sibling);
assert.deepEqual(project([base,sibling],[...rows].reverse()),result);
assert.deepEqual(project([base,sibling],[]).items,[base,sibling]);
assert.ok(itemTraitCapabilityInventory(result.items[0]).some(c=>c.id==='finesse-attack-attribute'));
assert.ok(!itemTraitCapabilityInventory(result.items[0]).some(c=>c.id==='agile-map'));synthetic+=4;
const spell=item('spell',['fear']);
const remove=project([spell],[row(spell,'traits','remove','mental')]);
assert.deepEqual(remove.issues,[]);assert.equal(remove.trace[0].changed,false);
assert.ok(registry.normalizeTraits(remove.items[0].traits,'spell').active.some(t=>t.id==='mental'));
const noFear=project([spell],[row(spell,'traits','remove','fear')]);
assert.deepEqual(registry.normalizeTraits(noFear.items[0].traits,'spell').active,[]);
const alias=item('weapon',['non-lethal']);
assert.deepEqual(project([alias],[row(alias,'traits','remove','nonlethal')]).items[0].traits,[]);
synthetic+=3;
const tagMap=[{token:'new',option:'fixture:selected:tag:new',scope:'weapon'},{token:'old',option:'fixture:selected:tag:old',scope:'weapon'}];
const tagOptions=projectReviewedTagOptions(result.items[0],tagMap);
assert.deepEqual(tagOptions.knownOptions,['fixture:selected:tag:new','fixture:selected:tag:old']);
assert.deepEqual(tagOptions.options,['fixture:selected:tag:new']);
assert.deepEqual(projectReviewedTagOptions(result.items[0],[]).knownOptions,[]);
assert.ok(projectReviewedTagOptions(result.items[0],[...tagMap,tagMap[0]]).issues.length);
assert.ok(projectReviewedTagOptions(result.items[0],[{...tagMap[0],scope:'spell'}]).issues.length);
const gated={...row(base,'other-tags','add','conditional'),predicate:{not:{option:'fixture:selected:tag:new'}}};
assert.ok(project([base],[gated]).issues.length);
const bound=(i,r)=>({...context(i,r),knownOptions:['fixture:selected:tag:new']});
assert.deepEqual(project([base],[gated],bound).items[0].otherTags,['old','conditional']);
const positive=(i,r)=>({...bound(i,r),context:{...context(i,r).context,options:['fixture:selected:tag:new']}});
assert.equal(project([base],[gated],positive).trace.length,0);synthetic+=4;
const negatives=[
 [row(base,'traits','add','deadly-d6',4),'conflicting-trait-result'],
 [row(base,'traits','add','flourish',4),'unresolved-trait-membership'],
 [row(base,'traits','add','unknown-trait',4),'unresolved-trait-membership'],
 [{...row(base,'other-tags','add','bad',4),target:{...rows[0].target,itemId:'foreign'}},'unbound-set-target'],
 [{...row(base,'other-tags','add','bad',4),ownership:'unresolved'},'unsupported-set-binding'],
 [{...row(base,'other-tags','add','bad',4),stamp:{...rows[0].stamp,revision:'stale'}},'invalid-set-source'],
 [(()=>{const r=row(base,'other-tags','add','bad',4);return {...r,stamp:{...r.stamp,acquisition:{...r.stamp.acquisition,activation:'unknown'}}};})(),'unknown-set-activation'],
 [{...row(base,'other-tags','add','bad',4),stamp:rows[0].stamp},'invalid-set-source'],
];
for(const [bad,code] of negatives){
 const x=project([base,sibling],[rows[0],bad]);assert.ok(x.issues.some(i=>i.code===code),JSON.stringify(x.issues));assert.deepEqual(x.items,[base,sibling]);assert.deepEqual(x.trace,[]);negative++;
}
for(const badRows of [[rows[0],rows[0]],[rows[0],row(base,'traits','add','finesse',4,20)].map((r,i)=>i?{...r,order:0}:r)]){
 const x=project([base],badRows);assert.ok(x.issues.length);assert.deepEqual(x.items,[base]);negative++;
}
assert.ok(project([{...base,provenance:'baked'}],[rows[0]]).issues.length);
assert.ok(project([base,base],[rows[0]]).issues.length);
assert.ok(project([base],[rows[0]],()=>undefined).issues.length);
const inactive={...rows[0],stamp:{...rows[0].stamp,acquisition:{...rows[0].stamp.acquisition,activation:'inactive'}}};
assert.deepEqual(project([base],[inactive]).items,[base]);negative+=3;
// Exact archive source inventory. Membership-only fixtures use artificial
// item scope and fixture approval; actual predicates and sibling root
// mechanics remain explicitly unresolved, never reported as executed.
const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const archive=loadArchive(root),report=compileArchive(archive);
const compact=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/feats.json',import.meta.url),'utf8'));
const composition=buildCompositionBatch(root,archive,report,compact,buildPassiveBatch(root,archive,report,compact));
const sets=buildItemSetReview(archive,report,composition),traitReview=buildTraitMutationReview(sets,registry);
const reviewed=new Map(traitReview.records.map(r=>[r.id,r]));
const scopeMap={weapon:'weapon',armor:'item',shield:'item',equipment:'item',consumable:'item',treasure:'item',backpack:'item',action:'action',spell:'spell',effect:'effect',feat:'feat'};
let archiveOccurrences=0,archiveFixtures=0,conditionalMembershipOnly=0,unmapped=0;
const affected=new Set();
for(const r of sets.records){
 if(r.shape.status!=='literal-item-set-source-review')continue;
 const scope=scopeMap[r.shape.selection.itemType];
 if(!scope||r.shape.property==='traits'&&reviewed.get(r.id)?.status!=='registry-vocabulary-review'){unmapped++;continue;}
 archiveOccurrences++;r.rootIds.forEach(id=>affected.add(id));
 if(r.shape.selection.predicate.status!=='absent')conditionalMembershipOnly++;
 for(const fixture of r.fixtureCases){
  // The compiler's generic "fixture-other" marker is an unknown preserved
  // original trait, not evidence of a real trait or an additional mechanic.
  const b=r.shape.property==='traits'?item(scope,fixture.base):item(scope,[],fixture.base);
  const source={id:r.source.id,kind:'feat',name:'Archive membership fixture only',origin:'fixture:'+r.source.id};
  const op=row(b,r.shape.property,r.shape.mode,r.shape.value,0,20,source);
  const p=project([b],[op]);assert.deepEqual(p.issues,[],r.id);
  assert.deepEqual([...(r.shape.property==='traits'?p.items[0].traits:p.items[0].otherTags)].sort(),fixture.expected,r.id);
  archiveFixtures++;
 }
}
assert.ok(archiveOccurrences>0&&archiveFixtures===3*archiveOccurrences);
assert.equal(sets.summary.runtimeBound,0);assert.equal(traitReview.summary.verified,0);
console.log(JSON.stringify({archiveMembershipOccurrences:archiveOccurrences,archiveMembershipFixtures:archiveFixtures,affectedRoots:affected.size,conditionalMembershipOnly,unmapped,synthetic,negative,readinessPromotion:false}));
