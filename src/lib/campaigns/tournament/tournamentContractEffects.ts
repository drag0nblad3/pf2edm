/**
 * Fightin' 'Round the World — Press Conference Consequences, Sponsor Breach Audits,
 * Grudge Match Bonuses, and Stop-Transition Sponsor Obligations.
 *
 * Strictly isolated standalone module (zero edits to main campaign files).
 */
import dossiersRaw from '../../../data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json';
import mediaRaw from '../../../data/campaigns/fightin-round-the-world/rival-arcs-and-media.json';
import regionsRaw from '../../../data/campaigns/fightin-round-the-world/regions.json';
import chroniclesRaw from '../../../data/campaigns/fightin-round-the-world/world-tour-chronicles.json';
import { resolvePressConference } from './rivalArcsAndMedia.mjs';
import { recordScoutingAttempt, releaseSponsorContract } from './scoutingAndSponsors.mjs';
import type { TournamentCareerState } from './tournamentCareerStore';
import {
  getMaxDowntimeSlotsForState,
  getPressEffect,
  revertFocusedDrillFromParty,
  SPONSOR_CONTRACT_RULES,
} from './tournamentCoachingAndContracts';
import { applyOutfitterItemToPc } from './tournamentOutfitterEngine';
import { CIRCUIT_OUTFITTER_CATALOG } from './tournamentPaddockData';
import { computePostBoutWear } from './tournamentMatchdayEngine';
import type { TournamentMatchSettlementReceipt } from './tournamentSettlement';

function appendLog(log: readonly string[], entry: string): readonly string[] {
  return [entry, ...log].slice(0, 18);
}

function addBreach(
  map: Readonly<Record<string, readonly string[]>>,
  regionId: string,
  sponsorId: string,
): Readonly<Record<string, readonly string[]>> {
  const existing = map[regionId] ?? [];
  if (existing.includes(sponsorId)) return map;
  return { ...map, [regionId]: [...existing, sponsorId] };
}

/**
 * Resolve the active stop's Post-Bout Press Conference with real mechanical effects
 * and Sponsor Contract restriction checks (Coach Sola reduces slot cost to 0).
 */
export function resolveActivePressConference(
  state: TournamentCareerState,
  stanceId: string,
  targetRivalId?: string,
): {
  ok: boolean;
  reason?: string;
  headline?: string;
  broadsheet?: string;
  breachedSponsors?: string[];
  state: TournamentCareerState;
} {
  const stopBouts = state.settledMatches.filter((m) => m.regionId === state.activeRegionId).length;
  if (stopBouts < 1) {
    return {
      ok: false,
      reason: 'Fight at least 1 bout at this stop before holding the regional press conference.',
      state,
    };
  }
  if (state.mediaState.completedPressRegions.includes(state.activeRegionId)) {
    return { ok: false, reason: 'Regional press conference already completed for this stop.', state };
  }
  const slotCost = state.paddockState.activeCoachId === 'coach-sola' ? 0 : 1;
  if (state.paddockState.downtimeSlotsRemaining < slotCost) {
    return { ok: false, reason: 'Needs 1 Downtime Slot to hold the press conference.', state };
  }

  const res = resolvePressConference(
    state.mediaState,
    state.activeRegionId,
    stanceId,
    targetRivalId || null,
    mediaRaw,
  );
  if (!res.ok) return { ok: false, reason: res.error, state };

  const effect = getPressEffect(stanceId);
  const solaExtraHype =
    state.paddockState.activeCoachId === 'coach-sola' &&
    (stanceId === 'crowd-showman' || stanceId === 'bold-callout')
      ? 1
      : 0;
  const baseHypeBump = stanceId === 'crowd-showman' ? 2 : (res.crowdHypeDelta ?? 0) >= 8 ? 1 : 0;

  let nextMeta = {
    ...state.metaState,
    crowdHype: Math.max(-2, Math.min(5, state.metaState.crowdHype + baseHypeBump + solaExtraHype)),
  };
  let nextParty = state.party;
  let nextReceiptIds = [...state.appliedReceiptIds];
  let nextBreaches = state.paddockState.breachedSponsorIdsByRegion;
  const breachedSponsors: string[] = [];

  // Check Sponsor forbidden press stance clauses
  for (const sponsorId of state.metaState.activeSponsorIds) {
    const rule = SPONSOR_CONTRACT_RULES[sponsorId];
    if (rule?.forbiddenPressStance === stanceId) {
      nextBreaches = addBreach(nextBreaches, state.activeRegionId, sponsorId);
      breachedSponsors.push(sponsorId);
    }
  }

  // Apply concrete press stance effects
  let grudgeTarget = state.paddockState.grudgeTargetRivalId;
  let nextScoutBonus = state.paddockState.nextScoutBonus;
  let pressDiscount = state.paddockState.activePressDiscountPct;

  if (stanceId === 'bold-callout' && targetRivalId && nextMeta.rivals[targetRivalId]) {
    const r = nextMeta.rivals[targetRivalId];
    nextMeta = {
      ...nextMeta,
      rivals: {
        ...nextMeta.rivals,
        [targetRivalId]: { ...r, rivalryHeat: Math.min(10, r.rivalryHeat + 3) },
      },
    };
    grudgeTarget = targetRivalId;
  }

  if (effect?.grantCaptainHeroPoint && nextParty.length > 0) {
    nextParty = nextParty.map((pc, idx) =>
      idx === 0 ? { ...pc, heroPoints: Math.min(3, (pc.heroPoints ?? 1) + 1) } : pc,
    );
  }

  if (effect?.outfitterDiscountPct) {
    pressDiscount = Math.max(pressDiscount, effect.outfitterDiscountPct);
  }

  if (effect?.nextScoutBonus) {
    nextScoutBonus = Math.max(nextScoutBonus, effect.nextScoutBonus);
  }

  if (effect?.autoRevealFeaturedFact) {
    const region = regionsRaw.find((r) => r.id === state.activeRegionId);
    const featuredId = region?.featuredTeamIds?.[0];
    if (featuredId) {
      const dossier = dossiersRaw.rivalDossiers.find((d) => d.rivalId === featuredId);
      const receiptId = `press-tape:${state.activeRegionId}:${featuredId}`;
      const scoutRes = recordScoutingAttempt(nextMeta, dossier, {
        saveId: state.saveId,
        campaignId: state.campaignId,
        receiptId,
        rivalId: featuredId,
        degree: 'success',
        skillUsed: 'film-breakdown',
      });
      if (scoutRes.ok) {
        nextMeta = scoutRes.state;
        if (!nextReceiptIds.includes(receiptId)) nextReceiptIds.push(receiptId);
      }
    }
  }

  const nextIntegrity = Math.max(
    -10,
    Math.min(10, state.paddockState.leagueIntegrity + (effect?.integrityDelta ?? 0)),
  );
  const breachNote =
    breachedSponsors.length > 0
      ? ` Sponsor breach triggered (${breachedSponsors.join(', ')}).`
      : '';

  return {
    ok: true,
    headline: res.headline,
    broadsheet: res.broadsheet,
    breachedSponsors,
    state: {
      ...state,
      party: nextParty,
      mediaState: res.state,
      metaState: nextMeta,
      appliedReceiptIds: nextReceiptIds,
      paddockState: {
        ...state.paddockState,
        downtimeSlotsRemaining: state.paddockState.downtimeSlotsRemaining - slotCost,
        leagueIntegrity: nextIntegrity,
        activePressDiscountPct: pressDiscount,
        nextScoutBonus,
        grudgeTargetRivalId: grudgeTarget,
        breachedSponsorIdsByRegion: nextBreaches,
        recentLog: appendLog(
          state.paddockState.recentLog,
          `${res.broadsheet}: "${res.headline}".${breachNote}`,
        ),
      },
      updatedAtIso: new Date().toISOString(),
    },
  };
}

/**
 * Enforces sponsor integrity floors after story choices (e.g., People's Champion Fund
 * terminates immediately if League Integrity drops below 0).
 */
export function enforceSponsorIntegrityFloors(
  state: TournamentCareerState,
): { state: TournamentCareerState; terminatedIds: string[] } {
  let nextMeta = state.metaState;
  const terminatedIds: string[] = [];

  for (const sponsorId of [...nextMeta.activeSponsorIds]) {
    const rule = SPONSOR_CONTRACT_RULES[sponsorId];
    if (rule?.minIntegrity !== undefined && state.paddockState.leagueIntegrity < rule.minIntegrity) {
      const rel = releaseSponsorContract(nextMeta, {
        saveId: state.saveId,
        campaignId: state.campaignId,
        sponsorId,
      });
      if (rel.ok) {
        nextMeta = {
          ...rel.state,
          crowdHype: Math.max(-2, rel.state.crowdHype - 1),
        };
        terminatedIds.push(sponsorId);
      }
    }
  }

  if (terminatedIds.length === 0) return { state, terminatedIds };

  return {
    terminatedIds,
    state: {
      ...state,
      metaState: nextMeta,
      paddockState: {
        ...state.paddockState,
        recentLog: appendLog(
          state.paddockState.recentLog,
          `Contract terminated due to Integrity breach: ${terminatedIds.join(', ')} (-1 Crowd Hype).`,
        ),
      },
    },
  };
}

/**
 * Applies post-bout contract effects on settlement:
 * - Reverts temporary Focused Training Drill deltas cleanly
 * - Checks Ironmark Armories withdrawal breach
 * - Credits Gilded Exchange +15% appearance bonus and Bold Callout Grudge Match bonus
 * - Credits People's Champion Fund +1 extra Crowd Hype on clean wins
 */
export function applyBoutSettlementContractEffects(
  state: TournamentCareerState,
  receipt: TournamentMatchSettlementReceipt,
  baseCreditedCp: number,
): { state: TournamentCareerState; bonusCp: number } {
  const revertedParty = revertFocusedDrillFromParty(
    state.party,
    state.paddockState.activeTrainingDrill,
  );
  let bonusCp = 0;
  let nextMeta = state.metaState;
  let nextBreaches = state.paddockState.breachedSponsorIdsByRegion;
  let nextGrudge = state.paddockState.grudgeTargetRivalId;
  const notes: string[] = [];

  // 1. Ironmark Armories: Tactical Withdrawal breaches contract for the stop
  if (
    receipt.outcome === 'withdrawal' &&
    nextMeta.activeSponsorIds.includes('ironmark-armories')
  ) {
    nextBreaches = addBreach(nextBreaches, receipt.regionId, 'ironmark-armories');
    nextMeta = { ...nextMeta, crowdHype: Math.max(-2, nextMeta.crowdHype - 1) };
    notes.push('Ironmark Armories breached by tactical withdrawal (-1 Crowd Hype).');
  }

  // 2. Gilded Exchange: +15% appearance purse bonus
  if (nextMeta.activeSponsorIds.includes('gilded-exchange') && baseCreditedCp > 0) {
    const gildedBonus = Math.round(baseCreditedCp * 0.15);
    bonusCp += gildedBonus;
    notes.push(`Gilded Exchange appearance bonus +${(gildedBonus / 100).toFixed(2)} gp.`);
  }

  // 3. Bold Callout Grudge Match payout on winning against called-out rival
  if (
    receipt.outcome === 'win' &&
    receipt.rivalTeamId &&
    nextGrudge === receipt.rivalTeamId
  ) {
    const grudgeBonus = 250 * state.squadLevel;
    bonusCp += grudgeBonus;
    nextGrudge = null;
    notes.push(`Grudge Match box-office payout +${(grudgeBonus / 100).toFixed(2)} gp!`);
  }

  // 4. People's Champion Fund: +1 extra Crowd Hype on clean wins
  if (
    receipt.outcome === 'win' &&
    receipt.nonlethalRingRule &&
    nextMeta.activeSponsorIds.includes('peoples-champion-fund')
  ) {
    nextMeta = { ...nextMeta, crowdHype: Math.min(5, nextMeta.crowdHype + 1) };
  }

  const maxSlots = getMaxDowntimeSlotsForState(state);
  const nextSlots = Math.min(maxSlots, state.paddockState.downtimeSlotsRemaining);
  const nextWear = computePostBoutWear(state, receipt.outcome);

  return {
    bonusCp,
    state: {
      ...state,
      party: revertedParty,
      purseCp: state.purseCp + bonusCp,
      totalEarnedCp: state.totalEarnedCp + bonusCp,
      metaState: nextMeta,
      paddockState: {
        ...state.paddockState,
        downtimeSlotsRemaining: nextSlots,
        activeTrainingDrill: null,
        boutWear: nextWear,
        grudgeTargetRivalId: nextGrudge,
        breachedSponsorIdsByRegion: nextBreaches,
        recentLog: notes.reduce((acc, n) => appendLog(acc, n), state.paddockState.recentLog),
      },
    },
  };
}

/**
 * Applies stop-transition contract audits (Wayfarers interlude check, Gilded Exchange win quota)
 * and arrival perks (Wayfarers +1 slot, Golden Chalice free potion, People's Champion captain Hero Point).
 */
export function applyStopTransitionContractEffects(
  state: TournamentCareerState,
  finishedRegionId: string,
): TournamentCareerState {
  let nextMeta = state.metaState;
  let nextParty = revertFocusedDrillFromParty(state.party, state.paddockState.activeTrainingDrill);
  const notes: string[] = [];

  // 1. Audit Gilded Exchange performance quota (>=1 win at finished stop)
  if (nextMeta.activeSponsorIds.includes('gilded-exchange')) {
    const winsAtStop = state.settledMatches.filter(
      (m) => m.regionId === finishedRegionId && m.outcome === 'win',
    ).length;
    if (winsAtStop < 1) {
      const rel = releaseSponsorContract(nextMeta, {
        saveId: state.saveId,
        campaignId: state.campaignId,
        sponsorId: 'gilded-exchange',
      });
      if (rel.ok) {
        nextMeta = rel.state;
        notes.push('Gilded Exchange revoked contract after a winless regional stop.');
      }
    }
  }

  // 2. Audit Wayfarers' Guild interlude obligation
  if (nextMeta.activeSponsorIds.includes('wayfarers-guild')) {
    const interlude = chroniclesRaw.travelInterludes.find((i) => i.regionId === finishedRegionId);
    if (interlude && !state.chronicleState.completedInterludeIds.includes(interlude.id)) {
      nextMeta = { ...nextMeta, crowdHype: Math.max(-2, nextMeta.crowdHype - 1) };
      notes.push('Wayfarers’ Guild noted missed Travel Interlude (-1 Crowd Hype).');
    }
  }

  // 3. Golden Chalice Alchemicals stop-arrival free level-scaled Healing Potion
  if (nextMeta.activeSponsorIds.includes('golden-chalice-alchemicals') && nextParty.length > 0) {
    const potion =
      state.squadLevel >= 12
        ? CIRCUIT_OUTFITTER_CATALOG.find((i) => i.id === 'healing-potion-greater')!
        : state.squadLevel >= 6
          ? CIRCUIT_OUTFITTER_CATALOG.find((i) => i.id === 'healing-potion-moderate')!
          : state.squadLevel >= 3
            ? CIRCUIT_OUTFITTER_CATALOG.find((i) => i.id === 'healing-potion-lesser')!
            : CIRCUIT_OUTFITTER_CATALOG.find((i) => i.id === 'healing-potion-minor')!;
    nextParty = nextParty.map((pc, idx) => (idx === 0 ? applyOutfitterItemToPc(pc, potion) : pc));
    notes.push(`Golden Chalice delivered a complimentary ${potion.name} to ${nextParty[0].name}.`);
  }

  // 4. People's Champion Fund stop-arrival captain Hero Point floor (>=2)
  if (nextMeta.activeSponsorIds.includes('peoples-champion-fund') && nextParty.length > 0) {
    nextParty = nextParty.map((pc, idx) =>
      idx === 0 ? { ...pc, heroPoints: Math.max(pc.heroPoints ?? 1, 2) } : pc,
    );
  }

  const nextState: TournamentCareerState = {
    ...state,
    party: nextParty,
    metaState: nextMeta,
  };
  const refreshedSlots = getMaxDowntimeSlotsForState(nextState);

  return {
    ...nextState,
    paddockState: {
      ...state.paddockState,
      downtimeSlotsRemaining: refreshedSlots,
      activeTrainingDrill: null,
      boutWear: 0,
      activePressDiscountPct: 0,
      nextScoutBonus: 0,
      grudgeTargetRivalId: null,
      recentLog: notes.reduce((acc, n) => appendLog(acc, n), state.paddockState.recentLog),
    },
  };
}
