import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createTourMediaState,
  resolveRivalArcBeat,
  resolvePressConference,
  prepareFormatBriefing,
  awardRegionalTrophy,
  buildCareerMediaDigest,
} from '../src/lib/campaigns/tournament/rivalArcsAndMedia.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const rivalsSpec = readJson('../src/data/campaigns/fightin-round-the-world/rivals.json');
const regionsSpec = readJson('../src/data/campaigns/fightin-round-the-world/regions.json');
const formatsSpec = readJson('../src/data/campaigns/fightin-round-the-world/format-rules.json');
const mediaData = readJson('../src/data/campaigns/fightin-round-the-world/rival-arcs-and-media.json');

test('rival-arcs-and-media.json covers 12/12 rivals with real captain IDs, 10/10 regions, and 12/12 formats', () => {
  assert.equal(mediaData.rivalArcs.length, rivalsSpec.length);
  for (const arc of mediaData.rivalArcs) {
    const team = rivalsSpec.find((r) => r.id === arc.rivalId);
    assert.ok(team, `unknown rivalId ${arc.rivalId}`);
    assert.ok(
      team.members.some((m) => m.id === arc.captainMemberId),
      `captain ${arc.captainMemberId} missing from ${arc.rivalId}`,
    );
    for (const beatKey of ['first-meeting', 'mid-tour-evolution', 'heated-grudge', 'championship-respect']) {
      assert.ok(arc.beats[beatKey]?.quote, `missing beat ${beatKey} on ${arc.rivalId}`);
    }
  }

  const regionIds = new Set(regionsSpec.map((r) => r.id));
  assert.equal(mediaData.regionalPressConferences.length, regionIds.size);
  assert.equal(mediaData.regionalTrophies.length, regionIds.size);
  for (const conf of mediaData.regionalPressConferences) {
    assert.ok(regionIds.has(conf.regionId), `unknown regionId ${conf.regionId}`);
    for (const stance of mediaData.pressStances) {
      assert.ok(conf.headlines[stance.id], `missing headline for ${conf.regionId}:${stance.id}`);
    }
  }
  for (const trophy of mediaData.regionalTrophies) {
    assert.ok(regionIds.has(trophy.regionId), `unknown trophy regionId ${trophy.regionId}`);
  }

  const formatIds = new Set(formatsSpec.formats.map((f) => f.id));
  assert.equal(mediaData.formatCornerBriefings.length, formatIds.size);
  for (const brief of mediaData.formatCornerBriefings) {
    assert.ok(formatIds.has(brief.formatId), `unknown formatId ${brief.formatId}`);
  }
});

test('rival story arcs escalate cleanly across level tiers and rivalry heat with idempotence', () => {
  let state = createTourMediaState();

  const b1 = resolveRivalArcBeat(state, 'iron-wall', 2, 'respectful', mediaData);
  assert.equal(b1.ok, true);
  assert.equal(b1.beatKey, 'first-meeting');
  assert.equal(b1.idempotent, false);
  state = b1.state;

  const b1Repeat = resolveRivalArcBeat(state, 'iron-wall', 2, 'respectful', mediaData);
  assert.equal(b1Repeat.idempotent, true);

  const b2 = resolveRivalArcBeat(state, 'iron-wall', 6, 'respectful', mediaData);
  assert.equal(b2.beatKey, 'mid-tour-evolution');
  state = b2.state;

  const b3 = resolveRivalArcBeat(state, 'iron-wall', 11, 'heated', mediaData);
  assert.equal(b3.beatKey, 'heated-grudge');
  state = b3.state;

  const b4 = resolveRivalArcBeat(state, 'iron-wall', 18, 'legendary', mediaData);
  assert.equal(b4.beatKey, 'championship-respect');
  assert.equal(b4.state.unlockedRivalBeats.length, 4);
});

test('press conferences enforce once-per-region idempotence, bound crowd hype, and escalate callout heat', () => {
  let state = createTourMediaState({ crowdHype: 95 });

  const press = resolvePressConference(state, 'rust-belt-rumble', 'bold-callout', 'scrapyard-saints', mediaData);
  assert.equal(press.ok, true);
  assert.equal(press.idempotent, false);
  assert.equal(press.state.crowdHype, 100);
  assert.equal(press.state.rivalHeat['scrapyard-saints'], 2);
  assert.equal(press.state.sponsorGoodwill, -1);

  const repeat = resolvePressConference(press.state, 'rust-belt-rumble', 'crowd-showman', null, mediaData);
  assert.equal(repeat.idempotent, true);
  assert.equal(repeat.state.broadsheetArchive.length, 1);

  const brief = prepareFormatBriefing(repeat.state, 'capture-flag', mediaData);
  assert.equal(brief.ok, true);
  assert.equal(brief.state.preparedFormats.includes('capture-flag'), true);

  const trophy = awardRegionalTrophy(brief.state, 'world-grand-championship', 'champion', mediaData);
  assert.equal(trophy.ok, true);
  assert.equal(trophy.award.trophyName, 'The Starstone World Crown');

  const digest = buildCareerMediaDigest(trophy.state);
  assert.equal(digest.championships, 1);
  assert.equal(digest.formatsStudied, 1);
  assert.equal(digest.pressHeadlines.length, 1);
});
