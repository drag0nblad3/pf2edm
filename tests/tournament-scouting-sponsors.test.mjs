import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createCircuitMetaState,
  recordScoutingAttempt,
  getVisibleRivalDossier,
  recordBoutOutcome,
  signSponsorContract,
  releaseSponsorContract,
  settleSponsorClause,
} from '../src/lib/campaigns/tournament/scoutingAndSponsors.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const manifest = readJson('../src/data/campaigns/fightin-round-the-world/manifest.json');
const rivals = readJson('../src/data/campaigns/fightin-round-the-world/rivals.json');
const regions = readJson('../src/data/campaigns/fightin-round-the-world/regions.json');
const content = readJson('../src/data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json');

const BASE_ENVELOPE = {
  saveId: 'save-circuit-1',
  campaignId: 'fightin-round-the-world',
};

function makeState(initialCrowdHype = 0) {
  return createCircuitMetaState({
    ...BASE_ENVELOPE,
    rivalIds: rivals.map((r) => r.id),
    initialCrowdHype,
  });
}

test('dossiers-and-sponsors.json covers all 12 rivals, 6 sponsors, and 10 regions with valid IDs', () => {
  const rivalIds = new Set(rivals.map((r) => r.id));
  const sponsorIds = new Set(manifest.sponsors.map((s) => s.id));
  const regionIds = new Set((Array.isArray(regions) ? regions : regions.regions).map((r) => r.id));
  const formatIds = new Set([...manifest.formatIds, 'world-grand-championship']);

  assert.equal(content.rivalDossiers.length, 12);
  for (const d of content.rivalDossiers) {
    assert.ok(rivalIds.has(d.rivalId), `unknown rivalId ${d.rivalId}`);
    assert.equal(d.scoutableFacts.length, 3);
    assert.ok(d.falseLeads.length >= 2);
    assert.ok(d.counterplayNote.length > 10);
    for (const fmt of d.favoriteFormats) {
      assert.ok(formatIds.has(fmt), `unknown format ${fmt} on ${d.rivalId}`);
    }
    for (const key of ['firstMeeting', 'rematch', 'heatedGrudge', 'legendaryRival']) {
      assert.ok(d.pressCallouts[key], `missing callout ${key} on ${d.rivalId}`);
    }
  }

  assert.equal(content.sponsorContracts.length, 6);
  for (const s of content.sponsorContracts) {
    assert.ok(sponsorIds.has(s.sponsorId), `unknown sponsorId ${s.sponsorId}`);
    assert.ok(s.clauses.length >= 2);
    for (const conflict of s.incompatibleWith) {
      assert.ok(sponsorIds.has(conflict), `unknown incompatible sponsor ${conflict}`);
    }
  }

  assert.equal(content.venueAtmospheres.length, 10);
  for (const v of content.venueAtmospheres) {
    assert.ok(regionIds.has(v.regionId), `unknown regionId ${v.regionId}`);
    assert.ok(v.crowdChant && v.arenaDetail && v.refereeRule);
  }
});

test('4-degree scouting hides unrevealed facts, injects Crit-Fail false leads cleanly, and clears rumors after live bout', () => {
  let state = makeState();
  const dossier = content.rivalDossiers.find((d) => d.rivalId === 'scrapyard-saints');

  const initialView = getVisibleRivalDossier(state, dossier, 'scrapyard-saints');
  assert.equal(initialView.revealedFacts.length, 0);
  assert.equal(initialView.unknownFactCount, 3);
  assert.equal(initialView.counterplayNote, null);
  assert.equal(initialView.rivalryStage, 'untested');

  const critFail = recordScoutingAttempt(state, dossier, {
    ...BASE_ENVELOPE,
    receiptId: 'scout-1',
    rivalId: 'scrapyard-saints',
    degree: 'critical-failure',
    skillUsed: 'Diplomacy',
  });
  assert.equal(critFail.ok, true);
  assert.equal(critFail.revealedFactIds.length, 0);
  assert.ok(critFail.falseLeadAdded);
  state = critFail.state;

  const dup = recordScoutingAttempt(state, dossier, {
    ...BASE_ENVELOPE,
    receiptId: 'scout-1',
    rivalId: 'scrapyard-saints',
    degree: 'critical-failure',
  });
  assert.equal(dup.idempotent, true);

  const suc = recordScoutingAttempt(state, dossier, {
    ...BASE_ENVELOPE,
    receiptId: 'scout-2',
    rivalId: 'scrapyard-saints',
    degree: 'success',
    skillUsed: 'Society',
  });
  assert.equal(suc.revealedFactIds.length, 1);
  state = suc.state;
  const midView = getVisibleRivalDossier(state, dossier, 'scrapyard-saints');
  assert.equal(midView.revealedFacts.length, 1);
  assert.equal(midView.unverifiedRumors.length, 1);
  assert.equal(midView.counterplayNote, null);

  const bout = recordBoutOutcome(state, dossier, {
    ...BASE_ENVELOPE,
    receiptId: 'bout-1',
    rivalId: 'scrapyard-saints',
    regionId: 'rust-belt-rumble',
    formatId: 'relic-scramble',
    result: 'win',
    wasUpset: true,
    closeMatch: true,
    crowdStyleTag: 'clean-nonlethal',
  });
  assert.equal(bout.ok, true);
  assert.equal(bout.crowdHype, 3);
  assert.equal(bout.rivalryHeat, 4);
  assert.equal(bout.rivalryStage, 'respectful');
  state = bout.state;

  const afterView = getVisibleRivalDossier(state, dossier, 'scrapyard-saints');
  assert.equal(afterView.unverifiedRumors.length, 0);
  assert.equal(afterView.revealedFacts.length, 2);
  assert.ok(afterView.counterplayNote);
  assert.equal(afterView.pressCallout, dossier.pressCallouts.rematch);
});

test('rivalry escalates through heated to legendary across repeated encounters', () => {
  let state = makeState();
  const dossier = content.rivalDossiers.find((d) => d.rivalId === 'iron-wall');

  for (let i = 1; i <= 3; i += 1) {
    const res = recordBoutOutcome(state, dossier, {
      ...BASE_ENVELOPE,
      receiptId: `iw-bout-${i}`,
      rivalId: 'iron-wall',
      regionId: 'rust-belt-rumble',
      formatId: 'territory',
      result: i === 2 ? 'loss' : 'win',
      closeMatch: true,
    });
    assert.equal(res.ok, true);
    state = res.state;
  }

  const view = getVisibleRivalDossier(state, dossier, 'iron-wall');
  assert.equal(view.rivalryStage, 'legendary');
  assert.equal(view.headToHead.wins, 2);
  assert.equal(view.headToHead.losses, 1);
  assert.equal(view.pressCallout, dossier.pressCallouts.legendaryRival);
});

test('sponsor contracts enforce hype gate, exclusivity, max slots, and strict optional-budget copper cap', () => {
  let state = makeState(0);
  const byId = Object.fromEntries(content.sponsorContracts.map((s) => [s.sponsorId, s]));

  const tooEarly = signSponsorContract(state, byId['gilded-exchange'], {
    ...BASE_ENVELOPE,
    sponsorId: 'gilded-exchange',
  });
  assert.equal(tooEarly.ok, false);
  assert.match(tooEarly.reason, /crowd hype/);

  state = signSponsorContract(state, byId['ironmark-armories'], {
    ...BASE_ENVELOPE,
    sponsorId: 'ironmark-armories',
    signedAtRegionId: 'rust-belt-rumble',
  }).state;
  state = signSponsorContract(state, byId['peoples-champion-fund'], {
    ...BASE_ENVELOPE,
    sponsorId: 'peoples-champion-fund',
    signedAtRegionId: 'rust-belt-rumble',
  }).state;

  const third = signSponsorContract(state, byId['wayfarers-guild'], {
    ...BASE_ENVELOPE,
    sponsorId: 'wayfarers-guild',
  });
  assert.equal(third.ok, false);
  assert.match(third.reason, /maximum active sponsor/);

  state = releaseSponsorContract(state, { ...BASE_ENVELOPE, sponsorId: 'ironmark-armories' }).state;
  state = { ...state, crowdHype: 2 };
  const conflict = signSponsorContract(state, byId['gilded-exchange'], {
    ...BASE_ENVELOPE,
    sponsorId: 'gilded-exchange',
  });
  assert.equal(conflict.ok, false);
  assert.match(conflict.reason, /conflicts/);

  const settled = settleSponsorClause(state, byId['peoples-champion-fund'], {
    ...BASE_ENVELOPE,
    receiptId: 'clause-1',
    sponsorId: 'peoples-champion-fund',
    clauseId: 'peoples-upset-cheer',
    optionalBudgetRemainingCp: 500,
  });
  assert.equal(settled.ok, true);
  assert.equal(settled.creditedCp, 500);
  assert.equal(settled.cappedByOptionalBudget, true);
  assert.equal(settled.remainingOptionalBudgetCp, 0);

  const overBudget = settleSponsorClause(settled.state, byId['peoples-champion-fund'], {
    ...BASE_ENVELOPE,
    receiptId: 'clause-2',
    sponsorId: 'peoples-champion-fund',
    clauseId: 'peoples-honorable-bell',
    optionalBudgetRemainingCp: 0,
  });
  assert.equal(overBudget.ok, false);
  assert.match(overBudget.reason, /exhausted/);
});
