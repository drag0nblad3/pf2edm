import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {advancementFeatSlots,advancementFeatCandidates,suggestAdvancementFeatChoices,settleAdvancementFeatChoices} from '../src/lib/advancementFeatChoices';
import {medicHealingBonus,medicImmunityOverrideAvailable} from '../src/lib/rules/integration/dedicationCombatEffects';

export function runMedicAcquisitionCases(base:CharacterSheet){
 const battle={...classifyImportedFeat('Battle Medicine','Skill',1),slot:'Background'};
 const trained={...base,feats:[...base.feats.filter(f=>f.name!=='Battle Medicine'),battle],hasBattleMedicine:true,
  skills:{...base.skills,medicine:{...base.skills.medicine,profRank:2 as const,modifier:base.attributes.wis+base.level+2}}};
 const source=lookupCompendiumFeat('Medic Dedication')!;
 for(const free of [false,true]){
   const index=advancementFeatSlots(trained.className,2,free)!.findIndex(s=>s.kind===(free?'free-archetype':'class'));
   const candidate=(pc:CharacterSheet)=>advancementFeatCandidates(pc,index,[source],free).find(c=>c.feat.sourceId===source.sourceId);
   assert.equal(candidate(trained)?.status,'eligible');
   assert.equal(candidate({...trained,feats:trained.feats.filter(f=>f.name!=='Battle Medicine')}),undefined,'flag alone cannot qualify');
   assert.equal(candidate({...trained,feats:[...trained.feats.filter(f=>f.name!=='Battle Medicine'),{...battle,publishedFeatSourceId:'feats:forged'}]}),undefined);
   assert.equal(candidate({...trained,skills:{...trained.skills,medicine:{...trained.skills.medicine,profRank:0 as const}}}),undefined);
   const suggested=suggestAdvancementFeatChoices(trained,free);
   assert.ok(suggested.ok,JSON.stringify(suggested));
   const settled=settleAdvancementFeatChoices(trained,suggested.picks.map(p=>p.slotIndex===index?{slotIndex:index,sourceId:source.sourceId!}:p),free);
   assert.ok(settled.ok,JSON.stringify(settled));
   const pc=settled.character;
   assert.equal(pc.skills.medicine.profRank,4);
   assert.equal(pc.skills.medicine.modifier,trained.skills.medicine.modifier+2);
   assert.equal(medicHealingBonus(pc,20),5);
   assert.equal(medicImmunityOverrideAvailable({...pc,skillRanks:{medicine:4}},0),true);
   assert.equal(candidate(pc),undefined);
 }
}
