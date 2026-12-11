/**
 * Fightin' 'Round the World — 10-Stop Season Bracket & Standings Engine,
 * Off-Screen Paddock Drama Resolver, and Venue Arena Twist Cadence.
 *
 * Pure deterministic ESM module. Zero invented PF2e combat modifiers.
 */

export function createWorldTourStandingsState(rivalsSpec, playerTeamName = 'Player Squad') {
  const teams = {
    player: {
      teamId: 'player',
      name: playerTeamName,
      points: 0,
      wins: 0,
      losses: 0,
      regionalTitles: 0,
      isPlayer: true,
    },
  };

  for (const r of rivalsSpec) {
    teams[r.id] = {
      teamId: r.id,
      name: r.name,
      points: 0,
      wins: 0,
      losses: 0,
      regionalTitles: 0,
      isPlayer: false,
    };
  }

  return {
    teams,
    completedRegionIds: [],
    stopResults: [],
    dramaFeed: [],
  };
}

function deterministicHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function simulateRegionalStopStandings(state, regionSpec, playerPlacement, dramaData) {
  const scoring = dramaData.scoringTable;
  if (!(playerPlacement in scoring)) {
    return { ok: false, error: `Invalid player placement: ${playerPlacement}`, state };
  }
  if (state.completedRegionIds.includes(regionSpec.id)) {
    const existing = state.stopResults.find((r) => r.regionId === regionSpec.id);
    return { ok: true, idempotent: true, stopResult: existing, state };
  }

  const nextTeams = {};
  for (const [id, entry] of Object.entries(state.teams)) {
    nextTeams[id] = { ...entry };
  }

  // Apply player placement
  nextTeams.player.points += scoring[playerPlacement];
  if (playerPlacement === 'champion') {
    nextTeams.player.wins += 3;
    nextTeams.player.regionalTitles += 1;
  } else if (playerPlacement === 'runner-up') {
    nextTeams.player.wins += 2;
    nextTeams.player.losses += 1;
  } else if (playerPlacement === 'semifinalist') {
    nextTeams.player.wins += 1;
    nextTeams.player.losses += 1;
  } else {
    nextTeams.player.losses += 2;
  }

  // Gather active paddock drama for this stop
  const stopDrama = dramaData.paddockDrama.filter((d) => d.regionId === regionSpec.id);
  const dramaBonusByTeam = new Map();
  for (const d of stopDrama) {
    dramaBonusByTeam.set(
      d.featuredWinnerId,
      (dramaBonusByTeam.get(d.featuredWinnerId) || 0) + (d.winnerBonusPoints || 0),
    );
  }

  // Deterministically rank featured rival teams for off-screen results
  const field = (regionSpec.featuredTeamIds || []).filter((id) => nextTeams[id]);
  const orderedRivals = [...field].sort((a, b) => {
    const bonusDiff = (dramaBonusByTeam.get(b) || 0) - (dramaBonusByTeam.get(a) || 0);
    if (bonusDiff !== 0) return bonusDiff;
    const scoreA = deterministicHash(`${regionSpec.id}:${a}`) % 100;
    const scoreB = deterministicHash(`${regionSpec.id}:${b}`) % 100;
    return scoreB - scoreA;
  });

  const remainingSlots = playerPlacement === 'champion'
    ? ['runner-up', 'semifinalist', 'semifinalist']
    : playerPlacement === 'runner-up'
      ? ['champion', 'semifinalist', 'semifinalist']
      : playerPlacement === 'semifinalist'
        ? ['champion', 'runner-up', 'semifinalist']
        : ['champion', 'runner-up', 'semifinalist', 'semifinalist'];

  const placements = [{ teamId: 'player', placement: playerPlacement }];

  orderedRivals.forEach((rivalId, idx) => {
    const slot = remainingSlots[idx] || 'participant';
    const team = nextTeams[rivalId];
    team.points += scoring[slot] + (dramaBonusByTeam.get(rivalId) || 0);
    if (slot === 'champion') {
      team.wins += 3;
      team.regionalTitles += 1;
    } else if (slot === 'runner-up') {
      team.wins += 2;
      team.losses += 1;
    } else if (slot === 'semifinalist') {
      team.wins += 1;
      team.losses += 1;
    } else {
      team.losses += 2;
    }
    placements.push({ teamId: rivalId, placement: slot });
  });

  const stopResult = {
    regionId: regionSpec.id,
    title: regionSpec.title,
    placements,
    dramaHeadlines: stopDrama.map((d) => d.headline),
  };

  return {
    ok: true,
    idempotent: false,
    stopResult,
    state: {
      teams: nextTeams,
      completedRegionIds: [...state.completedRegionIds, regionSpec.id],
      stopResults: [...state.stopResults, stopResult],
      dramaFeed: [...state.dramaFeed, ...stopDrama],
    },
  };
}

export function getRankedStandings(state) {
  return Object.values(state.teams)
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.regionalTitles !== a.regionalTitles) return b.regionalTitles - a.regionalTitles;
      if (b.wins !== a.wins) return b.wins - a.wins;
      return a.teamId.localeCompare(b.teamId);
    })
    .map((entry, idx) => ({ seed: idx + 1, ...entry }));
}

export function getVenueArenaTwist(regionId, roundNumber, dramaData) {
  const twist = dramaData.venueArenaTwists.find((t) => t.regionId === regionId);
  if (!twist) {
    return { ok: false, error: `Unknown venue arena twist: ${regionId}` };
  }
  const round = Math.max(1, Number(roundNumber) || 1);
  const shiftActive = round % twist.cadenceRounds === 0;
  return {
    ok: true,
    regionId: twist.regionId,
    twistName: twist.twistName,
    round,
    shiftActive,
    pf2eTerrainRule: twist.pf2eTerrainRule,
    tacticalCue: twist.tacticalCue,
  };
}
