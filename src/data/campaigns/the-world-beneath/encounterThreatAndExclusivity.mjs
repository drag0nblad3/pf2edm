/**
 * Pure, browser-safe PF2e dynamic combat difficulty forecaster & mutually exclusive branch lock resolver.
 * Shared by both Node audit/simulation scripts and the Darklands Atlas React UI.
 */

const PF2E_CREATURE_XP = {
  '-4': 10,
  '-3': 15,
  '-2': 20,
  '-1': 30,
  '0': 40,
  '1': 60,
  '2': 80,
  '3': 120,
  '4': 160,
};

const PF2E_RELATIVE_FACTOR = {
  '-4': 0.25,
  '-3': 0.375,
  '-2': 0.5,
  '-1': 0.75,
  '0': 1.0,
  '1': 1.5,
  '2': 2.0,
  '3': 2.5,
  '4': 3.0,
};

/**
 * PF2e fixed-level XP scaling multiplier based on (intendedLevel - partyLevel).
 * Under Discovery-First Delver rules, combat/hazard XP scales by multiplier (0.55)
 * and caps at maxEncounterXp (90 XP); encounters > 4 levels below party yield 0 XP.
 */
export function scalePf2eXp(
  nominalXp,
  intendedLevel,
  partyLevel,
  { multiplier = 0.55, maxEncounterXp = 90 } = {}
) {
  const diff = intendedLevel - partyLevel;
  if (diff < -4) return 0;
  const clamped = Math.max(-4, Math.min(4, diff));
  const raw = Math.round(nominalXp * PF2E_RELATIVE_FACTOR[String(clamped)] * multiplier);
  return Math.min(maxEncounterXp, raw);
}

/**
 * Classifies how much difficulty intel is available to the player BEFORE entering combat.
 * - 'hidden-ambush': Concealed lurkers, cloakers, ropers, assassins, or sprung ambushes (Unknown until scouted)
 * - 'telegraphed': Guarded gates, patrols, toll posts, wardens, colossi, bosses, or named faction forces (Exact ahead of time)
 * - 'scoutable': Ordinary chamber inhabitants/lairs (Estimated band ahead of time; exact once scouted)
 */
export function inferEncounterIntelVisibility(enc) {
  if (enc.intelVisibility) return enc.intelVisibility;
  const text = `${enc.id || ''} ${enc.name || ''} ${enc.activation || ''} ${enc.nominalThreat || ''}`.toLowerCase();
  if (/ambush|cloaker|lurker|stalker|roper|mimic|assassin|hidden|burrow|trap-sprung|faceless/.test(text)) {
    return 'hidden-ambush';
  }
  if (
    /boss|extreme|warden|titan|colossus|leviathan|phoenix|elder|prime|guardian|toll|patrol|gate|sentinel|custodian|claimant|vanguard|war-chief|dragon-mage|choirmaster|master|guild-master|automaton|monolith|king|queen/.test(
      text
    )
  ) {
    return 'telegraphed';
  }
  return 'scoutable';
}

function computeDynamicPf2eBudget(enc, partyLevel) {
  if (Array.isArray(enc.members) && enc.members.length > 0) {
    let total = 0;
    for (const m of enc.members) {
      const count = m.count ?? 1;
      const diff = (m.level ?? enc.intendedLevel ?? 1) - partyLevel;
      if (diff < -4) continue;
      if (diff > 4) {
        total += count * (160 + (diff - 4) * 80);
      } else {
        total += count * PF2E_CREATURE_XP[String(diff)];
      }
    }
    return total;
  }

  const nominal = enc.nominalXp ?? enc.xp ?? 80;
  const diff = (enc.intendedLevel ?? enc.level ?? 1) - partyLevel;
  if (diff < -4) return 0;
  if (diff <= 4) {
    return Math.round(nominal * PF2E_RELATIVE_FACTOR[String(diff)]);
  }
  // Steeply dangerous when party enters >4 levels underleveled
  return Math.round(nominal * (3.0 + (diff - 4) * 1.25));
}

function classifyPf2eThreat(budgetXp, levelDiff) {
  if (levelDiff < -4 || budgetXp <= 0) return 'Outleveled';
  if (budgetXp < 50) return 'Trivial';
  if (budgetXp < 70) return 'Low';
  if (budgetXp < 100) return 'Moderate';
  if (budgetXp < 140) return 'Severe';
  if (budgetXp < 180) return 'Extreme';
  return 'Overwhelming';
}

const THREAT_ORDER = ['Outleveled', 'Trivial', 'Low', 'Moderate', 'Severe', 'Extreme', 'Overwhelming'];

const ADVISORIES = {
  Outleveled: 'Far below party level — routine sweep (0 XP)',
  Trivial: 'Low risk — quick tactical warm-up',
  Low: 'Manageable fight — conserves daily resources',
  Moderate: 'Even match — standard tactical engagement',
  Severe: 'Dangerous fight — heal up and plan positioning',
  Extreme: 'Boss-tier lethality — prepare consumables and exits',
  Overwhelming: 'Deadly level gap — scout bypass or gain levels first',
};

/**
 * Computes the dynamic PF2e difficulty rating and live XP payout for a fixed encounter
 * at the player's current party level, respecting pre-combat intel visibility.
 */
export function rateEncounterForPartyLevel(
  enc,
  partyLevel,
  { scouted = false, combatXpMultiplier = 0.55, maxEncounterXp = 90 } = {}
) {
  const clampedLevel = Math.max(1, Math.min(20, Math.round(partyLevel)));
  const intendedLevel = enc.intendedLevel ?? enc.level ?? 1;
  const nominalXp = enc.nominalXp ?? enc.xp ?? 80;
  const levelDiff = intendedLevel - clampedLevel;
  const intelVisibility = inferEncounterIntelVisibility(enc);

  const pf2eBudgetXp = computeDynamicPf2eBudget(enc, clampedLevel);
  const threatTier = classifyPf2eThreat(pf2eBudgetXp, levelDiff);
  const rewardXp =
    pf2eBudgetXp <= 0
      ? 0
      : Math.min(maxEncounterXp, Math.round(pf2eBudgetXp * combatXpMultiplier));

  if (intelVisibility === 'hidden-ambush' && !scouted) {
    return {
      intelVisibility,
      revealed: false,
      precision: 'unknown',
      partyLevel: clampedLevel,
      intendedLevel,
      levelDiff,
      pf2eBudgetXp,
      threatTier,
      displayLabel: 'Unknown (Hidden Ambush)',
      rewardXp,
      advisory: 'Concealed threat — run Perception/Wayfinder recon to gauge danger',
    };
  }

  if (intelVisibility === 'scoutable' && !scouted) {
    const idx = THREAT_ORDER.indexOf(threatTier);
    const lowTier = THREAT_ORDER[Math.max(0, idx - 1)];
    const highTier = THREAT_ORDER[Math.min(THREAT_ORDER.length - 1, idx + 1)];
    const rangeLabel =
      threatTier === 'Outleveled'
        ? 'Outleveled (Est.)'
        : threatTier === 'Overwhelming'
          ? 'Extreme–Overwhelming (Est.)'
          : `${lowTier}–${highTier} (Est.)`;
    return {
      intelVisibility,
      revealed: true,
      precision: 'range',
      partyLevel: clampedLevel,
      intendedLevel,
      levelDiff,
      pf2eBudgetXp,
      threatTier,
      displayLabel: rangeLabel,
      rewardXp,
      advisory: 'Estimated from dungeon signs — scout ahead for exact threat rating',
    };
  }

  const displayLabel =
    threatTier === 'Outleveled'
      ? 'Outleveled (0 XP)'
      : threatTier === 'Overwhelming'
        ? 'Overwhelming (Deadly)'
        : threatTier;

  return {
    intelVisibility,
    revealed: true,
    precision: 'exact',
    partyLevel: clampedLevel,
    intendedLevel,
    levelDiff,
    pf2eBudgetXp,
    threatTier,
    displayLabel,
    rewardXp,
    advisory: ADVISORIES[threatTier],
  };
}

/**
 * Resolves mutually exclusive choice locks for a playthrough.
 * Every ID belonging to an unchosen option (and NOT also included in the chosen option) is locked out.
 */
export function computeExclusiveBranchLocks(exclusivitySpec, branchChoices = {}) {
  const groups = exclusivitySpec?.exclusiveGroups ?? [];
  const activeChoices = {};
  const activeIds = new Set();
  const lockedOutIds = new Set();
  const groupBreakdowns = [];

  for (const group of groups) {
    const selectedOptionId = branchChoices[group.id] ?? group.options[0]?.id;
    const chosen = group.options.find((o) => o.id === selectedOptionId) ?? group.options[0];
    activeChoices[group.id] = chosen.id;

    const chosenSet = new Set(chosen.includeIds ?? []);
    const blockedForGroup = new Set();
    for (const id of chosenSet) activeIds.add(id);

    for (const opt of group.options) {
      if (opt.id === chosen.id) continue;
      for (const id of opt.includeIds ?? []) {
        if (!chosenSet.has(id)) {
          blockedForGroup.add(id);
          lockedOutIds.add(id);
        }
      }
    }

    groupBreakdowns.push({
      groupId: group.id,
      title: group.title,
      stratum: group.stratum,
      regionId: group.regionId,
      levelBand: group.levelBand,
      chosenOptionId: chosen.id,
      chosenLabel: chosen.label,
      activeIds: [...chosenSet],
      blockedIds: [...blockedForGroup],
    });
  }

  return {
    activeChoices,
    activeIds,
    lockedOutIds,
    groupBreakdowns,
  };
}
