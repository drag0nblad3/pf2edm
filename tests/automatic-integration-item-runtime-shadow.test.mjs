import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {readPack} from '../scripts/foundry-subclass-resource-review.mjs';
import {projectOwnedItemAlterations} from '../src/lib/rules/core/ownedItemAlterations';
import {nativeWeaponPotencyInventory,bindNativeWeaponPotencyTarget} from '../src/lib/rules/imports/nativeWeaponItemBase';
import {applyReviewedFeatAcquisitions,collectStampedFeatSources,featSelectionKey} from '../src/lib/rules/integration/persistedFeatSources';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
const packet=JSON.parse(readFileSync(process.argv[2],'utf8')),policy=packet.itemPolicy;
const dir=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(dir);
const raw=new Map(readPack(dir,archive,'feats').map(r=>[r.id,r]));
const canonical=x=>Array.isArray(x)?x.map(canonical):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const digest=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
assert.equal(policy.revision,archive.manifest.revision);
for(const k of ['runtimeBound','executable','verified'])assert.equal(policy.summary[k],0);
const roots=policy.records.filter(r=>r.status==='isolated-item-shadow-draft');
assert.equal(roots.length,policy.summary.shadowDrafts);
assert.equal(new Set(roots.map(r=>r.id)).size,roots.length);
assert.ok(roots.length>0);
const sheets=[1,3,5].map(level=>buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',level),selectedFeats:[],freeArchetypeFeats:[],reviewedGeneralChoices:[]}));
let cases=0,rejections=0,nativeCases=0,realWeaponRoots=0,negativeChecks=0;
function scope(owner,source,itemId){return {context:{actorId:owner,targetIds:[],source,actionId:'fixture:item-shadow',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[],itemInstanceId:itemId};}
function exercise(items,row,expected,targetId){
 const resolve=(item)=>scope(row.stamp.acquisition.ownerId,row.occurrence.source,item.itemId);
 const before=JSON.stringify(items),result=projectOwnedItemAlterations(row.target.ownerId,items,[row],resolve);
 if(typeof expected==='string'){assert.ok(result.issues.some(i=>i.code===expected),JSON.stringify(result.issues));assert.deepEqual(result.trace,[]);assert.deepEqual(result.items,items);rejections++;}
 else {
  assert.deepEqual(result.issues,[]);assert.equal(result.items.find(i=>i.itemId===targetId).values[row.property],expected);
  assert.equal(result.trace.length,1);assert.equal(result.trace[0].itemId,targetId);
  for(const i of items.filter(i=>i.itemId!==targetId))assert.deepEqual(result.items.find(j=>j.itemId===i.itemId),i);
  cases++;
 }
 assert.equal(JSON.stringify(items),before);
 const invalidRows=[[{...row,target:{...row.target,itemId:'absent'}}],[row,row],[{...row,ownership:'unresolved'}],[{...row,stamp:{...row.stamp,revision:'stale'}}]];
 for(const invalid of invalidRows){const bad=projectOwnedItemAlterations(row.target.ownerId,items,invalid,resolve);assert.ok(bad.issues.length);assert.deepEqual(bad.trace,[]);assert.deepEqual(bad.items,items);negativeChecks++;}
 const bad=projectOwnedItemAlterations(row.target.ownerId,items,[row],()=>undefined);assert.ok(bad.issues.length);assert.deepEqual(bad.trace,[]);negativeChecks++;
}
function acquired(d,sheet){
 const doc=raw.get(d.id);assert.ok(doc);assert.equal(d.source.archiveFingerprint,archive.documentFingerprints.get(d.id));
 assert.deepEqual(d.inventory,doc.system.rules.map((r,i)=>({id:d.id+'/rule:'+i,rawFingerprint:digest(r)})));
 assert.equal(d.fixtureHandoff.status,'native-item-shape-review');
 const feat={id:'fixture:'+d.id,name:doc.name,category:'Feature',level:doc.system.level.value,slot:'fixture only',actions:'passive',summary:'Fixture acquisition only',sourceBook:doc.publication.title,ruleStatus:'resolved'};
 const owner={...sheet,feats:[feat]};
 const approval={documentId:d.id,revision:d.source.revision,fingerprint:d.source.fingerprint,ownerId:owner.id,acquisitionId:'fixture-acquisition:'+d.id,selectionKey:featSelectionKey(feat)};
 const linked=applyReviewedFeatAcquisitions(owner,[approval]);assert.ok(linked.ok);
 const restored=JSON.parse(JSON.stringify(linked.sheet));
 const stamps=collectStampedFeatSources(restored,[approval]);assert.deepEqual(stamps.issues,[]);assert.equal(stamps.sources.length,1);
 assert.ok(collectStampedFeatSources(restored,[]).issues.length);
 assert.ok(collectStampedFeatSources({...restored,id:'foreign'},[approval]).issues.length);
 negativeChecks+=2;
 return {sheet:restored,stamp:stamps.sources[0]};
}
for(const d of roots){
 const h=d.fixtureHandoff,{sheet,stamp}=acquired(d,sheets[0]);
 const target={ownerId:sheet.id,itemId:'fixture:target',type:h.target.type};
 const row={...h,stamp,target,ownership:'disjoint'};
 for(const f of d.fixtureCases){
  const base={...target,provenance:'fresh-native',values:{[h.property]:f.base}};
  const other={...base,itemId:'fixture:other'};
  exercise([base,other],row,f.expectedRejection??f.expected,target.itemId);
 }
 // Only potency has a known unprojected native item field and exact weapon ID.
 if(h.property==='runes-potency'){
  realWeaponRoots++;
  for(const original of sheets){
   const {sheet,stamp}=acquired(d,original),inventory=nativeWeaponPotencyInventory(sheet,'fresh-native');
   assert.deepEqual(inventory.issues,[]);
   for(const item of inventory.items.filter(i=>i.provenance==='fresh-native')){
    const target={ownerId:sheet.id,itemId:item.itemId,type:'weapon'};
    assert.equal(bindNativeWeaponPotencyTarget(inventory,target),item);
    exercise(inventory.items,{...h,stamp,target,ownership:'disjoint'},Math.max(item.values['runes-potency'],h.value),item.itemId);nativeCases++;
   }
  }
 }
}
// Independently verify real native weapon binding even if the pinned archive
// contains no isolated potency root. Synthetic proof, not a published feat.
for(const sheet of sheets){
 const inventory=nativeWeaponPotencyInventory(sheet,'fresh-native');
 assert.deepEqual(inventory.issues,[]);
 const item=inventory.items.find(i=>i.provenance==='fresh-native');assert.ok(item);
 const weapon=sheet.weapons.find(w=>w.id===item.itemId);
 assert.equal(item.values['runes-potency'],weapon.potency);
 const target={ownerId:sheet.id,itemId:item.itemId,type:'weapon'};
 assert.deepEqual(bindNativeWeaponPotencyTarget(nativeWeaponPotencyInventory(JSON.parse(JSON.stringify(sheet)),'fresh-native'),target),item);
 assert.equal(bindNativeWeaponPotencyTarget(inventory,{...target,ownerId:'foreign'}),undefined);
 assert.equal(bindNativeWeaponPotencyTarget(inventory,{...target,itemId:'absent'}),undefined);
 assert.equal(bindNativeWeaponPotencyTarget(inventory,{...target,type:'armor'}),undefined);
 assert.ok(nativeWeaponPotencyInventory({...sheet,weapons:[...sheet.weapons,weapon]},'fresh-native').issues.length);
 for(const provenance of ['unknown','baked'])assert.ok(nativeWeaponPotencyInventory(sheet,provenance).issues.length);
 const missing={...sheet,weapons:sheet.weapons.map(w=>w.id===weapon.id?{...w,potency:undefined}:w)};
 assert.equal(bindNativeWeaponPotencyTarget(nativeWeaponPotencyInventory(missing,'fresh-native'),target),undefined);
 const removed={...sheet,weapons:sheet.weapons.filter(w=>w.id!==weapon.id)};
 assert.equal(bindNativeWeaponPotencyTarget(nativeWeaponPotencyInventory(removed,'fresh-native'),target),undefined);
 const copy={...weapon,id:weapon.id+':distinct-copy'};
 const distinct=nativeWeaponPotencyInventory({...sheet,weapons:[...sheet.weapons,copy]},'fresh-native');
 assert.deepEqual(distinct.issues,[]);assert.ok(bindNativeWeaponPotencyTarget(distinct,{...target,itemId:copy.id}));
 negativeChecks+=8;
}
console.log(JSON.stringify({isolatedItemRoots:roots.length,cases,rejections,realWeaponRoots,nativeCases,negativeChecks,readinessPromotion:false}));
