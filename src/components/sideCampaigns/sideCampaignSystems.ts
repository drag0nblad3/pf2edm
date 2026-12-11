/**
 * Pure, DOM-free domain engines for the extended standalone side-campaign UI layers:
 * - Frontier multi-stop shortest-day expedition planner (Dijkstra over road edges)
 * - Tournament sponsor mutual-exclusivity & round-cadence helper
 * - World Beneath Three Cisterns exact state machine (from three-cisterns.plan.json)
 */

export interface FrontierRoadEdge {
  from: string;
  to: string;
  days: number;
}

export interface FrontierRouteLeg {
  from: string;
  to: string;
  path: string[];
  days: number;
}

export interface FrontierExpeditionPlan {
  stops: string[];
  legs: FrontierRouteLeg[];
  totalDays: number;
  settlementWeeksElapsed: number;
  estimatedRations: number;
  reachable: boolean;
}

/**
 * Shortest-day path between two Frontier sites using Dijkstra's algorithm.
 */
export function findShortestFrontierLeg(
  startId: string,
  endId: string,
  edges: readonly FrontierRoadEdge[]
): FrontierRouteLeg {
  if (startId === endId) {
    return { from: startId, to: endId, path: [startId], days: 0 };
  }
  const adj = new Map<string, Array<{ to: string; days: number }>>();
  for (const e of edges) {
    const a = adj.get(e.from) ?? [];
    a.push({ to: e.to, days: e.days });
    adj.set(e.from, a);
    const b = adj.get(e.to) ?? [];
    b.push({ to: e.from, days: e.days });
    adj.set(e.to, b);
  }

  const dist = new Map<string, number>([[startId, 0]]);
  const prev = new Map<string, string>();
  const unvisited = new Set<string>(adj.keys());
  unvisited.add(startId);

  while (unvisited.size > 0) {
    let best: string | null = null;
    let bestDist = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < bestDist) {
        bestDist = d;
        best = id;
      }
    }
    if (!best || bestDist === Infinity) break;
    unvisited.delete(best);
    if (best === endId) break;

    for (const edge of adj.get(best) ?? []) {
      const alt = bestDist + edge.days;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, best);
      }
    }
  }

  const finalDays = dist.get(endId) ?? Infinity;
  if (!Number.isFinite(finalDays)) {
    return { from: startId, to: endId, path: [], days: Infinity };
  }

  const path: string[] = [];
  let cur: string | undefined = endId;
  while (cur) {
    path.push(cur);
    cur = prev.get(cur);
  }
  path.reverse();
  return { from: startId, to: endId, path, days: finalDays };
}

/**
 * Plans a multi-stop overland expedition starting at Fort Wayfarer (and optionally returning).
 */
export function planFrontierExpedition(
  waypoints: readonly string[],
  edges: readonly FrontierRoadEdge[],
  includeReturnToFort = true
): FrontierExpeditionPlan {
  const baseStops = waypoints.length > 0 && waypoints[0] === 'fort-wayfarer'
    ? [...waypoints]
    : ['fort-wayfarer', ...waypoints];
  const stops =
    includeReturnToFort && baseStops.length > 1 && baseStops[baseStops.length - 1] !== 'fort-wayfarer'
      ? [...baseStops, 'fort-wayfarer']
      : baseStops;

  const legs: FrontierRouteLeg[] = [];
  let totalDays = 0;
  let reachable = true;

  for (let i = 0; i < stops.length - 1; i++) {
    const leg = findShortestFrontierLeg(stops[i], stops[i + 1], edges);
    legs.push(leg);
    if (!Number.isFinite(leg.days)) {
      reachable = false;
    } else {
      totalDays += leg.days;
    }
  }

  // Add 1 day on-site per non-home waypoint for exploration/operations
  const nonHomeWaypoints = Math.max(0, baseStops.length - 1);
  const expeditionDays = reachable ? totalDays + nonHomeWaypoints : 0;

  return {
    stops,
    legs,
    totalDays: expeditionDays,
    settlementWeeksElapsed: expeditionDays > 0 ? Math.max(1, Math.ceil(expeditionDays / 7)) : 0,
    estimatedRations: expeditionDays * 4,
    reachable,
  };
}

/* ========================================================================== */
/* Tournament Sponsor Mutual Exclusivity & Arena Cadence Helpers              */
/* ========================================================================== */

export interface SponsorRuleInput {
  sponsorId: string;
  incompatibleWith: readonly string[];
}

/**
 * Toggles a sponsor contract while automatically removing any mutually exclusive sponsor.
 */
export function toggleTournamentSponsor(
  currentIds: readonly string[],
  targetId: string,
  allSponsors: readonly SponsorRuleInput[]
): string[] {
  if (currentIds.includes(targetId)) {
    return currentIds.filter((id) => id !== targetId);
  }
  const target = allSponsors.find((s) => s.sponsorId === targetId);
  const blocked = new Set(target?.incompatibleWith ?? []);
  for (const s of allSponsors) {
    if (s.incompatibleWith.includes(targetId)) blocked.add(s.sponsorId);
  }
  return [...currentIds.filter((id) => !blocked.has(id)), targetId];
}

export function isArenaTwistActiveOnRound(round: number, cadenceRounds: number): boolean {
  if (cadenceRounds <= 1) return true;
  return round % cadenceRounds === 0;
}

/* ========================================================================== */
/* World Beneath — Three Cisterns Exact Water Mechanism Engine                */
/* ========================================================================== */

export type CisternActionId = 'transfer' | 'spill' | 'return' | 'drain' | 'recover';

export interface CisternState {
  upper: number;
  middle: number;
  lower: number;
  sump: number;
  latched: boolean;
  steps: number;
}

export const CISTERN_CAPACITY = { upper: 6, middle: 4, lower: 4, sump: 3 } as const;

export const INITIAL_CISTERN_STATE: CisternState = {
  upper: 5,
  middle: 0,
  lower: 4,
  sump: 0,
  latched: false,
  steps: 0,
};

const CISTERN_FLOWS: Record<CisternActionId, { from: keyof typeof CISTERN_CAPACITY; to: keyof typeof CISTERN_CAPACITY }> = {
  transfer: { from: 'upper', to: 'middle' },
  spill: { from: 'middle', to: 'lower' },
  return: { from: 'lower', to: 'upper' },
  drain: { from: 'lower', to: 'sump' },
  recover: { from: 'sump', to: 'upper' },
};

export function stepThreeCisterns(state: CisternState, action: CisternActionId): CisternState {
  const { from, to } = CISTERN_FLOWS[action];
  if (state[from] < 1 || state[to] >= CISTERN_CAPACITY[to]) {
    return state;
  }
  const next: CisternState = {
    ...state,
    [from]: state[from] - 1,
    [to]: state[to] + 1,
    steps: state.steps + 1,
  };
  const aligned = next.upper >= 3 && next.middle === 3 && next.lower <= 1;
  next.latched = state.latched || aligned;
  return next;
}
