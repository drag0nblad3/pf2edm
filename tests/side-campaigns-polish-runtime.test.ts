import { describe, test } from 'node:test';
import { expect } from './expectShim';
import {
  advanceFrontierWeek,
  buildFrontierUpgrade,
  compileFrontierEncounter,
  createFrontierCampaignState,
  deserializeFrontierState,
  getFortCombatBuffs,
  getFrontierEpilogueTracking,
  runFrontierWeeklyOrder,
  serializeFrontierState,
  settleFrontierEncounter,
} from '../src/lib/campaigns/frontierPlayableRuntime';
import {
  SIDE_CAMPAIGN_SLOTS,
  listSideCampaignSlots,
} from '../src/lib/campaigns/sideCampaignSaveManager';
import {
  completeRegionalStop,
  createTournamentCareerState,
  recordTournamentMatchSettlement,
} from '../src/lib/campaigns/tournament/tournamentCareerStore';
import { listTournamentMatches } from '../src/lib/campaigns/tournament/tournamentEncounterCompiler';
import {
  applyWearEntryHpCap,
  buildPostMatchBoxScore,
  buildTaleOfTheTape,
  getBoutWearProfile,
  getRivalHeadToHead,
} from '../src/lib/campaigns/tournament/tournamentMatchdayEngine';
import {
  performDowntimeRecovery,
  runFocusedTrainingDrill,
  selectOrHireCornerCoach,
} from '../src/lib/campaigns/tournament/tournamentPaddockEngine';
import {
  createBilateralMatchTracker,
  settleTournamentMatch,
} from '../src/lib/campaigns/tournament/tournamentSettlement';
import {
  compileWorldBeneathEncounter,
  createWorldBeneathDelveState,
  descendToDarklandsChamber,
  deserializeWorldBeneathState,
  performWayfinderRecon,
  resupplyAtWaystation,
  serializeWorldBeneathState,
  settleWorldBeneathEncounter,
} from '../src/lib/campaigns/worldBeneathDelveRuntime';

describe('Side-Campaign Polish — Balanced Multi-Bout Wear & Matchday Cards', () => {
  test('enforces gentle PF2e-safe multi-bout wear tiers, Bramwell cap, and full counterplay', () => {
    let state = createTournamentCareerState({ squadName: 'Iron Lances' });
    const stopMatches = listTournamentMatches(state.activeRegionId);
    const match = stopMatches[0];

    // Switch to Coach Vex so we can test full 0 -> 1 -> 2 -> 3 progression
    state = { ...state, purseCp: 5000 };
    const hireVex = selectOrHireCornerCoach(state, 'coach-vex');
    expect(hireVex.ok).toBe(true);
    state = hireVex.state;

    // Tier 0 (Fresh)
    expect(getBoutWearProfile(state).label).toBe('Fresh');
    expect(getBoutWearProfile(state).shortHealPenaltyRatio).toBe(0);
    expect(getBoutWearProfile(state).entryHpCapRatio).toBe(1);

    const runQuickBout = (
      curr: typeof state,
      idx: number,
      outcome: 'win' | 'loss' | 'withdrawal' = 'win',
    ) => {
      const tracker = createBilateralMatchTracker({
        format: match.format,
        playerTeamId: 'player',
        opponentTeamId: match.rivalTeamId ?? 'opponent',
      });
      const receipt = settleTournamentMatch({
        receiptId: `wear-test-${idx}`,
        regionId: match.regionId,
        matchId: match.matchId,
        format: match.format,
        rivalTeamId: match.rivalTeamId,
        tracker,
        explicitOutcome: { outcome },
        nonlethalRingRule: true,
      });
      return recordTournamentMatchSettlement(curr, receipt, null);
    };

    // Bout 1 -> Tier 1 (Warmed Up: ZERO penalty!)
    const b1 = runQuickBout(state, 1, 'win');
    state = b1.state;
    expect(getBoutWearProfile(state).tier).toBe(1);
    expect(getBoutWearProfile(state).label).toBe('Warmed Up');
    expect(getBoutWearProfile(state).shortHealPenaltyRatio).toBe(0);
    expect(getBoutWearProfile(state).entryHpCapRatio).toBe(1);

    // Tactical withdrawal does NOT add wear
    const bWithdraw = runQuickBout(state, 2, 'withdrawal');
    state = bWithdraw.state;
    expect(getBoutWearProfile(state).tier).toBe(1);

    // Bout 2 -> Tier 2 (Winded: -10% short recovery only, no entry HP cap, no AC penalty)
    const acBefore = state.party[0].ac;
    const b2 = runQuickBout(state, 3, 'win');
    state = b2.state;
    expect(getBoutWearProfile(state).tier).toBe(2);
    expect(getBoutWearProfile(state).label).toBe('Winded');
    expect(getBoutWearProfile(state).shortHealPenaltyRatio).toBe(0.1);
    expect(getBoutWearProfile(state).entryHpCapRatio).toBe(1);
    expect(state.party[0].ac).toBe(acBefore);

    // Bout 3 -> Tier 3 (Battered hard cap: 90% entry HP cap, zero AC/attack penalty)
    const b3 = runQuickBout(state, 4, 'loss');
    state = b3.state;
    expect(getBoutWearProfile(state).tier).toBe(3);
    expect(getBoutWearProfile(state).label).toBe('Battered');
    expect(getBoutWearProfile(state).entryHpCapRatio).toBe(0.9);
    const cappedParty = applyWearEntryHpCap(state.party, getBoutWearProfile(state));
    expect(cappedParty[0].currentHp).toBeLessThanOrEqual(Math.floor(state.party[0].maxHp * 0.9));
    expect(cappedParty[0].ac).toBe(acBefore);

    // Switching to Coach Bramwell immediately caps active wear at Tier 2 (never Battered)
    const backToBramwell = selectOrHireCornerCoach(state, 'coach-bramwell');
    expect(backToBramwell.ok).toBe(true);
    expect(getBoutWearProfile(backToBramwell.state).tier).toBe(2);
    expect(getBoutWearProfile(backToBramwell.state).cappedByBramwell).toBe(true);

    // Short Recovery relieves -1 wear tier (3 -> 2)
    state = {
      ...state,
      paddockState: { ...state.paddockState, downtimeSlotsRemaining: 3 },
    };
    const shortRes = performDowntimeRecovery(state, 'short');
    expect(shortRes.ok).toBe(true);
    state = shortRes.state;
    expect(getBoutWearProfile(state).tier).toBe(2);

    // Focus & Kit Calibration drill relieves another -1 wear tier (2 -> 1)
    const drillRes = runFocusedTrainingDrill(state, 'drill-field-prep');
    expect(drillRes.ok).toBe(true);
    state = drillRes.state;
    expect(getBoutWearProfile(state).tier).toBe(1);

    // Overnight Rest clears wear straight to 0 (Fresh)
    state = {
      ...state,
      paddockState: { ...state.paddockState, downtimeSlotsRemaining: 2 },
    };
    const nightRes = performDowntimeRecovery(state, 'overnight');
    expect(nightRes.ok).toBe(true);
    expect(getBoutWearProfile(nightRes.state).tier).toBe(0);

    // Stop transition also always resets wear cleanly to 0
    const nextStop = completeRegionalStop(b3.state);
    expect(getBoutWearProfile(nextStop.state).tier).toBe(0);
  });

  test('builds Tale of the Tape, Arena Twist Zones, Rival H2H, and Post-Match Box Score', () => {
    const before = createTournamentCareerState({ squadName: 'Starstone Chargers' });
    const match = listTournamentMatches(before.activeRegionId).find((m) => Boolean(m.rivalTeamId))!;
    const tape = buildTaleOfTheTape(before, match);

    expect(tape.battleMap.id).toBeTruthy();
    expect(tape.twistZones.length).toBeGreaterThanOrEqual(2);
    expect(tape.rivalStandees.length).toBe(4);
    expect(tape.headToHead?.wins).toBe(0);

    const tracker = createBilateralMatchTracker({
      format: match.format,
      playerTeamId: 'player',
      opponentTeamId: match.rivalTeamId!,
    });
    const receipt = settleTournamentMatch({
      receiptId: 'boxscore-1',
      regionId: match.regionId,
      matchId: match.matchId,
      format: match.format,
      rivalTeamId: match.rivalTeamId,
      tracker,
      explicitOutcome: { outcome: 'win' },
      nonlethalRingRule: true,
    });
    const settled = recordTournamentMatchSettlement(before, receipt, null);
    const box = buildPostMatchBoxScore({
      beforeState: before,
      afterState: settled.state,
      match,
      receipt,
      totalCreditedCp: settled.creditedCp,
      basePurseCp: settled.creditedCp,
    });

    expect(box.wearBefore.tier).toBe(0);
    expect(box.wearAfter.tier).toBe(1);
    expect(box.headToHeadAfter?.wins).toBe(1);
    expect(getRivalHeadToHead(settled.state, match.rivalTeamId!)?.wins).toBe(1);
  });
});

describe('Side-Campaign Polish — Playable Beyond the Frontier & World Beneath Runtimes', () => {
  test('runs Frontier weekly orders, Fort combat upgrades, expedition/siege compilation, and save roundtrip', () => {
    let state = createFrontierCampaignState();
    const orderRes = runFrontierWeeklyOrder(state, 'trade-caravan');
    expect(orderRes.ok).toBe(true);
    state = orderRes.state;
    expect(state.weeklyOrdersRemaining).toBe(2);

    const upgRes = buildFrontierUpgrade(state, 'iron-forge-works');
    expect(upgRes.ok).toBe(true);
    state = upgRes.state;
    const buffs = getFortCombatBuffs(state);
    expect(buffs.perceptionBonus).toBe(2);
    expect(buffs.expeditionTempHp).toBe(3);

    const exp = compileFrontierEncounter(state, { kind: 'expedition', siteId: 'millbrook-homestead' });
    expect(exp.encounter.enemies.length).toBeGreaterThanOrEqual(3);
    expect(exp.buffedParty[0].tempHp).toBeGreaterThanOrEqual(3);

    state = settleFrontierEncounter(state, { kind: 'expedition', targetId: 'millbrook-homestead', victory: true });
    expect(state.reclaimedSiteIds).toContain('millbrook-homestead');

    const weekRes = advanceFrontierWeek(state);
    state = weekRes.state;
    expect(state.week).toBe(2);
    expect(getFrontierEpilogueTracking(state).length).toBe(3);

    const roundtripped = deserializeFrontierState(serializeFrontierState(state));
    expect(roundtripped?.week).toBe(2);
    expect(roundtripped?.reclaimedSiteIds).toContain('millbrook-homestead');
  });

  test('runs World Beneath delve descent, Wayfinder recon scouting, encounter compilation, and save roundtrip', () => {
    let state = createWorldBeneathDelveState();
    const moveRes = descendToDarklandsChamber(state, 'iron-roads', 2, 2);
    expect(moveRes.ok).toBe(true);
    state = moveRes.state;
    expect(state.currentRegionId).toBe('iron-roads');

    const reconRes = performWayfinderRecon(state, 'iron-roads', 20);
    expect(reconRes.ok).toBe(true);
    expect(reconRes.succeeded).toBe(true);
    state = reconRes.state;
    expect(state.scoutedRegionIds).toContain('iron-roads');

    const resupplyRes = resupplyAtWaystation(state, true);
    expect(resupplyRes.ok).toBe(true);
    state = resupplyRes.state;
    expect(state.lanternOil).toBe(16);

    const compiled = compileWorldBeneathEncounter(state, {
      encounterId: 'sq-e18',
      encounterName: 'Furnace Automaton Warden',
      regionId: 'slag-quarries',
      intendedLevel: 4,
      nominalXp: 120,
    });
    expect(compiled.battleMap.id).toBe('world-beneath-slag-belfry');
    expect(compiled.encounter.enemies.length).toBe(4);

    state = settleWorldBeneathEncounter(state, {
      encounterId: 'sq-e18',
      encounterName: 'Furnace Automaton Warden',
      rewardXp: 120,
      victory: true,
    });
    expect(state.clearedEncounterIds).toContain('sq-e18');
    expect(state.xpTowardNextLevel).toBe(120);

    const roundtripped = deserializeWorldBeneathState(serializeWorldBeneathState(state));
    expect(roundtripped?.clearedEncounterIds).toContain('sq-e18');
  });

  test('provides 5 independent named save slots per side campaign (15 total)', () => {
    expect(SIDE_CAMPAIGN_SLOTS).toEqual(['slot-1', 'slot-2', 'slot-3', 'slot-4', 'slot-5']);
    expect(listSideCampaignSlots('frontier').length).toBe(5);
    expect(listSideCampaignSlots('tournament').length).toBe(5);
    expect(listSideCampaignSlots('world-beneath').length).toBe(5);
  });
});
