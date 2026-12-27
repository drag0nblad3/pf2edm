import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { auditAdventurePathModule } from '../src/lib/campaigns/apFramework/audit';
import {
  compileAdventurePathCampaignState,
  compileEncounterSpec,
  computeEncounterSpecXp,
  dispatchApSubsystemAction,
  readApModuleState,
} from '../src/lib/campaigns/apFramework/compiler';
import { buildTileMap, initializeCombatants } from '../src/lib/combatEngine';
import { instantiateCreature } from '../src/lib/bestiary';
import { decideEnemyAction } from '../src/lib/rules/combat/enemyAI';
import { nativeEnemyDecisionRequest } from '../src/lib/rules/integration/enemyDecisionRequest';
import { chooseNativeEnemyActivity, routeNativeDamageRequest } from '../src/lib/rules/integration/nativeDamageRequest';
import { dispatchCombatAction, initialCombatantSnapshot, strikeRequest } from '../src/lib/rules/integration/basicCombatActions';
import { reconcileConditionDependencies } from '../src/lib/rules/integration/conditionDependencies';
import { book5Hazard } from '../src/data/campaigns/sunbough/book5Hazards';
import type { Combatant, CombatEncounterData, EnemyStatblock } from '../src/types/pf2e';
import { person } from '../scripts/fuzz-reaction-entries';
import { validateSessionModule } from '../src/lib/campaigns/sessionValidation';
import { resolveBattlemapAsset } from '../src/data/battlemapAssets';
import { SUNBOUGH_AP_MODULE } from '../src/data/campaigns/sunbough/module';
import {
  ALL_SUNBOUGH_BOOK5_MAPS,
  SUNBOUGH_BOOK5_MAPS,
} from '../src/data/campaigns/sunbough/maps';
import { SUNBOUGH_BOOK5_ENCOUNTERS } from '../src/data/campaigns/sunbough/encountersBook5';
import { SUNBOUGH_SESSION_16_RED_HORIZON_SEMESTER } from '../src/data/campaigns/sunbough/session16RedHorizonSemester';
import { SUNBOUGH_SESSION_17_HOLLOW_CATHEDRAL } from '../src/data/campaigns/sunbough/session17HollowCathedral';
import { SUNBOUGH_SESSION_18_AKITRA_AND_SELDA } from '../src/data/campaigns/sunbough/session18AkitraAndSelda';
import { SUNBOUGH_SESSION_19_MANDIBLES_OF_RUIN } from '../src/data/campaigns/sunbough/session19MandiblesOfRuin';
import {
  BOOK5_IOBANI_RELIC_GIFTS,
  BOOK5_PREP_TOPICS,
  BOOK5_RACE_LEGS,
  BOOK5_SELDA_DISTRICTS,
  BOOK5_SEMESTER_EVENTS,
  computeAlertReinforcementWaves,
  computeBoardingTier,
  computeFlightOutcome,
  computeIobaniGiftBonus,
  computeSeldaIntelTier,
  computeTotalPrepRp,
  computeTotalRacePoints,
  computeTotalSeldaRp,
  ensureBook5State,
} from '../src/data/campaigns/sunbough/book5RedHorizon';

const PAIZO_BOOK5_PI_FORBIDDEN: readonly string[] = [
  'Akiton',
  'Jatembe',
  'Seldo',
  'Formian',
  'Iobane',
  'Mpondo',
  'Dwandek',
  'Muradner',
  'Sprithe',
  'Tollvych',
  'Sparkeater',
  'Skartitch',
  'Tan-Takneh',
  'Sorshen',
  'Haibram',
  'Tahenkot',
  'Takulu',
  'Ahassunu',
  'Nhyira',
  'Magaambya',
  'Nantambu',
  'Mwangi',
  'Strength of Thousands',
  'King of Biting Ants',
  'Mandibles of Fate',
  'Vesicant Egg',
  'Doorway to the Red Star',
  'Golarion',
  'Urgathoa',
];

function runBook5Tests() {
  // 1. Validate full Books 1–5 AP module via AP framework auditor (0 errors)
  const audit = auditAdventurePathModule(SUNBOUGH_AP_MODULE);
  assert.equal(
    audit.valid,
    true,
    `SUNBOUGH_AP_MODULE audit failed: ${audit.errors.join(' | ')}`,
  );
  assert.ok(
    (SUNBOUGH_AP_MODULE.sessions?.length ?? 0) >= 19,
    'Expected at least 19 playable Sunbough sessions across Books 1–5+',
  );

  // 2. Verify all 14 custom gridless Book 5 battlemap assets exist on disk & carry scale metadata
  assert.equal(ALL_SUNBOUGH_BOOK5_MAPS.length, 14, 'Expected 14 custom gridless Book 5 maps (incl. A7–A8 towers, Scarlet Chasm split, Top/Lower airship)');
  for (const map of ALL_SUNBOUGH_BOOK5_MAPS) {
    assert.ok(
      map.url.startsWith('/assets/aistudio/b5_') && map.url.endsWith('.jpg'),
      `Expected dedicated Book 5 map asset URL for ${map.id}, got ${map.url}`,
    );
    const diskPath = path.join(process.cwd(), 'public', map.url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing custom Book 5 map on disk for ${map.id}: ${diskPath}`);
    assert.ok(map.originalGrid && map.originalGrid.includes('gridless'), `Map ${map.id} missing gridless scale metadata`);
    assert.equal(
      resolveBattlemapAsset(map.url, 16),
      map.url,
      `resolveBattlemapAsset must preserve Book 5 map URL for "${map.id}"`,
    );
  }
  assert.equal(SUNBOUGH_BOOK5_MAPS.courtyardParley.gridWidth, 24);
  assert.equal(SUNBOUGH_BOOK5_MAPS.courtyardParley.gridHeight, 32);
  assert.equal(SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridWidth, 30);
  assert.equal(SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.gridHeight, 40);
  assert.equal(SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.gridWidth, 24);
  assert.equal(SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.gridHeight, 16);
  assert.equal(SUNBOUGH_BOOK5_MAPS.scarletChasmRift.gridWidth, 24);
  assert.equal(SUNBOUGH_BOOK5_MAPS.scarletChasmRift.gridHeight, 32);
  assert.equal(SUNBOUGH_BOOK5_MAPS.mandiblesTopDeck.gridWidth, 24);
  assert.equal(SUNBOUGH_BOOK5_MAPS.mandiblesTopDeck.gridHeight, 36);
  assert.equal(SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridWidth, 24);
  assert.equal(SUNBOUGH_BOOK5_MAPS.mandiblesLowerDeck.gridHeight, 36);

  // 3. Verify all 29 Book 5 encounters compile cleanly with pinned compendium IDs & exact PF2e XP bands
  assert.equal(SUNBOUGH_BOOK5_ENCOUNTERS.length, 29, 'Expected 29 Book 5 tactical encounters');
  const seenEncounterIds = new Set<string>();
  for (const spec of SUNBOUGH_BOOK5_ENCOUNTERS) {
    assert.ok(!seenEncounterIds.has(spec.id), `Duplicate encounter id "${spec.id}"`);
    seenEncounterIds.add(spec.id);
    const xp = computeEncounterSpecXp(spec);
    assert.deepEqual(xp.unresolvedCreatureIds, [], `Unresolved creatures in "${spec.id}"`);
    if (spec.expectedSeverity) {
      assert.equal(
        xp.severity,
        spec.expectedSeverity,
        `Encounter "${spec.id}" XP (${xp.totalXp}) severity mismatch: expected ${spec.expectedSeverity}, got ${xp.severity}`,
      );
    }
    const compiled = compileEncounterSpec(spec);
    assert.ok(compiled.enemies.length >= 1, `Encounter "${spec.id}" must spawn enemies`);
    assert.ok(compiled.pcSpawns.length >= 4, `Encounter "${spec.id}" must have >= 4 PC spawns`);
    for (const c of spec.creatures) {
      assert.ok(
        c.spawnX >= 0 && c.spawnX < compiled.gridWidth && c.spawnY >= 0 && c.spawnY < compiled.gridHeight,
        `Creature ${c.id} in ${spec.id} out of grid bounds (${c.spawnX},${c.spawnY}) for ${compiled.gridWidth}x${compiled.gridHeight}`,
      );
    }
  }

  // 4. Validate all 4 Book 5 sessions (S16–S19) cleanly
  const book5Sessions = [
    SUNBOUGH_SESSION_16_RED_HORIZON_SEMESTER,
    SUNBOUGH_SESSION_17_HOLLOW_CATHEDRAL,
    SUNBOUGH_SESSION_18_AKITRA_AND_SELDA,
    SUNBOUGH_SESSION_19_MANDIBLES_OF_RUIN,
  ];
  for (const [idx, session] of book5Sessions.entries()) {
    assert.equal(session.sessionNumber, 16 + idx, `Expected sessionNumber ${16 + idx}`);
    const report = validateSessionModule(session);
    assert.equal(
      report.valid,
      true,
      `Session ${session.sessionNumber} validation failed: ${report.errors.join(' | ')}`,
    );
  }

  // 5. Exercise full Book 5 Red Horizon subsystem end-to-end
  assert.equal(BOOK5_PREP_TOPICS.length, 3);
  assert.equal(BOOK5_SEMESTER_EVENTS.length, 9);
  assert.equal(BOOK5_IOBANI_RELIC_GIFTS.length, 4);
  assert.equal(BOOK5_SELDA_DISTRICTS.length, 3);
  assert.equal(BOOK5_RACE_LEGS.length, 4);

  let campaign = compileAdventurePathCampaignState(
    SUNBOUGH_AP_MODULE,
    'Horizon Test Cohort',
  );

  const dispatch = (action: { readonly type: string; readonly [key: string]: unknown }) => {
    const res = dispatchApSubsystemAction(
      SUNBOUGH_AP_MODULE,
      campaign,
      'book5-red-horizon',
      action,
    );
    assert.equal(res.ok, true, `Action ${action.type} failed: ${res.reason}`);
    campaign = res.campaign;
    return res;
  };

  // Preparatory Research mastery (crit success -> 2/2 RP + 30 XP each)
  for (const topic of BOOK5_PREP_TOPICS) {
    dispatch({
      type: 'LOG_PREP_RESEARCH',
      topicId: topic.id,
      characterName: 'Zuri',
      skill: topic.skills[0],
      d20: 20,
      modifier: 30,
      useLoreDc: true,
    });
  }
  let b5 = ensureBook5State(readApModuleState(SUNBOUGH_AP_MODULE, campaign)!);
  assert.equal(computeTotalPrepRp(b5), 6, 'Expected 6/6 Preparatory Research Points');
  assert.ok(campaign.worldFlags.includes('s16_all_prep_research_complete'));

  // Reject duplicate research once maxed
  const dupPrep = dispatchApSubsystemAction(
    SUNBOUGH_AP_MODULE,
    campaign,
    'book5-red-horizon',
    {
      type: 'LOG_PREP_RESEARCH',
      topicId: 'crimson-gate',
      characterName: 'Zuri',
      skill: 'Academia Lore',
      d20: 15,
      modifier: 25,
      useLoreDc: true,
    },
  );
  assert.equal(dupPrep.ok, false, 'Maxed prep topic must reject extra rolls');

  // Driving Lore retraining + Airship 3-phase Ace Trial + Airship Naming
  dispatch({ type: 'RETRAIN_DRIVING_LORE', characterName: 'Zuri' });
  for (const phase of [1, 2, 3] as const) {
    dispatch({
      type: 'RUN_FLIGHT_PHASE',
      phase,
      characterName: 'Zuri',
      d20: 20,
      modifier: 30,
    });
  }
  dispatch({ type: 'NAME_AIRSHIP', name: 'Sunbough Star-Swift' });
  b5 = ensureBook5State(readApModuleState(SUNBOUGH_AP_MODULE, campaign)!);
  assert.equal(b5.flightPoints, 15);
  assert.equal(computeFlightOutcome(b5.flightPoints).tier, 'ace');
  assert.equal(b5.airshipName, 'Sunbough Star-Swift');
  assert.ok(b5.semesterEventsCompleted.includes('first-flight'));

  // Pranksters Seminar & Prism-Divination Ritual
  dispatch({ type: 'RUN_SEMINAR_CHECK', characterName: 'Zuri', tone: 'responsible', d20: 20, modifier: 30 });
  dispatch({ type: 'RUN_SEMINAR_CHECK', characterName: 'Zuri', tone: 'responsible', d20: 15, modifier: 25 });
  dispatch({ type: 'RUN_PRISM_RITUAL', characterName: 'Zuri', d20: 20, modifier: 30 });
  dispatch({ type: 'RUN_PRISM_RITUAL', characterName: 'Zuri', d20: 15, modifier: 25 });
  b5 = ensureBook5State(readApModuleState(SUNBOUGH_AP_MODULE, campaign)!);
  assert.ok(b5.seminarLessonPoints >= 3);
  assert.equal(b5.queenSorshaContacted, true);

  // Iobani Relic Gifts (+8 max) & Diplomacy to Friendly (reveals Koride theft)
  for (const gift of BOOK5_IOBANI_RELIC_GIFTS) {
    dispatch({ type: 'PRESENT_IOBANI_GIFT', giftId: gift.id });
  }
  b5 = ensureBook5State(readApModuleState(SUNBOUGH_AP_MODULE, campaign)!);
  assert.equal(computeIobaniGiftBonus(b5), 8);
  dispatch({ type: 'NEGOTIATE_IOBANI', characterName: 'Zuri', d20: 20, modifier: 30 });
  b5 = ensureBook5State(readApModuleState(SUNBOUGH_AP_MODULE, campaign)!);
  assert.equal(b5.iobaniAttitude, 'Friendly');
  assert.equal(b5.korideTheftRevealed, true);

  // Cathedral progress + Soul-Page Destruction + Open Crimson Gate
  dispatch({
    type: 'UPDATE_CATHEDRAL_PROGRESS',
    demilichTestPassed: true,
    tollvenFreed: true,
    dwandorDefeated: true,
    dwandorSoulPageDestroyed: true,
  });
  dispatch({ type: 'OPEN_CRIMSON_GATE', characterName: 'Zuri', d20: 20, modifier: 30 });
  b5 = ensureBook5State(readApModuleState(SUNBOUGH_AP_MODULE, campaign)!);
  assert.equal(b5.cathedralCleared, true);
  assert.equal(b5.gateOpened, true);

  // Hall of Clarity wards + Selda 15/15 RP (prisoner reveal) + Diplomatic Truce
  for (const sector of ['b2-bythos', 'b3-hatred', 'b5-maruts', 'b6-ravager'] as const) {
    dispatch({ type: 'CLEAR_CLARITY_WARD', sector });
  }
  for (const district of BOOK5_SELDA_DISTRICTS) {
    for (let i = 0; i < 3; i += 1) {
      dispatch({
        type: 'RESEARCH_SELDA_DISTRICT',
        districtId: district.id,
        characterName: 'Zuri',
        skill: district.skills[0],
        d20: 20,
        modifier: 30,
      });
    }
  }
  dispatch({ type: 'RESOLVE_SELDA_FEUD', resolution: 'truce', sandSkimmers: 4 });
  b5 = ensureBook5State(readApModuleState(SUNBOUGH_AP_MODULE, campaign)!);
  assert.equal(b5.echoesFreed, true);
  assert.equal(computeTotalSeldaRp(b5), 15);
  assert.equal(computeSeldaIntelTier(15).tier, 5);
  assert.equal(b5.prisonerIdentityRevealed, true);
  assert.equal(b5.sandSkimmersOwned, 4);

  // 4-Leg Sand-Skimmer Pursuit with Speed Boost -> Unnoticed Choice Boarding (32/32 RP)
  for (const leg of BOOK5_RACE_LEGS) {
    dispatch({
      type: 'RUN_RACE_LEG',
      legId: leg.id,
      characterName: 'Zuri',
      skill: 'Driving Lore',
      d20: 20,
      modifier: 30,
      useSpeedBoost: true,
      useDrivingLoreDc: true,
    });
  }
  b5 = ensureBook5State(readApModuleState(SUNBOUGH_AP_MODULE, campaign)!);
  assert.equal(computeTotalRacePoints(b5), 32);
  assert.equal(b5.fuelDaysRemaining, 6, '4 legs × (1 travel + 1 speed boost) = 8 fuel spent -> 6 left');
  assert.equal(b5.airshipBoardingTier, 'unnoticed-choice');
  assert.equal(computeBoardingTier(24).tier, 'unnoticed-choice');
  assert.equal(computeBoardingTier(14).tier, 'unnoticed-main-deck');
  assert.equal(computeBoardingTier(5).tier, 'high-alert-main-deck');
  assert.equal(computeBoardingTier(0).tier, 'cliffside-intercept');

  // Airship High Alert Clock -> Chitin Queen Liberation -> First Sun-Mage Pact -> Sovereign Finale
  dispatch({ type: 'UPDATE_AIRSHIP_STATE', highAlertActive: true, advanceAlertMinutes: 60 });
  b5 = ensureBook5State(readApModuleState(SUNBOUGH_AP_MODULE, campaign)!);
  assert.equal(computeAlertReinforcementWaves(b5.alertReinforcementMinutes, false).mageslayersMatured, 6);

  dispatch({
    type: 'UPDATE_AIRSHIP_STATE',
    labSabotageDiscovered: true,
    rejuvenationPodsUsed: true,
    firstSunMagePact: true,
    chitinQueenFreed: true,
    sovereignDefeated: true,
    returnedToSunbough: true,
  });
  b5 = ensureBook5State(readApModuleState(SUNBOUGH_AP_MODULE, campaign)!);
  assert.equal(computeAlertReinforcementWaves(b5.alertReinforcementMinutes, b5.chitinQueenFreed).wavesSpawned, 0);
  assert.equal(b5.sovereignDefeated, true);
  assert.ok(campaign.worldFlags.includes('s19_book5_complete'));

  // 6. Strict Zero Paizo Product Identity check across all Book 5 source files
  const book5Files = [
    'src/data/campaigns/sunbough/book5RedHorizon.ts',
    'src/data/campaigns/sunbough/encountersBook5.ts',
    'src/data/campaigns/sunbough/session16RedHorizonSemester.ts',
    'src/data/campaigns/sunbough/session17HollowCathedral.ts',
    'src/data/campaigns/sunbough/session18AkitraAndSelda.ts',
    'src/data/campaigns/sunbough/session19MandiblesOfRuin.ts',
    'src/components/ap/SunboughBook5HorizonPanel.tsx',
  ];
  for (const relPath of book5Files) {
    const content = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    for (const forbidden of PAIZO_BOOK5_PI_FORBIDDEN) {
      const re = new RegExp(`\\b${forbidden.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      assert.ok(
        !re.test(content),
        `Zero-PI violation: found forbidden term "${forbidden}" in ${relPath}`,
      );
    }
  }

  console.log(
    `PASS: Book 5 (Doorway to the Red Horizon) — 19 AP sessions audited, 12 Book 5 placeholder/scale maps verified, 29 Book 5 encounters exact XP & bounds, full subsystem & Zero-PI checks passed!`,
  );
}

/** One foe at (10,10) facing three heroes in a row, and one action of its turn. */
function duel(enemy: EnemyStatblock) {
  const encounter = { id: 'duel', title: 'Duel', gridWidth: 30, gridHeight: 30, ambientLight: 'bright', terrainTiles: [], pcSpawns: [], flagEffects: [], enemies: [enemy] } as unknown as CombatEncounterData;
  const tileMap = buildTileMap([]);
  const me = { ...initializeCombatants([], encounter, []).find((c) => c.side === 'enemy')!, x: 10, y: 10, zFt: 0, actionsRemaining: 3 } as Combatant;
  const heroes = [0, 1, 2].map((i) => person({
    id: 'hero-' + i, name: 'Hero ' + i, side: 'pc', x: 12, y: 9 + i, zFt: 0, level: 15, ac: 38, currentHp: 900, maxHp: 900,
    conditions: [], reactionAvailable: false, immunities: [], resistances: [], weaknesses: [], saves: { fortitude: 20, reflex: 20, will: 20 },
  }));
  const strike = { encounter, tileMap, lightSources: [], darknessZones: [], round: 1, turnOwnerId: me.id, nowSeconds: 0, defensiveWindows: true, outcomeWindows: true } as never;
  return { me, encounter, tileMap, strike, geometry: { encounter, tileMap, strike } as never, start: initialCombatantSnapshot([me, ...heroes]) };
}

function runHazardRoutines() {
  { // The auto-turret shoots three different heroes, the last as well aimed as the first.
    const d = duel(book5Hazard('autoTurret', 'turret', 'Turret', 10, 10));
    let snapshot = d.start;
    const shot: string[] = [], bonuses: number[] = [];
    for (let i = 0; i < 3; i++) {
      const me = snapshot.state.find((c) => c.id === d.me.id)!;
      const request = nativeEnemyDecisionRequest('shot-' + i, me, decideEnemyAction(me, [...snapshot.state], d.encounter, d.tileMap, 1, [], [], d.geometry, () => 0.5))!;
      assert.equal(request.actionId, 'basic:strike');
      const before = snapshot, run = dispatchCombatAction(snapshot, request, snapshot.revision, d.geometry, { next: () => 0.45 });
      snapshot = run.snapshot;
      shot.push(request.targetIds![0]);
      const target = (s: typeof snapshot) => s.state.find((c) => c.id === request.targetIds![0])!;
      bonuses.push(target(before).currentHp - target(snapshot).currentHp);
    }
    assert.equal(new Set(shot).size, 3, 'never the same hero twice in a turn');
    assert.ok(bonuses.every((n) => n > 0 && n === bonuses[0]), 'a roll of 10 hits AC 38 every time: no multiple attack penalty');
  }
  { // The entropy choir sings to three different heroes in one turn.
    const d = duel(book5Hazard('entropyChoir', 'choir', 'Choir', 10, 10));
    let snapshot = d.start;
    for (let i = 0; i < 3; i++) {
      const request = chooseNativeEnemyActivity(snapshot, d.me.id, 'song-' + i, d.strike)!;
      const run = routeNativeDamageRequest(snapshot, request, d.strike, { next: () => 0.45 })!.route;
      assert.ok(run.kind === 'native' && run.result.status === 'completed');
      snapshot = run.result.snapshot;
    }
    assert.deepEqual(snapshot.state.filter((c) => c.side === 'pc').map((c) => c.currentHp < 900), [true, true, true]);
    assert.equal(chooseNativeEnemyActivity(initialCombatantSnapshot(snapshot.state.map((c) => (c.id === d.me.id ? { ...c, actionsRemaining: 1 } : c))), d.me.id, 'song-3', d.strike), undefined, 'nobody is left to sing to this round');
  }
  { // The Sovereign's tendril deals only persistent damage, and its victim is Clumsy for as long as that lasts.
    const d = duel(instantiateCreature({ compendiumId: 'strength-of-thousands-bestiary:waXVDOOvff9GtAbq', id: 'sovereign', spawnX: 10, spawnY: 10 }));
    const run = dispatchCombatAction(d.start, strikeRequest('tendril', d.me.id, 'hero-1', d.me.weapons[0].id), 0, d.geometry, { next: () => 0.45 });
    const hero = run.snapshot.state.find((c) => c.id === 'hero-1')!;
    assert.deepEqual([hero.currentHp, hero.conditions.map((c) => [c.name, c.damageFormula ?? c.value])], [900, [['Persistent Damage', '4d10+15'], ['Clumsy', 1]]]);
    assert.deepEqual(reconcileConditionDependencies(hero.conditions.filter((c) => c.name !== 'Persistent Damage')), []);
  }
}

runBook5Tests();
runHazardRoutines();
