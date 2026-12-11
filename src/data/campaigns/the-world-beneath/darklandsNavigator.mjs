/**
 * The World Beneath — 16-Region Darklands Topology Pathfinder,
 * 21-NPC Favor Engine, Surface-Extraction Planner, and Echo-Relic Resonance.
 *
 * Pure deterministic ESM module. Zero invented PF2e combat modifiers.
 */

export function createDarklandsExpeditionState(navData, initialEvents = []) {
  const unlockedEvents = new Set(initialEvents);
  const state = {
    unlockedEvents: [...unlockedEvents],
    unlockedShortcuts: [],
    openSurfaceExits: [],
    completedNpcFavors: [],
    claimedPayoffs: [],
  };
  return syncUnlockedRoutes(state, navData);
}

function syncUnlockedRoutes(state, navData) {
  const eventSet = new Set(state.unlockedEvents);

  const unlockedShortcuts = navData.shortcutTriggers
    .filter((s) => s.requiredEventIds.every((ev) => eventSet.has(ev)))
    .map((s) => s.shortcutId);

  const openSurfaceExits = navData.surfaceAccessTriggers
    .filter((a) => a.openAtStart || a.requiredEventIds.every((ev) => eventSet.has(ev)))
    .map((a) => a.accessId);

  return {
    ...state,
    unlockedShortcuts,
    openSurfaceExits,
  };
}

export function recordDarklandsEvent(state, eventId, navData) {
  if (state.unlockedEvents.includes(eventId)) {
    return { ok: true, idempotent: true, newlyUnlockedShortcuts: [], newlyOpenedExits: [], state };
  }

  const prevShortcuts = new Set(state.unlockedShortcuts);
  const prevExits = new Set(state.openSurfaceExits);
  const nextState = syncUnlockedRoutes(
    { ...state, unlockedEvents: [...state.unlockedEvents, eventId] },
    navData,
  );

  return {
    ok: true,
    idempotent: false,
    newlyUnlockedShortcuts: nextState.unlockedShortcuts.filter((id) => !prevShortcuts.has(id)),
    newlyOpenedExits: nextState.openSurfaceExits.filter((id) => !prevExits.has(id)),
    state: nextState,
  };
}

function buildAdjacency(topologySpec, unlockedShortcutIds) {
  const adj = new Map();
  for (const r of topologySpec.regions) {
    adj.set(r.id, []);
  }
  const addEdge = (from, to, edgeId, kind) => {
    if (!adj.has(from) || !adj.has(to)) return;
    adj.get(from).push({ to, edgeId, kind });
  };

  for (const conn of topologySpec.ordinaryConnections) {
    addEdge(conn.from, conn.to, conn.id, 'ordinary');
    if (conn.bidirectional) addEdge(conn.to, conn.from, conn.id, 'ordinary');
  }

  const unlockedSet = new Set(unlockedShortcutIds);
  for (const sc of topologySpec.shortcuts) {
    if (!unlockedSet.has(sc.id)) continue;
    addEdge(sc.from, sc.to, sc.id, 'shortcut');
    if (sc.bidirectional) addEdge(sc.to, sc.from, sc.id, 'shortcut');
  }

  return adj;
}

export function findShortestDarklandsRoute(state, topologySpec, fromRegionId, toRegionId) {
  const adj = buildAdjacency(topologySpec, state.unlockedShortcuts);
  if (!adj.has(fromRegionId) || !adj.has(toRegionId)) {
    return { ok: false, error: `Unknown region in route: ${fromRegionId} -> ${toRegionId}` };
  }
  if (fromRegionId === toRegionId) {
    return { ok: true, path: [fromRegionId], hops: 0, usedShortcuts: [] };
  }

  const queue = [{ regionId: fromRegionId, path: [fromRegionId], usedShortcuts: [] }];
  const visited = new Set([fromRegionId]);

  while (queue.length > 0) {
    const current = queue.shift();
    for (const edge of adj.get(current.regionId)) {
      if (visited.has(edge.to)) continue;
      const nextPath = [...current.path, edge.to];
      const nextShortcuts = edge.kind === 'shortcut'
        ? [...current.usedShortcuts, edge.edgeId]
        : current.usedShortcuts;
      if (edge.to === toRegionId) {
        return {
          ok: true,
          path: nextPath,
          hops: nextPath.length - 1,
          usedShortcuts: nextShortcuts,
        };
      }
      visited.add(edge.to);
      queue.push({ regionId: edge.to, path: nextPath, usedShortcuts: nextShortcuts });
    }
  }

  return { ok: false, error: `No route found between ${fromRegionId} and ${toRegionId}` };
}

export function findNearestSurfaceExit(state, topologySpec, fromRegionId) {
  const openSet = new Set(state.openSurfaceExits);
  const candidates = topologySpec.surfaceAccess.filter((sa) => openSet.has(sa.id));
  let best = null;

  for (const exit of candidates) {
    const route = findShortestDarklandsRoute(state, topologySpec, fromRegionId, exit.region);
    if (!route.ok) continue;
    if (!best || route.hops < best.hops) {
      best = {
        accessId: exit.id,
        exitRegionId: exit.region,
        hops: route.hops,
        path: route.path,
        usedShortcuts: route.usedShortcuts,
      };
    }
  }

  if (!best) {
    return { ok: false, error: `No reachable open surface exit from ${fromRegionId}` };
  }
  return { ok: true, ...best };
}

export function resolveNpcFavor(state, npcId, factionStandings, navData) {
  const favor = navData.npcFavors.find((n) => n.npcId === npcId);
  if (!favor) {
    return { ok: false, error: `Unknown Darklands NPC: ${npcId}`, state };
  }

  if (state.completedNpcFavors.includes(npcId)) {
    return {
      ok: true,
      idempotent: true,
      favorTitle: favor.favorTitle,
      payoff: favor.payoff,
      state,
    };
  }

  if (favor.requiredEventId && !state.unlockedEvents.includes(favor.requiredEventId)) {
    return {
      ok: false,
      blockedReason: `Requires completed Darklands event: ${favor.requiredEventId}`,
      state,
    };
  }

  const standing = favor.factionId === 'independent' || favor.factionId === 'neutral'
    ? 0
    : (factionStandings[favor.factionId] ?? 0);
  if (standing < favor.minStanding) {
    return {
      ok: false,
      blockedReason: `Requires ${favor.factionId} standing >= ${favor.minStanding} (current ${standing})`,
      state,
    };
  }

  return {
    ok: true,
    idempotent: false,
    favorTitle: favor.favorTitle,
    payoff: favor.payoff,
    state: {
      ...state,
      completedNpcFavors: [...state.completedNpcFavors, npcId],
      claimedPayoffs: [...state.claimedPayoffs, { npcId, favorTitle: favor.favorTitle, payoff: favor.payoff }],
    },
  };
}

export function checkEchoRelicResonance(collectedRelicIds, currentRegionId, relicsData, topologySpec, unlockedShortcuts = []) {
  const adj = buildAdjacency(topologySpec, unlockedShortcuts);
  const adjacentRegions = new Set((adj.get(currentRegionId) || []).map((e) => e.to));
  const collected = new Set(collectedRelicIds);

  const resonances = [];
  for (const relic of relicsData.echoRelics) {
    if (!collected.has(relic.id)) continue;
    if (relic.regionId === currentRegionId) {
      resonances.push({
        relicId: relic.id,
        name: relic.name,
        intensity: 'strong',
        secretId: relic.secretId,
        echo: `Strong harmonic hum in ${currentRegionId}: ${relic.loreReveal || relic.description}`,
      });
    } else if (adjacentRegions.has(relic.regionId)) {
      resonances.push({
        relicId: relic.id,
        name: relic.name,
        intensity: 'faint',
        secretId: relic.secretId,
        echo: `Faint pull toward neighboring ${relic.regionId} from ${relic.name}.`,
      });
    }
  }

  return {
    regionId: currentRegionId,
    resonances,
  };
}
