import assert from 'node:assert/strict';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { getClassProgressionProfile, getStandardSlotsForRankAtLevel, getClassWeaponRank } from '../src/lib/pf2eClassProgression';
import { PSYCHIC_MINDS } from '../src/data/characterBuilder/classes';
import { classFeatSlots } from '../src/lib/classFeatSlots';
const profile=getClassProgressionProfile('Psychic');
for(const level of [1,2,3]){
  const draft=createRecommendedDraft('Psychic',level);
  const sheet=buildCharacterSheetFromDraft({...draft,selectedFeats:[],selectedCantrips:['Daze','Shield','Guidance','Light','Needle Darts'],selectedRank1Spells:['Fear','Soothe','Command'],selectedRank2Spells:['Darkness','Invisibility']});
  assert.equal(sheet.className,'Psychic');
  assert.equal(sheet.focusPointsMax,2);
  assert.equal(sheet.focusPointsCurrent,2);
  const caster=sheet.spellcasters[0];
  assert.equal(caster.castingType,'spontaneous');
  assert.equal(caster.tradition,'occult');
  assert.equal(caster.slotsMax[1],level===1?1:2);
  assert.equal(caster.slotsMax[2],level===3?1:undefined);
  assert.equal(caster.slotsMax[1],getStandardSlotsForRankAtLevel(level,1,profile));
  assert.equal(caster.spells.filter(s=>s.isCantrip).length,6);
  assert.ok(caster.spells.filter(s=>s.isCantrip&&s.manualOnly).length>=3);
  assert.equal(classFeatSlots({...draft,selectedFeats:[]}).length,level===1?0:1);
}
for(const [subclassName,mind] of Object.entries(PSYCHIC_MINDS)){
  const draft=createRecommendedDraft('Psychic',3);
  const sheet=buildCharacterSheetFromDraft({...draft,subclassName,selectedFeats:[]});
  const spells=sheet.spellcasters[0].spells;
  for(const name of mind.psi)assert.ok(spells.some(s=>s.name.toLowerCase()===name.toLowerCase()&&s.manualOnly));
  for(const name of mind.ranked)assert.ok(spells.some(s=>s.name.toLowerCase()===name.toLowerCase()));
}
assert.equal(getClassWeaponRank('Psychic',1,'simple','club'),2);
assert.equal(getClassWeaponRank('Psychic',1,'martial','sword'),0);
assert.equal(getStandardSlotsForRankAtLevel(1,1,getClassProgressionProfile('Bard')),2);
console.log('Psychic level 1–3 native repertoire, mind grants, slots and focus foundation');

import { buildCastOptions } from '../src/lib/spellcasting';
import { PSYCHIC_SUBCONSCIOUS, type PsychicSubconscious } from '../src/data/characterBuilder/classes';
for(const [name,mind] of Object.entries(PSYCHIC_SUBCONSCIOUS)){
  const draft=createRecommendedDraft('Psychic',3);
  const sheet=buildCharacterSheetFromDraft({...draft,psychicSubconscious:name as PsychicSubconscious,psychicSignatures:{1:'Fear',2:'Darkness'},selectedRank1Spells:['Fear','Soothe'],selectedRank2Spells:['Darkness'],selectedFeats:[]});
  assert.equal(sheet.keyAbility,mind.ability);
  assert.ok(sheet.specials.includes(name));
  assert.ok(sheet.specials.includes(mind.action));
  assert.deepEqual(sheet.spellcasters[0].signatureSpells,['Fear','Darkness']);
  const options=buildCastOptions(sheet);
  assert.ok(options.find(o=>o.spell.name==='Fear')?.ranks.some(r=>r.rank===2));
  for(const psi of PSYCHIC_MINDS['The Distant Grasp'].psi)
    assert.ok(options.find(o=>o.spell.name.toLowerCase()===psi.toLowerCase())?.spell.manualOnly);
}
