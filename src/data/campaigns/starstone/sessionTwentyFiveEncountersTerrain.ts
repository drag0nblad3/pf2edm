import type { GridTile } from '../../../types/pf2e';

/**
 * Act VII · Session 25 Battlemat Terrain Builders
 * Descent into the Starstone Echo (Absalom · Starstone Chasm & Sub-Cathedral · Level 20)
 *
 * 100% tile coverage across Grand (30×40) and Colossal (36×48) mats.
 */

function openTile(x: number, y: number, elevationFt = 0): GridTile {
  return { x, y, terrain: 'open', elevationFt };
}

/** Fight 1 (30×40 Grand): The Shattered Stairwell */
export function buildShatteredStairwellGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Inverted Starstone Chasm Cliff' });
      } else if ((x === 3 || x === 4 || x === 25 || x === 26) && y >= 14 && y <= 26) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Zero-Gravity Starstone Shear',
          hazardDC: 42,
          hazardDamage: '8d8 force',
        });
      } else if ((x === 9 || x === 20) && (y === 20 || y === 21 || y === 26 || y === 27)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Floating Azlanti Arch-Column' });
      } else if (x >= 11 && x <= 18 && y >= 18 && y <= 21) {
        tiles.push(openTile(x, y, 5));
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 2 (30×40 Grand · 6-Foe Anchor Wave · Bypassable): The First Reality Anchor */
export function buildRealityAnchorGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Sub-Cathedral Crystal Bulkhead' });
      } else if ((x === 7 || x === 22) && (y === 19 || y === 20 || y === 25 || y === 26)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Harmonic Anchor Relay Obelisk' });
      } else if (x >= 12 && x <= 17 && y >= 21 && y <= 23) {
        tiles.push({ x, y, terrain: 'difficult', label: 'Refracted Time-Glass Shards' });
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 3 (30×40 Grand · 3 Foes incl. Huge Adamant Sentinel): Sub-Cathedral Mirror Vault */
export function buildMirrorVaultGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Prismatic Sub-Cathedral Wall' });
      } else if ((x === 3 || x === 4 || x === 25 || x === 26) && y >= 15 && y <= 27) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Starstone Mirror Feedback Rift',
          hazardDC: 42,
          hazardDamage: '8d8 spirit',
        });
      } else if ((x === 10 || x === 19) && (y === 21 || y === 22)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Aroden-Era Mirror Pillar' });
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 4 (36×48 Colossal · Climax · 0 Gargantuans): The Cabal's Ascended Champions */
export function buildAscendedChampionsColossalMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 36; x++) {
      if (x <= 1 || x >= 34 || y <= 1 || y >= 46) {
        tiles.push({ x, y, terrain: 'wall', label: 'Nexus Antechamber Colonnade' });
      } else if ((x === 5 || x === 6 || x === 29 || x === 30) && y >= 20 && y <= 28) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Unchained Starstone Conduit',
          hazardDC: 43,
          hazardDamage: '9d8 force',
        });
      } else if ((x === 10 || x === 25) && (y === 24 || y === 25 || y === 31 || y === 32)) {
        tiles.push({ x, y, terrain: 'cover', label: 'First-Age Sanctuary Pillar' });
      } else if (x >= 14 && x <= 21 && y >= 22 && y <= 26) {
        tiles.push(openTile(x, y, 5));
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}
