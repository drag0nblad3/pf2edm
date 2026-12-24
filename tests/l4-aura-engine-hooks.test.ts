import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat } from '../src/types/pf2e';
import { resolveRolledEffectSave } from '../src/lib/rules/combat/statistics';
import { replaceExclusiveScopedEffect } from '../src/lib/rules/effects/sourceScopedEffects';
import { CORE_FINISH_FEAT_SPECS } from '../src/lib/rules/integration/classFeatsL4CoreFinish';

const mkFeat = (spec: { id: string; name: string; level: number }): ImportedFeat => ({
  id: spec.id,
  name: spec.name,
  category: 'Class',
  level: spec.level,
  publishedFeatSourceId: spec.id,
  summary: '',
  ruleStatus: 'resolved',
});

const base = (o: Partial<Combatant>): Combatant =>
  ({
    id: 'pc',
    name: 'Hero',
    side: 'pc',
    className: 'Wizard',
    level: 4,
    x: 1,
    y: 1,
    zFt: 0,
    maxHp: 40,
    currentHp: 40,
    tempHp: 0,
    ac: 20,
    speedFt: 25,
    saves: { fortitude: 8, reflex: 8, will: 8 },
    perception: 8,
    actionsRemaining: 3,
    reactionAvailable: true,
    conditions: [],
    weapons: [],
    feats: [],
    traits: [],
    ...o,
  }) as Combatant;

// 1. Spell Protection Array: +1 status bonus to saves vs magic while inside active array.
const wizard = base({ id: 'w1', className: 'Wizard', feats: [mkFeat(CORE_FINISH_FEAT_SPECS.spellProtectionArray)] });
const ally = base({ id: 'a1', className: 'Fighter', x: 2, y: 1 });
const baseSave = resolveRolledEffectSave(ally, 'reflex', 10, 20, ['fire'], [], [], { magical: true, allCombatants: [wizard, ally] }).total;
const arrayed = [{ ...wizard, sourceScopedEffects: replaceExclusiveScopedEffect([], 'w1', CORE_FINISH_FEAT_SPECS.spellProtectionArray.id, { targetId: 'w1', option: '3,2,1', duration: { kind: 'turns', actorId: 'w1', boundary: 'end', remaining: 2 } }) }, ally];
assert.equal(resolveRolledEffectSave(arrayed[1], 'reflex', 10, 20, ['fire'], [], [], { magical: true, allCombatants: arrayed }).total, baseSave + 1);
// Non-magical save does NOT get Spell Protection Array bonus.
assert.equal(resolveRolledEffectSave(arrayed[1], 'reflex', 10, 20, ['fire'], [], [], { allCombatants: arrayed }).total, baseSave);

// 2. Undying Conviction: +2 status bonus to Will/vitality saves for undead allies within 30 ft.
const cleric = base({ id: 'c1', className: 'Cleric', x: 1, y: 1, feats: [mkFeat(CORE_FINISH_FEAT_SPECS.undyingConviction)] });
const undeadAlly = base({ id: 'u1', className: '', side: 'pc', x: 3, y: 1, traits: ['undead'] });
const uBaseWill = resolveRolledEffectSave(undeadAlly, 'will', 10, 20, [], [], [], { allCombatants: [undeadAlly] }).total;
assert.equal(resolveRolledEffectSave(undeadAlly, 'will', 10, 20, [], [], [], { allCombatants: [cleric, undeadAlly] }).total, uBaseWill + 2);
assert.equal(resolveRolledEffectSave(undeadAlly, 'fortitude', 10, 20, ['vitality'], [], [], { allCombatants: [cleric, undeadAlly] }).total, uBaseWill + 2);
// Non-vitality Fortitude save does NOT receive Undying Conviction.
assert.equal(resolveRolledEffectSave(undeadAlly, 'fortitude', 10, 20, ['cold'], [], [], { allCombatants: [cleric, undeadAlly] }).total, uBaseWill);

console.log('L4 aura engine hooks passed (Spell Protection Array + Undying Conviction via resolveRolledEffectSave).');
