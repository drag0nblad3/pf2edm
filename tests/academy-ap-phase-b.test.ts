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
import { buildCompletedSessionRecord, type SessionDebriefContext } from '../src/lib/campaigns/sessionDebrief';
import { requiresExplorationCheck, resolveDialogueCheck, resolveExplorationCheck } from '../src/lib/campaignExploration';
import { resolveBattlemapAsset } from '../src/data/battlemapAssets';
import { ALL_SUNBOUGH_MAPS, SUNBOUGH_MAPS } from '../src/data/campaigns/sunbough/maps';
import { SUNBOUGH_BOOK1_ENCOUNTERS } from '../src/data/campaigns/sunbough/encounters';
import { SUNBOUGH_AP_MODULE } from '../src/data/campaigns/sunbough/module';
import { campusLifeSubsystem, PEER_STUDENTS } from '../src/data/campaigns/sunbough/academia';
import { SUNBOUGH_SESSION_1_ORIENTATION } from '../src/data/campaigns/sunbough/session1Orientation';
import { SUNBOUGH_SESSION_2_FIRST_TERM } from '../src/data/campaigns/sunbough/session2FirstTerm';
import { SUNBOUGH_SESSION_3_CAVERNS } from '../src/data/campaigns/sunbough/session3Caverns';

function runBook1Tests() {
  // 1. All 11 remade map entries are defined with calibrated dimensions, present on disk, and pass through resolveBattlemapAsset untouched
  assert.equal(ALL_SUNBOUGH_MAPS.length, 11, 'Expected all 11 Book 1 remade maps in catalog');
  let diskMapsPresent = 0;
  for (const map of ALL_SUNBOUGH_MAPS) {
    assert.ok(
      map.url.startsWith('/assets/aistudio/'),
      `Map "${map.id}" should point to /assets/aistudio/`,
    );
    assert.ok(Number.isInteger(map.gridWidth) && map.gridWidth >= 10, `Invalid gridWidth on "${map.id}"`);
    assert.ok(Number.isInteger(map.gridHeight) && map.gridHeight >= 10, `Invalid gridHeight on "${map.id}"`);
    const diskPath = path.join(process.cwd(), 'public', map.url.replace(/^\//, ''));
    assert.ok(
      fs.existsSync(diskPath) && fs.statSync(diskPath).size > 10_000,
      `Missing or empty remade map PNG on disk for "${map.id}" at ${diskPath}`,
    );
    diskMapsPresent += 1;
    assert.equal(
      resolveBattlemapAsset(map.url, 1),
      map.url,
      `resolveBattlemapAsset must preserve explicit AP map URL for "${map.id}"`,
    );
    assert.equal(
      resolveBattlemapAsset(map.url, 2),
      map.url,
      `resolveBattlemapAsset must not fall back to Starstone Ch 2 preview for "${map.id}"`,
    );
  }
  assert.equal(diskMapsPresent, 11, 'All 11 Book 1 remade map PNGs must be present on disk');

  // 2. All 12 Book 1 encounter specs compile cleanly with exact XP tiers & bundled map URLs
  assert.equal(SUNBOUGH_BOOK1_ENCOUNTERS.length, 12);
  const usedMapUrls = new Set<string>([SUNBOUGH_MAPS.campusOverview.url]);
  for (const spec of SUNBOUGH_BOOK1_ENCOUNTERS) {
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
    assert.ok(compiled.enemies.length >= 1);
    assert.ok(compiled.pcSpawns.length >= 4);
  }

  // 3. Full Adventure Path module audit passes with zero errors
  const audit = auditAdventurePathModule(SUNBOUGH_AP_MODULE);
  assert.equal(
    audit.valid,
    true,
    `SUNBOUGH_AP_MODULE failed audit: ${audit.errors.join(' | ')}`,
  );

  // 4. All 3 Book 1 playable sessions (Chapters 1, 2, and 3) pass validateSessionModule with 0 errors and 0 structural warnings
  const allBook1Sessions = [
    SUNBOUGH_SESSION_1_ORIENTATION,
    SUNBOUGH_SESSION_2_FIRST_TERM,
    SUNBOUGH_SESSION_3_CAVERNS,
  ];
  const featuredPeerIds = new Set<string>();
  let totalConversationTurns = 0;
  let totalDialogueOptions = 0;

  for (const session of allBook1Sessions) {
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
      `Session "${session.id}" produced structural validation warnings: ${structuralWarnings.join(' | ')}`,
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

    // Verify every combat node and mapConfig uses bundled Sunbough map URLs, and measure dialogue/vignette depth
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
      }
      if (node.type === 'conversation') {
        const turns = Object.values(node.turns);
        assert.ok(turns.length >= 2, `Conversation "${node.id}" should have >= 2 turns for rich roleplay`);
        totalConversationTurns += turns.length;
        for (const turn of turns) {
          totalDialogueOptions += turn.options.length;
        }
      }
      if (node.type === 'downtime') {
        for (const vig of node.vignettes) {
          assert.ok(
            vig.responses.length >= 2,
            `Downtime vignette "${vig.id}" should offer multiple meaningful choices`,
          );
          if (vig.npcId) featuredPeerIds.add(vig.npcId);
        }
      }
    }
  }

  // Every single canonical peer from PEER_STUDENTS must star in Book 1 vignettes
  for (const peer of PEER_STUDENTS) {
    assert.ok(
      featuredPeerIds.has(peer.id),
      `Canonical peer "${peer.name}" (${peer.id}) is missing from Book 1 downtime vignettes`,
    );
  }
  assert.ok(totalConversationTurns >= 16, `Expected >= 16 conversation turns across Book 1, got ${totalConversationTurns}`);
  assert.ok(totalDialogueOptions >= 45, `Expected >= 45 dialogue options across Book 1, got ${totalDialogueOptions}`);

  // Every single one of the 11 remade maps must be actively wired into the Campus Hub or Book 1 encounters/chapters
  for (const map of ALL_SUNBOUGH_MAPS) {
    assert.ok(
      usedMapUrls.has(map.url),
      `Remade map "${map.id}" (${map.url}) is not referenced by Campus Hub or any Book 1 chapter/encounter`,
    );
  }

  // 5. Compiled CampaignState ships with Books 1–3 chapters ready to launch
  const state = compileAdventurePathCampaignState(SUNBOUGH_AP_MODULE);
  assert.ok(state.sessions.length >= 7, `Expected >= 7 sessions, got ${state.sessions.length}`);
  assert.equal(state.sessions[0].id, 'sunbough-s1-orientation');
  assert.equal(state.sessions[1].id, 'sunbough-s2-first-term');
  assert.equal(state.sessions[2].id, 'sunbough-s3-caverns');
  assert.equal(SUNBOUGH_MAPS.campusOverview.isOverview, true);

  console.log(
    `[academy-ap-phase-b] PASS: ${diskMapsPresent}/11 remade map PNGs verified on disk & wired, ${SUNBOUGH_BOOK1_ENCOUNTERS.length} Book 1 encounters compiled, ${totalConversationTurns} dialogue turns & ${totalDialogueOptions} options across Chapters 1–3, all 9/9 canonical Spire Dormitory peers featured (0 errors, 0 structural warnings).`,
  );
}

/** Every chapter must be playable from start to finish by the campaign's own party. */
function runPlayabilityTests() {
  const campaign = compileAdventurePathCampaignState(SUNBOUGH_AP_MODULE);
  const party = campaign.roster.filter((pc) => campaign.activePartyIds.includes(pc.id));
  assert.equal(campaign.sessions.length, 23);

  let level = SUNBOUGH_AP_MODULE.startingLevel;
  let xp = 0;
  for (const session of campaign.sessions) {
    assert.ok(
      level >= session.levelRange.min && level <= session.levelRange.max,
      `Session ${session.sessionNumber} accepts levels ${session.levelRange.min}-${session.levelRange.max}, but earned XP makes the party level ${level}`,
    );
    xp += session.advancementXp ?? 0;
    if (xp >= 1000 && level < 20) {
      xp -= 1000;
      level += 1;
    }

    for (const node of Object.values(session.nodes)) {
      const at = `${session.id}/${node.id}`;
      if (node.type === 'conversation') {
        assert.ok(node.introNarration?.trim(), `${at} has no intro text`);
        for (const option of Object.values(node.turns).flatMap((turn) => turn.options)) {
          if (option.skill || option.checkAction || option.isSecret || option.dc !== undefined)
            assert.ok(resolveDialogueCheck(option, party, 'auto'), `${at}: nobody can attempt "${option.id}"`);
        }
      }
      if (node.type === 'exploration') {
        for (const hotspot of node.hotspots) {
          if (requiresExplorationCheck(hotspot) && !hotspot.squeeze)
            assert.ok(resolveExplorationCheck(hotspot, party, 'auto'), `${at}: nobody can attempt "${hotspot.id}"`);
        }
      }
      if (node.type === 'combat') assert.ok(node.victoryFlag, `${at} has no victoryFlag`);
      if (node.type === 'debrief') {
        assert.ok(node.baseSummary?.trim() && node.nextArcTeaser?.trim(), `${at} is missing debrief text`);
        assert.ok(node.factionAffected, `${at} names no faction for its reputation award`);
        const context: SessionDebriefContext = {
          campaign,
          session,
          party,
          visitedLeadIds: [],
          noticedSeeds: [],
          totalEarnedXp: 0,
          lootFound: [],
          purchasedConsumablesByPc: {},
          consumablesUsedByPc: {},
          sessionFlags: [],
          trialActiveMs: 0,
          trialTimingPartial: false,
          xpLedger: [],
          visitedNodes: [node.id],
          adjudicationNotes: [],
          storyChoices: [],
          reflection: { id: 'reflection', question: 'What will you remember?', reason: 'test' },
        };
        const record = buildCompletedSessionRecord(context, node);
        assert.ok(record.chronicleSummary.trim(), `${at} records no chronicle summary`);
        for (const delta of record.perCharacterDeltas)
          assert.ok(Number.isFinite(delta.goldGained), `${at} awards no valid gold`);
        if (node.setsFlag) assert.ok(record.flagsEarned.includes(node.setsFlag), `${at} does not earn "${node.setsFlag}"`);
      }
    }
  }
  assert.equal(level, 20);

  // The chronicle log is trimmed, but its entry IDs stay unique, and month 12 rolls into the next year.
  let state = SUNBOUGH_AP_MODULE.stateLifecycle!.createInitialState();
  for (let i = 0; i < 60; i += 1) {
    state = campusLifeSubsystem.applyAction(state, { type: 'ADVANCE_TERM_MONTH', partySize: 4 }, campaign).state;
  }
  assert.equal(new Set(state.log.map((entry) => entry.id)).size, state.log.length);
  assert.deepEqual([state.academicYear, state.academicMonth], [6, 1]);
  console.log('[academy-ap-phase-b] PASS: all 23 chapters are playable in order from level 1 to 20.');
}

runBook1Tests();
runPlayabilityTests();
