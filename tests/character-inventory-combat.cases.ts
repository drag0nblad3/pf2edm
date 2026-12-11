import assert from 'node:assert/strict';
import {inventoryEncumbrance,INVENTORY_BULK_SOURCE} from '../src/lib/inventoryEncumbrance';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {combatStatusPenalty} from '../src/lib/rules/integration/combatConditionModifiers';
import {ordinaryCombatItems,changeOrdinaryHeldItem,expectedCarriedItems,carriedItemCheckpointIssue,combatCarrySettlement,applyCombatCarrySettlement} from '../src/lib/combatCarriedItems';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem,ensureCharacterInventory,initialHeldEquipmentFromSheet} from '../src/lib/inventoryState';
import type {CharacterSheet} from '../src/types/pf2e';
// Inventory-generated Encumbered uses the existing Speed and Clumsy consumers.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const pc:CharacterSheet={...base,size:'Medium',inventory:[{id:'heavy-cargo',name:'Heavy cargo',category:'other',quantity:1,carryState:'stowed',bulk:30,bulkVerified:true}],equipment:[],weapons:[],shield:undefined,consumables:[],feats:[],specials:[]};
 const burden=inventoryEncumbrance(pc);assert.ok(burden);assert.equal(burden.sourceId,INVENTORY_BULK_SOURCE);
 const actor={id:'pc',side:'pc',conditions:[burden],speedFt:25,level:1,feats:[],playerSpecials:[],weapons:[],attributes:pc.attributes} as unknown as import('../src/types/pf2e').Combatant;
 assert.equal(movementAllowanceFt(actor,[actor],'stride'),15);
 assert.equal(combatStatusPenalty(actor,'skill-dex'),1);
 assert.equal(inventoryEncumbrance({...pc,inventory:pc.inventory!.map(i=>({...i,carryState:'dropped'}))}),undefined);
 assert.equal(inventoryEncumbrance({...pc,inventory:pc.inventory!.map(i=>({...i,bulkVerified:false}))}),undefined);
}

{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none'});
 const added=addInventoryItem(base,{name:'Audit Torch',category:'held',carryState:'stowed',hands:1,bulk:0.1});assert.ok(added.ok);
 const pc=added.sheet,items=ordinaryCombatItems(pc),torch=items.find(i=>i.name==='Audit Torch');assert.ok(torch);
 const held=initialHeldEquipmentFromSheet(pc,pc.weapons);
 const actor={id:'comb-pc-'+pc.id,sourceCharacterId:pc.id,side:'pc',weapons:pc.weapons,...held,carriedItems:items,armorCheck:expectedCarriedItems([pc]).get('comb-pc-'+pc.id)?.armorCheck,combatBulkBasis:expectedCarriedItems([pc]).get('comb-pc-'+pc.id)?.bulk} as import('../src/types/pf2e').Combatant;
 assert.equal(carriedItemCheckpointIssue([actor],expectedCarriedItems([pc])),undefined);
 assert.ok(carriedItemCheckpointIssue([{...actor,heldItemHands:{unknown:1}}],expectedCarriedItems([pc])));
 const drawn=changeOrdinaryHeldItem(actor,torch.id,true);assert.ok(drawn);assert.equal(drawn.freeHands,0);
 const next=applyCombatCarrySettlement(pc,combatCarrySettlement({...actor,...drawn})!);
 assert.equal(ensureCharacterInventory(next).find(i=>i.id===torch.id)?.carryState,'held');
 const stowed=changeOrdinaryHeldItem({...actor,...drawn},torch.id,false);assert.ok(stowed);assert.equal(stowed.freeHands,1);
 assert.equal(changeOrdinaryHeldItem(actor,'unknown',true),null);
}


import {battleMedicineToolkit,combatToolkitCheck} from '../src/lib/rules/integration/combatToolkits';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {previewBattleMedicine,planBattleMedicine,settleBattleMedicineUse} from '../src/lib/rules/integration/battleMedicinePlan';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
import {conditionTreatmentChoices} from '../src/lib/rules/integration/nativeConditionTreatment';
import {settleCombatConditionGrants} from '../src/lib/rules/integration/combatConditionGrants';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import {preventativeTreatmentRequest,firstAidRequest,doctorsFirstAidVisitRequest,doctorsConditionVisitRequest,treatConditionRequest,doctorsVisitationRequest,battleMedicineRequest,dispatchCombatAction,initialCombatantSnapshot,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {applyBattleMedicineChange} from '../src/lib/rules/integration/nativeBattleMedicine';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
{
 const pc=createStarterRoster(1).find(p=>p.id==='iconic-kyra')!;
 const inventory=ensureCharacterInventory(pc),kit=inventory.find(i=>i.equipmentSourceId==='equipment:s1vB3HdXjMigYAnY')!;
 assert.ok(kit);
 const projected={...pc,inventory:inventory.map(i=>i.id===kit.id?{...i,carryState:'worn' as const}:i)};
 const actor={id:'comb-pc-'+pc.id,side:'pc',level:pc.level,skills:Object.fromEntries(Object.entries(pc.skills).map(([k,v])=>[k,v.modifier])),skillRanks:Object.fromEntries(Object.entries(pc.skills).map(([k,v])=>[k,v.profRank])),playerAttributes:pc.attributes,conditions:[],weapons:[],heldWeaponHands:{},shieldHeld:false,carriedItems:ordinaryCombatItems(projected),feats:[]} as unknown as import('../src/types/pf2e').Combatant;
 assert.equal(battleMedicineToolkit(actor)?.sourceId,kit.equipmentSourceId);
 assert.equal(battleMedicineToolkit({...actor,heldWeaponHands:{weapon:2}}),undefined);
 assert.equal(changeOrdinaryHeldItem(actor,kit.id,true),null);
 assert.equal(combatCarrySettlement(actor)?.ordinary.some(i=>i.itemId===kit.id),false);
 const stowed={...projected,inventory:projected.inventory.map(i=>i.id===kit.id?{...i,carryState:'stowed' as const}:i)};
 const stowedActor={...actor,carriedItems:ordinaryCombatItems(stowed)};
 assert.equal(battleMedicineToolkit(stowedActor),undefined);
 const drawn=changeOrdinaryHeldItem(stowedActor,kit.id,true);assert.ok(drawn);
 assert.equal(battleMedicineToolkit({...stowedActor,...drawn})?.sourceId,kit.equipmentSourceId);
 const expanded={...projected,inventory:projected.inventory.map(i=>i.id===kit.id?{...i,name:"Healer's Toolkit (Expanded)",equipmentSourceId:'equipment:SGkOHFyBbzWdBk8D'}:i),equipment:projected.equipment.map(n=>n===kit.name?"Healer's Toolkit (Expanded)":n)};
 const improved={...actor,carriedItems:ordinaryCombatItems(expanded)};
 assert.equal(combatToolkitCheck(improved,'medicine',battleMedicineToolkit(improved)!),pc.skills.medicine.modifier+1);
 // The board and future subordinate activities can use exactly this planner.
 const medic={...actor,x:1,y:1,level:4,skills:{medicine:10},skillRanks:{medicine:4 as const},feats:[classifyImportedFeat('Battle Medicine','Skill',1),classifyImportedFeat('Medic Dedication','Archetype',2),classifyImportedFeat('Assurance (Medicine)','Skill',2)],battleMedicineUsedOn:[]};
 const patient={...actor,id:'patient',x:2,y:1,level:4,feats:[],currentHp:1};
 const grid=new Map();
 const plan=planBattleMedicine(medic,patient,grid,1,0,20,false,sides=>sides===20?10:4);
 assert.ok(plan.ok,JSON.stringify(plan));assert.equal(plan.check.degree,'success');assert.equal(plan.heal,23);
 const used=settleBattleMedicineUse(medic,patient,plan,1,0);
 assert.deepEqual(used.battleMedicineUsedOn,['patient']);
 assert.equal(previewBattleMedicine(used,patient,grid,2,6).ok,true,'Medic can override one immune patient');
 const override=planBattleMedicine(used,patient,grid,2,6,20,false,sides=>sides===20?10:4);
 assert.ok(override.ok);assert.equal(override.medicOverride,true);
 const spent=settleBattleMedicineUse(used,patient,override,2,6);
 assert.equal(previewBattleMedicine(spent,patient,grid,3,12).ok,false);
 let rolls=0;
 const assured=planBattleMedicine(medic,patient,grid,1,0,15,true,sides=>{assert.equal(sides,8);rolls++;return 4;});
 assert.ok(assured.ok);assert.equal(assured.check.total,18);assert.equal(rolls,2);
 assert.equal(planBattleMedicine(medic,{...patient,x:8},grid,1,0,20,false,()=>{throw Error('out of reach must not roll');}).ok,false);
 assert.equal(planBattleMedicine(medic,patient,grid,1,0,30,false,()=>{throw Error('invalid DC must not roll');}).ok,false);
 assert.equal(previewBattleMedicine({...medic,heldWeaponHands:{weapon:2}},patient,grid,1,0).ok,false);
 // Use initialized combatants for the registered resolver, not the
 // minimal planner fixture. Native costs and actual HP are journaled.
 const encounter:CombatEncounterData={id:'native-medicine',title:'Medicine',subtitle:'Fixture',description:'Treatment',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,terrainTiles:[],pcSpawns:[{x:1,y:1},{x:2,y:1}],ambientLight:'bright',enemies:[]};
 const initial=initializeCombatants([{...projected,id:'medic'},{...projected,id:'patient'}],encounter,[]);
 const m0=initial.find(c=>c.sourceCharacterId==='medic')!,p0=initial.find(c=>c.sourceCharacterId==='patient')!;
 const m={...m0,x:1,y:1,level:4,skills:{...m0.skills,medicine:10},skillRanks:{...m0.skillRanks,medicine:4 as const},feats:medic.feats,heldWeaponHands:{},heldItemHands:{},shieldHeld:false,carriedItems:medic.carriedItems,actionsRemaining:3,battleMedicineUsedOn:[]};
 const p={...p0,x:2,y:1,maxHp:50,currentHp:1,feats:[]};
 const snapshot=initialCombatantSnapshot([m,p]);
 const strike={encounter,tileMap:grid,round:1,nowSeconds:0,turnOwnerId:m.id,lightSources:[],darknessZones:[],defensiveWindows:true,outcomeWindows:true};
 const geometry={encounter,tileMap:grid,strike};
 const req=battleMedicineRequest('native-treat',m.id,p.id,20);
 const preview=previewBasicAction(snapshot,req,geometry);assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview));
 const result=dispatchCombatAction(snapshot,req,0,geometry,{next:()=>0.45}).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 assert.equal(result.state.find(c=>c.id===m.id)?.actionsRemaining,2);
 assert.equal(result.state.find(c=>c.id===p.id)?.currentHp,24);
 assert.deepEqual(result.state.find(c=>c.id===m.id)?.battleMedicineUsedOn,[p.id]);
 assert.equal(snapshot.state[1].currentHp,1);
 const receipt=result.receipts[0].changes.find(c=>c.type==='medicine.treatment')!;
 assert.ok(receipt);
 assert.throws(()=>applyBattleMedicineChange([m,p],{...receipt,data:{...receipt.data,heal:999}},strike),/replay mismatch/);
 const failed=dispatchCombatAction(snapshot,battleMedicineRequest('failed-treatment',m.id,p.id,20),0,geometry,{next:()=>0}).snapshot;
 assert.equal(failed.receipts[0]?.status,'completed');
 assert.equal(failed.state.find(c=>c.id===p.id)?.currentHp,0);
 assert.equal(failed.state.find(c=>c.id===m.id)?.actionsRemaining,2);
 const out=initialCombatantSnapshot([m,{...p,x:6}]);
 const rejected=dispatchCombatAction(out,battleMedicineRequest('too-far',m.id,p.id,20),0,geometry,{next:()=>{throw Error('Invalid treatment rolled');}}).snapshot;
 assert.equal(rejected.revision,0);
 const healer={...m,level:6,skillRanks:{...m.skillRanks,diplomacy:2 as const},feats:[...m.feats!,classifyImportedFeat('Treat Condition','Archetype',4),classifyImportedFeat('Holistic Care','Archetype',6)]};
 const patientWithCondition={...p,conditions:[...p.conditions,{name:'Clumsy' as const,value:2,sourceId:'spellcaster',applicationId:'cast1',counteractTarget:{kind:'spell' as const,rank:2,dc:20}},{name:'Frightened' as const,value:2,sourceId:'spellcaster',applicationId:'cast2',counteractTarget:{kind:'spell' as const,rank:2,dc:20}}]};
 const treatments=conditionTreatmentChoices(healer,patientWithCondition);
 assert.equal(treatments.length,2);
 assert.equal(conditionTreatmentChoices({...healer,feats:healer.feats.filter(f=>f.name!=='Holistic Care')},patientWithCondition).length,1);
 const treat=treatConditionRequest('treat-condition',healer.id,patientWithCondition.id,treatments[0].id);
 const treated=dispatchCombatAction(initialCombatantSnapshot([healer,patientWithCondition]),treat,0,geometry,{next:()=>0.45}).snapshot;
 assert.equal(treated.receipts[0]?.status,'completed');
 assert.equal(treated.state.find(c=>c.id===healer.id)?.actionsRemaining,1);
 assert.equal(treated.state.find(c=>c.id===p.id)?.conditions.find(c=>c.applicationId==='cast1')?.value,1);
 assert.equal(treated.state.find(c=>c.id===p.id)?.conditions.find(c=>c.applicationId==='cast2')?.value,2);
 const preventiveMedic={...healer,level:8,feats:[...healer.feats,classifyImportedFeat('Preventative Treatment','Archetype',8)]};
 const preventative=preventativeTreatmentRequest('prevent-clumsy',preventiveMedic.id,p.id,'Clumsy');
 const prepared=dispatchCombatAction(initialCombatantSnapshot([preventiveMedic,p]),preventative,0,geometry,{next:()=>0.45}).snapshot;
 assert.equal(prepared.receipts[0]?.status,'completed');
 assert.equal(prepared.state[0].actionsRemaining,1);
 assert.ok(!prepared.receipts[0].events.some(e=>e.type==='check.degree'));
 assert.equal(prepared.state[1].conditions.find(c=>c.name==='Preventative Treatment')?.expiresAtSeconds,60);
 const granted=settleCombatConditionGrants(prepared.state,p.id,[patientWithCondition.conditions.find(c=>c.applicationId==='cast1')!]);
 assert.equal(granted[1].conditions.find(c=>c.applicationId==='cast1')?.value,1);
 assert.equal(granted[1].conditions.some(c=>c.name==='Preventative Treatment'),false);
 assert.equal(advanceElapsedConditions(prepared.state[1].conditions,60).some(c=>c.name==='Preventative Treatment'),false);
 const conditionDoctor={...healer,feats:[...healer.feats,classifyImportedFeat("Doctor's Visitation",'Archetype',4)]};
 const remoteCondition={...patientWithCondition,x:4};
 const movingTreatment=doctorsConditionVisitRequest('visit-condition',conditionDoctor.id,remoteCondition.id,3,1,treatments[0].id);
 const afterVisit=dispatchCombatAction(initialCombatantSnapshot([conditionDoctor,remoteCondition]),movingTreatment,0,geometry,{next:()=>0.45}).snapshot;
 assert.equal(afterVisit.receipts[0]?.status,'completed');
 assert.equal(afterVisit.state.find(c=>c.id===conditionDoctor.id)?.x,3);
 assert.equal(afterVisit.state.find(c=>c.id===conditionDoctor.id)?.actionsRemaining,1);
 assert.equal(afterVisit.state.find(c=>c.id===p.id)?.conditions.find(c=>c.applicationId==='cast1')?.value,1);
 const doctor={...m,feats:[...m.feats!,classifyImportedFeat("Doctor's Visitation",'Archetype',4)]};
 const dyingPatient={...p,currentHp:0,conditions:[{name:'Dying' as const,value:2},{name:'Unconscious' as const},{name:'Prone' as const},{name:'Wounded' as const,value:1}]};
 const aid=firstAidRequest('aid-stabilize',m.id,p.id,'stabilize');
 const aidResult=dispatchCombatAction(initialCombatantSnapshot([m,dyingPatient]),aid,0,geometry,{next:()=>0.95}).snapshot;
 assert.equal(aidResult.receipts[0]?.status,'completed');
 assert.equal(aidResult.state.find(c=>c.id===m.id)?.actionsRemaining,1);
 assert.equal(aidResult.state.find(c=>c.id===p.id)?.conditions.some(c=>c.name==='Dying'),false);
 assert.equal(aidResult.state.find(c=>c.id===p.id)?.conditions.find(c=>c.name==='Wounded')?.value,2);
 assert.equal(aidResult.state.find(c=>c.id===p.id)?.currentHp,0);
 const untrained={...m,skillRanks:{...m.skillRanks,medicine:0 as const},skills:{...m.skills,medicine:0}};
 const untrainedPreview=previewBasicAction(initialCombatantSnapshot([untrained,dyingPatient]),aid,geometry);
 assert.ok(untrainedPreview.route==='resolver'&&untrainedPreview.result.allowed,'Administer First Aid is an untrained Medicine action');
 const aidFail=dispatchCombatAction(initialCombatantSnapshot([m,dyingPatient]),aid,0,geometry,{next:()=>0}).snapshot;
 assert.equal(aidFail.state.find(c=>c.id===p.id)?.conditions.find(c=>c.name==='Dying')?.value,3);
 const aidVisit=doctorsFirstAidVisitRequest('visit-first-aid',doctor.id,p.id,3,1,'stabilize');
 const aidMoved=dispatchCombatAction(initialCombatantSnapshot([doctor,{...dyingPatient,x:4}]),aidVisit,0,geometry,{next:()=>0.95}).snapshot;
 assert.equal(aidMoved.receipts[0]?.status,'completed');
 assert.equal(aidMoved.state.find(c=>c.id===doctor.id)?.x,3);
 assert.equal(aidMoved.state.find(c=>c.id===doctor.id)?.actionsRemaining,1);
 const bleedPatient={...p,currentHp:20,conditions:[{name:'Persistent Damage' as const,damageType:'bleed',damageFormula:'1d6',spellDC:18,sourceId:'source',applicationId:'bleed1'},{name:'Persistent Damage' as const,damageType:'fire',damageFormula:'1d4'}]};
 const bleed=firstAidRequest('aid-bleed',m.id,p.id,'stop-bleeding');
 const bleedResult=dispatchCombatAction(initialCombatantSnapshot([m,bleedPatient]),bleed,0,geometry,{next:()=>0.95}).snapshot;
 assert.equal(bleedResult.receipts[0]?.status,'completed');
 assert.equal(bleedResult.state.find(c=>c.id===p.id)?.conditions.some(c=>c.damageType==='bleed'),false);
 assert.equal(bleedResult.state.find(c=>c.id===p.id)?.conditions.some(c=>c.damageType==='fire'),true);
 const remote={...p,x:4};
 const visit=doctorsVisitationRequest('visit',doctor.id,remote.id,3,1,20);
 const start=initialCombatantSnapshot([doctor,remote]);
 const review=previewBasicAction(start,visit,geometry);
 assert.ok(review.route==='resolver'&&review.result.allowed,JSON.stringify(review));
 const visited=dispatchCombatAction(start,visit,0,geometry,{next:()=>0.45}).snapshot;
 assert.equal(visited.receipts[0]?.status,'completed');
 assert.equal(visited.state.find(c=>c.id===doctor.id)?.x,3);
 assert.equal(visited.state.find(c=>c.id===doctor.id)?.actionsRemaining,2);
 assert.equal(visited.state.find(c=>c.id===doctor.id)?.flourishUsed,true);
 assert.equal(visited.state.find(c=>c.id===remote.id)?.currentHp,24);
 for(const invalid of [m,{...doctor,flourishUsed:true},{...doctor,feats:doctor.feats.filter(f=>f.name!=='Medic Dedication')}]){
   const attempt=dispatchCombatAction(initialCombatantSnapshot([invalid,remote]),visit,0,geometry,{next:()=>{throw Error('Illegal visit rolled');}}).snapshot;
   assert.equal(attempt.revision,0);
 }



}
