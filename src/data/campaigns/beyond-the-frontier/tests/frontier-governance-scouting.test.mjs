import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createFrontierGovernanceState,
  getEligiblePetitions,
  resolveTownHallPetition,
  dispatchFrontierExpedition,
  advanceFrontierExpeditionClock,
  getSideOpportunityScene,
} from '../prototypes/frontierGovernanceAndScouting.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const regionalSpec = readJson('../regional-systems.json');
const dungeonsSpec = readJson('../dungeons.json');
const governanceData = readJson('../frontier-governance-and-side-scenes.json');

const allOpportunities = [
  ...readJson('../opportunities.json').opening,
  ...readJson('../opportunities.json').sideOpportunities,
  ...readJson('../opportunities-act2.json').opportunities,
  ...readJson('../opportunities-act3.json').opportunities,
  ...readJson('../opportunities-act4.json').opportunities,
  ...readJson('../opportunities-act5.json').opportunities,
];

test('frontier-governance-and-side-scenes validates all 12 petitions, 4 expedition templates, and 20 real side opportunities', () => {
  const validFactions = new Set(regionalSpec.factions.map((f) => f.id));
  const validTemplates = new Set(regionalSpec.expeditionTemplates.map((t) => t.id));
  const validDungeons = new Set(dungeonsSpec.dungeons.map((d) => d.id));
  const oppById = new Map(allOpportunities.map((o) => [o.id, o]));

  assert.equal(governanceData.townHallPetitions.length, 12);
  for (const p of governanceData.townHallPetitions) {
    assert.ok(p.choices.length >= 2);
    for (const c of p.choices) {
      for (const factionId of Object.keys(c.factionDelta || {})) {
        assert.ok(validFactions.has(factionId), `unknown faction ${factionId}`);
      }
    }
  }

  const coveredTemplates = new Set();
  for (const target of governanceData.scoutingTargets) {
    assert.ok(validTemplates.has(target.templateId), `unknown template ${target.templateId}`);
    coveredTemplates.add(target.templateId);
    if (target.targetDungeonId) {
      assert.ok(validDungeons.has(target.targetDungeonId), `unknown dungeon ${target.targetDungeonId}`);
    }
    if (target.targetOpportunityId) {
      assert.ok(oppById.has(target.targetOpportunityId), `unknown opp ${target.targetOpportunityId}`);
    }
  }
  assert.equal(coveredTemplates.size, validTemplates.size, 'must cover all 4 expeditionTemplates');

  assert.equal(governanceData.sideOpportunityScenes.length, 20);
  for (const scene of governanceData.sideOpportunityScenes) {
    const opp = oppById.get(scene.opportunityId);
    assert.ok(opp, `unknown side opportunityId ${scene.opportunityId}`);
    assert.equal(scene.level, opp.level, `level mismatch on ${scene.opportunityId}`);
    assert.ok(scene.approaches.length >= 2);
  }
});

test('town hall petitions gate by settlement tier, update morale/factions/landmarks, and resolve idempotently', () => {
  let state = createFrontierGovernanceState({ settlementTier: 1 });
  assert.equal(getEligiblePetitions(state, governanceData).length, 3);

  // Tier 3 petition blocked at Tier 1
  const blocked = resolveTownHallPetition(state, 'petition-frostspine-winter-fair', 'host-weapon-free-fair', governanceData);
  assert.equal(blocked.ok, false);

  const r1 = resolveTownHallPetition(state, 'petition-winter-granary-share', 'open-granary-rolls', governanceData);
  assert.equal(r1.ok, true);
  assert.equal(r1.idempotent, false);
  assert.equal(r1.state.morale, 7);
  assert.equal(r1.state.resources.provisions, 6);
  assert.equal(r1.state.factionStandings['rootwatch-circle'], 1);
  assert.ok(r1.state.landmarks.includes('Shared Hearth Pantry'));

  const repeat = resolveTownHallPetition(r1.state, 'petition-winter-granary-share', 'enforce-equal-ration', governanceData);
  assert.equal(repeat.idempotent, true);
  assert.equal(repeat.state.activeDecrees.length, 1);
});

test('expedition dispatch spends real template costs, resolves on timer completion, and exposes side scenes', () => {
  let state = createFrontierGovernanceState({ resources: { provisions: 4, treasury: 4 }, day: 1 });

  const dispatched = dispatchFrontierExpedition(
    state,
    'survey-route',
    'intel-broken-pick-vent',
    regionalSpec,
    governanceData,
  );
  assert.equal(dispatched.ok, true);
  assert.equal(dispatched.state.resources.provisions, 2);
  assert.equal(dispatched.state.resources.treasury, 3);
  assert.equal(dispatched.state.activeExpeditions.length, 1);

  // Day 5: still underway
  const mid = advanceFrontierExpeditionClock(dispatched.state, 4);
  assert.equal(mid.newlyCompleted.length, 0);
  assert.equal(mid.state.activeExpeditions.length, 1);

  // Day 8: completes and reveals intel
  const done = advanceFrontierExpeditionClock(mid.state, 3);
  assert.equal(done.newlyCompleted.length, 1);
  assert.equal(done.state.activeExpeditions.length, 0);
  assert.ok(done.state.revealedIntelIds.includes('intel-broken-pick-vent'));

  const scene = getSideOpportunityScene('watch-on-the-hill', governanceData);
  assert.ok(scene);
  assert.equal(scene.level, 1);
});
