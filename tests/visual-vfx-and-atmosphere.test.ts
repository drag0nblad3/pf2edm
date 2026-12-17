import { describe, test } from 'node:test';
import { expect } from './expectShim';
import {
  CombatParticleSimulation,
  deriveTokenImpactCue,
  resolveVfxTheme,
  shouldTriggerImpactShake,
} from '../src/lib/vfx/combatParticleEngine';
import {
  buildCurvedTravelPath,
  inferExplorationAtmosphere,
} from '../src/lib/vfx/explorationAtmosphere';
import type { CombatVfxEvent } from '../src/components/CombatVfxLayer';

function makeEvent(overrides: Partial<CombatVfxEvent>): CombatVfxEvent {
  return {
    id: 'test-fx-1',
    kind: 'damage_icons',
    fromX: 2,
    fromY: 2,
    toX: 5,
    toY: 4,
    color: '#FB923C',
    ...overrides,
  };
}

describe('Painterly Fantasy Combat VFX Engine', () => {
  test('generates distinct spell choreography (runes, lightning, light shafts, smears) and decays to idle', () => {
    const sim = new CombatParticleSimulation();

    const lightning = sim.ingestEvent(
      makeEvent({
        id: 'fx-bolt',
        kind: 'spell_line',
        damageType: 'electricity',
        diceCount: 6,
        affectedCells: [
          { x: 4, y: 3, delayMs: 0 },
          { x: 5, y: 4, delayMs: 60 },
        ],
      }),
      44,
      { seed: 42 },
    );
    expect(lightning.theme).toBe('electricity');
    expect(lightning.hasCastRune).toBe(true);
    expect(lightning.hasLightning).toBe(true);
    expect(lightning.particleCount).toBeGreaterThan(8);
    expect(sim.isActive).toBe(true);

    const heal = sim.ingestEvent(
      makeEvent({ id: 'fx-heal', kind: 'heal_aura', color: '#34D399' }),
      44,
      { seed: 43 },
    );
    expect(heal.theme).toBe('heal');
    expect(heal.hasCastRune).toBe(true);
    expect(heal.hasLightShafts).toBe(true);

    const critSlash = sim.ingestEvent(
      makeEvent({ id: 'fx-crit', kind: 'crit_slash', damageType: 'slashing', isCrit: true, diceCount: 4 }),
      44,
      { seed: 44 },
    );
    expect(critSlash.hasSlashSmear).toBe(true);
    expect(critSlash.shake).not.toBeNull();

    // Advance simulation until all particles/rings/arcs expire (0% idle CPU guarantee)
    for (let i = 0; i < 120; i++) sim.step(0.05);
    expect(sim.isActive).toBe(false);
  });

  test('applies balanced micro-shake strictly to crits and heavy tiers, never routine hits or reduced motion', () => {
    expect(shouldTriggerImpactShake({ kind: 'slash', isCrit: false, diceCount: 2 })).toBeNull();
    expect(shouldTriggerImpactShake({ kind: 'miss_slash', isCrit: false, diceCount: 4 })).toBeNull();
    expect(shouldTriggerImpactShake({ kind: 'heal_aura', isCrit: false, diceCount: 8 })).toBeNull();
    expect(shouldTriggerImpactShake({ kind: 'damage_icons', isCrit: false, diceCount: 3 })).toBeNull();

    const critShake = shouldTriggerImpactShake({ kind: 'damage_icons', isCrit: true, diceCount: 2 });
    expect(critShake).not.toBeNull();
    expect(critShake!.amplitudePx).toBeLessThanOrEqual(5);

    const heavySpellShake = shouldTriggerImpactShake({ kind: 'spell_burst', isCrit: false, diceCount: 8 });
    expect(heavySpellShake).not.toBeNull();

    // Reduced motion always suppresses camera shake
    expect(shouldTriggerImpactShake({ kind: 'crit_slash', isCrit: true, diceCount: 12 }, true)).toBeNull();
  });

  test('derives directional token impact recoil and resolves all 15 PF2e damage themes', () => {
    const hitCue = deriveTokenImpactCue(makeEvent({ kind: 'slash', fromX: 2, fromY: 2, toX: 4, toY: 2 }));
    expect(hitCue).not.toBeNull();
    expect(hitCue!.kind).toBe('hit');
    expect(hitCue!.dx).toBeGreaterThan(0);

    const healCue = deriveTokenImpactCue(makeEvent({ kind: 'heal_aura' }));
    expect(healCue?.kind).toBe('heal');

    expect(deriveTokenImpactCue(makeEvent({ kind: 'miss_slash' }))).toBeNull();
    expect(deriveTokenImpactCue(makeEvent({ kind: 'save_badge' }))).toBeNull();

    const allTypes = [
      'fire',
      'cold',
      'electricity',
      'acid',
      'poison',
      'sonic',
      'force',
      'mental',
      'vitality',
      'void',
      'spirit',
      'bleed',
      'slashing',
      'piercing',
      'bludgeoning',
    ] as const;
    for (const dt of allTypes) {
      expect(resolveVfxTheme({ kind: 'damage_icons', damageType: dt })).toBe(dt);
    }
  });
});

describe('Exploration Mode Atmosphere & Travel Trails', () => {
  test('infers accurate painterly ambient presets across diverse Golarion scenes', () => {
    expect(inferExplorationAtmosphere('Nar-Voth Gateworks', 'Darklands Stratum I').id).toBe('darklands_cavern');
    expect(inferExplorationAtmosphere('Talmandor Orrery Stacks', 'Absalom Arcane Archive').id).toBe('arcane_sanctum');
    expect(inferExplorationAtmosphere('Sunken Crypt of Chains', 'Cairnlands Vault').id).toBe('dungeon_vault');
    expect(inferExplorationAtmosphere('High Tide Reef', 'Absalom Harbor').id).toBe('storm_coast');
    expect(inferExplorationAtmosphere('Grand Lodge Courtyard', 'Absalom Foreign Quarter').id).toBe('tavern_hearth');
    expect(inferExplorationAtmosphere('Greenveil Timber Trail', 'Northern Frontier').id).toBe('wilds_forest');
  });

  test('builds smooth curved quadratic Bezier cartographer travel trails', () => {
    const path = buildCurvedTravelPath({ x: 18, y: 72 }, { x: 64, y: 28 });
    expect(path.startsWith('M 18.00 72.00 Q ')).toBe(true);
    expect(path.endsWith(' 64.00 28.00')).toBe(true);
  });
});
