import type { GridTile } from '../../../types/pf2e';

/**
 * Act VI · Session 22 Battlemat Terrain Builders
 * Echoes of the Fallen Pathfinders (Maze of the Open Road · Level 18)
 *
 * 100% tile coverage across Standard (24×32), Grand (30×40), and Colossal (36×48).
 */

function openTile(x: number, y: number, elevationFt = 0): GridTile {
  return { x, y, terrain: 'open', elevationFt };
}

/** Fight 1 (24×32 Standard): The Thorn-Gate Trial */
export function buildThornGateFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 24; x++) {
      if (x <= 1 || x >= 22 || y <= 1 || y >= 30) {
        tiles.push({ x, y, terrain: 'wall', label: 'Living Evergreen Hedge Wall' });
      } else if ((x === 5 || x === 18) && y >= 13 && y <= 16) {
        tiles.push({ x, y, terrain: 'cover', label: 'Carved Wayfinder Arch-Pillar' });
      } else if (x >= 9 && x <= 14 && y >= 15 && y <= 17) {
        tiles.push({ x, y, terrain: 'difficult', label: 'Overgrown Briars of Memory' });
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 2 (30×40 Grand · 5 Foes · Bypassable): Gallery of Lost Expeditions */
export function buildLostExpeditionsGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Shimmering Demiplane Hedge Boundary' });
      } else if ((x === 7 || x === 22) && (y === 18 || y === 19 || y === 25 || y === 26)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Memorial Obelisk of Fallen Agents' });
      } else if (x >= 12 && x <= 17 && y >= 20 && y <= 22) {
        tiles.push({ x, y, terrain: 'difficult', label: 'Drifting Chronicle Mist' });
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 3 (30×40 Grand · 3 Foes incl. Huge Clockwork Dragon): Bridge of the Three Schools */
export function buildThreeSchoolsBridgeGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Starlit Chasm Balustrade' });
      } else if ((x === 3 || x === 4 || x === 25 || x === 26) && y >= 12 && y <= 26) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Astral Rift Drop-Off',
          hazardDC: 38,
          hazardDamage: '6d8 force',
        });
      } else if ((x === 9 || x === 20) && (y === 21 || y === 22)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Three Schools Brazier Plinth' });
      } else if (y >= 15 && y <= 24 && x >= 11 && x <= 18) {
        tiles.push(openTile(x, y, 5));
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 4 (36×48 Colossal · Climax · 2 Huge Dragons + Hesperid Queen): Heart of the Open Road */
export function buildHeartOpenRoadColossalMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 36; x++) {
      if (x <= 1 || x >= 34 || y <= 1 || y >= 46) {
        tiles.push({ x, y, terrain: 'wall', label: 'Ancient Golden Briar Wall' });
      } else if ((x === 5 || x === 6 || x === 29 || x === 30) && y >= 20 && y <= 28) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Radiant Starstone Reflection Pool',
          hazardDC: 40,
          hazardDamage: '6d10 spirit',
        });
      } else if ((x === 11 || x === 24) && (y === 23 || y === 24 || y === 31 || y === 32)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Chronicle Compass Monolith' });
      } else if (x >= 15 && x <= 20 && y >= 22 && y <= 26) {
        tiles.push(openTile(x, y, 5));
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}
