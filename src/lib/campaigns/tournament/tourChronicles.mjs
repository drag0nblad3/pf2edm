// Isolated Fightin' 'Round the World tour-interlude resolver and Hall-of-Fame evaluator.
// Composes cleanly with scoutingAndSponsors.mjs — zero invented PF2e combat modifiers.

const MIN_CROWD_HYPE = -2;
const MAX_CROWD_HYPE = 5;

function checkEnvelope(state, req) {
  return req && req.saveId === state.saveId && req.campaignId === state.campaignId;
}

/**
 * @returns {{ version: number, saveId: string, campaignId: string, completedInterludeIds: string[],
 *   sponsorGoodwillCounts: Record<string, number>, cleanBoutCount: number, wonFormatIds: string[], earnedAccoladeIds: string[] }}
 */
export function createTourChronicleState(input) {
  if (!input?.saveId || !input?.campaignId) {
    throw new Error('invalid initial tour chronicle state');
  }
  return {
    version: 1,
    saveId: input.saveId,
    campaignId: input.campaignId,
    completedInterludeIds: [],
    sponsorGoodwillCounts: {},
    cleanBoutCount: 0,
    wonFormatIds: [],
    earnedAccoladeIds: [],
  };
}

export function resolveTravelInterlude(tourState, circuitMetaState, interludeDef, choiceId, req) {
  if (!checkEnvelope(tourState, req) || !checkEnvelope(circuitMetaState, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!interludeDef?.id) return { ok: false, reason: 'missing interlude definition' };
  if (tourState.completedInterludeIds.includes(interludeDef.id)) {
    return {
      ok: true,
      idempotent: true,
      tourState,
      circuitMetaState,
      scoutLeadRivalId: null,
    };
  }
  const choice = (interludeDef.choices ?? []).find((c) => c.id === choiceId);
  if (!choice) return { ok: false, reason: `unknown interlude choice ${choiceId}` };

  const nextCrowdHype = Math.max(
    MIN_CROWD_HYPE,
    Math.min(MAX_CROWD_HYPE, (circuitMetaState.crowdHype ?? 0) + (choice.crowdHypeDelta ?? 0))
  );

  const nextGoodwill = { ...tourState.sponsorGoodwillCounts };
  if (choice.sponsorGoodwillId) {
    nextGoodwill[choice.sponsorGoodwillId] = (nextGoodwill[choice.sponsorGoodwillId] ?? 0) + 1;
  }

  return {
    ok: true,
    idempotent: false,
    choice,
    crowdHype: nextCrowdHype,
    scoutLeadRivalId: choice.scoutRivalId ?? null,
    sponsorGoodwillId: choice.sponsorGoodwillId ?? null,
    tourState: {
      ...tourState,
      completedInterludeIds: [...tourState.completedInterludeIds, interludeDef.id],
      sponsorGoodwillCounts: nextGoodwill,
    },
    circuitMetaState: {
      ...circuitMetaState,
      crowdHype: nextCrowdHype,
      pressLog: [
        ...(circuitMetaState.pressLog ?? []),
        {
          type: 'travel-interlude',
          regionId: interludeDef.regionId,
          interludeId: interludeDef.id,
          choiceId: choice.id,
          crowdHype: nextCrowdHype,
        },
      ],
    },
  };
}

export function recordTourFormatVictory(tourState, { formatId, cleanRing }, req) {
  if (!checkEnvelope(tourState, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  const wonFormatIds =
    formatId && !tourState.wonFormatIds.includes(formatId)
      ? [...tourState.wonFormatIds, formatId]
      : tourState.wonFormatIds;
  return {
    ok: true,
    tourState: {
      ...tourState,
      wonFormatIds,
      cleanBoutCount: tourState.cleanBoutCount + (cleanRing ? 1 : 0),
    },
  };
}

export function evaluateHallOfFameAccolades(tourState, circuitMetaState, accoladesCatalog) {
  const rivals = Object.values(circuitMetaState.rivals ?? {});
  const counterplaysUnlocked = rivals.filter((r) => r.counterplayUnlocked).length;
  const hasLegendaryRivalry = rivals.some((r) => r.rivalryHeat >= 8);
  const settledClauses = (circuitMetaState.settledSponsorClauses ?? []).length;

  const earned = [];
  for (const acc of accoladesCatalog ?? []) {
    const c = acc.criteria ?? {};
    let met = true;
    if (c.minCrowdHype !== undefined && (circuitMetaState.crowdHype ?? 0) < c.minCrowdHype) {
      met = false;
    }
    if (c.beatRivalId !== undefined && (circuitMetaState.rivals?.[c.beatRivalId]?.wins ?? 0) < 1) {
      met = false;
    }
    if (c.minCleanBouts !== undefined && tourState.cleanBoutCount < c.minCleanBouts) {
      met = false;
    }
    if (c.minCounterplaysUnlocked !== undefined && counterplaysUnlocked < c.minCounterplaysUnlocked) {
      met = false;
    }
    if (c.requireLegendaryRivalry && !hasLegendaryRivalry) {
      met = false;
    }
    if (
      c.minDistinctFormatsWon !== undefined &&
      tourState.wonFormatIds.length < c.minDistinctFormatsWon
    ) {
      met = false;
    }
    if (c.minSettledSponsorClauses !== undefined && settledClauses < c.minSettledSponsorClauses) {
      met = false;
    }
    if (
      c.minInterludesCompleted !== undefined &&
      tourState.completedInterludeIds.length < c.minInterludesCompleted
    ) {
      met = false;
    }
    if (met) earned.push(acc);
  }

  return {
    earned,
    earnedIds: earned.map((a) => a.id),
    announcerIntro:
      earned.length > 0
        ? `Presenting ${earned.slice(0, 2).map((a) => a.title).join(' & ')}!`
        : 'Presenting the rising challengers of the Grand Golarion Circuit!',
  };
}
