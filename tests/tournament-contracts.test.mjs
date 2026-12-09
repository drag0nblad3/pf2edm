import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildRewardPlan, projectReward } from '../src/lib/campaigns/tournament/rewardPlan.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const manifest = readJson('../src/data/campaigns/fightin-round-the-world/manifest.json');
const economy = readJson('../src/data/campaigns/fightin-round-the-world/economy.json');
const pack = readJson('../src/data/campaigns/fightin-round-the-world/exhibition-contracts.json');
const creatures = new Map(readJson('../src/data/compendium/creatures.json').map((c) => [c.id, c]));
const equipment = new Map(readJson('../src/data/compendium/equipment.json').map((e) => [e.id, e]));

const XP_BY_DELTA = new Map([[-4, 10], [-3, 15], [-2, 20], [-1, 30], [0, 40], [1, 60], [2, 80], [3, 120], [4, 160]]);
const sponsorIds = new Set(manifest.sponsors.map((s) => s.id));
const regionIds = new Set(manifest.regionOrder);

test('exhibition contracts cover two finite slots per level (1-4) matching economy.json copper caps', () => {
  const seenIds = new Set();
  for (const level of [1, 2, 3, 4]) {
    const plan = buildRewardPlan(economy, level);
    const levelContracts = pack.contracts.filter((c) => c.level === level);
    assert.equal(levelContracts.length, economy.exhibitionSlotsPerLevel, `Expected 2 contracts at level ${level}`);

    for (const c of levelContracts) {
      assert.ok(!seenIds.has(c.id), `Duplicate contract id ${c.id}`);
      seenIds.add(c.id);
      assert.ok(regionIds.has(c.regionId), `Unknown region ${c.regionId}`);
      assert.ok(sponsorIds.has(c.sponsorId), `Unknown sponsor ${c.sponsorId}`);
      const slot = plan.slots.find((s) => s.id === c.rewardSlotId && s.bucket === 'exhibition');
      assert.ok(slot, `Invalid slot ${c.rewardSlotId} for ${c.id}`);
      assert.equal(c.maxPayoutCp, slot.maxCp, `Payout mismatch for ${c.id}`);

      // Verify creature IDs, names, levels, and exact 4-PC XP budget
      let computedXp = 0;
      for (const m of c.roster) {
        const src = creatures.get(m.compendiumId);
        assert.ok(src, `Unpinned creature ${m.compendiumId} in ${c.id}`);
        assert.equal(src.name, m.name, `Name mismatch for ${m.compendiumId}`);
        assert.equal(src.level, m.level, `Level mismatch for ${m.compendiumId}`);
        const unitXp = XP_BY_DELTA.get(m.level - level);
        assert.ok(unitXp !== undefined, `Creature level delta out of range in ${c.id}`);
        computedXp += unitXp * m.count;
      }
      assert.equal(computedXp, c.xpBudget, `XP mismatch in ${c.id}: expected ${c.xpBudget}, got ${computedXp}`);

      // Verify optional sponsor grant is pinned and fits strictly inside earned exhibition payout
      if (c.optionalSponsorGrant) {
        const eq = equipment.get(c.optionalSponsorGrant.compendiumId);
        assert.ok(eq, `Unpinned sponsor grant ${c.optionalSponsorGrant.compendiumId}`);
        assert.equal(eq.n, c.optionalSponsorGrant.name);
        const exactCp = Math.round(eq.priceGp * 100) * c.optionalSponsorGrant.quantity;
        assert.equal(c.optionalSponsorGrant.creditedCp, exactCp, `Credited cp mismatch for ${c.id}`);
        assert.ok(c.optionalSponsorGrant.creditedCp <= c.maxPayoutCp, `Sponsor grant exceeds contract cap in ${c.id}`);

        const proj = projectReward(plan, { appearanceCount: 1, exhibitionCount: 1, sponsorCp: c.optionalSponsorGrant.creditedCp });
        assert.ok(proj.cashCp >= 0);
      }
    }
  }
});

test('regional bazaars stock only pinned Foundry equipment with exact copper prices and legal levels', () => {
  assert.equal(pack.regionalBazaars.length, 2);
  for (const bazaar of pack.regionalBazaars) {
    assert.ok(regionIds.has(bazaar.regionId));
    const seenItems = new Set();
    for (const item of bazaar.stock) {
      assert.ok(!seenItems.has(item.compendiumId), `Duplicate stock item ${item.compendiumId} in ${bazaar.id}`);
      seenItems.add(item.compendiumId);
      const eq = equipment.get(item.compendiumId);
      assert.ok(eq, `Unpinned bazaar item ${item.compendiumId} (${item.name})`);
      assert.equal(eq.n, item.name);
      assert.equal(eq.l, item.level);
      assert.equal(Math.round(eq.priceGp * 100), item.priceCp, `Price mismatch for ${item.name}`);
      assert.ok(item.level <= bazaar.levelRange[1], `Item ${item.name} exceeds bazaar max level ${bazaar.levelRange[1]}`);
    }
  }
});
