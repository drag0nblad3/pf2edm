import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  scalePf2eXp,
  inferEncounterIntelVisibility,
  rateEncounterForPartyLevel,
  computeExclusiveBranchLocks,
} from './encounterThreatAndExclusivity.mjs';

export {
  scalePf2eXp,
  inferEncounterIntelVisibility,
  rateEncounterForPartyLevel,
  computeExclusiveBranchLocks,
};

const DIR = dirname(fileURLToPath(import.meta.url));

function readJson(filename) {
  return JSON.parse(readFileSync(join(DIR, filename), 'utf8'));
}

export function loadMegadungeonInventory() {
  const topology = readJson('topology.plan.json');
  const crossPuzzles = readJson('cross-floor-puzzles.plan.json');
  const exclusivity = readJson('choice-exclusivity.plan.json');
  const xpModel = {
    mode: topology.xpModel?.mode ?? 'discovery-first-delver',
    combatXpMultiplier: topology.xpModel?.combatXpMultiplier ?? 0.55,
    staticRewardMultiplier: topology.xpModel?.staticRewardMultiplier ?? 1.0,
    maxEncounterXp: topology.xpModel?.maxEncounterXp ?? 90,
    notes:
      topology.xpModel?.notes ??
      'Combat awards 55% PF2e XP (max 90 XP/site); quests, puzzles, shrines, and discoveries award 100% static XP.',
  };

  const files = readdirSync(DIR)
    .filter(
      (f) =>
        f.endsWith('.plan.json') &&
        !f.includes('audit') &&
        f !== 'cross-floor-puzzles.plan.json' &&
        f !== 'choice-exclusivity.plan.json'
    )
    .sort();
  const parsedFiles = files.map((filename) => ({ filename, data: readJson(filename) }));

  const validRegions = new Set(topology.regions.map((r) => r.id));
  const regionLevelMap = Object.fromEntries(
    topology.regions.map((r) => [r.id, r.typicalPartyLevels])
  );
  const locationRegionMap = new Map();

  const resolveRegion = (item, data, filename) => {
    if (item.region && validRegions.has(item.region)) return item.region;
    if (item.regionId && validRegions.has(item.regionId)) return item.regionId;
    if (item.locationId && locationRegionMap.has(item.locationId)) {
      return locationRegionMap.get(item.locationId);
    }
    if (data.region && validRegions.has(data.region)) return data.region;
    if (typeof item.id === 'string') {
      const prefix = item.id.split('.')[0];
      if (validRegions.has(prefix)) return prefix;
    }
    if (typeof item.locationId === 'string') {
      const prefix = item.locationId.split('.')[0];
      if (validRegions.has(prefix)) return prefix;
    }
    const stem = filename.replace(/\.plan\.json$/, '');
    if (validRegions.has(stem)) return stem;
    return item.region || item.regionId || 'unknown';
  };

  const locations = [];
  const encounters = [];
  const hazards = [];
  const accomplishments = [];
  const seenLoc = new Set();
  const seenEnc = new Set();
  const seenHaz = new Set();
  const seenAcc = new Set();
  const duplicateIds = [];

  // Pass 1: collect all locations first so locationId -> region lookup resolves cleanly.
  for (const { filename, data } of parsedFiles) {
    const isExpansion = filename.startsWith('expansion-');
    if (Array.isArray(data.locations)) {
      for (const loc of data.locations) {
        if (loc.id && seenLoc.has(loc.id)) {
          if (isExpansion) duplicateIds.push(`location:${loc.id}`);
          continue;
        }
        const region = resolveRegion(loc, data, filename);
        if (loc.id) {
          seenLoc.add(loc.id);
          if (validRegions.has(region)) locationRegionMap.set(loc.id, region);
        }
        locations.push({ ...loc, region, source: filename });
      }
    }
  }

  const regionAssignCounter = new Map();
  const inferLevel = (region, explicitLevel) => {
    if (typeof explicitLevel === 'number' && Number.isFinite(explicitLevel)) {
      return Math.max(1, Math.min(20, Math.round(explicitLevel)));
    }
    const band = regionLevelMap[region];
    if (!band) return 1;
    const [minL, maxL] = band;
    const span = Math.max(1, maxL - minL + 1);
    const idx = regionAssignCounter.get(region) ?? 0;
    regionAssignCounter.set(region, idx + 1);
    return minL + (idx % span);
  };

  const inferCategory = (acc) => {
    if (acc.category) return acc.category;
    const text = `${acc.id || ''} ${acc.name || ''} ${acc.objective || ''}`.toLowerCase();
    if (/puzzle|mechanism|valve|harmonic|chime|relay|bridge|align|seal/.test(text)) return 'puzzle';
    if (/sanctuary|alliance|treaty|shelter|rescue|courier|refuge|oath|witness|accord|charter|truce/.test(text)) {
      return 'quest';
    }
    if (/milestone|crown|truth|final|ward|boss|warden/.test(text)) return 'milestone';
    return 'discovery';
  };

  // Pass 2: collect encounters, hazards, and static accomplishments.
  for (const { filename, data } of parsedFiles) {
    const isExpansion = filename.startsWith('expansion-');
    if (Array.isArray(data.encounters)) {
      for (const enc of data.encounters) {
        if (enc.id && seenEnc.has(enc.id)) {
          if (isExpansion) duplicateIds.push(`encounter:${enc.id}`);
          continue;
        }
        if (enc.id) seenEnc.add(enc.id);
        const region = resolveRegion(enc, data, filename);
        const nominalXp = enc.nominalXp ?? enc.xp ?? 80;
        const effectiveXp = Math.min(
          xpModel.maxEncounterXp,
          Math.round(nominalXp * xpModel.combatXpMultiplier)
        );
        encounters.push({
          id: enc.id,
          region,
          name: enc.name || enc.id,
          intendedLevel: inferLevel(region, enc.intendedLevel ?? enc.level),
          nominalXp,
          effectiveXp,
          nominalThreat: enc.nominalThreat || 'Moderate',
          activation: enc.activation || '',
          members: Array.isArray(enc.members) ? enc.members : undefined,
          intelVisibility: inferEncounterIntelVisibility(enc),
          source: filename,
        });
      }
    }
    if (Array.isArray(data.hazards)) {
      for (const haz of data.hazards) {
        const key = haz.id || `${haz.region}:${haz.name}`;
        if (seenHaz.has(key)) {
          if (isExpansion) duplicateIds.push(`hazard:${key}`);
          continue;
        }
        seenHaz.add(key);
        const region = resolveRegion(haz, data, filename);
        const nominalXp = haz.xp ?? 12;
        hazards.push({
          id: key,
          region,
          name: haz.name || key,
          level: inferLevel(region, haz.level ?? haz.intendedLevel),
          xp: nominalXp,
          effectiveXp: Math.round(nominalXp * xpModel.combatXpMultiplier),
          source: filename,
        });
      }
    }
    if (Array.isArray(data.accomplishments)) {
      for (const acc of data.accomplishments) {
        const key = acc.id || `${acc.region}:${acc.name}`;
        if (seenAcc.has(key)) {
          if (isExpansion) duplicateIds.push(`accomplishment:${key}`);
          continue;
        }
        seenAcc.add(key);
        const region = resolveRegion(acc, data, filename);
        const xp = Math.round((acc.xp ?? 40) * xpModel.staticRewardMultiplier);
        accomplishments.push({
          id: key,
          region,
          name: acc.name || acc.objective || key,
          category: inferCategory(acc),
          intendedLevel: inferLevel(region, acc.intendedLevel ?? acc.level),
          xp,
          source: filename,
        });
      }
    }
  }

  for (const pz of crossPuzzles.puzzles) {
    accomplishments.push({
      id: pz.eventId,
      region: pz.nodes[pz.nodes.length - 1].regionId,
      name: pz.name,
      category: 'puzzle',
      intendedLevel: pz.intendedLevel,
      xp: Math.round(pz.rewardXp * xpModel.staticRewardMultiplier),
      source: 'cross-floor-puzzles.plan.json',
    });
  }

  // Index all rewardable IDs -> effective at-level XP so exclusivity accounting is 100% exact.
  const xpIndex = new Map();
  for (const e of encounters) xpIndex.set(e.id, { kind: 'combat', xp: e.effectiveXp, level: e.intendedLevel });
  for (const a of accomplishments) xpIndex.set(a.id, { kind: 'static', xp: a.xp, level: a.intendedLevel });
  for (const h of hazards) xpIndex.set(h.id, { kind: 'hazard', xp: h.effectiveXp, level: h.level });

  // Verify every ID referenced in choice-exclusivity.plan.json exists in the real megadungeon inventory.
  const unresolvedExclusiveIds = [];
  for (const group of exclusivity.exclusiveGroups) {
    for (const opt of group.options) {
      for (const id of opt.includeIds) {
        if (!xpIndex.has(id)) unresolvedExclusiveIds.push(`${group.id}:${opt.id}:${id}`);
      }
    }
  }

  // Compute default single-playthrough branch lock summary (and preset range across all 4 endings/playstyles).
  const evaluatePresetBudget = (presetKey) => {
    const preset = exclusivity.presets[presetKey];
    const locks = computeExclusiveBranchLocks(exclusivity, preset.choices);
    let lockedCombatXp = 0;
    let lockedStaticXp = 0;
    let lockedHazardXp = 0;
    for (const id of locks.lockedOutIds) {
      const rec = xpIndex.get(id);
      if (!rec) continue;
      if (rec.kind === 'combat') lockedCombatXp += rec.xp;
      else if (rec.kind === 'static') lockedStaticXp += rec.xp;
      else lockedHazardXp += rec.xp;
    }
    const lockedTotalXp = lockedCombatXp + lockedStaticXp + lockedHazardXp;
    const availCombatXp = encounters.reduce(
      (s, e) => (locks.lockedOutIds.has(e.id) ? s : s + e.effectiveXp),
      0
    );
    const availStaticXp = accomplishments.reduce(
      (s, a) => (locks.lockedOutIds.has(a.id) ? s : s + a.xp),
      0
    );
    const availHazardXp = hazards.reduce(
      (s, h) => (locks.lockedOutIds.has(h.id) ? s : s + h.effectiveXp),
      0
    );
    const availTotalXp = availCombatXp + availStaticXp + availHazardXp;
    return {
      presetKey,
      label: preset.label,
      lockedOutSites: locks.lockedOutIds.size,
      lockedCombatXp,
      lockedStaticXp,
      lockedHazardXp,
      lockedTotalXp,
      availableCombatXp: availCombatXp,
      availableStaticXp: availStaticXp,
      availableHazardXp: availHazardXp,
      availableTotalXp: availTotalXp,
      combatPct: Number(((availCombatXp / availTotalXp) * 100).toFixed(1)),
      staticPct: Number(((availStaticXp / availTotalXp) * 100).toFixed(1)),
      hazardPct: Number(((availHazardXp / availTotalXp) * 100).toFixed(1)),
    };
  };

  const presetBudgets = Object.fromEntries(
    Object.keys(exclusivity.presets).map((k) => [k, evaluatePresetBudget(k)])
  );

  // Use Diplomatic Restoration as the baseline single-run view for level charts (so charts reflect reachable single-run XP, never double-counted rival branches!).
  const defaultLocks = computeExclusiveBranchLocks(
    exclusivity,
    exclusivity.presets['diplomatic-restoration'].choices
  );

  const combatXpByLevel = {};
  const effectiveCombatXpByLevel = {};
  const staticRewardXpByLevel = {};
  const hazardXpByLevel = {};
  const combinedXpByLevel = {};
  const lockedOutXpByLevel = {};
  for (let lvl = 1; lvl <= 20; lvl += 1) {
    combatXpByLevel[lvl] = 0;
    effectiveCombatXpByLevel[lvl] = 0;
    staticRewardXpByLevel[lvl] = 0;
    hazardXpByLevel[lvl] = 0;
    combinedXpByLevel[lvl] = 0;
    lockedOutXpByLevel[lvl] = 0;
  }

  for (const e of encounters) {
    const lvl = Math.max(1, Math.min(20, Math.round(e.intendedLevel)));
    if (defaultLocks.lockedOutIds.has(e.id)) {
      lockedOutXpByLevel[lvl] += e.effectiveXp;
      continue;
    }
    combatXpByLevel[lvl] += e.nominalXp;
    effectiveCombatXpByLevel[lvl] += e.effectiveXp;
    combinedXpByLevel[lvl] += e.effectiveXp;
  }
  for (const a of accomplishments) {
    const lvl = Math.max(1, Math.min(20, Math.round(a.intendedLevel)));
    if (defaultLocks.lockedOutIds.has(a.id)) {
      lockedOutXpByLevel[lvl] += a.xp;
      continue;
    }
    staticRewardXpByLevel[lvl] += a.xp;
    combinedXpByLevel[lvl] += a.xp;
  }
  for (const h of hazards) {
    const lvl = Math.max(1, Math.min(20, Math.round(h.level)));
    if (defaultLocks.lockedOutIds.has(h.id)) {
      lockedOutXpByLevel[lvl] += h.effectiveXp;
      continue;
    }
    hazardXpByLevel[lvl] += h.effectiveXp;
    combinedXpByLevel[lvl] += h.effectiveXp;
  }

  const regionSummary = {};
  for (const r of topology.regions) {
    regionSummary[r.id] = {
      id: r.id,
      name: r.name,
      stratum: r.darklandsStratum,
      levels: r.typicalPartyLevels,
      locations: 0,
      encounters: 0,
      hazards: 0,
      accomplishments: 0,
      nominalCombatXp: 0,
      effectiveCombatXp: 0,
      staticRewardXp: 0,
      hazardXp: 0,
      telegraphedFights: 0,
      scoutableFights: 0,
      hiddenAmbushes: 0,
    };
  }
  for (const l of locations) if (regionSummary[l.region]) regionSummary[l.region].locations += 1;
  for (const e of encounters) {
    if (regionSummary[e.region]) {
      regionSummary[e.region].encounters += 1;
      regionSummary[e.region].nominalCombatXp += e.nominalXp;
      regionSummary[e.region].effectiveCombatXp += e.effectiveXp;
      if (e.intelVisibility === 'telegraphed') regionSummary[e.region].telegraphedFights += 1;
      else if (e.intelVisibility === 'hidden-ambush') regionSummary[e.region].hiddenAmbushes += 1;
      else regionSummary[e.region].scoutableFights += 1;
    }
  }
  for (const h of hazards) {
    if (regionSummary[h.region]) {
      regionSummary[h.region].hazards += 1;
      regionSummary[h.region].hazardXp += h.effectiveXp;
    }
  }
  for (const a of accomplishments) {
    if (regionSummary[a.region]) {
      regionSummary[a.region].accomplishments += 1;
      regionSummary[a.region].staticRewardXp += a.xp;
    }
  }

  const nominalCombatXp = encounters.reduce((s, e) => s + e.nominalXp, 0);
  const rawEffectiveCombatXp = encounters.reduce((s, e) => s + e.effectiveXp, 0);
  const rawStaticXp = accomplishments.reduce((s, a) => s + a.xp, 0);
  const nominalHazardXp = hazards.reduce((s, h) => s + h.xp, 0);
  const rawEffectiveHazardXp = hazards.reduce((s, h) => s + h.effectiveXp, 0);
  const rawCatalogEffectiveXp = rawEffectiveCombatXp + rawStaticXp + rawEffectiveHazardXp;

  const basePreset = presetBudgets['diplomatic-restoration'];
  const allPresetTotals = Object.values(presetBudgets).map((p) => p.availableTotalXp);

  const intelBreakdown = {
    telegraphed: encounters.filter((e) => e.intelVisibility === 'telegraphed').length,
    scoutable: encounters.filter((e) => e.intelVisibility === 'scoutable').length,
    hiddenAmbush: encounters.filter((e) => e.intelVisibility === 'hidden-ambush').length,
  };

  return {
    topology,
    xpModel,
    crossPuzzles,
    exclusivity,
    locations,
    encounters,
    hazards,
    accomplishments,
    duplicateIds,
    unresolvedExclusiveIds,
    combatXpByLevel,
    effectiveCombatXpByLevel,
    staticRewardXpByLevel,
    hazardXpByLevel,
    combinedXpByLevel,
    lockedOutXpByLevel,
    presetBudgets,
    intelBreakdown,
    xpShare: {
      combatPct: basePreset.combatPct,
      staticPct: basePreset.staticPct,
      hazardPct: basePreset.hazardPct,
    },
    regionSummary,
    totals: {
      regions: topology.regions.length,
      ordinaryConnections: topology.ordinaryConnections.length,
      shortcuts: topology.shortcuts.length,
      surfaceAccess: topology.surfaceAccess.length,
      crossFloorPuzzles: crossPuzzles.puzzles.length,
      exclusiveDecisionGroups: exclusivity.exclusiveGroups.length,
      locations: locations.length,
      encounters: encounters.length,
      hazards: hazards.length,
      accomplishments: accomplishments.length,
      nominalCombatXp,
      rawCatalogEffectiveXp,
      effectiveCombatXp: basePreset.availableCombatXp,
      nominalAccomplishmentXp: basePreset.availableStaticXp,
      nominalHazardXp,
      effectiveHazardXp: basePreset.availableHazardXp,
      totalEffectiveXp: basePreset.availableTotalXp,
      lockedOutXpDefaultRun: basePreset.lockedTotalXp,
      lockedOutSitesDefaultRun: basePreset.lockedOutSites,
      singleRunXpRange: [Math.min(...allPresetTotals), Math.max(...allPresetTotals)],
    },
  };
}

/**
 * Simulates a Level 1 -> 20 expedition respecting mutually exclusive choice lockouts.
 * Unchosen branch IDs are permanently excluded BEFORE sampling so rival endings and
 * peaceful-vs-combat pairs can never be double-counted in the same playthrough.
 */
export function simulateMegadungeonRoute(
  inventory,
  {
    completionRatio = 0.75,
    label = 'Thorough (75%)',
    preset = 'diplomatic-restoration',
    branchChoices = null,
  } = {}
) {
  const { combatXpMultiplier, maxEncounterXp } = inventory.xpModel;
  const resolvedChoices =
    branchChoices ?? inventory.exclusivity.presets[preset]?.choices ?? {};
  const locks = computeExclusiveBranchLocks(inventory.exclusivity, resolvedChoices);

  const regionMinLevel = Object.fromEntries(
    inventory.topology.regions.map((r) => [r.id, r.typicalPartyLevels[0]])
  );

  // Exclude permanently locked-out sites first, and compute locked-out at-level XP honestly.
  let lockedOutXp = 0;
  const availableEncounters = inventory.encounters.filter((e) => {
    if (locks.lockedOutIds.has(e.id)) {
      lockedOutXp += e.effectiveXp;
      return false;
    }
    return true;
  });
  const availableAccomplishments = inventory.accomplishments.filter((a) => {
    if (locks.lockedOutIds.has(a.id)) {
      lockedOutXp += a.xp;
      return false;
    }
    return true;
  });
  const availableHazards = inventory.hazards.filter((h) => {
    if (locks.lockedOutIds.has(h.id)) {
      lockedOutXp += h.effectiveXp;
      return false;
    }
    return true;
  });

  const selectItems = (items) => {
    const sorted = [...items].sort((a, b) => {
      const la = a.intendedLevel ?? a.level ?? regionMinLevel[a.region] ?? 1;
      const lb = b.intendedLevel ?? b.level ?? regionMinLevel[b.region] ?? 1;
      return la - lb || String(a.id).localeCompare(String(b.id));
    });
    if (completionRatio >= 1) return sorted;
    const picked = [];
    let acc = 0;
    for (const item of sorted) {
      acc += completionRatio;
      if (acc >= 1 - 1e-9) {
        picked.push(item);
        acc -= 1;
      }
    }
    return picked;
  };

  const chosenEnc = selectItems(availableEncounters).map((e) => ({
    kind: 'combat',
    id: e.id,
    region: e.region,
    level: e.intendedLevel,
    nominalXp: e.nominalXp,
  }));
  const chosenAcc = selectItems(availableAccomplishments).map((a) => ({
    kind: 'accomplishment',
    id: a.id,
    region: a.region,
    level: a.intendedLevel || regionMinLevel[a.region] || 1,
    nominalXp: a.xp,
  }));
  const chosenHaz = selectItems(availableHazards).map((h) => ({
    kind: 'hazard',
    id: h.id,
    region: h.region,
    level: h.level || regionMinLevel[h.region] || 1,
    nominalXp: h.xp,
  }));

  const remaining = [...chosenEnc, ...chosenAcc, ...chosenHaz].sort(
    (a, b) => a.level - b.level || a.id.localeCompare(b.id)
  );

  let totalXp = 0;
  let combatXpEarned = 0;
  let staticXpEarned = 0;
  let hazardXpEarned = 0;
  let partyLevel = 1;
  const levelUps = [];

  let progressed = true;
  const cleared = new Set();
  while (progressed) {
    progressed = false;
    for (const item of remaining) {
      if (cleared.has(item.id)) continue;
      const maxReachable = partyLevel >= 19 ? 20 : partyLevel + 1;
      if (item.level > maxReachable) continue;
      cleared.add(item.id);
      progressed = true;

      let earned = 0;
      if (item.kind === 'accomplishment') {
        earned = item.nominalXp;
        staticXpEarned += earned;
      } else if (item.kind === 'combat') {
        earned = scalePf2eXp(item.nominalXp, item.level, partyLevel, {
          multiplier: combatXpMultiplier,
          maxEncounterXp,
        });
        combatXpEarned += earned;
      } else {
        earned = scalePf2eXp(item.nominalXp, item.level, partyLevel, {
          multiplier: combatXpMultiplier,
          maxEncounterXp,
        });
        hazardXpEarned += earned;
      }

      totalXp += earned;
      while (partyLevel < 20 && totalXp >= partyLevel * 1000) {
        partyLevel += 1;
        levelUps.push({ level: partyLevel, totalXp, after: item.id });
      }
    }
  }

  return {
    label,
    preset,
    completionRatio,
    sampledCombats: chosenEnc.length,
    sampledAccomplishments: chosenAcc.length,
    sampledHazards: chosenHaz.length,
    clearedSites: cleared.size,
    lockedOutSites: locks.lockedOutIds.size,
    lockedOutXp,
    combatXpEarned,
    staticXpEarned,
    hazardXpEarned,
    finalXp: totalXp,
    endLevel: partyLevel,
    headroomAboveLv20: totalXp - 19000,
    levelUps,
  };
}
