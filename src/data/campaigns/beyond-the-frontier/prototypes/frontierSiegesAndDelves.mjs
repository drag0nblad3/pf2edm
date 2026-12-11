/**
 * Beyond the Frontier — Settlement Siege Readiness, 17-Dungeon Graph Delve Machine,
 * and 3-Path Finale Epilogue Assembler.
 *
 * Pure deterministic ESM module. Zero invented PF2e combat modifiers:
 * all siege readiness benefits are strictly informational, evacuation, or cover/geometry effects.
 */

const VALID_SIEGE_OUTCOMES = new Set(['success', 'partial', 'failure']);

export function evaluateDefenseReadiness(defenseId, settlementSnapshot, briefingsData) {
  const briefing = briefingsData.siegeBriefings.find((b) => b.defenseId === defenseId);
  if (!briefing) {
    return { ok: false, error: `Unknown defense briefing: ${defenseId}` };
  }

  const buildingTiers = settlementSnapshot.buildingTiers || {};
  const treaties = new Set(settlementSnapshot.activeTreaties || []);
  const completedWonders = new Set(settlementSnapshot.completedWonders || []);

  const met = [];
  const unmet = [];

  for (const check of briefing.readinessChecks) {
    const req = check.requirement;
    let satisfied = false;
    if (req.buildingFamily) {
      satisfied = (buildingTiers[req.buildingFamily] || 0) >= (req.minTier || 1);
    } else if (req.factionTreaty) {
      satisfied = treaties.has(req.factionTreaty);
    } else if (req.legendaryProject) {
      satisfied = completedWonders.has(req.legendaryProject);
    }

    if (satisfied) {
      met.push({ id: check.id, benefit: check.benefit });
    } else {
      unmet.push({ id: check.id, requirement: req });
    }
  }

  const tier = met.length === briefing.readinessChecks.length
    ? 'fortified'
    : met.length > 0
      ? 'prepared'
      : 'improvised';

  return {
    ok: true,
    defenseId: briefing.defenseId,
    opportunityId: briefing.opportunityId,
    level: briefing.level,
    readinessTier: tier,
    metChecks: met,
    unmetChecks: unmet,
    commandBrief: briefing.commandBrief,
  };
}

export function resolveSiegeOutcome(campaignState, defenseId, outcome, briefingsData) {
  if (!VALID_SIEGE_OUTCOMES.has(outcome)) {
    return { ok: false, error: `Invalid siege outcome: ${outcome}`, state: campaignState };
  }
  const briefing = briefingsData.siegeBriefings.find((b) => b.defenseId === defenseId);
  if (!briefing) {
    return { ok: false, error: `Unknown defense briefing: ${defenseId}`, state: campaignState };
  }

  const resolvedSieges = { ...(campaignState.resolvedSieges || {}) };
  if (resolvedSieges[defenseId]) {
    return {
      ok: true,
      idempotent: true,
      outcome: resolvedSieges[defenseId].outcome,
      chronicle: resolvedSieges[defenseId].chronicle,
      state: campaignState,
    };
  }

  const spec = briefing.outcomes[outcome];
  const nextResources = { ...(campaignState.resources || {}) };
  for (const [k, delta] of Object.entries(spec.resourceDelta || {})) {
    nextResources[k] = Math.max(0, (nextResources[k] || 0) + delta);
  }

  const nextMorale = Math.max(0, Math.min(10, (campaignState.morale ?? 5) + spec.moraleDelta));
  resolvedSieges[defenseId] = {
    outcome,
    chronicle: spec.chronicle,
  };

  return {
    ok: true,
    idempotent: false,
    outcome,
    chronicle: spec.chronicle,
    moraleDelta: spec.moraleDelta,
    state: {
      ...campaignState,
      morale: nextMorale,
      resources: nextResources,
      resolvedSieges,
      chronicle: [
        ...(campaignState.chronicle || []),
        { type: 'siege', defenseId, outcome, note: spec.chronicle },
      ],
    },
  };
}

export function createDungeonDelveState(dungeonSpec) {
  const entrance = dungeonSpec.nodes.find((n) => n.role === 'entrance') || dungeonSpec.nodes[0];
  return {
    dungeonId: dungeonSpec.id,
    opportunityId: dungeonSpec.opportunityId,
    currentNodeId: entrance.id,
    entranceNodeId: entrance.id,
    visitedNodeIds: [entrance.id],
    clearedEncounterIds: [],
    shortcutUnlocked: false,
    puzzleResolved: false,
    retreatedCount: 0,
    completed: false,
    log: [`Entered ${entrance.name} (${entrance.id}).`],
  };
}

function getAdjacentEdges(dungeonSpec, nodeId) {
  return dungeonSpec.edges.filter(
    (edge) => edge.from === nodeId || (edge.bidirectional && edge.to === nodeId),
  );
}

export function advanceDungeonDelve(state, dungeonSpec, action) {
  if (!action || typeof action.type !== 'string') {
    return { ok: false, error: 'Missing delve action type', state };
  }

  const nodesById = new Map(dungeonSpec.nodes.map((n) => [n.id, n]));

  if (action.type === 'unlock-shortcut') {
    if (state.shortcutUnlocked) {
      return { ok: true, idempotent: true, state };
    }
    return {
      ok: true,
      idempotent: false,
      state: {
        ...state,
        shortcutUnlocked: true,
        log: [...state.log, `Unlocked dungeon shortcut: ${dungeonSpec.shortcut}`],
      },
    };
  }

  if (action.type === 'resolve-puzzle') {
    if (state.puzzleResolved) {
      return { ok: true, idempotent: true, state };
    }
    return {
      ok: true,
      idempotent: false,
      state: {
        ...state,
        puzzleResolved: true,
        shortcutUnlocked: true,
        log: [...state.log, `Resolved dungeon puzzle and opened conditional routes.`],
      },
    };
  }

  if (action.type === 'clear-encounter') {
    const node = nodesById.get(state.currentNodeId);
    if (!node || !(node.encounterIds || []).includes(action.encounterId)) {
      return {
        ok: false,
        error: `Encounter ${action.encounterId} is not in current node ${state.currentNodeId}`,
        state,
      };
    }
    if (state.clearedEncounterIds.includes(action.encounterId)) {
      return { ok: true, idempotent: true, state };
    }
    return {
      ok: true,
      idempotent: false,
      state: {
        ...state,
        clearedEncounterIds: [...state.clearedEncounterIds, action.encounterId],
        log: [...state.log, `Resolved ${action.encounterId} in ${node.name}.`],
      },
    };
  }

  if (action.type === 'move') {
    const targetId = action.toNodeId;
    if (!nodesById.has(targetId)) {
      return { ok: false, error: `Unknown target node ${targetId}`, state };
    }
    const edge = getAdjacentEdges(dungeonSpec, state.currentNodeId).find(
      (e) => (e.from === state.currentNodeId && e.to === targetId)
        || (e.bidirectional && e.to === state.currentNodeId && e.from === targetId),
    );
    if (!edge) {
      return {
        ok: false,
        error: `No direct route from ${state.currentNodeId} to ${targetId}`,
        state,
      };
    }
    if (edge.condition && !state.shortcutUnlocked) {
      return {
        ok: false,
        blockedByCondition: edge.condition,
        error: `Route locked: ${edge.condition}`,
        state,
      };
    }
    const visited = state.visitedNodeIds.includes(targetId)
      ? state.visitedNodeIds
      : [...state.visitedNodeIds, targetId];
    const targetNode = nodesById.get(targetId);
    return {
      ok: true,
      movedTo: targetId,
      state: {
        ...state,
        currentNodeId: targetId,
        visitedNodeIds: visited,
        log: [...state.log, `Moved to ${targetNode.name} (${targetId}).`],
      },
    };
  }

  if (action.type === 'retreat') {
    return {
      ok: true,
      retreatPolicy: dungeonSpec.retreatPolicy,
      state: {
        ...state,
        currentNodeId: state.entranceNodeId,
        retreatedCount: state.retreatedCount + 1,
        log: [...state.log, `Retreated safely to entrance per policy: ${dungeonSpec.retreatPolicy}`],
      },
    };
  }

  if (action.type === 'complete-climax') {
    const currentNode = nodesById.get(state.currentNodeId);
    if (!currentNode || currentNode.role !== 'climax') {
      return {
        ok: false,
        error: `Must reach climax node before completing ${dungeonSpec.id}`,
        state,
      };
    }
    if (state.completed) {
      return { ok: true, idempotent: true, state };
    }
    return {
      ok: true,
      idempotent: false,
      state: {
        ...state,
        completed: true,
        log: [...state.log, `Completed objective for ${dungeonSpec.id}: ${dungeonSpec.objective}`],
      },
    };
  }

  return { ok: false, error: `Unknown delve action: ${action.type}`, state };
}

export function assembleFrontierEpilogue(campaignSnapshot, epilogueData) {
  const pathId = campaignSnapshot.finalePathId;
  const finale = epilogueData.finaleEpilogues.find((e) => e.id === pathId);
  if (!finale) {
    return { ok: false, error: `Unknown finale path: ${pathId}` };
  }

  const treaties = new Set(campaignSnapshot.activeTreaties || []);
  const factionSummaries = epilogueData.factionLegacies.map((entry) => ({
    factionId: entry.factionId,
    allied: treaties.has(entry.factionId),
    summary: treaties.has(entry.factionId) ? entry.treatyLegacy : entry.neutralLegacy,
  }));

  const resolvedSieges = campaignSnapshot.resolvedSieges || {};
  const victories = Object.values(resolvedSieges).filter((s) => s.outcome === 'success').length;
  const totalSieges = Object.keys(resolvedSieges).length;

  return {
    ok: true,
    finalePathId: finale.id,
    policyLabel: finale.policyLabel,
    title: finale.title,
    headline: finale.headline,
    body: finale.body,
    longTermLegacy: finale.longTermLegacy,
    settlementTier: campaignSnapshot.settlementTier ?? 1,
    completedWonders: [...(campaignSnapshot.completedWonders || [])],
    resolvedThreatIds: [...(campaignSnapshot.resolvedThreatIds || [])],
    siegeRecord: { victories, totalSieges },
    factionSummaries,
  };
}
