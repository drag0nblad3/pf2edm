import { describe, test } from 'node:test';
import { expect } from './expectShim';
import regionsRaw from '../src/data/campaigns/fightin-round-the-world/regions.json';
import {
  applyBetweenBoutRecovery,
  claimCareerSponsorClause,
  completeRegionalStop,
  createTournamentCareerState,
  deserializeTournamentCareer,
  getCareerSummary,
  performCareerScouting,
  recordTournamentMatchSettlement,
  selectCareerStop,
  serializeTournamentCareer,
  toggleCareerSponsor,
} from '../src/lib/campaigns/tournament/tournamentCareerStore';
import {
  compileTournamentEncounter,
  listTournamentMatches,
} from '../src/lib/campaigns/tournament/tournamentEncounterCompiler';
import {
  advanceBilateralRound,
  applyRelicDepositReceipt,
  applyTerritoryRoundSnapshot,
  createBilateralMatchTracker,
  evaluateVenueArenaTwist,
  recordBilateralScoreEvent,
  settleTournamentMatch,
} from '../src/lib/campaigns/tournament/tournamentSettlement';
import { parseTournamentRivalSpriteUri } from '../src/data/tournamentRivalSpriteMetadata';

describe("Fightin' 'Round the World — Playable Isolated Runtime", () => {
  test('compiles every single authored match across all 10 Golarion stops into valid CombatEncounterData', () => {
    const allMatches = listTournamentMatches();
    expect(allMatches.length).toBeGreaterThanOrEqual(65);

    const regionsCovered = new Set<string>();
    for (const m of allMatches) {
      regionsCovered.add(m.regionId);
      const enc = compileTournamentEncounter(m.regionId, m.matchId);
      expect(enc.id.length).toBeGreaterThan(0);
      expect(enc.gridWidth).toBeGreaterThanOrEqual(12);
      expect(enc.gridHeight).toBeGreaterThanOrEqual(10);
      expect(enc.pcSpawns.length).toBeGreaterThanOrEqual(4);
      expect(enc.enemies.length).toBeGreaterThanOrEqual(1);
      expect(typeof enc.backgroundMapUrl).toBe('string');
      expect((enc.backgroundMapUrl ?? '').length).toBeGreaterThan(0);

      for (const foe of enc.enemies) {
        expect(foe.maxHp).toBeGreaterThan(0);
        expect(foe.ac).toBeGreaterThan(5);
        expect(foe.speedFt > 0 || (foe.alternateSpeeds?.length ?? 0) > 0).toBe(true);
        expect(foe.weapons.length).toBeGreaterThanOrEqual(1);
        expect(foe.spawnX).toBeGreaterThanOrEqual(0);
        expect(foe.spawnX).toBeLessThan(enc.gridWidth);
        expect(foe.spawnY).toBeGreaterThanOrEqual(0);
        expect(foe.spawnY).toBeLessThan(enc.gridHeight);
      }

      if (m.format === 'relic-scramble' || m.format === 'territory' || m.format === 'capture-flag' || m.format === 'hazard-course' || m.format === 'siege') {
        expect((enc.objectives ?? []).length).toBeGreaterThanOrEqual(1);
      }
    }

    expect(regionsCovered.size).toBe(regionsRaw.length);
  });

  test('binds bespoke rival fighter standee URIs on named rival squad matches', () => {
    const ironWallBout = compileTournamentEncounter('rust-belt-rumble', 'hold-the-line');
    expect(ironWallBout.enemies.length).toBe(4);
    for (const foe of ironWallBout.enemies) {
      const spriteId = parseTournamentRivalSpriteUri(foe.portraitUrl);
      expect(spriteId).toBeDefined();
    }

    const corsairsBout = compileTournamentEncounter('free-captains-cup', 'captains-challenge');
    expect(corsairsBout.enemies.length).toBe(4);
    for (const foe of corsairsBout.enemies) {
      expect(parseTournamentRivalSpriteUri(foe.portraitUrl)).toBeDefined();
    }
  });

  test('supports bilateral scoring across Territory, Relic Scramble, Siege (exact integer fraction), and Venue Twists', () => {
    // 1. Territory via objectiveScoring.mjs
    let territory = createBilateralMatchTracker({ format: 'territory' });
    territory = applyTerritoryRoundSnapshot(territory, 1, [
      { zoneId: 'zone-north', eligibleTeamIds: ['player'] },
      { zoneId: 'zone-center', eligibleTeamIds: ['player'] },
      { zoneId: 'zone-south', eligibleTeamIds: ['opponent'] },
    ]);
    expect(territory.playerScore).toBe(2);
    expect(territory.opponentScore).toBe(1);
    expect(territory.outcome).toBeNull();

    // 2. Relic Scramble 3-of-5 majority win via objectiveScoring.mjs
    let relics = createBilateralMatchTracker({ format: 'relic-scramble' });
    relics = applyRelicDepositReceipt(relics, { receiptId: 'r1', relicId: 'relic-1', teamId: 'player', round: 1 });
    relics = applyRelicDepositReceipt(relics, { receiptId: 'r2', relicId: 'relic-2', teamId: 'player', round: 1 });
    relics = applyRelicDepositReceipt(relics, { receiptId: 'r3', relicId: 'relic-3', teamId: 'player', round: 1 });
    expect(relics.outcome).toEqual({ type: 'win', reason: 'relic-majority' });

    // 3. Siege damage + exact integer cross-multiplication timeout check
    let siege = createBilateralMatchTracker({ format: 'siege', siegeObjectHp: 100 });
    siege = recordBilateralScoreEvent(siege, { eventId: 'hit-1', side: 'player', siegeDamage: 35 });
    siege = recordBilateralScoreEvent(siege, { eventId: 'hit-1', side: 'player', siegeDamage: 35 }); // idempotent
    expect(siege.opponentObjectHp).toBe(65);
    for (let r = 1; r <= 10; r += 1) siege = advanceBilateralRound(siege);
    expect(siege.outcome).toEqual({ type: 'win', reason: 'siege-breach' });

    // 4. Venue Arena Twist cadence
    const twistR1 = evaluateVenueArenaTwist('rust-belt-rumble', 1);
    const twistR2 = evaluateVenueArenaTwist('rust-belt-rumble', 2);
    expect(twistR1).not.toBeNull();
    expect(twistR2).not.toBeNull();
    expect(twistR1!.twistName.length).toBeGreaterThan(0);

    // 5. Generalized settlement supports withdrawal, draw, and defeat continuation
    const withdrawal = settleTournamentMatch({
      receiptId: 'w-1',
      regionId: 'rust-belt-rumble',
      matchId: 'opening-bell',
      format: 'elimination',
      rivalTeamId: null,
      explicitOutcome: { outcome: 'withdrawal', rounds: 3 },
    });
    expect(withdrawal.outcome).toBe('withdrawal');
    expect(withdrawal.differential).toBe(0);
    expect(withdrawal.nonlethalRingRule).toBe(true);
  });

  test('runs a full persistent career loop: scout, sponsor, settle win/withdrawal idempotently, recover, advance stop, and roundtrip save JSON', () => {
    let state = createTournamentCareerState({ saveId: 'test-save-1', squadName: 'Starstone Strikers' });
    expect(state.party.length).toBe(4);
    expect(state.squadLevel).toBe(1);

    // Scouting
    const scouted = performCareerScouting(state, 'iron-wall', 'critical-success', 'Society');
    expect(scouted.ok).toBe(true);
    state = scouted.state;
    expect(state.metaState.rivals['iron-wall'].counterplayUnlocked).toBe(true);

    // Sign sponsor — clause stays locked until Territory/Siege bout is actually settled
    const signed = toggleCareerSponsor(state, 'ironmark-armories');
    expect(signed.ok).toBe(true);
    state = signed.state;
    expect(state.metaState.activeSponsorIds).toContain('ironmark-armories');

    const prematureClaim = claimCareerSponsorClause(state, 'ironmark-armories', 'ironmark-anvil-stand');
    expect(prematureClaim.ok).toBe(false);

    // Settle a win with surviving HP carryover + idempotent replay
    const hurtPcId = state.party[0].id;
    const winReceipt = settleTournamentMatch({
      receiptId: 'match-r1-1',
      regionId: 'rust-belt-rumble',
      matchId: 'hold-the-line',
      format: 'territory',
      rivalTeamId: 'iron-wall',
      explicitOutcome: { outcome: 'win', rounds: 4, survivingHp: { [hurtPcId]: 4 } },
    });
    const settled1 = recordTournamentMatchSettlement(state, winReceipt);
    expect(settled1.idempotent).toBe(false);
    expect(settled1.creditedCp).toBeGreaterThan(0);
    expect(settled1.state.party[0].currentHp).toBe(4);
    expect(settled1.state.metaState.rivals['iron-wall'].wins).toBe(1);

    const replay = recordTournamentMatchSettlement(settled1.state, winReceipt);
    expect(replay.idempotent).toBe(true);
    expect(replay.creditedCp).toBe(0);
    state = settled1.state;

    // Now the verified Territory bout unlocks the Ironmark clause
    const claimed = claimCareerSponsorClause(state, 'ironmark-armories', 'ironmark-anvil-stand');
    expect(claimed.ok).toBe(true);
    expect(claimed.creditedCp).toBeGreaterThan(0);
    state = claimed.state;

    // Short recovery heals partial missing HP; overnight restores full HP
    const shortRested = applyBetweenBoutRecovery(state, 'short');
    expect(shortRested.party[0].currentHp).toBeGreaterThan(4);
    const fullRested = applyBetweenBoutRecovery(shortRested, 'overnight');
    expect(fullRested.party[0].currentHp).toBe(fullRested.party[0].maxHp);
    state = fullRested;

    // Complete Stop 1 -> advance to Stop 2 & Lv 3 milestone
    const finished = completeRegionalStop(state);
    expect(finished.ok).toBe(true);
    expect(finished.nextRegionId).toBe('free-captains-cup');
    expect(finished.state.squadLevel).toBe(3);
    expect(finished.state.party.every((pc) => pc.level === 3)).toBe(true);
    expect(finished.state.standingsState.completedRegionIds).toContain('rust-belt-rumble');
    state = finished.state;

    // Jump to Stop 10 (Grand Irorium Lv 19) and verify summary + save roundtrip
    state = selectCareerStop(state, 'world-grand-championship');
    expect(state.squadLevel).toBe(19);
    const summary = getCareerSummary(state);
    expect(summary.activeRegion.id).toBe('world-grand-championship');
    expect(summary.stopMatches.length).toBeGreaterThanOrEqual(6);

    const serialized = serializeTournamentCareer(state);
    const restored = deserializeTournamentCareer(serialized);
    expect(restored).not.toBeNull();
    expect(restored!.saveId).toBe('test-save-1');
    expect(restored!.squadName).toBe('Starstone Strikers');
    expect(restored!.purseCp).toBe(state.purseCp);
  });

  test('runs the playable between-match loop: downtime slots, PF2e scouting checks with false leads, story chapters, city hooks, interludes, press, and outfitter purchases', async () => {
    const paddock = await import('../src/lib/campaigns/tournament/tournamentPaddockEngine');
    let state = createTournamentCareerState({ saveId: 'paddock-loop-1', squadName: 'Iron-Lung Crew' });
    expect(state.paddockState.downtimeSlotsRemaining).toBe(3);

    // 1. Overarching Gilded Ledger Story Chapter (0 downtime slots)
    const ch1 = paddock.resolveActiveStoryChapter(state, 'ch1-log-token');
    expect(ch1.ok).toBe(true);
    state = ch1.state;
    expect(state.paddockState.ledgerClues).toBe(1);
    expect(state.paddockState.leagueIntegrity).toBe(2);
    expect(state.paddockState.downtimeSlotsRemaining).toBe(3);

    // 2. PF2e Scouting Check: Critical Failure (forced d20=1) plants a real False Lead (-1 slot -> 2 left)
    const critFail = paddock.runSkillScoutingAction(state, {
      rivalId: 'iron-wall',
      pcId: state.party[0].id,
      skill: 'society',
      forcedD20: 1,
    });
    expect(critFail.ok).toBe(true);
    expect(critFail.roll?.degree).toBe('critical-failure');
    expect(critFail.falseLeadPlanted).toBe(true);
    state = critFail.state;
    expect(state.paddockState.downtimeSlotsRemaining).toBe(2);
    expect(state.metaState.rivals['iron-wall'].unverifiedRumors.length).toBe(1);

    // 3. PF2e Scouting Check: Critical Success (forced d20=20) clears False Lead & unlocks Counterplay (-1 slot -> 1 left)
    const critSuccess = paddock.runSkillScoutingAction(state, {
      rivalId: 'iron-wall',
      pcId: state.party[2].id,
      skill: 'society',
      forcedD20: 20,
    });
    expect(critSuccess.ok).toBe(true);
    expect(critSuccess.roll?.degree).toBe('critical-success');
    state = critSuccess.state;
    expect(state.paddockState.downtimeSlotsRemaining).toBe(1);
    expect(state.metaState.rivals['iron-wall'].counterplayUnlocked).toBe(true);
    expect(state.metaState.rivals['iron-wall'].unverifiedRumors.length).toBe(0);

    // 4. Travel Interlude (-1 slot -> 0 left; blocks further slot actions until a bout is fought)
    const interlude = paddock.resolveActiveTravelInterlude(state, 'buy-round-for-pit-crews');
    expect(interlude.ok).toBe(true);
    state = interlude.state;
    expect(state.paddockState.downtimeSlotsRemaining).toBe(0);
    expect(state.chronicleState.completedInterludeIds).toContain('interlude-alkenstar-smokeside');

    const blockedHook = paddock.runCitySignatureHook(state, {
      pcId: state.party[0].id,
      skill: 'crafting',
      forcedD20: 18,
    });
    expect(blockedHook.ok).toBe(false);

    // 5. Settle a bout -> refills +1 Downtime Slot, credits purse, unlocks Post-Bout Press Conference
    const boutReceipt = settleTournamentMatch({
      receiptId: 'paddock-bout-1',
      regionId: 'rust-belt-rumble',
      matchId: 'hold-the-line',
      format: 'territory',
      rivalTeamId: 'iron-wall',
      explicitOutcome: { outcome: 'win', rounds: 4 },
    });
    state = recordTournamentMatchSettlement(state, boutReceipt).state;
    expect(state.paddockState.downtimeSlotsRemaining).toBe(1);
    expect(state.chronicleState.wonFormatIds).toContain('territory');

    // 6. Post-Bout Press Conference publishes broadsheet headline & adds rivalry heat
    const press = paddock.resolveActivePressConference(state, 'bold-callout', 'iron-wall');
    expect(press.ok).toBe(true);
    expect(press.broadsheet).toBe('The Smogline Gazette');
    state = press.state;
    expect(state.mediaState.broadsheetArchive.length).toBe(1);

    // 7. Circuit Outfitter spends real purseCp and adds a real usable consumable to the PC sheet
    state = { ...state, purseCp: state.purseCp + 4000 };
    const pcBefore = state.party[0];
    const startPotions = (pcBefore.consumables ?? []).reduce((s, c) => s + c.quantity, 0);
    const boughtPotion = paddock.purchaseOutfitterItem(state, 'healing-potion-minor', pcBefore.id);
    expect(boughtPotion.ok).toBe(true);
    expect(boughtPotion.priceCp).toBe(400);
    state = boughtPotion.state;
    const afterPotions = (state.party[0].consumables ?? []).reduce((s, c) => s + c.quantity, 0);
    expect(afterPotions).toBe(startPotions + 1);

    // Weapon potency rune upgrades attackBonus
    const prevAtk = state.party[0].weapons[0].attackBonus;
    const boughtRune = paddock.purchaseOutfitterItem(state, 'weapon-potency-1', pcBefore.id);
    expect(boughtRune.ok).toBe(true);
    state = boughtRune.state;
    expect(state.party[0].weapons[0].attackBonus).toBe(prevAtk + 1);

    // 8. Katapesh City Signature Hook grants a 25% shop discount voucher on success
    state = selectCareerStop(state, 'golden-gauntlet');
    expect(state.paddockState.downtimeSlotsRemaining).toBe(3);
    const katapeshHook = paddock.runCitySignatureHook(state, {
      pcId: state.party[0].id,
      skill: 'diplomacy',
      forcedD20: 19,
    });
    expect(katapeshHook.ok).toBe(true);
    state = katapeshHook.state;
    expect(state.paddockState.shopDiscountPercentByRegion['golden-gauntlet']).toBeGreaterThanOrEqual(25);

    // 9. Backward-compatible save deserialization for older saves missing paddockState/chronicleState
    const legacyJson = JSON.stringify({
      ...state,
      chronicleState: undefined,
      paddockState: undefined,
    });
    const migrated = deserializeTournamentCareer(legacyJson);
    expect(migrated).not.toBeNull();
    expect(migrated!.paddockState.downtimeSlotsRemaining).toBe(3);
    expect(migrated!.paddockState.activeCoachId).toBe('coach-bramwell');
    expect(migrated!.chronicleState.version).toBe(1);
  });

  test('enforces sponsor restrictions/breaches, high-impact press stances, switchable coaches, and reverting temporary drills', async () => {
    const paddock = await import('../src/lib/campaigns/tournament/tournamentPaddockEngine');
    const paddockData = await import('../src/lib/campaigns/tournament/tournamentPaddockData');
    const contracts = await import('../src/lib/campaigns/tournament/tournamentCoachingAndContracts');
    let state = createTournamentCareerState({ saveId: 'contracts-coaches-1', squadName: 'Brass Knuckles' });
    state = { ...state, purseCp: 10000 };

    // 1. Wayfarers' Guild raises max downtime slots from 3 to 4
    expect(paddock.getMaxDowntimeSlotsForState(state)).toBe(3);
    const signWayfarers = toggleCareerSponsor(state, 'wayfarers-guild');
    expect(signWayfarers.ok).toBe(true);
    state = signWayfarers.state;
    expect(paddock.getMaxDowntimeSlotsForState(state)).toBe(4);
    expect(state.paddockState.downtimeSlotsRemaining).toBe(4);

    // 2. Hire Coach Sola (15 gp): 0-slot press + 10% Outfitter discount; switch to Vex (+2 scouting) and Korrin (1-slot overnight)
    const hireSola = paddock.selectOrHireCornerCoach(state, 'coach-sola');
    expect(hireSola.ok).toBe(true);
    state = hireSola.state;
    expect(state.purseCp).toBe(8500);
    expect(state.paddockState.activeCoachId).toBe('coach-sola');
    const minorPotion = paddockData.CIRCUIT_OUTFITTER_CATALOG.find((i) => i.id === 'healing-potion-minor')!;
    expect(paddock.getEffectiveOutfitterPriceCp(state, minorPotion)).toBe(360);

    // 3. Sign Golden Chalice + settle bout + use Bold Callout press (0 slots w/ Sola!) -> breaches Golden Chalice & sets Grudge Match
    const signChalice = toggleCareerSponsor(state, 'golden-chalice-alchemicals');
    expect(signChalice.ok).toBe(true);
    state = signChalice.state;
    const bout1 = settleTournamentMatch({
      receiptId: 'cc-b1',
      regionId: 'rust-belt-rumble',
      matchId: 'opening-bell',
      format: 'elimination',
      rivalTeamId: 'iron-wall',
      explicitOutcome: { outcome: 'win', rounds: 3 },
    });
    state = recordTournamentMatchSettlement(state, bout1).state;

    const slotsBeforePress = state.paddockState.downtimeSlotsRemaining;
    const pressCallout = paddock.resolveActivePressConference(state, 'bold-callout', 'iron-wall');
    expect(pressCallout.ok).toBe(true);
    expect(pressCallout.breachedSponsors).toContain('golden-chalice-alchemicals');
    state = pressCallout.state;
    expect(state.paddockState.downtimeSlotsRemaining).toBe(slotsBeforePress); // 0-slot press via Coach Sola!
    expect(state.paddockState.grudgeTargetRivalId).toBe('iron-wall');

    // Breached Golden Chalice clause payout is blocked
    const blockedChalice = claimCareerSponsorClause(state, 'golden-chalice-alchemicals', 'chalice-no-casualty');
    expect(blockedChalice.ok).toBe(false);

    // 4. Temporary Focused Training Drill (Lane Sprints +5 ft) applies to party and cleanly reverts after bout settlement
    const baseSpeeds = state.party.map((pc) => pc.speedFt);
    const drilled = paddock.runFocusedTrainingDrill(state, 'drill-lane-sprints');
    expect(drilled.ok).toBe(true);
    state = drilled.state;
    expect(state.party.map((pc) => pc.speedFt)).toEqual(baseSpeeds.map((s) => s + 5));
    expect(state.paddockState.activeTrainingDrill?.drillId).toBe('drill-lane-sprints');

    // Winning the Grudge Match pays +250 cp * level bonus AND reverts the +5 ft speed drill cleanly
    const grudgeReceipt = settleTournamentMatch({
      receiptId: 'cc-b2-grudge',
      regionId: 'rust-belt-rumble',
      matchId: 'hold-the-line',
      format: 'territory',
      rivalTeamId: 'iron-wall',
      explicitOutcome: { outcome: 'win', rounds: 4 },
    });
    const purseBeforeGrudge = state.purseCp;
    const grudgeSettled = recordTournamentMatchSettlement(state, grudgeReceipt);
    state = grudgeSettled.state;
    expect(state.purseCp - purseBeforeGrudge).toBeGreaterThanOrEqual(250);
    expect(state.paddockState.grudgeTargetRivalId).toBeNull();
    expect(state.paddockState.activeTrainingDrill).toBeNull();
    expect(state.party.map((pc) => pc.speedFt)).toEqual(baseSpeeds);

    // 5. Hire Coach Korrin (20 gp): Overnight Rest costs 1 slot + Drill Conditioning grants +2 extra Temp HP
    const hireKorrin = paddock.selectOrHireCornerCoach(state, 'coach-korrin');
    expect(hireKorrin.ok).toBe(true);
    state = hireKorrin.state;
    const slotsBeforeRest = state.paddockState.downtimeSlotsRemaining;
    const rested = paddock.performDowntimeRecovery(state, 'overnight');
    expect(rested.ok).toBe(true);
    state = rested.state;
    expect(state.paddockState.downtimeSlotsRemaining).toBe(slotsBeforeRest - 1);

    // 6. People's Champion Fund auto-terminates if story choice drops League Integrity below 0
    state = toggleCareerSponsor(state, 'wayfarers-guild').state; // release 1 to free slot
    state = { ...state, metaState: { ...state.metaState, crowdHype: 3 } };
    const signPeoples = toggleCareerSponsor(state, 'peoples-champion-fund');
    expect(signPeoples.ok).toBe(true);
    state = signPeoples.state;
    const shadyChoice = paddock.resolveActiveStoryChapter(state, 'ch1-take-quiet-tip');
    expect(shadyChoice.ok).toBe(true);
    state = shadyChoice.state;
    expect(state.paddockState.leagueIntegrity).toBeLessThan(0);
    expect(state.metaState.activeSponsorIds).not.toContain('peoples-champion-fund');
    expect(contracts.evaluateSponsorClauseEligibility(state, 'peoples-champion-fund', 'peoples-honorable-bell').eligible).toBe(false);

    // 7. Coach Vex adds +2 to total scouting bonus
    const hireVex = paddock.selectOrHireCornerCoach(state, 'coach-vex');
    expect(hireVex.ok).toBe(true);
    state = hireVex.state;
    expect(paddock.getTotalScoutingBonus(state)).toBeGreaterThanOrEqual(2);
  });
});
