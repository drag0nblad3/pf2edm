// Isolated The World Beneath delve systems:
// 1) Executable finite-state puzzle machines driven directly by authored plan JSONs:
//    - Three Cisterns (Nar-Voth water alignment & persistent tunnel flooding)
//    - Procession of Kings (Ossuary heraldic succession & one-time ward)
//    - Iron Exchange Freight & Lift (Sekamina rail switch, repair lots & Ninth Station)
// 2) Darklands 8-faction web (-3..+3 bounded standing & cross-faction ripples)
// 3) Wayfinder clue-chain deduction tracker (non-spoiler synthesis across Nar-Voth/Sekamina/Orv)
// Pure, deterministic, idempotent, zero Starstone leakage.

// --- 1. THREE CISTERNS PUZZLE MACHINE ---

export function createThreeCisternsState(spec) {
  return {
    id: spec.id,
    upper: spec.initial.upper,
    middle: spec.initial.middle,
    lower: spec.initial.lower,
    sump: spec.initial.sump,
    latched: Boolean(spec.initial.latched),
    rewardClaimed: false,
    moveCount: 0,
  };
}

export function getThreeCisternsTraversal(state, spec) {
  const sumpMaxPreferred = spec?.preferred?.sumpMax ?? 2;
  return {
    lowerDoorLatched: state.latched,
    maintenanceTunnelFlooded: state.sump >= 3,
    reservoirPassageFlooded: state.lower > 1,
    preferredDrySolution: state.latched && state.sump <= sumpMaxPreferred,
  };
}

export function applyThreeCisternsAction(state, spec, actionId) {
  const action = (spec.actions ?? []).find((a) => a.id === actionId);
  if (!action) return { ok: false, reason: `unknown action ${actionId}`, state };

  const amount = action.amount ?? 1;
  const srcVal = state[action.from];
  const dstVal = state[action.to];
  const dstCap = spec.capacity[action.to];

  if (srcVal < amount) {
    return { ok: false, reason: `${action.from} is empty`, state };
  }
  if (dstVal + amount > dstCap) {
    return { ok: false, reason: `${action.to} is at capacity (${dstCap})`, state };
  }

  const next = {
    ...state,
    [action.from]: srcVal - amount,
    [action.to]: dstVal + amount,
    moveCount: state.moveCount + 1,
  };

  const aligned =
    next.upper >= spec.alignment.upperMin &&
    next.middle === spec.alignment.middleExact &&
    next.lower <= spec.alignment.lowerMax;

  let rewardReceipt = null;
  if (aligned) {
    next.latched = true;
    if (!next.rewardClaimed && spec.reward) {
      next.rewardClaimed = true;
      rewardReceipt = { id: spec.reward.id, xp: spec.reward.xp };
    }
  }

  return {
    ok: true,
    aligned,
    rewardReceipt,
    traversal: getThreeCisternsTraversal(next, spec),
    state: next,
  };
}

// --- 2. PROCESSION OF KINGS PUZZLE MACHINE ---

export function createProcessionState(spec) {
  return {
    id: spec.id,
    slots: [...spec.initial.slots],
    authenticated: Boolean(spec.initial.authenticated),
    wardTriggered: Boolean(spec.initial.wardTriggered),
    rewardGranted: Boolean(spec.initial.rewardGranted),
  };
}

function findFirstProcessionViolation(slots) {
  if (slots[0] !== 'founder') return 'Founder must occupy the first station.';
  const regentIdx = slots.indexOf('regent');
  const heirIdx = slots.indexOf('heir');
  if (regentIdx > heirIdx) return 'Regent must serve before the Heir.';
  const usurperIdx = slots.indexOf('usurper');
  if (usurperIdx !== heirIdx + 1) return 'The Usurper must follow immediately after the Heir.';
  return null;
}

export function applyProcessionAction(state, spec, action) {
  if (!action?.type) return { ok: false, reason: 'missing action type', state };

  if (action.type === 'swap') {
    const { slotA, slotB } = action;
    if (
      !Number.isSafeInteger(slotA) ||
      !Number.isSafeInteger(slotB) ||
      slotA < 0 ||
      slotA > 3 ||
      slotB < 0 ||
      slotB > 3 ||
      slotA === slotB
    ) {
      return { ok: false, reason: 'swap requires two distinct slot indices 0-3', state };
    }
    const slots = [...state.slots];
    [slots[slotA], slots[slotB]] = [slots[slotB], slots[slotA]];
    return { ok: true, state: { ...state, slots } };
  }

  if (action.type === 'submit') {
    const violation = findFirstProcessionViolation(state.slots);
    const exactMatch =
      !violation &&
      spec.solution.every((emblem, idx) => state.slots[idx] === emblem);

    if (exactMatch) {
      const rewardReceipt =
        !state.rewardGranted && spec.reward
          ? { id: spec.reward.id, xp: spec.reward.xp }
          : null;
      return {
        ok: true,
        authenticated: true,
        wardActivatedNow: false,
        violation: null,
        rewardReceipt,
        state: {
          ...state,
          authenticated: true,
          rewardGranted: state.rewardGranted || Boolean(rewardReceipt),
        },
      };
    }

    const wardActivatedNow = !state.wardTriggered;
    return {
      ok: true,
      authenticated: state.authenticated,
      wardActivatedNow,
      violation: violation ?? 'Emblem order does not match royal succession.',
      rewardReceipt: null,
      state: {
        ...state,
        wardTriggered: true,
      },
    };
  }

  return { ok: false, reason: `unknown procession action ${action.type}`, state };
}

// --- 3. IRON EXCHANGE FREIGHT & LIFT MACHINE ---

export function createFreightExchangeState(spec) {
  return {
    id: spec.id,
    position: spec.initial.position,
    junction: spec.initial.junction,
    repaired: Boolean(spec.initial.repaired),
    parts: spec.initial.parts,
    delivered: Boolean(spec.initial.delivered),
    lift: Boolean(spec.initial.lift),
    station: Boolean(spec.initial.station),
    claimedRewardIds: [],
  };
}

export function applyFreightExchangeAction(state, spec, actionId, opts = {}) {
  const rewardsById = Object.fromEntries((spec.reward ?? []).map((r) => [r.id, r]));
  const next = { ...state, claimedRewardIds: [...state.claimedRewardIds] };
  let rewardReceipt = null;

  switch (actionId) {
    case 'switch':
      next.junction = state.junction === 'dock' ? 'lift' : 'dock';
      return { ok: true, rewardReceipt: null, state: next };

    case 'repair-track':
      if (state.repaired) return { ok: false, reason: 'station track already repaired', state };
      if (state.parts < 1) return { ok: false, reason: 'no reserved repair lot available', state };
      next.repaired = true;
      next.parts = state.parts - 1;
      return { ok: true, rewardReceipt: null, state: next };

    case 'move-cart':
      if (opts.trackOccupied) {
        return { ok: false, reason: 'track occupied by unresolved tactical encounter', state };
      }
      if (state.position === 'yard') {
        next.position = state.junction;
        return { ok: true, rewardReceipt: null, state: next };
      }
      if (state.position === 'dock' || state.position === 'lift') {
        next.position = 'yard';
        return { ok: true, rewardReceipt: null, state: next };
      }
      return { ok: false, reason: 'cart must be at yard, dock, or lift', state };

    case 'move-station':
      if (opts.trackOccupied) {
        return { ok: false, reason: 'track occupied by unresolved tactical encounter', state };
      }
      if (!state.repaired) return { ok: false, reason: 'station spur is unrepaired', state };
      if (state.position === 'yard') {
        next.position = 'station';
        return { ok: true, rewardReceipt: null, state: next };
      }
      if (state.position === 'station') {
        next.position = 'yard';
        return { ok: true, rewardReceipt: null, state: next };
      }
      return { ok: false, reason: 'cart must be at yard or station to use station spur', state };

    case 'deliver':
      if (state.position !== 'lift') return { ok: false, reason: 'cart is not at lift', state };
      if (state.delivered) return { ok: false, reason: 'lift hardware already delivered', state };
      next.delivered = true;
      return { ok: true, rewardReceipt: null, state: next };

    case 'repair-lift': {
      if (!state.delivered) return { ok: false, reason: 'deliver lift equipment first', state };
      if (state.lift) return { ok: false, reason: 'freight lift already functional', state };
      if (state.parts < 1) return { ok: false, reason: 'no reserved repair lot available', state };
      next.lift = true;
      next.parts = state.parts - 1;
      const liftReward = rewardsById['iron-roads.accomplishment.freight-lift'];
      if (liftReward && !next.claimedRewardIds.includes(liftReward.id)) {
        next.claimedRewardIds.push(liftReward.id);
        rewardReceipt = { id: liftReward.id, xp: liftReward.xp };
      }
      return { ok: true, rewardReceipt, state: next };
    }

    case 'survey-station': {
      if (state.position !== 'station') {
        return { ok: false, reason: 'cart must be at station to survey Ninth Station', state };
      }
      if (state.station) return { ok: false, reason: 'Ninth Station already surveyed', state };
      next.station = true;
      const stReward = rewardsById['iron-roads.accomplishment.station-nine'];
      if (stReward && !next.claimedRewardIds.includes(stReward.id)) {
        next.claimedRewardIds.push(stReward.id);
        rewardReceipt = { id: stReward.id, xp: stReward.xp };
      }
      return { ok: true, rewardReceipt, state: next };
    }

    default:
      return { ok: false, reason: `unknown freight action ${actionId}`, state };
  }
}

// --- 4. DARKLANDS FACTION WEB & WAYFINDER CLUE-CHAIN ENGINE ---

function checkEnvelope(state, req) {
  return req && req.saveId === state.saveId && req.campaignId === state.campaignId;
}

export function getDarklandsStandingLabel(score, scaleSpec) {
  const min = scaleSpec?.min ?? -3;
  const max = scaleSpec?.max ?? 3;
  const labels = scaleSpec?.labels ?? [
    'hostile',
    'opposed',
    'wary',
    'neutral',
    'cordial',
    'allied',
    'trusted',
  ];
  const clamped = Math.max(min, Math.min(max, score));
  return labels[clamped - min] ?? 'neutral';
}

export function createDarklandsCampaignState(input) {
  if (!input?.saveId || !input?.campaignId) {
    throw new Error('invalid initial darklands campaign state');
  }
  const scale = input.factionsSpec?.standingScale ?? {
    min: -3,
    max: 3,
    labels: ['hostile', 'opposed', 'wary', 'neutral', 'cordial', 'allied', 'trusted'],
  };
  const factions = {};
  for (const f of input.factionsSpec?.factions ?? []) {
    const standing = f.initialPartyStanding ?? 0;
    factions[f.id] = {
      id: f.id,
      name: f.name,
      stratum: f.darklandsStratum ?? 'Nar-Voth',
      standing,
      label: getDarklandsStandingLabel(standing, scale),
    };
  }

  const secrets = {};
  for (const s of input.narrativeSpec?.secrets ?? []) {
    secrets[s.id] = {
      id: s.id,
      name: s.name,
      discoveredEvidence: [],
      insightLevel: 'unopened', // unopened | partial | breakthrough
    };
  }

  return {
    version: 1,
    saveId: input.saveId,
    campaignId: input.campaignId,
    standingScale: scale,
    factions,
    secrets,
    worldFlags: [],
    appliedReceiptIds: [],
    delveLog: [],
  };
}

export function resolveFactionDilemma(state, dilemmaDef, choiceId, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!dilemmaDef?.id || !req.receiptId) {
    return { ok: false, reason: 'missing dilemma or receipt identity' };
  }
  if (state.appliedReceiptIds.includes(req.receiptId)) {
    return { ok: true, idempotent: true, ripples: [], state };
  }
  const choice = (dilemmaDef.choices ?? []).find((c) => c.id === choiceId);
  if (!choice) return { ok: false, reason: `unknown dilemma choice ${choiceId}` };

  const min = state.standingScale.min;
  const max = state.standingScale.max;
  const nextFactions = { ...state.factions };
  const ripples = [];

  for (const [factionId, delta] of Object.entries(choice.factionDeltas ?? {})) {
    const f = nextFactions[factionId];
    if (!f || !Number.isSafeInteger(delta) || delta === 0) continue;
    const nextStanding = Math.max(min, Math.min(max, f.standing + delta));
    const nextLabel = getDarklandsStandingLabel(nextStanding, state.standingScale);
    nextFactions[factionId] = {
      ...f,
      standing: nextStanding,
      label: nextLabel,
    };
    ripples.push({
      factionId,
      previousStanding: f.standing,
      standing: nextStanding,
      label: nextLabel,
      delta,
    });
  }

  const nextFlags = [...state.worldFlags];
  for (const flag of choice.setWorldFlags ?? []) {
    if (!nextFlags.includes(flag)) nextFlags.push(flag);
  }
  for (const flag of choice.clearWorldFlags ?? []) {
    const idx = nextFlags.indexOf(flag);
    if (idx !== -1) nextFlags.splice(idx, 1);
  }

  return {
    ok: true,
    idempotent: false,
    ripples,
    setWorldFlags: [...(choice.setWorldFlags ?? [])],
    state: {
      ...state,
      factions: nextFactions,
      worldFlags: nextFlags,
      appliedReceiptIds: [...state.appliedReceiptIds, req.receiptId],
      delveLog: [
        ...state.delveLog,
        {
          type: 'faction-dilemma',
          dilemmaId: dilemmaDef.id,
          choiceId: choice.id,
          ripples,
        },
      ],
    },
  };
}

export function getUnlockedFactionServices(state, serviceTiersCatalog) {
  const unlocked = [];
  for (const entry of serviceTiersCatalog ?? []) {
    const faction = state.factions[entry.factionId];
    if (!faction) continue;
    const activeServices = [];
    if (faction.standing >= 1 && entry.cordial) activeServices.push({ tier: 'cordial', text: entry.cordial });
    if (faction.standing >= 2 && entry.allied) activeServices.push({ tier: 'allied', text: entry.allied });
    if (faction.standing >= 3 && entry.trusted) activeServices.push({ tier: 'trusted', text: entry.trusted });
    unlocked.push({
      factionId: entry.factionId,
      standing: faction.standing,
      label: faction.label,
      services: activeServices,
    });
  }
  return unlocked;
}

export function recordWayfinderClue(state, narrativeSpec, req) {
  if (!checkEnvelope(state, req)) {
    return { ok: false, reason: 'stale or foreign snapshot' };
  }
  if (!req.secretId || !req.evidenceText) {
    return { ok: false, reason: 'missing secretId or evidenceText' };
  }
  const secretState = state.secrets[req.secretId];
  const secretSpec = (narrativeSpec?.secrets ?? []).find((s) => s.id === req.secretId);
  if (!secretState || !secretSpec) {
    return { ok: false, reason: `unknown secret ${req.secretId}` };
  }
  if (!secretSpec.evidence.includes(req.evidenceText)) {
    return { ok: false, reason: `evidence not authored for secret ${req.secretId}` };
  }
  if (secretState.discoveredEvidence.includes(req.evidenceText)) {
    return { ok: true, idempotent: true, breakthroughNow: false, state };
  }

  const nextEvidence = [...secretState.discoveredEvidence, req.evidenceText];
  const count = nextEvidence.length;
  const nextInsight = count >= 3 ? 'breakthrough' : count >= 2 ? 'partial' : 'lead';
  const breakthroughNow =
    secretState.insightLevel !== 'breakthrough' && nextInsight === 'breakthrough';

  const nextSecret = {
    ...secretState,
    discoveredEvidence: nextEvidence,
    insightLevel: nextInsight,
  };

  return {
    ok: true,
    idempotent: false,
    insightLevel: nextInsight,
    breakthroughNow,
    payoffUnlocked: nextInsight === 'breakthrough' ? secretSpec.payoff : null,
    state: {
      ...state,
      secrets: { ...state.secrets, [req.secretId]: nextSecret },
      delveLog: [
        ...state.delveLog,
        {
          type: 'wayfinder-clue',
          secretId: req.secretId,
          evidenceText: req.evidenceText,
          locationId: req.locationId ?? null,
          insightLevel: nextInsight,
        },
      ],
    },
  };
}
