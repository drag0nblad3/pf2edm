// Isolated The World Beneath deep-stratum puzzle machines (Sekamina & Orv):
// 1) Living Labyrinth (sporewild.puzzle.living-labyrinth)
// 2) Sporewild Runoff Station (sporewild.puzzle.runoff-station)
// 3) Inverted Keep Counterweight (inverted-keep.puzzle.counterweight)
// 4) Engineworks Broken Engine (engineworks.puzzle.broken-engine)
// 5) Heart Final Alignment (heart.puzzle.final-alignment)
// Pure, deterministic, directly driven by authored plan JSON specs, idempotent rewards.

// --- 1. LIVING LABYRINTH (Sporewild) ---

export function createLivingLabyrinthState(spec) {
  return {
    id: spec.id,
    moisture: spec.initial.moisture,
    light: spec.initial.light,
    heat: spec.initial.heat,
    nutrients: spec.initial.nutrients,
    bridge: Boolean(spec.initial.bridge),
    rewardClaimed: false,
  };
}

export function applyLivingLabyrinthAction(state, spec, actionId) {
  const next = { ...state };
  if (actionId === 'moisture') {
    next.moisture = (state.moisture + 1) % 3;
    return { ok: true, symptoms: [], rewardReceipt: null, state: next };
  }
  if (actionId === 'light') {
    next.light = (state.light + 1) % 3;
    return { ok: true, symptoms: [], rewardReceipt: null, state: next };
  }
  if (actionId === 'heat') {
    next.heat = (state.heat + 1) % 3;
    return { ok: true, symptoms: [], rewardReceipt: null, state: next };
  }
  if (actionId === 'nutrients') {
    next.nutrients = state.nutrients === 0 ? 1 : 0;
    return { ok: true, symptoms: [], rewardReceipt: null, state: next };
  }
  if (actionId === 'grow') {
    // Saturated (2), Dark (0), Warm (1), Fed (1)
    const symptoms = [];
    if (state.moisture !== 2) symptoms.push('Mycelial tendrils stay brittle; strain requires saturated irrigation.');
    if (state.light !== 0) symptoms.push('Cap tips recoil from light; shutters must be dark.');
    if (state.heat !== 1) symptoms.push(state.heat === 2 ? 'Hot vent air puts the bridge strain into dormancy.' : 'Cold draft stalls bridge growth; vent needs warm air.');
    if (state.nutrients !== 1) symptoms.push('Nutrient branch is isolated; colony cannot anchor across the chasm.');

    if (symptoms.length === 0) {
      next.bridge = true;
      let rewardReceipt = null;
      if (!state.rewardClaimed && spec.reward) {
        next.rewardClaimed = true;
        rewardReceipt = { id: spec.reward.id, xp: spec.reward.xp };
      }
      return { ok: true, grown: true, symptoms: [], rewardReceipt, state: next };
    }
    return { ok: true, grown: false, symptoms, rewardReceipt: null, state: next };
  }
  return { ok: false, reason: `unknown labyrinth action ${actionId}`, state };
}

// --- 2. SPOREWILD RUNOFF STATION ---

export function createRunoffStationState(spec) {
  return {
    id: spec.id,
    filter: Boolean(spec.initial.filter),
    shutoff: Boolean(spec.initial.shutoff),
    route: spec.initial.route,
    verified: Boolean(spec.initial.verified),
    outcomeMode: 'dirty-unfiltered', // dirty-unfiltered | isolated-halted | treated-clean
    rewardClaimed: false,
  };
}

export function applyRunoffStationAction(state, spec, actionId) {
  const next = { ...state };
  if (actionId === 'filter') {
    next.filter = !state.filter;
    next.verified = false;
    next.outcomeMode = next.shutoff ? 'isolated-halted' : next.filter && next.route === 'settling' ? 'treated-clean' : 'dirty-unfiltered';
    return { ok: true, rewardReceipt: null, state: next };
  }
  if (actionId === 'shutoff') {
    next.shutoff = !state.shutoff;
    next.verified = false;
    next.outcomeMode = next.shutoff ? 'isolated-halted' : next.filter && next.route === 'settling' ? 'treated-clean' : 'dirty-unfiltered';
    return { ok: true, rewardReceipt: null, state: next };
  }
  if (actionId === 'route') {
    next.route = state.route === 'basin' ? 'settling' : 'basin';
    next.verified = false;
    next.outcomeMode = next.shutoff ? 'isolated-halted' : next.filter && next.route === 'settling' ? 'treated-clean' : 'dirty-unfiltered';
    return { ok: true, rewardReceipt: null, state: next };
  }
  if (actionId === 'inspect') {
    const cleanTreated = !state.shutoff && state.filter && state.route === 'settling';
    const cleanIsolated = state.shutoff;
    if (cleanTreated || cleanIsolated) {
      next.verified = true;
      next.outcomeMode = cleanTreated ? 'treated-clean' : 'isolated-halted';
      let rewardReceipt = null;
      if (!state.rewardClaimed && spec.reward) {
        next.rewardClaimed = true;
        rewardReceipt = { id: spec.reward.id, xp: spec.reward.xp };
      }
      return {
        ok: true,
        verified: true,
        outcomeMode: next.outcomeMode,
        satisfiesBothFactions: cleanTreated,
        rewardReceipt,
        state: next,
      };
    }
    return {
      ok: true,
      verified: false,
      outcomeMode: 'dirty-unfiltered',
      satisfiesBothFactions: false,
      rewardReceipt: null,
      state: next,
    };
  }
  return { ok: false, reason: `unknown runoff action ${actionId}`, state };
}

// --- 3. INVERTED KEEP COUNTERWEIGHT ---

export function createCounterweightState(spec) {
  return {
    id: spec.id,
    mode: spec.initial.mode, // 0 neutral, 1 forward (+1), 2 reverse (-1)
    ballast: [...spec.initial.ballast],
    bridge: Boolean(spec.initial.bridge),
    shaft: Boolean(spec.initial.shaft),
    claimedRewardIds: [],
  };
}

export function applyCounterweightAction(state, spec, actionId) {
  const rewardsById = Object.fromEntries((spec.rewards ?? []).map((r) => [r.id, r]));
  const next = {
    ...state,
    ballast: [...state.ballast],
    claimedRewardIds: [...state.claimedRewardIds],
  };

  if (actionId === 'orient') {
    next.mode = (state.mode + 1) % 3;
    return { ok: true, rewardReceipt: null, state: next };
  }

  if (actionId === 'release-a' || actionId === 'release-b') {
    if (state.mode === 0) {
      return { ok: false, reason: 'cannot move captive ballast in neutral field', state };
    }
    const idx = actionId === 'release-a' ? 0 : 1;
    const delta = state.mode === 1 ? 1 : -1;
    const target = state.ballast[idx] + delta;
    if (target < 0 || target > 2) {
      return { ok: false, reason: `ballast ${idx === 0 ? 'A' : 'B'} already at rail stop`, state };
    }
    next.ballast[idx] = target;
    return { ok: true, rewardReceipt: null, state: next };
  }

  if (actionId === 'lock-bridge') {
    if (state.mode !== 0) return { ok: false, reason: 'never release structural latches under active field', state };
    if (state.ballast[0] !== 1 || state.ballast[1] !== 1) {
      return { ok: false, reason: 'both ballasts must rest at notch 1 to anchor bridge', state };
    }
    next.bridge = true;
    let rewardReceipt = null;
    const rw = rewardsById['inverted-keep.accomplishment.bridge-aligned'];
    if (rw && !next.claimedRewardIds.includes(rw.id)) {
      next.claimedRewardIds.push(rw.id);
      rewardReceipt = { id: rw.id, xp: rw.xp };
    }
    return { ok: true, rewardReceipt, state: next };
  }

  if (actionId === 'lock-shaft') {
    if (!state.bridge) return { ok: false, reason: 'bridge alignment must precede shaft commissioning', state };
    if (state.mode !== 0) return { ok: false, reason: 'never release structural latches under active field', state };
    if (state.ballast[0] !== 2 || state.ballast[1] !== 0) {
      return { ok: false, reason: 'shaft requires ballast A at notch 2 and ballast B at notch 0', state };
    }
    next.shaft = true;
    let rewardReceipt = null;
    const rw = rewardsById['inverted-keep.accomplishment.gravity-shaft'];
    if (rw && !next.claimedRewardIds.includes(rw.id)) {
      next.claimedRewardIds.push(rw.id);
      rewardReceipt = { id: rw.id, xp: rw.xp };
    }
    return { ok: true, rewardReceipt, state: next };
  }

  return { ok: false, reason: `unknown counterweight action ${actionId}`, state };
}

// --- 4. ENGINEWORKS BROKEN ENGINE ---

const ENGINE_LOADS = { seal: 3, rail: 2, cooling: 2 };

export function createBrokenEngineState(spec) {
  return {
    id: spec.id,
    spare: Boolean(spec.initial.spare),
    seal: Boolean(spec.initial.seal),
    rail: Boolean(spec.initial.rail),
    cooling: Boolean(spec.initial.cooling),
    diagnosed: Boolean(spec.initial.diagnosed),
    transit: Boolean(spec.initial.transit),
  };
}

export function getBrokenEnginePowerSummary(state) {
  const capacity = state.spare ? 7 : 5;
  const used =
    (state.seal ? ENGINE_LOADS.seal : 0) +
    (state.rail ? ENGINE_LOADS.rail : 0) +
    (state.cooling ? ENGINE_LOADS.cooling : 0);
  return { capacity, used, available: capacity - used };
}

export function applyBrokenEngineAction(state, actionId) {
  const next = { ...state };
  if (actionId === 'install-spare') {
    if (state.spare) return { ok: true, idempotent: true, power: getBrokenEnginePowerSummary(state), state };
    next.spare = true;
    return { ok: true, idempotent: false, power: getBrokenEnginePowerSummary(next), state: next };
  }
  if (actionId === 'toggle-seal' || actionId === 'toggle-rail' || actionId === 'toggle-cooling') {
    const key = actionId.replace('toggle-', '');
    next[key] = !state[key];
    const power = getBrokenEnginePowerSummary(next);
    if (power.used > power.capacity) {
      return {
        ok: false,
        reason: `load ${power.used} exceeds engine capacity ${power.capacity}`,
        power: getBrokenEnginePowerSummary(state),
        state,
      };
    }
    return { ok: true, power, state: next };
  }
  if (actionId === 'diagnose-seal') {
    if (!state.seal || !state.cooling) {
      return { ok: false, reason: 'seal diagnostics require both seal and cooling active', state };
    }
    next.diagnosed = true;
    return { ok: true, power: getBrokenEnginePowerSummary(next), state: next };
  }
  if (actionId === 'commission-transit') {
    if (!state.rail || !state.cooling) {
      return { ok: false, reason: 'transit commissioning requires both rail and cooling active', state };
    }
    next.transit = true;
    return { ok: true, power: getBrokenEnginePowerSummary(next), state: next };
  }
  return { ok: false, reason: `unknown engine action ${actionId}`, state };
}

// --- 5. HEART FINAL ALIGNMENT ---

export function createFinalAlignmentState(spec) {
  return {
    id: spec.id,
    containment: spec.initial[0],
    distribution: spec.initial[1],
    cooling: spec.initial[2],
    isolation: spec.initial[3],
    verifiedTestMask: spec.initial[4], // bit 1 = restoration, bit 2 = severance
    committedEnding: null,
  };
}

export function applyFinalAlignmentAction(state, action) {
  const next = { ...state };
  if (['containment', 'distribution', 'cooling', 'isolation'].includes(action?.type)) {
    next[action.type] = (state[action.type] + 1) % 3;
    return { ok: true, state: next };
  }
  if (action?.type === 'reset') {
    next.containment = 0;
    next.distribution = 0;
    next.cooling = 0;
    next.isolation = 0;
    return { ok: true, state: next };
  }
  if (action?.type === 'test-restoration') {
    const matches =
      state.containment === 2 &&
      state.distribution === 1 &&
      state.cooling === 2 &&
      state.isolation === 0;
    if (!matches) {
      return { ok: false, reason: 'restoration dry-run requires 2,1,2,0', state };
    }
    next.verifiedTestMask = state.verifiedTestMask | 1;
    return { ok: true, verified: 'restoration', state: next };
  }
  if (action?.type === 'test-severance') {
    const matches =
      state.containment === 0 &&
      state.distribution === 2 &&
      state.cooling === 0 &&
      state.isolation === 2;
    if (!matches) {
      return { ok: false, reason: 'severance dry-run requires 0,2,0,2', state };
    }
    next.verifiedTestMask = state.verifiedTestMask | 2;
    return { ok: true, verified: 'severance', state: next };
  }
  if (action?.type === 'commit') {
    if (!action.explicitPlayerConfirmation) {
      return { ok: false, reason: 'explicit player confirmation required before committing ending', state };
    }
    if (action.ending === 'restoration') {
      if ((state.verifiedTestMask & 1) === 0 || state.containment !== 2 || state.distribution !== 1 || state.cooling !== 2 || state.isolation !== 0) {
        return { ok: false, reason: 'restoration requires verified dry-run and active 2,1,2,0 configuration', state };
      }
      next.committedEnding = 'restoration';
      return { ok: true, committedEnding: 'restoration', state: next };
    }
    if (action.ending === 'severance') {
      if ((state.verifiedTestMask & 2) === 0 || state.containment !== 0 || state.distribution !== 2 || state.cooling !== 0 || state.isolation !== 2) {
        return { ok: false, reason: 'severance requires verified dry-run and active 0,2,0,2 configuration', state };
      }
      next.committedEnding = 'severance';
      return { ok: true, committedEnding: 'severance', state: next };
    }
    return { ok: false, reason: `unsupported final alignment ending ${action.ending}`, state };
  }
  return { ok: false, reason: `unknown final alignment action ${action?.type}`, state };
}
