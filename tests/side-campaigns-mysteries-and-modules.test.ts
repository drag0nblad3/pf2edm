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
import type { CampaignState, CombatEncounterData, Combatant, SessionModule } from '../src/types/pf2e';
import { createCampaignState } from '../src/data/campaigns/factory';
import { STARSTONE_CAMPAIGN_ID } from '../src/data/campaigns/definitions';
import { SUNBOUGH_CAMPAIGN_ID } from '../src/data/campaigns/sunbough/module';
import { SUNBOUGH_MAPS } from '../src/data/campaigns/sunbough/maps';
import {
  deriveSunboughCampaignPhase,
  executeSunboughCombatPower,
  FIELD_PARTNER_SPECS,
} from '../src/data/campaigns/sunbough/campusRuntime';
import { ASHES_CAMPAIGN_ID } from '../src/data/campaigns/ashes-of-the-whispering-tyrant/module';
import { ASHES_MAPS } from '../src/data/campaigns/ashes-of-the-whispering-tyrant/mapsAndEncounters';
import {
  CRUSADER_RELIC_GIFTS,
  createInitialAshesState,
} from '../src/data/campaigns/ashes-of-the-whispering-tyrant/subsystems';
import {
  describeRelicGiftStatus,
  executeAshesRelicPower,
  projectAshesRelicCombatGrants,
} from '../src/data/campaigns/ashes-of-the-whispering-tyrant/relicRuntime';
import { validatePartyForSession } from '../src/lib/pf2eRules';
import { canAccessSessionOutfitter } from '../src/lib/campaigns/sessionPresentation';
import { milestoneLevel, usesMilestoneAdvancement } from '../src/lib/campaigns/milestoneAdvancement';
import { registerBuiltInAdventurePaths } from '../src/data/campaigns/registerBuiltInAdventurePaths';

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

  // ---------------------------------------------------------------------------
  // 7. Cross-Campaign Progression, World Flags, Battlemaps & Runtime Regressions
  // ---------------------------------------------------------------------------
  registerBuiltInAdventurePaths();
  const playableIds = [STARSTONE_CAMPAIGN_ID, SUNBOUGH_CAMPAIGN_ID, ASHES_CAMPAIGN_ID] as const;

  // 7a. Linear Level 1 -> 20 progression never fails validatePartyForSession
  for (const campaignId of playableIds) {
    let campaign = createCampaignState(campaignId);
    assert.ok(campaign.sessions.length >= 20, `${campaignId} should have full 1-20 session catalog`);
    const activeIds = new Set(campaign.activePartyIds);
    let party = campaign.roster
      .filter((pc) => activeIds.has(pc.id))
      .map((pc) => ({ ...pc, level: 1, xp: 0 }));
    assert.ok(party.length >= 4, `${campaignId} should start with at least 4 active PCs`);

    for (const session of campaign.sessions) {
      const check = validatePartyForSession(party, session.levelRange);
      assert.equal(
        check.valid,
        true,
        `${campaignId} session ${session.sessionNumber} (${session.title}) failed validatePartyForSession at L${party[0].level} (${party[0].xp} XP): ${check.reasons.join(' | ')}`,
      );
      if (usesMilestoneAdvancement(campaign)) {
        const nextLevel = milestoneLevel(campaign, session.sessionNumber);
        campaign = {
          ...campaign,
          completedSessions: [
            ...campaign.completedSessions,
            {
              sessionNumber: session.sessionNumber,
              sessionId: session.id,
              title: session.title,
              completedAt: '2026-12-29T00:00:00Z',
              summary: 'Completed in progression test',
              partyIds: party.map((p) => p.id),
            } as unknown as CampaignState['completedSessions'][number],
          ],
        };
        party = party.map((pc) => ({ ...pc, level: Math.max(pc.level, nextLevel), xp: 0 }));
      } else {
        const gainXp = session.advancementXp ?? 0;
        party = party.map((pc) => {
          let level = pc.level;
          let xp = pc.xp + gainXp;
          while (xp >= 1000 && level < 20) {
            level += 1;
            xp -= 1000;
          }
          return { ...pc, level, xp };
        });
      }
    }
    assert.equal(party[0].level, 20, `${campaignId} should reach Level 20 by campaign end`);
  }

  // 7b. Every requiresFlag / triggerFlag in playable campaigns is actually set somewhere
  const collectSessionFlags = (sessions: readonly SessionModule[]) => {
    const setFlags = new Set<string>();
    const refFlags = new Set<string>();

    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        for (const item of node) walk(item);
        return;
      }
      const obj = node as Record<string, unknown>;
      // Conversation / story choice records emit `choice:<choice.id>:<choice.value>`
      if (obj.choice && typeof obj.choice === 'object') {
        const ch = obj.choice as Record<string, unknown>;
        if (typeof ch.id === 'string' && typeof ch.value === 'string') {
          setFlags.add(`choice:${ch.id}:${ch.value}`);
        }
      }
      for (const [k, v] of Object.entries(obj)) {
        if (typeof v === 'string' && v.trim()) {
          if (
            k === 'setsFlag' ||
            k === 'setFlagOnSuccess' ||
            k === 'setsFlagOnSolve' ||
            k === 'setsFlagOnVictory' ||
            k === 'setsFlagOnComplete' ||
            k === 'setsFlagOnFailure' ||
            k === 'victoryFlag' ||
            k === 'winFlag' ||
            k === 'flag'
          ) {
            setFlags.add(v);
          } else if (k === 'finishedFlag') {
            setFlags.add(v);
            setFlags.add(`${v}:place-1`);
            setFlags.add(`${v}:place-2`);
            setFlags.add(`${v}:place-3`);
          } else if (k === 'requiresFlag' || k === 'triggerFlag') {
            refFlags.add(v);
          }
        } else if (Array.isArray(v)) {
          if (
            k === 'extraFlagsOnSuccess' ||
            k === 'setsFlagsOnVictory' ||
            k === 'victoryFlags' ||
            k === 'grantWorldFlags' ||
            k === 'worldFlags'
          ) {
            for (const f of v) {
              if (typeof f === 'string' && f.trim()) setFlags.add(f);
            }
          } else {
            walk(v);
          }
        } else if (v && typeof v === 'object') {
          walk(v);
        }
      }
    };

    for (const s of sessions) walk(s);
    return { setFlags, refFlags };
  };

  for (const campaignId of playableIds) {
    const campaign = createCampaignState(campaignId);
    const { setFlags, refFlags } = collectSessionFlags(campaign.sessions);
    // Include subsystem/state flags that are set by campaign subsystems or initial state
    for (const f of campaign.worldFlags) setFlags.add(f);
    // Include flags explicitly checked in runtime phase derivation
    if (campaignId === SUNBOUGH_CAMPAIGN_ID) {
      assert.equal(
        deriveSunboughCampaignPhase(['s12_embassy_commissioned'], 0, null).bookNumber,
        4,
        's12_embassy_commissioned should advance Sunbough phase to Book 4',
      );
      assert.equal(
        deriveSunboughCampaignPhase(['s16_plaza_pact_sealed'], 0, null).bookNumber,
        5,
        's16_plaza_pact_sealed should advance Sunbough phase to Book 5',
      );
      assert.ok(setFlags.has('s12_embassy_commissioned'), 's12_embassy_commissioned must be set in Sunbough');
      assert.ok(setFlags.has('s16_plaza_pact_sealed'), 's16_plaza_pact_sealed must be set in Sunbough');
    }
    const deadFlags = [...refFlags].filter((f) => !setFlags.has(f));
    assert.deepEqual(
      deadFlags,
      [],
      `${campaignId} has referenced requiresFlag/triggerFlag values never set in any session: ${deadFlags.join(', ')}`,
    );
  }

  // 7c. Every battlemap URL in Sunbough and Ashes resolves to an existing file in public/assets/aistudio/ and uses BASE_URL
  const aistudioDir = path.resolve(process.cwd(), 'public/assets/aistudio');
  for (const [label, mapsObj] of [
    ['Sunbough', SUNBOUGH_MAPS],
    ['Ashes', ASHES_MAPS],
  ] as const) {
    for (const [key, spec] of Object.entries(mapsObj)) {
      const marker = 'assets/aistudio/';
      const idx = spec.url.indexOf(marker);
      assert.ok(idx >= 0, `${label} map ${key} url should contain ${marker}: ${spec.url}`);
      const relFile = spec.url.slice(idx + marker.length);
      const diskPath = path.join(aistudioDir, relFile);
      assert.ok(fs.existsSync(diskPath), `${label} map ${key} missing file on disk: ${diskPath}`);
    }
  }
  const ashesMapsSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/data/campaigns/ashes-of-the-whispering-tyrant/mapsAndEncounters.ts'),
    'utf8',
  );
  assert.ok(
    ashesMapsSource.includes('import.meta.env?.BASE_URL') && !ashesMapsSource.includes("url: '/assets/aistudio/"),
    'Ashes mapsAndEncounters.ts must prefix battlemap URLs with import.meta.env?.BASE_URL',
  );
  const ashesAssetManifest = JSON.parse(
    fs.readFileSync(
      path.resolve(process.cwd(), 'src/data/campaigns/ashes-of-the-whispering-tyrant/asset-generation-list.json'),
      'utf8',
    ),
  ) as { assets: Array<{ id: string; category: string; src?: string }> };
  for (const asset of ashesAssetManifest.assets.filter((a) => a.category === 'battlemap' && a.src)) {
    const rel = asset.src!.replace(/^\/assets\/aistudio\//, '');
    assert.ok(
      rel.endsWith('.webp') && fs.existsSync(path.join(aistudioDir, rel)),
      `Ashes asset-generation-list.json battlemap ${asset.id} must resolve to an existing .webp file: ${asset.src}`,
    );
  }

  // 7d. Early-session outfitter access in Sunbough (Session 1) and Ashes (Session 0/1)
  const sunboughFresh = createCampaignState(SUNBOUGH_CAMPAIGN_ID);
  const ashesFresh = createCampaignState(ASHES_CAMPAIGN_ID);
  const stubHubNode = { id: 'stub-hub', type: 'hub' } as unknown as CampaignState['sessions'][number]['nodes'][string];
  const stubConvNode = { id: 'stub-conv', type: 'conversation' } as unknown as CampaignState['sessions'][number]['nodes'][string];
  const stubCombatNode = { id: 'stub-combat', type: 'combat' } as unknown as CampaignState['sessions'][number]['nodes'][string];
  assert.equal(canAccessSessionOutfitter(sunboughFresh, 1, stubHubNode), true);
  assert.equal(canAccessSessionOutfitter(sunboughFresh, 1, stubConvNode), true);
  assert.equal(canAccessSessionOutfitter(sunboughFresh, 1, stubCombatNode), false);
  assert.equal(canAccessSessionOutfitter(ashesFresh, 0, stubHubNode), true);
  assert.equal(canAccessSessionOutfitter(ashesFresh, 1, stubConvNode), true);
  assert.equal(canAccessSessionOutfitter(ashesFresh, 0, stubCombatNode), false);

  // 7e. Ashes relic runtime: party-wide bonuses without bound relic + all 30 gifts live
  const unboundPc = ashesFresh.roster[0];
  const ashesStateUnbound = {
    ...createInitialAshesState(),
    consecratedSites: ['sallowfield-crypt', 'carrion-hill-ossuary'] as ('sallowfield-crypt' | 'carrion-hill-ossuary')[],
    bastionUpgrades: ['scout-stables'] as ('scout-stables')[],
    characterRelics: {},
  };
  const unboundProj = projectAshesRelicCombatGrants([unboundPc], ashesStateUnbound);
  const unboundConds = unboundProj.partyStartingConditions[unboundPc.id] ?? [];
  assert.equal(unboundConds.length, 1, 'PC without bound relic should still receive Seal-Chord and Scout Stables');
  assert.ok(unboundConds[0].note?.startsWith('Lantern Watch:'), 'Unbound PC condition should use Lantern Watch fallback label');
  assert.ok(
    unboundConds[0].checkModifiers?.some((m) => m.selector === 'save' && m.value === 1) &&
      unboundConds[0].checkModifiers?.some((m) => m.selector === 'perception' && m.value === 1),
    'Unbound PC should receive both Fivefold Seal-Chord save bonus and Scout Stables Perception bonus',
  );

  for (const gift of CRUSADER_RELIC_GIFTS) {
    const status = describeRelicGiftStatus(
      gift,
      {
        characterId: unboundPc.id,
        keepsakeName: 'Test Keepsake',
        keepsakeForm: 'lantern-charm',
        primaryAspect: gift.aspect,
        secondaryAspect: null,
        awakenedGiftIds: [gift.id],
        capstoneFlareUsedToday: false,
      },
      20,
      5,
    );
    assert.equal(status.kind, 'live-in-combat');
    assert.notEqual(
      status.detail,
      'Awakened · Tracked on combatant card',
      `Crusader Relic gift ${gift.id} must not be flavor-only`,
    );
  }

  // Execute one newly wired Ashes active power (Purge Gravelands Blight) and verify blight removal
  const makeTestCombatant = (id: string, side: 'pc' | 'enemy', x: number, y: number): Combatant => ({
    id,
    name: id,
    side,
    level: 13,
    currentHp: 100,
    maxHp: 120,
    ac: 30,
    saves: { fortitude: 15, reflex: 15, will: 15 },
    perception: 18,
    speedFt: 25,
    x,
    y,
    initiative: 10,
    defeated: false,
    conditions: [],
    traits: side === 'enemy' ? ['undead'] : [],
  } as unknown as Combatant);

  const blightActor = makeTestCombatant('pc-1', 'pc', 2, 2);
  const blightedAlly: Combatant = {
    ...makeTestCombatant('pc-2', 'pc', 3, 2),
    conditions: [{ name: 'Sickened', value: 1 }],
  };
  const purgeRes = executeAshesRelicPower(
    [blightActor, blightedAlly],
    blightActor.id,
    {
      id: 'relic-life-M2-purge-blight',
      name: 'Purge Gravelands Blight',
      keepsakeName: 'Silver Lantern',
      actionCost: 2,
      frequency: 'once per day',
      targetKind: 'ally',
      rangeFt: 30,
      summary: 'Purge blight',
      mechanicalContract: 'Counteract blight',
    },
    blightedAlly.id,
  );
  assert.equal(purgeRes.ok, true);
  const updatedAlly = purgeRes.combatants.find((c) => c.id === blightedAlly.id)!;
  assert.equal(updatedAlly.conditions.some((c) => c.name === 'Sickened'), false, 'Purge Gravelands Blight should remove Sickened');
  assert.ok(updatedAlly.conditions.some((c) => c.name === 'Relic Gift' && c.durationRounds === 2));

  // 7f. Sunbough executeSunboughCombatPower attaches finite durationRounds, sourceId, and applicationId
  const sunActor = makeTestCombatant('scholar-1', 'pc', 2, 2);
  const sunEnemy = makeTestCombatant('foe-1', 'enemy', 4, 2);
  const zahirSpec = FIELD_PARTNER_SPECS.find((p) => p.peerId === 'zahir-slypaw')!;
  const sunEnemyRes = executeSunboughCombatPower(
    [sunActor, sunEnemy],
    sunActor.id,
    {
      id: zahirSpec.powerId,
      name: zahirSpec.powerName,
      keepsakeName: zahirSpec.name,
      actionCost: zahirSpec.actionCost,
      frequency: 'Once per encounter',
      targetKind: zahirSpec.targetKind,
      rangeFt: zahirSpec.rangeFt,
      summary: zahirSpec.summary,
      mechanicalContract: zahirSpec.mechanicalContract,
    },
    sunEnemy.id,
  );
  assert.equal(sunEnemyRes.ok, true);
  const debuffedFoe = sunEnemyRes.combatants.find((c) => c.id === sunEnemy.id)!;
  assert.ok(debuffedFoe.conditions.length >= 2);
  for (const cond of debuffedFoe.conditions) {
    assert.ok(typeof cond.durationRounds === 'number' && cond.durationRounds > 0, `Sunbough enemy condition ${cond.name} must have finite durationRounds`);
    assert.ok(Boolean(cond.sourceId), `Sunbough enemy condition ${cond.name} must have sourceId`);
    assert.ok(Boolean(cond.applicationId), `Sunbough enemy condition ${cond.name} must have applicationId`);
  }

  const amaraSpec = FIELD_PARTNER_SPECS.find((p) => p.peerId === 'amara-kofi')!;
  const sunAuraRes = executeSunboughCombatPower(
    [sunActor, sunEnemy],
    sunActor.id,
    {
      id: amaraSpec.powerId,
      name: amaraSpec.powerName,
      keepsakeName: amaraSpec.name,
      actionCost: amaraSpec.actionCost,
      frequency: 'Once per encounter',
      targetKind: amaraSpec.targetKind,
      rangeFt: amaraSpec.rangeFt,
      summary: amaraSpec.summary,
      mechanicalContract: amaraSpec.mechanicalContract,
    },
  );
  assert.equal(sunAuraRes.ok, true);
  const buffedScholar = sunAuraRes.combatants.find((c) => c.id === sunActor.id)!;
  assert.ok(buffedScholar.conditions.length >= 1);
  for (const cond of buffedScholar.conditions) {
    assert.ok(typeof cond.durationRounds === 'number' && cond.durationRounds > 0, `Sunbough aura condition ${cond.name} must have finite durationRounds`);
    assert.ok(Boolean(cond.sourceId), `Sunbough aura condition ${cond.name} must have sourceId`);
    assert.ok(Boolean(cond.applicationId), `Sunbough aura condition ${cond.name} must have applicationId`);
  }

  console.log('ALL SIDE-CAMPAIGN MYSTERY, MODULE & SPRITE ATLAS TESTS PASSED!');
}

runTests();
