import type { GridTile } from '../../../types/pf2e';

/**
 * Act VII · Session 26 Battlemat Terrain Builders
 * Crown of the First Age (Absalom · The First Age Harmonic Nexus · Level 20 Grand Finale)
 *
 * 100% tile coverage across Grand (30×40) and Colossal (36×48) mats.
 */

function openTile(x: number, y: number, elevationFt = 0): GridTile {
  return { x, y, terrain: 'open', elevationFt };
}

/** Fight 1 (30×40 Grand): The Radiant Choir Threshold */
export function buildRadiantChoirGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Golden Azlanti Harmonium Wall' });
      } else if ((x === 3 || x === 4 || x === 25 || x === 26) && y >= 16 && y <= 27) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Resonant Starstone Harmonium Trench',
          hazardDC: 42,
          hazardDamage: '8d8 sonic',
        });
      } else if ((x === 10 || x === 19) && (y === 21 || y === 22)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Starstone Chime-Pillar' });
      } else if (x >= 12 && x <= 17 && y >= 19 && y <= 21) {
        tiles.push(openTile(x, y, 5));
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 2 (30×40 Grand · 5-Foe Choir · Bypassable): The Singing Starlight Gallery */
export function buildStarlightGalleryGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Starlight Organ Colonnade' });
      } else if ((x === 7 || x === 22) && (y === 20 || y === 21 || y === 26 || y === 27)) {
        tiles.push({ x, y, terrain: 'cover', label: 'First-Age Acoustic Monolith' });
      } else if (x >= 12 && x <= 17 && y >= 21 && y <= 23) {
        tiles.push({ x, y, terrain: 'difficult', label: 'Crystallized Echo Wave' });
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 3 (30×40 Grand · Severe 120 XP): The Veiled Mastermind's Inner Sanctum */
export function buildMastermindSanctumGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Veiled Sanctum Obsidian Ring' });
      } else if ((x === 3 || x === 4 || x === 25 || x === 26) && y >= 16 && y <= 27) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Abyssal Mind-Siphon Pool',
          hazardDC: 43,
          hazardDamage: '9d8 mental',
        });
      } else if ((x === 10 || x === 19) && (y === 22 || y === 23)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Split-Astrolabe Relay Spire' });
      } else if (x >= 12 && x <= 17 && y >= 20 && y <= 23) {
        tiles.push(openTile(x, y, 5));
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 4 (36×48 Colossal · Extreme 160 XP Grand Finale · L23 Danava Titan + 4 Attendants): First Age Harmonic Nexus */
export function buildHarmonicNexusFinaleColossalMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 36; x++) {
      if (x <= 1 || x >= 34 || y <= 1 || y >= 46) {
        tiles.push({ x, y, terrain: 'wall', label: 'Starstone Core Ring Boundary' });
      } else if ((x === 5 || x === 6 || x === 29 || x === 30) && y >= 21 && y <= 29) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Raw Starstone Apotheosis Arc',
          hazardDC: 44,
          hazardDamage: '10d8 spirit',
        });
      } else if ((x === 10 || x === 25) && (y === 25 || y === 26 || y === 32 || y === 33)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Crown of the First Age Conduit Pillar' });
      } else if (x >= 14 && x <= 21 && y >= 22 && y <= 26) {
        tiles.push(openTile(x, y, 5));
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}
