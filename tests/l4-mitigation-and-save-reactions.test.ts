import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat } from '../src/types/pf2e';
import { resolveCombatDamageMitigation } from '../src/lib/rules/integration/combatDamageMitigation';
import { ELEMENTAL_DEFENSE_SOURCE } from '../src/lib/rules/integration/spellshapes';
import { refreshScopedEffect } from '../src/lib/rules/effects/sourceScopedEffects';
import {
  INSPIRING_RESILIENCE,
  saveResponsePossible,
  resolveNativeSaveResponses,
  saveResponseData,
  applyNativeSaveResponses,
} from '../src/lib/rules/integration/nativeSaveResponses';
import type { createDamageWindows } from '../src/lib/rules/integration/nativeDamageWindows';

function makeActor(overrides: Partial<Combatant>): Combatant {
  return {
    id: 'pc',
    name: 'Hero',
    side: 'pc',
    level: 4,
    className: 'Wizard',
    currentHp: 40,
    maxHp: 40,
    tempHp: 0,
    ac: 20,
    speed: 25,
    x: 2,
    y: 2,
    actionsRemaining: 3,
    attacksThisTurn: 0,
    reactionAvailable: true,
    defeated: false,
    saves: { fortitude: 8, reflex: 8, will: 8 },
    conditions: [],
    traits: ['human', 'humanoid'],
    abilityMods: { str: 0, dex: 2, con: 2, int: 4, wis: 1, cha: 3 },
    skills: {},
    feats: [],
    weapons: [],
    sourceScopedEffects: [],
    heroPoints: 0,
    ...overrides,
  } as unknown as Combatant;
}

function makeFeat(id: string, name: string, level: number): ImportedFeat {
  return {
    id,
    publishedFeatSourceId: id,
    name,
    category: 'Class',
    level,
    summary: '',
    ruleStatus: 'resolved',
  };
}

// 1. Elemental Defense mitigation: matching damage type and matching element effect trait
{
  const wizard = makeActor({
    sourceScopedEffects: refreshScopedEffect(
      [],
      { ownerId: 'pc', targetId: 'pc', sourceId: ELEMENTAL_DEFENSE_SOURCE, option: 'fire:4' },
      { kind: 'turns', actorId: 'pc', boundary: 'start', remaining: 1 },
    ),
  });
  const fireDmg = resolveCombatDamageMitigation([wizard], wizard, {
    targetId: wizard.id,
    rawDamage: 10,
    damageType: 'fire',
    isCrit: false,
  });
  assert.equal(fireDmg.total, 6, 'Elemental Defense fire:4 should reduce 10 fire damage to 6');

  const fireTraitOtherDmg = resolveCombatDamageMitigation([wizard], wizard, {
    targetId: wizard.id,
    rawDamage: 10,
    damageType: 'bludgeoning',
    isCrit: false,
    extra: { damageSource: { directEffectTraits: ['fire'] } },
  });
  assert.equal(fireTraitOtherDmg.total, 6, 'Elemental Defense fire:4 should resist fire-trait effects even with non-fire damage');

  const coldDmg = resolveCombatDamageMitigation([wizard], wizard, {
    targetId: wizard.id,
    rawDamage: 10,
    damageType: 'cold',
    isCrit: false,
    extra: { damageSource: { directEffectTraits: ['cold'] } },
  });
  assert.equal(coldDmg.total, 10, 'Elemental Defense fire:4 must not resist cold effects');
}

// 2. Inspiring Resilience save reaction: Bard/Champion L4, emotion/fear/mental, +1 or +2 vs undead
{
  const bard = makeActor({
    className: 'Bard',
    level: 4,
    feats: [makeFeat('feats:AbsqV1P8OAhChcRl', 'Inspiring Resilience', 4)],
  });
  const champion = makeActor({
    id: 'champ',
    className: 'Champion',
    level: 4,
    feats: [makeFeat('feats:AbsqV1P8OAhChcRl', 'Inspiring Resilience', 4)],
  });
  const mockWindows = {
    chooseSaveBeforeRoll: (_a: Combatant, choices: readonly string[]) =>
      choices.includes(INSPIRING_RESILIENCE) ? INSPIRING_RESILIENCE : undefined,
    chooseSaveFortuneBeforeRoll: () => false,
    chooseSaveAfterRoll: () => undefined,
  } as unknown as ReturnType<typeof createDamageWindows>;

  const fearCtx = { save: 'will' as const, traits: ['fear', 'mental'], magical: false };
  const fireCtx = { save: 'reflex' as const, traits: ['fire'], magical: true };
  assert.equal(saveResponsePossible(bard, fearCtx), true);
  assert.equal(saveResponsePossible(champion, fearCtx), true);
  assert.equal(saveResponsePossible(bard, fireCtx), false);
  assert.equal(saveResponsePossible(makeActor({ className: 'Bard', level: 4 }), fearCtx), false);

  const normal = resolveNativeSaveResponses(
    bard,
    fearCtx,
    (_a, nat, extra) => ({
      natural: nat,
      rollTotal: nat + 8 + extra.reduce((n, m) => n + m.value, 0),
      dc: 20,
      degree: 'success' as const,
    }),
    () => 12,
    mockWindows,
    true,
  );
  assert.equal(normal.inspiringResilience, true);
  assert.equal(normal.rollTotal, 21, 'Inspiring Resilience should add +1 circumstance normally');

  const vsUndead = resolveNativeSaveResponses(
    bard,
    { ...fearCtx, fromUndead: true },
    (_a, nat, extra) => ({
      natural: nat,
      rollTotal: nat + 8 + extra.reduce((n, m) => n + m.value, 0),
      dc: 20,
      degree: 'success' as const,
    }),
    () => 12,
    mockWindows,
    true,
  );
  assert.equal(vsUndead.rollTotal, 22, 'Inspiring Resilience should add +2 circumstance against undead');

  const data = saveResponseData(normal);
  assert.equal(data.inspiringResilience, true);
  const replayed = applyNativeSaveResponses([bard], bard.id, fearCtx, data, true);
  assert.equal(replayed.find((c) => c.id === bard.id)!.reactionAvailable, false, 'Replay must spend reaction');
}

console.log('Elemental Defense mitigation and Inspiring Resilience save reaction passed.');
