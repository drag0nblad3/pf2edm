/**
 * The World Beneath — Delve Logistics & Camp-Watch Pressure Loop,
 * Cross-Layer World Ripples, and Wayfinder Secret-Synthesis Board.
 *
 * Pure deterministic ESM module. Zero invented PF2e combat modifiers.
 */

export function createDelveLogisticsState(base = {}) {
  return {
    currentRegionId: base.currentRegionId || 'gateworks',
    rations: base.rations ?? 12,
    lightHours: base.lightHours ?? 20,
    campStrain: base.campStrain ?? 0,
    activeRippleIds: [...(base.activeRippleIds || [])],
    travelLog: [...(base.travelLog || [])],
  };
}

export function applyWorldRipple(state, triggerEventId, logisticsData) {
  const ripple = logisticsData.crossLayerRipples.find((r) => r.triggerEventId === triggerEventId);
  if (!ripple) {
    return { ok: false, error: `No cross-layer ripple for event: ${triggerEventId}`, state };
  }
  if (state.activeRippleIds.includes(ripple.id)) {
    return { ok: true, idempotent: true, ripple, state };
  }
  return {
    ok: true,
    idempotent: false,
    ripple,
    state: {
      ...state,
      activeRippleIds: [...state.activeRippleIds, ripple.id],
      travelLog: [...state.travelLog, `Ripple active (${ripple.id}): ${ripple.effect}`],
    },
  };
}

export function travelDarklandsSegment(state, toRegionId, viaShortcut, logisticsData) {
  const region = logisticsData.regionLogistics.find((r) => r.regionId === toRegionId);
  if (!region) {
    return { ok: false, error: `Unknown region logistics: ${toRegionId}`, state };
  }

  let rationCost = region.rationCost;
  let lightCost = region.lightCost;

  // Apply reductions from active cross-layer ripples affecting destination
  for (const rippleId of state.activeRippleIds) {
    const ripple = logisticsData.crossLayerRipples.find((r) => r.id === rippleId);
    if (ripple && ripple.affectedRegions.includes(toRegionId)) {
      rationCost = Math.max(1, rationCost - (ripple.rationReduction || 0));
      lightCost = Math.max(1, lightCost - (ripple.lightReduction || 0));
    }
  }

  // Unlocked shortcuts halve light consumption (minimum 1)
  if (viaShortcut) {
    lightCost = Math.max(1, Math.ceil(lightCost / 2));
  }

  const nextRations = Math.max(0, state.rations - rationCost);
  const nextLight = Math.max(0, state.lightHours - lightCost);
  const shortage = state.rations < rationCost || state.lightHours < lightCost;
  const strainBump = shortage ? 2 : (region.campWatchRisk === 'extreme' ? 1 : 0);
  const nextStrain = Math.min(6, state.campStrain + strainBump);

  return {
    ok: true,
    arrivedRegionId: toRegionId,
    layer: region.layer,
    rationCost,
    lightCost,
    shortage,
    watchWarning: shortage
      ? 'Expedition running short on rations or light — seek a waystation or surface exit.'
      : null,
    state: {
      ...state,
      currentRegionId: toRegionId,
      rations: nextRations,
      lightHours: nextLight,
      campStrain: nextStrain,
      travelLog: [
        ...state.travelLog,
        `Traveled to ${toRegionId} (${region.layer})${viaShortcut ? ' via shortcut' : ''}: -${rationCost} rations, -${lightCost}h light.`,
      ],
    },
  };
}

export function resupplyAtWaystation(state, logisticsData, maxRations = 12, maxLightHours = 20) {
  const region = logisticsData.regionLogistics.find((r) => r.regionId === state.currentRegionId);
  if (!region || !region.hasWaystation) {
    return {
      ok: false,
      error: `No haven or waystation resupply available in ${state.currentRegionId}`,
      state,
    };
  }

  return {
    ok: true,
    waystationRegionId: state.currentRegionId,
    state: {
      ...state,
      rations: Math.max(state.rations, maxRations),
      lightHours: Math.max(state.lightHours, maxLightHours),
      campStrain: 0,
      travelLog: [...state.travelLog, `Resupplied and rested cleanly at ${state.currentRegionId} waystation.`],
    },
  };
}

export function evaluateWayfinderDeduction(
  collectedRelicIds,
  completedNpcFavors,
  unlockedEvents,
  logisticsData,
) {
  const relics = new Set(collectedRelicIds || []);
  const favors = new Set(completedNpcFavors || []);
  const events = new Set(unlockedEvents || []);

  const synthesizedSecrets = [];
  const partialSecrets = [];

  for (const entry of logisticsData.secretSynthesis) {
    const matchedEvidence = [
      ...entry.relicIds.filter((id) => relics.has(id)),
      ...entry.npcFavorIds.filter((id) => favors.has(id)),
      ...entry.eventIds.filter((id) => events.has(id)),
    ];

    if (matchedEvidence.length >= entry.requiredEvidenceCount) {
      synthesizedSecrets.push({
        secretId: entry.secretId,
        evidenceCount: matchedEvidence.length,
        matchedEvidence,
        synthesis: entry.synthesis,
      });
    } else if (matchedEvidence.length > 0) {
      partialSecrets.push({
        secretId: entry.secretId,
        evidenceCount: matchedEvidence.length,
        needed: entry.requiredEvidenceCount,
        matchedEvidence,
      });
    }
  }

  const solvedIds = new Set(synthesizedSecrets.map((s) => s.secretId));
  const endingReadiness = logisticsData.endingInsights.map((end) => {
    const matched = end.illuminatedBySecrets.filter((sid) => solvedIds.has(sid));
    return {
      endingId: end.endingId,
      illuminated: matched.length > 0,
      fullyIlluminated: matched.length === end.illuminatedBySecrets.length,
      matchedSecretIds: matched,
      insight: matched.length > 0 ? end.insight : null,
    };
  });

  return {
    synthesizedSecrets,
    partialSecrets,
    endingReadiness,
  };
}
