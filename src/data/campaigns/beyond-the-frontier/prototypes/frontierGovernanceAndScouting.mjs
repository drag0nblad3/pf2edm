/**
 * Beyond the Frontier — Wayfarer Town Hall Governance & Decrees,
 * Expedition Dispatch & Scouting Board, and Side-Opportunity Scene Access.
 *
 * Pure deterministic ESM module. Zero invented PF2e combat modifiers.
 */

export function createFrontierGovernanceState(base = {}) {
  return {
    settlementTier: base.settlementTier ?? 1,
    morale: base.morale ?? 5,
    day: base.day ?? 1,
    resources: {
      provisions: 8,
      treasury: 8,
      timber: 6,
      stone: 4,
      iron: 3,
      arcane: 1,
      ...(base.resources || {}),
    },
    factionStandings: { ...(base.factionStandings || {}) },
    resolvedPetitions: [...(base.resolvedPetitions || [])],
    activeDecrees: [...(base.activeDecrees || [])],
    landmarks: [...(base.landmarks || [])],
    activeExpeditions: [...(base.activeExpeditions || [])],
    completedExpeditions: [...(base.completedExpeditions || [])],
    revealedIntelIds: [...(base.revealedIntelIds || [])],
  };
}

export function getEligiblePetitions(state, governanceData) {
  const resolved = new Set(state.resolvedPetitions);
  return governanceData.townHallPetitions.filter(
    (p) => p.minSettlementTier <= state.settlementTier && !resolved.has(p.id),
  );
}

export function resolveTownHallPetition(state, petitionId, choiceId, governanceData) {
  const petition = governanceData.townHallPetitions.find((p) => p.id === petitionId);
  if (!petition) {
    return { ok: false, error: `Unknown town hall petition: ${petitionId}`, state };
  }
  if (petition.minSettlementTier > state.settlementTier) {
    return {
      ok: false,
      error: `Petition ${petitionId} requires settlement tier ${petition.minSettlementTier}`,
      state,
    };
  }
  if (state.resolvedPetitions.includes(petitionId)) {
    return { ok: true, idempotent: true, state };
  }

  const choice = petition.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return { ok: false, error: `Unknown choice ${choiceId} on ${petitionId}`, state };
  }

  const nextResources = { ...state.resources };
  for (const [key, delta] of Object.entries(choice.resourceDelta || {})) {
    nextResources[key] = Math.max(0, (nextResources[key] || 0) + delta);
  }

  const nextFactions = { ...state.factionStandings };
  for (const [factionId, delta] of Object.entries(choice.factionDelta || {})) {
    nextFactions[factionId] = (nextFactions[factionId] || 0) + delta;
  }

  const nextMorale = Math.max(0, Math.min(10, state.morale + (choice.moraleDelta || 0)));

  return {
    ok: true,
    idempotent: false,
    decree: choice.decree,
    landmark: choice.landmark,
    state: {
      ...state,
      morale: nextMorale,
      resources: nextResources,
      factionStandings: nextFactions,
      resolvedPetitions: [...state.resolvedPetitions, petitionId],
      activeDecrees: [...state.activeDecrees, choice.decree],
      landmarks: [...state.landmarks, choice.landmark],
    },
  };
}

export function dispatchFrontierExpedition(state, templateId, targetIntelId, regionalSpec, governanceData) {
  const template = regionalSpec.expeditionTemplates.find((t) => t.id === templateId);
  if (!template) {
    return { ok: false, error: `Unknown expedition template: ${templateId}`, state };
  }
  const target = governanceData.scoutingTargets.find((t) => t.id === targetIntelId);
  if (!target || target.templateId !== templateId) {
    return {
      ok: false,
      error: `Target ${targetIntelId} is invalid or does not match template ${templateId}`,
      state,
    };
  }

  if (
    state.revealedIntelIds.includes(targetIntelId)
    || state.activeExpeditions.some((e) => e.targetIntelId === targetIntelId)
  ) {
    return { ok: true, idempotent: true, state };
  }

  const cost = template.provisionalCost || {};
  for (const [resKey, amount] of Object.entries(cost)) {
    if ((state.resources[resKey] || 0) < amount) {
      return {
        ok: false,
        error: `Insufficient ${resKey}: need ${amount}, have ${state.resources[resKey] || 0}`,
        state,
      };
    }
  }

  const nextResources = { ...state.resources };
  for (const [resKey, amount] of Object.entries(cost)) {
    nextResources[resKey] -= amount;
  }

  const expedition = {
    templateId,
    targetIntelId,
    capability: template.capability,
    startedDay: state.day,
    completesOnDay: state.day + template.durationDays,
    reveal: target.reveal,
  };

  return {
    ok: true,
    idempotent: false,
    expedition,
    state: {
      ...state,
      resources: nextResources,
      activeExpeditions: [...state.activeExpeditions, expedition],
    },
  };
}

export function advanceFrontierExpeditionClock(state, daysElapsed) {
  const nextDay = state.day + Math.max(0, daysElapsed);
  const stillActive = [];
  const newlyCompleted = [];
  const nextIntel = new Set(state.revealedIntelIds);

  for (const exp of state.activeExpeditions) {
    if (exp.completesOnDay <= nextDay) {
      newlyCompleted.push(exp);
      nextIntel.add(exp.targetIntelId);
    } else {
      stillActive.push(exp);
    }
  }

  return {
    ok: true,
    day: nextDay,
    newlyCompleted,
    state: {
      ...state,
      day: nextDay,
      activeExpeditions: stillActive,
      completedExpeditions: [...state.completedExpeditions, ...newlyCompleted],
      revealedIntelIds: [...nextIntel],
    },
  };
}

export function getSideOpportunityScene(opportunityId, governanceData) {
  return governanceData.sideOpportunityScenes.find((s) => s.opportunityId === opportunityId) || null;
}
