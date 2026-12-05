import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {readPack} from '../scripts/foundry-subclass-resource-review.mjs';
import {projectOwnedItemAlterations} from '../src/lib/rules/core/ownedItemAlterations';
import {nativeWeaponPotencyInventory,bindNativeWeaponPotencyTarget,projectNativeWeaponProperties} from '../src/lib/rules/imports/nativeWeaponItemBase';
import {applyReviewedFeatAcquisitions,collectStampedFeatSources,featSelectionKey} from '../src/lib/rules/integration/persistedFeatSources';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {liveWeaponTraitProfile} from '../src/lib/rules/integration/weaponHistory';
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
// A zero eligible cohort is a real result, not a reason to promote blocked
// source rules. Reconcile every local item shape independently of the policy.
const nodes=new Map(packet.composition.nodes.map(n=>[n.id,n]));
const expectedIds=packet.composition.records.filter(r=>nodes.get(r.id).operations.some(o=>o.kind==='item')).map(r=>r.id).sort();
assert.deepEqual(policy.records.map(r=>r.id).sort(),expectedIds);
assert.equal(policy.summary.inputRoots,expectedIds.length);
assert.equal(policy.summary.blocked,policy.records.length-roots.length);
for(const record of policy.records){
 const source=raw.get(record.id);assert.ok(source);
 assert.ok(source.system.rules.some(r=>r.key==='ItemAlteration'&&r.ignored!==true));
 assert.deepEqual(record.readiness,{runtimeBound:false,executable:false,verified:false});
 if(record.status==='blocked')assert.ok(record.code);
}
const archiveItemProperties=packet.composition.itemGaps.properties;
assert.ok(archiveItemProperties.length>0);
assert.ok(archiveItemProperties.some(p=>p.blockedRoots>0));
const sheets=[1,3,5].map(level=>buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',level),selectedFeats:[],freeArchetypeFeats:[],reviewedGeneralChoices:[]}));
let cases=0,rejections=0,nativeCases=0,realWeaponRoots=0,negativeChecks=0,syntheticCases=0;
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
// Independently authored arithmetic expectations, NOT source rows or readiness.
// These must execute even if the published cohort has zero eligible drafts.
function syntheticRow(target,property,mode,value,order=0,priority=20){
 const source={id:'fixture:synthetic-item:'+order,kind:'feat',name:'Synthetic item operation',origin:'fixture'};
 const revision='fixture-v1';
 return {occurrence:{source,revision,path:'system.rules.0'},
  stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId:target.ownerId,instanceId:'fixture:'+order,documentId:source.id,kind:'intrinsic',activation:'active'}},
  target,property,mode,value,priority,order,ownership:'disjoint'};
}
const matrix=[
 ['armor','check-penalty','add',-3,2,-1],
 ['armor','check-penalty','add',-1,9,0],
 ['armor','check-penalty','subtract',-3,2,-5],
 ['armor','check-penalty','downgrade',-1,-3,-3],
 ['armor','check-penalty','upgrade',-3,-1,-1],
 ['armor','check-penalty','override',-3,0,0],
 ['armor','check-penalty','subtract',-100,1,'invalid-item-result'],
 ['armor','speed-penalty','add',-10,5,-5],
 ['shield','speed-penalty','subtract',-5,5,-10],
 ['shield','speed-penalty','override',-5,2,0],
 ['armor','dex-cap','add',2,1,3],
 ['armor','dex-cap','subtract',1,2,0],
 ['armor','dex-cap','downgrade',4,2,2],
 ['armor','dex-cap','upgrade',2,4,4],
 ['armor','dex-cap','override',2,100,100],
 ['armor','dex-cap','add',100,1,'invalid-item-result'],
 ['weapon','runes-potency','upgrade',0,1,1],
 ['weapon','runes-potency','upgrade',3,1,3],
 ['weapon','damage-dice','upgrade',1,2,2],
 ['weapon','damage-dice','upgrade',4,2,4],
 ['armor','check-penalty','remove',-1,2,-3],
 ['armor','strength','subtract',1,4,-2],
 ['armor','strength','override',2,4,4],
 ['armor','strength','add',2,-1,'invalid-item-operand'],
 ['weapon','range-increment','multiply',30,2,60],
 ['weapon','range-increment','remove',60,10,50],
 ['weapon','range-increment','subtract',30,30,'invalid-item-result'],
 ['weapon','range-increment','override',30,100,100],
];
for(const [type,property,mode,base,value,expected] of matrix){
 const target={ownerId:'fixture:owner',itemId:'fixture:target',type};
 const items=[{...target,provenance:'fresh-native',values:{[property]:base}},
  {...target,itemId:'fixture:sibling',provenance:'fresh-native',values:{[property]:base}}];
 exercise(items,syntheticRow(target,property,mode,value),expected,target.itemId);syntheticCases++;
}
// Damage face changes are discrete steps, not numeric max/min. Two-hand
// coupling and per-preparation upgrade suppression are independently expected.
{
 const target={ownerId:'fixture:owner',itemId:'fixture:face',type:'weapon'};
 const base={...target,provenance:'fresh-native',values:{'damage-dice-faces':6},weaponDamageProfile:{twoHandFaces:10}};
 const sibling={...base,itemId:'fixture:sibling'};
 const scopeFor=(item,row)=>scope(target.ownerId,row.occurrence.source,item.itemId);
 const step=(mode,value,order)=>syntheticRow(target,'damage-dice-faces',mode,value,order,20);
 const project=(rows,items=[base,sibling])=>projectOwnedItemAlterations(target.ownerId,items,rows,scopeFor);
 const one=step('upgrade',null,0),two=step('upgrade',null,1),down=step('downgrade',null,2);
 const p=project([down,two,one]);
 assert.deepEqual(p.issues,[]);assert.deepEqual(p.trace.map(x=>[x.after,x.twoHandAfter]),[[8,12],[8,12],[6,10]]);
 assert.deepEqual(p.items[1],sibling);assert.deepEqual(project([one,two,down]),p);
 assert.deepEqual(project([]).items,[base,sibling]);
 const overridden=project([step('override',10,0),two]);
 assert.deepEqual(overridden.trace.map(x=>[x.after,x.twoHandAfter]),[[10,12],[10,12]]);
 const plain={...base,weaponDamageProfile:{twoHandFaces:null}};
 assert.deepEqual(project([one],[plain]).items[0].weaponDamageProfile,{twoHandFaces:null});
 const cap={...base,values:{'damage-dice-faces':12},weaponDamageProfile:{twoHandFaces:12}};
 assert.equal(project([one],[cap]).items[0].values['damage-dice-faces'],12);
 const floor={...base,values:{'damage-dice-faces':4},weaponDamageProfile:{twoHandFaces:6}};
 assert.equal(project([down],[floor]).items[0].values['damage-dice-faces'],4);
 for(const bad of [step('upgrade',8,0),step('override',null,0),step('override',7,0),step('add',2,0)]){
  const result=project([bad]);assert.ok(result.issues.length);assert.deepEqual(result.items,[base,sibling]);assert.deepEqual(result.trace,[]);
 }
 const {weaponDamageProfile,...unknown}=base;
 assert.ok(project([one],[unknown]).issues.some(x=>x.code==='unsupported-item-binding'));
 assert.ok(project([one],[{...base,provenance:'baked'}]).issues.length);
 const inactive={...one,stamp:{...one.stamp,acquisition:{...one.stamp.acquisition,activation:'inactive'}}};
 assert.deepEqual(project([inactive]).items,[base,sibling]);
}
// Ordered multi-operation composition is atomic, independent of input order.
const target={ownerId:'fixture:owner',itemId:'fixture:armor',type:'armor'};
const items=[{...target,provenance:'fresh-native',values:{'check-penalty':-5}}];
const first=syntheticRow(target,'check-penalty','add',2,0,20);
const second=syntheticRow(target,'check-penalty','override',-1,1,50);
const resolve=(item,row)=>scope(target.ownerId,row.occurrence.source,item.itemId);
const ordered=projectOwnedItemAlterations(target.ownerId,items,[first,second],resolve);
assert.deepEqual(ordered.issues,[]);assert.deepEqual(ordered.trace.map(r=>r.after),[-3,-1]);
assert.deepEqual(projectOwnedItemAlterations(target.ownerId,items,[second,first],resolve),ordered);
const tied={...second,priority:first.priority,order:first.order};
const badResult={...second,mode:'subtract',value:1000};
for(const [rows,code] of [[[first,tied],'ambiguous-item-order'],[[first,badResult],'invalid-item-result']]){
 const result=projectOwnedItemAlterations(target.ownerId,items,rows,resolve);
 assert.ok(result.issues.some(i=>i.code===code));assert.deepEqual(result.items,items);assert.deepEqual(result.trace,[]);negativeChecks++;
}
const absentPredicate={...first,predicate:{option:'fixture:unknown'}};
const unresolved=projectOwnedItemAlterations(target.ownerId,items,[absentPredicate],resolve);
assert.ok(unresolved.issues.some(i=>i.code==='unknown-item-predicate'));assert.deepEqual(unresolved.trace,[]);
const inactive={...first,stamp:{...first.stamp,acquisition:{...first.stamp.acquisition,activation:'inactive'}}};
const noChange=projectOwnedItemAlterations(target.ownerId,items,[inactive],resolve);
assert.deepEqual(noChange.issues,[]);assert.deepEqual(noChange.trace,[]);assert.deepEqual(noChange.items,items);
negativeChecks++;
// Independently verify real native weapon binding even if the pinned archive
// contains no isolated potency root. Synthetic proof, not a published feat.
for(const sheet of sheets){
 const inventory=nativeWeaponPotencyInventory(sheet,'fresh-native');
 assert.deepEqual(inventory.issues,[]);
 const item=inventory.items.find(i=>i.provenance==='fresh-native');assert.ok(item);
 const weapon=sheet.weapons.find(w=>w.id===item.itemId);
 assert.equal(item.values['runes-potency'],weapon.potency);
 // A synthetic reviewed operation actually executes on the native base.
 const nativeTarget={ownerId:sheet.id,itemId:item.itemId,type:'weapon'};
 for(const operand of [0,1,2,3]){
  exercise(inventory.items,syntheticRow(nativeTarget,'runes-potency','upgrade',operand),Math.max(weapon.potency,operand),item.itemId);nativeCases++;
 }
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
// Exercise actual native grip and range consumer with fresh exact item copies.
{
 const sheet=sheets[0];
 const source=sheet.weapons.find(w=>w.handsRequired===1||w.handsRequired===2);assert.ok(source);
 const selected={...source,id:'fixture:die-native',handsRequired:1,damageDie:6,isRanged:false,traits:['two-hand-d10']};
 const ranged={...source,id:'fixture:range-native',handsRequired:2,damageDie:6,isRanged:true,rangeIncrementFt:30,traits:[]};
 const native={...sheet,weapons:[selected,ranged]};
 const before=JSON.stringify(native);
 const rows=[syntheticRow({ownerId:sheet.id,itemId:selected.id,type:'weapon'},'damage-dice-faces','upgrade',null,0),
  syntheticRow({ownerId:sheet.id,itemId:ranged.id,type:'weapon'},'range-increment','multiply',2,1)];
 const project=(rs,base=native,provenance='fresh-native')=>projectNativeWeaponProperties(base,provenance,rs,(item,row)=>scope(sheet.id,row.occurrence.source,item.itemId));
 const result=project(rows);assert.deepEqual(result.projection.issues,[]);
 assert.equal(result.weapons[0].damageDie,8);assert.deepEqual(result.weapons[0].traits,['two-hand-d12']);
 assert.equal(result.weapons[1].rangeIncrementFt,60);assert.equal(JSON.stringify(native),before);
 const observe=(weapon,hands)=>liveWeaponTraitProfile({id:sheet.id,heldWeaponHands:{[weapon.id]:hands}},weapon,'fixture:target');
 assert.equal(observe(result.weapons[0],1).normalDie,8);
 assert.equal(observe(result.weapons[0],2).normalDie,12);
 assert.equal(observe(result.weapons[1],2).range,60);
 assert.deepEqual(project([rows[0]]).weapons[1],ranged);assert.deepEqual(project([]).weapons,native.weapons);
 assert.ok(project(rows,native,'baked').projection.issues.length);
 for(const bad of [{...selected,traits:['two-hand-d8','two-hand-d10']},{...selected,handsRequired:0,traits:['unarmed']}]){
  assert.ok(project([rows[0]],{...native,weapons:[bad,ranged]}).projection.issues.length);
 }
 assert.ok(project([rows[1]],{...native,weapons:[selected,{...ranged,traits:['range-increment-30']}]}).projection.issues.length);
 assert.ok(project(rows,{...native,weapons:[selected]}).projection.issues.length);
 const inactive={...rows[0],stamp:{...rows[0].stamp,acquisition:{...rows[0].stamp.acquisition,activation:'inactive'}}};
 assert.deepEqual(project([inactive]).weapons,native.weapons);
}
assert.equal(syntheticCases,matrix.length);assert.ok(nativeCases>=12&&cases>0&&rejections>0);
console.log(JSON.stringify({isolatedItemRoots:roots.length,localItemShapeRoots:expectedIds.length,blockedPropertyFamilies:archiveItemProperties.filter(p=>p.blockedRoots>0).length,cases,rejections,syntheticCases,realWeaponRoots,nativeCases,negativeChecks,readinessPromotion:false}));
