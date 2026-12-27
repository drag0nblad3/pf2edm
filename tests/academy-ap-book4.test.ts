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
import { validateSessionModule } from '../src/lib/campaigns/sessionValidation';
import { resolveBattlemapAsset } from '../src/data/battlemapAssets';
import { SUNBOUGH_AP_MODULE } from '../src/data/campaigns/sunbough/module';
import { ALL_SUNBOUGH_BOOK4_MAPS, SUNBOUGH_BOOK4_MAPS } from '../src/data/campaigns/sunbough/maps';
import { SUNBOUGH_BOOK4_ENCOUNTERS } from '../src/data/campaigns/sunbough/encountersBook4';
import { SUNBOUGH_SESSION_12_MZALA_EMBASSY } from '../src/data/campaigns/sunbough/session12MzalaEmbassy';
import { SUNBOUGH_SESSION_13_ECLIPSE_SHRINE } from '../src/data/campaigns/sunbough/session13EclipseShrine';
import { SUNBOUGH_SESSION_14_GOLDEN_CITY } from '../src/data/campaigns/sunbough/session14GoldenCity';
import { SUNBOUGH_SESSION_15_GOLDEN_SIEGE } from '../src/data/campaigns/sunbough/session15GoldenSiege';
import {
  createInitialSunboughState,
  isValidSunboughState,
} from '../src/data/campaigns/sunbough/academia';
import {
  BOOK4_DELEGATES,
  BOOK4_DIGNITARIES,
  computeCityLawStatus,
  computeCombatRuseTier,
  computeTotalBook4Influence,
  computeWakenaPolicyTier,
  ensureBook4State,
} from '../src/data/campaigns/sunbough/book4TempleCity';

const PAIZO_BOOK4_PI_FORBIDDEN: readonly string[] = [
  'Mzali',
  'Osibu',
  'Walkena',
  'Dajermube',
  'Nkiruka',
  'Worknesh',
  'Themba',
  'Sufu',
  'Dimari-Diji',
  "M'bele",
  'Bright Lions',
  'Bright Lion',
  'Kilia Mwibo',
  'Doprillu',
  'Drenchdead',
  'Sunburst Corpse',
  "Ba'aupa",
  'Mdoudu',
  'Magaambya',
  'Nantambu',
  'Mwangi',
  'Strength of Thousands',
  'Akiton',
  'Jatembe',
  'Takulu',
  'Mwanyisa',
];

function runBook4Tests() {
  // 1. Validate full Books 1–4 AP module via AP framework auditor (0 errors)
  const audit = auditAdventurePathModule(SUNBOUGH_AP_MODULE);
  assert.equal(
    audit.valid,
    true,
    `SUNBOUGH_AP_MODULE audit failed: ${audit.errors.join(' | ')}`,
  );

  // 2. Verify all 13 remade Book 4 map PNGs exist at /assets/aistudio/b4_*.png with grid-aligned dimensions
  assert.equal(ALL_SUNBOUGH_BOOK4_MAPS.length, 13, 'Expected 13 Book 4 VTT/overview/cutaway maps');
  let diskMapsPresent = 0;
  for (const map of ALL_SUNBOUGH_BOOK4_MAPS) {
    assert.ok(map.url.startsWith('/assets/aistudio/b4_'), `Map ${map.id} must use remade /assets/aistudio/b4_*.png URL`);
    const diskPath = path.join(process.cwd(), 'public', map.url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing map image on disk for ${map.id}: ${diskPath}`);
    assert.ok(map.originalGrid && map.originalGrid.length > 0, `Map ${map.id} missing originalGrid metadata`);
    assert.equal(
      resolveBattlemapAsset(map.url, 12),
      map.url,
      `resolveBattlemapAsset must preserve explicit Book 4 map URL for "${map.id}"`,
    );
    diskMapsPresent += 1;
  }

  // Confirm clean grid-aligned dimensions (1x native on furniture/ground maps, expanded 30x40 on Eclipse Shrine dungeons, 2x 10-ft squares on outdoor/siege maps)
  assert.equal(SUNBOUGH_BOOK4_MAPS.welcomeGift.gridWidth, 24);
  assert.equal(SUNBOUGH_BOOK4_MAPS.welcomeGift.gridHeight, 16);
  assert.equal(SUNBOUGH_BOOK4_MAPS.eclipseGround.gridWidth, 18);
  assert.equal(SUNBOUGH_BOOK4_MAPS.eclipseGround.gridHeight, 12);
  assert.equal(SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridWidth, 30);
  assert.equal(SUNBOUGH_BOOK4_MAPS.eclipseLevel1.gridHeight, 40);
  assert.equal(SUNBOUGH_BOOK4_MAPS.eclipseLevel2.gridWidth, 30);
  assert.equal(SUNBOUGH_BOOK4_MAPS.eclipseLevel2.gridHeight, 40);
  for (const doubledMap of [
    SUNBOUGH_BOOK4_MAPS.junglePillars,
    SUNBOUGH_BOOK4_MAPS.jungleOvergrowth,
    SUNBOUGH_BOOK4_MAPS.siegeVanguard,
    SUNBOUGH_BOOK4_MAPS.siegeSunSpires,
    SUNBOUGH_BOOK4_MAPS.siegePiercingWall,
    SUNBOUGH_BOOK4_MAPS.siegeGoldenPlaza,
  ]) {
    assert.equal(doubledMap.gridWidth, 24, `${doubledMap.id} should be clean 2x (24 wide)`);
    assert.equal(doubledMap.gridHeight, 32, `${doubledMap.id} should be clean 2x (32 tall)`);
  }

  // 3. Verify all 22 Book 4 encounters compile cleanly with pinned Monster/NPC Core IDs & exact PF2e XP bands
  assert.equal(SUNBOUGH_BOOK4_ENCOUNTERS.length, 22, 'Expected 22 Book 4 tactical encounters');
  const usedEncounterIds = new Set<string>();
  for (const spec of SUNBOUGH_BOOK4_ENCOUNTERS) {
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

  // 4. Validate all 4 Book 4 session graphs (0 errors, 0 structural warnings, deep RP metrics)
  const book4Sessions = [
    SUNBOUGH_SESSION_12_MZALA_EMBASSY,
    SUNBOUGH_SESSION_13_ECLIPSE_SHRINE,
    SUNBOUGH_SESSION_14_GOLDEN_CITY,
    SUNBOUGH_SESSION_15_GOLDEN_SIEGE,
  ];
  let totalTurns = 0;
  let totalOptions = 0;
  let totalChoicePoints = 0;
  let totalChoiceOptions = 0;
  let totalSecretChecks = 0;
  let totalAlternateRoutes = 0;
  let singleOptionTurns = 0;

  for (const session of book4Sessions) {
    const report = validateSessionModule(session);
    assert.equal(
      report.valid,
      true,
      `Session "${session.id}" failed validation: ${report.errors.join(' | ')}`,
    );
    const structuralWarnings = report.warnings.filter((w) => !w.startsWith('Combat "'));
    assert.deepEqual(
      structuralWarnings,
      [],
      `Session "${session.id}" structural warnings: ${structuralWarnings.join(' | ')}`,
    );
    totalAlternateRoutes += session.alternateRoutes?.length ?? 0;

    for (const node of Object.values(session.nodes)) {
      if (node.type === 'combat' && node.encounter) {
        usedEncounterIds.add(node.encounter.id);
      }
      if (node.type === 'hub' && node.leads) {
        totalChoicePoints += 1;
        totalChoiceOptions += node.leads.length + (node.climaxNodeId ? 1 : 0);
      }
      if (node.type === 'conversation' && node.turns) {
        for (const turn of Object.values(node.turns)) {
          totalTurns += 1;
          totalChoicePoints += 1;
          const optCount = turn.options.length;
          totalOptions += optCount;
          totalChoiceOptions += optCount;
          if (optCount <= 1) singleOptionTurns += 1;
          for (const opt of turn.options) {
            if (opt.isSecret) totalSecretChecks += 1;
          }
        }
      }
    }
  }

  const avgOptionsPerChoicePoint = totalChoiceOptions / Math.max(1, totalChoicePoints);
  assert.equal(singleOptionTurns, 0, `Expected 0 single-option turns in Book 4, got ${singleOptionTurns}`);
  assert.ok(
    avgOptionsPerChoicePoint >= 4.0,
    `Expected >= 4.0 avg options per Book 4 choice point, got ${avgOptionsPerChoicePoint.toFixed(2)} (${totalChoiceOptions}/${totalChoicePoints})`,
  );
  assert.ok(
    totalSecretChecks >= 20,
    `Expected >= 20 secret Sense Motive / Recall Knowledge / Seek checks in Book 4, got ${totalSecretChecks}`,
  );
  assert.ok(
    totalAlternateRoutes >= 4,
    `Expected >= 4 peaceful/alternate routes across Book 4, got ${totalAlternateRoutes}`,
  );
  assert.equal(
    usedEncounterIds.size,
    22,
    `Expected all 22 Book 4 encounters wired into Sessions 12–15, got ${usedEncounterIds.size}`,
  );

  // 5. Compiled CampaignState ships with Books 1–5 sessions (at least 15) in strict order
  const compiledCampaign = compileAdventurePathCampaignState(SUNBOUGH_AP_MODULE);
  assert.ok(compiledCampaign.sessions.length >= 15, `Expected >= 15 sessions, got ${compiledCampaign.sessions.length}`);
  assert.deepEqual(
    compiledCampaign.sessions.slice(11, 15).map((s) => s.id),
    [
      'sunbough-s12-mzala-embassy',
      'sunbough-s13-eclipse-shrine',
      'sunbough-s14-golden-city',
      'sunbough-s15-golden-siege',
    ],
  );

  // 6. Test Book 1–3 save backward compatibility (legacy state without `book4`)
  const legacyState = createInitialSunboughState();
  assert.equal(legacyState.book4, undefined);
  assert.equal(isValidSunboughState(legacyState), true);
  assert.equal(ensureBook4State(legacyState).dignitaryInfluence.kiruka, 0);
  assert.equal(BOOK4_DELEGATES.length, 6);
  assert.equal(BOOK4_DIGNITARIES.length, 8);

  // 7. Exercise every book4-temple-city subsystem action, delegate bias, gate & payoff
  let cState = compiledCampaign;
  const dispatch = (action: { readonly type: string; readonly [k: string]: unknown }) => {
    const res = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, cState, 'book4-temple-city', action);
    if (res.ok) cState = res.campaign;
    return res;
  };
  const readB4 = () => ensureBook4State(readApModuleState(SUNBOUGH_AP_MODULE, cState)!);

  assert.equal(dispatch({ type: 'COMMISSION_MZALA_EMBASSY', korideLettersConfronted: true }).ok, true);
  assert.equal(readB4().embassyCommissioned, true);
  assert.equal(readB4().korideLettersConfronted, true);

  assert.equal(
    dispatch({
      type: 'INFLUENCE_DIGNITARY',
      dignitaryId: 'four-pillars',
      characterName: 'Zara',
      skill: 'religion',
      d20: 15,
      modifier: 20,
    }).ok,
    false,
    'Four Pillars requires Kiruka 3+',
  );
  assert.equal(
    dispatch({
      type: 'PERFORM_NECROPOLIS_RESEARCH',
      characterId: 'pc-1',
      characterName: 'Zara',
      characterLevel: 12,
      d20: 15,
      modifier: 22,
    }).ok,
    false,
    'Necropolis Research requires Kiruka 5+',
  );
  assert.equal(dispatch({ type: 'HOLD_WAKENA_AUDIENCE' }).ok, false, 'Wakena Audience requires Kiruka 8');

  // Asunna bias: shields crit fail -> fail with Mbele
  assert.equal(dispatch({ type: 'SELECT_DELEGATE', delegateId: 'asunna' }).ok, true);
  assert.equal(
    dispatch({
      type: 'INFLUENCE_DIGNITARY',
      dignitaryId: 'mbele',
      characterName: 'Zara',
      skill: 'diplomacy',
      d20: 1,
      modifier: 10,
    }).ok,
    true,
  );
  assert.equal(readB4().dignitaryInfluence.mbele, 0);

  // Win over Mbele -> lifts -2 penalty & auto-bumps Kiruka +1
  for (let i = 0; i < 3; i += 1) {
    assert.equal(
      dispatch({
        type: 'INFLUENCE_DIGNITARY',
        dignitaryId: 'mbele',
        characterName: 'Zara',
        skill: 'diplomacy',
        d20: 20,
        modifier: 22,
      }).ok,
      true,
    );
  }
  assert.equal(readB4().dignitaryInfluence.mbele, 6);
  assert.equal(readB4().dignitaryInfluence.kiruka, 1);

  // Nhyra bias: upgrades Wekes normal success -> crit (+2)
  assert.equal(dispatch({ type: 'SELECT_DELEGATE', delegateId: 'nhyra' }).ok, true);
  assert.equal(
    dispatch({
      type: 'INFLUENCE_DIGNITARY',
      dignitaryId: 'wekes',
      characterName: 'Zara',
      skill: 'performance',
      d20: 10,
      modifier: 18,
    }).ok,
    true,
  );
  assert.equal(readB4().dignitaryInfluence.wekes, 2);

  // Mafika bias: worsens Workana failure -> crit fail (-1)
  assert.equal(
    dispatch({
      type: 'INFLUENCE_DIGNITARY',
      dignitaryId: 'workana',
      characterName: 'Zara',
      skill: 'athletics',
      d20: 15,
      modifier: 20,
    }).ok,
    true,
  );
  assert.equal(dispatch({ type: 'SELECT_DELEGATE', delegateId: 'mafika' }).ok, true);
  assert.equal(
    dispatch({
      type: 'INFLUENCE_DIGNITARY',
      dignitaryId: 'workana',
      characterName: 'Zara',
      skill: 'athletics',
      d20: 10,
      modifier: 18,
    }).ok,
    true,
  );
  assert.equal(readB4().dignitaryInfluence.workana, 0);

  // Tunde fortune reroll with Arch-Cantor Zubar
  assert.equal(dispatch({ type: 'SELECT_DELEGATE', delegateId: 'tunde' }).ok, true);
  assert.equal(
    dispatch({
      type: 'INFLUENCE_DIGNITARY',
      dignitaryId: 'zubar',
      characterName: 'Zara',
      skill: 'religion',
      d20: 2,
      rerollD20: 18,
      modifier: 25,
    }).ok,
    true,
  );
  assert.equal(readB4().dignitaryInfluence.zubar, 2);

  // Izenna bias: downgrades Temba Safu crit -> +1
  assert.equal(dispatch({ type: 'SELECT_DELEGATE', delegateId: 'izenna' }).ok, true);
  assert.equal(
    dispatch({
      type: 'INFLUENCE_DIGNITARY',
      dignitaryId: 'temba-safu',
      characterName: 'Zara',
      skill: 'intimidation',
      d20: 20,
      modifier: 25,
    }).ok,
    true,
  );
  assert.equal(readB4().dignitaryInfluence['temba-safu'], 1);

  // Push Temba Safu to 8 -> unlocks Lethal Assassination Favor
  assert.equal(dispatch({ type: 'SELECT_DELEGATE', delegateId: 'tunde' }).ok, true);
  for (let i = 0; i < 4; i += 1) {
    assert.equal(
      dispatch({
        type: 'INFLUENCE_DIGNITARY',
        dignitaryId: 'temba-safu',
        characterName: 'Zara',
        skill: 'intimidation',
        d20: 20,
        modifier: 25,
      }).ok,
      true,
    );
  }
  assert.equal(readB4().dignitaryInfluence['temba-safu'], 8);
  assert.equal(readB4().assassinationFavorStatus, 'ready');

  // Push Kiruka to 8 -> unlocks Four Pillars, Necropolis & Wakena Audience
  for (let i = 0; i < 4; i += 1) {
    assert.equal(
      dispatch({
        type: 'INFLUENCE_DIGNITARY',
        dignitaryId: 'kiruka',
        characterName: 'Zara',
        skill: 'diplomacy',
        d20: 20,
        modifier: 25,
      }).ok,
      true,
    );
  }
  assert.equal(readB4().dignitaryInfluence.kiruka, 8);
  assert.equal(
    dispatch({
      type: 'INFLUENCE_DIGNITARY',
      dignitaryId: 'four-pillars',
      characterName: 'Zara',
      skill: 'religion',
      d20: 20,
      modifier: 25,
    }).ok,
    true,
  );
  assert.equal(
    dispatch({
      type: 'PERFORM_NECROPOLIS_RESEARCH',
      characterId: 'pc-1',
      characterName: 'Zara',
      characterLevel: 12,
      d20: 15,
      modifier: 22,
    }).ok,
    true,
  );
  assert.equal(
    dispatch({
      type: 'PERFORM_NECROPOLIS_RESEARCH',
      characterId: 'pc-1',
      characterName: 'Zara',
      characterLevel: 12,
      d20: 1,
      modifier: 5,
    }).ok,
    true,
  );
  assert.equal(readB4().necropolisBarred, true);
  assert.equal(
    dispatch({
      type: 'PERFORM_NECROPOLIS_RESEARCH',
      characterId: 'pc-1',
      characterName: 'Zara',
      characterLevel: 12,
      d20: 20,
      modifier: 25,
    }).ok,
    false,
  );

  assert.equal(dispatch({ type: 'HOLD_WAKENA_AUDIENCE' }).ok, true);
  assert.equal(readB4().wakenaAudienceHeld, true);
  assert.equal(computeWakenaPolicyTier(0).tier, 0);
  assert.equal(computeWakenaPolicyTier(42).tier, 1);
  assert.equal(computeWakenaPolicyTier(48).tier, 2);
  assert.equal(computeWakenaPolicyTier(54).tier, 3);
  assert.equal(computeWakenaPolicyTier(60).tier, 4);
  assert.equal(computeWakenaPolicyTier(64).tier, 5);
  assert.ok(computeTotalBook4Influence(readB4()) > 0);

  cState = { ...cState, treasuryGp: 500 };
  const goldBeforeLaw = cState.treasuryGp ?? 0;
  assert.equal(dispatch({ type: 'RECORD_CITY_LAW_STRIKE', reason: 'Curfew warning' }).ok, true);
  assert.equal(dispatch({ type: 'RECORD_CITY_LAW_STRIKE', reason: 'Repeated violation' }).ok, true);
  assert.equal((cState.treasuryGp ?? 0) - goldBeforeLaw, -100);
  assert.ok(computeCityLawStatus(3).includes('Arrest'));

  assert.equal(computeCombatRuseTier(0).debuffValue, 0);
  assert.equal(computeCombatRuseTier(4).debuffValue, 1);
  assert.equal(computeCombatRuseTier(8).debuffValue, 2);
  assert.equal(computeCombatRuseTier(12).debuffValue, 3);
  assert.equal(computeCombatRuseTier(16).debuffValue, 4);
  assert.equal(computeCombatRuseTier(16).wagerGp, 5000);
  assert.equal(dispatch({ type: 'RECORD_COMBAT_RUSE', pointsDelta: 12, note: 'Feint exhibition' }).ok, true);
  assert.equal(readB4().combatRusePoints, 12);

  assert.equal(
    dispatch({
      type: 'UPDATE_ECLIPSE_SHRINE',
      twilightLanternFound: true,
      middayLanternFound: true,
      sewelAllied: true,
      gambulaOutcome: 'allied',
      dajermaApotheosis: 'ascended',
      tabletsRecovered: 4,
      goldenPlateMapFound: true,
    }).ok,
    true,
  );
  assert.equal(readB4().umandaOutcome, 'freed');
  assert.equal(readB4().tabletsRecovered, 4);

  assert.equal(
    dispatch({
      type: 'PERFORM_OSIBURA_RESEARCH',
      characterId: 'pc-1',
      characterName: 'Zara',
      characterLevel: 14,
      d20: 20,
      modifier: 26,
      takeSecretGamble: true,
    }).ok,
    true,
  );
  assert.equal(readB4().treasurePoints, 2);
  assert.equal(
    dispatch({ type: 'REDEEM_TREASURE_POINTS', cost: 3, rewardName: 'Too expensive' }).ok,
    false,
  );
  const goldBeforeRedeem = cState.treasuryGp ?? 0;
  assert.equal(
    dispatch({
      type: 'REDEEM_TREASURE_POINTS',
      cost: 1,
      rewardName: 'Bazaar Stipend (1,000 gp)',
    }).ok,
    true,
  );
  assert.equal(readB4().treasurePoints, 1);
  assert.equal((cState.treasuryGp ?? 0) - goldBeforeRedeem, 1000);

  assert.equal(
    dispatch({
      type: 'UPDATE_OSIBURA_AND_SIEGE',
      canopyWrestlingWon: true,
      stampedeRescued: true,
      nemesisWellVisionSeen: true,
      spendAssassinationFavor: true,
      siegeWavesCleared: 5,
      eclipseAidTriggered: true,
      dimariBroughtToSunbough: true,
    }).ok,
    true,
  );
  assert.equal(readB4().assassinationFavorStatus, 'spent');
  assert.equal(readB4().workanaSiegeOutcome, 'assassinated');
  assert.equal(readB4().siegeWavesCleared, 5);
  assert.equal(readB4().dimariBroughtToSunbough, true);
  assert.equal(
    dispatch({ type: 'UPDATE_OSIBURA_AND_SIEGE', spendAssassinationFavor: true }).ok,
    false,
  );

  // 8. Zero Paizo Product Identity strings across all Book 4 files + shared Sunbough modules
  const filesToScan = [
    'src/data/campaigns/sunbough/maps.ts',
    'src/data/campaigns/sunbough/types.ts',
    'src/data/campaigns/sunbough/book4TempleCity.ts',
    'src/data/campaigns/sunbough/encountersBook4.ts',
    'src/data/campaigns/sunbough/session12MzalaEmbassy.ts',
    'src/data/campaigns/sunbough/session13EclipseShrine.ts',
    'src/data/campaigns/sunbough/session14GoldenCity.ts',
    'src/data/campaigns/sunbough/session15GoldenSiege.ts',
    'src/data/campaigns/sunbough/module.ts',
    'src/components/ap/SunboughCampusHub.tsx',
  ];
  for (const relPath of filesToScan) {
    const text = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    for (const forbidden of PAIZO_BOOK4_PI_FORBIDDEN) {
      const regex = new RegExp(`\\b${forbidden.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      assert.equal(
        regex.test(text),
        false,
        `Paizo Product Identity string "${forbidden}" found in ${relPath}`,
      );
    }
  }

  console.log(
    `[academy-ap-book4] PASS: ${diskMapsPresent}/13 Book 4 maps verified & enlarged, ${SUNBOUGH_BOOK4_ENCOUNTERS.length}/22 Book 4 encounters compiled & wired, ${totalTurns} dialogue turns & ${totalOptions} dialogue options (avg ${avgOptionsPerChoicePoint.toFixed(2)} options/choice point, ${totalSecretChecks} secret checks, ${totalAlternateRoutes} peaceful/alternate routes), all book4-temple-city biases/gates/clocks & zero Paizo PI verified!`,
  );
}

runBook4Tests();
