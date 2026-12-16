import {expectedEidolonArmor} from '../src/lib/rules/imports/eidolonEquipment';
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {EIDOLON_PRESETS} from '../src/lib/pf2eCompanions';
import {initializeCombatants,resolveEffectiveSave} from '../src/lib/combatEngine';
import {expectedWornSaveAcquisitions} from '../src/lib/rules/imports/wornItemModifiers';
import {wornSaveOwnershipIssue} from '../src/lib/rules/imports/wornSaveModifiers';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import type {CharacterSheet,CombatEncounterData,Combatant} from '../src/types/pf2e';
const encounter={id:'shared-resilient',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
const keys=['fortitude','reflex','will'] as const;
function checkpoint(state:Combatant[]):EncounterCheckpoint{
 return {version:1,identity:'shared-resilient',snapshot:initialCombatantSnapshot(state),ownerId:state[0].id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
}
for(const preset of EIDOLON_PRESETS)for(const level of [1,3,5,8,14,20]){
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',level),subclassName:preset.subtype,attachCompanion:true,companionKind:'eidolon'});
 const comp=base.companions!.find(c=>c.kind==='eidolon')!;
 for(const tier of [0,1,2,3] as const){
  const sheet:CharacterSheet={...base,passiveSaveBase:'pathbuilder-resilient-v1',passiveItemBase:'pathbuilder-skill-perception-v1',armorResilient:tier,saves:{fortitude:base.saves.fortitude+tier,reflex:base.saves.reflex+tier,will:base.saves.will+tier}};
  const actors=initializeCombatants([sheet],encounter,[]);
  const eid=actors.find(c=>c.id==='comb-comp-'+comp.id)!;
  const proof=eid.wornSaveAcquisition!;
  const expected=expectedWornSaveAcquisitions([sheet]);
  assert.equal(proof.companionId,comp.id);
  assert.equal(proof.characterId,sheet.id);
  assert.deepEqual(proof.sourceIds,[]);
  assert.equal(wornSaveOwnershipIssue(eid,expected),undefined);
  const restored=decodeEncounterCheckpoint(JSON.stringify(checkpoint(actors)),'shared-resilient',new Map(),expected,undefined,undefined,expectedEidolonArmor([sheet])).snapshot.state.find(c=>c.id===eid.id)!;
  for(const save of keys){
   assert.equal(eid.saves[save],comp.saves[save]+tier);
   for(const item of [0,1,2,3,4]){
    const extra=[{source:'fixture:item',type:'item' as const,value:item},{source:'fixture:status',type:'status' as const,value:1}];
    assert.equal(resolveEffectiveSave(restored,save,extra).total,comp.saves[save]+Math.max(item,tier)+1);
   }
  }
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actors.map(c=>c.id===eid.id?{...c,wornSaveAcquisition:undefined}:c))),'shared-resilient',new Map(),expected,undefined,undefined,expectedEidolonArmor([sheet])),/Missing expected linked save acquisition/);
  const changed={...sheet,armorResilient:((tier+1)%4) as 0|1|2|3};
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actors)),'shared-resilient',new Map(),expectedWornSaveAcquisitions([changed]),undefined,undefined,expectedEidolonArmor([sheet])),/differs from character sheet/);
  assert.ok(wornSaveOwnershipIssue({...eid,masterCombatantId:'foreign'},expected));
  assert.ok(wornSaveOwnershipIssue({...eid,companionKind:'familiar'},expected));
  assert.ok(wornSaveOwnershipIssue({...eid,wornSaveAcquisition:{...proof,companionId:'foreign'}},expected));
  assert.equal(expectedWornSaveAcquisitions([{...sheet,passiveSaveBase:undefined}]).has(eid.id),false);
  assert.equal(expectedWornSaveAcquisitions([{...sheet,companions:[{...comp,saves:{...comp.saves,will:comp.saves.will+1}}]}]).has(eid.id),false);
  assert.equal(expectedWornSaveAcquisitions([{...sheet,companions:[{...comp,eidolonArmorBase:undefined}]}]).has(eid.id),false);
  assert.equal(expectedWornSaveAcquisitions([sheet,{...sheet,id:'duplicate-owner'}]).has(eid.id),false);
 }
}
console.log('Shared resilient: 120 owner/rune profiles, three saves, item/status stacking, checkpoint and ownership rejection passed.');

import {CONSTRUCT_HEART} from '../src/lib/rules/integration/eidolonFeatures';
import {persistentRecoveryDC} from '../src/lib/rules/integration/persistentDamage';
import {firstAidRequest,dispatchCombatAction,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {ensureCharacterInventory} from '../src/lib/inventoryState';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
{
 const summoner=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',3),subclassName:'Construct Eidolon',attachCompanion:true,companionKind:'eidolon',companionSubtype:'Construct Eidolon',selectedFeats:[]});
 const kyra=createStarterRoster(1).find(p=>p.id==='iconic-kyra')!;
 const inventory=ensureCharacterInventory(kyra);
 const kit=inventory.find(i=>i.equipmentSourceId==='equipment:s1vB3HdXjMigYAnY')!;
 assert.ok(kit);
 const healerSheet={...kyra,inventory:inventory.map(i=>i.id===kit.id?{...i,carryState:'worn' as const}:i)};
 const board={...encounter,pcSpawns:[{x:1,y:1},{x:4,y:1}]};
 const initial=initializeCombatants([summoner,healerSheet],board,[]);
 const companion=initial.find(c=>c.companionKind==='eidolon')!;
 const summonerActor=initial.find(c=>c.id===companion.masterCombatantId)!;
 const healer=initial.find(c=>c.sourceCharacterId===kyra.id)!;
 assert.equal(companion.eidolonFeatureSourceId,CONSTRUCT_HEART);
 assert.equal(persistentRecoveryDC(companion,'bleed'),10);
 assert.equal(persistentRecoveryDC(companion,'bleed',true),5);
 assert.equal(persistentRecoveryDC(companion,'fire',true),10);
 assert.equal(persistentRecoveryDC(summonerActor,'bleed',true),10);
 assert.equal(persistentRecoveryDC({...companion,eidolonFeatureSourceId:undefined},'bleed',true),10);
 const bleed={name:'Persistent Damage' as const,damageType:'bleed',damageFormula:'1d4',spellDC:18,sourceId:'fixture',applicationId:'construct-bleed'};
 const medic={...healer,x:1,y:1,actionsRemaining:3,heldWeaponHands:{},heldItemHands:{},shieldHeld:false,carriedItems:ordinaryCombatItems(healerSheet),skills:{...healer.skills,medicine:10}};
 const patient={...companion,x:2,y:1,conditions:[bleed]};
 const owner={...summonerActor,x:3,y:1,conditions:[bleed]};
 const tileMap=new Map();
 const geometry={encounter:board,tileMap,strike:{encounter:board,tileMap,round:1,nowSeconds:0,turnOwnerId:medic.id,lightSources:[],darknessZones:[],defensiveWindows:true,outcomeWindows:true}};
 const request=firstAidRequest('construct-heart-aid',medic.id,patient.id,'stop-bleeding');
 const snapshot=initialCombatantSnapshot([medic,patient,owner]);
 const preview=previewBasicAction(snapshot,request,geometry);
 assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview));
 const run=(values:number[],target=patient)=>{
  let index=0;
  return dispatchCombatAction(initialCombatantSnapshot([medic,target,owner]),request,0,geometry,{next:()=>{const value=values[index++];assert.notEqual(value,undefined);return value;}}).snapshot;
 };
 const success=run([.95,.20]);
 assert.equal(success.receipts[0]?.status,'completed');
 assert.equal(success.state.find(c=>c.id===medic.id)?.actionsRemaining,1);
 assert.equal(success.state.find(c=>c.id===patient.id)?.conditions.some(c=>c.damageType==='bleed'),false);
 assert.equal(success.state.find(c=>c.id===owner.id)?.conditions.some(c=>c.damageType==='bleed'),true);
 assert.equal(success.state.find(c=>c.id===patient.id)?.currentHp,patient.currentHp);
 assert.equal(success.state.find(c=>c.id===owner.id)?.currentHp,owner.currentHp);
 const failedFlat=run([.95,.15]);
 assert.equal(failedFlat.state.find(c=>c.id===patient.id)?.conditions.some(c=>c.damageType==='bleed'),true);
 const ordinary=run([.95,.20],{...patient,eidolonFeatureSourceId:undefined});
 assert.equal(ordinary.state.find(c=>c.id===patient.id)?.conditions.some(c=>c.damageType==='bleed'),true);
 const criticalFailure=run([0,.5]);
 assert.equal(criticalFailure.receipts[0]?.status,'completed');
 const damagedPatient=criticalFailure.state.find(c=>c.id===patient.id)!;
 const damagedOwner=criticalFailure.state.find(c=>c.id===owner.id)!;
 assert.ok(damagedPatient.currentHp<patient.currentHp);
 assert.equal(damagedPatient.currentHp,damagedOwner.currentHp);
 assert.ok(damagedPatient.conditions.some(c=>c.damageType==='bleed'));
 const missingOwner=previewBasicAction(initialCombatantSnapshot([medic,patient]),request,geometry);
 assert.ok(missingOwner.route==='resolver'&&!missingOwner.result.allowed);
}
