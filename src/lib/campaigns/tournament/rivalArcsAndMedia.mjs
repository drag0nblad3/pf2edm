/**
 * Fightin' 'Round the World — Rival Story Arcs, Post-Bout Press Conferences,
 * Format Corner-Coach Briefings, and Regional Trophy Chronicle.
 *
 * Pure deterministic ESM module composing cleanly with scoutingAndSponsors.mjs state.
 * Zero invented PF2e combat modifiers.
 */

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createTourMediaState(base = {}) {
  return {
    crowdHype: clamp(base.crowdHype ?? 20, 0, 100),
    sponsorGoodwill: base.sponsorGoodwill ?? 0,
    rivalHeat: { ...(base.rivalHeat || {}) },
    unlockedRivalBeats: [...(base.unlockedRivalBeats || [])],
    completedPressRegions: [...(base.completedPressRegions || [])],
    preparedFormats: [...(base.preparedFormats || [])],
    regionalTrophies: [...(base.regionalTrophies || [])],
    broadsheetArchive: [...(base.broadsheetArchive || [])],
  };
}

export function resolveRivalArcBeat(state, rivalId, playerLevel, rivalryTier, mediaData) {
  const arc = mediaData.rivalArcs.find((a) => a.rivalId === rivalId);
  if (!arc) {
    return { ok: false, error: `Unknown rival arc: ${rivalId}`, state };
  }

  let beatKey = 'first-meeting';
  if (rivalryTier === 'legendary' && playerLevel >= arc.beats['championship-respect'].minLevel) {
    beatKey = 'championship-respect';
  } else if (
    (rivalryTier === 'heated' || rivalryTier === 'legendary')
    && playerLevel >= arc.beats['heated-grudge'].minLevel
  ) {
    beatKey = 'heated-grudge';
  } else if (playerLevel >= arc.beats['mid-tour-evolution'].minLevel) {
    beatKey = 'mid-tour-evolution';
  }

  const beatId = `${rivalId}:${beatKey}`;
  const beat = arc.beats[beatKey];
  if (state.unlockedRivalBeats.includes(beatId)) {
    return {
      ok: true,
      idempotent: true,
      beatId,
      beatKey,
      captainMemberId: arc.captainMemberId,
      ...beat,
      state,
    };
  }

  return {
    ok: true,
    idempotent: false,
    beatId,
    beatKey,
    captainMemberId: arc.captainMemberId,
    ...beat,
    state: {
      ...state,
      unlockedRivalBeats: [...state.unlockedRivalBeats, beatId],
    },
  };
}

export function resolvePressConference(state, regionId, stanceId, targetRivalId, mediaData) {
  const conference = mediaData.regionalPressConferences.find((c) => c.regionId === regionId);
  if (!conference) {
    return { ok: false, error: `Unknown press conference region: ${regionId}`, state };
  }
  const stance = mediaData.pressStances.find((s) => s.id === stanceId);
  if (!stance) {
    return { ok: false, error: `Unknown press stance: ${stanceId}`, state };
  }

  if (state.completedPressRegions.includes(regionId)) {
    const existing = state.broadsheetArchive.find((b) => b.regionId === regionId);
    return {
      ok: true,
      idempotent: true,
      headline: existing?.headline || conference.headlines[stanceId],
      broadsheet: conference.broadsheet,
      state,
    };
  }

  const nextHype = clamp(state.crowdHype + stance.crowdHypeDelta, 0, 100);
  const nextGoodwill = state.sponsorGoodwill + stance.sponsorGoodwillDelta;
  const nextRivalHeat = { ...state.rivalHeat };
  if (targetRivalId && stance.calloutHeatDelta > 0) {
    nextRivalHeat[targetRivalId] = (nextRivalHeat[targetRivalId] || 0) + stance.calloutHeatDelta;
  }

  const headline = conference.headlines[stanceId];
  return {
    ok: true,
    idempotent: false,
    broadsheet: conference.broadsheet,
    headline,
    crowdHypeDelta: nextHype - state.crowdHype,
    sponsorGoodwillDelta: stance.sponsorGoodwillDelta,
    state: {
      ...state,
      crowdHype: nextHype,
      sponsorGoodwill: nextGoodwill,
      rivalHeat: nextRivalHeat,
      completedPressRegions: [...state.completedPressRegions, regionId],
      broadsheetArchive: [
        ...state.broadsheetArchive,
        {
          regionId,
          broadsheet: conference.broadsheet,
          stanceId,
          targetRivalId: targetRivalId || null,
          headline,
        },
      ],
    },
  };
}

export function prepareFormatBriefing(state, formatId, mediaData) {
  const briefing = mediaData.formatCornerBriefings.find((b) => b.formatId === formatId);
  if (!briefing) {
    return { ok: false, error: `Unknown format briefing: ${formatId}`, state };
  }
  const alreadyPrepared = state.preparedFormats.includes(formatId);
  return {
    ok: true,
    idempotent: alreadyPrepared,
    briefing,
    state: alreadyPrepared
      ? state
      : { ...state, preparedFormats: [...state.preparedFormats, formatId] },
  };
}

export function awardRegionalTrophy(state, regionId, placement, mediaData) {
  if (placement !== 'champion' && placement !== 'podium') {
    return { ok: false, error: `Unsupported placement: ${placement}`, state };
  }
  const trophy = mediaData.regionalTrophies.find((t) => t.regionId === regionId);
  if (!trophy) {
    return { ok: false, error: `Unknown trophy region: ${regionId}`, state };
  }
  const existing = state.regionalTrophies.find((t) => t.regionId === regionId);
  if (existing) {
    return { ok: true, idempotent: true, award: existing, state };
  }

  const award = {
    regionId,
    trophyName: trophy.trophyName,
    placement,
    moment: placement === 'champion' ? trophy.championMoment : trophy.podiumMoment,
  };
  const hypeBoost = placement === 'champion' ? 12 : 6;
  return {
    ok: true,
    idempotent: false,
    award,
    state: {
      ...state,
      crowdHype: clamp(state.crowdHype + hypeBoost, 0, 100),
      regionalTrophies: [...state.regionalTrophies, award],
    },
  };
}

export function buildCareerMediaDigest(state) {
  const championships = state.regionalTrophies.filter((t) => t.placement === 'champion').length;
  const podiums = state.regionalTrophies.length;
  return {
    crowdHype: state.crowdHype,
    sponsorGoodwill: state.sponsorGoodwill,
    championships,
    podiums,
    rivalBeatsUnlocked: state.unlockedRivalBeats.length,
    formatsStudied: state.preparedFormats.length,
    pressHeadlines: state.broadsheetArchive.map((b) => `${b.broadsheet}: ${b.headline}`),
  };
}
