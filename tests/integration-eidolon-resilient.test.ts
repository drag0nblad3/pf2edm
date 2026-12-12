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
