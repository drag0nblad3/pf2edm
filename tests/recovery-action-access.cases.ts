import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newRestClock,wardMedicCapacity,canTreatWoundsTargets,logTreatWounds,treatWoundsImmunityMinutes} from '../src/lib/restTracking';
import {repairCheck,repairHpDelta,repairMinutes} from '../src/lib/rules/exploration/repairFeats';

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
import type {CharacterSheet} from '../src/types/pf2e';
test('Trained-only Treat Wounds permission is separate from rank and healing tiers',()=>{
 const feat=classifyImportedFeat('Clever Improviser','Ancestry',5);
 const medic={id:'improviser',level:5,skills:{medicine:{profRank:0,modifier:2}},attributes:{wis:2},feats:[feat]} as unknown as CharacterSheet;
 const clock=newRestClock();
 assert.equal(feat.publishedFeatSourceId,'feats:KcbSxOPYC5CUqbZQ');
 assert.equal(wardMedicCapacity(medic),1);
 assert.equal(canTreatWoundsTargets(clock,medic,['a']),true);
 assert.equal(canTreatWoundsTargets(clock,medic,['a','b']),false);
 assert.equal(canTreatWoundsTargets(logTreatWounds(clock,'a','treated'),medic,['a']),false);
 assert.equal(treatWoundsImmunityMinutes(medic),60);
 assert.equal(explorationSkillModifier(medic,'medicine'),6);
 assert.equal(medic.skills.medicine.profRank,0);
 assert.equal(canTreatWoundsTargets(clock,{...medic,feats:[]},['a']),false);
});

import {skillActionCandidates} from '../src/lib/rules/exploration/skillActionAccess';
test('Recovery candidates and Repair use the same modifier and actual rank as the check',()=>{
 const skilled=classifyImportedFeat('Clever Improviser','Ancestry',5);
 const novice={id:'novice',level:5,skills:{medicine:{profRank:0,modifier:2},crafting:{profRank:0,modifier:2}},attributes:{wis:2,int:2},feats:[]} as unknown as CharacterSheet;
 const clever={...novice,id:'clever',feats:[skilled]};
 const trained={...novice,id:'trained',skills:{medicine:{profRank:2,modifier:5},crafting:{profRank:2,modifier:5}}} as CharacterSheet;
 assert.deepEqual(skillActionCandidates([novice,trained,clever],'medicine',2).map(c=>c.id),['clever','trained']);
 assert.deepEqual(skillActionCandidates([novice,trained,clever],'crafting',0).map(c=>c.id),['clever','trained','novice']);
 assert.deepEqual(repairCheck(clever,15,false,10),{total:16,degree:'success',rank:0});
 assert.deepEqual(repairCheck(novice,15,false,13),{total:15,degree:'success',rank:0});
 assert.equal(repairHpDelta(0,'success',5),5);
 assert.equal(repairHpDelta(0,'criticalSuccess',5),10);
 assert.equal(repairCheck(clever,15,true),undefined);
 assert.equal(repairMinutes(clever),10);
 assert.equal(repairCheck({...clever,skills:{} as CharacterSheet['skills']},15,false,20),undefined);
});

import {partyRecoveryToolkit,recoveryCandidates,repairPractitionerEligible} from '../src/lib/campaigns/recoveryToolkits';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
test('Expedition recovery tools come from actual carried equipment and can be shared',()=>{
 const party=createStarterRoster(1);
 const healer=party.find(p=>p.id==='iconic-kyra')!,valeros=party.find(p=>p.id==='iconic-valeros')!,ranger=party.find(p=>p.id==='iconic-harsk')!;
 assert.equal(partyRecoveryToolkit([valeros],'repair')?.ownerId,valeros.id);
 const fighter={...valeros,equipment:valeros.equipment.filter(n=>n!=='Repair Toolkit'),inventory:undefined};
 assert.equal(partyRecoveryToolkit([fighter],'healing'),undefined);
 assert.equal(partyRecoveryToolkit([fighter,healer],'healing')?.ownerId,healer.id);
 assert.equal(partyRecoveryToolkit([fighter,ranger],'repair')?.ownerId,ranger.id);
 const inventory=ensureCharacterInventory(healer);
 const kit=inventory.find(i=>i.equipmentSourceId==='equipment:s1vB3HdXjMigYAnY')!;
 assert.ok(kit);
 const changed=(carryState:'stowed'|'dropped',sourceId=kit.equipmentSourceId)=>({...healer,inventory:inventory.map(i=>i.id===kit.id?{...i,carryState,equipmentSourceId:sourceId}:i)});
 assert.ok(partyRecoveryToolkit([changed('stowed')],'healing'));
 assert.equal(partyRecoveryToolkit([changed('dropped')],'healing'),undefined);
 assert.equal(partyRecoveryToolkit([changed('stowed','equipment:fake')],'healing'),undefined);
});

import {ownedToolkit,toolkitCheckModifier} from '../src/lib/equipmentToolkits';
test('Improved toolkit grants its scoped item bonus only on a known rolled baseline',()=>{
 const healer=createStarterRoster(1).find(p=>p.id==='iconic-kyra')!;
 const inventory=ensureCharacterInventory(healer);
 const kit=inventory.find(i=>i.equipmentSourceId==='equipment:s1vB3HdXjMigYAnY')!;
 const upgraded={...healer,equipment:healer.equipment.map(n=>n===kit.name?"Healer's Toolkit (Expanded)":n),inventory:inventory.map(i=>i.id===kit.id?{...i,name:"Healer's Toolkit (Expanded)",equipmentSourceId:'equipment:SGkOHFyBbzWdBk8D'}:i)};
 const best=ownedToolkit([healer,upgraded],'healing')!;
 assert.equal(best.bonus,1);
 assert.equal(toolkitCheckModifier(healer,'medicine',best),healer.skills.medicine.modifier+1);
 assert.equal(toolkitCheckModifier(healer,'nature',best),healer.skills.nature.modifier);
 const opaque={...healer,source:'pathbuilder' as const,passiveItemBase:undefined};
 assert.equal(toolkitCheckModifier(opaque,'medicine',best),opaque.skills.medicine.modifier);
});

import {canImproviseRepair} from '../src/lib/rules/exploration/repairFeats';
test('Improvise Tool grants ordinary Repair without generating a toolkit',()=>{
 const feat=classifyImportedFeat('Improvise Tool','Skill',1);
 assert.equal(feat.publishedFeatSourceId,'feats:3HChkcD1IRqv4DbA');
 const crafter={id:'improvise',level:2,skills:{crafting:{profRank:2,modifier:7}},attributes:{int:3},feats:[feat]} as unknown as CharacterSheet;
 const other:CharacterSheet={...crafter,id:'other',skills:{...crafter.skills,crafting:{profRank:2,modifier:9}},feats:[]};
 assert.equal(canImproviseRepair(crafter),true);
 assert.equal(repairPractitionerEligible(other),false);
 assert.equal(recoveryCandidates([], [other,crafter],10).bestCrafter?.id,crafter.id);
 assert.equal(recoveryCandidates([], [other],10).bestCrafter,undefined);
 assert.equal(repairCheck(crafter,15,false,10)?.degree,'success');
 assert.equal(repairHpDelta(2,'success',5),10);
 assert.equal(repairMinutes(crafter),10);
 assert.equal(canImproviseRepair({...crafter,feats:[{...feat,publishedFeatSourceId:'feats:foreign'}]}),false);
});

import {recoveryMedicineModifier,recoveryRepairModifier} from '../src/lib/campaigns/recoveryToolkits';
test('Folk Healer applies only to rolled Medicine treatment and ranks recovery candidates',()=>{
 const root={...classifyImportedFeat('Folk Healer','Ancestry',1),slot:'Ancestry Feat 1'};
 const base={...createStarterRoster(1).find(p=>p.id==='iconic-kyra')!,ancestry:'Sarangay',heritage:'Other',feats:[]};
 const healer={...base,feats:[root]};
 const kit=partyRecoveryToolkit([base],'healing');
 assert.equal(root.publishedFeatSourceId,'feats:ua0O6tQ3D5099mmH');
 assert.equal(recoveryMedicineModifier(healer,kit),recoveryMedicineModifier(base,kit)+1);
 for(const mode of ['nature','nature-assurance','assurance','risky-surgery'] as const)
  assert.equal(recoveryMedicineModifier(healer,kit,mode),recoveryMedicineModifier(base,kit,mode));
 assert.equal(recoveryMedicineModifier({...healer,ancestry:'Human'},kit),recoveryMedicineModifier(base,kit));
 assert.equal(recoveryMedicineModifier({...healer,feats:[{...root,publishedFeatSourceId:undefined,sourceLink:undefined}]},kit),recoveryMedicineModifier(base,kit));
 assert.equal(recoveryCandidates([base,{...healer,id:'folk-healer'}],[],10,kit).bestMedic?.id,'folk-healer');
});
test('Tinkering Fingers permits kitless Repair and improves rolled Repair with an actual toolkit',()=>{
 const root={...classifyImportedFeat('Tinkering Fingers','Ancestry',1),slot:'Ancestry Feat 1'};
 const base={...createStarterRoster(1).find(p=>p.id==='iconic-harsk')!,ancestry:'Ratfolk',heritage:'Other',feats:[],skills:{...createStarterRoster(1).find(p=>p.id==='iconic-harsk')!.skills,crafting:{profRank:2,modifier:5}}} as CharacterSheet;
 const crafter={...base,feats:[root]};
 const kit=partyRecoveryToolkit([base],'repair');
 assert.ok(kit);
 assert.equal(root.publishedFeatSourceId,'feats:wTT8ieLvfWsZZaWT');
 assert.equal(canImproviseRepair(crafter),true);
 assert.equal(canImproviseRepair(base),false);
 assert.equal(canImproviseRepair({...crafter,ancestry:'Human'}),false);
 assert.equal(repairPractitionerEligible(crafter),true);
 assert.equal(recoveryRepairModifier(crafter,undefined),recoveryRepairModifier(base,undefined));
 assert.equal(recoveryRepairModifier(crafter,kit),recoveryRepairModifier(base,kit)+1);
 assert.equal(repairCheck(crafter,15,false,10,recoveryRepairModifier(crafter,kit))?.total,10+recoveryRepairModifier(base,kit)+1);
 assert.equal(repairCheck(crafter,15,true,undefined,recoveryRepairModifier(crafter,kit)),undefined);
});


import {setWornItemRule} from '../src/lib/rules/imports/wornItemModifiers';
test('Recovery selection and settlement see the existing action-scoped worn modifiers',()=>{
 const base={...createStarterRoster(1).find(p=>p.id==='iconic-kyra')!,inventory:undefined,equipment:[],wornItemRules:[],passiveItemBase:'pathbuilder-skill-perception-v1' as const,feats:[],persistentConditions:[]};
 const equip=(name:string,id:string)=>setWornItemRule({...base,equipment:[name]},id,true);
 const medic=equip("Medic's Armband (Greater)",'equipment:IwDKK7t6yz0Q8I62');
 const crafter=equip('Inexplicable Apparatus','equipment:V9iVPhIk980GT6A2');
 assert.equal(recoveryMedicineModifier(medic,undefined),recoveryMedicineModifier(base,undefined)+2);
 assert.equal(recoveryRepairModifier(crafter,undefined),recoveryRepairModifier(base,undefined)+3);
 assert.equal(recoveryMedicineModifier(crafter,undefined),recoveryMedicineModifier(base,undefined));
 assert.equal(recoveryRepairModifier(medic,undefined),recoveryRepairModifier(base,undefined));
 assert.equal(explorationSkillModifier(medic,'medicine'),explorationSkillModifier(base,'medicine'));
 assert.equal(recoveryMedicineModifier(setWornItemRule(medic,'equipment:IwDKK7t6yz0Q8I62',false),undefined),recoveryMedicineModifier(base,undefined));
 const owned=partyRecoveryToolkit([createStarterRoster(1).find(p=>p.id==='iconic-kyra')!],'healing');
 assert.ok(owned);
 assert.equal(recoveryCandidates([base,{...medic,id:'armband-medic'}],[],10,owned).bestMedic?.id,'armband-medic');
});

import {performerTreatmentDegree} from '../src/lib/rules/exploration/medicineFeats';
test("Performer's Treatment mitigates only critical failures with a successful Performance check",()=>{
 const owner={level:2,feats:[classifyImportedFeat("Performer's Treatment",'Skill',2)]};
 const stats=()=>({modifier:8,dc:16});
 assert.equal(performerTreatmentDegree(owner,'criticalFailure',4,4,stats,()=>12),'failure');
 assert.equal(performerTreatmentDegree(owner,'criticalFailure',4,4,stats,()=>1),'criticalFailure');
 assert.equal(performerTreatmentDegree(owner,'success',4,4,()=>{throw Error('No follow-up')},()=>{throw Error('No die')}),'success');
 assert.equal(performerTreatmentDegree({...owner,feats:[]},'criticalFailure',4,4,stats,()=>{throw Error('No die')}),'criticalFailure');
 assert.equal(performerTreatmentDegree(owner,'criticalFailure',4,2,stats,()=>{throw Error('No die')}),'criticalFailure');
 assert.equal(performerTreatmentDegree({...owner,feats:[{...owner.feats[0],publishedFeatSourceId:'feats:wrong'}]},'criticalFailure',4,4,stats,()=>{throw Error('No die')}),'criticalFailure');
});
