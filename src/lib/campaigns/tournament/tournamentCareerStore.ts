/** Persistent Career Runtime & Save Store (strictly isolated sandbox key). */
import { BUILDER_CLASSES } from '../../../data/characterBuilder/classes';
import dossiersRaw from '../../../data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json';
import economyRaw from '../../../data/campaigns/fightin-round-the-world/economy.json';
import mediaRaw from '../../../data/campaigns/fightin-round-the-world/rival-arcs-and-media.json';
import regionsRaw from '../../../data/campaigns/fightin-round-the-world/regions.json';
import rivalsRaw from '../../../data/campaigns/fightin-round-the-world/rivals.json';
import dramaRaw from '../../../data/campaigns/fightin-round-the-world/season-bracket-drama-twists.json';
import { createStarterRoster } from '../../../data/characterBuilder/iconics/roster/starter';
import type { CharacterSheet } from '../../../types/pf2e';
import type { CombatCompletionPayload } from '../../rules/integration/encounterSettlement';
import {
  buildRewardPlan,
  entryPerformancePercent,
  placementPercent,
  projectReward,
} from './rewardPlan.mjs';
import {
  awardRegionalTrophy,
  buildCareerMediaDigest,
  createTourMediaState,
  resolveRivalArcBeat,
} from './rivalArcsAndMedia.mjs';
import {
  createCircuitMetaState,
  getRivalryStage,
  recordBoutOutcome,
  recordScoutingAttempt,
  releaseSponsorContract,
  settleSponsorClause,
  signSponsorContract,
} from './scoutingAndSponsors.mjs';
import {
  createWorldTourStandingsState,
  getRankedStandings,
  simulateRegionalStopStandings,
} from './seasonBracketAndTwists.mjs';
import {
  createTourChronicleState,
  recordTourFormatVictory,
} from './tourChronicles.mjs';
import {
  listTournamentMatches,
  type AuthoredTournamentMatchSummary,
} from './tournamentEncounterCompiler';
import {
  evaluateSponsorClauseEligibility,
  getMaxDowntimeSlotsForState,
  revertFocusedDrillFromParty,
  SPONSOR_CONTRACT_RULES,
} from './tournamentCoachingAndContracts';
import {
  applyBoutSettlementContractEffects,
  applyStopTransitionContractEffects,
} from './tournamentContractEffects';
import {
  createInitialPaddockState,
  normalizePaddockState,
  type PaddockState,
} from './tournamentPaddockEngine';
import type { TournamentMatchSettlementReceipt } from './tournamentSettlement';

export const TOURNAMENT_CAREER_STORAGE_KEY = 'pf2edm.tournament.sandbox.v1';

export type RegionalPlacement = 'champion' | 'runner-up' | 'semifinalist' | 'participant';

export interface TournamentCareerState {
  readonly schemaVersion: 1;
  readonly saveId: string;
  readonly campaignId: 'fightin-round-the-world';
  readonly squadName: string;
  readonly activeRegionId: string;
  readonly squadLevel: number;
  readonly party: CharacterSheet[];
  readonly purseCp: number;
  readonly totalEarnedCp: number;
  readonly optionalSponsorSpentCpByLevel: Readonly<Record<number, number>>;
  readonly settledMatches: readonly TournamentMatchSettlementReceipt[];
  readonly appliedReceiptIds: readonly string[];
  readonly standingsState: ReturnType<typeof createWorldTourStandingsState>;
  readonly metaState: ReturnType<typeof createCircuitMetaState>;
  readonly mediaState: ReturnType<typeof createTourMediaState>;
  readonly chronicleState: ReturnType<typeof createTourChronicleState>;
  readonly paddockState: PaddockState;
  readonly solvedMysteryIds?: readonly string[];
  readonly failedMysteryAttempts?: Readonly<Record<string, number>>;
  readonly updatedAtIso: string;
}

const DEFAULT_PARTY_IDS = ['iconic-valeros', 'iconic-kyra', 'iconic-ezren', 'iconic-merisiel'];

export function getAvailableIconicSquadPool(): CharacterSheet[] {
  return createStarterRoster(1);
}

export function buildDefaultTournamentParty(selectedIds?: readonly string[]): CharacterSheet[] {
  const pool = createStarterRoster(1);
  const ids = selectedIds?.length === 4 ? selectedIds : DEFAULT_PARTY_IDS;
  const picked = ids
    .map((id) => pool.find((pc) => pc.id === id))
    .filter((pc): pc is CharacterSheet => Boolean(pc));
  if (picked.length === 4) return picked;
  return pool.slice(0, 4);
}

/** Scales starter iconic sheets to a target circuit stop level without mutating presets. */
export function scalePartyForCircuitLevel(
  party: readonly CharacterSheet[],
  targetLevel: number,
): CharacterSheet[] {
  const clamped = Math.max(1, Math.min(20, Math.round(targetLevel)));
  return party.map((pc) => {
    const delta = clamped - pc.level;
    if (delta === 0) return pc;
    const classHp = BUILDER_CLASSES.find((c) => c.name === pc.className)?.hpPerLevel ?? 8;
    const hpPerLevel = Math.max(6, classHp + (pc.attributes?.con ?? 0));
    const nextMaxHp = Math.max(10, pc.maxHp + delta * hpPerLevel);
    const nextCurrentHp = Math.max(1, Math.min(nextMaxHp, pc.currentHp + Math.max(0, delta * hpPerLevel)));
    return {
      ...pc,
      level: clamped,
      maxHp: nextMaxHp,
      currentHp: nextCurrentHp,
      ac: pc.ac + delta,
      perception: pc.perception + delta,
      saves: {
        fortitude: pc.saves.fortitude + delta,
        reflex: pc.saves.reflex + delta,
        will: pc.saves.will + delta,
      },
      skills: Object.fromEntries(
        Object.entries(pc.skills).map(([k, v]) => [
          k,
          { ...v, modifier: v.modifier + delta },
        ]),
      ) as CharacterSheet['skills'],
      weapons: pc.weapons.map((w) => ({
        ...w,
        attackBonus: w.attackBonus + delta,
        damageDice: clamped >= 19 ? Math.max(w.damageDice, 4) : clamped >= 12 ? Math.max(w.damageDice, 3) : clamped >= 4 ? Math.max(w.damageDice, 2) : w.damageDice,
      })),
    };
  });
}

export function createTournamentCareerState(opts?: {
  saveId?: string;
  squadName?: string;
  partyIds?: readonly string[];
}): TournamentCareerState {
  const saveId = opts?.saveId ?? `frtw-career-${Date.now()}`;
  const squadName = opts?.squadName?.trim() || 'Your Circuit Squad';
  const party = buildDefaultTournamentParty(opts?.partyIds);
  const rivalIds = rivalsRaw.map((r) => r.id);

  return {
    schemaVersion: 1,
    saveId,
    campaignId: 'fightin-round-the-world',
    squadName,
    activeRegionId: regionsRaw[0].id,
    squadLevel: 1,
    party,
    purseCp: 0,
    totalEarnedCp: 0,
    optionalSponsorSpentCpByLevel: {},
    settledMatches: [],
    appliedReceiptIds: [],
    standingsState: createWorldTourStandingsState(rivalsRaw, squadName),
    metaState: createCircuitMetaState({
      saveId,
      campaignId: 'fightin-round-the-world',
      rivalIds,
      initialCrowdHype: 1,
      maxActiveSponsors: 2,
    }),
    mediaState: createTourMediaState({ crowdHype: 25 }),
    chronicleState: createTourChronicleState({
      saveId,
      campaignId: 'fightin-round-the-world',
    }),
    paddockState: createInitialPaddockState(),
    updatedAtIso: new Date().toISOString(),
  };
}

export function getLevelOptionalBudgetRemainingCp(state: TournamentCareerState): number {
  const plan = buildRewardPlan(economyRaw, state.squadLevel);
  const exhibitionPool = plan.slots
    .filter((s: { bucket: string }) => s.bucket === 'exhibition')
    .reduce((sum: number, s: { maxCp: number }) => sum + s.maxCp, 0);
  const spent = state.optionalSponsorSpentCpByLevel[state.squadLevel] ?? 0;
  return Math.max(0, exhibitionPool - spent);
}

/** Applies a settled bout receipt idempotently: carries over HP/resources, credits purse, and updates heat/contracts. */
export function recordTournamentMatchSettlement(
  state: TournamentCareerState,
  receipt: TournamentMatchSettlementReceipt,
  combatPayload?: CombatCompletionPayload | null,
): { ok: true; idempotent: boolean; creditedCp: number; state: TournamentCareerState } {
  if (state.appliedReceiptIds.includes(receipt.receiptId)) {
    return { ok: true, idempotent: true, creditedCp: 0, state };
  }

  // 1. Carry over party HP / focus / shield / conditions from combat (nonlethal ring floor >= 1 HP)
  const nextParty = state.party.map((pc) => {
    const rawHp = combatPayload?.survivingHp?.[pc.id] ?? receipt.survivingHp[pc.id];
    const nextHp =
      typeof rawHp === 'number'
        ? Math.max(receipt.nonlethalRingRule ? 1 : 0, Math.min(pc.maxHp, rawHp))
        : pc.currentHp;
    return {
      ...pc,
      currentHp: nextHp,
      focusPointsCurrent: combatPayload?.focusByPc?.[pc.id] ?? pc.focusPointsCurrent,
      heroPoints: combatPayload?.heroPointsByPc?.[pc.id] ?? pc.heroPoints,
      shield:
        pc.shield && typeof combatPayload?.shieldHpByPc?.[pc.id] === 'number'
          ? { ...pc.shield, currentHp: combatPayload.shieldHpByPc[pc.id],temporaryPatch:combatPayload.shieldPatchesByPc?.[pc.id]?true as const:undefined }
          : pc.shield,
      spellcasters: combatPayload?.spellcastersByPc?.[pc.id] ?? pc.spellcasters,
    };
  });

  // 2. Credit bounded appearance fee for this bout from economy.json
  const plan = buildRewardPlan(economyRaw, state.squadLevel);
  const appearanceSlots = plan.slots.filter((s: { bucket: string }) => s.bucket === 'appearance');
  const priorRegionMatches = state.settledMatches.filter((m) => m.regionId === receipt.regionId).length;
  const nextAppearanceCount = Math.min(appearanceSlots.length, priorRegionMatches + 1);
  const prevProjected = projectReward(plan, { appearanceCount: Math.min(appearanceSlots.length, priorRegionMatches) });
  const nextProjected = projectReward(plan, { appearanceCount: nextAppearanceCount });
  const creditedCp = Math.max(0, nextProjected.cashCp - prevProjected.cashCp);

  // 3. Update rivalry heat, crowd hype, format victories, and rival story arc beats
  let nextMeta = state.metaState;
  let nextMedia = state.mediaState;
  let nextChronicle = state.chronicleState;
  if (receipt.rivalTeamId && nextMeta.rivals[receipt.rivalTeamId]) {
    const dossier = dossiersRaw.rivalDossiers.find((d) => d.rivalId === receipt.rivalTeamId);
    const metaResult = recordBoutOutcome(nextMeta, dossier, {
      saveId: state.saveId,
      campaignId: state.campaignId,
      receiptId: `meta:${receipt.receiptId}`,
      rivalId: receipt.rivalTeamId,
      regionId: receipt.regionId,
      formatId: receipt.format,
      result: receipt.outcome === 'win' ? 'win' : receipt.outcome === 'draw' ? 'draw' : 'loss',
      closeMatch: receipt.closeMatch,
      wasUpset: receipt.outcome === 'win' && receipt.rounds >= 5,
    });
    if (metaResult.ok) nextMeta = metaResult.state;
    const rivalAfter = nextMeta.rivals[receipt.rivalTeamId];
    const tier = rivalAfter ? getRivalryStage(rivalAfter.rivalryHeat, rivalAfter.boutsFought) : 'acquainted';
    const arcRes = resolveRivalArcBeat(nextMedia, receipt.rivalTeamId, state.squadLevel, tier, mediaRaw);
    if (arcRes.ok && arcRes.state) nextMedia = arcRes.state;
  }
  if (receipt.outcome === 'win') {
    const fmtRes = recordTourFormatVictory(
      nextChronicle,
      { formatId: receipt.format, cleanRing: receipt.nonlethalRingRule },
      { saveId: state.saveId, campaignId: state.campaignId },
    );
    if (fmtRes.ok) nextChronicle = fmtRes.tourState;
  }

  const nextSlots = Math.min(getMaxDowntimeSlotsForState(state), state.paddockState.downtimeSlotsRemaining + 1);
  const draftState: TournamentCareerState = {
    ...state,
    party: nextParty,
    purseCp: state.purseCp + creditedCp,
    totalEarnedCp: state.totalEarnedCp + creditedCp,
    settledMatches: [...state.settledMatches, receipt],
    appliedReceiptIds: [...state.appliedReceiptIds, receipt.receiptId],
    metaState: nextMeta,
    mediaState: nextMedia,
    chronicleState: nextChronicle,
    paddockState: {
      ...state.paddockState,
      downtimeSlotsRemaining: nextSlots,
      recentLog: [
        `Bout settled: ${receipt.summary} (+${(creditedCp / 100).toFixed(2)} gp, +1 Downtime Slot).`,
        ...state.paddockState.recentLog,
      ].slice(0, 18),
    },
    updatedAtIso: new Date().toISOString(),
  };
  const settled = applyBoutSettlementContractEffects(draftState, receipt, creditedCp);
  return { ok: true, idempotent: false, creditedCp: creditedCp + settled.bonusCp, state: settled.state };
}

/** Between-bout recovery: 'short' (~65% missing HP + 1 Focus) or 'overnight' (full restore). */
export function applyBetweenBoutRecovery(
  state: TournamentCareerState,
  kind: 'short' | 'overnight',
): TournamentCareerState {
  const nextParty = state.party.map((pc) => {
    if (kind === 'overnight') {
      return {
        ...pc,
        currentHp: pc.maxHp,
        focusPointsCurrent: pc.focusPointsMax ?? pc.focusPointsCurrent,
        shield: pc.shield ? { ...pc.shield, currentHp: pc.shield.maxHp,temporaryPatch:undefined } : pc.shield,
      };
    }
    const missing = Math.max(0, pc.maxHp - pc.currentHp);
    const healed = Math.min(pc.maxHp, pc.currentHp + Math.ceil(missing * 0.65));
    const nextFocus =
      typeof pc.focusPointsMax === 'number'
        ? Math.min(pc.focusPointsMax, (pc.focusPointsCurrent ?? 0) + 1)
        : pc.focusPointsCurrent;
    return {
      ...pc,
      currentHp: Math.max(1, healed),
      focusPointsCurrent: nextFocus,
    };
  });
  return { ...state, party: nextParty, updatedAtIso: new Date().toISOString() };
}

export function performCareerScouting(
  state: TournamentCareerState,
  rivalId: string,
  degree: 'critical-failure' | 'failure' | 'success' | 'critical-success',
  skillUsed = 'Society',
): { ok: boolean; reason?: string; state: TournamentCareerState } {
  const dossier = dossiersRaw.rivalDossiers.find((d) => d.rivalId === rivalId);
  const receiptId = `scout:${rivalId}:${state.appliedReceiptIds.length + 1}`;
  const res = recordScoutingAttempt(state.metaState, dossier, {
    saveId: state.saveId,
    campaignId: state.campaignId,
    receiptId,
    rivalId,
    degree,
    skillUsed,
  });
  if (!res.ok) return { ok: false, reason: res.reason, state };
  return {
    ok: true,
    state: {
      ...state,
      metaState: res.state,
      appliedReceiptIds: [...state.appliedReceiptIds, receiptId],
      updatedAtIso: new Date().toISOString(),
    },
  };
}

export function toggleCareerSponsor(
  state: TournamentCareerState,
  sponsorId: string,
): { ok: boolean; reason?: string; state: TournamentCareerState } {
  if (state.metaState.activeSponsorIds.includes(sponsorId)) {
    const res = releaseSponsorContract(state.metaState, {
      saveId: state.saveId,
      campaignId: state.campaignId,
      sponsorId,
    });
    if (!res.ok) return { ok: false, reason: res.reason, state };
    return { ok: true, state: { ...state, metaState: res.state, updatedAtIso: new Date().toISOString() } };
  }
  const rule = SPONSOR_CONTRACT_RULES[sponsorId];
  if (rule?.minIntegrity !== undefined && state.paddockState.leagueIntegrity < rule.minIntegrity) {
    return { ok: false, reason: `Requires League Integrity >= ${rule.minIntegrity} to sign.`, state };
  }
  const sponsorDef = dossiersRaw.sponsorContracts.find((s) => s.sponsorId === sponsorId);
  const res = signSponsorContract(state.metaState, sponsorDef, {
    saveId: state.saveId,
    campaignId: state.campaignId,
    sponsorId,
    signedAtRegionId: state.activeRegionId,
  });
  if (!res.ok) return { ok: false, reason: res.reason, state };
  const nextBase: TournamentCareerState = { ...state, metaState: res.state, updatedAtIso: new Date().toISOString() };
  const extraSlots = rule?.extraDowntimeSlots ?? 0;
  return {
    ok: true,
    state: extraSlots > 0
      ? {
          ...nextBase,
          paddockState: {
            ...nextBase.paddockState,
            downtimeSlotsRemaining: Math.min(
              getMaxDowntimeSlotsForState(nextBase),
              nextBase.paddockState.downtimeSlotsRemaining + extraSlots,
            ),
          },
        }
      : nextBase,
  };
}

export function claimCareerSponsorClause(
  state: TournamentCareerState,
  sponsorId: string,
  clauseId: string,
): { ok: boolean; creditedCp: number; reason?: string; state: TournamentCareerState } {
  const check = evaluateSponsorClauseEligibility(state, sponsorId, clauseId);
  if (!check.eligible) return { ok: false, creditedCp: 0, reason: check.reason, state };
  const sponsorDef = dossiersRaw.sponsorContracts.find((s) => s.sponsorId === sponsorId);
  const remaining = getLevelOptionalBudgetRemainingCp(state);
  const receiptId = `sponsor:${state.squadLevel}:${sponsorId}:${clauseId}`;
  const res = settleSponsorClause(state.metaState, sponsorDef, {
    saveId: state.saveId,
    campaignId: state.campaignId,
    receiptId,
    sponsorId,
    clauseId,
    optionalBudgetRemainingCp: remaining,
  });
  if (!res.ok) return { ok: false, creditedCp: 0, reason: res.reason, state };
  const credited = res.creditedCp ?? 0;
  const spent = (state.optionalSponsorSpentCpByLevel[state.squadLevel] ?? 0) + credited;
  return {
    ok: true,
    creditedCp: credited,
    state: {
      ...state,
      purseCp: state.purseCp + credited,
      totalEarnedCp: state.totalEarnedCp + credited,
      optionalSponsorSpentCpByLevel: {
        ...state.optionalSponsorSpentCpByLevel,
        [state.squadLevel]: spent,
      },
      metaState: res.state,
      appliedReceiptIds: res.idempotent ? state.appliedReceiptIds : [...state.appliedReceiptIds, receiptId],
      updatedAtIso: new Date().toISOString(),
    },
  };
}

/** Concludes the active regional stop, awards placement bonus & trophy, audits contracts, and advances stop/level. */
export function completeRegionalStop(
  state: TournamentCareerState,
  explicitPlacement?: RegionalPlacement,
): { ok: boolean; placement: RegionalPlacement; purseBonusCp: number; nextRegionId: string; state: TournamentCareerState } {
  const regionIdx = regionsRaw.findIndex((r) => r.id === state.activeRegionId);
  const region = regionsRaw[regionIdx >= 0 ? regionIdx : 0];
  const regionBouts = state.settledMatches.filter((m) => m.regionId === region.id);

  let placement: RegionalPlacement = explicitPlacement ?? 'participant';
  if (!explicitPlacement && regionBouts.length > 0) {
    const outcomes = regionBouts.map((b) =>
      b.outcome === 'win' ? 'win' : b.outcome === 'draw' ? 'draw' : b.outcome === 'loss' ? 'loss' : 'withdrawal',
    );
    const pct = entryPerformancePercent(outcomes);
    if (pct >= 80) placement = 'champion';
    else if (pct >= 60) placement = 'runner-up';
    else if (pct >= 35) placement = 'semifinalist';
    else placement = 'participant';
  }

  const standingsRes = simulateRegionalStopStandings(state.standingsState, region, placement, dramaRaw);
  const nextStandings = standingsRes.ok ? standingsRes.state : state.standingsState;

  let nextMedia = state.mediaState;
  if (placement !== 'participant') {
    const trophyRes = awardRegionalTrophy(
      nextMedia,
      region.id,
      placement === 'champion' ? 'champion' : 'podium',
      mediaRaw,
    );
    if (trophyRes.ok) nextMedia = trophyRes.state;
  }

  let purseBonusCp = 0;
  if (standingsRes.ok && !standingsRes.idempotent) {
    const plan = buildRewardPlan(economyRaw, state.squadLevel);
    const appearanceSlots = plan.slots.filter((s: { bucket: string }) => s.bucket === 'appearance').length;
    const rewardPlacementKey =
      placement === 'runner-up' ? 'runnerUp' : placement;
    const perfPct = placementPercent(plan, rewardPlacementKey);
    const projected = projectReward(plan, {
      appearanceCount: appearanceSlots,
      completed: true,
      performancePercent: perfPct,
    });
    const alreadyPaidApprox = Math.min(projected.cashCp, regionBouts.length * Math.floor(plan.capCp * 0.45 / Math.max(1, appearanceSlots)));
    purseBonusCp = Math.max(0, projected.cashCp - alreadyPaidApprox);
  }

  const nextRegion = regionsRaw[Math.min(regionsRaw.length - 1, Math.max(0, regionIdx) + 1)];
  const nextLevel = Math.max(state.squadLevel, nextRegion.entryLevel);
  const cleanParty = revertFocusedDrillFromParty(state.party, state.paddockState.activeTrainingDrill);
  const nextParty = applyBetweenBoutRecovery(
    { ...state, party: scalePartyForCircuitLevel(cleanParty, nextLevel) },
    'overnight',
  ).party;
  const transitioned = applyStopTransitionContractEffects(
    {
      ...state,
      activeRegionId: nextRegion.id,
      squadLevel: nextLevel,
      party: nextParty,
      purseCp: state.purseCp + purseBonusCp,
      totalEarnedCp: state.totalEarnedCp + purseBonusCp,
      standingsState: nextStandings,
      mediaState: nextMedia,
      paddockState: {
        ...state.paddockState,
        activeTrainingDrill: null,
        recentLog: [
          `Arrived at ${nextRegion.title} (Lv ${nextLevel}).`,
          ...state.paddockState.recentLog,
        ].slice(0, 18),
      },
      updatedAtIso: new Date().toISOString(),
    },
    region.id,
  );
  return { ok: true, placement, purseBonusCp, nextRegionId: nextRegion.id, state: transitioned };
}

export function selectCareerStop(state: TournamentCareerState, regionId: string): TournamentCareerState {
  const region = regionsRaw.find((r) => r.id === regionId);
  if (!region) return state;
  const targetLevel = Math.max(1, region.entryLevel);
  const cleanParty = revertFocusedDrillFromParty(state.party, state.paddockState.activeTrainingDrill);
  return {
    ...state,
    activeRegionId: region.id,
    squadLevel: targetLevel,
    party: scalePartyForCircuitLevel(cleanParty, targetLevel),
    paddockState: {
      ...state.paddockState,
      downtimeSlotsRemaining: getMaxDowntimeSlotsForState(state),
      activeTrainingDrill: null,
      activePressDiscountPct: 0,
      nextScoutBonus: 0,
      grudgeTargetRivalId: null,
    },
    updatedAtIso: new Date().toISOString(),
  };
}

export function getCareerSummary(state: TournamentCareerState) {
  const ranked = getRankedStandings(state.standingsState);
  const playerRow = ranked.find((r: { isPlayer?: boolean }) => r.isPlayer);
  const digest = buildCareerMediaDigest(state.mediaState);
  const activeRegion = regionsRaw.find((r) => r.id === state.activeRegionId) ?? regionsRaw[0];
  const stopMatches: AuthoredTournamentMatchSummary[] = listTournamentMatches(activeRegion.id);
  const completedIds = new Set(
    state.settledMatches.filter((m) => m.regionId === activeRegion.id).map((m) => m.matchId),
  );
  return {
    activeRegion,
    stopMatches,
    completedStopMatchIds: completedIds,
    rankedStandings: ranked,
    playerSeed: playerRow?.seed ?? 1,
    playerPoints: playerRow?.points ?? 0,
    playerTitles: playerRow?.regionalTitles ?? 0,
    purseGp: (state.purseCp / 100).toFixed(2),
    optionalBudgetRemainingGp: (getLevelOptionalBudgetRemainingCp(state) / 100).toFixed(2),
    crowdHype: state.metaState.crowdHype,
    mediaDigest: digest,
  };
}

export function serializeTournamentCareer(state: TournamentCareerState): string {
  return JSON.stringify(state);
}

export function deserializeTournamentCareer(raw: string): TournamentCareerState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<TournamentCareerState>;
    if (
      parsed?.schemaVersion !== 1 ||
      parsed.campaignId !== 'fightin-round-the-world' ||
      !Array.isArray(parsed.party) ||
      parsed.party.length === 0 ||
      !parsed.standingsState ||
      !parsed.metaState
    ) {
      return null;
    }
    return {
      ...(parsed as TournamentCareerState),
      chronicleState:
        parsed.chronicleState ??
        createTourChronicleState({
          saveId: parsed.saveId ?? 'migrated-career',
          campaignId: 'fightin-round-the-world',
        }),
      paddockState: normalizePaddockState(parsed.paddockState),
      solvedMysteryIds: Array.isArray(parsed.solvedMysteryIds) ? parsed.solvedMysteryIds : [],
      failedMysteryAttempts: parsed.failedMysteryAttempts ?? {},
    };
  } catch {
    return null;
  }
}

export function saveTournamentCareerToBrowser(state: TournamentCareerState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOURNAMENT_CAREER_STORAGE_KEY, serializeTournamentCareer(state));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export function loadTournamentCareerFromBrowser(): TournamentCareerState {
  if (typeof window === 'undefined') return createTournamentCareerState();
  try {
    const raw = window.localStorage.getItem(TOURNAMENT_CAREER_STORAGE_KEY);
    if (raw) {
      const parsed = deserializeTournamentCareer(raw);
      if (parsed) return parsed;
    }
  } catch {
    // Fall back to fresh state
  }
  return createTournamentCareerState();
}
