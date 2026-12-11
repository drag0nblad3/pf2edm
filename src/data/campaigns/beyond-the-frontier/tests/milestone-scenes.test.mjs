import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const milestoneScenes = readJson('../milestone-scenes-act2-5.json');
const allOpportunities = [
  ...readJson('../opportunities-act2.json').opportunities,
  ...readJson('../opportunities-act3.json').opportunities,
  ...readJson('../opportunities-act4.json').opportunities,
  ...readJson('../opportunities-act5.json').opportunities,
];
const regionalSystems = readJson('../regional-systems.json');

test('milestone-scenes-act2-5.json places 100% of each referenced Act 2-5 quest encounters with exact ID parity', () => {
  const questById = new Map(allOpportunities.map((q) => [q.id, q]));
  const seenQuests = new Set();
  const actCounts = {};

  assert.equal(milestoneScenes.scenes.length, 14);
  for (const scene of milestoneScenes.scenes) {
    assert.ok(!seenQuests.has(scene.questId), `duplicate scene for ${scene.questId}`);
    seenQuests.add(scene.questId);
    actCounts[scene.act] = (actCounts[scene.act] ?? 0) + 1;

    const quest = questById.get(scene.questId);
    assert.ok(quest, `unknown questId ${scene.questId}`);
    assert.ok(scene.hook.length > 40, `hook too short for ${scene.questId}`);

    const expectedEncounters = new Set((quest.encounters ?? []).map((e) => e.id));
    const placedEncounters = new Set(scene.sequence.map((s) => s.encounterId).filter(Boolean));

    for (const id of placedEncounters) {
      assert.ok(expectedEncounters.has(id), `unknown encounterId ${id} in ${scene.questId}`);
    }
    for (const id of expectedEncounters) {
      assert.ok(placedEncounters.has(id), `unplaced encounterId ${id} in ${scene.questId}`);
    }

    const decisionStep = scene.sequence.find((s) => s.kind === 'decision');
    assert.ok(decisionStep && decisionStep.choices.length >= 3, `missing decision choices in ${scene.questId}`);
  }

  assert.ok(actCounts[2] >= 4 && actCounts[3] >= 4 && actCounts[4] >= 3 && actCounts[5] >= 3);
  // Required finale quest is covered
  assert.ok(seenQuests.has(regionalSystems.endingPolicy.requiredResolutionOpportunityId));
});
