/**
 * The World Beneath — Playable Delve Loop, Supply Tether, Live Wayfinder Recon
 * (feeding the Dynamic Difficulty Forecaster), and Real PF2e Encounter Compiler
 * across all 22 Darklands chambers and 12 Stratum Battle Maps.
 * Strictly isolated from main Starstone campaign files.
 */
import topologyRaw from '../../data/campaigns/the-world-beneath/topology.plan.json';
import { WORLD_BENEATH_BATTLE_MAPS, type SideCampaignBattleMapEntry } from '../../data/sideCampaignBattleMaps';
import type { CharacterSheet, CombatEncounterData, EnemyStatblock, GridTile } from '../../types/pf2e';
import { instantiateCreature, searchCreatures } from '../bestiary';
import { buildDefaultTournamentParty, scalePartyForCircuitLevel } from './tournament/tournamentCareerStore';

export const WORLD_BENEATH_STORAGE_KEY = 'pf2edm.worldbeneath.sandbox.v1';

export interface WorldBeneathDelveState {
  readonly schemaVersion: 1;
  readonly campaignId: 'the-world-beneath';
  readonly expeditionName: string;
  readonly currentRegionId: string;
  readonly partyLevel: number;
  readonly xpTowardNextLevel: number;
  readonly party: CharacterSheet[];
  readonly lanternOil: number;
  readonly rations: number;
  readonly scoutedRegionIds: readonly string[];
  readonly clearedEncounterIds: readonly string[];
  readonly recentLog: readonly string[];
  readonly updatedAtIso: string;
}

const REGION_TO_WB_MAP_ID: Readonly<Record<string, string>> = {
  gateworks: 'world-beneath-gateworks',
  'three-cisterns': 'world-beneath-gateworks',
  'iron-roads': 'world-beneath-gateworks',
  'slag-quarries': 'world-beneath-slag-belfry',
  'sunken-belfry': 'world-beneath-slag-belfry',
  ossuary: 'world-beneath-ossuary',
  'drowned-halls': 'world-beneath-ossuary',
  'under-veyr': 'world-beneath-sekamina-crossing',
  'caligni-warrens': 'world-beneath-sekamina-crossing',
  sporewild: 'world-beneath-sporewild',
  'roots-of-night': 'world-beneath-sporewild',
  'inverted-keep': 'world-beneath-inverted-keep',
  'glass-wastes': 'world-beneath-inverted-keep',
  'lodestone-chasm': 'world-beneath-lodestone-chasm',
  engineworks: 'world-beneath-engineworks',
  'memory-vault': 'world-beneath-engineworks',
  blackwater: 'world-beneath-blackwater-sea',
  'alghollthu-trench': 'world-beneath-alghollthu-trench',
  'hollow-sun': 'world-beneath-hollow-sun',
  'corona-spires': 'world-beneath-hollow-sun',
  heart: 'world-beneath-heart-sanctum',
};

const STRATUM_TRAITS: Readonly<Record<string, readonly string[]>> = {
  'Nar-Voth': ['construct', 'undead', 'beast', 'humanoid'],
  Sekamina: ['fungus', 'plant', 'undead', 'aberration', 'construct'],
  Orv: ['aberration', 'elemental', 'fiend', 'construct', 'undead'],
};

export function createWorldBeneathDelveState(expeditionName = 'Five Kings Delve Charter'): WorldBeneathDelveState {
  return {
    schemaVersion: 1,
    campaignId: 'the-world-beneath',
    expeditionName,
    currentRegionId: 'gateworks',
    partyLevel: 1,
    xpTowardNextLevel: 0,
    party: buildDefaultTournamentParty(),
    lanternOil: 14,
    rations: 14,
    scoutedRegionIds: ['gateworks'],
    clearedEncounterIds: [],
    recentLog: [
      'Surface camp anchored above Gateworks. Lantern Oil 14/16 · Rations 14/16.',
    ],
    updatedAtIso: new Date().toISOString(),
  };
}

export function resolveWorldBeneathBattleMap(regionId: string): SideCampaignBattleMapEntry {
  const mapId = REGION_TO_WB_MAP_ID[regionId];
  return WORLD_BENEATH_BATTLE_MAPS.find((m) => m.id === mapId) ?? WORLD_BENEATH_BATTLE_MAPS[0];
}

export function descendToDarklandsChamber(
  state: WorldBeneathDelveState,
  targetRegionId: string,
  lightCost: number,
  rationCost: number,
): { ok: boolean; reason?: string; state: WorldBeneathDelveState } {
  const region = topologyRaw.regions.find((r) => r.id === targetRegionId);
  if (!region) return { ok: false, reason: 'Unknown Darklands chamber.', state };
  const spendLight = Math.max(1, Math.min(4, Math.ceil(lightCost / 2)));
  const spendRations = Math.max(1, Math.min(4, Math.ceil(rationCost / 2)));
  if (state.lanternOil < spendLight || state.rations < spendRations) {
    return {
      ok: false,
      reason: `Low supplies (needs ${spendLight} Light & ${spendRations} Rations). Resupply at Gateworks or a Waystation first.`,
      state,
    };
  }
  return {
    ok: true,
    state: {
      ...state,
      currentRegionId: targetRegionId,
      lanternOil: state.lanternOil - spendLight,
      rations: state.rations - spendRations,
      recentLog: [
        `Descended to ${region.name} (${region.darklandsStratum}) — spent ${spendLight} Light, ${spendRations} Rations.`,
        ...state.recentLog,
      ].slice(0, 16),
      updatedAtIso: new Date().toISOString(),
    },
  };
}

export function resupplyAtWaystation(
  state: WorldBeneathDelveState,
  hasWaystation: boolean,
): { ok: boolean; reason?: string; state: WorldBeneathDelveState } {
  const isGateworks = state.currentRegionId === 'gateworks';
  if (!isGateworks && !hasWaystation) {
    return {
      ok: false,
      reason: 'No Waystation in this chamber — move to a Waystation floor or Gateworks to resupply.',
      state,
    };
  }
  const healedParty = state.party.map((pc) => ({
    ...pc,
    currentHp: pc.maxHp,
    focusPointsCurrent: pc.focusPointsMax ?? pc.focusPointsCurrent,
    shield: pc.shield ? { ...pc.shield, currentHp: pc.shield.maxHp,temporaryPatch:undefined } : pc.shield,
  }));
  return {
    ok: true,
    state: {
      ...state,
      party: healedParty,
      lanternOil: 16,
      rations: 16,
      recentLog: [
        `Resupplied at ${state.currentRegionId.replace(/-/g, ' ')}: Full Lantern Oil (16), Rations (16), and party recovery.`,
        ...state.recentLog,
      ].slice(0, 16),
      updatedAtIso: new Date().toISOString(),
    },
  };
}

/**
 * Live Wayfinder Recon Scan: performs a PF2e Perception/Occultism check vs chamber level DC.
 * On Success/Crit Success, flips Hidden Ambush encounters in the chamber to exact threat ratings!
 */
export function performWayfinderRecon(
  state: WorldBeneathDelveState,
  regionId: string,
  forcedD20?: number,
): { ok: boolean; succeeded: boolean; rollTotal: number; dc: number; state: WorldBeneathDelveState } {
  const region = topologyRaw.regions.find((r) => r.id === regionId);
  if (!region) {
    return { ok: false, succeeded: false, rollTotal: 0, dc: 15, state };
  }
  if (state.scoutedRegionIds.includes(regionId)) {
    return { ok: true, succeeded: true, rollTotal: 20, dc: 14, state };
  }
  const bestScoutMod = Math.max(
    ...state.party.map((pc) => Math.max(pc.perception ?? 0, pc.skills?.occultism?.modifier ?? 0, pc.skills?.survival?.modifier ?? 0)),
  );
  const targetLv = Math.max(1, region.typicalPartyLevels[0]);
  const dc = 13 + targetLv + Math.floor(targetLv / 3);
  const d20 =
    typeof forcedD20 === 'number'
      ? Math.max(1, Math.min(20, Math.round(forcedD20)))
      : Math.floor(Math.random() * 20) + 1;
  const rollTotal = d20 + bestScoutMod + 2; // Wayfinder resonance +2 circumstance bonus
  const succeeded = d20 === 20 || (d20 !== 1 && rollTotal >= dc);

  const nextScouted = succeeded ? [...state.scoutedRegionIds, regionId] : state.scoutedRegionIds;
  const note = succeeded
    ? `Wayfinder Recon (${rollTotal} vs DC ${dc}): Mapped ${region.name}! Hidden ambushes now show exact Threat & XP.`
    : `Wayfinder Recon (${rollTotal} vs DC ${dc}): Echo interference in ${region.name}; try again after advancing or resting (-1 Light).`;

  return {
    ok: true,
    succeeded,
    rollTotal,
    dc,
    state: {
      ...state,
      lanternOil: Math.max(0, state.lanternOil - 1),
      scoutedRegionIds: nextScouted,
      recentLog: [note, ...state.recentLog].slice(0, 16),
      updatedAtIso: new Date().toISOString(),
    },
  };
}

function buildDarklandsGridTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 14; y += 1) {
    for (let x = 0; x < 18; x += 1) {
      const isPillar =
        (x === 6 && y === 4) ||
        (x === 6 && y === 9) ||
        (x === 11 && y === 4) ||
        (x === 11 && y === 9);
      const isRubble = x >= 8 && x <= 9 && y >= 5 && y <= 8;
      tiles.push({
        x,
        y,
        terrain: isPillar ? 'wall' : isRubble ? 'difficult' : 'open',
      });
    }
  }
  return tiles;
}

export function compileWorldBeneathEncounter(
  state: WorldBeneathDelveState,
  opts: {
    encounterId: string;
    encounterName: string;
    regionId: string;
    intendedLevel: number;
    nominalXp: number;
    resolvedMapImageUrl?: string | null;
  },
): { encounter: CombatEncounterData; battleMap: SideCampaignBattleMapEntry } {
  const region = topologyRaw.regions.find((r) => r.id === opts.regionId);
  const stratum = region?.darklandsStratum ?? 'Nar-Voth';
  const traits = STRATUM_TRAITS[stratum] ?? ['undead', 'aberration', 'construct'];
  const battleMap = resolveWorldBeneathBattleMap(opts.regionId);
  const targetLv = Math.max(1, Math.min(20, opts.intendedLevel));
  const foeCount = opts.nominalXp >= 120 ? 4 : 3;

  const pool = searchCreatures({
    minLevel: Math.max(-1, targetLv - 2),
    maxLevel: Math.min(20, targetLv + 1),
  }).filter((c) => c.strikes.length > 0);
  const ranked = [...pool].sort((a, b) => {
    const am = a.traits.some((t) => traits.includes(t)) ? 1 : 0;
    const bm = b.traits.some((t) => traits.includes(t)) ? 1 : 0;
    if (am !== bm) return bm - am;
    return Math.abs(a.level - (targetLv - 1)) - Math.abs(b.level - (targetLv - 1));
  });
  const usable = ranked.length > 0 ? ranked : searchCreatures({ minLevel: -1, maxLevel: 4 }).filter((c) => c.strikes.length > 0);
  const spawns = [
    { x: 13, y: 3 },
    { x: 14, y: 6 },
    { x: 13, y: 10 },
    { x: 11, y: 7 },
  ];
  const enemies: EnemyStatblock[] = [];
  for (let i = 0; i < foeCount; i += 1) {
    const rec = usable[i % usable.length];
    if (!rec) break;
    const sp = spawns[i % spawns.length];
    enemies.push(
      instantiateCreature({
        compendiumId: rec.id,
        id: `wb-foe-${i + 1}-${rec.id.slice(0, 8)}`,
        name: i === 0 && opts.nominalXp >= 120 ? `${rec.name} (Apex)` : undefined,
        spawnX: sp.x,
        spawnY: sp.y,
        tokenColor: i === 0 ? '#A78BFA' : '#991B1B',
      }),
    );
  }

  return {
    battleMap,
    encounter: {
      id: `wb-${opts.encounterId}`,
      title: `${opts.encounterName} — ${region?.name ?? opts.regionId}`,
      description: `${stratum} Delve Encounter (Fixed Lv ${opts.intendedLevel} · ${opts.nominalXp} XP base).`,
      gridWidth: 18,
      gridHeight: 14,
      subtitle: battleMap.subtitle,
      severity: opts.nominalXp >= 120 ? 'Severe' : 'Moderate',
      ambientLight: 'dim',
      terrainTiles: buildDarklandsGridTiles(),
      enemies,
      pcSpawns: [
        { x: 2, y: 4 },
        { x: 2, y: 6 },
        { x: 2, y: 8 },
        { x: 3, y: 10 },
      ],
      xpReward: opts.nominalXp,
      backgroundMapUrl: opts.resolvedMapImageUrl || battleMap.src,
    },
  };
}

export function settleWorldBeneathEncounter(
  state: WorldBeneathDelveState,
  opts: { encounterId: string; encounterName: string; rewardXp: number; victory: boolean },
): WorldBeneathDelveState {
  const alreadyCleared = state.clearedEncounterIds.includes(opts.encounterId);
  const gainedXp = opts.victory && !alreadyCleared ? Math.max(0, opts.rewardXp) : 0;
  let nextXp = state.xpTowardNextLevel + gainedXp;
  let nextLevel = state.partyLevel;
  let nextParty = state.party;
  while (nextXp >= 1000 && nextLevel < 20) {
    nextXp -= 1000;
    nextLevel += 1;
  }
  if (nextLevel !== state.partyLevel) {
    nextParty = scalePartyForCircuitLevel(nextParty, nextLevel);
  }
  const nextCleared =
    opts.victory && !alreadyCleared
      ? [...state.clearedEncounterIds, opts.encounterId]
      : state.clearedEncounterIds;

  const note = opts.victory
    ? `Cleared ${opts.encounterName}${gainedXp > 0 ? ` (+${gainedXp} XP)` : ' (already cleared)'}.`
    : `Retreated from ${opts.encounterName} back along the Darklands tether.`;

  return {
    ...state,
    partyLevel: nextLevel,
    xpTowardNextLevel: nextXp,
    party: nextParty,
    clearedEncounterIds: nextCleared,
    recentLog: [note, ...state.recentLog].slice(0, 16),
    updatedAtIso: new Date().toISOString(),
  };
}

export function serializeWorldBeneathState(state: WorldBeneathDelveState): string {
  return JSON.stringify(state);
}

export function deserializeWorldBeneathState(raw: string): WorldBeneathDelveState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<WorldBeneathDelveState>;
    if (
      parsed?.schemaVersion !== 1 ||
      parsed.campaignId !== 'the-world-beneath' ||
      !Array.isArray(parsed.party) ||
      parsed.party.length === 0
    ) {
      return null;
    }
    return parsed as WorldBeneathDelveState;
  } catch {
    return null;
  }
}
