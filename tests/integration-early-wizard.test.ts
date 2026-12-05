import assert from 'node:assert/strict';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { applyPf2eLevelUp } from '../src/lib/campaignEngine';
import { buildCastOptions, ensurePreparedSlots } from '../src/lib/spellcasting';

const schools = [
  ['School of Battle Magic', 'Force Bolt', false],
  ['School of Ars Grammatica', 'Protective Wards', true],
  ['School of Unified Magical Theory', 'Hand of the Apprentice', true],
] as const;

for (const [subclassName, spellName, manual] of schools) {
  for (const level of [1, 2, 3]) {
    const pc = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Wizard', level), subclassName });
    assert.deepEqual(pc.focusSpells.map(s => s.name), [spellName]);
    assert.equal(pc.focusPointsMax, 1);
    assert.equal(pc.focusPointsCurrent, 1);
    assert.equal(pc.focusSpells[0].rank, Math.ceil(level / 2));
    assert.equal(Boolean(pc.focusSpells[0].manualOnly), manual);
    assert.equal(pc.focusSpells[0].actions, 1);
    const option = buildCastOptions(pc).find(o => o.kind === 'focus');
    assert.equal(option?.spell.name, spellName);
    assert.equal(option?.usable, true);
    assert.equal(buildCastOptions({...pc, focusPointsCurrent: 0}).find(o=>o.kind==='focus')?.usable, false);
    assert.deepEqual(pc.spellcasters[0].slotsMax, level===1?{1:2}:level===2?{1:3}:{1:3,2:2});
  }
  let pc = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Wizard', 1), subclassName });
  const sc = ensurePreparedSlots(pc.spellcasters[0]);
  const slots = sc.preparedSlots![1].map((s,i)=>i===0?{...s,expended:true}:s);
  pc = {...pc, spellcasters:[{...sc,preparedSlots:{1:slots},slotsUsed:{1:1}}]};
  pc = applyPf2eLevelUp(pc);
  assert.deepEqual(pc.spellcasters[0].slotsMax,{1:3});
  assert.equal(pc.spellcasters[0].slotsUsed[1],1);
  pc = applyPf2eLevelUp(pc);
  assert.deepEqual(pc.spellcasters[0].slotsMax,{1:3,2:2});
  assert.equal(pc.spellcasters[0].slotsUsed[1],1);
  assert.equal(pc.focusSpells[0].name,spellName);
  assert.equal(pc.focusSpells[0].rank,2);
  assert.equal(Boolean(pc.focusSpells[0].manualOnly),manual);
}
const unrecognized = buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',1),subclassName:'Unknown school'});
assert.deepEqual(unrecognized.focusSpells,[]);
assert.equal(unrecognized.focusPointsMax,0);
console.log('Wizard school focus grants and ordinary level 1–3 spell slot progression.');
