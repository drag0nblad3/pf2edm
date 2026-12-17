// Isolated Fightin' 'Round the World scouting, rivalry heat, crowd hype,
// and bounded sponsor-contract engine.
// Pure, deterministic, idempotent, zero invented PF2e combat modifiers,
// and strictly bounded inside the disclosed optional exhibition/sponsor budget.

const DEGREES = ['critical-failure', 'failure', 'success', 'critical-success'];
const RESULTS = ['win', 'loss', 'draw'];
const MIN_CROWD_HYPE = -2;
const MAX_CROWD_HYPE = 5;
const MAX_RIVALRY_HEAT = 10;

function checkEnvelope(state, req) {
  return req && req.saveId === state.saveId && req.campaignId === state.campaignId;
}

export function getRivalryStage(heat, boutsFought) {
  if (boutsFought === 0 && heat === 0) return 'untested';
  if (heat >= 8) return 'legendary';
  if (heat >= 5) return 'heated';
  if (heat >= 2) return 'respectful';
  return 'acquainted';
}

/**
 * @typedef {{ rivalId: string, revealedFactIds: string[], counterplayUnlocked: boolean, unverifiedRumors: any[],
 *   boutsFought: number, wins: number, losses: number, draws: number, rivalryHeat: number, lastBoutRegionId: string | null }} CircuitRivalMeta
 * @typedef {{ version: number, saveId: string, campaignId: string, crowdHype: number, maxActiveSponsors: number,
 *   activeSponsorIds: string[], rivals: Record<string, CircuitRivalMeta>, settledSponsorClauses: any[],
 *   appliedReceiptIds: string[], pressLog: any[] }} CircuitMetaState
 */

/** @returns {CircuitMetaState} */
export function createCircuitMetaState(input) {
  if (!input?.saveId || !input?.campaignId) {
    throw new Error('invalid initial circuit meta state');
  }
  const maxActiveSponsors = input.maxActiveSponsors ?? 2;
  if (!Number.isSafeInteger(maxActiveSponsors) || maxActiveSponsors < 1 || maxActiveSponsors > 3) {
    throw new Error('invalid maxActiveSponsors');
  }

  /** @type {Record<string, CircuitRivalMeta>} */
  const rivals = {};
  for (const rivalId of input.rivalIds ?? []) {
    rivals[rivalId] = {
      rivalId,
      revealedFactIds: [],
      counterplayUnlocked: false,
      unverifiedRumors: [],
      boutsFought: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      rivalryHeat: 0,
      lastBoutRegionId: null,
    };
  }

  return {
    version: 1,
    saveId: input.saveId,
    campaignId: input.campaignId,
    crowdHype: Number.isSafeInteger(input.initialCrowdHype)
      ? Math.max(MIN_CROWD_HYPE, Math.min(MAX_CROWD_HYPE, input.initialCrowdHype))
      : 0,
    maxActiveSponsors,
    activeSponsorIds: [],
    rivals,
    settledSponsorClauses: [],
    appliedReceiptIds: [],
    pressLog: [],
  };
}

export function recordScoutingAttempt(state, dossierDef, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!req.receiptId || !req.rivalId || !DEGREES.includes(req.degree)) {
    return { ok: false, reason: 'invalid scouting request' };
  }
  if (state.appliedReceiptIds.includes(req.receiptId)) {
    return { ok: true, idempotent: true, revealedFactIds: [], falseLeadAdded: null, state };
  }
  const rival = state.rivals[req.rivalId];
  if (!rival || !dossierDef || dossierDef.rivalId !== req.rivalId) {
    return { ok: false, reason: 'unknown rival or mismatched dossier' };
  }

  const unrevealedFacts = (dossierDef.scoutableFacts ?? []).filter(
    (f) => !rival.revealedFactIds.includes(f.id)
  );

  let revealedNow = [];
  let counterplayUnlocked = rival.counterplayUnlocked;
  let falseLeadAdded = null;
  let unverifiedRumors = [...rival.unverifiedRumors];

  if (req.degree === 'critical-success') {
    revealedNow = unrevealedFacts.slice(0, 2).map((f) => f.id);
    counterplayUnlocked = true;
    // Critical success also spots and clears any stale false rumor.
    unverifiedRumors = [];
  } else if (req.degree === 'success') {
    revealedNow = unrevealedFacts.slice(0, 1).map((f) => f.id);
    if (rival.revealedFactIds.length + revealedNow.length >= 2) {
      counterplayUnlocked = true;
    }
  } else if (req.degree === 'critical-failure') {
    const nextFalseLead = (dossierDef.falseLeads ?? []).find(
      (lead) => !unverifiedRumors.some((u) => u.id === lead.id)
    );
    if (nextFalseLead) {
      falseLeadAdded = nextFalseLead;
      unverifiedRumors.push({
        id: nextFalseLead.id,
        text: nextFalseLead.text,
        sourceReceiptId: req.receiptId,
        unverified: true,
      });
    }
  }

  const nextRival = {
    ...rival,
    revealedFactIds: [...rival.revealedFactIds, ...revealedNow],
    counterplayUnlocked,
    unverifiedRumors,
  };

  return {
    ok: true,
    idempotent: false,
    revealedFactIds: revealedNow,
    counterplayUnlocked,
    falseLeadAdded,
    state: {
      ...state,
      rivals: { ...state.rivals, [req.rivalId]: nextRival },
      appliedReceiptIds: [...state.appliedReceiptIds, req.receiptId],
      pressLog: [
        ...state.pressLog,
        {
          type: 'scouting',
          rivalId: req.rivalId,
          degree: req.degree,
          skillUsed: req.skillUsed ?? 'Society',
          revealedCount: revealedNow.length,
          falseLeadPlanted: Boolean(falseLeadAdded),
        },
      ],
    },
  };
}

export function getVisibleRivalDossier(state, dossierDef, rivalId) {
  const rival = state.rivals[rivalId];
  if (!rival || !dossierDef || dossierDef.rivalId !== rivalId) return null;

  const revealedSet = new Set(rival.revealedFactIds);
  const revealedFacts = (dossierDef.scoutableFacts ?? []).filter((f) => revealedSet.has(f.id));
  const totalFacts = (dossierDef.scoutableFacts ?? []).length;
  const stage = getRivalryStage(rival.rivalryHeat, rival.boutsFought);

  let calloutKey = 'firstMeeting';
  if (stage === 'legendary') calloutKey = 'legendaryRival';
  else if (stage === 'heated') calloutKey = 'heatedGrudge';
  else if (rival.boutsFought > 0) calloutKey = 'rematch';

  return {
    rivalId,
    rivalryStage: stage,
    rivalryHeat: rival.rivalryHeat,
    headToHead: {
      boutsFought: rival.boutsFought,
      wins: rival.wins,
      losses: rival.losses,
      draws: rival.draws,
    },
    revealedFacts,
    unknownFactCount: Math.max(0, totalFacts - revealedFacts.length),
    counterplayNote: rival.counterplayUnlocked ? dossierDef.counterplayNote : null,
    favoriteFormats: rival.revealedFactIds.length > 0 || rival.boutsFought > 0
      ? [...(dossierDef.favoriteFormats ?? [])]
      : [],
    unverifiedRumors: rival.unverifiedRumors.map((r) => ({ ...r })),
    pressCallout: dossierDef.pressCallouts?.[calloutKey] ?? null,
  };
}

export function recordBoutOutcome(state, dossierDef, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!req.receiptId || !req.rivalId || !RESULTS.includes(req.result)) {
    return { ok: false, reason: 'invalid bout outcome request' };
  }
  if (state.appliedReceiptIds.includes(req.receiptId)) {
    return { ok: true, idempotent: true, state };
  }
  const rival = state.rivals[req.rivalId];
  if (!rival) return { ok: false, reason: 'unknown rival' };

  let heatDelta = 2;
  if (req.closeMatch) heatDelta += 1;
  if (req.wasUpset) heatDelta += 1;
  if (req.result === 'loss') heatDelta += 1;

  let hypeDelta = req.result === 'win' ? 1 : req.result === 'loss' ? -1 : 0;
  if (req.wasUpset && req.result === 'win') hypeDelta += 1;
  if (req.closeMatch && req.result === 'loss') hypeDelta += 1; // gallant defeat keeps crowd onside
  if (req.crowdStyleTag) hypeDelta += 1;

  const nextCrowdHype = Math.max(MIN_CROWD_HYPE, Math.min(MAX_CROWD_HYPE, state.crowdHype + hypeDelta));
  const nextHeat = Math.min(MAX_RIVALRY_HEAT, rival.rivalryHeat + heatDelta);

  // Facing a rival live clears false rumors and observes 1 unrevealed tactic.
  const nextRevealed = [...rival.revealedFactIds];
  if (dossierDef && dossierDef.rivalId === req.rivalId) {
    const firstUnseen = (dossierDef.scoutableFacts ?? []).find((f) => !nextRevealed.includes(f.id));
    if (firstUnseen) nextRevealed.push(firstUnseen.id);
  }

  const nextRival = {
    ...rival,
    boutsFought: rival.boutsFought + 1,
    wins: rival.wins + (req.result === 'win' ? 1 : 0),
    losses: rival.losses + (req.result === 'loss' ? 1 : 0),
    draws: rival.draws + (req.result === 'draw' ? 1 : 0),
    rivalryHeat: nextHeat,
    lastBoutRegionId: req.regionId ?? rival.lastBoutRegionId,
    revealedFactIds: nextRevealed,
    counterplayUnlocked: rival.counterplayUnlocked || nextRevealed.length >= 2,
    unverifiedRumors: [],
  };

  const rivalryStage = getRivalryStage(nextHeat, nextRival.boutsFought);

  return {
    ok: true,
    idempotent: false,
    crowdHype: nextCrowdHype,
    rivalryHeat: nextHeat,
    rivalryStage,
    state: {
      ...state,
      crowdHype: nextCrowdHype,
      rivals: { ...state.rivals, [req.rivalId]: nextRival },
      appliedReceiptIds: [...state.appliedReceiptIds, req.receiptId],
      pressLog: [
        ...state.pressLog,
        {
          type: 'bout',
          rivalId: req.rivalId,
          regionId: req.regionId ?? null,
          formatId: req.formatId ?? null,
          result: req.result,
          rivalryStage,
          crowdHype: nextCrowdHype,
        },
      ],
    },
  };
}

export function signSponsorContract(state, sponsorDef, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!sponsorDef?.sponsorId || sponsorDef.sponsorId !== req.sponsorId) {
    return { ok: false, reason: 'unknown or mismatched sponsor' };
  }
  if (state.activeSponsorIds.includes(req.sponsorId)) {
    return { ok: true, idempotent: true, state };
  }
  if (state.activeSponsorIds.length >= state.maxActiveSponsors) {
    return { ok: false, reason: 'maximum active sponsor slots reached' };
  }
  const minHype = sponsorDef.minCrowdHype ?? 0;
  if (state.crowdHype < minHype) {
    return { ok: false, reason: `crowd hype ${state.crowdHype} below required ${minHype}` };
  }
  const conflict = (sponsorDef.incompatibleWith ?? []).find((id) =>
    state.activeSponsorIds.includes(id)
  );
  if (conflict) {
    return { ok: false, reason: `sponsor conflicts with active contract ${conflict}` };
  }

  return {
    ok: true,
    idempotent: false,
    state: {
      ...state,
      activeSponsorIds: [...state.activeSponsorIds, req.sponsorId],
      pressLog: [
        ...state.pressLog,
        {
          type: 'sponsor-signed',
          sponsorId: req.sponsorId,
          regionId: req.signedAtRegionId ?? null,
        },
      ],
    },
  };
}

export function releaseSponsorContract(state, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!state.activeSponsorIds.includes(req.sponsorId)) {
    return { ok: false, reason: 'sponsor is not active' };
  }
  return {
    ok: true,
    state: {
      ...state,
      activeSponsorIds: state.activeSponsorIds.filter((id) => id !== req.sponsorId),
      pressLog: [
        ...state.pressLog,
        { type: 'sponsor-released', sponsorId: req.sponsorId },
      ],
    },
  };
}

export function settleSponsorClause(state, sponsorDef, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!req.receiptId || !req.sponsorId || !req.clauseId) {
    return { ok: false, reason: 'missing sponsor settlement identity' };
  }
  if (state.appliedReceiptIds.includes(req.receiptId)) {
    return { ok: true, idempotent: true, creditedCp: 0, state };
  }
  if (!state.activeSponsorIds.includes(req.sponsorId)) {
    return { ok: false, reason: 'sponsor contract not active' };
  }
  if (!sponsorDef || sponsorDef.sponsorId !== req.sponsorId) {
    return { ok: false, reason: 'mismatched sponsor definition' };
  }
  const clause = (sponsorDef.clauses ?? []).find((c) => c.id === req.clauseId);
  if (!clause) return { ok: false, reason: 'unknown sponsor clause' };
  if (
    !Number.isSafeInteger(req.optionalBudgetRemainingCp) ||
    req.optionalBudgetRemainingCp < 0
  ) {
    return { ok: false, reason: 'invalid optionalBudgetRemainingCp' };
  }
  if (req.optionalBudgetRemainingCp === 0) {
    return { ok: false, reason: 'optional sponsor budget exhausted for this level' };
  }

  // Strictly enforce the disclosed optional contract budget ceiling (never exceeds 15% pool).
  const creditedCp = Math.min(clause.maxRewardCp, req.optionalBudgetRemainingCp);
  const settlement = {
    receiptId: req.receiptId,
    sponsorId: req.sponsorId,
    clauseId: clause.id,
    title: clause.title,
    creditedCp,
    cappedByOptionalBudget: creditedCp < clause.maxRewardCp,
    remainingOptionalBudgetCp: req.optionalBudgetRemainingCp - creditedCp,
  };

  return {
    ok: true,
    idempotent: false,
    ...settlement,
    state: {
      ...state,
      settledSponsorClauses: [...state.settledSponsorClauses, settlement],
      appliedReceiptIds: [...state.appliedReceiptIds, req.receiptId],
      pressLog: [
        ...state.pressLog,
        {
          type: 'sponsor-clause-settled',
          sponsorId: req.sponsorId,
          clauseId: clause.id,
          creditedCp,
        },
      ],
    },
  };
}
