import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name) => JSON.parse(readFileSync(new URL('./' + name, import.meta.url), 'utf8'));
const firstDescent = read('first-descent.plan.json');
const encountersData = read('first-descent-encounters.plan.json');
const mapsData = read('first-descent-tactical-maps.plan.json');

const locationsById = new Map(firstDescent.locations.map((l) => [l.id, l]));
const encountersById = new Map(encountersData.encounters.map((e) => [e.id, e]));
const hazardsById = new Map(encountersData.hazards.map((h) => [h.id, h]));

test('first-descent tactical maps cover all 41 encounters and all 20 hazards with exact roster & geometry invariants', () => {
  assert.equal(mapsData.maps.length, encountersData.encounters.length, 'Expected 1 tactical map per First Descent encounter');

  const seenEncounterIds = new Set();
  const placedHazards = new Set();

  for (const m of mapsData.maps) {
    assert.ok(!seenEncounterIds.has(m.encounterId), `Duplicate encounter map ${m.encounterId}`);
    seenEncounterIds.add(m.encounterId);

    const enc = encountersById.get(m.encounterId);
    assert.ok(enc, `Unknown encounterId ${m.encounterId}`);
    assert.equal(m.locationId, enc.locationId, `Location mismatch on ${m.encounterId}`);
    assert.equal(m.region, enc.region, `Region mismatch on ${m.encounterId}`);
    assert.ok(locationsById.has(m.locationId), `Unknown locationId ${m.locationId}`);

    const inBounds = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < m.gridWidth && y < m.gridHeight;
    const blockingCells = new Set();

    for (const r of m.terrain) {
      assert.ok(
        r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0 && r.x + r.w <= m.gridWidth && r.y + r.h <= m.gridHeight,
        `Out-of-bounds terrain rect ${r.id} in ${m.encounterId}`
      );
      if (r.kind === 'blocking') {
        for (let yy = r.y; yy < r.y + r.h; yy++) {
          for (let xx = r.x; xx < r.x + r.w; xx++) blockingCells.add(`${xx},${yy}`);
        }
      }
    }

    for (const ls of m.lightSources) {
      assert.ok(inBounds(ls.x, ls.y), `Out-of-bounds light ${ls.id} in ${m.encounterId}`);
    }

    // Party starts & retreat anchors
    assert.equal(m.partyStarts.length, 4, `Expected 4 party starts in ${m.encounterId}`);
    assert.ok(m.retreatAnchors.length >= 2, `Expected >=2 retreat anchors in ${m.encounterId}`);
    const occupied = new Set();
    for (const [x, y] of m.partyStarts) {
      assert.ok(inBounds(x, y), `Out-of-bounds party start in ${m.encounterId}`);
      assert.ok(!blockingCells.has(`${x},${y}`), `Party start overlaps blocking wall in ${m.encounterId}`);
      assert.ok(!occupied.has(`${x},${y}`), `Duplicate party start cell in ${m.encounterId}`);
      occupied.add(`${x},${y}`);
    }
    for (const [x, y] of m.retreatAnchors) {
      assert.ok(inBounds(x, y), `Out-of-bounds retreat anchor in ${m.encounterId}`);
      assert.ok(!blockingCells.has(`${x},${y}`), `Retreat anchor overlaps blocking wall in ${m.encounterId}`);
    }

    // Enemy spawns must match exact encounter member counts and compendium IDs
    const expectedCounts = new Map();
    for (const mem of enc.members) {
      expectedCounts.set(mem.compendiumId, (expectedCounts.get(mem.compendiumId) ?? 0) + mem.count);
    }
    const actualCounts = new Map();
    for (const sp of m.enemySpawns) {
      assert.ok(inBounds(sp.x, sp.y), `Out-of-bounds enemy spawn in ${m.encounterId}`);
      assert.ok(!blockingCells.has(`${sp.x},${sp.y}`), `Enemy spawn overlaps blocking wall in ${m.encounterId}`);
      assert.ok(!occupied.has(`${sp.x},${sp.y}`), `Spawn collision at ${sp.x},${sp.y} in ${m.encounterId}`);
      occupied.add(`${sp.x},${sp.y}`);
      actualCounts.set(sp.compendiumId, (actualCounts.get(sp.compendiumId) ?? 0) + 1);
    }
    assert.deepEqual(actualCounts, expectedCounts, `Enemy roster mismatch in ${m.encounterId}`);

    // Hazards placed on this map
    for (const h of m.hazards) {
      assert.ok(!placedHazards.has(h.hazardId), `Hazard placed twice: ${h.hazardId}`);
      placedHazards.add(h.hazardId);
      const srcH = hazardsById.get(h.hazardId);
      assert.ok(srcH, `Unknown hazardId ${h.hazardId}`);
      assert.equal(h.sourceId, srcH.sourceId, `Hazard sourceId mismatch for ${h.hazardId}`);
      assert.equal(srcH.locationId, m.locationId, `Hazard location mismatch for ${h.hazardId}`);
      assert.ok(inBounds(h.x, h.y), `Out-of-bounds hazard ${h.hazardId}`);
      assert.ok(!blockingCells.has(`${h.x},${h.y}`), `Hazard overlaps blocking wall in ${m.encounterId}`);
    }
  }

  assert.equal(placedHazards.size, encountersData.hazards.length, 'All 20 First Descent hazards must be placed once');
});
