/**
 * Pure spatial geometry and graph helpers for the three standalone side-campaign visual layers.
 * Contains zero React/DOM dependencies so every layout and pathfinding invariant can be unit-tested directly.
 */

export interface Point2D {
  x: number;
  y: number;
}

/* ========================================================================== */
/* 1. Beyond the Frontier — Regional Territory Map & Fort Wayfarer Blueprint  */
/* ========================================================================== */

export interface FrontierRegionZone {
  id: string;
  name: string;
  center: Point2D;
  polygon: string;
  biomeLabel: string;
  fill: string;
  stroke: string;
}

export const FRONTIER_MAP_VIEWBOX = { width: 1000, height: 560 } as const;

export const FRONTIER_REGION_ZONES: readonly FrontierRegionZone[] = [
  {
    id: 'greenveil',
    name: 'Greenveil Forest',
    center: { x: 180, y: 155 },
    polygon: '40,65 305,48 335,215 245,258 55,240',
    biomeLabel: 'Timberland & Sylvan Ruins',
    fill: 'rgba(52, 128, 86, 0.16)',
    stroke: '#4DA674',
  },
  {
    id: 'frostspine',
    name: 'Frostspine Mountains',
    center: { x: 500, y: 98 },
    polygon: '318,42 665,36 690,158 555,182 342,175',
    biomeLabel: 'Alpine Passes & Clan Holds',
    fill: 'rgba(125, 162, 206, 0.16)',
    stroke: '#7FA6D6',
  },
  {
    id: 'shattered-wastes',
    name: 'Shattered Wastes',
    center: { x: 830, y: 125 },
    polygon: '680,44 960,55 955,222 715,212 695,155',
    biomeLabel: 'Starfall Badlands',
    fill: 'rgba(186, 98, 92, 0.16)',
    stroke: '#C96D67',
  },
  {
    id: 'goldenfields',
    name: 'Goldenfields',
    center: { x: 205, y: 345 },
    polygon: '58,255 345,260 365,425 220,442 68,408',
    biomeLabel: 'Ashwater Valley & Fort Wayfarer',
    fill: 'rgba(212, 162, 76, 0.18)',
    stroke: '#D4A24C',
  },
  {
    id: 'ironridge',
    name: 'Ironridge',
    center: { x: 515, y: 278 },
    polygon: '355,192 685,185 692,350 375,358',
    biomeLabel: 'Quarry Highlands & Deep Shafts',
    fill: 'rgba(156, 163, 175, 0.16)',
    stroke: '#9CA3AF',
  },
  {
    id: 'empire-ruins',
    name: 'Old Empire Ruins',
    center: { x: 835, y: 315 },
    polygon: '708,225 958,238 948,415 712,395',
    biomeLabel: 'Sunken Aqueducts & Vaults',
    fill: 'rgba(167, 139, 250, 0.15)',
    stroke: '#A78BFA',
  },
  {
    id: 'southern-reach',
    name: 'Southern Reach',
    center: { x: 355, y: 482 },
    polygon: '110,435 375,432 545,442 528,536 145,534',
    biomeLabel: 'River Trade & Border Forts',
    fill: 'rgba(98, 195, 142, 0.14)',
    stroke: '#62C38E',
  },
  {
    id: 'blackwater',
    name: 'Blackwater Fen',
    center: { x: 725, y: 472 },
    polygon: '558,395 920,422 895,536 548,534',
    biomeLabel: 'Flooded Mire & Drowned Court',
    fill: 'rgba(78, 152, 168, 0.16)',
    stroke: '#58A8BA',
  },
];

export interface FrontierSiteInput {
  id: string;
  regionId: string;
  kind?: string;
}

/**
 * Computes non-overlapping deterministic map coordinates for every frontier site inside its home region.
 */
export function computeFrontierSitePositions<T extends FrontierSiteInput>(
  sites: readonly T[]
): Record<string, Point2D> {
  const zoneMap = new Map(FRONTIER_REGION_ZONES.map((z) => [z.id, z]));
  const grouped = new Map<string, T[]>();
  for (const site of sites) {
    const arr = grouped.get(site.regionId) ?? [];
    arr.push(site);
    grouped.set(site.regionId, arr);
  }

  const out: Record<string, Point2D> = {};
  for (const [regionId, regionSites] of grouped.entries()) {
    const zone = zoneMap.get(regionId);
    const cx = zone?.center.x ?? 500;
    const cy = zone?.center.y ?? 280;
    const count = regionSites.length;

    regionSites.forEach((site, idx) => {
      if (site.id === 'fort-wayfarer') {
        out[site.id] = { x: cx, y: cy };
        return;
      }
      const cols = Math.ceil(Math.sqrt(count * 1.45));
      const rows = Math.ceil(count / cols);
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const spreadX = regionId === 'southern-reach' || regionId === 'blackwater' ? 275 : 210;
      const spreadY = regionId === 'southern-reach' || regionId === 'blackwater' ? 68 : 112;
      const nx = cols === 1 ? 0 : col / (cols - 1) - 0.5;
      const ny = rows === 1 ? 0 : row / (rows - 1) - 0.5;
      // Subtle deterministic stagger so road lines separate visually
      const jitterX = ((idx * 17) % 11) - 5;
      const jitterY = ((idx * 13) % 9) - 4;
      out[site.id] = {
        x: Math.round(cx + nx * spreadX + jitterX),
        y: Math.round(cy + ny * spreadY + jitterY),
      };
    });
  }
  return out;
}

export interface WayfarerDistrictPlot {
  familyId: string;
  label: string;
  ward: 'Citadel Ward' | 'Market Quarter' | 'Ashwater Wharf' | 'Outer Palisade';
  x: number;
  y: number;
  w: number;
  h: number;
  produces: string;
}

export const WAYFARER_BLUEPRINT_VIEWBOX = { width: 920, height: 420 } as const;

export const WAYFARER_DISTRICT_PLOTS: readonly WayfarerDistrictPlot[] = [
  // Citadel Ward (top-left)
  { familyId: 'administration', label: 'Council Hall', ward: 'Citadel Ward', x: 48, y: 66, w: 176, h: 64, produces: '+2 Influence / wk' },
  { familyId: 'military', label: 'Garrison Keep', ward: 'Citadel Ward', x: 238, y: 66, w: 176, h: 64, produces: '+2 Security / wk' },
  { familyId: 'intelligence', label: 'Scout Tower', ward: 'Citadel Ward', x: 48, y: 142, w: 176, h: 64, produces: '+1 Survey Reach' },
  { familyId: 'defenses', label: 'Palisade & Gate', ward: 'Citadel Ward', x: 238, y: 142, w: 176, h: 64, produces: '+2 Siege Buffer' },
  // Market Quarter (top-right)
  { familyId: 'commerce', label: 'Exchange Hall', ward: 'Market Quarter', x: 506, y: 66, w: 176, h: 64, produces: '+3 Treasury / wk' },
  { familyId: 'housing', label: 'Homestead Row', ward: 'Market Quarter', x: 696, y: 66, w: 176, h: 64, produces: '+1 Crew Capacity' },
  { familyId: 'hospitality', label: 'Wayfarer Inn', ward: 'Market Quarter', x: 506, y: 142, w: 176, h: 64, produces: '+2 Morale / wk' },
  { familyId: 'religion', label: 'Old Deadeye Shrine', ward: 'Market Quarter', x: 696, y: 142, w: 176, h: 64, produces: '+1 Morale & Healing' },
  // Ashwater Wharf (bottom-left)
  { familyId: 'agriculture', label: 'River Granary', ward: 'Ashwater Wharf', x: 48, y: 252, w: 176, h: 64, produces: '+4 Provisions / wk' },
  { familyId: 'logistics', label: 'Caravan Wharf', ward: 'Ashwater Wharf', x: 238, y: 252, w: 176, h: 64, produces: '+1 Trade Route' },
  { familyId: 'construction', label: 'Timber Yard', ward: 'Ashwater Wharf', x: 48, y: 328, w: 176, h: 64, produces: '+3 Materials / wk' },
  { familyId: 'smithing', label: 'Iron Forge', ward: 'Ashwater Wharf', x: 238, y: 328, w: 176, h: 64, produces: 'Gear & Siege Repairs' },
  // Outer Palisade / Arcana Ward (bottom-right)
  { familyId: 'medicine', label: 'Infirmary', ward: 'Outer Palisade', x: 506, y: 252, w: 176, h: 64, produces: 'Faster Recovery' },
  { familyId: 'alchemy', label: 'Alchemist Works', ward: 'Outer Palisade', x: 696, y: 252, w: 176, h: 64, produces: 'Consumable Crafts' },
  { familyId: 'arcane', label: 'Leystone Spire', ward: 'Outer Palisade', x: 506, y: 328, w: 176, h: 64, produces: 'Wards & Scroll Craft' },
  { familyId: 'research', label: 'Archive Observatory', ward: 'Outer Palisade', x: 696, y: 328, w: 176, h: 64, produces: 'Relic Lore & Blueprints' },
];

/* ========================================================================== */
/* 2. Fightin' 'Round the World — Global Circuit Map, Bracket & Rival Radar  */
/* ========================================================================== */

export interface TournamentStopCoord {
  id: string;
  stopNumber: number;
  location: string;
  x: number;
  y: number;
  regionBand: 'Garund' | 'Inner Sea' | 'Avistan' | 'Tian Xia';
}

export const TOURNAMENT_MAP_VIEWBOX = { width: 1000, height: 440 } as const;

export const TOURNAMENT_STOP_COORDS: readonly TournamentStopCoord[] = [
  { id: 'rust-belt-rumble', stopNumber: 1, location: 'Alkenstar', x: 485, y: 332, regionBand: 'Garund' },
  { id: 'free-captains-cup', stopNumber: 2, location: 'The Shackles', x: 210, y: 356, regionBand: 'Garund' },
  { id: 'golden-gauntlet', stopNumber: 3, location: 'Katapesh', x: 560, y: 274, regionBand: 'Garund' },
  { id: 'crowns-challenge', stopNumber: 4, location: 'Taldor', x: 492, y: 188, regionBand: 'Inner Sea' },
  { id: 'trial-of-ancestors', stopNumber: 5, location: 'Realm of the Mammoth Lords', x: 358, y: 84, regionBand: 'Avistan' },
  { id: 'five-winds', stopNumber: 6, location: 'Nex', x: 625, y: 332, regionBand: 'Garund' },
  { id: 'emerald-crucible', stopNumber: 7, location: 'Mwangi Expanse', x: 342, y: 374, regionBand: 'Garund' },
  { id: 'celestial-masters', stopNumber: 8, location: 'Tian Xia', x: 865, y: 215, regionBand: 'Tian Xia' },
  { id: 'dragons-crown', stopNumber: 9, location: 'Mendev', x: 545, y: 92, regionBand: 'Avistan' },
  { id: 'world-grand-championship', stopNumber: 10, location: 'Absalom', x: 398, y: 236, regionBand: 'Inner Sea' },
];

export interface RivalRadarProfile {
  rivalId: string;
  offense: number;
  defense: number;
  mobility: number;
  control: number;
  spectacle: number;
}

export const RIVAL_RADAR_PROFILES: Record<string, RivalRadarProfile> = {
  'iron-wall': { rivalId: 'iron-wall', offense: 68, defense: 96, mobility: 42, control: 78, spectacle: 58 },
  'scrapyard-saints': { rivalId: 'scrapyard-saints', offense: 74, defense: 56, mobility: 78, control: 72, spectacle: 84 },
  'red-tide': { rivalId: 'red-tide', offense: 94, defense: 54, mobility: 82, control: 48, spectacle: 88 },
  'long-hunt': { rivalId: 'long-hunt', offense: 80, defense: 60, mobility: 92, control: 76, spectacle: 64 },
  'gilded-corsairs': { rivalId: 'gilded-corsairs', offense: 78, defense: 58, mobility: 88, control: 68, spectacle: 94 },
  'arcane-assembly': { rivalId: 'arcane-assembly', offense: 86, defense: 52, mobility: 62, control: 96, spectacle: 82 },
  'dawn-company': { rivalId: 'dawn-company', offense: 74, defense: 86, mobility: 66, control: 74, spectacle: 86 },
  'unseen-hand': { rivalId: 'unseen-hand', offense: 84, defense: 50, mobility: 94, control: 88, spectacle: 62 },
  'clockwork-collective': { rivalId: 'clockwork-collective', offense: 76, defense: 88, mobility: 56, control: 90, spectacle: 72 },
  cataclysm: { rivalId: 'cataclysm', offense: 98, defense: 64, mobility: 70, control: 66, spectacle: 96 },
  'fourfold-path': { rivalId: 'fourfold-path', offense: 82, defense: 82, mobility: 90, control: 86, spectacle: 80 },
  sovereigns: { rivalId: 'sovereigns', offense: 92, defense: 92, mobility: 84, control: 92, spectacle: 94 },
};

export function buildRadarPolygonPoints(
  profile: Omit<RivalRadarProfile, 'rivalId'>,
  cx: number,
  cy: number,
  radius: number
): string {
  const values = [profile.offense, profile.defense, profile.mobility, profile.control, profile.spectacle];
  return values
    .map((val, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      const r = (Math.max(0, Math.min(100, val)) / 100) * radius;
      return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
    })
    .join(' ');
}

export interface SeasonTrajectorySeries {
  id: string;
  name: string;
  color: string;
  points: number[];
  hype: number[];
  purseGp: number[];
}

export const SEASON_TRAJECTORY_SERIES: readonly SeasonTrajectorySeries[] = [
  {
    id: 'player-squad',
    name: 'Your Squad (Projected)',
    color: '#E5B85C',
    points: [12, 26, 42, 58, 76, 94, 114, 136, 158, 185],
    hype: [22, 38, 52, 64, 74, 82, 88, 92, 96, 100],
    purseGp: [180, 520, 1250, 2600, 4900, 8600, 14200, 22500, 34000, 52000],
  },
  {
    id: 'sovereigns',
    name: 'The Sovereigns',
    color: '#60A5FA',
    points: [16, 32, 48, 66, 84, 104, 124, 144, 166, 180],
    hype: [70, 74, 76, 80, 82, 85, 88, 90, 94, 96],
    purseGp: [260, 700, 1600, 3200, 5800, 9600, 15800, 24000, 36000, 49500],
  },
  {
    id: 'red-tide',
    name: 'The Red Tide',
    color: '#F87171',
    points: [14, 24, 38, 50, 68, 82, 98, 118, 138, 152],
    hype: [42, 50, 58, 66, 72, 76, 80, 84, 88, 90],
    purseGp: [200, 480, 1100, 2200, 4300, 7400, 12100, 19000, 29000, 41000],
  },
  {
    id: 'arcane-assembly',
    name: 'The Arcane Assembly',
    color: '#A78BFA',
    points: [10, 22, 40, 56, 70, 90, 108, 126, 142, 160],
    hype: [34, 42, 56, 62, 68, 78, 82, 86, 88, 92],
    purseGp: [150, 420, 1180, 2450, 4500, 8200, 13400, 20500, 30500, 44500],
  },
];

/* ========================================================================== */
/* 3. The World Beneath — 3-Stratum Vertical Cross-Section & BFS Tether       */
/* ========================================================================== */

export type DarklandsStratum = 'Nar-Voth' | 'Sekamina' | 'Orv';

export interface DarklandsStratumBand {
  id: DarklandsStratum;
  label: string;
  depthLabel: string;
  levelLabel: string;
  yStart: number;
  height: number;
  fill: string;
  accent: string;
}

export const WORLD_BENEATH_VIEWBOX = { width: 1080, height: 700 } as const;

export const WORLD_BENEATH_STRATA_BANDS: readonly DarklandsStratumBand[] = [
  {
    id: 'Nar-Voth',
    label: 'Nar-Voth',
    depthLabel: '0.2 – 2 mi depth',
    levelLabel: 'Levels 1–7 · 7 Floors',
    yStart: 62,
    height: 184,
    fill: 'rgba(212, 162, 76, 0.08)',
    accent: '#D4A24C',
  },
  {
    id: 'Sekamina',
    label: 'Sekamina',
    depthLabel: '2 – 8 mi depth',
    levelLabel: 'Levels 4–14 · 7 Floors',
    yStart: 256,
    height: 194,
    fill: 'rgba(82, 194, 142, 0.08)',
    accent: '#52C28E',
  },
  {
    id: 'Orv',
    label: 'Orv Vaults',
    depthLabel: '8+ mi depth',
    levelLabel: 'Levels 11–20 · 8 Floors',
    yStart: 460,
    height: 230,
    fill: 'rgba(167, 139, 250, 0.09)',
    accent: '#A78BFA',
  },
];

export const WORLD_BENEATH_NODE_COORDS: Record<string, Point2D> = {
  // Nar-Voth (7 floors: y 98 - 208)
  gateworks: { x: 540, y: 98 },
  'slag-quarries': { x: 245, y: 148 },
  waterways: { x: 475, y: 148 },
  rootworks: { x: 785, y: 148 },
  ossuary: { x: 195, y: 208 },
  'drowned-halls': { x: 475, y: 208 },
  'sunken-belfry': { x: 745, y: 208 },
  // Sekamina (7 floors: y 306 - 398)
  sporewild: { x: 190, y: 306 },
  'under-veyr': { x: 435, y: 306 },
  'iron-roads': { x: 685, y: 306 },
  'glass-wastes': { x: 930, y: 306 },
  'caligni-warrens': { x: 255, y: 398 },
  'inverted-keep': { x: 540, y: 398 },
  'lodestone-chasm': { x: 825, y: 398 },
  // Orv (8 floors: y 508 - 654)
  'memory-vault': { x: 200, y: 508 },
  blackwater: { x: 445, y: 508 },
  engineworks: { x: 695, y: 508 },
  'alghollthu-trench': { x: 940, y: 508 },
  'hollow-sun': { x: 280, y: 582 },
  'crown-of-seals': { x: 540, y: 582 },
  'roots-of-night': { x: 800, y: 582 },
  heart: { x: 540, y: 654 },
};

export interface DarklandsConnection {
  id: string;
  from: string;
  to: string;
}

export interface DarklandsRouteResult {
  path: string[];
  hops: number;
  usedShortcutIds: string[];
  estimatedLightCost: number;
  estimatedRationCost: number;
}

/**
 * Computes shortest descent path from Gateworks (Surface Entry) to any Darklands region,
 * respecting currently unlocked shortcuts.
 */
export function findShortestDarklandsRoute(
  targetRegionId: string,
  unlockedShortcutIds: ReadonlySet<string>,
  ordinaryConnections: readonly DarklandsConnection[],
  shortcuts: readonly DarklandsConnection[],
  startRegionId = 'gateworks'
): DarklandsRouteResult {
  if (targetRegionId === startRegionId) {
    return {
      path: [startRegionId],
      hops: 0,
      usedShortcutIds: [],
      estimatedLightCost: 1,
      estimatedRationCost: 1,
    };
  }

  const adjacency = new Map<string, Array<{ to: string; shortcutId?: string }>>();
  const addEdge = (a: string, b: string, shortcutId?: string) => {
    const listA = adjacency.get(a) ?? [];
    listA.push({ to: b, shortcutId });
    adjacency.set(a, listA);
    const listB = adjacency.get(b) ?? [];
    listB.push({ to: a, shortcutId });
    adjacency.set(b, listB);
  };

  for (const conn of ordinaryConnections) {
    addEdge(conn.from, conn.to);
  }
  for (const sc of shortcuts) {
    if (unlockedShortcutIds.has(sc.id)) {
      addEdge(sc.from, sc.to, sc.id);
    }
  }

  const visited = new Set<string>([startRegionId]);
  const parent = new Map<string, { prev: string; shortcutId?: string }>();
  const queue: string[] = [startRegionId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === targetRegionId) break;
    for (const edge of adjacency.get(current) ?? []) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        parent.set(edge.to, { prev: current, shortcutId: edge.shortcutId });
        queue.push(edge.to);
      }
    }
  }

  if (!visited.has(targetRegionId)) {
    return {
      path: [],
      hops: Infinity,
      usedShortcutIds: [],
      estimatedLightCost: 0,
      estimatedRationCost: 0,
    };
  }

  const path: string[] = [];
  const usedShortcutIds: string[] = [];
  let cursor: string | undefined = targetRegionId;
  while (cursor) {
    path.push(cursor);
    const step = parent.get(cursor);
    if (step?.shortcutId) usedShortcutIds.push(step.shortcutId);
    cursor = step?.prev;
  }
  path.reverse();
  usedShortcutIds.reverse();
  const hops = Math.max(0, path.length - 1);

  return {
    path,
    hops,
    usedShortcutIds,
    // Round-trip expedition tether estimate: 1 light & 1 ration per hop + 1 delve reserve
    estimatedLightCost: hops + 1,
    estimatedRationCost: Math.max(1, hops),
  };
}
