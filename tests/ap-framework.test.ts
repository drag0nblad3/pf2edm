import assert from 'node:assert/strict';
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
import { searchCreatures } from '../src/lib/bestiary';
import { searchEquipment } from '../src/lib/equipmentCompendium';
import { validateBackupCampaign } from '../src/lib/deviceBackup';
import { sanitizeAndMigrateSlot } from '../src/lib/campaigns/saveMigration';
import {
  canAccessSessionOutfitter,
  resolveCampaignNpcPortrait,
} from '../src/lib/campaigns/sessionPresentation';
import {
  auditAdventurePathModule,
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

console.log('Adventure Path framework contracts, subsystems, audit, isolation, and persistence passed');
