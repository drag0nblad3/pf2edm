// Isolated Beyond the Frontier operations engine:
// Threat pressure clocks (0-6, max 3 active escalating, telegraphed stages),
// delegated specialist missions (non-double-booked, career-ranked),
// faction charter treaties, and seasonal frontier chronicles.
// Pure, deterministic, save-scoped, and strictly separate from Starstone/core rules.

const WEEK_SECONDS = 604800;
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const WEEKS_PER_SEASON = 4;
const CAREER_RANKS = ['established', 'experienced', 'master'];
const RELATIONSHIP_BANDS = ['hostile', 'unfriendly', 'neutral', 'friendly', 'allied'];
const DEGREES = ['critical-failure', 'failure', 'success', 'critical-success'];
const MAX_ACTIVE_ESCALATING_THREATS = 3;
const MAX_THREAT_PRESSURE = 6;

function rankIndex(rank) {
  return CAREER_RANKS.indexOf(rank);
}

function bandIndex(band) {
  return RELATIONSHIP_BANDS.indexOf(band);
}

function checkEnvelope(state, req) {
  return (
    req &&
    req.saveId === state.saveId &&
    req.campaignId === state.campaignId &&
    req.atSeconds === state.currentSeconds
  );
}

export function getFrontierCalendar(weekNumber) {
  const safeWeek = Math.max(0, Math.floor(weekNumber));
  const seasonIndex = Math.floor(safeWeek / WEEKS_PER_SEASON) % SEASONS.length;
  const weekOfSeason = (safeWeek % WEEKS_PER_SEASON) + 1;
  const year = Math.floor(safeWeek / (WEEKS_PER_SEASON * SEASONS.length)) + 1;
  return {
    weekNumber: safeWeek,
    year,
    season: SEASONS[seasonIndex],
    weekOfSeason,
  };
}

export function createFrontierOperationsState(input) {
  if (
    !input?.saveId ||
    !input?.campaignId ||
    !Number.isSafeInteger(input.atSeconds) ||
    input.atSeconds < 0
  ) {
    throw new Error('invalid initial frontier operations state');
  }

  const threats = {};
  for (const def of input.threatDefinitions ?? []) {
    threats[def.id] = {
      id: def.id,
      status: 'dormant', // dormant | queued | active | resolved
      pressure: def.initialPressure ?? 0,
      maxPressure: def.maxPressure ?? MAX_THREAT_PRESSURE,
      suppressedWeeks: 0,
      activatedAtSeconds: null,
      resolvedAtSeconds: null,
      resolutionChoice: null,
      affectedSiteIds: [...(def.affectedSiteIds ?? [])],
      pressureEffects: (def.pressureEffects ?? []).map((e) => ({ ...e })),
    };
  }

  const factions = {};
  for (const def of input.factionDefinitions ?? []) {
    const initialBand = RELATIONSHIP_BANDS.includes(def.initialStanding)
      ? def.initialStanding
      : 'neutral';
    factions[def.id] = {
      id: def.id,
      leader: def.leader ?? def.id,
      standing: initialBand,
      agreementId: def.agreementId ?? null,
      treatyRatified: false,
      treatyRatifiedAtSeconds: null,
      lastMajorChangeWeek: -1,
    };
  }

  const specialists = {};
  for (const spec of input.recruitedSpecialists ?? []) {
    const rank = CAREER_RANKS.includes(spec.rank) ? spec.rank : 'established';
    specialists[spec.id] = {
      id: spec.id,
      name: spec.name ?? spec.id,
      capabilities: [...(spec.capabilities ?? [])],
      rank,
      assignedMissionId: null,
      missionsCompleted: 0,
      verifiedMilestones: [],
    };
  }

  return {
    version: 1,
    saveId: input.saveId,
    campaignId: input.campaignId,
    startSeconds: input.atSeconds,
    currentSeconds: input.atSeconds,
    weekNumber: 0,
    calendar: getFrontierCalendar(0),
    threats,
    factions,
    specialists,
    activeMissions: [],
    completedMissions: [],
    appliedReceiptIds: [],
    chronicle: [],
  };
}

function countEscalatingThreats(threatsMap) {
  return Object.values(threatsMap).filter(
    (t) => t.status === 'active' && t.pressure < t.maxPressure
  ).length;
}

export function getThreatTelegraph(threat) {
  if (!threat || threat.status === 'dormant' || threat.status === 'resolved') {
    return null;
  }
  const currentEffect =
    threat.pressureEffects.find((e) => e.pressure === threat.pressure)?.description ?? null;
  if (threat.status === 'queued') {
    return {
      threatId: threat.id,
      status: 'queued',
      pressure: threat.pressure,
      currentEffect,
      nextPressure: 1,
      nextEffect: threat.pressureEffects.find((e) => e.pressure === 1)?.description ?? null,
      pausedBySuppression: false,
    };
  }
  const nextPressure = Math.min(threat.maxPressure, threat.pressure + 1);
  const nextEffect =
    threat.pressure < threat.maxPressure
      ? threat.pressureEffects.find((e) => e.pressure === nextPressure)?.description ?? null
      : 'Holding at maximum pressure (no repeated automatic loss)';
  return {
    threatId: threat.id,
    status: threat.status,
    pressure: threat.pressure,
    currentEffect,
    nextPressure,
    nextEffect,
    pausedBySuppression: threat.suppressedWeeks > 0,
  };
}

export function activateThreat(state, threatId, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  const threat = state.threats[threatId];
  if (!threat) return { ok: false, reason: 'unknown threat' };
  if (threat.status !== 'dormant') {
    return { ok: false, reason: `threat already ${threat.status}` };
  }

  const escalatingCount = countEscalatingThreats(state.threats);
  const atGlobalCap = escalatingCount >= MAX_ACTIVE_ESCALATING_THREATS;
  const nextThreat = atGlobalCap
    ? { ...threat, status: 'queued', activatedAtSeconds: req.atSeconds }
    : { ...threat, status: 'active', pressure: 1, activatedAtSeconds: req.atSeconds };

  const entry = {
    type: atGlobalCap ? 'threat-queued' : 'threat-activated',
    weekNumber: state.weekNumber,
    atSeconds: req.atSeconds,
    threatId,
    pressure: nextThreat.pressure,
    sourceOpportunityId: req.sourceOpportunityId ?? null,
  };

  return {
    ok: true,
    queued: atGlobalCap,
    telegraph: getThreatTelegraph(nextThreat),
    state: {
      ...state,
      threats: { ...state.threats, [threatId]: nextThreat },
      chronicle: [...state.chronicle, entry],
    },
  };
}

export function suppressThreat(state, threatId, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  const threat = state.threats[threatId];
  if (!threat || threat.status !== 'active') {
    return { ok: false, reason: 'threat is not active' };
  }
  const weeks = req.durationWeeks ?? 1;
  if (!Number.isSafeInteger(weeks) || weeks < 1 || weeks > 4) {
    return { ok: false, reason: 'invalid suppression duration' };
  }
  const nextThreat = {
    ...threat,
    suppressedWeeks: Math.min(4, threat.suppressedWeeks + weeks),
  };
  return {
    ok: true,
    state: {
      ...state,
      threats: { ...state.threats, [threatId]: nextThreat },
      chronicle: [
        ...state.chronicle,
        {
          type: 'threat-suppressed',
          weekNumber: state.weekNumber,
          atSeconds: req.atSeconds,
          threatId,
          suppressedWeeks: nextThreat.suppressedWeeks,
          method: req.method ?? 'patrol',
        },
      ],
    },
  };
}

export function resolveThreat(state, threatId, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!req.receiptId || !req.resolutionChoice) {
    return { ok: false, reason: 'missing receiptId or resolutionChoice' };
  }
  if (state.appliedReceiptIds.includes(req.receiptId)) {
    return { ok: true, idempotent: true, state, promotedThreatId: null };
  }
  const threat = state.threats[threatId];
  if (!threat || threat.status === 'dormant') {
    return { ok: false, reason: 'threat not active or queued' };
  }
  if (threat.status === 'resolved') {
    return { ok: true, idempotent: true, state, promotedThreatId: null };
  }

  const nextThreats = {
    ...state.threats,
    [threatId]: {
      ...threat,
      status: 'resolved',
      suppressedWeeks: 0,
      resolvedAtSeconds: req.atSeconds,
      resolutionChoice: req.resolutionChoice,
    },
  };

  let promotedThreatId = null;
  if (countEscalatingThreats(nextThreats) < MAX_ACTIVE_ESCALATING_THREATS) {
    const nextQueued = Object.values(nextThreats)
      .filter((t) => t.status === 'queued')
      .sort((a, b) => (a.activatedAtSeconds ?? 0) - (b.activatedAtSeconds ?? 0) || a.id.localeCompare(b.id))[0];
    if (nextQueued) {
      promotedThreatId = nextQueued.id;
      nextThreats[nextQueued.id] = {
        ...nextQueued,
        status: 'active',
        pressure: 1,
      };
    }
  }

  const chronicle = [
    ...state.chronicle,
    {
      type: 'threat-resolved',
      weekNumber: state.weekNumber,
      atSeconds: req.atSeconds,
      threatId,
      resolutionChoice: req.resolutionChoice,
      releasedSiteIds: [...threat.affectedSiteIds],
    },
  ];
  if (promotedThreatId) {
    chronicle.push({
      type: 'threat-activated',
      weekNumber: state.weekNumber,
      atSeconds: req.atSeconds,
      threatId: promotedThreatId,
      pressure: 1,
      sourceOpportunityId: 'promoted-from-queue',
    });
  }

  return {
    ok: true,
    idempotent: false,
    promotedThreatId,
    releasedSiteIds: [...threat.affectedSiteIds],
    state: {
      ...state,
      threats: nextThreats,
      appliedReceiptIds: [...state.appliedReceiptIds, req.receiptId],
      chronicle,
    },
  };
}

export function assignSpecialistMission(state, missionDef, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!missionDef?.id || !req.missionInstanceId || !req.specialistId) {
    return { ok: false, reason: 'missing mission or specialist identity' };
  }
  if (
    state.activeMissions.some((m) => m.instanceId === req.missionInstanceId) ||
    state.completedMissions.some((m) => m.instanceId === req.missionInstanceId)
  ) {
    return { ok: false, reason: 'duplicate mission instance' };
  }

  const specialist = state.specialists[req.specialistId];
  if (!specialist) {
    return { ok: false, reason: 'specialist not recruited' };
  }
  if (specialist.assignedMissionId) {
    return { ok: false, reason: 'specialist already assigned' };
  }
  if (
    missionDef.requiredCapability &&
    !specialist.capabilities.includes(missionDef.requiredCapability)
  ) {
    return { ok: false, reason: 'specialist lacks required capability' };
  }
  const minRank = missionDef.minimumRank ?? 'established';
  if (rankIndex(specialist.rank) < rankIndex(minRank)) {
    return { ok: false, reason: 'specialist rank below mission minimum' };
  }
  const durationWeeks = missionDef.durationWeeks ?? 1;
  if (!Number.isSafeInteger(durationWeeks) || durationWeeks < 1) {
    return { ok: false, reason: 'invalid mission duration' };
  }

  const instance = {
    instanceId: req.missionInstanceId,
    missionId: missionDef.id,
    title: missionDef.title ?? missionDef.id,
    specialistId: specialist.id,
    siteId: missionDef.siteId ?? null,
    targetThreatId: req.targetThreatId ?? missionDef.targetThreatId ?? null,
    startedWeek: state.weekNumber,
    dueWeek: state.weekNumber + durationWeeks,
    status: 'active',
  };

  return {
    ok: true,
    mission: instance,
    state: {
      ...state,
      specialists: {
        ...state.specialists,
        [specialist.id]: {
          ...specialist,
          assignedMissionId: instance.instanceId,
        },
      },
      activeMissions: [...state.activeMissions, instance],
      chronicle: [
        ...state.chronicle,
        {
          type: 'mission-assigned',
          weekNumber: state.weekNumber,
          atSeconds: req.atSeconds,
          instanceId: instance.instanceId,
          missionId: missionDef.id,
          specialistId: specialist.id,
          dueWeek: instance.dueWeek,
        },
      ],
    },
  };
}

export function resolveDueMissions(state, missionCatalogById, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  const due = state.activeMissions.filter((m) => m.dueWeek <= state.weekNumber);
  if (!due.length) {
    return { ok: true, resolved: [], state };
  }

  const resolved = [];
  const remainingActive = state.activeMissions.filter((m) => m.dueWeek > state.weekNumber);
  const nextSpecialists = { ...state.specialists };
  const nextCompleted = [...state.completedMissions];
  const nextChronicle = [...state.chronicle];
  const nextThreats = { ...state.threats };

  for (const mission of due) {
    const degree = req.degreesByInstanceId?.[mission.instanceId] ?? 'success';
    if (!DEGREES.includes(degree)) {
      return { ok: false, reason: `invalid outcome degree for ${mission.instanceId}` };
    }
    const def = missionCatalogById[mission.missionId];
    const outcome = def?.outcomes?.[degree] ?? { summary: 'Mission concluded', yieldDelta: {} };
    const spec = nextSpecialists[mission.specialistId];
    const succeeded = degree === 'success' || degree === 'critical-success';

    if (spec) {
      nextSpecialists[spec.id] = {
        ...spec,
        assignedMissionId: null,
        missionsCompleted: spec.missionsCompleted + (succeeded ? 1 : 0),
      };
    }

    let suppressedThreatId = null;
    if (
      succeeded &&
      mission.targetThreatId &&
      nextThreats[mission.targetThreatId]?.status === 'active'
    ) {
      const suppressWeeks = degree === 'critical-success' ? 2 : 1;
      const target = nextThreats[mission.targetThreatId];
      nextThreats[mission.targetThreatId] = {
        ...target,
        suppressedWeeks: Math.min(4, target.suppressedWeeks + suppressWeeks),
      };
      suppressedThreatId = target.id;
    }

    const record = {
      ...mission,
      status: 'completed',
      resolvedWeek: state.weekNumber,
      degree,
      outcomeSummary: outcome.summary ?? 'Mission concluded',
      yieldDelta: { ...(outcome.yieldDelta ?? {}) },
      suppressedThreatId,
    };
    nextCompleted.push(record);
    resolved.push(record);
    nextChronicle.push({
      type: 'mission-resolved',
      weekNumber: state.weekNumber,
      atSeconds: req.atSeconds,
      instanceId: mission.instanceId,
      missionId: mission.missionId,
      specialistId: mission.specialistId,
      degree,
      suppressedThreatId,
    });
  }

  return {
    ok: true,
    resolved,
    state: {
      ...state,
      specialists: nextSpecialists,
      threats: nextThreats,
      activeMissions: remainingActive,
      completedMissions: nextCompleted,
      chronicle: nextChronicle,
    },
  };
}

export function promoteSpecialistCareer(state, specialistId, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  const spec = state.specialists[specialistId];
  if (!spec) return { ok: false, reason: 'specialist not recruited' };
  if (!req.verifiedMilestoneId) return { ok: false, reason: 'missing verified milestone id' };
  if (spec.verifiedMilestones.includes(req.verifiedMilestoneId)) {
    return { ok: true, idempotent: true, state };
  }
  const currentIdx = rankIndex(spec.rank);
  if (currentIdx >= CAREER_RANKS.length - 1) {
    return { ok: false, reason: 'specialist already at master rank' };
  }
  const nextRank = CAREER_RANKS[currentIdx + 1];
  const nextSpec = {
    ...spec,
    rank: nextRank,
    verifiedMilestones: [...spec.verifiedMilestones, req.verifiedMilestoneId],
  };
  return {
    ok: true,
    idempotent: false,
    newRank: nextRank,
    state: {
      ...state,
      specialists: { ...state.specialists, [specialistId]: nextSpec },
      chronicle: [
        ...state.chronicle,
        {
          type: 'specialist-promoted',
          weekNumber: state.weekNumber,
          atSeconds: req.atSeconds,
          specialistId,
          newRank: nextRank,
          milestoneId: req.verifiedMilestoneId,
        },
      ],
    },
  };
}

export function updateFactionStanding(state, factionId, deltaSteps, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!req.receiptId || !Number.isSafeInteger(deltaSteps) || deltaSteps === 0) {
    return { ok: false, reason: 'invalid standing adjustment' };
  }
  if (state.appliedReceiptIds.includes(req.receiptId)) {
    return { ok: true, idempotent: true, state };
  }
  const faction = state.factions[factionId];
  if (!faction) return { ok: false, reason: 'unknown faction' };
  if (req.enforceWeeklyCap && faction.lastMajorChangeWeek === state.weekNumber) {
    return { ok: false, reason: 'one major faction standing change per week cap reached' };
  }
  const nextIdx = Math.max(
    0,
    Math.min(RELATIONSHIP_BANDS.length - 1, bandIndex(faction.standing) + deltaSteps)
  );
  const nextStanding = RELATIONSHIP_BANDS[nextIdx];
  const nextFaction = {
    ...faction,
    standing: nextStanding,
    lastMajorChangeWeek: state.weekNumber,
  };
  return {
    ok: true,
    idempotent: false,
    standing: nextStanding,
    state: {
      ...state,
      factions: { ...state.factions, [factionId]: nextFaction },
      appliedReceiptIds: [...state.appliedReceiptIds, req.receiptId],
      chronicle: [
        ...state.chronicle,
        {
          type: 'faction-standing',
          weekNumber: state.weekNumber,
          atSeconds: req.atSeconds,
          factionId,
          previousStanding: faction.standing,
          standing: nextStanding,
          reason: req.reason ?? 'diplomacy',
        },
      ],
    },
  };
}

export function ratifyFactionTreaty(state, factionId, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  const faction = state.factions[factionId];
  if (!faction) return { ok: false, reason: 'unknown faction' };
  if (faction.treatyRatified) {
    return { ok: true, idempotent: true, agreementId: faction.agreementId, state };
  }
  if (bandIndex(faction.standing) < bandIndex('friendly')) {
    return { ok: false, reason: 'faction must be at least friendly to ratify treaty' };
  }
  const nextFaction = {
    ...faction,
    treatyRatified: true,
    treatyRatifiedAtSeconds: req.atSeconds,
  };
  return {
    ok: true,
    idempotent: false,
    agreementId: faction.agreementId,
    state: {
      ...state,
      factions: { ...state.factions, [factionId]: nextFaction },
      chronicle: [
        ...state.chronicle,
        {
          type: 'treaty-ratified',
          weekNumber: state.weekNumber,
          atSeconds: req.atSeconds,
          factionId,
          agreementId: faction.agreementId,
        },
      ],
    },
  };
}

export function resolveSeasonalEvent(state, eventDef, choiceId, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!eventDef?.id || !req.receiptId) {
    return { ok: false, reason: 'missing event or receipt identity' };
  }
  if (eventDef.season && eventDef.season !== state.calendar.season) {
    return { ok: false, reason: `event requires ${eventDef.season} season` };
  }
  if (state.appliedReceiptIds.includes(req.receiptId)) {
    return { ok: true, idempotent: true, state };
  }
  const choice = (eventDef.choices ?? []).find((c) => c.id === choiceId);
  if (!choice) return { ok: false, reason: 'unknown seasonal event choice' };

  let nextState = {
    ...state,
    appliedReceiptIds: [...state.appliedReceiptIds, req.receiptId],
    chronicle: [
      ...state.chronicle,
      {
        type: 'seasonal-event',
        weekNumber: state.weekNumber,
        season: state.calendar.season,
        atSeconds: req.atSeconds,
        eventId: eventDef.id,
        choiceId: choice.id,
        yieldDelta: { ...(choice.yieldDelta ?? {}) },
      },
    ],
  };

  if (choice.factionStandingDelta) {
    for (const [factionId, delta] of Object.entries(choice.factionStandingDelta)) {
      if (nextState.factions[factionId] && delta !== 0) {
        const res = updateFactionStanding(nextState, factionId, delta, {
          ...req,
          receiptId: `${req.receiptId}:faction:${factionId}`,
          reason: `seasonal-event:${eventDef.id}`,
        });
        if (res.ok) nextState = res.state;
      }
    }
  }

  return {
    ok: true,
    idempotent: false,
    choice,
    yieldDelta: { ...(choice.yieldDelta ?? {}) },
    state: nextState,
  };
}

export function advanceFrontierWeek(state, req) {
  if (
    !req ||
    req.saveId !== state.saveId ||
    req.campaignId !== state.campaignId ||
    req.fromSeconds !== state.currentSeconds ||
    !Number.isSafeInteger(req.throughSeconds) ||
    req.throughSeconds < req.fromSeconds
  ) {
    return { ok: false, reason: 'stale, reversed or foreign clock event' };
  }
  const elapsed = req.throughSeconds - req.fromSeconds;
  if (elapsed === 0) return { ok: true, weeksAdvanced: 0, telegraphs: [], state };
  if (elapsed % WEEK_SECONDS !== 0) {
    return { ok: false, reason: 'advance frontier operations in whole-week intervals' };
  }
  const weeks = elapsed / WEEK_SECONDS;
  if (weeks > 12) return { ok: false, reason: 'split advances longer than 12 weeks' };

  let currentWeek = state.weekNumber;
  let currentSeconds = state.currentSeconds;
  let threats = { ...state.threats };
  const chronicle = [...state.chronicle];

  for (let i = 0; i < weeks; i += 1) {
    currentWeek += 1;
    currentSeconds += WEEK_SECONDS;
    const nextThreats = {};
    for (const [id, threat] of Object.entries(threats)) {
      if (threat.status !== 'active') {
        nextThreats[id] = threat;
        continue;
      }
      if (threat.suppressedWeeks > 0) {
        nextThreats[id] = { ...threat, suppressedWeeks: threat.suppressedWeeks - 1 };
        chronicle.push({
          type: 'threat-held-by-suppression',
          weekNumber: currentWeek,
          atSeconds: currentSeconds,
          threatId: id,
          pressure: threat.pressure,
        });
      } else if (threat.pressure < threat.maxPressure) {
        const nextPressure = threat.pressure + 1;
        nextThreats[id] = { ...threat, pressure: nextPressure };
        chronicle.push({
          type: 'threat-escalated',
          weekNumber: currentWeek,
          atSeconds: currentSeconds,
          threatId: id,
          pressure: nextPressure,
          effect:
            threat.pressureEffects.find((e) => e.pressure === nextPressure)?.description ?? null,
        });
      } else {
        nextThreats[id] = threat;
      }
    }
    threats = nextThreats;
  }

  const nextState = {
    ...state,
    currentSeconds,
    weekNumber: currentWeek,
    calendar: getFrontierCalendar(currentWeek),
    threats,
    chronicle,
  };

  const telegraphs = Object.values(threats)
    .map(getThreatTelegraph)
    .filter(Boolean);

  return {
    ok: true,
    weeksAdvanced: weeks,
    dueMissionIds: nextState.activeMissions
      .filter((m) => m.dueWeek <= currentWeek)
      .map((m) => m.instanceId),
    telegraphs,
    state: nextState,
  };
}
