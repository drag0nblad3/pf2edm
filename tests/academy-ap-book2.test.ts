import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { auditAdventurePathModule } from '../src/lib/campaigns/apFramework/audit';
import {
  compileAdventurePathCampaignState,
  compileEncounterSpec,
  computeEncounterSpecXp,
} from '../src/lib/campaigns/apFramework/compiler';
import { validateSessionModule } from '../src/lib/campaigns/sessionValidation';
import { initializeCombatants } from '../src/lib/combatEngine';
import { strikeWeaponNativeIssues } from '../src/lib/rules/integration/strikeWeaponCapability';
import { resolveBattlemapAsset } from '../src/data/battlemapAssets';
import {
  ALL_SUNBOUGH_BOOK2_MAPS,
  SUNBOUGH_BOOK2_MAPS,
} from '../src/data/campaigns/sunbough/maps';
import { SUNBOUGH_BOOK2_ENCOUNTERS } from '../src/data/campaigns/sunbough/encountersBook2';
import { SUNBOUGH_AP_MODULE } from '../src/data/campaigns/sunbough/module';
import { SUNBOUGH_SESSION_4_LEARNED_ONE } from '../src/data/campaigns/sunbough/session4LearnedOne';
import { SUNBOUGH_SESSION_5_KAFIRA_SERVICE } from '../src/data/campaigns/sunbough/session5KafiraService';
import { SUNBOUGH_SESSION_6_TRIALS_OF_KAFIRA } from '../src/data/campaigns/sunbough/session6TrialsOfKafira';
import { SUNBOUGH_SESSION_7_FLOODED_MANOR } from '../src/data/campaigns/sunbough/session7FloodedManor';

const PAIZO_PI_FORBIDDEN_STRINGS = [
  'Magaambya',
  'Nantambu',
  'Janatimo',
  'Hababe',
  'Froglegs',
  'Salathiss',
  'Ubanu',
  'Asanda',
  'Takulu',
  'Uzunjati',
  'Tempest-Sun',
  'Cascade Bearers',
  'Emerald Boughs',
  'Rain-Scribes',
  'Spoken on the Song Wind',
  'Mwangi',
  'Mpeshi',
  'Anadi',
  'Grippli',
  'Gbahali',
  'Damibwa',
  'Strength of Thousands',
  'Oba\'s',
  'Oba’s',
  'Kalembi',
  'Amaechi',
  'Ibisu',
  'Goana',
];

function runBook2Tests() {
  // 1. All 10 Book 2 remade map entries exist on disk, have valid dimensions, and pass resolveBattlemapAsset untouched
  assert.equal(ALL_SUNBOUGH_BOOK2_MAPS.length, 10, 'Expected all 10 Book 2 remade maps in catalog');
  let diskMapsPresent = 0;
  for (const map of ALL_SUNBOUGH_BOOK2_MAPS) {
    assert.ok(
      map.url.startsWith('/assets/aistudio/'),
      `Book 2 map "${map.id}" should point to /assets/aistudio/`,
    );
    assert.ok(Number.isInteger(map.gridWidth) && map.gridWidth >= 10, `Invalid gridWidth on "${map.id}"`);
    assert.ok(Number.isInteger(map.gridHeight) && map.gridHeight >= 10, `Invalid gridHeight on "${map.id}"`);
    const diskPath = path.join(process.cwd(), 'public', map.url.replace(/^\//, ''));
    assert.ok(
      fs.existsSync(diskPath) && fs.statSync(diskPath).size > 10_000,
      `Missing or empty remade Book 2 map PNG on disk for "${map.id}" at ${diskPath}`,
    );
    diskMapsPresent += 1;
    assert.equal(
      resolveBattlemapAsset(map.url, 4),
      map.url,
      `resolveBattlemapAsset must preserve explicit Book 2 map URL for "${map.id}"`,
    );
  }
  assert.equal(diskMapsPresent, 10, 'All 10 Book 2 remade map PNGs must be present on disk');

  // 2. All 24 Book 2 encounter specs compile cleanly with exact PF2e severities & bundled map URLs
  assert.equal(SUNBOUGH_BOOK2_ENCOUNTERS.length, 35, 'Expected 35 Book 2 encounters');
  const usedMapUrls = new Set<string>([SUNBOUGH_BOOK2_MAPS.canalCityOverview.url]);
  for (const spec of SUNBOUGH_BOOK2_ENCOUNTERS) {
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
    assert.ok(compiled.backgroundMapUrl?.startsWith('/assets/aistudio/'), `Missing map URL on ${spec.id}`);
    usedMapUrls.add(compiled.backgroundMapUrl!);
    assert.equal(compiled.gridWidth, spec.gridWidth);
    assert.equal(compiled.gridHeight, spec.gridHeight);
    assert.ok(compiled.enemies.length >= 1, `Encounter "${spec.id}" must spawn enemies`);
    assert.ok(compiled.pcSpawns.length >= 4, `Encounter "${spec.id}" must have >= 4 PC spawns`);
  }

  // 3. Full Adventure Path module audit passes with zero errors (Books 1 + 2 combined)
  const audit = auditAdventurePathModule(SUNBOUGH_AP_MODULE);
  assert.equal(
    audit.valid,
    true,
    `SUNBOUGH_AP_MODULE failed audit: ${audit.errors.join(' | ')}`,
  );

  // 4. All 4 Book 2 playable sessions (Chapters 4–7) validate with 0 errors and 0 structural warnings
  const book2Sessions = [
    SUNBOUGH_SESSION_4_LEARNED_ONE,
    SUNBOUGH_SESSION_5_KAFIRA_SERVICE,
    SUNBOUGH_SESSION_6_TRIALS_OF_KAFIRA,
    SUNBOUGH_SESSION_7_FLOODED_MANOR,
  ];
  let totalConversationTurns = 0;
  let totalDialogueOptions = 0;
  let totalChoiceTurns = 0;
  let totalChoiceOptions = 0;
  let totalSingleOptionTurns = 0;
  let totalInlineHubDialogues = 0;
  let totalInlineHubOptions = 0;
  let totalSecretChecks = 0;
  let totalAlternateRoutes = 0;

  for (const session of book2Sessions) {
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
      `Session "${session.id}" produced structural warnings: ${structuralWarnings.join(' | ')}`,
    );
    assert.ok(
      report.stats.estimatedXp >= 500,
      `Session "${session.id}" debrief XP (${report.stats.estimatedXp}) should be >= 500`,
    );
    assert.equal(
      session.advancementXp,
      1000,
      `Session "${session.id}" advancementXp should fund a full 1000 XP level-up`,
    );

    if (session.alternateRoutes) {
      totalAlternateRoutes += session.alternateRoutes.length;
    }

    for (const node of Object.values(session.nodes)) {
      if (node.type === 'combat') {
        assert.ok(
          node.encounter.backgroundMapUrl?.startsWith('/assets/aistudio/'),
          `Combat node "${node.id}" missing bundled map URL`,
        );
        usedMapUrls.add(node.encounter.backgroundMapUrl!);
      }
      if ((node.type === 'hub' || node.type === 'exploration') && node.mapConfig) {
        assert.ok(
          node.mapConfig.mapImageUrl.startsWith('/assets/aistudio/'),
          `Node "${node.id}" mapConfig missing bundled map URL`,
        );
        usedMapUrls.add(node.mapConfig.mapImageUrl);
        for (const marker of node.mapConfig.markers) {
          if (marker.inlineDialogue?.options) {
            totalInlineHubDialogues += 1;
            totalInlineHubOptions += marker.inlineDialogue.options.length;
            for (const opt of marker.inlineDialogue.options) {
              if (opt.isSecret) {
                totalSecretChecks += 1;
              }
            }
          }
        }
      }
      if (node.type === 'conversation') {
        const turns = Object.values(node.turns);
        assert.ok(
          // A contest is played beat by beat, so its approaches are its depth.
          (node.contest?.aspects.length ?? turns.length) >= 2,
          `Conversation "${node.id}" should have >= 2 turns for printed-depth interactivity`,
        );
        totalConversationTurns += turns.length;
        // In a contest the tale's animal, its gift and every skill of every approach are the teller's options.
        if (node.contest) totalDialogueOptions += node.contest.animals.length + node.contest.gifts.length + node.contest.aspects.reduce((sum, aspect) => sum + aspect.skills.length, 0);
        for (const turn of turns) {
          totalDialogueOptions += turn.options.length;
          if (turn.options.length >= 2) {
            totalChoiceTurns += 1;
            totalChoiceOptions += turn.options.length;
          } else {
            totalSingleOptionTurns += 1;
          }
          for (const opt of turn.options) {
            if (opt.isSecret) {
              totalSecretChecks += 1;
            }
          }
        }
      }
    }
  }

  const avgOptionsPerChoicePoint = totalChoiceTurns > 0 ? totalChoiceOptions / totalChoiceTurns : 0;

  // Printed-depth RP thresholds (exceeding Book 1's 3.88 avg options/choice point with zero 1-option turns)
  assert.equal(
    totalSingleOptionTurns,
    0,
    `Expected 0 single-option conversation turns in Book 2, got ${totalSingleOptionTurns}`,
  );
  assert.ok(
    totalConversationTurns >= 65,
    `Expected >= 65 Book 2 conversation turns, got ${totalConversationTurns}`,
  );
  assert.ok(
    totalDialogueOptions >= 280,
    `Expected >= 280 Book 2 dialogue options, got ${totalDialogueOptions}`,
  );
  assert.ok(
    avgOptionsPerChoicePoint >= 4.0,
    `Expected >= 4.0 avg options per Book 2 choice point, got ${avgOptionsPerChoicePoint.toFixed(2)}`,
  );
  assert.ok(
    totalInlineHubDialogues >= 7 && totalInlineHubOptions >= 28,
    `Expected >= 7 inline hub dialogues with >= 28 options in Book 2, got ${totalInlineHubDialogues}/${totalInlineHubOptions}`,
  );
  assert.ok(
    totalSecretChecks >= 20,
    `Expected >= 20 secret Sense Motive / Recall Knowledge checks in Book 2, got ${totalSecretChecks}`,
  );
  assert.ok(
    totalAlternateRoutes >= 6,
    `Expected >= 6 peaceful/nonlethal alternate combat bypass routes in Book 2, got ${totalAlternateRoutes}`,
  );

  // Every single one of the 10 Book 2 remade maps must be actively wired
  for (const map of ALL_SUNBOUGH_BOOK2_MAPS) {
    assert.ok(
      usedMapUrls.has(map.url),
      `Remade Book 2 map "${map.id}" (${map.url}) is not wired into Kafira Hub or any Book 2 session/encounter`,
    );
  }

  // 5. Compiled CampaignState ships with all Books 1–2 sessions (1–7) in order before Book 3+
  const state = compileAdventurePathCampaignState(SUNBOUGH_AP_MODULE);
  assert.ok(state.sessions.length >= 7, `Expected >= 7 sessions, got ${state.sessions.length}`);
  assert.deepEqual(
    state.sessions.slice(0, 7).map((s) => s.id),
    [
      'sunbough-s1-orientation',
      'sunbough-s2-first-term',
      'sunbough-s3-caverns',
      'sunbough-s4-learned-one',
      'sunbough-s5-kafira-service',
      'sunbough-s6-trials-of-kafira',
      'sunbough-s7-flooded-manor',
    ],
  );

  // 6. Zero Paizo Product Identity strings across all Book 2 files, module.ts, and SunboughCampusHub.tsx
  const filesToScan = [
    'src/data/campaigns/sunbough/encountersBook2.ts',
    'src/data/campaigns/sunbough/trapScenes.ts',
    'src/data/campaigns/sunbough/session4LearnedOne.ts',
    'src/data/campaigns/sunbough/session5KafiraService.ts',
    'src/data/campaigns/sunbough/session6TrialsOfKafira.ts',
    'src/data/campaigns/sunbough/session7FloodedManor.ts',
    'src/data/campaigns/sunbough/module.ts',
    'src/components/ap/SunboughCampusHub.tsx',
  ];
  for (const relPath of filesToScan) {
    const text = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    for (const forbidden of PAIZO_PI_FORBIDDEN_STRINGS) {
      const regex = new RegExp(`\\b${forbidden.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
      assert.equal(
        regex.test(text),
        false,
        `Paizo Product Identity string "${forbidden}" found in ${relPath}`,
      );
    }
  }

  // 7. Session 5 garden hazard is wired
  const s5Gardens = SUNBOUGH_SESSION_5_KAFIRA_SERVICE.nodes['s5-gardens-intro'];
  const s5Plants = SUNBOUGH_SESSION_5_KAFIRA_SERVICE.nodes['s5-carnivorous-plants'];
  assert.ok(s5Gardens?.type === 'conversation' && s5Gardens.nextNodeId === 's5-carnivorous-plants', 's5-gardens-intro must route through s5-carnivorous-plants');
  assert.ok(s5Plants?.type === 'exploration' && s5Plants.hotspots.some((h) => h.skill === 'nature' && h.dc === 22), 's5-carnivorous-plants hazard must offer Nature DC 22 disable');

  console.log(
    `[academy-ap-book2] PASS: ${diskMapsPresent}/10 Book 2 remade VTT maps verified & wired, ${SUNBOUGH_BOOK2_ENCOUNTERS.length} Book 2 encounters compiled, ${totalConversationTurns} dialogue turns & ${totalDialogueOptions} options (${totalSecretChecks} secret checks, ${totalAlternateRoutes} peaceful/nonlethal bypasses) across Chapters 4–7, zero Paizo PI leaks (0 errors, 0 structural warnings).`,
  );
}

runBook2Tests();
