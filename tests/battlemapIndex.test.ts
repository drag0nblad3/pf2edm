// @ts-expect-error Bun supplies this module at run time.
import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_BATTLEMAP_ENTRIES,
  BATTLEMAP_INDEX,
  searchBattlemaps,
} from '../src/data/battlemapIndexMetadata';
import {
  resolveBattlemapUrl,
  resolvePublicBattlemapUrl,
} from '../src/data/battlemapIndexAssets';
import { registerBuiltInAdventurePaths } from '../src/data/campaigns/registerBuiltInAdventurePaths';
import { ALL_SUNBOUGH_CAMPAIGN_MAPS } from '../src/data/campaigns/sunbough/maps';
import { mapLibrary } from '../src/lib/liveDm/campaign';
import { placeFoes } from '../src/lib/rules/combat/spawnPlacement';
import { REDRAWN_BATTLE_MAP_IDS } from '../src/data/redrawnBattleMapTerrain';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
/** City and regional overviews: pictures to look at, not maps to fight on. */
const OVERVIEW_IMAGES = new Set([
  '01_academy_island_campus_overview_3df8df9c.webp',
  '10_canal_city_overview_7852b1a8.webp',
  'b3_01_drowned_reaches_overview.webp',
  'b3_16_julara_town_overview.webp',
  'b4_01_mzala_city_overview.webp',
  'b4_04_shrine_of_the_eclipse_cross_section.webp',
  'b4_13_osibura_city_overview.webp',
  'map_absalom_districts_hub_1796066073036.webp',
]);
/** Caves, catwalks and islets too tight for the biggest creatures: the widest safe, level space in squares. */
const WIDEST_SPACE: Record<string, number> = {
  'world-beneath-sekamina-crossing': 3,
  'world-beneath-lodestone-chasm': 3,
  'world-beneath-alghollthu-trench': 3,
  'world-beneath-engineworks': 2,
  'world-beneath-blackwater-sea': 3,
};
const KEBAB_CASE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

describe('Unified Battlemap Index', () => {
  test('every BATTLEMAP_INDEX entry has unique kebab-case id, non-empty metadata, and valid grid dimensions', () => {
    const entries = Object.entries(BATTLEMAP_INDEX);
    expect(entries.length).toBeGreaterThanOrEqual(260);
    expect(entries.length).toBe(ALL_BATTLEMAP_ENTRIES.length);

    const seenIds = new Set<string>();
    for (const [key, entry] of entries) {
      expect(key).toBe(entry.id);
      expect(KEBAB_CASE_RE.test(entry.id)).toBe(true);
      expect(seenIds.has(entry.id)).toBe(false);
      seenIds.add(entry.id);

      expect(entry.title.trim().length).toBeGreaterThan(0);
      expect(entry.shortLabel.trim().length).toBeGreaterThan(0);
      expect(entry.description.trim().length).toBeGreaterThan(0);
      expect(entry.features.length).toBeGreaterThan(0);
      for (const f of entry.features) {
        expect(f.trim().length).toBeGreaterThan(0);
      }
      expect(entry.tags.length).toBeGreaterThan(0);
      for (const t of entry.tags) {
        expect(t.trim().length).toBeGreaterThan(0);
      }

      expect(Number.isInteger(entry.gridCols) && entry.gridCols > 0).toBe(true);
      expect(Number.isInteger(entry.gridRows) && entry.gridRows > 0).toBe(true);
      expect(entry.scaleFeet).toBeGreaterThan(0);
    }
  });

  test('every assetPath resolves to an existing file on disk', () => {
    const missing: string[] = [];
    for (const entry of ALL_BATTLEMAP_ENTRIES) {
      const absPath = path.join(REPO_ROOT, entry.assetPath);
      if (!fs.existsSync(absPath)) {
        missing.push(`${entry.id} -> ${entry.assetPath}`);
      }
    }
    expect(missing).toEqual([]);
  });

  test('every tactical map image on disk is indexed, and the overview pictures are not', () => {
    const indexedPaths = new Set(ALL_BATTLEMAP_ENTRIES.map((e) => e.assetPath));

    const srcImagesDir = path.join(REPO_ROOT, 'src/assets/images');
    const srcBattlemaps = fs
      .readdirSync(srcImagesDir)
      .filter((f) => f.includes('battlemap') || f.startsWith('map_'))
      .map((f) => `src/assets/images/${f}`);

    const aistudioDir = path.join(REPO_ROOT, 'public/assets/aistudio');
    const publicBattlemaps = fs
      .readdirSync(aistudioDir)
      .filter((f) => f.includes('map') || /^(?:staple\d*|\d{2}|b\d+_\d{2})_.*\.(?:webp|jpe?g|png)$/.test(f))
      .map((f) => `public/assets/aistudio/${f}`);

    const isOverview = (p: string) => OVERVIEW_IMAGES.has(path.basename(p));
    const onDisk = [...srcBattlemaps, ...publicBattlemaps];
    expect(onDisk.filter(isOverview).length).toBe(OVERVIEW_IMAGES.size);
    expect(ALL_BATTLEMAP_ENTRIES.filter((e) => isOverview(e.assetPath))).toEqual([]);
    const missingSrc = srcBattlemaps.filter((p) => !indexedPaths.has(p) && !isOverview(p));
    const missingPublic = publicBattlemaps.filter((p) => !indexedPaths.has(p) && !isOverview(p));

    expect(missingSrc).toEqual([]);
    expect(missingPublic).toEqual([]);
  });

  test('public/ URLs are prefixed with BASE_URL and every entry resolves to a URL', () => {
    const publicEntries = ALL_BATTLEMAP_ENTRIES.filter((e) => e.assetPath.startsWith('public/'));
    expect(publicEntries.length).toBeGreaterThan(0);

    for (const entry of publicEntries) {
      const defaultUrl = resolveBattlemapUrl(entry.id);
      expect(defaultUrl).toBeDefined();
      expect(defaultUrl!.startsWith('/assets/aistudio/')).toBe(true);

      const ghPagesUrl = resolveBattlemapUrl(entry.id, '/pf2edm/');
      expect(ghPagesUrl).toBe(`/pf2edm/${entry.assetPath.replace(/^public\//, '')}`);

      const normalizedNoSlash = resolvePublicBattlemapUrl(entry.assetPath, '/pf2edm');
      expect(normalizedNoSlash).toBe(ghPagesUrl);
    }

    for (const entry of ALL_BATTLEMAP_ENTRIES) {
      const url = resolveBattlemapUrl(entry.id);
      expect(typeof url).toBe('string');
      expect(url!.length).toBeGreaterThan(0);
    }

    expect(resolveBattlemapUrl('nonexistent-map-id')).toBeUndefined();
  });

  test('searchBattlemaps matches across id, title, description, biome, features, and tags with filters', () => {
    const tavernHits = searchBattlemaps(['tavern']);
    expect(tavernHits.some((e) => e.id === 'tavern-commonroom')).toBe(true);

    const cryptIndoor = searchBattlemaps([], { biome: 'crypt', setting: 'indoor' });
    expect(cryptIndoor.length).toBeGreaterThan(0);
    for (const e of cryptIndoor) {
      expect(e.biome).toBe('crypt');
      expect(e.setting).toBe('indoor');
    }

    const ashesBridge = searchBattlemaps(['bridge', 'gorge'], { source: 'ashes' });
    expect(ashesBridge.map((e) => e.id)).toContain('ashes-map-broken-bridge-vigil');
  });

  test('searchBattlemaps finds the specialty staples and the Sunbough maps', () => {
    for (const [term, id] of [
      ['feywild', 'staple3-feywild-twilight-glade'],
      ['shadow-plane', 'staple3-shadow-plane-ruins'],
      ['underwater', 'staple3-underwater-coral-wreck'],
      ['plains', 'staple3-open-plains-road'],
      ['tavern', 'staple3-multiroom-tavern-inn'],
      ['magic-shop', 'staple3-arcane-curio-shop'],
      ['dragon', 'staple3-dragon-hoard-cavern'],
      ['spider', 'staple3-spider-webbed-cavern'],
    ]) expect(searchBattlemaps([term]).map((e) => e.id)).toContain(id);
    expect(searchBattlemaps([], { source: 'sunbough' }).length).toBe(72);
    expect(searchBattlemaps(['tavern'], { source: 'sunbough' }).map((e) => e.id)).toContain('sunbough-map-b3-julara-alehouse');
  });

  test('Sunbough entries agree with the campaign about file, grid and fights', () => {
    registerBuiltInAdventurePaths();
    const lib = mapLibrary();
    for (const entry of searchBattlemaps([], { source: 'sunbough' })) {
      const spec = ALL_SUNBOUGH_CAMPAIGN_MAPS.find((m) => `sunbough-map-${m.id}` === entry.id)!;
      expect(spec).toBeDefined();
      expect(path.basename(spec.url)).toBe(path.basename(entry.assetPath));
      expect([entry.gridCols, entry.gridRows]).toEqual([spec.gridWidth, spec.gridHeight]);
      for (const fight of entry.linkedEncounterIds ?? []) {
        expect(path.basename(lib.get(fight)!.backgroundMapUrl!)).toBe(path.basename(entry.assetPath));
      }
    }
  });

  test('redrawn maps start everyone on safe ground they can walk from', () => {
    registerBuiltInAdventurePaths();
    const lib = mapLibrary();
    for (const id of REDRAWN_BATTLE_MAP_IDS) {
      const entry = BATTLEMAP_INDEX[id], map = lib.get(id)!;
      expect(map.terrainTiles.length).toBe(entry.gridCols * entry.gridRows);
      const tiles = new Map(map.terrainTiles.map((t) => [`${t.x},${t.y}`, t]));
      const walkable = (x: number, y: number) => {
        const t = tiles.get(`${x},${y}`);
        return Boolean(t && t.terrain !== 'wall' && t.terrain !== 'hazard' && (t.elevationFt ?? 0) >= 0);
      };
      const reached = new Set<string>(), queue = [map.pcSpawns[0]];
      while (queue.length) {
        const { x, y } = queue.pop()!;
        if (reached.has(`${x},${y}`) || !walkable(x, y)) continue;
        reached.add(`${x},${y}`);
        queue.push({ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 });
      }
      for (const { x, y } of [...map.pcSpawns, ...map.enemies.map((e) => ({ x: e.spawnX, y: e.spawnY }))]) {
        expect(`${id} ${x},${y} ${reached.has(`${x},${y}`)}`).toBe(`${id} ${x},${y} true`);
      }
    }
  });

  test('every indexed map has its ground read from the picture, and Sunbough fights start clear of walls and drops', () => {
    registerBuiltInAdventurePaths();
    const lib = mapLibrary(), bad: string[] = [];
    for (const { id } of ALL_BATTLEMAP_ENTRIES) if (!lib.get(id)!.terrainTiles.length) bad.push(`${id} has no terrain`);
    for (const { id, linkedEncounterIds } of searchBattlemaps([], { source: 'sunbough' })) {
      if (!/^sunbough-map-b[345]-/.test(id)) continue;
      for (const key of [id, ...(linkedEncounterIds ?? [])]) {
        const map = lib.get(key)!, tiles = new Map(map.terrainTiles.map((t) => [`${t.x},${t.y}`, t]));
        if (tiles.size !== map.gridWidth * map.gridHeight) bad.push(`${key} paints ${tiles.size} squares`);
        for (const { x, y } of [...map.pcSpawns, ...map.enemies.map((e) => ({ x: e.spawnX, y: e.spawnY }))]) {
          const tile = tiles.get(`${x},${y}`);
          if (!tile || tile.terrain === 'wall' || tile.terrain === 'hazard' || (tile.elevationFt ?? 0) < 0) bad.push(`${key} starts someone at ${x},${y}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  test('the game finds safe starting squares on every map for large teams and creatures of any size', () => {
    registerBuiltInAdventurePaths();
    const lib = mapLibrary(), widths: Record<string, number> = { Tiny: 1, Medium: 1, Large: 2, Huge: 3, Gargantuan: 4 };
    const teams = [Array<string>(12).fill('Medium'), ['Medium', 'Large', 'Large', 'Huge', 'Gargantuan', 'Tiny', 'Medium', 'Medium']];
    const bad: string[] = [];
    for (const { id } of ALL_BATTLEMAP_ENTRIES) {
      const map = lib.get(id)!, tiles = new Map(map.terrainTiles.map((t) => [`${t.x},${t.y}`, t]));
      const underwater = tiles.get(`${map.pcSpawns[0].x},${map.pcSpawns[0].y}`)?.terrain === 'water';
      for (const full of teams) {
        const team = full.filter((size) => widths[size] <= (WIDEST_SPACE[id] ?? 4));
        const taken = new Set(map.pcSpawns.map((p) => `${p.x},${p.y}`));
        placeFoes(team.map((size) => ({ size })), map).forEach((spot, i) => {
          const heights = new Set<number>(), width = widths[team[i]];
          for (let x = spot.spawnX; x < spot.spawnX + width; x++) for (let y = spot.spawnY; y < spot.spawnY + width; y++) {
            const key = `${x},${y}`, tile = tiles.get(key);
            heights.add(tile?.elevationFt ?? 0);
            if (x < 0 || y < 0 || x >= map.gridWidth || y >= map.gridHeight || taken.has(key) || tile?.terrain === 'wall' || tile?.terrain === 'hazard'
              || (tile?.terrain === 'water' && !tile.shallowWater && !underwater)) bad.push(`${id}: ${team[i]} at ${key}`);
            taken.add(key);
          }
          if (heights.size > 1) bad.push(`${id}: ${team[i]} across a ledge`);
        });
      }
    }
    expect(bad).toEqual([]);
  });

  test('Live DM mapLibrary() includes all BATTLEMAP_INDEX entries with authored templates or standalone spawns', () => {
    registerBuiltInAdventurePaths();
    const lib = mapLibrary();

    // Linked encounter merges authored terrain/spawns
    const signalCliff = lib.get('signal-cliff');
    const authoredPicket = lib.get('enc-s5-cove-picket');
    expect(signalCliff).toBeDefined();
    expect(authoredPicket).toBeDefined();
    expect(signalCliff!.terrainTiles.length).toBe(authoredPicket!.terrainTiles.length);
    expect(signalCliff!.pcSpawns.length).toBeGreaterThan(0);

    // Standalone maps get sensible in-bounds default spawns
    for (const standaloneId of ['tavern-commonroom', 'frontier-fort-gate', 'bells-map-torii-courtyard']) {
      const map = lib.get(standaloneId);
      expect(map).toBeDefined();
      expect(map!.backgroundMapUrl).toBeTruthy();
      expect(map!.pcSpawns.length).toBeGreaterThanOrEqual(4);
      expect(map!.enemies.length).toBeGreaterThanOrEqual(4);
      for (const s of map!.pcSpawns) {
        expect(s.x).toBeGreaterThanOrEqual(0);
        expect(s.x).toBeLessThan(map!.gridWidth);
        expect(s.y).toBeGreaterThanOrEqual(0);
        expect(s.y).toBeLessThan(map!.gridHeight);
      }
      for (const e of map!.enemies) {
        expect(e.spawnX).toBeGreaterThanOrEqual(0);
        expect(e.spawnX).toBeLessThan(map!.gridWidth);
        expect(e.spawnY).toBeGreaterThanOrEqual(0);
        expect(e.spawnY).toBeLessThan(map!.gridHeight);
      }
    }

    const staples = searchBattlemaps([], { source: 'staple' });
    expect(staples.length).toBe(32);
    for (const entry of staples) {
      const map = lib.get(entry.id)!;
      expect(map.terrainTiles.length).toBe(entry.gridCols * entry.gridRows);
      expect(map.ambientLight).toBe(entry.lighting);
      expect(map.backgroundMapUrl).toBe(resolveBattlemapUrl(entry.id));
    }

    // Every indexed battlemap is present in mapLibrary()
    for (const entry of ALL_BATTLEMAP_ENTRIES) {
      expect(lib.has(entry.id)).toBe(true);
    }
  });
});
