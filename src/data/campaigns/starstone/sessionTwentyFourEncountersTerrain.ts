import type { GridTile } from '../../../types/pf2e';

/**
 * Act VI · Session 24 Battlemat Terrain Builders
 * The Eve of Convergence (Absalom · Ascendant Court & Starstone Ring · Level 19 → 20)
 *
 * 100% tile coverage across Standard (24×32), Grand (30×40), and Colossal (36×48).
 */

function openTile(x: number, y: number, elevationFt = 0): GridTile {
  return { x, y, terrain: 'open', elevationFt };
}

/** Fight 1 (24×32 Standard): Breach at the Grand Plaza */
export function buildGrandPlazaFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 24; x++) {
      if (x <= 1 || x >= 22 || y <= 1 || y >= 30) {
        tiles.push({ x, y, terrain: 'wall', label: 'Ascendant Court Temple Facade' });
      } else if ((x === 5 || x === 18) && (y === 16 || y === 17 || y === 21 || y === 22)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Shattered Pilgrim Fountain Statue' });
      } else if (x >= 9 && x <= 14 && y >= 17 && y <= 19) {
        tiles.push({ x, y, terrain: 'difficult', label: 'Quake-Cracked Marble Paving' });
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 2 (30×40 Grand · 6-Foe Bridge Siege · Bypassable): Defense of the Starstone Bridge */
export function buildStarstoneBridgeGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Starstone Chasm Parapet' });
      } else if ((x === 3 || x === 4 || x === 25 || x === 26) && y >= 12 && y <= 28) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Starstone Chasm Abyssal Drop',
          hazardDC: 40,
          hazardDamage: '7d8 force',
        });
      } else if ((x === 8 || x === 21) && (y === 21 || y === 22 || y === 27 || y === 28)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Ascendant Bridge Watch-Tower Plinth' });
      } else if (x >= 11 && x <= 18 && y >= 19 && y <= 23) {
        tiles.push(openTile(x, y, 5));
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 3 (30×40 Grand · 3 Foes incl. 2 Huge Guardians): The Outer Cathedral Seals */
export function buildOuterCathedralSealsGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Starstone Ring Ward Wall' });
      } else if ((x === 3 || x === 4 || x === 25 || x === 26) && y >= 15 && y <= 27) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Fractured Starstone Ward-Trench',
          hazardDC: 41,
          hazardDamage: '7d8 spirit',
        });
      } else if ((x === 10 || x === 19) && (y === 21 || y === 22)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Cathedral Obelisk Ward-Pillar' });
      } else if (x >= 12 && x <= 17 && y >= 17 && y <= 19) {
        tiles.push({ x, y, terrain: 'difficult', label: 'Fallen Ward-Stones' });
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

