import {expectedEidolonArmor} from '../src/lib/rules/imports/eidolonEquipment';
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {EIDOLON_PRESETS} from '../src/lib/pf2eCompanions';
import {initializeCombatants} from '../src/lib/combatEngine';
import {eligibleEidolonWeapon,expectedEidolonWeaponLinks,refreshEidolonWeaponLinks,eidolonWeaponLinkIssue} from '../src/lib/rules/imports/eidolonWeaponLink';
import {expectedEncounterWornSkills,expectedWornSaveAcquisitions} from '../src/lib/rules/imports/wornItemModifiers';
import {applyEquipmentChange} from '../src/lib/rules/integration/equipmentActions';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import type {CharacterSheet,Combatant,CombatEncounterData} from '../src/types/pf2e';
const encounter={id:'linked-weapons',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
function checkpoint(state:Combatant[]):EncounterCheckpoint{
 return {version:1,identity:'linked-weapons',snapshot:initialCombatantSnapshot(state),ownerId:state[0].id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
}
for(const preset of EIDOLON_PRESETS)for(const level of [2,5,10,13,20]){
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',level),subclassName:preset.subtype,attachCompanion:true,companionKind:'eidolon'});
 const comp=base.companions!.find(c=>c.kind==='eidolon')!,id='comb-comp-'+comp.id;
 const rank=level+(level>=13?6:level>=5?4:2);
 for(const p of [1,2,3] as const)for(const s of [0,1,2,3] as const){
  const w={...base.weapons[0],id:'invested',handsRequired:1 as const,attackHands:1 as const,potency:p,striking:s,damageDice:s+1};
  // The selected weapon replaces the builder weapon ID. Keep the saved
  // inventory link in sync; encounter initialization now respects that
  // inventory instead of implicitly equipping the first weapon.
  const original=base.inventory?.find(i=>i.linkedWeaponId===base.weapons[0].id);
  assert.ok(original,'builder weapon must have a carried inventory entry');
  const sheet:CharacterSheet={...base,weapons:[w],shield:undefined,eidolonInvestedWeaponId:w.id,
   inventory:[...(base.inventory??[]).filter(i=>!i.linkedWeaponId&&!i.linkedShield),{...original,linkedWeaponId:w.id,name:w.name,carryState:'held',hands:1}]};
  assert.ok(eligibleEidolonWeapon(w));
  const trusted=expectedEidolonWeaponLinks([sheet]);assert.ok(trusted.has(id));
  const actors=initializeCombatants([sheet],encounter,[]);
  const owner=actors.find(a=>a.id==='comb-pc-'+sheet.id)!;
  const eid=actors.find(a=>a.id===id)!;
  assert.ok(owner.heldWeaponHands?.[w.id]);
  const verify=(state:Combatant[],held:boolean)=>{
   const a=state.find(c=>c.id===id)!;
   assert.equal(eidolonWeaponLinkIssue(state,a,trusted),undefined);
   for(const attack of a.weapons){
    assert.equal(attack.attackBonus,preset.strMod+rank+(held?p:0));
    assert.equal(attack.damageDice,1+(held?s:0));
    assert.equal(attack.potency,held?p:0);assert.equal(attack.striking,held?s:0);
    assert.deepEqual(attack.propertyRunes,[]);
   }
   const restored=decodeEncounterCheckpoint(JSON.stringify(checkpoint(state)),'linked-weapons',new Map(),expectedWornSaveAcquisitions([sheet]),expectedEncounterWornSkills([sheet]),trusted,expectedEidolonArmor([sheet])).snapshot.state;
   assert.equal(eidolonWeaponLinkIssue(restored,restored.find(c=>c.id===id)!,trusted),undefined);
  };
  verify(actors,true);
  const change=(actionId:string)=>({id:actionId,type:'equipment.change',entityId:owner.id,source:{id:'fixture',kind:'basic' as const,name:'fixture'},data:{actionId,kind:'weapon',weaponId:w.id}});
  const stowed=applyEquipmentChange(actors,change('basic:stow'));verify(stowed,false);
  verify(refreshEidolonWeaponLinks(stowed),false);
  const drawn=applyEquipmentChange(stowed,change('basic:draw'));verify(drawn,true);
  const foreign={...sheet,eidolonInvestedWeaponId:'missing'};
  assert.equal(expectedEidolonWeaponLinks([foreign]).has(id),false);
  assert.equal(expectedEidolonWeaponLinks([{...sheet,weapons:[w,w]}]).has(id),false);
  assert.equal(expectedEidolonWeaponLinks([{...sheet,weapons:[{...w,striking:undefined}]}]).has(id),false);
  assert.equal(expectedEidolonWeaponLinks([sheet,{...sheet,id:'foreign'}]).has(id),false);
  assert.ok(eidolonWeaponLinkIssue(actors,{...eid,masterCombatantId:'foreign'},trusted));
  assert.ok(eidolonWeaponLinkIssue(actors,{...eid,weapons:eid.weapons.map(a=>({...a,attackBonus:a.attackBonus+1}))},trusted));
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(actors)),'linked-weapons',new Map(),expectedWornSaveAcquisitions([sheet]),expectedEncounterWornSkills([sheet]),expectedEidolonWeaponLinks([foreign]),expectedEidolonArmor([sheet])),/differs from character sheet/);
 }
}
console.log('Linked eidolon weapons: 300 native profiles, held/stowed/drawn lifecycle, stacking replacement and checkpoint authority passed.');
