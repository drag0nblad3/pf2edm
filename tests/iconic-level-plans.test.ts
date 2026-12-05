import assert from 'node:assert/strict';
import { createStarterRoster } from '../src/lib/pathbuilderParser';
import { applyPf2eLevelUp, previewPf2eLevelUp, previewIconicLevelPlan } from '../src/lib/campaignEngine';
import { getIconicPlan, iconicSlots, ICONIC_LEVEL_CAP } from '../src/lib/iconicLevelPlans';
import { canonicalFeatName } from '../src/lib/rulesFilter';
import { lookupCompendiumFeat, lookupCompendiumSpell } from '../src/lib/pf2eRulesCompendium';

const roster = createStarterRoster();
assert.equal(roster.length, 14);
for (const hero of roster) {
  assert.ok(getIconicPlan(hero), hero.name);
  const before = JSON.stringify(hero);
  const plan = previewIconicLevelPlan(hero);
  assert.equal(plan.length, 18, hero.name);
  assert.equal(JSON.stringify(hero), before, 'forecast must not mutate the hero');
  let pc = { ...hero, equipment: [...hero.equipment, 'Test campaign loot'] };
  for (let level = 3; level <= ICONIC_LEVEL_CAP; level++) {
    const old = pc;
    const preview = previewPf2eLevelUp(old);
    pc = applyPf2eLevelUp(old);
    assert.equal(pc.level, level);
    assert.equal(pc.maxHp, preview.newMaxHp);
    assert.equal(pc.ac, preview.newAc);
    assert.ok(pc.maxHp > old.maxHp);
    assert.ok(pc.equipment.includes('Test campaign loot'));
    assert.ok(old.feats.every(f => pc.feats.some(n => n.id === f.id)));
    const added = pc.feats.slice(old.feats.length);
    const gaps = preview.highlights.filter(h => h.startsWith('Unfilled '));
    // Native automatic class features do not consume elective iconic feat slots.
    assert.equal(added.filter(f => f.category !== 'Feature').length + gaps.length, iconicSlots(pc, level).length, pc.name + ' level ' + level);
    for (const f of added) {
      const source = lookupCompendiumFeat(f.name);
      if (f.category === 'Feature') assert.ok(f.level <= level, f.name);
      else assert.ok(source && source.l <= level, f.name);
      assert.ok(!old.feats.some(o => canonicalFeatName(o.name) === canonicalFeatName(f.name)));
    }
    for (const [index, sc] of pc.spellcasters.entries()) {
      const existing = new Set(old.spellcasters[index].spells.map(sp => sp.rank + ':' + sp.name));
      for (const sp of sc.spells.filter(sp => sp.rank > 0 && !existing.has(sp.rank + ':' + sp.name))) {
        const source = lookupCompendiumSpell(sp.name);
        assert.ok(source && source.r <= sp.rank && source.tr.includes(sc.tradition), pc.name + ': ' + sp.name);
      }
    }
    for (const skill of Object.values(pc.skills)) assert.ok(skill.profRank <= (level >= 15 ? 8 : level >= 7 ? 6 : 4));
    pc = JSON.parse(JSON.stringify(pc));
  }
  assert.equal(applyPf2eLevelUp({ ...pc, pendingLevelUp: true }).level, ICONIC_LEVEL_CAP);
  assert.equal(applyPf2eLevelUp({ ...pc, pendingLevelUp: true }).pendingLevelUp, false);
  assert.equal(previewIconicLevelPlan(pc).length, 0);
  assert.equal(getIconicPlan({ ...hero, source: 'builder' }), undefined);
}
console.log('All fourteen iconic advancement forecasts exercised through level 20.');
