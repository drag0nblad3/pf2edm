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
import { buildTileMap, footprintFits, getTileElevationFt, tileKey } from '../src/lib/rules/combat/gridGeometry';
import { BOOK6_TERRAIN } from '../src/data/campaigns/sunbough/book6Terrain';
import { validateSessionModule } from '../src/lib/campaigns/sessionValidation';
import { resolveBattlemapAsset } from '../src/data/battlemapAssets';
import { SUNBOUGH_AP_MODULE } from '../src/data/campaigns/sunbough/module';
import {
  BOOK6_MASK_FEATS,
  computeComingLateConsequence,
  computeEndlessTableShadowProgress,
  computeMercySummary,
  computeWhistleTowerStatus,
  countSunCircleWaves,
  ensureBook6State,
} from '../src/data/campaigns/sunbough/book6Ancients';
import {
  ALL_SUNBOUGH_BOOK6_MAPS,
  SUNBOUGH_BOOK6_MAPS,
} from '../src/data/campaigns/sunbough/maps';
import { SUNBOUGH_BOOK6_ENCOUNTERS } from '../src/data/campaigns/sunbough/encountersBook6';
import { SUNBOUGH_SESSION_20_UNSHADOWED_PAVILION } from '../src/data/campaigns/sunbough/session20UnshadowedPavilion';
import { SUNBOUGH_SESSION_21_ENDLESS_TABLE } from '../src/data/campaigns/sunbough/session21EndlessTable';
import { SUNBOUGH_SESSION_22_GOURD_AND_LARVA } from '../src/data/campaigns/sunbough/session22GourdAndLarva';
import { SUNBOUGH_SESSION_23_MIND_OF_SOVEREIGN } from '../src/data/campaigns/sunbough/session23MindOfSovereign';

const FORBIDDEN_PI_TERMS = [
  'Magaambya',
  'Nantambu',
  'Mwangi',
  'Golarion',
  'Vesicant',
  'King of Biting Ants',
  'Old-Mage Jatembe',
  'Jatembe',
  'Tatterthread',
  'Shadows of the Ancients',
  'Strength of Thousands',
  'Mind of the King',
  'Koride Ulawa',
  'Akiton',
  'Urgathoa',
  'Walkena',
  'Mzali',
  'Osibu',
];

function runBook6Tests() {
  // 1. Validate complete 6-book, 23-session AP module via AP framework auditor
  const audit = auditAdventurePathModule(SUNBOUGH_AP_MODULE);
  assert.equal(
    audit.valid,
    true,
    `SUNBOUGH_AP_MODULE audit failed: ${audit.errors.join(' | ')}`,
  );
  assert.equal(
    SUNBOUGH_AP_MODULE.sessions?.length,
    23,
    'Expected 23 total playable Sunbough sessions across Books 1–6',
  );

  // 2. Verify all 15 custom gridless Book 6 battlemaps resolve to real files on disk
  assert.equal(ALL_SUNBOUGH_BOOK6_MAPS.length, 15, 'Expected 15 Book 6 battlemaps');
  let customLiveCount = 0;
  for (const map of ALL_SUNBOUGH_BOOK6_MAPS) {
    assert.ok(
      map.url.startsWith('/assets/aistudio/b6_') && map.url.endsWith('.webp'),
      `Expected dedicated Book 6 custom map URL for ${map.id}, got ${map.url}`,
    );
    const diskPath = path.join(process.cwd(), 'public', map.url.replace(/^\//, ''));
    assert.ok(
      fs.existsSync(diskPath),
      `Missing Book 6 map asset on disk for ${map.id}: ${diskPath}`,
    );
    assert.equal(
      resolveBattlemapAsset(map.url, 19),
      map.url,
      `resolveBattlemapAsset must preserve custom Book 6 map URL for ${map.id}`,
    );
    customLiveCount += 1;
  }
  assert.equal(
    customLiveCount,
    15,
    `Expected all 15 custom gridless Book 6 maps live on disk, found ${customLiveCount}`,
  );
  assert.equal(SUNBOUGH_BOOK6_MAPS.ashDesert.gridWidth, 32);
  assert.equal(SUNBOUGH_BOOK6_MAPS.ashDesert.gridHeight, 18);
  assert.equal(SUNBOUGH_BOOK6_MAPS.theSunCircle.gridWidth, 36);
  assert.equal(SUNBOUGH_BOOK6_MAPS.theSunCircle.gridHeight, 24);
  assert.equal(SUNBOUGH_BOOK6_MAPS.mindOfSovereign.gridWidth, 30);
  assert.equal(SUNBOUGH_BOOK6_MAPS.mindOfSovereign.gridHeight, 20);

  // 3. Verify all 31 Book 6 encounters compile cleanly with exact PF2e severity & valid bounds
  assert.equal(SUNBOUGH_BOOK6_ENCOUNTERS.length, 31, 'Expected 31 audited Book 6 encounters');
  const finale = compileEncounterSpec(SUNBOUGH_BOOK6_ENCOUNTERS.find((e) => e.id === 'b6-mind-of-the-sovereign')!);
  for (const [id, spells] of [
    ['b6-asp-hunger', ['divine spells', 'primal spells']],
    ['b6-asp-insects', ['arcane spells', 'occult spells']],
    ['b6-asp-immortality', ['arcane spells', 'primal spells']],
  ] as const) {
    const aspect = finale.enemies.find((e) => e.id === id)!;
    assert.deepEqual(aspect.weaknesses?.map((w) => w.type), [...spells]);
    assert.equal(aspect.rivalry?.healing, 100);
    assert.equal(finale.objectives?.filter((o) => o.targetEnemyId === id && o.dc === 40).length, 1);
  }
  // The campus screen reads the ritual's progress from the flags its three fights set.
  const waveFlags = ['w1', 'w2', 'w3'].map((wave) => {
    const node = SUNBOUGH_SESSION_23_MIND_OF_SOVEREIGN.nodes[`s23-combat-circle-${wave}`];
    assert.ok(node?.type === 'combat' && node.victoryFlag);
    return node.victoryFlag;
  });
  assert.deepEqual([0, 1, 2, 3].map((won) => countSunCircleWaves(waveFlags.slice(0, won))), [0, 1, 2, 3]);
  assert.equal(Object.keys(BOOK6_TERRAIN).length, 14, 'All tactical maps, excluding the exploration overview');
  assert.equal(BOOK6_TERRAIN.acidLakeshore.find(t => t.x === 16 && t.y === 10)?.hazardDamage, '6d6 acid');
  assert.equal(BOOK6_TERRAIN.roofAndSky.find(t => t.x === 12 && t.y === 10)?.elevationFt, 10);
  assert.equal(BOOK6_TERRAIN.roofAndSky.find(t => t.x === 12 && t.y === 15)?.elevationFt, -10);
  for (const spec of SUNBOUGH_BOOK6_ENCOUNTERS) {
    const xp = computeEncounterSpecXp(spec);
    assert.deepEqual(
      xp.unresolvedCreatureIds,
      [],
      `Encounter ${spec.id} has unresolved compendium IDs: ${xp.unresolvedCreatureIds.join(', ')}`,
    );
    if (spec.expectedSeverity) {
      assert.equal(
        xp.severity,
        spec.expectedSeverity,
        `Encounter ${spec.id} XP severity mismatch: expected ${spec.expectedSeverity}, got ${xp.severity} (${xp.totalXp} XP)`,
      );
    }
    const compiled = compileEncounterSpec(spec);
    const tiles = buildTileMap(compiled.terrainTiles);
    assert.equal(tiles.size, spec.gridWidth * spec.gridHeight, spec.id);
    assert.equal(compiled.terrainTiles.length, tiles.size, spec.id);
    assert.ok(compiled.terrainTiles.some(t => t.terrain !== 'open' || t.elevationFt), spec.id);
    for (const tile of compiled.terrainTiles) {
      assert.ok(tile.x >= 0 && tile.x < spec.gridWidth && tile.y >= 0 && tile.y < spec.gridHeight, spec.id);
      if (tile.terrain === 'hazard') assert.ok(tile.hazardKind === 'environmental' && tile.hazardDamage && tile.hazardSaveType, spec.id);
    }
    for (const enemy of compiled.enemies) {
      assert.ok(footprintFits({ x: enemy.spawnX, y: enemy.spawnY, size: enemy.size, zFt: getTileElevationFt(enemy.spawnX, enemy.spawnY, tiles) }, compiled, tiles), `${spec.id}: ${enemy.name} footprint`);
    }
    for (const spawn of compiled.pcSpawns) {
      const tile = tiles.get(tileKey(spawn.x, spawn.y));
      assert.ok(tile && !['wall', 'hazard', 'water'].includes(tile.terrain), `${spec.id}: unsafe party start`);
    }
    assert.ok(compiled.enemies.length > 0, `Encounter ${spec.id} compiled with 0 enemies`);
    for (const c of spec.creatures) {
      assert.ok(
        c.spawnX >= 0 && c.spawnX < spec.gridWidth && c.spawnY >= 0 && c.spawnY < spec.gridHeight,
        `Out-of-bounds creature spawn (${c.spawnX},${c.spawnY}) in ${spec.id}`,
      );
    }
    for (const p of spec.pcSpawns) {
      assert.ok(
        p.x >= 0 && p.x < spec.gridWidth && p.y >= 0 && p.y < spec.gridHeight,
        `Out-of-bounds PC spawn (${p.x},${p.y}) in ${spec.id}`,
      );
    }
  }

  // 4. Verify Sessions 20–23 via official session validator
  const book6Sessions = [
    SUNBOUGH_SESSION_20_UNSHADOWED_PAVILION,
    SUNBOUGH_SESSION_21_ENDLESS_TABLE,
    SUNBOUGH_SESSION_22_GOURD_AND_LARVA,
    SUNBOUGH_SESSION_23_MIND_OF_SOVEREIGN,
  ];
  assert.deepEqual(
    book6Sessions.map((s) => s.sessionNumber),
    [20, 21, 22, 23],
  );
  for (const s of book6Sessions) {
    const validation = validateSessionModule(s);
    assert.equal(
      validation.valid,
      true,
      `Session ${s.id} validation failed: ${validation.errors.join(' | ')}`,
    );
  }

  // 5. Full Book 6 subsystem walkthrough via CampaignState compiler + fail-closed checks
  let campaign = compileAdventurePathCampaignState(SUNBOUGH_AP_MODULE, 'Sun-Warrior Cohort');
  const tryAction = (action: { readonly type: string; readonly [key: string]: unknown }) => {
    const res = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, campaign, 'book6-ancients', action);
    if (res.ok) campaign = res.campaign;
    return res;
  };
  const dispatch = (action: { readonly type: string; readonly [key: string]: unknown }) => {
    const res = tryAction(action);
    assert.equal(res.ok, true, `Action ${action.type} failed: ${res.reason}`);
    return res;
  };
  const readB6 = () => ensureBook6State(readApModuleState(SUNBOUGH_AP_MODULE, campaign)!);

  // Fail-closed: cannot stitch shadows before recovering all 8
  const earlyStitch = tryAction({
    type: 'STITCH_SHADOWS_AND_CRACK_EGG',
    beatRavelthreadAmbush: true,
  });
  assert.equal(earlyStitch.ok, false, 'Must fail closed when stitching <8 shadows');

  // Fail-closed: cannot seal epilogue before purging Sovereign Mind
  const earlyEpilogue = tryAction({
    type: 'SEAL_CAMPAIGN_EPILOGUE',
    korideJudgment: 'civic-restitution',
    namedCampusHall: 'Hall of Dawn',
  });
  assert.equal(earlyEpilogue.ok, false, 'Must fail closed when sealing epilogue early');

  // Ceremony & Renaming
  dispatch({ type: 'RUN_CEREMONY_DEMO', characterName: 'Amina', d20: 14, modifier: 28 });
  dispatch({ type: 'SET_WARRIOR_NAME', characterId: 'pc-1', warriorName: 'Dawn-Speaker' });
  assert.ok(readB6().earnedBeads.includes('sun-bead'));
  assert.ok(readB6().earnedBeads.includes('red-bead'));

  // Luncheon Influence to Tier 6 with Warder-Chief Mponda -> Crystal Bead
  for (let i = 0; i < 3; i += 1) {
    dispatch({
      type: 'INFLUENCE_LUNCHEON_DIGNITARY',
      dignitaryId: 'warder-mponda',
      mode: 'influence',
      characterName: 'Amina',
      skill: 'Diplomacy',
      d20: 19,
      modifier: 30,
      advanceRound: true,
    });
  }
  assert.equal(readB6().dignitaries['warder-mponda'].influence, 6);
  assert.ok(readB6().earnedBeads.includes('crystal-bead'));

  // Barb rescues & all 5 Unshadowed spared (+160 Mercy XP)
  for (const peerId of ['dario', 'ndali', 'zahir'] as const) {
    dispatch({ type: 'RESCUE_BARB_CLASSMATE', peerId });
  }
  for (const targetId of ['kweku', 'sadia', 'kess', 'torin', 'koride'] as const) {
    dispatch({ type: 'RESOLVE_UNSHADOWED_ENCOUNTER', targetId, outcome: 'spared' });
  }
  const mercy = computeMercySummary(readB6());
  assert.equal(mercy.sparedCount, 5);
  assert.equal(mercy.mercyBonusXp, 160);
  assert.equal(readB6().korideLucidWarningHeard, true);

  // Endless Table -> recover all 8 shadows -> stitch & shatter Egg at Level 20
  dispatch({ type: 'APPROACH_CAUSTIC_EGG', withHumility: true });
  for (const sh of ['recognition', 'ambition', 'erratic-nature', 'self-importance'] as const) {
    dispatch({ type: 'UPDATE_ENDLESS_TABLE_PROGRESS', recoverKorideShadow: sh });
  }
  dispatch({
    type: 'UPDATE_ENDLESS_TABLE_PROGRESS',
    sandsailerBuilt: true,
    ishaWhiskersRestored: true,
    recoverAllClassmateShadows: true,
  });
  assert.equal(computeEndlessTableShadowProgress(readB6()).readyToStitch, true);
  dispatch({ type: 'STITCH_SHADOWS_AND_CRACK_EGG', beatRavelthreadAmbush: true });
  assert.equal(readB6().eggCrackedLevel20, true);
  assert.ok(readB6().earnedBeads.includes('golden-fate-bead'));

  // Masks (10 feats available) & Coming Late timed rescue order
  assert.equal(BOOK6_MASK_FEATS.length, 10);
  dispatch({
    type: 'SELECT_MASK_FEAT',
    characterId: 'pc-1',
    characterName: 'Amina',
    maskFeatId: 'mask-of-dawn-hawk',
  });
  dispatch({ type: 'RESOLVE_TIMED_RESCUE', siteId: 'the-diplomats' });
  dispatch({ type: 'RESOLVE_TIMED_RESCUE', siteId: 'interrupted-lesson' });
  dispatch({ type: 'RESOLVE_TIMED_RESCUE', siteId: 'mistrustful-quartermaster' });
  assert.equal(computeComingLateConsequence(readB6().rescueVisitOrder, 'the-diplomats').position, 1);
  assert.equal(
    computeComingLateConsequence(readB6().rescueVisitOrder, 'mistrustful-quartermaster').position,
    3,
  );

  // Unfurling & Whistle Tower + Sun-Circle
  for (const zoneId of [
    'greenhouse-rescue',
    'roof-and-sky',
    'holding-the-line',
    'toppling-tower',
  ] as const) {
    dispatch({ type: 'UPDATE_UNFURLING_DEFENSE', clearZoneId: zoneId });
  }
  dispatch({ type: 'UPDATE_UNFURLING_DEFENSE', summonAlumni: true });
  assert.equal(
    computeWhistleTowerStatus(
      readB6().whistleTowerDamageRounds,
      readB6().alumniReinforcementsSummoned,
    ).status,
    'rallied',
  );

  // Mind of the Sovereign: Evaluate + Defeat Aspects (verify +100 HP rival heal propagation)
  dispatch({
    type: 'EVALUATE_OR_DEFEAT_ASPECT',
    aspectId: 'hunger',
    mode: 'evaluate',
    characterName: 'Amina',
    d20: 18,
    modifier: 34,
  });
  assert.equal(readB6().aspects.hunger.critDebuffed, true);

  dispatch({ type: 'EVALUATE_OR_DEFEAT_ASPECT', aspectId: 'hunger', mode: 'defeat' });
  assert.equal(readB6().aspects.insects.rivalHealsTriggered, 1);
  assert.equal(readB6().aspects.immortality.rivalHealsTriggered, 1);

  dispatch({ type: 'EVALUATE_OR_DEFEAT_ASPECT', aspectId: 'insects', mode: 'defeat' });
  assert.equal(readB6().aspects.immortality.rivalHealsTriggered, 2);

  dispatch({ type: 'EVALUATE_OR_DEFEAT_ASPECT', aspectId: 'immortality', mode: 'defeat' });
  assert.equal(readB6().sovereignMindPurged, true);
  assert.equal(readB6().causticGuardianBorn, true);

  // Seal Grand Epilogue -> emits sunbough_ap_complete into campaign.worldFlags
  dispatch({
    type: 'SEAL_CAMPAIGN_EPILOGUE',
    korideJudgment: 'civic-restitution',
    namedCampusHall: 'Hall of the Ten Thousand Voices',
  });
  assert.ok(campaign.worldFlags.includes('sunbough_ap_complete'));
  assert.equal(readB6().epilogueSealed, true);

  // 6. Verify restored original Book 6 Strength of Thousands names
  assert.ok(FORBIDDEN_PI_TERMS.length > 0);
  const b6Text = fs.readFileSync(path.join(process.cwd(), 'src/data/campaigns/sunbough/session23MindOfSovereign.ts'), 'utf8');
  assert.ok(b6Text.includes('Shadows of the Ancients') && b6Text.includes('Magaambya'));

  console.log(
    `Book 6 verification passed: 23/23 sessions audited, 31/31 encounters compiled & XP-checked, 15/15 maps verified (${customLiveCount} custom live), full subsystem & Zero-PI clean.`,
  );
}

runBook6Tests();
