import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {ensurePreparedSlots} from '../src/lib/spellcasting';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {installReviewedCurriculum,prepareCurriculumSpell,curriculumProgressionValid,curriculumChoices} from '../src/lib/rules/integration/curriculumResources';
import catalog from '../src/data/compendium/reviewed-restricted-spell-sources.json';

// Each approved school retains spent ordinary and restricted slots across
// the level 6–8 boundary. Rank-four selection is limited to pinned entries.
for(const school of catalog.schools.filter(s=>s.curriculum!==null)){
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',5),subclassName:school.name});
 const curriculum=school.curriculum as Record<string,readonly (readonly string[])[]>;
 const rank1=curriculum['1'][0][0],rank4=curriculum['4'][0][0];
 const base=ensurePreparedSlots({...pc.spellcasters[0],spells:[resolveSpellEntry(rank1,1,'arcane',5)]});
 const grant={schoolId:school.id,revision:catalog.revision,ownerId:pc.id};
 const installed=installReviewedCurriculum(base,5,grant,pc.id,a=>a===grant);
 assert.ok(installed,school.name);
 const prepared=prepareCurriculumSpell(installed,1,rank1);
 const spent={...prepared,preparedSlots:{...prepared.preparedSlots,1:prepared.preparedSlots![1].map((s,i)=>i===0||s.curriculum?{...s,spellName:rank1,expended:true}:s)},slotsUsed:{...prepared.slotsUsed,1:2}};
 let actor:CharacterSheet={...pc,spellcasters:[spent]};
 for(const level of [6,7,8]){
  actor=applyPf2eLevelUp(actor);
  assert.equal(actor.level,level);
  const pool=actor.spellcasters[0];
  assert.ok(curriculumProgressionValid(pool,level),school.name+' level '+level);
  assert.equal(pool.preparedSlots?.[1].filter(s=>s.expended).length,2);
  assert.equal(pool.preparedSlots?.[1].find(s=>s.curriculum)?.expended,true);
  assert.equal(pool.curriculum?.schoolId,school.id);
  if(level>=7){
   assert.equal(pool.slotsMax[4],level===7?3:4);
   assert.equal(pool.preparedSlots?.[4].filter(s=>s.curriculum).length,1);
   // A curriculum choice still requires a known spell, not just a school.
   const learned={...pool,spells:[...pool.spells,resolveSpellEntry(rank4,4,'arcane',level)]};
   assert.ok(curriculumChoices(learned,4).some(row=>row[0]===rank4));
   assert.equal(prepareCurriculumSpell(learned,4,rank4).preparedSlots?.[4].find(s=>s.curriculum)?.spellName,rank4);
  }
 }
 assert.equal(curriculumProgressionValid(actor.spellcasters[0],9),false);
}
