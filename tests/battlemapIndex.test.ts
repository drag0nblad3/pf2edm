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
import { mapLibrary } from '../src/lib/liveDm/campaign';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const KEBAB_CASE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

describe('Unified Battlemap Index', () => {
  test('every BATTLEMAP_INDEX entry has unique kebab-case id, non-empty metadata, and valid grid dimensions', () => {
    const entries = Object.entries(BATTLEMAP_INDEX);
    expect(entries.length).toBeGreaterThan(100);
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

  test('no battlemap file in src/assets/images/*battlemap* or public/assets/aistudio/*map* / staple*.webp is missing from BATTLEMAP_INDEX', () => {
    const indexedPaths = new Set(ALL_BATTLEMAP_ENTRIES.map((e) => e.assetPath));

    const srcImagesDir = path.join(REPO_ROOT, 'src/assets/images');
    const srcBattlemaps = fs
      .readdirSync(srcImagesDir)
      .filter((f) => f.includes('battlemap'))
      .map((f) => `src/assets/images/${f}`);

    const aistudioDir = path.join(REPO_ROOT, 'public/assets/aistudio');
    const publicBattlemaps = fs
      .readdirSync(aistudioDir)
      .filter((f) => f.includes('map') || /^staple2?_.*\.webp$/.test(f))
      .map((f) => `public/assets/aistudio/${f}`);

    const missingSrc = srcBattlemaps.filter((p) => !indexedPaths.has(p));
    const missingPublic = publicBattlemaps.filter((p) => !indexedPaths.has(p));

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
    expect(staples.length).toBe(24);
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
