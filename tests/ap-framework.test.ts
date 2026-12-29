import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import hazardArchive from '../src/data/compendium/source-databases/hazards-001.json';
import {
  AUTHORED_CAMPAIGN_DEFINITIONS,
  CUSTOM_CAMPAIGN_ID,
  STARSTONE_CAMPAIGN_ID,
  campaignDefinition,
  listAuthoredCampaignDefinitions,
} from '../src/data/campaigns/definitions';
import { createCampaignState } from '../src/data/campaigns/factory';
import { groupCampaignSaves } from '../src/data/campaigns/library';
import { ASHES_AP_MODULE } from '../src/data/campaigns/ashes-of-the-whispering-tyrant/module';
import { ASHES_MAPS } from '../src/data/campaigns/ashes-of-the-whispering-tyrant/mapsAndEncounters';
import {
  deriveAshesEscalationPhase,
  executeAshesRelicPower,
} from '../src/data/campaigns/ashes-of-the-whispering-tyrant/relicRuntime';
import { SUNBOUGH_AP_MODULE } from '../src/data/campaigns/sunbough/module';
import { SUNBOUGH_BOOK1_ENCOUNTERS } from '../src/data/campaigns/sunbough/encounters';
import { SUNBOUGH_BOOK2_ENCOUNTERS } from '../src/data/campaigns/sunbough/encountersBook2';
import { lookupEnemySprite } from '../src/data/enemySpriteMap';
import {
  deriveSunboughCampaignPhase,
  executeSunboughCombatPower,
  getSunboughSeason,
} from '../src/data/campaigns/sunbough/campusRuntime';
import type { SunboughApState } from '../src/data/campaigns/sunbough/types';
import { isClassifiedWall } from '../src/data/mapWalls';
import { registerBuiltInAdventurePaths } from '../src/data/campaigns/registerBuiltInAdventurePaths';
import { searchCreatures } from '../src/lib/bestiary';
import { searchEquipment } from '../src/lib/equipmentCompendium';
import { validateBackupCampaign } from '../src/lib/deviceBackup';
import { sanitizeAndMigrateSlot } from '../src/lib/campaigns/saveMigration';
import {
  canAccessSessionOutfitter,
  resolveCampaignNpcPortrait,
} from '../src/lib/campaigns/sessionPresentation';
import { initializeCombatants } from '../src/lib/combatEngine';
import { adjustApEncounter } from '../src/lib/campaigns/apFramework/compiler';
import {
  auditAdventurePathModule,
  compileAdventurePathCampaignState,
  compileEncounterSpec,
  dispatchApSubsystemAction,
  listAdventurePathModules,
  readApModuleState,
  registerAdventurePathModule,
  resolveAdventurePathTerminology,
  resolveAdventurePathTheme,
  unregisterAdventurePathModule,
  type AdventurePathModule,
} from '../src/lib/campaigns/apFramework';
import type { ExplorationScene } from '../src/types/pf2e';

// 1. No placeholder Adventure Path campaigns are registered by default.
assert.equal(listAdventurePathModules().length, 0);
assert.deepEqual(
  listAuthoredCampaignDefinitions().map((d) => d.id),
  [STARSTONE_CAMPAIGN_ID],
);
assert.equal(AUTHORED_CAMPAIGN_DEFINITIONS.length, 1);

// Pull real pinned Foundry source IDs for synthetic contract verification only.
const levelOneCreature = searchCreatures({ minLevel: 1, maxLevel: 1 }).find((c) => c.strikes.length > 0);
assert.ok(levelOneCreature, 'Expected at least one level-1 creature with strikes in pinned bestiary.');
const realHazardId = Object.keys(hazardArchive.records)[0];
assert.ok(realHazardId, 'Expected at least one hazard in pinned hazards archive.');
const realItem = searchEquipment({ maxLevel: 2, commonOnly: true })[0];
assert.ok(realItem, 'Expected at least one common low-level equipment record.');

interface CustomTensionState extends Record<string, unknown> {
  schemaVersion: 2;
  dreadClock: number;
  maxDread: number;
  mappedRegions: string[];
}

type CustomTensionAction =
  | { readonly type: 'survey_region'; readonly regionId: string; readonly costGp?: number }
  | { readonly type: 'trigger_omen'; readonly delta: number };

const TEST_AP_ID = 'ap-framework-test-harness';

const testModule: AdventurePathModule<CustomTensionState> = {
  id: TEST_AP_ID,
  title: 'Test Adventure Path Harness',
  subtitle: 'Contract Verification Harness (Unshipped)',
  levelRange: { min: 1, max: 10 },
  startingLevel: 1,
  startingTreasuryGp: 35,
  hubName: 'Harbor Watchpost',
  patronName: 'Harbormaster Vex',
  overarchingPlot: 'Synthetic contract harness proving AP sovereignty and engine integration.',
  theme: {
    id: 'parchment-maritime',
    mood: 'Salt-weathered coastal gothic',
    colorScheme: 'light',
    palette: {
      canvas: '#F4EFE4',
      surface: '#EAE2D0',
      surfaceElevated: '#FDFBF7',
      border: '#C9BEA7',
      textPrimary: '#1D2228',
      textMuted: '#5B626B',
      accent: '#8B3A2B',
      accentContrast: '#FDFBF7',
      danger: '#A62B2B',
      success: '#2D6A4F',
      warning: '#9A6B16',
    },
    typography: {
      displayFont: '"Fraunces", Georgia, serif',
      bodyFont: '"Source Serif 4", Georgia, serif',
      monoFont: '"IBM Plex Mono", monospace',
    },
    cssVariables: {
      '--ap-border-style': 'double',
    },
  },
  terminology: {
    hubLabel: 'Coastal Settlement',
    patronLabel: 'Local Patron',
    partyLabel: 'Expedition Company',
    chapterLabel: 'Chapter',
    chronicleLabel: 'Ledger',
    customFactions: [
      { id: 'harbor-guild', name: 'Harbor Guild', description: 'Local dockworkers and pilots.', initialStanding: 1 },
    ],
  },
  roadmap: [
    {
      actNumber: 1,
      title: 'Book One',
      levelBand: 'Levels 1–4',
      region: 'Fog Coast',
      summary: 'Opening arc.',
      chapters: [
        {
          chapterNumber: 1,
          sessionNumber: 1,
          title: 'Opening Chapter',
          levelRange: { min: 1, max: 2 },
          region: 'Fog Coast',
          ventureCaptain: 'Harbormaster Vex',
          premise: 'Investigate the coastal anomaly.',
          continuityHooks: ['flag-opened'],
        },
      ],
    },
  ],
  worldFlags: {
    ap_harbor_mapped: {
      flag: 'ap_harbor_mapped',
      title: 'Harbor Approaches Charted',
      category: 'intel',
      summary: 'Mapped the outer reefs.',
      rippleEffect: 'Unlocks safe landing approaches.',
    },
  },
  knownNpcs: [
    {
      id: 'npc-vex',
      name: 'Harbormaster Vex',
      role: 'Harbor Warden',
      faction: 'Harbor Guild',
      attitude: 'Friendly',
      summary: 'Keeps the tide charts and local lanterns lit.',
      portraitUrl: '/bundled/custom-ap/vex.jpg',
      recognizedCharacters: {},
    },
  ],
  encounters: [
    {
      id: 'ap-enc-1',
      title: 'Pier Skirmish',
      subtitle: 'Wet timber pilings',
      description: 'Two level-1 foes at party level 1 (80 XP Moderate).',
      intendedPartyLevel: 1,
      expectedSeverity: 'Moderate',
      gridWidth: 12,
      gridHeight: 10,
      ambientLight: 'dim',
      terrainTiles: [{ x: 5, y: 5, terrain: 'difficult' }],
      pcSpawns: [
        { x: 1, y: 2 },
        { x: 1, y: 4 },
        { x: 1, y: 6 },
        { x: 1, y: 8 },
      ],
      creatures: [
        { compendiumId: levelOneCreature.id, id: 'foe-a', spawnX: 9, spawnY: 3 },
        { compendiumId: levelOneCreature.id, id: 'foe-b', spawnX: 9, spawnY: 6 },
      ],
      lootDrops: [
        {
          id: 'drop-1',
          name: realItem.n,
          gpValue: realItem.priceGp ?? 1,
          description: 'Pinned equipment drop.',
          equipmentSourceId: realItem.id,
        },
      ],
    },
  ],
  hazards: [
    {
      id: 'ap-haz-1',
      sourceId: realHazardId,
      name: 'Pinned Hazard Check',
      intendedPartyLevel: 1,
      locationKey: 'A2',
    },
  ],
  loot: [
    {
      id: 'ap-loot-1',
      name: realItem.n,
      gpValue: realItem.priceGp ?? 1,
      description: 'Pinned vault cache item.',
      equipmentSourceId: realItem.id,
    },
  ],
  stateLifecycle: {
    schemaVersion: 2,
    createInitialState: () => ({
      schemaVersion: 2,
      dreadClock: 0,
      maxDread: 6,
      mappedRegions: ['harbor-gate'],
    }),
    validateState: (raw): raw is CustomTensionState => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
      const s = raw as Partial<CustomTensionState>;
      return (
        s.schemaVersion === 2 &&
        typeof s.dreadClock === 'number' &&
        typeof s.maxDread === 'number' &&
        s.dreadClock >= 0 &&
        s.dreadClock <= s.maxDread &&
        Array.isArray(s.mappedRegions) &&
        s.mappedRegions.every((r) => typeof r === 'string')
      );
    },
    migrateState: (raw) => {
      const legacy = (raw && typeof raw === 'object' ? raw : {}) as {
        dreadClock?: number;
        mappedRegions?: string[];
      };
      return {
        schemaVersion: 2,
        dreadClock: typeof legacy.dreadClock === 'number' ? Math.max(0, Math.min(6, legacy.dreadClock)) : 0,
        maxDread: 6,
        mappedRegions: Array.isArray(legacy.mappedRegions) ? legacy.mappedRegions : ['harbor-gate'],
      };
    },
  },
  subsystems: [
    {
      id: 'dread-and-charting',
      name: 'Dread & Coastal Charting',
      description: 'Bespoke AP exploration pressure and region charting subsystem.',
      validateAction: (state, action) => {
        const typed = action as CustomTensionAction;
        if (typed.type === 'survey_region') {
          if (!typed.regionId.trim()) return { ok: false, reason: 'Region ID required.' };
          if (state.mappedRegions.includes(typed.regionId)) {
            return { ok: false, reason: `Region "${typed.regionId}" is already charted.` };
          }
          return { ok: true };
        }
        if (typed.type === 'trigger_omen') {
          if (typed.delta <= 0) return { ok: false, reason: 'Omen delta must be positive.' };
          return { ok: true };
        }
        return { ok: false, reason: 'Unsupported action type.' };
      },
      applyAction: (state, action) => {
        const typed = action as CustomTensionAction;
        if (typed.type === 'survey_region') {
          return {
            ok: true,
            state: {
              ...state,
              mappedRegions: [...state.mappedRegions, typed.regionId],
            },
            worldFlagsAdded: ['ap_harbor_mapped'],
            goldDeltaGp: -(typed.costGp ?? 0),
            logEntry: `Charted ${typed.regionId}.`,
          };
        }
        return {
          ok: true,
          state: {
            ...state,
            dreadClock: Math.min(state.maxDread, state.dreadClock + typed.delta),
          },
          logEntry: `Dread increased by ${typed.delta}.`,
        };
      },
      summarize: (state) => [
        { label: 'Dread', value: `${state.dreadClock}/${state.maxDread}` },
        { label: 'Charted Regions', value: `${state.mappedRegions.length}` },
      ],
    },
  ],
  customModes: [
    {
      id: 'coastal-chart',
      label: 'Coastal Chart',
      description: 'AP-owned exploration chart replacing the Grand Lodge view.',
      replacesDefaultHub: true,
    },
  ],
  presentation: {
    canAccessOutfitter: (_campaign, _sessionNumber, node) => node.id === 'harbor-market',
    resolveNpcPortrait: (_campaign, npcId) =>
      npcId === 'npc-custom-fallback' ? '/bundled/custom-ap/fallback.jpg' : undefined,
  },
  equivalenceLedger: [
    {
      id: 'eq-pier-skirmish',
      kind: 'encounter',
      referenceSlot: 'book1-ch1-area-a1',
      mechanicalContract: '2x Lv 1 creatures (80 XP Moderate), dim light, difficult timber tiles.',
      replacementStrategy: 'pinned-foundry-mechanics-original-prose',
      bundledAssetsOnly: true,
    },
  ],
};

// 2. Audit verifies valid module and catches broken IDs / out-of-bounds spawns.
const cleanAudit = auditAdventurePathModule(testModule);
assert.equal(cleanAudit.valid, true, `Expected clean audit, got errors: ${cleanAudit.errors.join('; ')}`);
assert.equal(cleanAudit.encounters.length, 1);
assert.equal(cleanAudit.encounters[0].totalXp, 80);
assert.equal(cleanAudit.encounters[0].computedSeverity, 'Moderate');
assert.equal(cleanAudit.encounters[0].severityMatches, true);
assert.equal(cleanAudit.hazards[0].resolved, true);
assert.equal(cleanAudit.loot.every((l) => l.resolved), true);
assert.equal(cleanAudit.customSubsystemCount, 1);
assert.equal(cleanAudit.customModeCount, 1);
assert.equal(cleanAudit.equivalenceRecordCount, 1);

const brokenAudit = auditAdventurePathModule({
  ...testModule,
  encounters: [
    {
      ...testModule.encounters![0],
      creatures: [{ compendiumId: 'nonexistent:creature', id: 'bad-1', spawnX: 2, spawnY: 2 }],
    },
  ],
  hazards: [{ id: 'bad-haz', sourceId: 'hazards:missing', name: 'Bad Hazard', intendedPartyLevel: 1, locationKey: 'Z9' }],
  loot: [{ id: 'bad-loot', name: 'Bad Item', gpValue: 5, description: 'Bad', equipmentSourceId: 'equipment:missing' }],
});
assert.equal(brokenAudit.valid, false);
assert.ok(brokenAudit.errors.some((e) => e.includes('nonexistent:creature')));
assert.ok(brokenAudit.errors.some((e) => e.includes('hazards:missing')));
assert.ok(brokenAudit.errors.some((e) => e.includes('equipment:missing')));

// 3. Encounter compiler emits valid native CombatEncounterData and rejects invalid coordinates/duplicates.
const compiledEncounter = compileEncounterSpec(testModule.encounters![0]);
assert.equal(compiledEncounter.xpReward, 80);
assert.equal(compiledEncounter.severity, 'Moderate');
assert.equal(compiledEncounter.enemies.length, 2);
assert.equal(compiledEncounter.enemies[0].compendiumId, levelOneCreature.id);
assert.throws(() =>
  compileEncounterSpec({
    ...testModule.encounters![0],
    creatures: [{ compendiumId: levelOneCreature.id, id: 'oob', spawnX: 99, spawnY: 1 }],
  }),
);
assert.throws(() =>
  compileEncounterSpec({
    ...testModule.encounters![0],
    creatures: [
      { compendiumId: levelOneCreature.id, id: 'dup', spawnX: 4, spawnY: 4 },
      { compendiumId: levelOneCreature.id, id: 'dup', spawnX: 5, spawnY: 5 },
    ],
  }),
);

// 4. Registry rejects reserved/duplicate IDs and cleanly wires campaign definition, factory, library, presentation, migration, and backup.
assert.throws(() => registerAdventurePathModule({ ...testModule, id: STARSTONE_CAMPAIGN_ID }));
assert.throws(() => registerAdventurePathModule({ ...testModule, id: CUSTOM_CAMPAIGN_ID }));

registerAdventurePathModule(testModule);
try {
  assert.throws(() => registerAdventurePathModule(testModule));
  assert.equal(campaignDefinition(TEST_AP_ID).title, testModule.title);
  assert.equal(campaignDefinition(TEST_AP_ID).supportsGeneratedSessions, false);
  assert.equal(resolveAdventurePathTheme(TEST_AP_ID)?.colorScheme, 'light');
  assert.equal(resolveAdventurePathTerminology(TEST_AP_ID)?.hubLabel, 'Coastal Settlement');

  // Factory creates a fully isolated AP save slot with zero Starstone bleed.
  const apCampaign = createCampaignState(TEST_AP_ID);
  assert.equal(apCampaign.campaignDefinitionId, TEST_AP_ID);
  assert.equal(apCampaign.lodgeName, 'Harbor Watchpost');
  assert.equal(apCampaign.ventureCaptain, 'Harbormaster Vex');
  assert.equal(apCampaign.treasuryGp, 35);
  assert.equal(apCampaign.knownNpcs.length, 1);
  assert.equal(apCampaign.knownNpcs[0].id, 'npc-vex');
  assert.deepEqual(readApModuleState(testModule, apCampaign), {
    schemaVersion: 2,
    dreadClock: 0,
    maxDread: 6,
    mappedRegions: ['harbor-gate'],
  });

  // Library groups the registered AP as an authored story alongside Starstone.
  const groups = groupCampaignSaves([apCampaign]);
  assert.deepEqual(
    groups.map((g) => [g.definitionId, g.authored, g.saves.length]),
    [
      [STARSTONE_CAMPAIGN_ID, true, 0],
      [TEST_AP_ID, true, 1],
    ],
  );

  // Bespoke subsystem executes legal transitions immutably and rejects illegal actions.
  const surveyed = dispatchApSubsystemAction(testModule, apCampaign, 'dread-and-charting', {
    type: 'survey_region',
    regionId: 'outer-reef',
    costGp: 5,
  });
  assert.equal(surveyed.ok, true);
  assert.equal(surveyed.campaign.treasuryGp, 30);
  assert.deepEqual(surveyed.campaign.worldFlags, ['ap_harbor_mapped']);
  assert.deepEqual(readApModuleState(testModule, surveyed.campaign)?.mappedRegions, ['harbor-gate', 'outer-reef']);
  // Original campaign object remained untouched.
  assert.equal(apCampaign.treasuryGp, 35);
  assert.deepEqual(readApModuleState(testModule, apCampaign)?.mappedRegions, ['harbor-gate']);

  // Duplicate survey is rejected cleanly.
  const dupSurvey = dispatchApSubsystemAction(testModule, surveyed.campaign, 'dread-and-charting', {
    type: 'survey_region',
    regionId: 'outer-reef',
  });
  assert.equal(dupSurvey.ok, false);
  assert.ok(dupSurvey.reason?.includes('already charted'));

  // Wrong campaign owner is rejected cleanly.
  const starstone = createCampaignState(STARSTONE_CAMPAIGN_ID);
  const crossCampaign = dispatchApSubsystemAction(testModule, starstone, 'dread-and-charting', {
    type: 'trigger_omen',
    delta: 1,
  });
  assert.equal(crossCampaign.ok, false);

  // Save migration upgrades legacy v1 apModuleState without touching Starstone.
  const legacyApSave = {
    ...apCampaign,
    apModuleState: { schemaVersion: 1, dreadClock: 3, mappedRegions: ['harbor-gate', 'shoals'] },
  };
  const migratedAp = sanitizeAndMigrateSlot(legacyApSave, 1, false, { getItem: () => null });
  assert.deepEqual(migratedAp.apModuleState, {
    schemaVersion: 2,
    dreadClock: 3,
    maxDread: 6,
    mappedRegions: ['harbor-gate', 'shoals'],
  });
  const migratedStarstone = sanitizeAndMigrateSlot(starstone, 0, false, { getItem: () => null });
  assert.equal(migratedStarstone.apModuleState, undefined);

  // Backup validation accepts valid apModuleState and rejects corrupt state.
  const validBackup = validateBackupCampaign(JSON.parse(JSON.stringify(surveyed.campaign)));
  assert.deepEqual(validBackup.apModuleState, surveyed.campaign.apModuleState);
  assert.throws(() =>
    validateBackupCampaign({
      ...JSON.parse(JSON.stringify(surveyed.campaign)),
      apModuleState: 'not-an-object',
    }),
  );
  assert.throws(() =>
    validateBackupCampaign({
      ...JSON.parse(JSON.stringify(surveyed.campaign)),
      apModuleState: { schemaVersion: 2, dreadClock: 999, maxDread: 6, mappedRegions: [] },
    }),
  );

  // Per-AP presentation hooks override outfitter access and portraits without affecting Starstone.
  const marketNode = { id: 'harbor-market', type: 'exploration' } as ExplorationScene;
  const dockNode = { id: 'fog-pier', type: 'exploration' } as ExplorationScene;
  assert.equal(canAccessSessionOutfitter(apCampaign, 1, marketNode), true);
  assert.equal(canAccessSessionOutfitter(apCampaign, 1, dockNode), false);
  assert.equal(resolveCampaignNpcPortrait(apCampaign, 'npc-custom-fallback'), '/bundled/custom-ap/fallback.jpg');
  assert.equal(resolveCampaignNpcPortrait(apCampaign, 'npc-vex'), '/bundled/custom-ap/vex.jpg');
  assert.equal(resolveCampaignNpcPortrait(starstone, 'npc-custom-fallback'), null);
} finally {
  unregisterAdventurePathModule(TEST_AP_ID);
}

// Verify clean unregister leaves zero residual APs and preserves unknown AP saves verbatim.
assert.equal(listAdventurePathModules().length, 0);
const unknownApSave = {
  ...createCampaignState(CUSTOM_CAMPAIGN_ID, 'Future AP'),
  campaignDefinitionId: 'future-unloaded-ap',
  apModuleState: { customTrack: 4 },
};
assert.deepEqual(
  sanitizeAndMigrateSlot(unknownApSave, 1, true).apModuleState,
  { customTrack: 4 },
);
assert.deepEqual(
  validateBackupCampaign(JSON.parse(JSON.stringify(unknownApSave))).apModuleState,
  { customTrack: 4 },
);

// 8. Ashes of the Whispering Tyrant (Sessions 0-9 / Levels 1-8 -> Level 9 readiness) regression contract.
const ashesAudit = auditAdventurePathModule(ASHES_AP_MODULE);
assert.equal(ashesAudit.valid, true, `Ashes AP audit failed: ${ashesAudit.errors.join('; ')}`);

const ashesSessions0To9 = (ASHES_AP_MODULE.sessions ?? []).filter(
  (session) => session.sessionNumber >= 0 && session.sessionNumber <= 9,
);
assert.equal(ashesSessions0To9.length, 10, 'Expected Sessions 0 through 9 in Ashes AP.');
assert.deepEqual(
  ashesSessions0To9.map((session) => session.advancementXp),
  [1000, 500, 500, 1000, 1000, 500, 500, 1000, 1000, 1000],
  'Expected exact PF2e 1000-XP-per-level milestones from L1 through L8 (advancing to L9 after S9).',
);

const s0To9Encounters = new Map<string, import('../src/types/pf2e').CombatEncounterData>();
for (const session of ashesSessions0To9) {
  for (const node of Object.values(session.nodes)) {
    if (node.type === 'combat') {
      s0To9Encounters.set(node.encounter.id, node.encounter);
    }
  }
}
assert.ok(
  s0To9Encounters.size >= 29,
  `Expected at least 29 combat encounters across S0-S9, got ${s0To9Encounters.size}`,
);

// Zero severity-mismatch warnings across S0-S9 encounters.
for (const summary of ashesAudit.encounters) {
  if (!s0To9Encounters.has(summary.id)) continue;
  assert.equal(
    summary.severityMatches,
    true,
    `Encounter ${summary.id} severity mismatch: expected ${summary.expectedSeverity}, computed ${summary.computedSeverity} (${summary.totalXp} XP)`,
  );
}

// Verify all 5 dedicated S5-S9 battlemaps exist on disk and are referenced in S0-S9 encounters.
const newS5ToS9MapUrls = [
  ASHES_MAPS.lepidstadtAuction.url,
  ASHES_MAPS.silverGlassFoundry.url,
  ASHES_MAPS.evelinaSalon.url,
  ASHES_MAPS.carrionHillOssuary.url,
  ASHES_MAPS.ashMarkRoadAbbey.url,
];
for (const url of newS5ToS9MapUrls) {
  assert.ok(
    existsSync(path.join(process.cwd(), 'public', url.replace(/^\//, ''))),
    `Missing bundled S5-S9 battlemap on disk: ${url}`,
  );
}

const referencedS0To9Maps = new Set<string>();
for (const [encounterId, enc] of s0To9Encounters.entries()) {
  assert.ok(enc.backgroundMapUrl, `Encounter ${encounterId} missing backgroundMapUrl`);
  referencedS0To9Maps.add(enc.backgroundMapUrl);
  assert.ok(
    existsSync(path.join(process.cwd(), 'public', enc.backgroundMapUrl.replace(/^\//, ''))),
    `Encounter ${encounterId} references missing map file ${enc.backgroundMapUrl}`,
  );
  assert.ok(
    (enc.lootDrops?.length ?? 0) > 0,
    `Encounter ${encounterId} should award pinned ORC lootDrops.`,
  );
  for (const drop of enc.lootDrops ?? []) {
    assert.ok(
      typeof drop.name === 'string' && drop.name.length > 0 && typeof drop.gpValue === 'number' && drop.gpValue >= 0,
      `Encounter ${encounterId} has invalid compiled lootDrop: ${JSON.stringify(drop)}`,
    );
  }
  const spec = (ASHES_AP_MODULE.encounters ?? []).find((entry) => entry.id === encounterId);
  assert.ok(spec, `Missing encounter spec ${encounterId} in ASHES_AP_MODULE.encounters`);
  for (const drop of spec.lootDrops ?? []) {
    assert.ok(typeof drop.id === 'string' && drop.id.length > 0, `Encounter spec ${encounterId} has lootDrop without id`);
  }
  for (const tile of enc.terrainTiles ?? []) {
    assert.ok(
      Number.isInteger(tile.x) &&
        Number.isInteger(tile.y) &&
        tile.x >= 0 &&
        tile.x < enc.gridWidth &&
        tile.y >= 0 &&
        tile.y < enc.gridHeight &&
        typeof tile.terrain === 'string' &&
        tile.terrain.length > 0,
      `Encounter ${encounterId} has invalid terrain tile: ${JSON.stringify(tile)}`,
    );
  }
  for (const light of enc.lightSources ?? []) {
    assert.ok(
      typeof light.brightRadiusFt === 'number' &&
        light.brightRadiusFt > 0 &&
        typeof light.dimRadiusFt === 'number' &&
        light.dimRadiusFt >= light.brightRadiusFt,
      `Encounter ${encounterId} has invalid lightSource: ${JSON.stringify(light)}`,
    );
  }
}
for (const url of newS5ToS9MapUrls) {
  assert.ok(referencedS0To9Maps.has(url), `New S5-S9 battlemap ${url} is not referenced by any S0-S9 encounter.`);
}

// Verify consecration, bastion upgrade, and Session 9 (Level 8) structure & debrief continuity flags.
const findDebrief = (sessionNumber: number) => {
  const session = ashesSessions0To9.find((s) => s.sessionNumber === sessionNumber);
  assert.ok(session, `Missing Ashes session ${sessionNumber}`);
  const debrief = Object.values(session.nodes).find((n) => n.type === 'debrief');
  assert.ok(debrief && debrief.type === 'debrief', `Missing debrief node in session ${sessionNumber}`);
  return { session, debrief };
};

assert.equal(findDebrief(2).debrief.setsFlag, 'ashes_consecration_site_1');
assert.equal(findDebrief(6).debrief.setsFlag, 'ashes_upgrade_silvered_lanterns');
assert.equal(findDebrief(8).debrief.setsFlag, 'ashes_consecration_site_2');
const { session: session9, debrief: debrief9 } = findDebrief(9);
assert.equal(debrief9.setsFlag, 'ashes_gravelands_foothold');
assert.ok(Boolean(session9.nodes['ashes-s9-ash-squall-chase']), 'S9 missing Ash Squall chase');
assert.ok(Boolean(session9.nodes['ashes-s9-forward-camp-downtime']), 'S9 missing Forward Camp downtime');
assert.ok((session9.foreshadowingSeeds?.length ?? 0) >= 2, 'S9 missing foreshadowingSeeds');
assert.ok((session9.reflectionQuestions?.length ?? 0) >= 2, 'S9 missing reflectionQuestions');
const s9Base = s0To9Encounters.get('ashes-enc-s9-ash-mark-abbey');
assert.ok(
  s9Base?.objectives?.some((obj) => obj.id === 'obj-s9-plant-watch-banner'),
  'S9 flagship encounter missing obj-s9-plant-watch-banner objective',
);

// Verify adjustEncounter tactical consequences for S4, S7, and S9.
const ashesCampaignState = compileAdventurePathCampaignState(ASHES_AP_MODULE);
const ashesModuleState = readApModuleState(ASHES_AP_MODULE, ashesCampaignState);
assert.ok(ASHES_AP_MODULE.adjustEncounter, 'Ashes AP missing adjustEncounter');
const adjustAshes = ASHES_AP_MODULE.adjustEncounter;

const s4Base = s0To9Encounters.get('ashes-enc-s4-abbey-reliquary-climax');
assert.ok(s4Base, 'Missing S4 flagship encounter');
const s4Adjusted = adjustAshes(
  ashesCampaignState,
  ashesModuleState,
  s4Base,
  new Set(['ashes_s4_corvus_rattled', 'ashes_s4_cipher_decoded']),
);
const corvus = s4Adjusted.enemies.find((e) => e.id === 'ashes-s4-corvus-vael');
assert.ok(
  corvus?.startingConditions?.some((c) => c.name === 'Frightened' && c.value === 1) &&
    corvus?.startingConditions?.some((c) => c.name === 'Stupefied' && c.value === 1),
  'Expected Corvus to start Frightened 1 and Stupefied 1 when rattled.',
);

const s7Base = s0To9Encounters.get('ashes-enc-s7-evelina-tribunal');
assert.ok(s7Base, 'Missing S7 flagship encounter');
const s7BaseShutterDc = s7Base.objectives?.find((o) => o.id === 'obj-s7-shutter-curtains')?.dc ?? 0;
const s7Adjusted = adjustAshes(
  ashesCampaignState,
  ashesModuleState,
  s7Base,
  new Set(['ashes_s7_shutters_prepped', 'ashes_upgrade_silvered_lanterns']),
);
const s7ShutterObj = s7Adjusted.objectives?.find((o) => o.id === 'obj-s7-shutter-curtains');
assert.equal(s7ShutterObj?.dc, s7BaseShutterDc - 2);
assert.equal(s7ShutterObj?.requiredSuccesses, 1);

assert.ok(s9Base, 'Missing S9 flagship encounter');
const s9BaseBannerDc = s9Base.objectives?.find((o) => o.id === 'obj-s9-plant-watch-banner')?.dc ?? 0;
const s9Adjusted = adjustAshes(
  ashesCampaignState,
  ashesModuleState,
  s9Base,
  new Set(['ashes_s9_darts_disabled', 'ashes_s9_cenotaph_righted', 'ashes_s9_convoy_intact']),
);
const herexen = s9Adjusted.enemies.find((e) => e.id === 'ashes-s9-herexen');
assert.ok(
  herexen?.startingConditions?.some((c) => c.name === 'Off-Guard') &&
    herexen?.startingConditions?.some((c) => c.name === 'Stupefied' && c.value === 1),
  'Expected Herexen to start Off-Guard and Stupefied 1 when darts disabled and cenotaph righted.',
);
assert.equal(
  s9Adjusted.objectives?.find((o) => o.id === 'obj-s9-plant-watch-banner')?.dc,
  s9BaseBannerDc - 2,
);

// Verify Ashes Act I expansion: interactive exploration mapConfigs, wall classifications, NPC portraits, and live launcher registration.
const ashesAct1ExplorationIds = [
  'ashes-s0-courtyard',
  'ashes-s1-road-investigation',
  'ashes-s2-crypt-antechamber',
  'ashes-s3-forest-track',
  'ashes-s4-abbey-approach',
] as const;
for (const session of (ASHES_AP_MODULE.sessions ?? []).filter((s) => s.sessionNumber <= 4)) {
  assert.ok(
    (session.reflectionQuestions?.length ?? 0) >= 2,
    `Expected Act I session ${session.id} to have at least 2 reflection questions`,
  );
  for (const node of Object.values(session.nodes)) {
    if (node.type === 'exploration' && (ashesAct1ExplorationIds as readonly string[]).includes(node.id)) {
      assert.ok(node.mapConfig, `Expected Act I exploration node ${node.id} to define mapConfig`);
      const hotspotIds = new Set(node.hotspots.map((h) => h.id));
      for (const marker of node.mapConfig.markers) {
        if (marker.hotspotId) {
          assert.ok(
            hotspotIds.has(marker.hotspotId),
            `Marker ${marker.id} in ${node.id} references unknown hotspot ${marker.hotspotId}`,
          );
        }
      }
    }
  }
}
for (const session of ASHES_AP_MODULE.sessions ?? []) {
  for (const node of Object.values(session.nodes)) {
    if (node.type !== 'combat') continue;
    for (const tile of node.encounter.terrainTiles) {
      if (tile.terrain === 'wall' && tile.label) {
        assert.ok(
          isClassifiedWall(tile.label),
          `Unclassified Ashes wall label "${tile.label}" in ${session.id}/${node.id}`,
        );
      }
    }
  }
}
assert.ok((ASHES_AP_MODULE.knownNpcs?.length ?? 0) >= 12, 'Expected expanded Ashes NPC cast (>= 12)');
for (const npc of ASHES_AP_MODULE.knownNpcs ?? []) {
  assert.ok(npc.portraitUrl, `Expected Ashes NPC ${npc.id} to have a portraitUrl`);
}
registerBuiltInAdventurePaths();
assert.ok(
  listAuthoredCampaignDefinitions().some((d) => d.id === ASHES_AP_MODULE.id),
  'Expected registerBuiltInAdventurePaths() to expose Ashes of the Whispering Tyrant',
);

// End-to-end Crusader Relic runtime projection into live combat initialization.
const relicHero = ashesCampaignState.roster[0];
assert.ok(relicHero, 'Expected Ashes campaign state to have at least one hero');
const elevatedRoster = ashesCampaignState.roster.map((pc, idx) =>
  idx === 0 ? { ...pc, level: 5 } : pc,
);
let relicCampaign = { ...ashesCampaignState, roster: elevatedRoster };
const consecrateRes = dispatchApSubsystemAction(
  ASHES_AP_MODULE,
  relicCampaign,
  'bastion-vigilance-and-consecration',
  { type: 'consecrate-site', siteId: 'sallowfield-crypt' },
);
assert.equal(consecrateRes.ok, true);
relicCampaign = consecrateRes.campaign;
const inheritRes = dispatchApSubsystemAction(
  ASHES_AP_MODULE,
  relicCampaign,
  'reforged-crusader-relics',
  {
    type: 'inherit-keepsake',
    characterId: relicHero.id,
    keepsakeForm: 'lantern-charm',
    keepsakeName: 'Vigil Dawn-Wick',
  },
);
assert.equal(inheritRes.ok, true);
relicCampaign = inheritRes.campaign;
const aspectRes = dispatchApSubsystemAction(
  ASHES_AP_MODULE,
  relicCampaign,
  'reforged-crusader-relics',
  {
    type: 'awaken-primary-aspect',
    characterId: relicHero.id,
    aspect: 'death',
    characterLevel: 5,
    milestoneConfirmed: true,
  },
);
assert.equal(aspectRes.ok, true);
relicCampaign = aspectRes.campaign;
const giftRes = dispatchApSubsystemAction(
  ASHES_AP_MODULE,
  relicCampaign,
  'reforged-crusader-relics',
  {
    type: 'awaken-gift',
    characterId: relicHero.id,
    giftId: 'relic-death-m2-grave-ward',
    characterLevel: 5,
  },
);
assert.equal(giftRes.ok, true);
relicCampaign = giftRes.campaign;
const s0SkirmishNode = relicCampaign.sessions[0]?.nodes['ashes-s0-skirmish'];
assert.ok(s0SkirmishNode && s0SkirmishNode.type === 'combat', 'Missing S0 skirmish combat node');
const adjustedWithRelics = adjustApEncounter(
  ASHES_AP_MODULE,
  relicCampaign,
  s0SkirmishNode.encounter,
  [],
);
const liveCombatants = initializeCombatants(relicCampaign.roster, adjustedWithRelics, []);
const liveHero = liveCombatants.find((c) => c.sourceCharacterId === relicHero.id);
assert.ok(liveHero, 'Expected live hero combatant');
assert.ok(
  liveHero.conditions.some((c) => c.name === 'Relic Gift' && c.sourceId === `ashes-relic:${relicHero.id}`),
  'Expected awakened Crusader Relic to project native Relic Gift condition onto live combatant',
);
assert.ok(
  liveHero.resistances?.some((r) => r.type === 'void' && r.value >= 2),
  'Expected Funerary Equilibrium to project native void resistance onto live combatant',
);

// Active Crusader Relic combat power execution (Lastwall Field-Mend & Watchfire Glare).
const injuredCombatants = liveCombatants.map((c) =>
  c.id === liveHero.id ? { ...c, currentHp: Math.max(1, c.maxHp - 10) } : c,
);
const fieldMendRes = executeAshesRelicPower(
  injuredCombatants,
  liveHero.id,
  {
    id: 'relic-life-m1-field-mend',
    name: 'Lastwall Field-Mend',
    keepsakeName: 'Vigil Dawn-Wick',
    actionCost: 1,
    frequency: 'once per hour',
    targetKind: 'ally',
    rangeFt: 5,
    summary: 'Heal adjacent ally',
    mechanicalContract: '1d8 + level vitality HP',
  },
  liveHero.id,
  () => 4,
);
assert.equal(fieldMendRes.ok, true);
assert.equal(fieldMendRes.actionsSpent, 1);
const healedHero = fieldMendRes.combatants.find((c) => c.id === liveHero.id);
assert.ok(healedHero && healedHero.currentHp > Math.max(1, liveHero.maxHp - 10), 'Expected Field-Mend to heal hero via native combatHealing');

const liveEnemy = liveCombatants.find((c) => c.side === 'enemy');
assert.ok(liveEnemy, 'Expected enemy combatant in S0 skirmish');
const positionedForGlare = liveCombatants.map((c) =>
  c.id === liveEnemy.id ? { ...c, x: liveHero.x + 2, y: liveHero.y } : c,
);
const glareRes = executeAshesRelicPower(
  positionedForGlare,
  liveHero.id,
  {
    id: 'relic-light-m1-watchfire-beam',
    name: 'Watchfire Glare',
    keepsakeName: 'Vigil Dawn-Wick',
    actionCost: 1,
    frequency: 'once per 10 minutes',
    targetKind: 'enemy',
    rangeFt: 30,
    summary: 'Dazzle enemy',
    mechanicalContract: 'Fortitude save or Dazzled',
  },
  liveEnemy.id,
  () => 1,
);
assert.equal(glareRes.ok, true);
assert.ok(
  glareRes.combatants.find((c) => c.id === liveEnemy.id)?.conditions.some((c) => c.name === 'Dazzled'),
  'Expected Watchfire Glare failed Fortitude save to apply Dazzled',
);

// Sunbough Book 1-2 battlemap walls/cover and 46/46 NPC portraits.
const sunboughB12Sessions = (SUNBOUGH_AP_MODULE.sessions ?? []).filter((s) => s.sessionNumber <= 7);
let sunboughWalls = 0;
let sunboughCover = 0;
for (const session of sunboughB12Sessions) {
  for (const node of Object.values(session.nodes)) {
    if (node.type !== 'combat') continue;
    for (const tile of node.encounter.terrainTiles) {
      if (tile.terrain === 'wall') {
        sunboughWalls++;
        if (tile.label) assert.ok(isClassifiedWall(tile.label), `Unclassified Sunbough wall "${tile.label}"`);
      } else if (tile.terrain === 'cover') {
        sunboughCover++;
      }
    }
  }
}
assert.ok(sunboughWalls >= 500, `Expected Sunbough Book 1-2 walls >= 500, got ${sunboughWalls}`);
assert.ok(sunboughCover >= 200, `Expected Sunbough Book 1-2 cover >= 200, got ${sunboughCover}`);
assert.ok((SUNBOUGH_AP_MODULE.knownNpcs?.length ?? 0) >= 46);
for (const npc of SUNBOUGH_AP_MODULE.knownNpcs ?? []) {
  assert.ok(npc.portraitUrl, `Expected Sunbough NPC ${npc.id} to have a portraitUrl`);
}

// Ashes Act II escalation phases, Fivefold Seal-Chord resonance, and Act II narrative depth.
assert.equal(deriveAshesEscalationPhase([], null).phase, 'act1-border-watch');
assert.equal(deriveAshesEscalationPhase(['ashes_corvus_defeated'], null).phase, 'act2-county-intrigue');
assert.equal(deriveAshesEscalationPhase(['ashes_consecration_site_2'], null).phase, 'act3-gravelands-crusade');

const site2Res = dispatchApSubsystemAction(
  ASHES_AP_MODULE,
  relicCampaign,
  'bastion-vigilance-and-consecration',
  { type: 'consecrate-site', siteId: 'carrion-hill-ossuary' },
);
assert.equal(site2Res.ok, true);
const stablesRes = dispatchApSubsystemAction(
  ASHES_AP_MODULE,
  site2Res.campaign,
  'bastion-vigilance-and-consecration',
  { type: 'install-upgrade', upgradeId: 'scout-stables' },
);
assert.equal(stablesRes.ok, true);
const escalatedEncounter = adjustApEncounter(
  ASHES_AP_MODULE,
  stablesRes.campaign,
  s0SkirmishNode.encounter,
  [],
);
const escalatedHero = initializeCombatants(stablesRes.campaign.roster, escalatedEncounter, []).find(
  (c) => c.sourceCharacterId === relicHero.id,
);
const escalatedRelicCond = escalatedHero?.conditions.find((c) => c.name === 'Relic Gift');
assert.ok(
  escalatedRelicCond?.checkModifiers?.some(
    (m) => m.selector === 'save' && m.type === 'status' && m.value === 1 && m.anyEffectTraits?.includes('undead'),
  ),
  'Expected 2 Consecration Sites to awaken Fivefold Seal-Chord +1 status save vs undead/void/death',
);
assert.ok(
  escalatedRelicCond?.checkModifiers?.some(
    (m) => m.selector === 'perception' && m.type === 'circumstance' && m.value === 1,
  ),
  'Expected Scout Stables bastion upgrade to project +1 circumstance Perception',
);

for (const session of (ASHES_AP_MODULE.sessions ?? []).filter((s) => s.sessionNumber >= 5 && s.sessionNumber <= 8)) {
  assert.ok(
    (session.reflectionQuestions?.length ?? 0) >= 2,
    `Expected Act II session ${session.id} to have at least 2 reflection questions`,
  );
  for (const node of Object.values(session.nodes)) {
    if (node.type === 'exploration' && node.mapConfig) {
      const hsIds = new Set(node.hotspots.map((h) => h.id));
      for (const m of node.mapConfig.markers) {
        if (m.hotspotId) assert.ok(hsIds.has(m.hotspotId), `Broken marker ${m.id} in ${node.id}`);
      }
    }
  }
}
assert.ok((ASHES_AP_MODULE.knownNpcs?.length ?? 0) >= 15, 'Expected expanded Act I+II Ashes NPC cast (>= 15)');

// Sunbough tabletop experience: rank escalation, Courtyard Notices, Living Yearbook,
// Field Partner, Five-House Approach, Spirit Mask Resonance, Cramming Fatigue,
// Tall Tails Chronicle, Mentorship Style, and live combat projection/execution.
assert.equal(deriveSunboughCampaignPhase([], 0, null).phase, 'book1-initiate-term');
assert.equal(deriveSunboughCampaignPhase(['sunbough_caverns_cleared'], 3, null).phase, 'book2-kafira-civic');
assert.equal(deriveSunboughCampaignPhase(['s7_graduation_complete'], 7, null).phase, 'book3-faculty-mentor');
assert.equal(deriveSunboughCampaignPhase(['s12_embassy_departed'], 11, null).phase, 'book4plus-diplomat-archmage');
assert.equal(getSunboughSeason(1).name, 'Monsoon Rains');
assert.equal(getSunboughSeason(5).name, 'Golden Harvest');
assert.equal(getSunboughSeason(8).name, 'Dry Wind');
assert.equal(getSunboughSeason(11).name, 'Convocation Sun');

let sbCampaign = compileAdventurePathCampaignState(SUNBOUGH_AP_MODULE);
const sbHero = sbCampaign.roster[0];
assert.ok(sbHero, 'Expected Sunbough compiled roster to have at least one scholar');

// Inviting an unbefriended peer as Field Partner must fail closed.
const badPartnerRes = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, sbCampaign, 'campus-life', {
  type: 'SET_FIELD_PARTNER',
  peerId: 'zahir-slypaw',
});
assert.equal(badPartnerRes.ok, false);

// Resolving a Courtyard Notice spends 1 Term Beat, improves Zahir's bond, and grants Ethos.
const noticeRes = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, sbCampaign, 'campus-life', {
  type: 'RESOLVE_COURTYARD_NOTICE',
  noticeId: 'notice-b1-mango-dare',
  choiceId: 'ask-cook',
});
assert.equal(noticeRes.ok, true);
sbCampaign = noticeRes.campaign;
const sbAfterNotice = readApModuleState<SunboughApState>(SUNBOUGH_AP_MODULE, sbCampaign);
assert.equal(sbAfterNotice?.termBeatsRemaining, 2);
assert.equal(sbAfterNotice?.ethos?.peacemaker, 1);
assert.equal(sbAfterNotice?.peers['zahir-slypaw']?.advantageUnlocked, true);

// Now Zahir can be invited as Field Partner, and a House Approach + Spirit Mask + Inscription can be set.
const partnerRes = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, sbCampaign, 'campus-life', {
  type: 'SET_FIELD_PARTNER',
  peerId: 'zahir-slypaw',
});
assert.equal(partnerRes.ok, true);
sbCampaign = partnerRes.campaign;

const approachRes = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, sbCampaign, 'campus-life', {
  type: 'SET_HOUSE_APPROACH',
  branch: 'verdant-canopy',
});
assert.equal(approachRes.ok, true);
sbCampaign = approachRes.campaign;

const maskRes = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, sbCampaign, 'campus-life', {
  type: 'CRAFT_SPIRIT_MASK',
  characterId: sbHero.id,
  motif: 'Owl',
});
assert.equal(maskRes.ok, true);
sbCampaign = maskRes.campaign;

const inscribeRes = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, sbCampaign, 'campus-life', {
  type: 'INSCRIBE_SPIRIT_MASK',
  characterId: sbHero.id,
  inscription: 'Etched with river-glass after the Welcome Walk',
});
assert.equal(inscribeRes.ok, true);
sbCampaign = inscribeRes.campaign;
assert.equal(
  readApModuleState<SunboughApState>(SUNBOUGH_AP_MODULE, sbCampaign)?.maskInscriptions?.[sbHero.id]?.[0],
  'Etched with river-glass after the Welcome Walk',
);

// Record a Tall Tale and Book 3 Mentorship style.
const taleRes = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, sbCampaign, 'campus-life', {
  type: 'RECORD_TALL_TALE',
  title: 'The Teapot That Caught the Monsoon',
  enthusiasm: 7,
  storyLines: ['Line 1', 'Line 2', 'Line 3'],
});
assert.equal(taleRes.ok, true);
sbCampaign = taleRes.campaign;

const mentorRes = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, sbCampaign, 'campus-life', {
  type: 'SET_MENTORSHIP_STYLE',
  arcId: 'evening-reminiscing',
  style: 'creative',
});
assert.equal(mentorRes.ok, true);
sbCampaign = mentorRes.campaign;

// Peacemaker Ethos is now 3 (notice +1, tall tale +1, creative mentorship +1) -> lowers nonlethal objective DC by 1!
const sbBarnEncounter = (SUNBOUGH_AP_MODULE.sessions ?? [])
  .flatMap((s) => Object.values(s.nodes))
  .find((n) => n.type === 'combat' && n.encounter?.id === 'sunbough-b1-storage-barn');
assert.ok(sbBarnEncounter && sbBarnEncounter.type === 'combat' && sbBarnEncounter.encounter);
const rawBarnDc = sbBarnEncounter.encounter.objectives?.find((o) => o.id === 'rattle-gremlins')?.dc ?? 16;
const adjustedBarn = adjustApEncounter(SUNBOUGH_AP_MODULE, sbCampaign, sbBarnEncounter.encounter, []);
const adjustedBarnDc = adjustedBarn.objectives?.find((o) => o.id === 'rattle-gremlins')?.dc ?? 16;
assert.equal(adjustedBarnDc, rawBarnDc - 1, 'Expected Peacemaker Ethos >= 3 to lower nonlethal objective DC by 1');

// Verify Spirit Mask + Field Partner active powers and House Approach condition project into live combat.
const sbPowers = adjustedBarn.partyRelicPowers?.[sbHero.id] ?? [];
assert.ok(sbPowers.some((p) => p.id.startsWith('sunbough-mask-owl')), 'Expected Owl Spirit Mask power projected');
assert.ok(sbPowers.some((p) => p.id === 'sunbough-peer-zahir'), 'Expected Zahir Field Partner power projected');

const sbCombatants = initializeCombatants(sbCampaign.roster, adjustedBarn, []);
const sbPcCombatant = sbCombatants.find((c) => c.sourceCharacterId === sbHero.id);
const sbEnemyCombatant = sbCombatants.find((c) => c.side === 'enemy');
assert.ok(sbPcCombatant && sbEnemyCombatant);
assert.ok(
  sbPcCombatant.conditions.some((c) => c.note?.includes('House Approach (Emerald Boughs)')),
  'Expected Emerald Boughs House Approach condition on PC at combat start',
);
assert.equal(SUNBOUGH_AP_MODULE.title, 'Strength of Thousands');
assert.equal(SUNBOUGH_AP_MODULE.hubName, 'The Magaambya');

// Place enemy within 30 ft and execute Zahir's Field Partner Assist.
const positionedCombatants = sbCombatants.map((c) =>
  c.id === sbEnemyCombatant.id ? { ...c, x: sbPcCombatant.x + 2, y: sbPcCombatant.y } : c,
);
const zahirPower = sbPowers.find((p) => p.id === 'sunbough-peer-zahir')!;
const execZahir = executeSunboughCombatPower(positionedCombatants, sbPcCombatant.id, zahirPower, sbEnemyCombatant.id);
assert.equal(execZahir.ok, true);
assert.equal(execZahir.actionsSpent, 1);
const rattledEnemy = execZahir.combatants.find((c) => c.id === sbEnemyCombatant.id);
assert.ok(rattledEnemy?.conditions.some((c) => c.name === 'Off-Guard'));
assert.ok(rattledEnemy?.conditions.some((c) => c.name === 'Clumsy' && c.value === 1));

// Advancing a Term Month archives a Living Yearbook spread and refreshes Term Beats to 3.
const advanceRes = dispatchApSubsystemAction(SUNBOUGH_AP_MODULE, sbCampaign, 'campus-life', {
  type: 'ADVANCE_TERM_MONTH',
  partySize: 4,
});
assert.equal(advanceRes.ok, true);
const sbAfterAdvance = readApModuleState<SunboughApState>(SUNBOUGH_AP_MODULE, advanceRes.campaign);
assert.equal(sbAfterAdvance?.termBeatsRemaining, 3);
assert.equal(sbAfterAdvance?.yearbookEntries?.length, 1);
assert.ok(sbAfterAdvance?.yearbookEntries?.[0]?.highlights.some((h) => h.includes('Zahir Slypaw')));

// Verify 100% Book 1–2 enemy token sheet coverage and zero Large/Huge footprint-in-wall collisions.
for (const spec of [...SUNBOUGH_BOOK1_ENCOUNTERS, ...SUNBOUGH_BOOK2_ENCOUNTERS]) {
  const enc = compileEncounterSpec(spec);
  const walls = new Set(
    (enc.terrainTiles ?? []).filter((t) => t.terrain === 'wall').map((t) => `${t.x},${t.y}`),
  );
  for (const en of enc.enemies) {
    if (en.compendiumId) {
      assert.ok(
        lookupEnemySprite(en.compendiumId),
        `Expected Book 1-2 enemy ${en.name} (${en.compendiumId}) in ${enc.id} to have a mapped token sprite`,
      );
    }
    const footprint = en.size === 'Huge' ? 3 : en.size === 'Large' ? 2 : en.size === 'Gargantuan' ? 4 : 1;
    const sx = en.spawnX ?? 0;
    const sy = en.spawnY ?? 0;
    for (let dx = 0; dx < footprint; dx++) {
      for (let dy = 0; dy < footprint; dy++) {
        assert.ok(
          !walls.has(`${sx + dx},${sy + dy}`),
          `Expected ${en.name} (${en.size}) footprint in ${enc.id} to clear wall at (${sx + dx},${sy + dy})`,
        );
      }
    }
  }
}

console.log('Adventure Path framework contracts, subsystems, audit, isolation, Ashes Acts I-II escalation & relics, Strength of Thousands Books 1-2 sprites/spawns/tabletop experience, and persistence passed');
