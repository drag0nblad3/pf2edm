import type { CharacterSheet, ConditionInstance } from '../../../types/pf2e';
import type { EffectCheckModifier } from '../../../lib/rules/effects/conditions';
import { CRUSADER_RELIC_GIFTS } from './subsystems';
import type { AshesApState, CharacterRelicRecord, CrusaderRelicGiftSpec } from './types';

export interface AshesRelicCombatProjection {
  readonly partyStartingConditions: Readonly<Record<string, readonly ConditionInstance[]>>;
  readonly partyStartingResistances: Readonly<Record<string, readonly { type: string; value: number }[]>>;
}

export type RelicGiftRuntimeStatus =
  | { readonly kind: 'live-in-combat'; readonly detail: string }
  | { readonly kind: 'ready-to-awaken'; readonly detail: string }
  | { readonly kind: 'locked'; readonly detail: string };

const GIFT_BY_ID = new Map<string, CrusaderRelicGiftSpec>(
  CRUSADER_RELIC_GIFTS.map((gift) => [gift.id, gift]),
);

/**
 * Pure projection from awakened Reforged Crusader Relics in `AshesApState`
 * into native PF2e `ConditionInstance` (`EffectCheckModifier`) and resistance
 * grants consumed by `encounterInitialization.ts`.
 *
 * Strictly uses native typed modifier stacking (status bonuses do not stack
 * with other status bonuses) and never invents custom Combatant fields.
 */
export function projectAshesRelicCombatGrants(
  party: readonly CharacterSheet[],
  state: AshesApState | null,
): AshesRelicCombatProjection {
  if (!state) {
    return { partyStartingConditions: {}, partyStartingResistances: {} };
  }

  const partyStartingConditions: Record<string, ConditionInstance[]> = {};
  const partyStartingResistances: Record<string, { type: string; value: number }[]> = {};

  for (const pc of party) {
    const relic: CharacterRelicRecord | undefined = state.characterRelics[pc.id];
    if (!relic || relic.awakenedGiftIds.length === 0) continue;

    const checkModifiers: EffectCheckModifier[] = [];
    const resistances = new Map<string, number>();
    const activeNotes: string[] = [];

    const addResistance = (type: string, value: number) => {
      const prev = resistances.get(type) ?? 0;
      if (value > prev) resistances.set(type, value);
    };

    for (const giftId of relic.awakenedGiftIds) {
      const gift = GIFT_BY_ID.get(giftId);
      if (!gift) continue;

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
  }

  return { partyStartingConditions, partyStartingResistances };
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
    const isAutoProjected = [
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
      detail: isAutoProjected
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
