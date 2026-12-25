import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { auditAdventurePathModule } from '../src/lib/campaigns/apFramework/audit';
import {
  compileAdventurePathCampaignState,
  compileEncounterSpec,
  computeEncounterSpecXp,
  dispatchApSubsystemAction,
} from '../src/lib/campaigns/apFramework/compiler';
import { validateSessionModule } from '../src/lib/campaigns/sessionValidation';
import { resolveBattlemapAsset } from '../src/data/battlemapAssets';
import { SUNBOUGH_AP_MODULE } from '../src/data/campaigns/sunbough/module';
import { ALL_SUNBOUGH_BOOK3_MAPS, SUNBOUGH_BOOK3_MAPS } from '../src/data/campaigns/sunbough/maps';
import { SUNBOUGH_BOOK3_ENCOUNTERS } from '../src/data/campaigns/sunbough/encountersBook3';
import { SUNBOUGH_SESSION_8_RED_SILT } from '../src/data/campaigns/sunbough/session8RedSilt';
import { SUNBOUGH_SESSION_9_SAVANNA_PURSUIT } from '../src/data/campaigns/sunbough/session9SavannaPursuit';
import { SUNBOUGH_SESSION_10_VACANT_EYE } from '../src/data/campaigns/sunbough/session10VacantEye';
import { SUNBOUGH_SESSION_11_JULARA_REBELLION } from '../src/data/campaigns/sunbough/session11JularaRebellion';
import {
  computeJularaGarrisonCount,
  computeSacrificeBossTier,
  createInitialSunboughState,
  ensureBook3State,
  getKituvaRestorationTier,
  isValidSunboughState,
} from '../src/data/campaigns/sunbough/academia';

const PAIZO_BOOK3_PI_FORBIDDEN: readonly string[] = [
  'Bloodsalt',
  'Kiutu',
  "I'boko",
  'Kolnoku',
  'Oyamba',
  'Jula',
  'Abendego',
  'Norgorber',
  'Ghol-Gan',
  'Ajbal',
  'Halbrux',
  'Thiarvo',
  'Ixamè',
  'Ixame',
  'Terwa',
  'Mugumo',
  'Erastil',
  'Gozreh',
  'Gogunta',
  'Cheliax',
  'Sodden Lands',
  'Iruxi',
  'Boggard',
  'Karumzek',
  'Golgopo',
  'Ssumzili',
  'Gogiteth',
  "Hurricane's Howl",
  'Hurricane’s Howl',
  'Magaambya',
  'Nantambu',
  'Mwangi',
  'Strength of Thousands',
];

function runBook3Tests() {
  // 1. Validate full Books 1-3 AP module via AP framework auditor (0 errors)
  const audit = auditAdventurePathModule(SUNBOUGH_AP_MODULE);
  assert.equal(
    audit.valid,
    true,
    `SUNBOUGH_AP_MODULE audit failed: ${audit.errors.join(' | ')}`,
  );

  // 2. Verify all 16 Book 3 calibrated map entries resolve to existing bundled PNGs + enlarged grids
  assert.equal(ALL_SUNBOUGH_BOOK3_MAPS.length, 16, 'Expected 16 Book 3 VTT/overview maps');
  let diskMapsPresent = 0;
  for (const map of ALL_SUNBOUGH_BOOK3_MAPS) {
    assert.ok(map.url.startsWith('/assets/aistudio/'), `Map ${map.id} must use bundled /assets/aistudio/ URL`);
    const diskPath = path.join(process.cwd(), 'public', map.url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing map image on disk for ${map.id}: ${diskPath}`);
    assert.equal(
      resolveBattlemapAsset(map.url, 8),
      map.url,
      `resolveBattlemapAsset must preserve explicit Book 3 map URL for "${map.id}"`,
    );
    diskMapsPresent += 1;
  }
  // Confirm native 1x and gridless-expanded Book 3 battlemap scales
  assert.equal(SUNBOUGH_BOOK3_MAPS.mockingCries.gridWidth, 24);
  assert.equal(SUNBOUGH_BOOK3_MAPS.mockingCries.gridHeight, 16);
  assert.equal(SUNBOUGH_BOOK3_MAPS.shakingBones.gridWidth, 24);
  assert.equal(SUNBOUGH_BOOK3_MAPS.shakingBones.gridHeight, 16);
  assert.equal(SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.gridWidth, 24);
  assert.equal(SUNBOUGH_BOOK3_MAPS.ruinsOfRedSilt.gridHeight, 32);
  assert.equal(SUNBOUGH_BOOK3_MAPS.aerialPredator.gridWidth, 30);
  assert.equal(SUNBOUGH_BOOK3_MAPS.aerialPredator.gridHeight, 20);
  assert.equal(SUNBOUGH_BOOK3_MAPS.undeadKnight.gridWidth, 18);
  assert.equal(SUNBOUGH_BOOK3_MAPS.undeadKnight.gridHeight, 12);
  assert.equal(SUNBOUGH_BOOK3_MAPS.crossingTheRiver.gridWidth, 24);
  assert.equal(SUNBOUGH_BOOK3_MAPS.crossingTheRiver.gridHeight, 16);
  assert.equal(SUNBOUGH_BOOK3_MAPS.raiderStragglers.gridWidth, 18);
  assert.equal(SUNBOUGH_BOOK3_MAPS.raiderStragglers.gridHeight, 12);
  assert.equal(SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.gridWidth, 30);
  assert.equal(SUNBOUGH_BOOK3_MAPS.vacantEyeUpper.gridHeight, 20);
  assert.equal(SUNBOUGH_BOOK3_MAPS.vacantEyeLower.gridWidth, 36);
  assert.equal(SUNBOUGH_BOOK3_MAPS.vacantEyeLower.gridHeight, 24);
  assert.equal(SUNBOUGH_BOOK3_MAPS.smugglerCaves.gridWidth, 36);
  assert.equal(SUNBOUGH_BOOK3_MAPS.smugglerCaves.gridHeight, 24);

  // 3. Verify all 27 Book 3 encounters compile cleanly with pinned Monster/NPC Core IDs & exact XP bands
  assert.equal(SUNBOUGH_BOOK3_ENCOUNTERS.length, 27, 'Expected 27 Book 3 tactical encounters');
  const usedEncounterIds = new Set<string>();
  for (const spec of SUNBOUGH_BOOK3_ENCOUNTERS) {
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

  // 4. Validate all 4 Book 3 session graphs (0 errors, 0 structural warnings, deep RP metrics)
  const book3Sessions = [
    SUNBOUGH_SESSION_8_RED_SILT,
    SUNBOUGH_SESSION_9_SAVANNA_PURSUIT,
    SUNBOUGH_SESSION_10_VACANT_EYE,
    SUNBOUGH_SESSION_11_JULARA_REBELLION,
  ];
  let totalTurns = 0;
  let totalOptions = 0;
  let totalChoicePoints = 0;
  let totalChoiceOptions = 0;
  let totalSecretChecks = 0;
  let totalAlternateRoutes = 0;
  let singleOptionTurns = 0;

  for (const session of book3Sessions) {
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
  assert.equal(singleOptionTurns, 0, `Expected 0 single-option turns in Book 3, got ${singleOptionTurns}`);
  assert.ok(
    avgOptionsPerChoicePoint >= 4.0,
    `Expected >= 4.0 avg options per Book 3 choice point, got ${avgOptionsPerChoicePoint.toFixed(2)} (${totalChoiceOptions}/${totalChoicePoints})`,
  );
  assert.ok(
    totalSecretChecks >= 20,
    `Expected >= 20 secret Sense Motive / Recall Knowledge / Seek checks in Book 3, got ${totalSecretChecks}`,
  );
  assert.ok(
    totalAlternateRoutes >= 6,
    `Expected >= 6 peaceful/nonlethal alternate routes across Book 3, got ${totalAlternateRoutes}`,
  );
  // All 27 Book 3 encounters must be wired into Book 3 sessions!
  assert.equal(
    usedEncounterIds.size,
    27,
    `Expected all 27 Book 3 encounters wired into Sessions 8-11, got ${usedEncounterIds.size}`,
  );

  // 5. Compiled CampaignState ships with all Books 1-5 sessions (at least 15) in strict order
  const compiledCampaign = compileAdventurePathCampaignState(SUNBOUGH_AP_MODULE);
  assert.ok(compiledCampaign.sessions.length >= 15, `Expected >= 15 sessions, got ${compiledCampaign.sessions.length}`);
  assert.deepEqual(
    compiledCampaign.sessions.slice(7, 11).map((s) => s.id),
    [
      'sunbough-s8-red-silt',
      'sunbough-s9-savanna-pursuit',
      'sunbough-s10-vacant-eye',
      'sunbough-s11-julara-rebellion',
    ],
  );

  // 6. Test Book 1-2 save backward compatibility (legacy state without `book3`)
  const legacyState = createInitialSunboughState();
  assert.equal(legacyState.book3, undefined);
  assert.equal(isValidSunboughState(legacyState), true);
  assert.equal(ensureBook3State(legacyState).sacrificeClockHours, 0);

  // 7. Exercise every book3-expedition subsystem action & clock boundary
  let cState = compiledCampaign;
  const dispatch = (action: { readonly type: string; readonly [k: string]: unknown }) => {
    const res = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, cState, 'book3-expedition', action);
    if (res.ok) cState = res.campaign;
    return res;
  };

  assert.equal(dispatch({ type: 'INDUCT_BOOK3_FACULTY', ubaSparedInBook2: true }).ok, true);
  assert.equal(dispatch({ type: 'RECORD_TEACHER_ARC', arcId: 'sparring-and-study', appraisalPointsDelta: 2 }).ok, true);
  assert.equal(dispatch({ type: 'SET_IBOKA_DECISION', decision: 'rejoined-expedition' }).ok, true);
  assert.equal(dispatch({ type: 'COLLECT_IXAMA_RELIC', relicId: 'glazed-vase' }).ok, true);
  assert.equal(dispatch({ type: 'RESOLVE_IXAMA_PARLEY', outcome: 'pacified' }).ok, true);
  // 3 months of downtime -> 4th Red-Silt month rejected!
  assert.equal(
    dispatch({
      type: 'ALLOCATE_BOOK3_DOWNTIME_MONTH',
      characterId: 'pc-1',
      characterName: 'Zara',
      characterLevel: 8,
      activity: 'rebuild-kituva',
      d20: 19,
      modifier: 16,
    }).ok,
    true,
  );
  assert.equal(
    dispatch({
      type: 'ALLOCATE_BOOK3_DOWNTIME_MONTH',
      characterId: 'pc-1',
      characterName: 'Zara',
      characterLevel: 8,
      activity: 'rebuild-kituva',
      d20: 18,
      modifier: 16,
    }).ok,
    true,
  );
  assert.equal(
    dispatch({
      type: 'ALLOCATE_BOOK3_DOWNTIME_MONTH',
      characterId: 'pc-1',
      characterName: 'Zara',
      characterLevel: 8,
      activity: 'practical-research',
      site: 'red-silt-ruins',
      d20: 20,
      modifier: 16,
    }).ok,
    true,
  );
  assert.equal(
    dispatch({
      type: 'ALLOCATE_BOOK3_DOWNTIME_MONTH',
      characterId: 'pc-1',
      characterName: 'Zara',
      characterLevel: 8,
      activity: 'rebuild-kituva',
      d20: 15,
      modifier: 16,
    }).ok,
    false,
    '4th Red-Silt downtime month should be rejected',
  );
  assert.equal(getKituvaRestorationTier(5).tier, 3);
  assert.equal(getKituvaRestorationTier(0).tier, 0);

  // Julara 4-faction scaling & Father Heverin redemption gate (<3 rejected, >=3 succeeds)
  assert.equal(computeJularaGarrisonCount(0), 12);
  assert.equal(computeJularaGarrisonCount(2), 6);
  assert.equal(computeJularaGarrisonCount(3), 4);
  assert.equal(computeJularaGarrisonCount(4), 2);
  assert.equal(dispatch({ type: 'RECRUIT_JULARA_FACTION', factionId: 'iron-tail-smiths' }).ok, true);
  assert.equal(dispatch({ type: 'RECRUIT_JULARA_FACTION', factionId: 'third-current-guild' }).ok, true);
  assert.equal(dispatch({ type: 'REDEEM_FATHER_HEVERIN' }).ok, false, 'Heverin requires >= 3 factions');
  assert.equal(dispatch({ type: 'RECRUIT_JULARA_FACTION', factionId: 'captain-briar-rains' }).ok, true);
  assert.equal(dispatch({ type: 'REDEEM_FATHER_HEVERIN' }).ok, true);

  // 12-Hour Sacrifice Clock progression + halt guard
  assert.equal(computeSacrificeBossTier(0).captivesRemaining, 6);
  assert.equal(computeSacrificeBossTier(36).attackDcBonus, 1);
  assert.equal(computeSacrificeBossTier(72).captivesRemaining, 0);
  assert.equal(dispatch({ type: 'ADVANCE_SACRIFICE_CLOCK', hoursDelta: 12, reason: 'Rested' }).ok, true);
  assert.equal(dispatch({ type: 'STOP_SACRIFICE_CLOCK', korideLettersFound: true }).ok, true);
  assert.equal(dispatch({ type: 'ADVANCE_SACRIFICE_CLOCK', hoursDelta: 12 }).ok, false, 'Halted clock cannot advance');

  // 8. Zero Paizo Product Identity strings across all Book 3 files + shared Sunbough modules
  const filesToScan = [
    'src/data/campaigns/sunbough/maps.ts',
    'src/data/campaigns/sunbough/types.ts',
    'src/data/campaigns/sunbough/academia.ts',
    'src/data/campaigns/sunbough/encountersBook3.ts',
    'src/data/campaigns/sunbough/session8RedSilt.ts',
    'src/data/campaigns/sunbough/session9SavannaPursuit.ts',
    'src/data/campaigns/sunbough/session10VacantEye.ts',
    'src/data/campaigns/sunbough/session11JularaRebellion.ts',
    'src/data/campaigns/sunbough/module.ts',
    'src/components/ap/SunboughCampusHub.tsx',
  ];
  for (const relPath of filesToScan) {
    const text = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    for (const forbidden of PAIZO_BOOK3_PI_FORBIDDEN) {
      const regex = new RegExp(`\\b${forbidden.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      assert.equal(
        regex.test(text),
        false,
        `Paizo Product Identity string "${forbidden}" found in ${relPath}`,
      );
    }
  }

  console.log(
    `[academy-ap-book3] PASS: ${diskMapsPresent}/16 Book 3 maps verified & enlarged, ${SUNBOUGH_BOOK3_ENCOUNTERS.length}/27 Book 3 encounters compiled & wired, ${totalTurns} dialogue turns & ${totalOptions} dialogue options (avg ${avgOptionsPerChoicePoint.toFixed(2)} options/choice point, ${totalSecretChecks} secret checks, ${totalAlternateRoutes} peaceful/alternate routes), all book3-expedition subsystem clocks & zero Paizo PI verified!`,
  );
}

runBook3Tests();
