import type { CharacterSheet, Combatant, ConditionInstance } from '../../../types/pf2e';
import type { EffectCheckModifier } from '../../../lib/rules/effects/conditions';
import { applyCombatHealing } from '../../../lib/rules/integration/combatHealing';
import { settleCombatConditionGrants } from '../../../lib/rules/integration/combatConditionGrants';
import { isNear } from '../../../lib/rules/combat/gridGeometry';
import { CRUSADER_RELIC_GIFTS } from './subsystems';
import type { AshesApState, CharacterRelicRecord, CrusaderRelicGiftSpec } from './types';

export interface ActiveRelicPowerSpec {
  readonly id: string;
  readonly name: string;
  readonly keepsakeName: string;
  readonly actionCost: 1 | 2;
  readonly frequency: string;
  readonly targetKind: 'self' | 'ally' | 'enemy';
  readonly rangeFt: number;
  readonly summary: string;
  readonly mechanicalContract: string;
}

export interface AshesRelicCombatProjection {
  readonly partyStartingConditions: Readonly<Record<string, readonly ConditionInstance[]>>;
  readonly partyStartingResistances: Readonly<Record<string, readonly { type: string; value: number }[]>>;
  readonly partyRelicPowers: Readonly<Record<string, readonly ActiveRelicPowerSpec[]>>;
}

export type RelicGiftRuntimeStatus =
  | { readonly kind: 'live-in-combat'; readonly detail: string }
  | { readonly kind: 'ready-to-awaken'; readonly detail: string }
  | { readonly kind: 'locked'; readonly detail: string };

export interface RelicPowerExecutionResult {
  readonly ok: boolean;
  readonly combatants: Combatant[];
  readonly detail: string;
  readonly actionsSpent: number;
}

const GIFT_BY_ID = new Map<string, CrusaderRelicGiftSpec>(
  CRUSADER_RELIC_GIFTS.map((gift) => [gift.id, gift]),
);

const ACTIVE_POWER_META: Readonly<
  Record<string, { readonly targetKind: 'self' | 'ally' | 'enemy'; readonly rangeFt: number }>
> = {
  'relic-life-m1-field-mend': { targetKind: 'ally', rangeFt: 5 },
  'relic-life-M1-vital-bastion': { targetKind: 'self', rangeFt: 15 },
  'relic-soul-m1-ghost-edge': { targetKind: 'self', rangeFt: 0 },
  'relic-soul-M1-spirit-rebuke': { targetKind: 'enemy', rangeFt: 30 },
  'relic-light-m1-watchfire-beam': { targetKind: 'enemy', rangeFt: 30 },
  'relic-light-M1-consecrated-flare': { targetKind: 'enemy', rangeFt: 60 },
  'relic-light-g-sunburst-vigil': { targetKind: 'self', rangeFt: 30 },
  'relic-shadow-m1-ash-cloak': { targetKind: 'self', rangeFt: 0 },
  'relic-shadow-m2-dusk-step': { targetKind: 'self', rangeFt: 0 },
  'relic-shadow-g-phantom-vanguard': { targetKind: 'self', rangeFt: 20 },
  'relic-death-m1-spiral-mark': { targetKind: 'enemy', rangeFt: 60 },
  'relic-death-M1-sever-tether': { targetKind: 'enemy', rangeFt: 60 },
  'relic-death-g-final-sentence': { targetKind: 'enemy', rangeFt: 60 },
  'relic-metal-m1-silver-sheen': { targetKind: 'self', rangeFt: 0 },
  'relic-metal-M2-forged-aegis': { targetKind: 'self', rangeFt: 15 },
  'relic-metal-g-ozem-bastion': { targetKind: 'self', rangeFt: 0 },
};

export type AshesEscalationPhase =
  | 'act1-border-watch'
  | 'act2-county-intrigue'
  | 'act3-gravelands-crusade';

export interface AshesEscalationSummary {
  readonly phase: AshesEscalationPhase;
  readonly label: string;
  readonly subtitle: string;
  readonly sealChordTier: 0 | 1 | 2;
  readonly sealChordBenefit: string;
}

/**
 * Derive the current campaign escalation phase from persistent world flags and
 * consecrated sites so Bastion/Watch-Table mechanics and combat resonance evolve
 * organically from Border Survival (Act I) -> County Intrigue (Act II) ->
 * Gravelands Crusade (Act III+).
 */
export function deriveAshesEscalationPhase(
  worldFlags: readonly string[],
  state: AshesApState | null,
): AshesEscalationSummary {
  const flags = new Set(worldFlags);
  const sites = state?.consecratedSites.length ?? 0;
  const sealChordTier: 0 | 1 | 2 = sites >= 4 ? 2 : sites >= 2 ? 1 : 0;
  const sealChordBenefit =
    sealChordTier === 2
      ? 'Fivefold Seal-Chord (Grand Resonance): +1 status to saves vs void/death/undead & Resistance 5 void'
      : sealChordTier === 1
        ? 'Fivefold Seal-Chord (Iron & Silver Resonance): +1 status to saves vs void/death/undead'
        : 'Purify 2 Consecration Sites to awaken Fivefold Seal-Chord combat resonance.';

  if (
    sites >= 2 ||
    flags.has('ashes_consecration_site_2') ||
    flags.has('ashes_carrion_hill_cleared')
  ) {
    return {
      phase: 'act3-gravelands-crusade',
      label: 'Phase III · Gravelands Crusade',
      subtitle: 'Forward refuges, Sir Malrik’s oath, and Fivefold Seal-Chord attunement',
      sealChordTier,
      sealChordBenefit,
    };
  }
  if (
    sites >= 1 ||
    flags.has('ashes_consecration_site_1') ||
    flags.has('ashes_corvus_defeated') ||
    flags.has('ashes_lepidstadt_charter')
  ) {
    return {
      phase: 'act2-county-intrigue',
      label: 'Phase II · Counties of Lantern & Fog',
      subtitle: 'Palatine warrants, Seventh Lantern counter-espionage, and Caliphas leverage',
      sealChordTier,
      sealChordBenefit,
    };
  }
  return {
    phase: 'act1-border-watch',
    label: 'Phase I · The Ash-Line Watch',
    subtitle: 'Border survival, salt-line upkeep, and parish defense on Lantern Watch ridge',
    sealChordTier,
    sealChordBenefit,
  };
}

/**
 * Pure projection from awakened Reforged Crusader Relics in `AshesApState`
 * into native PF2e `ConditionInstance` (`EffectCheckModifier`), resistances,
 * and executable active relic powers consumed by combat initialization and UI.
 */
export function projectAshesRelicCombatGrants(
  party: readonly CharacterSheet[],
  state: AshesApState | null,
): AshesRelicCombatProjection {
  if (!state) {
    return { partyStartingConditions: {}, partyStartingResistances: {}, partyRelicPowers: {} };
  }

  const partyStartingConditions: Record<string, ConditionInstance[]> = {};
  const partyStartingResistances: Record<string, { type: string; value: number }[]> = {};
  const partyRelicPowers: Record<string, ActiveRelicPowerSpec[]> = {};
  const sitesCount = state.consecratedSites.length;
  const hasScoutStables = state.bastionUpgrades.includes('scout-stables');

  for (const pc of party) {
    const relic: CharacterRelicRecord | undefined = state.characterRelics[pc.id];
    if (!relic || (relic.awakenedGiftIds.length === 0 && sitesCount < 2 && !hasScoutStables)) {
      continue;
    }

    const checkModifiers: EffectCheckModifier[] = [];
    const resistances = new Map<string, number>();
    const activeNotes: string[] = [];
    const powers: ActiveRelicPowerSpec[] = [];

    const addResistance = (type: string, value: number) => {
      const prev = resistances.get(type) ?? 0;
      if (value > prev) resistances.set(type, value);
    };

    if (sitesCount >= 2) {
      checkModifiers.push({
        kind: 'check',
        selector: 'save',
        type: 'status',
        value: 1,
        anyEffectTraits: ['void', 'death', 'undead'],
      });
      activeNotes.push(`Fivefold Seal-Chord (${sitesCount}/5 sites: +1 status saves vs void/death/undead)`);
    }
    if (sitesCount >= 4) {
      addResistance('void', 5);
      activeNotes.push('Grand Seal-Chord (resist 5 void)');
    }
    if (hasScoutStables) {
      checkModifiers.push({
        kind: 'check',
        selector: 'perception',
        type: 'circumstance',
        value: 1,
      });
      activeNotes.push('Ash-Line Scout Stables (+1 circumstance Perception)');
    }

    for (const giftId of relic.awakenedGiftIds) {
      const gift = GIFT_BY_ID.get(giftId);
      if (!gift) continue;

      const activeMeta = ACTIVE_POWER_META[gift.id];
      if (activeMeta && (gift.actionCost === '1-action' || gift.actionCost === '2-actions')) {
        powers.push({
          id: gift.id,
          name: gift.name,
          keepsakeName: relic.keepsakeName,
          actionCost: gift.actionCost === '2-actions' ? 2 : 1,
          frequency: gift.frequency,
          targetKind: activeMeta.targetKind,
          rangeFt: activeMeta.rangeFt,
          summary: gift.summary,
          mechanicalContract: gift.mechanicalContract,
        });
      }

      switch (gift.id) {
        case 'relic-life-m2-plague-ward':
          checkModifiers.push({
            kind: 'check',
            selector: 'save',
            attribute: 'con',
            type: 'status',
            value: 1,
            anyEffectTraits: ['disease', 'void', 'necromancy'],
          });
          activeNotes.push('Ash-Line Plague Ward (+1 status Fort vs disease/void)');
          break;

        case 'relic-soul-m2-anchor-spirit':
          checkModifiers.push({
            kind: 'check',
            selector: 'save',
            attribute: 'wis',
            type: 'status',
            value: 1,
            anyEffectTraits: ['possession', 'death', 'fear'],
          });
          activeNotes.push('Anchored Soul-Seal (+1 status Will vs possession/death/fear)');
          break;

        case 'relic-soul-M2-ward-soul-tether':
          addResistance('void', 10);
          addResistance('spirit', 10);
          activeNotes.push('Soul-Warden’s Shroud (resist 10 void/spirit)');
          break;

        case 'relic-light-m2-lantern-halo':
          checkModifiers.push({
            kind: 'check',
            selector: 'perception',
            type: 'status',
            value: 1,
          });
          activeNotes.push('Lantern Watch Halo (+1 status Perception)');
          break;

        case 'relic-shadow-m1-ash-cloak':
          checkModifiers.push({
            kind: 'check',
            selector: 'skill',
            attribute: 'dex',
            type: 'status',
            value: 1,
          });
          activeNotes.push('Ash-Mist Cloak (+1 status Stealth/DEX checks)');
          break;

        case 'relic-shadow-M1-snuff-scent':
          addResistance('cold', 5);
          addResistance('void', 5);
          activeNotes.push('Veil Against Lifesense (resist 5 cold/void)');
          break;

        case 'relic-death-m2-grave-ward': {
          const voidRes = Math.max(2, Math.floor(pc.level / 2));
          addResistance('void', voidRes);
          activeNotes.push(`Funerary Equilibrium (resist ${voidRes} void)`);
          break;
        }

        default:
          activeNotes.push(`${gift.name} (${gift.actionCost}, ${gift.frequency})`);
          break;
      }
    }

    if (checkModifiers.length > 0 || activeNotes.length > 0) {
      partyStartingConditions[pc.id] = [
        {
          name: 'Relic Gift',
          sourceId: `ashes-relic:${pc.id}`,
          applicationId: `ashes-relic:${pc.id}`,
          note: `${relic.keepsakeName}: ${activeNotes.join(' · ')}`,
          ...(checkModifiers.length > 0 ? { checkModifiers } : {}),
        },
      ];
    }

    if (resistances.size > 0) {
      partyStartingResistances[pc.id] = [...resistances.entries()].map(([type, value]) => ({
        type,
        value,
      }));
    }

    if (powers.length > 0) {
      partyRelicPowers[pc.id] = powers;
    }
  }

  return { partyStartingConditions, partyStartingResistances, partyRelicPowers };
}

/**
 * Pure executor for active 1–2 action Reforged Crusader Relic powers in combat.
 * Routes all HP restoration through `applyCombatHealing` and all condition grants
 * through `settleCombatConditionGrants` (zero raw HP or condition mutation).
 */
export function executeAshesRelicPower(
  combatants: readonly Combatant[],
  actorId: string,
  power: ActiveRelicPowerSpec,
  targetId?: string,
  rollDie: (sides: number) => number = (sides) => Math.floor(Math.random() * sides) + 1,
): RelicPowerExecutionResult {
  const actor = combatants.find((c) => c.id === actorId);
  if (!actor || actor.defeated) {
    return { ok: false, combatants: [...combatants], detail: 'Active hero unavailable.', actionsSpent: 0 };
  }

  const target = targetId ? combatants.find((c) => c.id === targetId && !c.defeated) : undefined;
  const relicDc = 14 + actor.level;

  if (power.targetKind === 'ally') {
    const recipient = target && target.side === actor.side ? target : actor;
    if (recipient.id !== actor.id && !isNear(actor, recipient, Math.max(5, power.rangeFt))) {
      return {
        ok: false,
        combatants: [...combatants],
        detail: `${power.name} requires a willing ally within ${power.rangeFt} ft (or target yourself).`,
        actionsSpent: 0,
      };
    }
    const rolled = rollDie(8) + actor.level;
    const healed = applyCombatHealing([...combatants], recipient.id, rolled, {
      magical: true,
      healingPolarity: 'vitality',
    });
    return {
      ok: true,
      combatants: healed.state,
      detail: `${power.keepsakeName} flares with ${power.name}: restores ${rolled} vitality HP to ${recipient.name}.`,
      actionsSpent: power.actionCost,
    };
  }

  if (power.targetKind === 'enemy') {
    if (!target || target.side === actor.side) {
      return {
        ok: false,
        combatants: [...combatants],
        detail: `Select a hostile target within ${power.rangeFt} ft for ${power.name}.`,
        actionsSpent: 0,
      };
    }
    if (!isNear(actor, target, power.rangeFt)) {
      return {
        ok: false,
        combatants: [...combatants],
        detail: `${target.name} is beyond ${power.rangeFt} ft range for ${power.name}.`,
        actionsSpent: 0,
      };
    }

    const isUndead = Boolean(target.traits?.some((t) => t.trim().toLowerCase() === 'undead'));

    if (power.id === 'relic-light-m1-watchfire-beam') {
      const d20 = rollDie(20);
      const saveTotal = d20 + target.saves.fortitude;
      if (saveTotal < relicDc) {
        const rounds = isUndead ? 2 : 1;
        const next = settleCombatConditionGrants(combatants, target.id, [
          { name: 'Dazzled', durationRounds: rounds, sourceId: actor.id },
        ]);
        return {
          ok: true,
          combatants: next,
          detail: `${power.name} (DC ${relicDc}): ${target.name} rolls Fortitude ${saveTotal} (fail) — Dazzled for ${rounds} round(s)!`,
          actionsSpent: power.actionCost,
        };
      }
      return {
        ok: true,
        combatants: [...combatants],
        detail: `${power.name} (DC ${relicDc}): ${target.name} rolls Fortitude ${saveTotal} (success) and shields its eyes.`,
        actionsSpent: power.actionCost,
      };
    }

    if (power.id === 'relic-death-m1-spiral-mark') {
      const dice = actor.level >= 17 ? '3d6' : actor.level >= 9 ? '2d6' : '1d6';
      const next = settleCombatConditionGrants(combatants, target.id, [
        {
          name: 'Relic Gift',
          sourceId: `${power.id}:${actor.id}`,
          applicationId: `${power.id}:${actor.id}`,
          durationRounds: 2,
          note: `Spiral of Final Rest: next hit from ${actor.name} deals +${dice} vitality damage${isUndead ? ' (undead marked)' : ''}`,
        },
      ]);
      return {
        ok: true,
        combatants: next,
        detail: `${power.name}: Pharasma’s spiral brands ${target.name} (+${dice} vitality damage on your next hit).`,
        actionsSpent: power.actionCost,
      };
    }

    if (power.id === 'relic-death-M1-sever-tether') {
      const d20 = rollDie(20);
      const saveTotal = d20 + target.saves.fortitude;
      if (saveTotal < relicDc) {
        const next = settleCombatConditionGrants(combatants, target.id, [
          { name: 'Enfeebled', value: 1, durationRounds: 2, sourceId: actor.id },
        ]);
        return {
          ok: true,
          combatants: next,
          detail: `${power.name} (DC ${relicDc}): ${target.name} fails Fortitude (${saveTotal}) — Enfeebled 1 and necrotic healing severed for 2 rounds!`,
          actionsSpent: power.actionCost,
        };
      }
      return {
        ok: true,
        combatants: [...combatants],
        detail: `${power.name} (DC ${relicDc}): ${target.name} resists with Fortitude ${saveTotal}.`,
        actionsSpent: power.actionCost,
      };
    }

    // General enemy save/rebuke power (Spirit Rebuke, Dawn-Lance Flare, Final Sentence)
    const saveMod = power.id === 'relic-soul-M1-spirit-rebuke' ? target.saves.will : target.saves.reflex;
    const d20 = rollDie(20);
    const saveTotal = d20 + saveMod;
    if (saveTotal < relicDc) {
      const next = settleCombatConditionGrants(combatants, target.id, [
        { name: 'Off-Guard', durationRounds: 1, sourceId: actor.id },
      ]);
      return {
        ok: true,
        combatants: next,
        detail: `${power.name} (DC ${relicDc}): ${target.name} fails save (${saveTotal}) — staggered and Off-Guard until next turn!`,
        actionsSpent: power.actionCost,
      };
    }
    return {
      ok: true,
      combatants: [...combatants],
      detail: `${power.name} (DC ${relicDc}): ${target.name} succeeds on its save (${saveTotal}).`,
      actionsSpent: power.actionCost,
    };
  }

  // Self-buff / aura relic powers (Spirit-Tethered Edge, Ash-Mist Cloak, Crusader's Silver Sheen, Auras)
  const grants: ConditionInstance[] = [
    {
      name: 'Relic Gift',
      sourceId: `${power.id}:${actor.id}`,
      applicationId: `${power.id}:${actor.id}`,
      durationRounds: 10,
      note: `${power.name}: ${power.mechanicalContract}`,
      ...(power.id === 'relic-metal-M2-forged-aegis'
        ? { checkModifiers: [{ kind: 'dc' as const, selector: 'ac' as const, type: 'status' as const, value: 1 }] }
        : power.id === 'relic-light-g-sunburst-vigil'
          ? { checkModifiers: [{ kind: 'check' as const, selector: 'save' as const, type: 'status' as const, value: 1 }] }
          : {}),
    },
  ];
  if (power.id === 'relic-shadow-m1-ash-cloak') {
    grants.push({ name: 'Concealed', durationRounds: 10, sourceId: actor.id });
  }
  const next = settleCombatConditionGrants(combatants, actor.id, grants);
  return {
    ok: true,
    combatants: next,
    detail: `${power.keepsakeName} invokes ${power.name}: ${power.summary}`,
    actionsSpent: power.actionCost,
  };
}

/**
 * Summarize a gift's live status for the Crusader Relics tab in AshesBastionHub.
 */
export function describeRelicGiftStatus(
  gift: CrusaderRelicGiftSpec,
  relic: CharacterRelicRecord,
  characterLevel: number,
  consecratedSiteCount: number,
): RelicGiftRuntimeStatus {
  if (relic.awakenedGiftIds.includes(gift.id)) {
    const hasActiveButton = Boolean(ACTIVE_POWER_META[gift.id]);
    const isAutoPassive = [
      'relic-life-m2-plague-ward',
      'relic-soul-m2-anchor-spirit',
      'relic-soul-M2-ward-soul-tether',
      'relic-light-m2-lantern-halo',
      'relic-shadow-m1-ash-cloak',
      'relic-shadow-M1-snuff-scent',
      'relic-death-m2-grave-ward',
    ].includes(gift.id);
    return {
      kind: 'live-in-combat',
      detail:
        hasActiveButton && isAutoPassive
          ? 'Awakened · Passive + Active Combat Button'
          : hasActiveButton
            ? 'Awakened · Live Combat Action Button'
            : isAutoPassive
              ? 'Awakened · Auto-applied in combat'
              : 'Awakened · Tracked on combatant card',
    };
  }
  if (characterLevel < gift.minLevel) {
    return { kind: 'locked', detail: `Requires Level ${gift.minLevel}` };
  }
  if (consecratedSiteCount < gift.requiredConsecrationSites) {
    return {
      kind: 'locked',
      detail: `Requires ${gift.requiredConsecrationSites} Consecrated Site(s)`,
    };
  }
  return { kind: 'ready-to-awaken', detail: 'Eligible to awaken now' };
}
