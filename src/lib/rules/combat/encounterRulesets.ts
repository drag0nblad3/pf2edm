import type { ConditionName } from '../../../types/pf2e';

/**
 * Universal PF2e combatant allegiance sides.
 * AI and action resolvers evaluate targeting legality from allegiance rather
 * than hardcoding player-vs-enemy binaries.
 */
export type CombatantAllegiance = 'party' | 'ally' | 'enemy' | 'neutral';

export interface AllegianceCombatantSnapshot {
  readonly id: string;
  readonly name: string;
  readonly allegiance: CombatantAllegiance;
  readonly hp: number;
  readonly maxHp: number;
  readonly conditions?: readonly ConditionName[];
  readonly defeated?: boolean;
  readonly nonlethalDefeated?: boolean;
}

export interface AllegianceFlipTrigger {
  readonly id: string;
  readonly combatantId: string;
  readonly fromAllegiance: CombatantAllegiance;
  readonly toAllegiance: CombatantAllegiance;
  /** Trigger once this combatant's HP drops at or below this value. */
  readonly selfHpAtOrBelow?: number;
  /** Trigger once a referenced combatant's HP drops at or below this value. */
  readonly watchedCombatantId?: string;
  readonly watchedHpAtOrBelow?: number;
  /** Trigger once a specific world/encounter flag is active. */
  readonly requiredFlag?: string;
  /** Optional priority enemy target ID after switching sides. */
  readonly focusTargetId?: string;
  readonly narrativeLog: string;
}

export interface AllegianceFlipOutcome {
  readonly triggerId: string;
  readonly combatantId: string;
  readonly previousAllegiance: CombatantAllegiance;
  readonly nextAllegiance: CombatantAllegiance;
  readonly focusTargetId?: string;
  readonly narrativeLog: string;
}

/** True when `a` and `b` treat each other as valid hostile targets. */
export function areCombatantsHostile(
  a: CombatantAllegiance,
  b: CombatantAllegiance,
): boolean {
  if (a === 'neutral' || b === 'neutral') return false;
  const aFriendly = a === 'party' || a === 'ally';
  const bFriendly = b === 'party' || b === 'ally';
  return aFriendly !== bFriendly;
}

/** True when `a` and `b` treat each other as valid allied/support targets. */
export function areCombatantsAllied(
  a: CombatantAllegiance,
  b: CombatantAllegiance,
): boolean {
  if (a === 'neutral' || b === 'neutral') return false;
  const aFriendly = a === 'party' || a === 'ally';
  const bFriendly = b === 'party' || b === 'ally';
  return aFriendly === bFriendly;
}

/**
 * Evaluate declarative mid-combat allegiance flips (e.g., an abused beast
 * turning on its handler once wounded, or a charmed ally breaking free).
 */
export function evaluateAllegianceFlips(
  combatants: readonly AllegianceCombatantSnapshot[],
  triggers: readonly AllegianceFlipTrigger[],
  activeFlags: readonly string[] = [],
  alreadyTriggeredIds: readonly string[] = [],
): AllegianceFlipOutcome[] {
  const byId = new Map(combatants.map((c) => [c.id, c]));
  const fired = new Set(alreadyTriggeredIds);
  const flags = new Set(activeFlags);
  const outcomes: AllegianceFlipOutcome[] = [];

  for (const trigger of triggers) {
    if (fired.has(trigger.id)) continue;
    const actor = byId.get(trigger.combatantId);
    if (!actor || actor.defeated || actor.allegiance !== trigger.fromAllegiance) continue;

    let satisfied = true;
    if (typeof trigger.selfHpAtOrBelow === 'number' && actor.hp > trigger.selfHpAtOrBelow) {
      satisfied = false;
    }
    if (trigger.watchedCombatantId && typeof trigger.watchedHpAtOrBelow === 'number') {
      const watched = byId.get(trigger.watchedCombatantId);
      if (!watched || watched.hp > trigger.watchedHpAtOrBelow) {
        satisfied = false;
      }
    }
    if (trigger.requiredFlag && !flags.has(trigger.requiredFlag)) {
      satisfied = false;
    }

    if (satisfied) {
      outcomes.push({
        triggerId: trigger.id,
        combatantId: actor.id,
        previousAllegiance: actor.allegiance,
        nextAllegiance: trigger.toAllegiance,
        ...(trigger.focusTargetId ? { focusTargetId: trigger.focusTargetId } : {}),
        narrativeLog: trigger.narrativeLog,
      });
    }
  }

  return outcomes;
}

/**
 * Declarative ruleset for constrained-roster arena bouts (such as sparring
 * tournaments with a maximum ring size, sideline buff support, nonlethal yields,
 * and protected non-combatant pilots).
 */
export interface ArenaBoutRuleset {
  readonly id: string;
  readonly maxActivePartyMembers: number;
  /** Maximum distance in feet from which sidelined allies may cast support effects. */
  readonly sidelineSupportRangeFt: number;
  /** Combatants yield automatically (nonlethal bout loss) at or below this HP. */
  readonly yieldAtHpOrBelow: number;
  /** Whether sideline allies may only use non-hostile support effects. */
  readonly sidelineNonHostileOnly: boolean;
  /** Optional target IDs that cannot be directly attacked without bout foul. */
  readonly protectedTargetIds?: readonly string[];
}

export function validateArenaRosterSelection(
  ruleset: ArenaBoutRuleset,
  partyIds: readonly string[],
  selectedRingIds: readonly string[],
): { readonly ok: true; readonly ringIds: readonly string[]; readonly sidelineIds: readonly string[] } | { readonly ok: false; readonly reason: string } {
  const uniqueSelected = [...new Set(selectedRingIds)];
  if (uniqueSelected.length === 0) {
    return { ok: false, reason: 'Select at least one party member to enter the bout.' };
  }
  if (uniqueSelected.length > ruleset.maxActivePartyMembers) {
    return {
      ok: false,
      reason: `At most ${ruleset.maxActivePartyMembers} party members may fight inside the arena ring at once.`,
    };
  }
  const partySet = new Set(partyIds);
  for (const id of uniqueSelected) {
    if (!partySet.has(id)) {
      return { ok: false, reason: `Selected combatant "${id}" is not in the active party.` };
    }
  }
  const ringSet = new Set(uniqueSelected);
  const sidelineIds = partyIds.filter((id) => !ringSet.has(id));
  return { ok: true, ringIds: uniqueSelected, sidelineIds };
}

export function isSidelineSupportLegal(
  ruleset: ArenaBoutRuleset,
  params: {
    readonly distanceFt: number;
    readonly targetsHostile: boolean;
    readonly targetId?: string;
  },
): { readonly ok: true } | { readonly ok: false; readonly reason: string } {
  if (params.distanceFt > ruleset.sidelineSupportRangeFt) {
    return {
      ok: false,
      reason: `Target is ${params.distanceFt} ft away; sideline support is limited to ${ruleset.sidelineSupportRangeFt} ft.`,
    };
  }
  if (ruleset.sidelineNonHostileOnly && params.targetsHostile) {
    return {
      ok: false,
      reason: 'Sidelined teammates may only cast buffs or beneficial support—never hostile actions.',
    };
  }
  if (params.targetId && ruleset.protectedTargetIds?.includes(params.targetId)) {
    return {
      ok: false,
      reason: 'Protected non-combatants (such as construct pilots) cannot be targeted during the bout.',
    };
  }
  return { ok: true };
}

export function evaluateBoutYield(
  ruleset: ArenaBoutRuleset,
  combatants: readonly AllegianceCombatantSnapshot[],
): {
  readonly yieldedIds: readonly string[];
  readonly boutEnded: boolean;
  readonly winner: 'party' | 'enemy' | null;
} {
  const yieldedIds = combatants
    .filter((c) => c.hp <= ruleset.yieldAtHpOrBelow || c.defeated || c.nonlethalDefeated)
    .map((c) => c.id);
  const yieldedSet = new Set(yieldedIds);
  const activeParty = combatants.filter(
    (c) => (c.allegiance === 'party' || c.allegiance === 'ally') && !yieldedSet.has(c.id),
  );
  const activeEnemy = combatants.filter(
    (c) => c.allegiance === 'enemy' && !yieldedSet.has(c.id),
  );
  if (activeEnemy.length === 0) {
    return { yieldedIds, boutEnded: true, winner: 'party' };
  }
  if (activeParty.length === 0) {
    return { yieldedIds, boutEnded: true, winner: 'enemy' };
  }
  return { yieldedIds, boutEnded: false, winner: null };
}

export interface EncounterMoraleTrigger {
  readonly id: string;
  readonly kind: 'low-hp-flee' | 'flag-morale-break' | 'nonlethal-victory' | 'containment-ritual';
  readonly targetCombatantIds?: readonly string[];
  readonly hpAtOrBelow?: number;
  readonly requiredFlag?: string;
  readonly endsEncounter?: boolean;
  readonly summary: string;
}

export interface MoraleResolution {
  readonly triggeredIds: readonly string[];
  readonly fleeingCombatantIds: readonly string[];
  readonly encounterResolved: boolean;
  readonly resolutionKind?: EncounterMoraleTrigger['kind'];
  readonly logs: readonly string[];
}

/**
 * Evaluate non-kill encounter resolutions (low-HP animal retreat, acoustic/item
 * morale breaks, ritual containment, or nonlethal victory).
 */
export function evaluateEncounterMorale(
  combatants: readonly AllegianceCombatantSnapshot[],
  triggers: readonly EncounterMoraleTrigger[],
  activeFlags: readonly string[] = [],
): MoraleResolution {
  const flags = new Set(activeFlags);
  const triggeredIds: string[] = [];
  const fleeing = new Set<string>();
  const logs: string[] = [];
  let encounterResolved = false;
  let resolutionKind: EncounterMoraleTrigger['kind'] | undefined;

  const enemies = combatants.filter((c) => c.allegiance === 'enemy');

  for (const trigger of triggers) {
    const scope = trigger.targetCombatantIds?.length
      ? enemies.filter((c) => trigger.targetCombatantIds!.includes(c.id))
      : enemies;

    if (trigger.kind === 'low-hp-flee' && typeof trigger.hpAtOrBelow === 'number') {
      const rattled = scope.filter((c) => !c.defeated && c.hp > 0 && c.hp <= trigger.hpAtOrBelow!);
      if (rattled.length > 0) {
        triggeredIds.push(trigger.id);
        for (const c of rattled) fleeing.add(c.id);
        logs.push(trigger.summary);
        if (trigger.endsEncounter && enemies.every((e) => e.defeated || fleeing.has(e.id))) {
          encounterResolved = true;
          resolutionKind = trigger.kind;
        }
      }
      continue;
    }

    if ((trigger.kind === 'flag-morale-break' || trigger.kind === 'containment-ritual') && trigger.requiredFlag) {
      if (flags.has(trigger.requiredFlag)) {
        triggeredIds.push(trigger.id);
        for (const c of scope) fleeing.add(c.id);
        logs.push(trigger.summary);
        if (trigger.endsEncounter) {
          encounterResolved = true;
          resolutionKind = trigger.kind;
        }
      }
      continue;
    }

    if (trigger.kind === 'nonlethal-victory') {
      const allNeutralized = enemies.length > 0 && enemies.every((e) => e.defeated || e.nonlethalDefeated || fleeing.has(e.id));
      const anyNonlethal = enemies.some((e) => e.nonlethalDefeated);
      if (allNeutralized && anyNonlethal) {
        triggeredIds.push(trigger.id);
        logs.push(trigger.summary);
        if (trigger.endsEncounter !== false) {
          encounterResolved = true;
          resolutionKind = trigger.kind;
        }
      }
    }
  }

  return {
    triggeredIds,
    fleeingCombatantIds: [...fleeing],
    encounterResolved,
    ...(resolutionKind ? { resolutionKind } : {}),
    logs,
  };
}
