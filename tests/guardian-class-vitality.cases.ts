import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {ensureDailyResources} from '../src/lib/dailyResources';
// Guardian Tough To Kill's mandatory Diehard grant is not a general slot.
import {nativeDiehardAcquisition,dyingMaximum,diehardCheckpointIssue} from '../src/lib/rules/integration/dyingState';
import {sessionDeathMaximum} from '../src/lib/rules/integration/sessionVitality';
import type {Combatant} from '../src/types/pf2e';
const guardianThree=buildCharacterSheetFromDraft(createRecommendedDraft('Guardian',3));
const guardianProof=nativeDiehardAcquisition(guardianThree);
assert.ok(guardianProof?.slotLabel.startsWith('class-edge:'));
const guardianLive={id:'comb-pc-'+guardianThree.id,sourceCharacterId:guardianThree.id,side:'pc',className:'Guardian',level:3,feats:guardianThree.feats,diehardAcquisition:guardianProof} as Combatant;
assert.equal(dyingMaximum(guardianLive),5);
assert.equal(sessionDeathMaximum(guardianThree),5);
const guardianAuthority=new Map([[guardianLive.id,guardianProof!]]);
assert.equal(diehardCheckpointIssue(guardianLive,guardianAuthority),undefined);
const noParent={...guardianLive,feats:guardianThree.feats.filter(f=>f.publishedFeatSourceId!=='class-features:U9t3cmF4eXFiF7oI')};
assert.equal(dyingMaximum(noParent),4);
assert.ok(diehardCheckpointIssue(noParent,guardianAuthority));
assert.equal(dyingMaximum({...guardianLive,level:2}),4);
assert.equal(dyingMaximum({...guardianLive,className:'Fighter'}),4);


import {dailyOwnedResourceDefinitions,spendDailyOwnedResource} from '../src/lib/rules/integration/dailyOwnedResources';
import {refreshDailyResources} from '../src/lib/dailyResources';
import {bindPhysicalWeaponSource} from '../src/lib/rules/integration/actorSourceInventory';
import {lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import type {InventoryItemEntry,WeaponAttack} from '../src/types/pf2e';
const guardianDaily=ensureDailyResources(guardianThree);
const guardianDailyDef=dailyOwnedResourceDefinitions(guardianThree);
assert.equal(guardianDailyDef.length,1);
assert.equal(guardianDaily.ownedPools?.[0].current,1);
const guardianSpent=spendDailyOwnedResource(guardianThree,guardianDaily,guardianDailyDef[0].sourceId,guardianDailyDef[0].slug,1);
assert.ok(guardianSpent);
assert.equal(ensureDailyResources({...guardianThree,daily:JSON.parse(JSON.stringify(guardianSpent))}).ownedPools?.[0].current,0);
assert.equal(spendDailyOwnedResource(guardianThree,guardianSpent,guardianDailyDef[0].sourceId,guardianDailyDef[0].slug,1),undefined);
assert.equal(refreshDailyResources(guardianThree,guardianSpent).ownedPools?.[0].current,1);
assert.equal(dailyOwnedResourceDefinitions({...guardianThree,feats:noParent.feats??[]}).length,0);
const weaponRecord=lookupEquipmentByName('Longsword');
assert.ok(weaponRecord);
const boundWeapon={id:'weapon-a',equipmentSourceId:weaponRecord.id,handsRequired:1} as WeaponAttack;
const otherWeapon={...boundWeapon,id:'weapon-b'};
const weaponItem:InventoryItemEntry={id:'item-a',name:'Longsword',quantity:1,category:'weapon',carryState:'held',equipmentSourceId:weaponRecord.id,linkedWeaponId:boundWeapon.id};
const weaponSheet={...guardianThree,weapons:[boundWeapon,otherWeapon],inventory:[weaponItem,{...weaponItem,id:'item-b',linkedWeaponId:otherWeapon.id}]};
const weaponActor={...guardianLive,weapons:[boundWeapon,otherWeapon],heldWeaponHands:{[boundWeapon.id]:1}};
const weaponBinding={itemId:weaponItem.id,documentId:weaponRecord.id};
const boundSource=bindPhysicalWeaponSource(weaponSheet,weaponActor,weaponBinding);
assert.equal(boundSource?.itemInstanceId,boundWeapon.id);
assert.equal(boundSource?.activation,'active');
assert.equal(bindPhysicalWeaponSource(weaponSheet,weaponActor,{...weaponBinding,itemId:'item-b'})?.activation,'inactive');
assert.equal(bindPhysicalWeaponSource(weaponSheet,{...weaponActor,heldWeaponHands:{}},weaponBinding)?.activation,'inactive');
assert.equal(bindPhysicalWeaponSource(weaponSheet,{...weaponActor,sourceCharacterId:'foreign'},weaponBinding),undefined);

// The mandatory Guardian pool prevents the first eligible Dying increase,
// not massive damage or an ordinary successful recovery.
import {dyingAfterDamage,settleDyingRecovery} from '../src/lib/rules/integration/dyingState';
const toughActor:Combatant={...guardianLive,daily:guardianDaily,currentHp:0,maxHp:40,tempHp:0,conditions:[{name:'Wounded',value:2}],defeated:false};
const firstTough=dyingAfterDamage(toughActor,false);
assert.equal(firstTough.value,2);
assert.equal(firstTough.dead,false);
assert.equal(firstTough.daily?.ownedPools?.[0].current,0);
assert.equal(toughActor.daily?.ownedPools?.[0].current,1);
const recovering={...toughActor,conditions:[{name:'Dying' as const,value:2}]};
const prevented=settleDyingRecovery(recovering,'failure');
assert.equal(prevented.value,2);
assert.equal(prevented.actor.daily?.ownedPools?.[0].current,0);
assert.equal(settleDyingRecovery(prevented.actor,'failure').value,3);
assert.equal(settleDyingRecovery(recovering,'success').actor.daily?.ownedPools?.[0].current,1);
assert.equal(dyingAfterDamage({...toughActor,daily:guardianSpent},false).value,3);

import {planSessionRecoveryRound,settleTreatmentVitality} from '../src/lib/rules/integration/sessionVitality';
{
 const id=guardianThree.id,party=[guardianThree],hp={[id]:0},conditions={[id]:[{name:'Dying' as const,value:2}]},heroPoints={[id]:0};
 const first=planSessionRecoveryRound(party,hp,conditions,heroPoints,[],()=>5,{[id]:guardianDaily})!;
 assert.equal(first.conditions[id].find(c=>c.name==='Dying')?.value,2);
 assert.equal(first.daily[id].ownedPools?.[0].current,0);
 const second=planSessionRecoveryRound(party,hp,first.conditions,heroPoints,[],()=>5,first.daily)!;
 assert.equal(second.conditions[id].find(c=>c.name==='Dying')?.value,3);
 const treatment=settleTreatmentVitality(guardianThree,1,[{name:'Wounded',value:2}],0,5,false,5,{sheet:guardianThree,daily:guardianDaily});
 assert.equal(treatment.conditions.find(c=>c.name==='Dying')?.value,2);
 assert.equal(treatment.daily?.ownedPools?.[0].current,0);
}
