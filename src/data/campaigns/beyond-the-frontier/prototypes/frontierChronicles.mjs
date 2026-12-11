// Isolated Beyond the Frontier legendary wonder & caravan route chronicle tracker.
// Composes cleanly alongside settlementLedger.mjs and frontierOperations.mjs.
// Pure, deterministic, save-scoped, and idempotent.

function checkEnvelope(state, req) {
  return req && req.saveId === state.saveId && req.campaignId === state.campaignId;
}

export function createFrontierChroniclesState(input) {
  if (!input?.saveId || !input?.campaignId) {
    throw new Error('invalid initial frontier chronicles state');
  }

  const wonders = {};
  for (const proj of input.legendaryProjects ?? []) {
    wonders[proj.id] = {
      projectId: proj.id,
      title: proj.title ?? proj.id,
      completedStage: 0, // 0..3
      completed: false,
      legacyPlaque: null,
    };
  }

  const routes = {};
  for (const route of input.tradeRoutes ?? []) {
    routes[route.id] = {
      routeId: route.id,
      factionId: route.factionId,
      active: Boolean(route.initialActive),
      disrupted: false,
      disruptionReason: null,
      weeklyYield: { ...(route.weeklyYield ?? {}) },
    };
  }

  return {
    version: 1,
    saveId: input.saveId,
    campaignId: input.campaignId,
    wonders,
    routes,
    resolvedIncidentIds: [],
    legacyRecord: [],
  };
}

export function advanceLegendaryWonderStage(state, wonderChronicleDef, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  const wonder = state.wonders[req.projectId];
  if (!wonder || !wonderChronicleDef || wonderChronicleDef.projectId !== req.projectId) {
    return { ok: false, reason: 'unknown legendary wonder' };
  }
  if (!req.receiptId) return { ok: false, reason: 'missing receiptId' };
  if (state.resolvedIncidentIds.includes(req.receiptId)) {
    return { ok: true, idempotent: true, wonder, state };
  }
  if (wonder.completed) {
    return { ok: false, reason: 'legendary wonder already completed' };
  }

  const nextStageNum = wonder.completedStage + 1;
  const stageDef = (wonderChronicleDef.stages ?? []).find((s) => s.stage === nextStageNum);
  if (!stageDef) {
    return { ok: false, reason: `missing stage ${nextStageNum} definition` };
  }

  const isFinal = nextStageNum >= (wonderChronicleDef.stages ?? []).length;
  const nextWonder = {
    ...wonder,
    completedStage: nextStageNum,
    completed: isFinal,
    legacyPlaque: isFinal ? wonderChronicleDef.legacyPlaque : null,
  };

  const nextLegacy = isFinal
    ? [
        ...state.legacyRecord,
        {
          type: 'legendary-wonder',
          projectId: wonder.projectId,
          title: wonder.title,
          plaque: wonderChronicleDef.legacyPlaque,
        },
      ]
    : state.legacyRecord;

  return {
    ok: true,
    idempotent: false,
    stageCompleted: stageDef,
    wonderCompletedNow: isFinal,
    wonder: nextWonder,
    state: {
      ...state,
      wonders: { ...state.wonders, [wonder.projectId]: nextWonder },
      resolvedIncidentIds: [...state.resolvedIncidentIds, req.receiptId],
      legacyRecord: nextLegacy,
    },
  };
}

export function setTradeRouteStatus(state, routeId, { active, disrupted, reason }, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  const route = state.routes[routeId];
  if (!route) return { ok: false, reason: 'unknown trade route' };

  const nextRoute = {
    ...route,
    active: active !== undefined ? Boolean(active) : route.active,
    disrupted: disrupted !== undefined ? Boolean(disrupted) : route.disrupted,
    disruptionReason:
      disrupted === false ? null : reason !== undefined ? reason : route.disruptionReason,
  };

  return {
    ok: true,
    route: nextRoute,
    state: {
      ...state,
      routes: { ...state.routes, [routeId]: nextRoute },
    },
  };
}

export function resolveCaravanIncident(state, incidentDef, choiceId, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!incidentDef?.id || !req.receiptId) {
    return { ok: false, reason: 'missing incident or receipt identity' };
  }
  if (state.resolvedIncidentIds.includes(req.receiptId)) {
    return { ok: true, idempotent: true, state };
  }
  const choice = (incidentDef.choices ?? []).find((c) => c.id === choiceId);
  if (!choice) return { ok: false, reason: 'unknown caravan incident choice' };

  const nextRoutes = { ...state.routes };
  if (req.routeId && nextRoutes[req.routeId]) {
    nextRoutes[req.routeId] = {
      ...nextRoutes[req.routeId],
      disrupted: Boolean(choice.disruptsRoute),
      disruptionReason: choice.disruptsRoute ? incidentDef.title : null,
    };
  }

  return {
    ok: true,
    idempotent: false,
    yieldDelta: { ...(choice.yieldDelta ?? {}) },
    factionStandingDelta: { ...(choice.factionStandingDelta ?? {}) },
    routeDisrupted: Boolean(choice.disruptsRoute),
    state: {
      ...state,
      routes: nextRoutes,
      resolvedIncidentIds: [...state.resolvedIncidentIds, req.receiptId],
    },
  };
}

export function computeActiveTradeRouteYield(state) {
  const totals = {};
  for (const route of Object.values(state.routes)) {
    if (!route.active || route.disrupted) continue;
    for (const [key, amount] of Object.entries(route.weeklyYield ?? {})) {
      totals[key] = (totals[key] ?? 0) + amount;
    }
  }
  return totals;
}
