import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {Combatant} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {medicineHealingBonus} from '../src/lib/rules/exploration/medicineFeats';
import {medicHealingBonus,medicImmunityOverrideAvailable,spendMedicImmunityOverride} from '../src/lib/rules/integration/dedicationCombatEffects';

export function runMedicRecoveryCases(){
test('Medic and Robust Health use the highest circumstance healing bonus, with Godless Healing independent',()=>{
 const practitioner={level:2,feats:[classifyImportedFeat('Medic Dedication','Archetype',2)]};
 const patient={level:8,feats:[{name:'Robust Health'},{name:'Godless Healing'}]};
 for(const [dc,expected] of [[15,13],[20,13],[30,15],[40,20]] as const){
  const bonus=medicHealingBonus(practitioner,dc);
  assert.equal(medicineHealingBonus(patient,'success',bonus),expected);
  assert.equal(medicineHealingBonus(patient,'criticalSuccess',bonus),expected);
  assert.equal(medicineHealingBonus(patient,'failure',bonus),0);
  assert.equal(medicineHealingBonus(patient,'criticalFailure',bonus),0);
 }
 assert.equal(medicineHealingBonus({level:8,feats:[]},'success',medicHealingBonus(practitioner,20)),5);
});

test('Medic immunity override persists across encounters and observes the actual one-hour boundary',()=>{
 const medic={level:7,feats:[classifyImportedFeat('Medic Dedication','Archetype',2)],skillRanks:{medicine:6},daily:{}} as unknown as Combatant;
 assert.equal(medicImmunityOverrideAvailable(medic,120),true);
 const used=spendMedicImmunityOverride(medic,120);
 assert.equal(used.daily?.medicOverrideReadyAtSeconds,3720);
 const next={...used,medicOverrideUsedThisEncounter:false};
 assert.equal(medicImmunityOverrideAvailable(next,121),false);
 assert.equal(medicImmunityOverrideAvailable(next,3719),false);
 assert.equal(medicImmunityOverrideAvailable(next,3720),true);
 assert.equal(medicImmunityOverrideAvailable(used,3720),true);
 assert.equal(medicImmunityOverrideAvailable({...next,skillRanks:{medicine:4}},9999),false);
 assert.equal(medicImmunityOverrideAvailable(next),false);
 assert.equal(medicImmunityOverrideAvailable({...next,daily:{medicOverrideUsed:true} } as Combatant,9999),false);
 assert.equal(medicImmunityOverrideAvailable({...next,daily:undefined},9999),true);
 assert.equal(medicImmunityOverrideAvailable({...next,feats:[]},3720),false);
 const forged={...medic,feats:[{...medic.feats![0],publishedFeatSourceId:'feats:forged'}]};
 assert.equal(medicImmunityOverrideAvailable(forged,3720),false);
 assert.equal(medicHealingBonus(forged,20),0);
 assert.equal(medicHealingBonus({...medic,level:1},20),0);
 const again=spendMedicImmunityOverride(next,3720);
 assert.equal(again.daily?.medicOverrideReadyAtSeconds,7320);
 assert.equal(medicImmunityOverrideAvailable({...again,medicOverrideUsedThisEncounter:false},4000),false);
});
}
