import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {initializeCombatants} from '../src/lib/combatEngine';
import {recordBattleMedicineImmunity,battleMedicineImmune} from '../src/lib/rules/exploration/medicineFeats';
import {settleEncounter} from '../src/lib/rules/integration/encounterSettlement';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {advanceMinutes,battleMedicineEncounterRounds,newRestClock,settleBattleMedicineClock} from '../src/lib/restTracking';
import {expectedMonsterSaveRoots} from '../src/lib/rules/imports/monsterSaveModifiers';
import {expectedWornSaveAcquisitions,expectedSharedEidolonSkills} from '../src/lib/rules/imports/wornItemModifiers';
import {expectedEidolonWeaponLinks} from '../src/lib/rules/imports/eidolonWeaponLink';
import {expectedEidolonArmor} from '../src/lib/rules/imports/eidolonEquipment';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),selectedFeats:[],freeArchetypeFeats:[]});
const party=[{...base,id:'medic'}, {...base,id:'patient',feats:[classifyImportedFeat('Godless Healing','Skill',2)]}, {...base,id:'ordinary'}];
const encounter:CombatEncounterData={id:'medicine-immunity',title:'Medicine immunity',subtitle:'Fixture',description:'Timed patient cooldown',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1},{x:2,y:1},{x:3,y:1}],ambientLight:'bright',enemies:[]};
const initial=initializeCombatants(party,encounter,[]);
const medic=initial.find(c=>c.sourceCharacterId==='medic')!,patient=initial.find(c=>c.sourceCharacterId==='patient')!,ordinary=initial.find(c=>c.sourceCharacterId==='ordinary')!;
assert.ok(medic&&patient&&ordinary);
const recorded=recordBattleMedicineImmunity(recordBattleMedicineImmunity(medic,patient,4),ordinary,4);
const state=initial.map(c=>c.id===medic.id?{...c,...recorded}:c);
const identity=encounterCheckpointIdentity('fixture',encounter.id,'none',party,[]);
const checkpoint=(actors:Combatant[]):EncounterCheckpoint=>({version:1,identity,snapshot:initialCombatantSnapshot(actors),ownerId:medic.id,round:4,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'});
const decode=(actors:Combatant[])=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actors)),identity,expectedMonsterSaveRoots(encounter.enemies,[]),expectedWornSaveAcquisitions(party),expectedSharedEidolonSkills(party),expectedEidolonWeaponLinks(party),expectedEidolonArmor(party),new Map(),encounter);
const restored=decode(state).snapshot.state;
const m=restored.find(c=>c.id===medic.id)!;
assert.equal(battleMedicineImmune(m,patient.id,603),true);
assert.equal(battleMedicineImmune(m,patient.id,604),false);
assert.equal(battleMedicineImmune(m,ordinary.id,10000),true);
const mutate=(expiry:number)=>state.map(c=>c.id===medic.id?{...c,battleMedicineUntilRound:{[patient.id]:expiry}}:c);
assert.throws(()=>decode(mutate(-1)),/Malformed Battle Medicine immunity/);
assert.throws(()=>decode(mutate(605)),/exceeds one hour/);
const result=settleEncounter({party,combatants:restored,initialRestrictedAuthority:new Map(),encounter,completedObjectiveIds:[],battleOutcome:'victory',round:4,consumablesUsedByPc:{},adjudicationNotes:[]});
assert.ok(result.ok);
assert.deepEqual(result.payload.battleMedicineImmunity?.ordinary,['medic']);
assert.deepEqual(result.payload.battleMedicineImmunity?.patient,[]);
assert.deepEqual(result.payload.battleMedicineTimedExpiryRounds?.patient,{medic:604});
const clock=settleBattleMedicineClock(advanceMinutes(newRestClock(),10),0,result.payload.battleMedicineTimedExpiryRounds!);
const nextParty=party.map(p=>({...p,battleMedicineImmuneFrom:result.payload.battleMedicineImmunity?.[p.id],battleMedicineImmuneUntilRound:battleMedicineEncounterRounds(clock,p.id)}));
const next=initializeCombatants(nextParty,encounter,[]).find(c=>c.sourceCharacterId==='medic')!;
assert.equal(next.battleMedicineUntilRound?.[patient.id],504);
assert.equal(battleMedicineImmune(next,patient.id,504),false);
assert.equal(battleMedicineImmune(next,ordinary.id,504),true);
console.log('Battle Medicine immunity: native initialization, checkpoint, malformed timer rejection, settlement and next encounter passed.');

// Prepared fixed Aid state survives a JSON encounter reload without silently
// changing to a rolled or different-skill reaction.
const fixedAid:Combatant={...medic,preparedAidForId:patient.id,preparedAidAssuranceSkill:'athletics',skillRanks:{...medic.skillRanks,athletics:2},feats:[...(medic.feats??[]),classifyImportedFeat('Assurance (Athletics)','Skill',1)]};
const withAid=(actor:Combatant)=>initial.map(c=>c.id===medic.id?actor:c);
assert.equal(decode(withAid(fixedAid)).snapshot.state.find(c=>c.id===medic.id)?.preparedAidAssuranceSkill,'athletics');
for(const invalid of [
 {...fixedAid,preparedAidForId:undefined},
 {...fixedAid,preparedAidForId:medic.id},
 {...fixedAid,preparedAidForId:'not-in-encounter'},
 {...fixedAid,preparedAidAssuranceSkill:'deception' as const},
 {...fixedAid,skillRanks:{athletics:0 as const}},
 {...fixedAid,feats:[]},
])assert.throws(()=>decode(withAid(invalid)),/Invalid prepared Aid Assurance/);
console.log('Prepared Aid Assurance checkpoint: JSON round-trip and invalid choices passed.');


// Toolkit check scopes reuse the real combat statistic and the verified
// equipment projection; no bonuses on an unrelated treatment or passive DC.
import {combatToolkitCheck,type CombatToolkitFacts} from '../src/lib/rules/integration/combatToolkits';
import {projectWornSkillState} from '../src/lib/rules/imports/wornItemModifiers';
{
 const wear=(name:string,id:string)=>projectWornSkillState({...base,inventory:undefined,equipment:[name],wornItemRules:[{sourceId:id,invested:true}],passiveItemBase:'pathbuilder-skill-perception-v1'})!;
 const healing:CombatToolkitFacts={kind:'healing',sourceId:'equipment:SGkOHFyBbzWdBk8D',bonus:1,worn:true,nativeBaseVerified:true};
 const repair:CombatToolkitFacts={kind:'repair',sourceId:'equipment:aDsdYMPpVc8hOnM5',bonus:1,worn:true,nativeBaseVerified:true};
 const actor={...medic,conditions:[],feats:[],skills:{...medic.skills,medicine:8,crafting:8},skillRanks:{...medic.skillRanks,medicine:2 as const,crafting:2 as const},
  wornSkillState:wear("Medic's Armband (Greater)",'equipment:IwDKK7t6yz0Q8I62')};
 assert.ok(actor.wornSkillState.sourceIds.includes('equipment:IwDKK7t6yz0Q8I62'));
 const without={...actor,wornSkillState:{...actor.wornSkillState,sourceIds:[],included:{...actor.wornSkillState.included,medicine:0}}};
 assert.equal(combatToolkitCheck(actor,'medicine',healing,[],'administer-first-aid'),combatToolkitCheck(without,'medicine',healing,[],'administer-first-aid')+1);
 assert.equal(combatToolkitCheck(actor,'medicine',healing,[],'battle-medicine'),combatToolkitCheck(without,'medicine',healing,[],'battle-medicine'));
 const apparatus={...actor,wornSkillState:wear('Inexplicable Apparatus','equipment:V9iVPhIk980GT6A2')};
 assert.ok(apparatus.wornSkillState.sourceIds.includes('equipment:V9iVPhIk980GT6A2'));
 assert.equal(combatToolkitCheck(apparatus,'crafting',repair,[],'repair'),combatToolkitCheck(without,'crafting',repair,[],'repair')+2);
 assert.equal(combatToolkitCheck(apparatus,'crafting',repair),combatToolkitCheck(without,'crafting',repair));
}
