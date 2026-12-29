import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { auditAdventurePathModule } from '../src/lib/campaigns/apFramework/audit';
import { compileEncounterSpec } from '../src/lib/campaigns/apFramework/compiler';
import {
  cipherSolved,
  melodySolved,
  pressureSolved,
  triangulationSolved,
} from '../src/lib/optionalPuzzleMechanics';
import {
  S11_KORIDE_ROUTE_PUZZLE,
  S14_IXAMA_CHIME_PUZZLE,
  S17_MIRROR_CONDUIT_PUZZLE,
  S23_FIVE_BRANCHES_MASTER_PUZZLE,
  S3_BEETLE_CIPHER_PUZZLE,
  S7_ARCHIVE_STRONGBOX_PUZZLE,
} from '../src/data/campaigns/sunbough/crossBookMysteries';
import { adjustSunboughEncounter } from '../src/data/campaigns/sunbough/encounterConsequences';
import { SUNBOUGH_AP_MODULE } from '../src/data/campaigns/sunbough/module';
import {
  createFrontierCampaignState,
  getFortCombatBuffs,
  getFrontierEpilogueTracking,
} from '../src/lib/campaigns/frontierPlayableRuntime';
import {
  FRONTIER_MYSTERIES,
  resolveFrontierMysteryAttempt,
} from '../src/lib/campaigns/frontierMysteries';
import { createTournamentCareerState } from '../src/lib/campaigns/tournament/tournamentCareerStore';
import {
  resolveTournamentMysteryAttempt,
  TOURNAMENT_MYSTERIES,
} from '../src/lib/campaigns/tournament/tournamentMysteries';
import {
  ALL_BELLS_MAPS,
  BELLS_ACT1_ENCOUNTERS,
} from '../src/data/campaigns/bells-of-the-seven-fold-seal/encountersAct1';
import {
  BELLS_MYSTERIES,
  resolveBellsMysteryAttempt,
} from '../src/data/campaigns/bells-of-the-seven-fold-seal/crossActMysteries';
import {
  adjustBellsEncounter,
  BELLS_AP_MODULE,
} from '../src/data/campaigns/bells-of-the-seven-fold-seal/module';
import {
  createInitialBellsState,
  getActSevenBellStakes,
  KAMI_RELIC_GIFTS,
  kamiRelicSubsystem,
  shrineHarmonySubsystem,
  WARD_BELLS,
} from '../src/data/campaigns/bells-of-the-seven-fold-seal/subsystems';
import {
  ALL_CHAINS_MAPS,
  CHAINS_ACT1_ENCOUNTERS,
} from '../src/data/campaigns/chains-of-the-ashen-crown/encountersAct1';
import {
  CHAINS_MYSTERIES,
  resolveChainsMysteryAttempt,
} from '../src/data/campaigns/chains-of-the-ashen-crown/crossActMysteries';
import {
  adjustChainsEncounter,
  CHAINS_AP_MODULE,
} from '../src/data/campaigns/chains-of-the-ashen-crown/module';
import {
  createInitialChainsState,
  getActSevenCharterStakes,
  INFERNAL_LOOPHOLES,
  oathRelicSubsystem,
  safehouseHeatSubsystem,
} from '../src/data/campaigns/chains-of-the-ashen-crown/subsystems';
import {
  SIDE_CAMPAIGN_SPRITE_LIST,
  SIDE_CAMPAIGN_SPRITE_SHEET_METADATA,
  SIDE_CAMPAIGN_SPRITE_SHEET_ORDER,
  getSideCampaignSprites,
  parseSideCampaignSpriteUri,
  resolveSideCampaignCreatureSpriteId,
  sideCampaignSpriteUri,
} from '../src/data/sideCampaignSpriteMetadata';
import type { CampaignState, CombatEncounterData } from '../src/types/pf2e';

function runTests() {
  // ---------------------------------------------------------------------------
  // 1. Sunbough Collegium Cross-Book Mysteries & Boss Payoffs
  // ---------------------------------------------------------------------------
  const sunboughAudit = auditAdventurePathModule(SUNBOUGH_AP_MODULE);
  assert.equal(sunboughAudit.valid, true, `Sunbough audit failed: ${sunboughAudit.errors.join(' | ')}`);

  assert.equal(
    S3_BEETLE_CIPHER_PUZZLE.mechanic?.kind === 'cipher' &&
      cipherSolved(S3_BEETLE_CIPHER_PUZZLE.mechanic, 'BEETLE EGG'),
    true,
    'Sunbough S3 Beetle Cipher should solve with BEETLE EGG',
  );
  assert.equal(S7_ARCHIVE_STRONGBOX_PUZZLE.dials.length, 3);
  assert.equal(
    S11_KORIDE_ROUTE_PUZZLE.mechanic?.kind === 'triangulation' &&
      triangulationSolved(S11_KORIDE_ROUTE_PUZZLE.mechanic, 3, 2),
    true,
    'Sunbough S11 Route Triangulation should solve at (3, 2)',
  );
  assert.equal(
    S14_IXAMA_CHIME_PUZZLE.mechanic?.kind === 'melody' &&
      melodySolved(S14_IXAMA_CHIME_PUZZLE.mechanic, ['dawn', 'monsoon', 'canopy', 'sun']),
    true,
    'Sunbough S14 Ixama Chime should solve with dawn -> monsoon -> canopy -> sun',
  );
  assert.equal(
    S17_MIRROR_CONDUIT_PUZZLE.mechanic?.kind === 'pressure' &&
      pressureSolved(S17_MIRROR_CONDUIT_PUZZLE.mechanic, [2, 2, 2], 2),
    true,
    'Sunbough S17 Mirror Conduit should solve at [2,2,2] in 2 moves',
  );
  assert.equal(S23_FIVE_BRANCHES_MASTER_PUZZLE.dials.length, 5);

  const mockS23Boss: CombatEncounterData = {
    id: 'b6-mind-of-the-sovereign',
    title: 'Mind of the Sovereign',
    subtitle: 'Test encounter',
    severity: 'Extreme',
    xpReward: 160,
    ambientLight: 'bright',
    description: 'Test encounter',
    gridWidth: 16,
    gridHeight: 16,
    terrainTiles: [],
    pcSpawns: [{ x: 1, y: 1 }],
    enemies: [
      { id: 'b6-s23-aspect-1', name: 'Aspect I', level: 20, maxHp: 300, ac: 40, saves: { fortitude: 30, reflex: 30, will: 30 }, perception: 30, speedFt: 30, strikes: [], spawnX: 8, spawnY: 8, traits: [] } as unknown as CombatEncounterData['enemies'][number],
    ],
  };
  const adjustedS23 = adjustSunboughEncounter(
    {} as CampaignState,
    null,
    mockS23Boss,
    new Set(['s23_five_branches_chord_solved']),
  );
  assert.ok(
    adjustedS23.enemies[0].startingConditions?.some((c) => c.name === 'Enfeebled') &&
      adjustedS23.enemies[0].startingConditions?.some((c) => c.name === 'Stupefied'),
    'Solving S23 Five-Branches chord should apply Enfeebled & Stupefied to Mind of the Sovereign aspects',
  );

  // ---------------------------------------------------------------------------
  // 2. Beyond the Frontier Campaign-Long Mysteries (Solve + Fail Stakes)
  // ---------------------------------------------------------------------------
  assert.equal(FRONTIER_MYSTERIES.length, 3);
  let frontier = createFrontierCampaignState();
  const initialBrassClock = frontier.threatClocks['brass-regent'];
  const failFrontier = resolveFrontierMysteryAttempt(frontier, 'frontier-mystery-jistkan-cipher', {
    kind: 'cipher',
    answer: 'WRONG GUESS',
  });
  assert.equal(failFrontier.solved, false);
  assert.equal(
    failFrontier.state.threatClocks['brass-regent'],
    initialBrassClock + 1,
    'Failed Frontier cipher must spike Brass Regent threat clock +1',
  );

  const solveFrontier1 = resolveFrontierMysteryAttempt(
    failFrontier.state,
    'frontier-mystery-jistkan-cipher',
    { kind: 'cipher', answer: 'REGENT RELAY' },
  );
  assert.equal(solveFrontier1.solved, true);
  assert.ok(solveFrontier1.state.resources.materials > frontier.resources.materials);

  const solveFrontier2 = resolveFrontierMysteryAttempt(
    solveFrontier1.state,
    'frontier-mystery-blackwater-sluice',
    { kind: 'pressure', values: [2, 2, 2], moves: 3 },
  );
  assert.equal(solveFrontier2.solved, true);

  const baseBuffs = getFortCombatBuffs(frontier);
  const baseEpilogue = getFrontierEpilogueTracking(solveFrontier2.state)[0].progressPct;
  const solveFrontier3 = resolveFrontierMysteryAttempt(
    solveFrontier2.state,
    'frontier-mystery-hollow-star-triangulation',
    { kind: 'triangulation', x: 2, y: 3 },
  );
  assert.equal(solveFrontier3.solved, true);
  frontier = solveFrontier3.state;
  const fortBuffs = getFortCombatBuffs(frontier);
  assert.equal(
    fortBuffs.perceptionBonus,
    baseBuffs.perceptionBonus + 1,
    'Astral Triangulation should grant +1 initiative over baseline Fort buffs',
  );
  assert.equal(
    fortBuffs.expeditionTempHp,
    baseBuffs.expeditionTempHp + 5,
    'Solved Frontier mysteries should stack +5 expedition temp HP over baseline Fort buffs',
  );
  assert.equal(
    fortBuffs.siegeBonusTempHp,
    baseBuffs.siegeBonusTempHp + 3,
    'Blackwater Sluice mystery should add +3 siege temp HP over baseline Fort buffs',
  );
  assert.ok(
    getFrontierEpilogueTracking(frontier)[0].progressPct >= Math.min(100, baseEpilogue + 15),
    'Solving Astral Triangulation should boost epilogue progress by +15%',
  );

  // ---------------------------------------------------------------------------
  // 3. Fightin' 'Round the World Syndicate Cases (Solve + Fail Stakes)
  // ---------------------------------------------------------------------------
  assert.equal(TOURNAMENT_MYSTERIES.length, 3);
  let career = createTournamentCareerState();
  career = { ...career, purseCp: 10000, metaState: { ...career.metaState, crowdHype: 5 } };
  const failCase1 = resolveTournamentMysteryAttempt(career, 'tour-mystery-loaded-chronometer', {
    kind: 'cipher',
    answer: 'BAD GUESS',
  });
  assert.equal(failCase1.solved, false);
  assert.equal(failCase1.state.purseCp, 6000, 'False Case I filing must fine -40 gp (4000 cp)');
  assert.equal(failCase1.state.metaState.crowdHype, 4, 'False Case I filing must reduce Crowd Hype by 1');

  const solveCase1 = resolveTournamentMysteryAttempt(
    failCase1.state,
    'tour-mystery-loaded-chronometer',
    { kind: 'cipher', answer: 'RIGGED BELL' },
  );
  assert.equal(solveCase1.solved, true);
  assert.equal(solveCase1.state.purseCp, 18000);

  const solveCase2 = resolveTournamentMysteryAttempt(
    {
      ...solveCase1.state,
      paddockState: { ...solveCase1.state.paddockState, grudgeTargetRivalId: 'iron-scrapyard' },
    },
    'tour-mystery-counterfeit-sponsor',
    {
      kind: 'dials',
      selections: {
        'dial-tour-crest': 'Gilded Mask',
        'dial-tour-official': 'Bell-Keeper',
        'dial-tour-leg': 'Oppara Finals',
      },
    },
  );
  assert.equal(solveCase2.solved, true);
  assert.equal(solveCase2.state.paddockState.grudgeTargetRivalId, null, 'Case II must clear active grudge match');

  const solveCase3 = resolveTournamentMysteryAttempt(
    {
      ...solveCase2.state,
      paddockState: { ...solveCase2.state.paddockState, boutWear: 3 },
    },
    'tour-mystery-irorium-vault',
    { kind: 'melody', notes: ['brass', 'iron', 'silver', 'gold'] },
  );
  assert.equal(solveCase3.solved, true);
  assert.equal(solveCase3.state.paddockState.boutWear, 0, 'Case III must restore squad to 0 Wear');

  // ---------------------------------------------------------------------------
  // 4. Bells of the Seven-Fold Seal Module, Subsystems, Mysteries & Maps
  // ---------------------------------------------------------------------------
  const bellsAudit = auditAdventurePathModule(BELLS_AP_MODULE);
  assert.equal(bellsAudit.valid, true, `Bells AP audit failed: ${bellsAudit.errors.join(' | ')}`);
  assert.equal(BELLS_ACT1_ENCOUNTERS.length, 5);
  assert.equal(ALL_BELLS_MAPS.length, 8);
  for (const map of ALL_BELLS_MAPS) {
    const diskPath = path.join(process.cwd(), 'public', map.url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing Bells battlemap on disk: ${diskPath}`);
  }
  for (const spec of BELLS_ACT1_ENCOUNTERS) {
    const compiled = compileEncounterSpec(spec);
    assert.ok(compiled.enemies.length > 0, `Compiled Bells encounter ${spec.id} must have enemies`);
  }

  let bellsState = createInitialBellsState();
  bellsState = shrineHarmonySubsystem.applyAction(
    bellsState,
    {
      type: 'break-taboo',
      tabooId: 'taboo-act1-never-strike-in-anger',
    },
    {} as CampaignState,
  ).state;
  assert.equal(bellsState.purificationRequired, true);
  bellsState = shrineHarmonySubsystem.applyAction(
    bellsState,
    { type: 'perform-purification-rite' },
    {} as CampaignState,
  ).state;
  assert.equal(bellsState.purificationRequired, false);
  for (const bell of WARD_BELLS) {
    bellsState = shrineHarmonySubsystem.applyAction(
      bellsState,
      { type: 'restore-bell', bellId: bell.id },
      {} as CampaignState,
    ).state;
  }
  const firstWoodGift = KAMI_RELIC_GIFTS.find((g) => g.aspect === 'wood' && g.minLevel === 2);
  assert.ok(firstWoodGift, 'Expected a Level 2 wood Kami Relic gift');
  const giftRes = kamiRelicSubsystem.applyAction(
    bellsState,
    {
      type: 'awaken-gift',
      characterId: 'pc-bells-1',
      giftId: firstWoodGift.id,
      characterLevel: 2,
    },
    {} as CampaignState,
  );
  assert.equal(giftRes.ok, true, giftRes.reason);
  bellsState = giftRes.state;
  assert.equal(bellsState.characterRelics['pc-bells-1'].awakenedGiftIds.length, 1);

  assert.equal(BELLS_MYSTERIES.length, 3);
  const bellsM1 = resolveBellsMysteryAttempt(bellsState, 'bells-mystery-clapper-cipher', {
    kind: 'cipher',
    answer: 'KUROGANE',
  });
  assert.equal(bellsM1.solved, true);
  const bellsM2 = resolveBellsMysteryAttempt(bellsM1.state, 'bells-mystery-tide-weir-balance', {
    kind: 'pressure',
    values: [2, 2, 2],
    moves: 3,
  });
  assert.equal(bellsM2.solved, true);
  const bellsM3 = resolveBellsMysteryAttempt(bellsM2.state, 'bells-mystery-sevenfold-chord', {
    kind: 'melody',
    notes: ['cedar', 'river', 'forest', 'snow', 'caldera', 'tide'],
  });
  assert.equal(bellsM3.solved, true);
  assert.equal(getActSevenBellStakes(bellsM3.state).torLinnormPacified, true);

  const bellsS4 = compileEncounterSpec(BELLS_ACT1_ENCOUNTERS[4]);
  const bellsS4Adj = adjustBellsEncounter(
    {} as CampaignState,
    bellsM3.state,
    bellsS4,
    new Set(['bells_mystery_clapper_decoded', 'bells_mystery_weir_harmonized']),
  );
  const bellsSpearman = bellsS4Adj.enemies.find((e) => e.id === 'bells-s4-spearman-1');
  assert.ok(bellsSpearman?.startingConditions?.some((c) => c.name === 'Stupefied'));

  // ---------------------------------------------------------------------------
  // 5. Chains of the Ashen Crown Module, Subsystems, Mysteries & Maps
  // ---------------------------------------------------------------------------
  const chainsAudit = auditAdventurePathModule(CHAINS_AP_MODULE);
  assert.equal(chainsAudit.valid, true, `Chains AP audit failed: ${chainsAudit.errors.join(' | ')}`);
  assert.equal(CHAINS_ACT1_ENCOUNTERS.length, 5);
  assert.equal(ALL_CHAINS_MAPS.length, 8);
  for (const map of ALL_CHAINS_MAPS) {
    const diskPath = path.join(process.cwd(), 'public', map.url.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing Chains battlemap on disk: ${diskPath}`);
  }
  for (const spec of CHAINS_ACT1_ENCOUNTERS) {
    const compiled = compileEncounterSpec(spec);
    assert.ok(compiled.enemies.length > 0, `Compiled Chains encounter ${spec.id} must have enemies`);
  }

  let chainsState = createInitialChainsState();
  chainsState = safehouseHeatSubsystem.applyAction(
    chainsState,
    {
      type: 'adjust-heat',
      delta: 5,
      reason: 'Alarm bell rung across Westcrown docks',
    },
    {} as CampaignState,
  ).state;
  assert.equal(chainsState.safehouseHeat, 6);
  assert.equal(chainsState.compromisedSweepActive, true);
  chainsState = safehouseHeatSubsystem.applyAction(
    chainsState,
    { type: 'resolve-compromised-sweep' },
    {} as CampaignState,
  ).state;
  assert.equal(chainsState.safehouseHeat, 2);
  assert.equal(chainsState.compromisedSweepActive, false);

  chainsState = oathRelicSubsystem.applyAction(
    chainsState,
    {
      type: 'awaken-gift',
      characterId: 'pc-chains-1',
      giftId: 'chains-gift-light-minor',
    },
    {} as CampaignState,
  ).state;
  assert.equal(chainsState.characterRelics[0].awakenedGiftIds.length, 1);

  assert.equal(CHAINS_MYSTERIES.length, 3);
  const chainsFail = resolveChainsMysteryAttempt(chainsState, 'chains-mystery-red-wax-cipher', {
    kind: 'cipher',
    answer: 'WRONG',
  });
  assert.equal(chainsFail.solved, false);
  assert.equal(chainsFail.state.safehouseHeat, 3, 'Failed Chains cipher must add +1 Safehouse Heat');

  const chainsM1 = resolveChainsMysteryAttempt(chainsFail.state, 'chains-mystery-red-wax-cipher', {
    kind: 'cipher',
    answer: 'ASHEN CROWN',
  });
  assert.equal(chainsM1.solved, true);
  assert.ok(chainsM1.state.collectedLoopholes.includes('loophole-1-vex-witness'));

  const chainsM2 = resolveChainsMysteryAttempt(chainsM1.state, 'chains-mystery-velvet-grid', {
    kind: 'triangulation',
    x: 3,
    y: 1,
  });
  assert.equal(chainsM2.solved, true);
  assert.equal(chainsM2.state.coverIdentityStatus, 'Fresh');

  const chainsM3 = resolveChainsMysteryAttempt(chainsM2.state, 'chains-mystery-voiding-seal', {
    kind: 'dials',
    selections: {
      'clause-witness': 'Unwitnessed Forgery',
      'clause-jurisdiction': 'Double-Counted Quorum',
      'clause-sublease': 'Unauthorized Nidal Sub-Lease',
      'clause-default': 'Material Breach Addendum',
    },
  });
  assert.equal(chainsM3.solved, true);
  assert.equal(getActSevenCharterStakes(chainsM3.state).disBreachUnlocked, true);

  let chainsAllLoopholes = chainsM3.state;
  for (const lp of INFERNAL_LOOPHOLES) {
    chainsAllLoopholes = safehouseHeatSubsystem.applyAction(
      chainsAllLoopholes,
      { type: 'collect-loophole', loopholeId: lp.id },
      {} as CampaignState,
    ).state;
  }
  assert.equal(chainsAllLoopholes.collectedLoopholes.length, 6);

  const chainsS4 = compileEncounterSpec(CHAINS_ACT1_ENCOUNTERS[4]);
  const chainsS4Adj = adjustChainsEncounter(
    {} as CampaignState,
    chainsM3.state,
    chainsS4,
    new Set(['chains_mystery_red_wax_decoded']),
  );
  assert.equal(
    chainsS4Adj.enemies.some((e) => e.id === 'chains-s4-ruffian-1'),
    false,
    'Loophole I must cause Magistrate Vex’s Enforcer to desert',
  );
  const vex = chainsS4Adj.enemies.find((e) => e.id === 'chains-s4-vex-1');
  assert.ok(vex?.startingConditions?.some((c) => c.name === 'Frightened'));

  // ---------------------------------------------------------------------------
  // 6. Side-Campaign Tactical Sprite Sheets (8 Sheets / 64 Standees)
  // ---------------------------------------------------------------------------
  assert.equal(SIDE_CAMPAIGN_SPRITE_SHEET_ORDER.length, 8);
  assert.equal(SIDE_CAMPAIGN_SPRITE_LIST.length, 64);

  for (const sheetId of SIDE_CAMPAIGN_SPRITE_SHEET_ORDER) {
    const meta = SIDE_CAMPAIGN_SPRITE_SHEET_METADATA[sheetId];
    const diskPath = path.join(process.cwd(), 'src', 'assets', 'images', meta.filename);
    assert.ok(fs.existsSync(diskPath), `Missing side-campaign sprite sheet on disk: ${diskPath}`);
    const sheetCells = SIDE_CAMPAIGN_SPRITE_LIST.filter((c) => c.sheetId === sheetId);
    assert.equal(sheetCells.length, meta.cols * meta.rows, `Sheet ${sheetId} should define 8 cells`);
    const seenCoords = new Set<string>();
    for (const c of sheetCells) {
      assert.ok(c.col >= 0 && c.col < meta.cols, `Invalid col for ${c.id}`);
      assert.ok(c.row >= 0 && c.row < meta.rows, `Invalid row for ${c.id}`);
      const coord = `${c.col},${c.row}`;
      assert.equal(seenCoords.has(coord), false, `Duplicate grid coordinate ${coord} in ${sheetId}`);
      seenCoords.add(coord);
      assert.equal(parseSideCampaignSpriteUri(sideCampaignSpriteUri(c.id)), c.id);
    }
  }

  for (const camp of ['bells', 'chains', 'frontier', 'world-beneath'] as const) {
    assert.equal(getSideCampaignSprites(camp).length, 16, `${camp} must expose 16 standee sprites`);
  }

  for (const enc of BELLS_ACT1_ENCOUNTERS) {
    for (const c of enc.creatures) {
      const spriteId = resolveSideCampaignCreatureSpriteId({
        campaignId: 'bells',
        creatureId: c.id,
        name: c.name ?? c.id,
      });
      assert.ok(spriteId.startsWith('bells-'), `Bells creature ${c.id} resolved unexpectedly to ${spriteId}`);
    }
  }
  for (const enc of CHAINS_ACT1_ENCOUNTERS) {
    for (const c of enc.creatures) {
      const spriteId = resolveSideCampaignCreatureSpriteId({
        campaignId: 'chains',
        creatureId: c.id,
        name: c.name ?? c.id,
      });
      assert.ok(spriteId.startsWith('chains-'), `Chains creature ${c.id} resolved unexpectedly to ${spriteId}`);
    }
  }
  assert.equal(
    resolveSideCampaignCreatureSpriteId({
      campaignId: 'frontier',
      name: 'Frostspine Yeti',
      traits: ['cold', 'beast'],
      regionId: 'frostspine',
    }),
    'frontier-crag-yeti',
  );
  assert.equal(
    resolveSideCampaignCreatureSpriteId({
      campaignId: 'world-beneath',
      name: 'Alghollthu Veiled Master',
      traits: ['aberration'],
      regionId: 'alghollthu-trench',
      stratum: 'Orv',
    }),
    'wb-alghollthu-master',
  );

  console.log('ALL SIDE-CAMPAIGN MYSTERY, MODULE & SPRITE ATLAS TESTS PASSED!');
}

runTests();
