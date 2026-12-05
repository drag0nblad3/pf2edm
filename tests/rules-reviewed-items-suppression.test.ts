import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import type {Combatant,WeaponAttack,ConditionInstance,ImportedFeat} from '../src/types/pf2e';
import type {RuleSource} from '../src/lib/rules/core/contracts';
import type {RuntimeContext} from '../src/lib/rules/core/runtimeOwnership';
import type {StampedRuntimeSource} from '../src/lib/rules/core/reviewedRollProjection';
import type {ContextualNumber} from '../src/lib/rules/core/contextualNumbers';
import {projectOwnedItemAlterations,type FreshItemBase,type OwnedItemAlteration} from '../src/lib/rules/core/ownedItemAlterations';
import {shadowReviewedRunicWeapons,type ReviewedRunicRoot,type ReviewedRunicApplication} from '../src/lib/rules/integration/shadowReviewedRunicWeapons';
import {projectReviewedSuppression,type ReviewedSuppressionRoot} from '../src/lib/rules/core/reviewedSuppression';
import {collectReviewedFeatSuppression} from '../src/lib/rules/integration/reviewedFeatSuppression';
import {attachReviewedFeatSource,featSelectionKey} from '../src/lib/rules/integration/persistedFeatSources';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {effectiveRunicWeapon} from '../src/lib/playerRules';
const ownerId='hero',revision='fixture',fingerprint='a'.repeat(64);
const source:RuleSource={id:'feats:fixture',kind:'feat',name:'Fixture',origin:'fixture'};
const stamp=(id:string,instanceId=id,owner=ownerId):StampedRuntimeSource=>({revision,fingerprint,acquisition:{ownerId:owner,instanceId,documentId:id,kind:'intrinsic',activation:'active'}});
const armor:FreshItemBase={ownerId,itemId:'armor1',type:'armor',provenance:'fresh-native',values:{'check-penalty':-2,'speed-penalty':-5,'dex-cap':1}};
const other={...armor,itemId:'armor2'};
const shield:FreshItemBase={ownerId,itemId:'shield1',type:'shield',provenance:'fresh-native',values:{'speed-penalty':-5}};
const inventory=[armor,other,shield];
const scope=(item:FreshItemBase):RuntimeContext=>({context:{actorId:ownerId,targetIds:[],source,actionId:'stat:item',traits:{},facts:{},options:[]},selectors:[],knownOptions:[],completeTraits:[],itemInstanceId:item.itemId});
const row=(i:number,overrides:Partial<OwnedItemAlteration>={}):OwnedItemAlteration=>({occurrence:{source,revision,path:'system.rules.'+i},stamp:stamp(source.id),target:{ownerId,itemId:armor.itemId,type:'armor'},property:'check-penalty',mode:'add',priority:120,order:i,value:1,ownership:'disjoint',...overrides});
const rows=[row(0),row(1,{value:3}),row(2,{property:'dex-cap',mode:'subtract',value:3}),row(3,{target:{ownerId,itemId:'shield1',type:'shield'},property:'speed-penalty',value:2})];
const result=projectOwnedItemAlterations(ownerId,inventory,rows,scope);
assert.deepEqual(result.issues,[]);assert.deepEqual(result.items.map(i=>i.values),[{'check-penalty':0,'speed-penalty':-5,'dex-cap':0},other.values,{'speed-penalty':-3}]);
assert.deepEqual(projectOwnedItemAlterations(ownerId,inventory,[...rows].reverse(),scope),result);
assert.equal(armor.values['check-penalty'],-2);
assert.deepEqual(projectOwnedItemAlterations(ownerId,inventory,[],scope).items,inventory);
for(const [invalid,code] of [
 [row(4,{target:{ownerId:'other',itemId:armor.itemId,type:'armor'}}),'unbound-item-target'],
 [row(4,{target:{ownerId,itemId:'absent',type:'armor'}}),'unbound-item-target'],
 [row(4,{target:{ownerId,itemId:'shield1',type:'shield'}}),'unsupported-item-binding'],
 [row(4,{ownership:'replacement-reviewed'}),'unresolved-item-ownership'],
 [row(4,{predicate:{not:{option:'unknown'}}}),'unknown-item-predicate'],
 [row(4,{order:0}),'ambiguous-item-order'],
] as const){
 const bad=projectOwnedItemAlterations(ownerId,inventory,[...rows,invalid],scope);
 assert.equal(bad.issues[0].code,code);assert.deepEqual(bad.items,inventory);assert.deepEqual(bad.trace,[]);
}
assert.equal(projectOwnedItemAlterations(ownerId,[{...armor,provenance:'baked'},other,shield],rows,scope).issues[0].code,'unsupported-item-binding');
assert.equal(projectOwnedItemAlterations(ownerId,[armor,armor],rows,scope).issues[0].code,'invalid-item-inventory');
assert.equal(projectOwnedItemAlterations(ownerId,inventory,rows,i=>({...scope(i),itemInstanceId:'other'})).issues[0].code,'unknown-item-context');
assert.equal(projectOwnedItemAlterations(ownerId,inventory,[row(0),row(0)],scope).issues[0].code,'invalid-item-source');

// Exact intrinsic feature suppression, independent relationship authority.
const ids=['feats:A','feats:B','feats:C','feats:D'];
const relation=(from:string,to:string)=>{const relationshipId=from+'/relationship:'+JSON.stringify(['system','subfeatures','suppressedFeatures',0]);return {relationshipId,target:{documentId:to,fingerprint,referenceId:relationshipId,identity:'exact-id' as const}};};
const root=(documentId:string,targets:string[]=[]):ReviewedSuppressionRoot=>({documentId,revision,fingerprint,reviewId:'fixture only',relationships:targets.map(t=>relation(documentId,t))});
const catalog=[root(ids[0],[ids[1]]),root(ids[1],[ids[2]]),root(ids[2]),root(ids[3],[ids[1]])];
const acquired=ids.map(id=>stamp(id));
const p=projectReviewedSuppression(ownerId,acquired,catalog);
assert.deepEqual(p.issues,[]);
assert.deepEqual(p.suppressed,[{instanceId:ids[1],by:[ids[0],ids[3]]}]);
assert.deepEqual(p.sources.map(s=>s.acquisition.activation),['active','inactive','active','active']);
const one=projectReviewedSuppression(ownerId,acquired.slice(1),catalog);
assert.deepEqual(one.suppressed,[{instanceId:ids[1],by:[ids[3]]}]);
const removed=projectReviewedSuppression(ownerId,acquired.slice(1,3),catalog);
assert.deepEqual(removed.suppressed,[{instanceId:ids[2],by:[ids[1]]}]);
assert.equal(removed.sources[0].acquisition.instanceId,ids[1]);
assert.deepEqual(projectReviewedSuppression(ownerId,[acquired[2]],catalog).suppressed,[]);
assert.equal(projectReviewedSuppression(ownerId,acquired,[...catalog.slice(0,2),root(ids[2],[ids[0]]),catalog[3]]).issues[0].code,'suppression-cycle');
assert.equal(projectReviewedSuppression(ownerId,acquired,catalog.slice(0,3)).issues[0].code,'incomplete-suppression-root');
assert.equal(projectReviewedSuppression(ownerId,acquired,[{...catalog[0],fingerprint:'b'.repeat(64)},...catalog.slice(1)]).issues[0].code,'incomplete-suppression-root');
assert.deepEqual(acquired.map(s=>s.acquisition.activation),['active','active','active','active']);
const wrongPath=ids[0]+'/relationship:'+JSON.stringify(['system','selfEffect','uuid']);
assert.equal(projectReviewedSuppression(ownerId,acquired,[{...catalog[0],relationships:[{relationshipId:wrongPath,target:{...catalog[0].relationships[0].target,referenceId:wrongPath}}]},...catalog.slice(1)]).issues[0].code,'invalid-suppression-target');
const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',3));
const feats=ids.map(id=>({id:'fixture:'+id,name:id,category:'General',level:1,summary:'fixture',ruleStatus:'custom'} as ImportedFeat));
const approvals=feats.map((f,i)=>({ownerId:sheet.id,acquisitionId:ids[i],documentId:ids[i],revision,fingerprint,selectionKey:featSelectionKey(f)}));
const linked={...sheet,feats:feats.map((f,i)=>attachReviewedFeatSource(f,approvals[i].acquisitionId,approvals[i]))};
const projected=collectReviewedFeatSuppression(linked,approvals,catalog);
assert.deepEqual(projected.issues,[]);assert.deepEqual(projected.suppressed,p.suppressed);
assert.deepEqual(collectReviewedFeatSuppression(JSON.parse(JSON.stringify(linked)),approvals,catalog),projected);
assert.equal(collectReviewedFeatSuppression({...linked,id:'copied-character'},approvals,catalog).issues[0].code,'stale-feat-source');
assert.deepEqual(collectReviewedFeatSuppression({...linked,feats:linked.feats.slice(1,3)},approvals,catalog).suppressed,removed.suppressed);

const dir=process.env.PF2EDM_DERIVED_REFERENCE;
if(dir){
 const raw=JSON.parse(readFileSync(resolve(dir,'runtime-equipment-pilot-rules.json'),'utf8')) as {revision:string;records:{id:string;name:string;file:string;system:{rules:Record<string,unknown>[]}}[]};
 const rec=raw.records.find(r=>r.id==='spell-effects:GnWkI3T3LYRlm3X8')!;
 assert.equal(raw.revision,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
 const digest=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
 const [choice,...alterations]=rec.system.rules;
 assert.equal(choice.key,'ChoiceSet');assert.equal(choice.flag,'weapon');assert.deepEqual(choice.choices,{ownedItems:true,types:['weapon']});
 const value:ContextualNumber={op:'ternary',test:{operator:'gte',args:[{fact:'effect:rank'},{constant:9}]},args:[{constant:3},{op:'ternary',test:{operator:'gte',args:[{fact:'effect:rank'},{constant:6}]},args:[{constant:2},{constant:1}]}]};
 const root:ReviewedRunicRoot={source:{id:rec.id,kind:'spell',name:rec.name,origin:'foundryvtt/pf2e@'+raw.revision+':'+rec.file},revision:raw.revision,fingerprint:digest(rec),reviewId:'pinned experimental source fixture',inventory:rec.system.rules.map((r,i)=>({id:rec.id+'/rule:'+i,rawFingerprint:digest(r)})),
  choice:{id:rec.id+'/rule:0',rawFingerprint:digest(choice),flag:'weapon',selection:'owned-weapon-instance'},rows:alterations.map((r,i)=>{
   assert.equal(r.key,'ItemAlteration');assert.equal(r.mode,'upgrade');assert.equal(r.itemId,'{item|flags.system.rulesSelections.weapon}');assert.equal(r.fromEquipment,false);
   assert.equal(r.value,'ternary(gte(@item.level,9),3,ternary(gte(@item.level,6),2,1))');
   assert.ok(r.property==='runes-potency'||r.property==='runes-striking');
   return {id:rec.id+'/rule:'+(i+1),rawFingerprint:digest(r),property:r.property,priority:140,order:i,value};
  })};
 const base={id:'sword',name:'Sword',group:'sword',attackBonus:10,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[],potency:0} satisfies WeaponAttack;
 const second={...base,id:'second'};
 const apply=(rank:number,weaponId=base.id,originId='caster'):ReviewedRunicApplication=>({applicationId:JSON.stringify([rank,weaponId,originId]),ownerId,originId,weaponId,rank,documentId:'spell-effects:GnWkI3T3LYRlm3X8',revision:root.revision,fingerprint:root.fingerprint});
 const condition=(a:ReviewedRunicApplication):ConditionInstance=>({name:'Runic Weapon',expiresOnId:a.originId,expiresAt:'start',weaponId:a.weaponId,value:a.rank,durationRounds:10});
 let cases=0;
 for(let rank=1;rank<=10;rank++)for(let potency=0;potency<=3;potency++)for(let dice=1;dice<=5;dice++){
  const w={...base,potency,damageDice:dice},app=apply(rank),actor={id:ownerId,weapons:[w,second],conditions:[condition(app)]};
  const result=shadowReviewedRunicWeapons(actor,root,[app]);
  assert.deepEqual(result.projection.issues,[],JSON.stringify(result.projection.issues));assert.deepEqual(result.weapons,[effectiveRunicWeapon(w,rank),second]);
  assert.deepEqual(shadowReviewedRunicWeapons({...actor,conditions:[]},root,[app]).weapons,actor.weapons);
  assert.deepEqual(shadowReviewedRunicWeapons(JSON.parse(JSON.stringify(actor)),root,[app]).weapons,result.weapons);
  assert.equal(shadowReviewedRunicWeapons(actor,root,[]).projection.issues[0].code,'unresolved-runic-application');
  cases++;
 }
 const low=apply(1),high=apply(6),otherApp=apply(9,'second');
 const actor={id:ownerId,weapons:[base,second],conditions:[condition(low),condition(high),condition(otherApp)]};
 const full=shadowReviewedRunicWeapons(actor,root,[low,high,otherApp]);
 assert.deepEqual(full.weapons,[effectiveRunicWeapon(base,6),effectiveRunicWeapon(second,9)]);
 assert.deepEqual(shadowReviewedRunicWeapons({...actor,conditions:[condition(low)]},root,[low,high,otherApp]).weapons,[effectiveRunicWeapon(base,1),second]);
 assert.equal(shadowReviewedRunicWeapons({...actor,conditions:[condition(low),condition(low)]},root,[low]).projection.issues[0].code,'invalid-runic-application');
 assert.equal(shadowReviewedRunicWeapons({...actor,weapons:[{...base,potency:undefined},second]},root,[low,high,otherApp]).projection.issues[0].code,'invalid-runic-application');
 assert.equal(shadowReviewedRunicWeapons({...actor,weapons:[{...base,traits:['Unarmed']},second]},root,[low,high,otherApp]).projection.issues[0].code,'invalid-runic-application');
 assert.equal(shadowReviewedRunicWeapons({...actor,conditions:[{...condition(low),expiresAt:'end'}]},root,[low]).projection.issues[0].code,'unresolved-runic-application');
 assert.equal(shadowReviewedRunicWeapons({...actor,conditions:[{...condition(low),durationRounds:0}]},root,[low]).projection.issues[0].code,'unresolved-runic-application');
 assert.equal(shadowReviewedRunicWeapons({...actor,conditions:[condition(low)]},{...root,rows:root.rows.map(r=>({...r,value:{constant:5}}))},[low]).projection.issues[0].code,'invalid-runic-tier');
 console.log('Pinned Runic Weapon shadow parity: '+cases+' rank/potency/dice cases, exact weapon targets, overlap, expiry/removal, JSON and invalid evidence passed.');
}
console.log('Typed item alteration and reviewed feature suppression: isolated instances, atomic failure, shared suppression, restoration, cycle rejection passed.');
