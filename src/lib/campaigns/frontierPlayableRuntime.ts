/**
 * Beyond the Frontier — Playable Season Clock, Fort Buffs, Territory Control,
 * Threat Escalation, and Real PF2e Tactical Encounter Compiler & Runtime.
 * Strictly isolated from main Starstone campaign files.
 */
import defensesRaw from '../../data/campaigns/beyond-the-frontier/defenses.json';
import endingsRaw from '../../data/campaigns/beyond-the-frontier/frontier-defenses-and-endings.json';
import regionsRaw from '../../data/campaigns/beyond-the-frontier/regions.json';
import { FRONTIER_BATTLE_MAPS, type SideCampaignBattleMapEntry } from '../../data/sideCampaignBattleMaps';
import type { CharacterSheet, CombatEncounterData, EnemyStatblock, GridTile } from '../../types/pf2e';
import { instantiateCreature, searchCreatures } from '../bestiary';
import { buildDefaultTournamentParty, scalePartyForCircuitLevel } from './tournament/tournamentCareerStore';
import { getFrontierMysteryBuffs } from './frontierMysteries';

export const FRONTIER_STORAGE_KEY = 'pf2edm.frontier.sandbox.v1';

export type FrontierSeason = 'Spring' | 'Summer' | 'Autumn' | 'Winter';
export type FrontierOrderKind = 'survey-region' | 'fortify-palisade' | 'trade-caravan' | 'rest-infirmary';

export interface FrontierFortBuffSummary {
  readonly perceptionBonus: number;
  readonly expeditionTempHp: number;
  readonly siegeBonusTempHp: number;
  readonly freePostBattleHeal: boolean;
  readonly labels: readonly string[];
}

export interface FrontierCampaignState {
  readonly schemaVersion: 1;
  readonly campaignId: 'beyond-the-frontier';
  readonly charterName: string;
  readonly week: number;
  readonly partyLevel: number;
  readonly xpTowardNextLevel: number;
  readonly party: CharacterSheet[];
  readonly weeklyOrdersRemaining: number;
  readonly resources: {
    readonly provisions: number;
    readonly materials: number;
    readonly industry: number;
    readonly treasury: number;
  };
  readonly reclaimedSiteIds: readonly string[];
  readonly builtUpgradeIds: readonly string[];
  readonly threatClocks: Readonly<Record<string, number>>;
  readonly clearedSiegeIds: readonly string[];
  readonly solvedMysteryIds?: readonly string[];
  readonly failedMysteryAttempts?: Readonly<Record<string, number>>;
  readonly recentLog: readonly string[];
  readonly updatedAtIso: string;
}

export interface FrontierUpgradeDef {
  readonly id: string;
  readonly name: string;
  readonly materialsCost: number;
  readonly treasuryCost: number;
  readonly combatBuffLabel: string;
}

export const FRONTIER_COMBAT_UPGRADES: readonly FrontierUpgradeDef[] = [
  {
    id: 'watchtower-ring',
    name: 'Watchtower Signal Ring',
    materialsCost: 4,
    treasuryCost: 2,
    combatBuffLabel: '+2 Perception (Initiative) on all Frontier expeditions & sieges',
  },
  {
    id: 'iron-forge-works',
    name: 'Wayfarer Iron Forge',
    materialsCost: 5,
    treasuryCost: 3,
    combatBuffLabel: '+3 Temp HP (tempered mail & sharpened edges) at battle start',
  },
  {
    id: 'ballista-palisade',
    name: 'Ballista Palisade Bastion',
    materialsCost: 6,
    treasuryCost: 4,
    combatBuffLabel: '+4 extra Temp HP during Fort Wayfarer Siege defenses',
  },
  {
    id: 'field-infirmary',
    name: 'River Ward Infirmary',
    materialsCost: 4,
    treasuryCost: 3,
    combatBuffLabel: 'Auto-restores full HP & Focus on returning to Fort Wayfarer',
  },
];

const REGION_BATTLE_MAP_ID: Readonly<Record<string, string>> = {
  goldenfields: 'frontier-goldenfields',
  greenveil: 'frontier-greenveil',
  'southern-reach': 'frontier-southern-reach',
  ironridge: 'frontier-ironridge',
  blackwater: 'frontier-blackwater-ruins',
  'old-empire': 'frontier-empire-ruins',
  frostspine: 'frontier-frostspine',
  'shattered-wastes': 'frontier-hollow-star',
};

const REGION_FOE_TRAITS: Readonly<Record<string, readonly string[]>> = {
  goldenfields: ['humanoid', 'animal', 'beast'],
  greenveil: ['plant', 'fungus', 'fey', 'beast'],
  'southern-reach': ['humanoid', 'undead', 'beast'],
  ironridge: ['construct', 'elemental', 'humanoid'],
  blackwater: ['undead', 'amphibious', 'aberration'],
  'old-empire': ['construct', 'undead', 'arcane'],
  frostspine: ['cold', 'giant', 'beast'],
  'shattered-wastes': ['aberration', 'fiend', 'construct'],
};

export function getSeasonForWeek(week: number): FrontierSeason {
  const seasons: FrontierSeason[] = ['Spring', 'Summer', 'Autumn', 'Winter'];
  return seasons[Math.floor((Math.max(1, week) - 1) / 4) % 4];
}

export function createFrontierCampaignState(charterName = 'Fort Wayfarer Charter'): FrontierCampaignState {
  const initialClocks: Record<string, number> = {};
  for (const t of regionsRaw.threats) {
    initialClocks[t.id] = t.id === regionsRaw.threats[0]?.id ? 2 : 1;
  }
  return {
    schemaVersion: 1,
    campaignId: 'beyond-the-frontier',
    charterName,
    week: 1,
    partyLevel: 1,
    xpTowardNextLevel: 0,
    party: buildDefaultTournamentParty(),
    weeklyOrdersRemaining: 3,
    resources: { provisions: 14, materials: 10, industry: 6, treasury: 10 },
    reclaimedSiteIds: ['fort-wayfarer'],
    builtUpgradeIds: ['watchtower-ring'],
    threatClocks: initialClocks,
    clearedSiegeIds: [],
    solvedMysteryIds: [],
    failedMysteryAttempts: {},
    recentLog: [
      'Week 1 (Spring): Fort Wayfarer charter established. Watchtower Signal Ring is operational.',
    ],
    updatedAtIso: new Date().toISOString(),
  };
}

export function getFortCombatBuffs(state: FrontierCampaignState): FrontierFortBuffSummary {
  const built = new Set(state.builtUpgradeIds);
  const mystery = getFrontierMysteryBuffs(state);
  const perceptionBonus = (built.has('watchtower-ring') ? 2 : 0) + mystery.perceptionBonus;
  const expeditionTempHp = (built.has('iron-forge-works') ? 3 : 0) + mystery.expeditionTempHp;
  const siegeBonusTempHp = (built.has('ballista-palisade') ? 4 : 0) + mystery.siegeBonusTempHp;
  const freePostBattleHeal = built.has('field-infirmary');
  const labels: string[] = [];
  if (built.has('watchtower-ring')) labels.push('+2 Initiative (Watchtower)');
  if (built.has('iron-forge-works')) labels.push('+3 Temp HP (Iron Forge)');
  if (built.has('ballista-palisade')) labels.push('+4 Siege Temp HP (Ballista Palisade)');
  if (freePostBattleHeal) labels.push('Free Return Heal (Infirmary)');
  labels.push(...mystery.labels);
  return { perceptionBonus, expeditionTempHp, siegeBonusTempHp, freePostBattleHeal, labels };
}

export function buildFrontierUpgrade(
  state: FrontierCampaignState,
  upgradeId: string,
): { ok: boolean; reason?: string; state: FrontierCampaignState } {
  const def = FRONTIER_COMBAT_UPGRADES.find((u) => u.id === upgradeId);
  if (!def) return { ok: false, reason: 'Unknown Fort upgrade.', state };
  if (state.builtUpgradeIds.includes(upgradeId)) {
    return { ok: false, reason: `${def.name} is already built.`, state };
  }
  if (state.resources.materials < def.materialsCost || state.resources.treasury < def.treasuryCost) {
    return {
      ok: false,
      reason: `Needs ${def.materialsCost} Materials and ${def.treasuryCost} Treasury.`,
      state,
    };
  }
  return {
    ok: true,
    state: {
      ...state,
      resources: {
        ...state.resources,
        materials: state.resources.materials - def.materialsCost,
        treasury: state.resources.treasury - def.treasuryCost,
      },
      builtUpgradeIds: [...state.builtUpgradeIds, upgradeId],
      recentLog: [
        `Constructed ${def.name}: ${def.combatBuffLabel}.`,
        ...state.recentLog,
      ].slice(0, 16),
      updatedAtIso: new Date().toISOString(),
    },
  };
}

export function runFrontierWeeklyOrder(
  state: FrontierCampaignState,
  order: FrontierOrderKind,
): { ok: boolean; reason?: string; state: FrontierCampaignState } {
  if (state.weeklyOrdersRemaining < 1) {
    return { ok: false, reason: 'No weekly specialist orders left — advance to the next week.', state };
  }

  let nextResources = { ...state.resources };
  let nextParty = state.party;
  const nextClocks = { ...state.threatClocks };
  let note = '';

  if (order === 'survey-region') {
    nextResources.materials += 2;
    nextResources.provisions += 1;
    note = 'Surveyors charted safer roads (+2 Materials, +1 Provisions).';
  } else if (order === 'fortify-palisade') {
    if (nextResources.materials < 2) {
      return { ok: false, reason: 'Fortify Palisade requires 2 Materials.', state };
    }
    nextResources.materials -= 2;
    const hottest = Object.entries(nextClocks).sort((a, b) => b[1] - a[1])[0];
    if (hottest && hottest[1] > 0) {
      nextClocks[hottest[0]] = Math.max(0, hottest[1] - 1);
      note = `Palisade patrol pushed back ${hottest[0].replace(/-/g, ' ')} clock (-1 segment).`;
    } else {
      note = 'Palisade guards reinforced the perimeter (-2 Materials).';
    }
  } else if (order === 'trade-caravan') {
    nextResources.treasury += 4;
    nextResources.provisions += 2;
    note = 'River caravan arrived at Ashwater Wharf (+4 Treasury, +2 Provisions).';
  } else {
    nextParty = state.party.map((pc) => ({
      ...pc,
      currentHp: pc.maxHp,
      focusPointsCurrent: pc.focusPointsMax ?? pc.focusPointsCurrent,
      shield: pc.shield ? { ...pc.shield, currentHp: pc.shield.maxHp,temporaryPatch:undefined } : pc.shield,
    }));
    note = 'Charter squad rested at Fort Wayfarer (Full HP, Focus, and Shields restored).';
  }

  return {
    ok: true,
    state: {
      ...state,
      party: nextParty,
      resources: nextResources,
      threatClocks: nextClocks,
      weeklyOrdersRemaining: state.weeklyOrdersRemaining - 1,
      recentLog: [note, ...state.recentLog].slice(0, 16),
      updatedAtIso: new Date().toISOString(),
    },
  };
}

export function advanceFrontierWeek(
  state: FrontierCampaignState,
): { state: FrontierCampaignState; siegeAlertThreatId: string | null } {
  const nextWeek = state.week + 1;
  const season = getSeasonForWeek(nextWeek);
  const reclaimedSet = new Set(state.reclaimedSiteIds);

  let provDelta = 2;
  let matDelta = 2;
  let indDelta = 1;
  let treasDelta = 2;
  for (const s of regionsRaw.sites) {
    if (!reclaimedSet.has(s.id)) continue;
    const y = (s.weeklyYield ?? {}) as Record<string, number>;
    provDelta += y.provisions ?? 0;
    matDelta += y.materials ?? 0;
    indDelta += y.industry ?? 0;
    treasDelta += y.treasury ?? 0;
  }
  // Winter increases provisions upkeep slightly
  const upkeep = season === 'Winter' ? 3 : 2;
  const nextClocks = { ...state.threatClocks };
  const threatList = regionsRaw.threats;
  const escalatedThreat = threatList[(nextWeek - 1) % threatList.length];
  let siegeAlertThreatId: string | null = null;
  if (escalatedThreat) {
    const nextVal = Math.min(6, (nextClocks[escalatedThreat.id] ?? 0) + 1);
    nextClocks[escalatedThreat.id] = nextVal;
    if (nextVal >= 5) siegeAlertThreatId = escalatedThreat.id;
  }

  const nextState: FrontierCampaignState = {
    ...state,
    week: nextWeek,
    weeklyOrdersRemaining: 3,
    resources: {
      provisions: Math.max(0, state.resources.provisions + provDelta - upkeep),
      materials: Math.max(0, state.resources.materials + matDelta),
      industry: Math.max(0, state.resources.industry + indDelta),
      treasury: Math.max(0, state.resources.treasury + treasDelta),
    },
    threatClocks: nextClocks,
    recentLog: [
      `Week ${nextWeek} (${season}): +${provDelta - upkeep} Prov, +${matDelta} Mat, +${treasDelta} Treas. ${
        escalatedThreat ? `${escalatedThreat.name} clock ticked to ${nextClocks[escalatedThreat.id]}/6.` : ''
      }`,
      ...state.recentLog,
    ].slice(0, 16),
    updatedAtIso: new Date().toISOString(),
  };
  return { state: nextState, siegeAlertThreatId };
}

export function resolveFrontierBattleMapForRegion(regionId: string, isSiege: boolean): SideCampaignBattleMapEntry {
  if (isSiege) return FRONTIER_BATTLE_MAPS[0];
  const mapId = REGION_BATTLE_MAP_ID[regionId];
  return FRONTIER_BATTLE_MAPS.find((m) => m.id === mapId) ?? FRONTIER_BATTLE_MAPS[0];
}

function buildFrontierGridTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 14; y += 1) {
    for (let x = 0; x < 18; x += 1) {
      const isObstacle = (x === 5 && y === 4) || (x === 12 && y === 9) || (x === 9 && y === 6);
      const isDifficult = (x >= 7 && x <= 10 && y >= 5 && y <= 8 && !isObstacle);
      tiles.push({
        x,
        y,
        terrain: isObstacle ? 'wall' : isDifficult ? 'difficult' : 'open',
      });
    }
  }
  return tiles;
}

function pickPublishedFoesForLevel(
  targetLevel: number,
  preferredTraits: readonly string[],
  count: number,
): EnemyStatblock[] {
  const minLv = Math.max(-1, targetLevel - 2);
  const maxLv = Math.min(20, targetLevel + 1);
  const pool = searchCreatures({ minLevel: minLv, maxLevel: maxLv }).filter((c) => c.strikes.length > 0);
  const scored = [...pool].sort((a, b) => {
    const aMatch = a.traits.some((t) => preferredTraits.includes(t)) ? 1 : 0;
    const bMatch = b.traits.some((t) => preferredTraits.includes(t)) ? 1 : 0;
    if (aMatch !== bMatch) return bMatch - aMatch;
    return Math.abs(a.level - (targetLevel - 1)) - Math.abs(b.level - (targetLevel - 1));
  });
  const picked = scored.slice(0, Math.max(1, count));
  const fallbackPool = picked.length > 0 ? picked : searchCreatures({ minLevel: -1, maxLevel: 3 }).filter((c) => c.strikes.length > 0);
  const spawns = [
    { x: 12, y: 3 },
    { x: 14, y: 6 },
    { x: 13, y: 10 },
    { x: 10, y: 2 },
  ];
  const out: EnemyStatblock[] = [];
  for (let i = 0; i < count; i += 1) {
    const rec = fallbackPool[i % fallbackPool.length];
    if (!rec) break;
    const sp = spawns[i % spawns.length];
    out.push(
      instantiateCreature({
        compendiumId: rec.id,
        id: `frontier-foe-${i + 1}-${rec.id.slice(0, 8)}`,
        spawnX: sp.x,
        spawnY: sp.y,
        tokenColor: i === 0 ? '#D4A24C' : '#B91C1C',
      }),
    );
  }
  return out;
}

export function compileFrontierEncounter(
  state: FrontierCampaignState,
  opts: {
    kind: 'expedition' | 'siege';
    siteId?: string;
    defenseId?: string;
    resolvedMapImageUrl?: string | null;
  },
): {
  encounter: CombatEncounterData;
  buffedParty: CharacterSheet[];
  battleMap: SideCampaignBattleMapEntry;
  targetLabel: string;
} {
  const isSiege = opts.kind === 'siege';
  const site = regionsRaw.sites.find((s) => s.id === opts.siteId) ?? regionsRaw.sites[1];
  const defense = defensesRaw.defenses.find((d) => d.id === opts.defenseId) ?? defensesRaw.defenses[0];
  const regionId = isSiege ? 'fort-wayfarer' : site.regionId;
  const targetLevel = Math.max(1, Math.min(20, isSiege ? Math.max(state.partyLevel, defense.level) : Math.max(state.partyLevel, site.level)));
  const battleMap = resolveFrontierBattleMapForRegion(regionId, isSiege);
  const traits = isSiege ? ['humanoid', 'beast', 'undead'] : (REGION_FOE_TRAITS[site.regionId] ?? ['humanoid', 'beast']);
  const enemies = pickPublishedFoesForLevel(targetLevel, traits, isSiege ? 4 : 3);

  const buffs = getFortCombatBuffs(state);
  const totalTempHp = buffs.expeditionTempHp + (isSiege ? buffs.siegeBonusTempHp : 0);
  const buffedParty = state.party.map((pc) => ({
    ...pc,
    perception: pc.perception + buffs.perceptionBonus,
    tempHp: Math.max(pc.tempHp ?? 0, totalTempHp),
  }));

  const targetLabel = isSiege ? `Fort Siege: ${defense.id.replace(/-/g, ' ')}` : site.name;
  const encounter: CombatEncounterData = {
    id: `frontier-${opts.kind}-${isSiege ? defense.id : site.id}-w${state.week}`,
    title: isSiege ? `Siege Defense — ${defense.id.replace(/-/g, ' ')}` : `Expedition — ${site.name}`,
    description: isSiege ? defense.objective : site.challenge,
    gridWidth: 18,
    gridHeight: 14,
    subtitle: battleMap.subtitle,
    severity: isSiege ? 'Severe' : 'Moderate',
    ambientLight: 'bright',
    terrainTiles: buildFrontierGridTiles(),
    enemies,
    pcSpawns: [
      { x: 2, y: 4 },
      { x: 2, y: 6 },
      { x: 2, y: 8 },
      { x: 3, y: 10 },
    ],
    xpReward: isSiege ? 120 : 80,
    backgroundMapUrl: opts.resolvedMapImageUrl || battleMap.src,
  };

  return { encounter, buffedParty, battleMap, targetLabel };
}

export function settleFrontierEncounter(
  state: FrontierCampaignState,
  opts: { kind: 'expedition' | 'siege'; targetId: string; victory: boolean },
): FrontierCampaignState {
  const buffs = getFortCombatBuffs(state);
  const xpGain = opts.victory ? (opts.kind === 'siege' ? 350 : 250) : 60;
  let nextXp = state.xpTowardNextLevel + xpGain;
  let nextLevel = state.partyLevel;
  let nextParty = state.party;
  while (nextXp >= 1000 && nextLevel < 20) {
    nextXp -= 1000;
    nextLevel += 1;
  }
  if (nextLevel !== state.partyLevel) {
    nextParty = scalePartyForCircuitLevel(nextParty, nextLevel);
  }
  if (buffs.freePostBattleHeal) {
    nextParty = nextParty.map((pc) => ({
      ...pc,
      currentHp: pc.maxHp,
      focusPointsCurrent: pc.focusPointsMax ?? pc.focusPointsCurrent,
    }));
  }

  const nextReclaimed =
    opts.victory && opts.kind === 'expedition' && !state.reclaimedSiteIds.includes(opts.targetId)
      ? [...state.reclaimedSiteIds, opts.targetId]
      : state.reclaimedSiteIds;
  const nextClearedSieges =
    opts.victory && opts.kind === 'siege' && !state.clearedSiegeIds.includes(opts.targetId)
      ? [...state.clearedSiegeIds, opts.targetId]
      : state.clearedSiegeIds;

  const nextClocks = { ...state.threatClocks };
  if (opts.victory) {
    const hottest = Object.entries(nextClocks).sort((a, b) => b[1] - a[1])[0];
    if (hottest) {
      nextClocks[hottest[0]] = Math.max(0, hottest[1] - (opts.kind === 'siege' ? 3 : 2));
    }
  }

  const note = opts.victory
    ? opts.kind === 'siege'
      ? `Repelled Fort Siege (${opts.targetId.replace(/-/g, ' ')})! Threat pushed back -3 · +${xpGain} XP.`
      : `Reclaimed ${opts.targetId.replace(/-/g, ' ')}! Supply route secured · +${xpGain} XP.`
    : `Retreated from ${opts.targetId.replace(/-/g, ' ')} to regroup at Fort Wayfarer (+${xpGain} XP).`;

  return {
    ...state,
    partyLevel: nextLevel,
    xpTowardNextLevel: nextXp,
    party: nextParty,
    resources: {
      ...state.resources,
      materials: state.resources.materials + (opts.victory ? 3 : 0),
      treasury: state.resources.treasury + (opts.victory ? 4 : 0),
    },
    reclaimedSiteIds: nextReclaimed,
    clearedSiegeIds: nextClearedSieges,
    threatClocks: nextClocks,
    recentLog: [note, ...state.recentLog].slice(0, 16),
    updatedAtIso: new Date().toISOString(),
  };
}

export function getFrontierEpilogueTracking(state: FrontierCampaignState) {
  const reclaimedCount = state.reclaimedSiteIds.length;
  const upgradeCount = state.builtUpgradeIds.length;
  const siegesWon = state.clearedSiegeIds.length;
  const mysteryBonus = getFrontierMysteryBuffs(state).epilogueBonusPct;
  return endingsRaw.finaleEpilogues.map((ep, idx) => {
    const score =
      idx === 0
        ? Math.min(100, reclaimedCount * 15 + upgradeCount * 15 + mysteryBonus)
        : idx === 1
          ? Math.min(100, siegesWon * 30 + upgradeCount * 20 + mysteryBonus)
          : Math.min(100, reclaimedCount * 12 + state.week * 5 + mysteryBonus);
    return {
      id: ep.id,
      title: ep.title,
      progressPct: score,
      status: score >= 70 ? 'Leading Path' : score >= 35 ? 'Viable' : 'Early Charter',
    };
  });
}

export function serializeFrontierState(state: FrontierCampaignState): string {
  return JSON.stringify(state);
}

export function deserializeFrontierState(raw: string): FrontierCampaignState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<FrontierCampaignState>;
    if (
      parsed?.schemaVersion !== 1 ||
      parsed.campaignId !== 'beyond-the-frontier' ||
      !Array.isArray(parsed.party) ||
      parsed.party.length === 0
    ) {
      return null;
    }
    return {
      ...(parsed as FrontierCampaignState),
      solvedMysteryIds: Array.isArray(parsed.solvedMysteryIds) ? parsed.solvedMysteryIds : [],
      failedMysteryAttempts: parsed.failedMysteryAttempts ?? {},
    };
  } catch {
    return null;
  }
}
