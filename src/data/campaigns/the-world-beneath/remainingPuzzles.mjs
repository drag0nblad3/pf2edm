// Completes the remaining 6 specified puzzle machines for The World Beneath,
// bringing all 13/13 specified Darklands puzzles to executable, deterministic state machines:
// 1) Drowned Halls Pressure Lock (drowned-halls.puzzle.pressure-lock)
// 2) Glass Wastes Prism Foundry (glass-wastes.puzzle.prism-foundry)
// 3) Blackwater Tide Station (blackwater.puzzle.tide-station)
// 4) Memory Vault Contradictory Archive (memory-vault.puzzle.contradictory-archive)
// 5) Hollow Sun Eclipse Control (hollow-sun.puzzle.eclipse-control)
// 6) Roots of Night Graft Junction (roots-of-night.puzzle.graft-junction)

// --- 1. DROWNED HALLS PRESSURE LOCK ---

export function createPressureLockState(spec) {
  return {
    id: spec.id,
    a: spec.initial.a,
    b: spec.initial.b,
    gate: spec.initial.gate, // closed | open
    party: spec.initial.party, // a | b
    latched: Boolean(spec.initial.latched),
    rewardClaimed: false,
  };
}

export function applyPressureLockAction(state, spec, actionId) {
  const next = { ...state };
  switch (actionId) {
    case 'fill-a':
      if (state.gate !== 'closed' || state.a >= 2) return { ok: false, reason: 'cannot fill chamber A', state };
      next.a += 1;
      return { ok: true, rewardReceipt: null, state: next };
    case 'drain-a':
      if (state.gate !== 'closed' || state.a <= 0) return { ok: false, reason: 'cannot drain chamber A', state };
      next.a -= 1;
      return { ok: true, rewardReceipt: null, state: next };
    case 'fill-b':
      if (state.gate !== 'closed' || state.b >= 2) return { ok: false, reason: 'cannot fill chamber B', state };
      next.b += 1;
      return { ok: true, rewardReceipt: null, state: next };
    case 'drain-b':
      if (state.gate !== 'closed' || state.b <= 0) return { ok: false, reason: 'cannot drain chamber B', state };
      next.b -= 1;
      return { ok: true, rewardReceipt: null, state: next };
    case 'open':
      if (state.gate !== 'closed') return { ok: false, reason: 'gate already open', state };
      if (state.a !== state.b) return { ok: false, reason: 'unequal chamber water marks blocked by mechanical interlock', state };
      next.gate = 'open';
      return { ok: true, rewardReceipt: null, state: next };
    case 'close':
      if (state.gate !== 'open') return { ok: false, reason: 'gate already closed', state };
      next.gate = 'closed';
      return { ok: true, rewardReceipt: null, state: next };
    case 'cross': {
      if (state.gate !== 'open') return { ok: false, reason: 'gate is closed', state };
      next.party = state.party === 'a' ? 'b' : 'a';
      const dryCrossing = state.a === 0 && state.b === 0;
      let rewardReceipt = null;
      if (dryCrossing) {
        next.latched = true;
        if (!state.rewardClaimed && spec.reward) {
          next.rewardClaimed = true;
          rewardReceipt = { id: spec.reward.id, xp: spec.reward.xp };
        }
      }
      return {
        ok: true,
        dryCrossing,
        requiresSwimCheck: !dryCrossing,
        rewardReceipt,
        state: next,
      };
    }
    default:
      return { ok: false, reason: `unknown pressure-lock action ${actionId}`, state };
  }
}

// --- 2. GLASS WASTES PRISM FOUNDRY ---

export function createPrismFoundryState(spec) {
  return {
    id: spec.id,
    red: spec.initial.red,
    blue: spec.initial.blue,
    gate: spec.initial.gate,
    shield: spec.initial.shield,
    latched: Boolean(spec.initial.latched),
    rewardClaimed: false,
  };
}

export function applyPrismFoundryAction(state, spec, actionId) {
  const next = { ...state };
  if (actionId === 'rotate-red') {
    next.red = (state.red + 1) % 3;
    return { ok: true, rewardReceipt: null, state: next };
  }
  if (actionId === 'rotate-blue') {
    next.blue = (state.blue + 1) % 3;
    return { ok: true, rewardReceipt: null, state: next };
  }
  if (actionId === 'rotate-gate') {
    next.gate = (state.gate + 1) % 3;
    return { ok: true, rewardReceipt: null, state: next };
  }
  if (actionId === 'rotate-shield') {
    next.shield = (state.shield + 1) % 3;
    return { ok: true, rewardReceipt: null, state: next };
  }
  if (actionId === 'test') {
    const diagnostics = {
      redReceiver: state.red === 1 && state.gate === 2,
      blueReceiver: state.blue === 2 && state.gate === 2,
      shielded: state.shield === 1,
      overload: state.gate === 1 && state.red === 2 && state.blue === 1,
    };
    const solved = diagnostics.redReceiver && diagnostics.blueReceiver && diagnostics.shielded && !diagnostics.overload;
    let rewardReceipt = null;
    if (solved) {
      next.latched = true;
      if (!state.rewardClaimed && spec.reward) {
        next.rewardClaimed = true;
        rewardReceipt = { id: spec.reward.id, xp: spec.reward.xp };
      }
    }
    return { ok: true, solved, diagnostics, rewardReceipt, state: next };
  }
  return { ok: false, reason: `unknown prism-foundry action ${actionId}`, state };
}

// --- 3. BLACKWATER TIDE STATION ---

export function createTideStationState(spec) {
  return {
    id: spec.id,
    near: spec.initial.near,
    middle: spec.initial.middle,
    far: spec.initial.far,
    chart: Boolean(spec.initial.chart),
    rewardClaimed: false,
  };
}

export function applyTideStationAction(state, spec, actionId) {
  const next = { ...state };
  if (actionId === 'set-near') {
    next.near = (state.near + 1) % 3;
    return { ok: true, rewardReceipt: null, state: next };
  }
  if (actionId === 'set-middle') {
    next.middle = (state.middle + 1) % 3;
    return { ok: true, rewardReceipt: null, state: next };
  }
  if (actionId === 'set-far') {
    next.far = (state.far + 1) % 3;
    return { ok: true, rewardReceipt: null, state: next };
  }
  if (actionId === 'survey') {
    const mismatches = [];
    if (state.near !== 2) mismatches.push('near');
    if (state.middle !== 1) mismatches.push('middle');
    if (state.far !== 2) mismatches.push('far');
    if (mismatches.length === 0) {
      next.chart = true;
      let rewardReceipt = null;
      if (!state.rewardClaimed && spec.reward) {
        next.rewardClaimed = true;
        rewardReceipt = { id: spec.reward.id, xp: spec.reward.xp };
      }
      return { ok: true, confirmed: true, mismatches: [], rewardReceipt, state: next };
    }
    return { ok: true, confirmed: false, mismatches, rewardReceipt: null, state: next };
  }
  return { ok: false, reason: `unknown tide-station action ${actionId}`, state };
}

// --- 4. MEMORY VAULT CONTRADICTORY ARCHIVE ---

const ARCHIVE_SOLUTION = [2, 0, 3, 1];
const ARCHIVE_LABELS = ['succession source', 'sun discovery source', 'sundering source', 'seal source'];

export function createContradictoryArchiveState(spec) {
  return {
    id: spec.id,
    drawers: [spec.initial[0], spec.initial[1], spec.initial[2], spec.initial[3]],
    verified: Boolean(spec.initial[4]),
  };
}

export function applyContradictoryArchiveAction(state, action) {
  if (action?.type === 'cycle') {
    const idx = action.drawerIndex;
    if (!Number.isSafeInteger(idx) || idx < 0 || idx > 3) {
      return { ok: false, reason: 'drawerIndex must be 0-3', state };
    }
    const drawers = [...state.drawers];
    drawers[idx] = (drawers[idx] + 1) % 4;
    return { ok: true, state: { ...state, drawers } };
  }
  if (action?.type === 'compare') {
    const inconsistencies = [];
    for (let i = 0; i < 4; i += 1) {
      if (state.drawers[i] !== ARCHIVE_SOLUTION[i]) {
        inconsistencies.push(`${ARCHIVE_LABELS[i]} contradicts physical archive evidence.`);
      }
    }
    if (inconsistencies.length === 0) {
      return {
        ok: true,
        authenticated: true,
        inconsistencies: [],
        state: { ...state, verified: true },
      };
    }
    return { ok: true, authenticated: false, inconsistencies, state };
  }
  return { ok: false, reason: `unknown archive action ${action?.type}`, state };
}

// --- 5. HOLLOW SUN ECLIPSE CONTROL ---

const ECLIPSE_CAPACITY = 6;

export function createEclipseControlState(spec) {
  return {
    id: spec.id,
    cooling: spec.initial[0],
    isolation: spec.initial[1],
    service: spec.initial[2],
    isolationTested: Boolean(spec.initial[3]),
    serviceTested: Boolean(spec.initial[4]),
  };
}

export function applyEclipseControlAction(state, action) {
  const next = { ...state };
  if (action?.type === 'adjust') {
    const { load, delta } = action;
    if (!['cooling', 'isolation', 'service'].includes(load) || (delta !== 1 && delta !== -1)) {
      return { ok: false, reason: 'invalid load adjustment', state };
    }
    const nextVal = state[load] + delta;
    if (nextVal < 0 || nextVal > 3) {
      return { ok: false, reason: `${load} out of 0-3 bounds`, state };
    }
    next[load] = nextVal;
    const total = next.cooling + next.isolation + next.service;
    if (total > ECLIPSE_CAPACITY) {
      return { ok: false, reason: `total load ${total} exceeds 6-unit eclipse capacity`, state };
    }
    return { ok: true, totalLoad: total, state: next };
  }
  if (action?.type === 'test-isolation') {
    if (state.cooling < 2 || state.isolation < 2) {
      return { ok: false, reason: 'isolation dry-run requires cooling>=2 and isolation>=2', state };
    }
    next.isolationTested = true;
    return { ok: true, receipt: 'eclipse-isolation-verified', state: next };
  }
  if (action?.type === 'test-service') {
    if (state.cooling < 2 || state.service < 3 || state.isolation > 1) {
      return { ok: false, reason: 'service test requires cooling>=2, service>=3, isolation<=1', state };
    }
    next.serviceTested = true;
    return { ok: true, receipt: 'eclipse-service-verified', state: next };
  }
  return { ok: false, reason: `unknown eclipse action ${action?.type}`, state };
}

// --- 6. ROOTS OF NIGHT GRAFT JUNCTION ---

const GRAFT_SOLUTION = [1, 2, 1, 0]; // nursery=circulation, invasive=diversion, return=circulation, reserve=shut
const GRAFT_CHANNELS = ['nursery', 'invasive', 'return', 'reserve'];

export function createGraftJunctionState(spec) {
  return {
    id: spec.id,
    channels: [spec.initial[0], spec.initial[1], spec.initial[2], spec.initial[3]],
    safeGraft: Boolean(spec.initial[4]),
  };
}

export function applyGraftJunctionAction(state, action) {
  if (action?.type === 'cycle') {
    const idx = GRAFT_CHANNELS.indexOf(action.channel);
    if (idx === -1) return { ok: false, reason: `unknown graft channel ${action.channel}`, state };
    const channels = [...state.channels];
    channels[idx] = (channels[idx] + 1) % 3;
    return { ok: true, state: { ...state, channels } };
  }
  if (action?.type === 'inspect') {
    const issues = [];
    if (state.channels[0] !== GRAFT_SOLUTION[0]) issues.push('Native nursery requires circulation (1).');
    if (state.channels[1] !== GRAFT_SOLUTION[1]) issues.push('Invasive stream must divert to sealed quarantine (2).');
    if (state.channels[2] !== GRAFT_SOLUTION[2]) issues.push('Return valve must maintain circulation (1).');
    if (state.channels[3] !== GRAFT_SOLUTION[3]) issues.push('Reserve valve must remain shut (0).');
    if (issues.length === 0) {
      return { ok: true, safe: true, issues: [], state: { ...state, safeGraft: true } };
    }
    return { ok: true, safe: false, issues, state };
  }
  return { ok: false, reason: `unknown graft action ${action?.type}`, state };
}
