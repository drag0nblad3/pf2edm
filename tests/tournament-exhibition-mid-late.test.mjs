import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const midLate = readJson('../src/data/campaigns/fightin-round-the-world/exhibition-contracts-mid-late.json');
const early = readJson('../src/data/campaigns/fightin-round-the-world/exhibition-contracts.json');
const economy = readJson('../src/data/campaigns/fightin-round-the-world/economy.json');
const manifest = readJson('../src/data/campaigns/fightin-round-the-world/manifest.json');
const fallbackEvents = readJson('../src/data/campaigns/fightin-round-the-world/fallback-events.json');
const creatures = readJson('../src/data/compendium/creatures.json');
const equipment = readJson('../src/data/compendium/equipment.json');

const XP_BY_DIFF = { '-4': 10, '-3': 15, '-2': 20, '-1': 30, '0': 40, '1': 60, '2': 80, '3': 120, '4': 160 };

test('mid/late exhibition contracts cover every level 5-20 (32 contracts) with exact pinned Foundry IDs, 80 XP budgets, and exact 15% copper caps', () => {
  const creatureById = new Map(creatures.map((c) => [c.id, c]));
  const equipmentById = new Map(equipment.map((e) => [e.id, e]));
  const sponsorIds = new Set(manifest.sponsors.map((s) => s.id));
  const formatIds = new Set(manifest.formatIds);
  const regionByLevel = new Map(fallbackEvents.levels.map((l) => [l.level, l.regionId]));
  const arenasByLevel = new Map(
    fallbackEvents.levels.map((l) => [l.level, new Set(l.contractEvents.map((e) => e.arenaId))])
  );
  const treasureByLevel = new Map(economy.partyTreasureByLevel.map((r) => [r.level, r.totalGp]));

  const seenIds = new Set(early.contracts.map((c) => c.id));
  const byLevel = new Map();

  assert.equal(midLate.contracts.length, 32);

  for (const c of midLate.contracts) {
    assert.ok(!seenIds.has(c.id), `duplicate contract id ${c.id}`);
    seenIds.add(c.id);
    assert.ok(c.level >= 5 && c.level <= 20, `out of range level ${c.level}`);
    assert.equal(c.regionId, regionByLevel.get(c.level), `region mismatch on ${c.id}`);
    assert.ok(arenasByLevel.get(c.level).has(c.arenaId), `invalid arena ${c.arenaId} on ${c.id}`);
    assert.ok(sponsorIds.has(c.sponsorId), `invalid sponsor ${c.sponsorId} on ${c.id}`);
    assert.ok(formatIds.has(c.format), `invalid format ${c.format} on ${c.id}`);
    assert.equal(c.repeatPolicy, 'once-per-playthrough');

    // Verify exact pinned Foundry creature roster & 80 XP Moderate budget
    let xpTotal = 0;
    for (const entry of c.roster) {
      const cr = creatureById.get(entry.compendiumId);
      assert.ok(cr, `missing pinned creature ${entry.compendiumId} in ${c.id}`);
      assert.equal(cr.name, entry.name, `creature name mismatch in ${c.id}`);
      assert.equal(cr.level, entry.level, `creature level mismatch in ${c.id}`);
      const perXp = XP_BY_DIFF[String(entry.level - c.level)];
      assert.ok(perXp !== undefined, `out-of-band creature level in ${c.id}`);
      xpTotal += perXp * entry.count;
    }
    assert.equal(xpTotal, c.xpBudget, `XP mismatch in ${c.id}`);
    assert.equal(c.xpBudget, 80, `expected moderate 80 XP in ${c.id}`);

    // Verify pinned Foundry equipment grant stays strictly inside maxPayoutCp
    const grant = c.optionalSponsorGrant;
    assert.ok(grant, `missing optionalSponsorGrant on ${c.id}`);
    const item = equipmentById.get(grant.compendiumId);
    assert.ok(item, `missing pinned equipment ${grant.compendiumId} in ${c.id}`);
    assert.equal(item.n, grant.name, `equipment name mismatch in ${c.id}`);
    assert.equal(Math.round(item.priceGp * 100), grant.creditedCp, `copper price mismatch in ${c.id}`);
    assert.ok(grant.creditedCp <= c.maxPayoutCp, `grant exceeds contract cap in ${c.id}`);

    if (!byLevel.has(c.level)) byLevel.set(c.level, []);
    byLevel.get(c.level).push(c);
  }

  // Every level 5-20 has exactly 2 slots summing exactly to 15% of GM Core party treasure
  for (let level = 5; level <= 20; level += 1) {
    const slots = byLevel.get(level) ?? [];
    assert.equal(slots.length, 2, `expected 2 contracts at level ${level}`);
    assert.deepEqual(
      slots.map((s) => s.rewardSlotId).sort(),
      ['exhibition-1', 'exhibition-2']
    );
    const expectedPoolCp = Math.round(treasureByLevel.get(level) * 100 * 0.15);
    const actualPoolCp = slots.reduce((sum, s) => sum + s.maxPayoutCp, 0);
    assert.equal(actualPoolCp, expectedPoolCp, `level ${level} 15% copper cap mismatch`);
  }
});
