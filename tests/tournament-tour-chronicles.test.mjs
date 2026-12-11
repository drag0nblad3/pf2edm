import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createCircuitMetaState,
  recordBoutOutcome,
} from '../src/lib/campaigns/tournament/scoutingAndSponsors.mjs';
import {
  createTourChronicleState,
  resolveTravelInterlude,
  recordTourFormatVictory,
  evaluateHallOfFameAccolades,
} from '../src/lib/campaigns/tournament/tourChronicles.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const manifest = readJson('../src/data/campaigns/fightin-round-the-world/manifest.json');
const rivals = readJson('../src/data/campaigns/fightin-round-the-world/rivals.json');
const formatRules = readJson('../src/data/campaigns/fightin-round-the-world/format-rules.json');
const dossiersContent = readJson('../src/data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json');
const tourData = readJson('../src/data/campaigns/fightin-round-the-world/world-tour-chronicles.json');

const BASE_ENVELOPE = {
  saveId: 'save-tour-1',
  campaignId: 'fightin-round-the-world',
};

test('world-tour-chronicles.json covers all 10 regions, all 12 formats, and valid rival/sponsor IDs', () => {
  const regionIds = new Set(manifest.regionOrder);
  const rivalIds = new Set(rivals.map((r) => r.id));
  const sponsorIds = new Set(manifest.sponsors.map((s) => s.id));
  const formatIds = new Set(formatRules.formats.map((f) => f.id));

  assert.equal(tourData.travelInterludes.length, 10);
  const seenRegions = new Set();
  for (const interlude of tourData.travelInterludes) {
    assert.ok(regionIds.has(interlude.regionId), `unknown interlude region ${interlude.regionId}`);
    assert.ok(!seenRegions.has(interlude.regionId), `duplicate interlude for ${interlude.regionId}`);
    seenRegions.add(interlude.regionId);
    assert.equal(interlude.choices.length, 3);
    for (const c of interlude.choices) {
      if (c.scoutRivalId) assert.ok(rivalIds.has(c.scoutRivalId), `unknown scoutRivalId ${c.scoutRivalId}`);
      if (c.sponsorGoodwillId) {
        assert.ok(sponsorIds.has(c.sponsorGoodwillId), `unknown sponsorGoodwillId ${c.sponsorGoodwillId}`);
      }
    }
  }

  assert.equal(tourData.formatAnnouncerScripts.length, 12);
  const seenFormats = new Set();
  for (const script of tourData.formatAnnouncerScripts) {
    assert.ok(formatIds.has(script.formatId), `unknown format script ${script.formatId}`);
    assert.ok(!seenFormats.has(script.formatId));
    seenFormats.add(script.formatId);
    assert.ok(script.openingBell && script.tieBreaker && script.closingSignOff);
  }

  assert.equal(tourData.hallOfFameAccolades.length, 12);
  for (const acc of tourData.hallOfFameAccolades) {
    if (acc.criteria.beatRivalId) {
      assert.ok(rivalIds.has(acc.criteria.beatRivalId), `unknown accolade rival ${acc.criteria.beatRivalId}`);
    }
  }
});

test('travel interludes resolve idempotently, update crowd hype/goodwill, and feed Hall-of-Fame accolades', () => {
  let meta = createCircuitMetaState({
    ...BASE_ENVELOPE,
    rivalIds: rivals.map((r) => r.id),
  });
  let tour = createTourChronicleState(BASE_ENVELOPE);

  // Resolve 5 tour interludes across 5 Golarion stops
  for (let i = 0; i < 5; i += 1) {
    const interlude = tourData.travelInterludes[i];
    const choice = interlude.choices[0];
    const res = resolveTravelInterlude(tour, meta, interlude, choice.id, BASE_ENVELOPE);
    assert.equal(res.ok, true);
    assert.equal(res.idempotent, false);
    tour = res.tourState;
    meta = res.circuitMetaState;
  }

  // Replaying first interlude is idempotent
  const replay = resolveTravelInterlude(
    tour,
    meta,
    tourData.travelInterludes[0],
    tourData.travelInterludes[0].choices[0].id,
    BASE_ENVELOPE
  );
  assert.equal(replay.idempotent, true);
  assert.equal(replay.tourState.completedInterludeIds.length, 5);

  // Record 5 distinct format victories (3 clean) + win over Iron Wall
  const formats = ['elimination', 'capture-flag', 'territory', 'relic-scramble', 'escort'];
  for (let i = 0; i < formats.length; i += 1) {
    tour = recordTourFormatVictory(
      tour,
      { formatId: formats[i], cleanRing: i < 3 },
      BASE_ENVELOPE
    ).tourState;
  }
  const iwDossier = dossiersContent.rivalDossiers.find((d) => d.rivalId === 'iron-wall');
  meta = recordBoutOutcome(meta, iwDossier, {
    ...BASE_ENVELOPE,
    receiptId: 'bout-iw-1',
    rivalId: 'iron-wall',
    regionId: 'rust-belt-rumble',
    formatId: 'territory',
    result: 'win',
    wasUpset: true,
    crowdStyleTag: 'clean',
  }).state;

  const hof = evaluateHallOfFameAccolades(tour, meta, tourData.hallOfFameAccolades);
  assert.ok(hof.earnedIds.includes('accolade-iron-breaker'));
  assert.ok(hof.earnedIds.includes('accolade-kurgess-laurel'));
  assert.ok(hof.earnedIds.includes('accolade-all-formats-veteran'));
  assert.ok(hof.earnedIds.includes('accolade-world-traveler'));
  assert.ok(hof.earnedIds.includes('accolade-smokeside-darlings'));
  assert.match(hof.announcerIntro, /Presenting/);
});
