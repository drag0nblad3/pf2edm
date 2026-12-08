import type { GridTile } from '../../../types/pf2e';

/**
 * Act VI · Session 23 Battlemat Terrain Builders
 * The Axis Conjunction (Planar Fold of Axis · Level 18 → 19)
 *
 * 100% tile coverage across Standard (24×32), Grand (30×40), and Colossal (36×48).
 */

function openTile(x: number, y: number, elevationFt = 0): GridTile {
  return { x, y, terrain: 'open', elevationFt };
}

/** Fight 1 (24×32 Standard): The Fractured Gate of Law */
export function buildAxisGateFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 24; x++) {
      if (x <= 1 || x >= 22 || y <= 1 || y >= 30) {
        tiles.push({ x, y, terrain: 'wall', label: 'Geometric Brass Boundary Wall' });
      } else if ((x === 5 || x === 18) && (y === 15 || y === 16 || y === 21 || y === 22)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Axiomite Monolith Column' });
      } else if (x >= 9 && x <= 14 && y >= 17 && y <= 19) {
        tiles.push({ x, y, terrain: 'difficult', label: 'Sheared Planar Cobblestones' });
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 2 (30×40 Grand · 6-Foe Tribunal · Bypassable): The Axiom Faultline Tribunal */
export function buildAxiomTribunalGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Silver Geometry Colonnade' });
      } else if ((x === 6 || x === 23) && (y === 20 || y === 21 || y === 26 || y === 27)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Court of Equations Dais Pillar' });
      } else if (x >= 11 && x <= 18 && y >= 21 && y <= 23) {
        tiles.push(openTile(x, y, 5));
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 3 (30×40 Grand · 3 Large Monitors): The Protean Rift-Spire */
export function buildProteanRiftSpireGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      if (x <= 1 || x >= 28 || y <= 1 || y >= 38) {
        tiles.push({ x, y, terrain: 'wall', label: 'Crystallized Maelstrom Rim' });
      } else if ((x === 3 || x === 4 || x === 25 || x === 26) && y >= 14 && y <= 26) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Protean Entropy Rift',
          hazardDC: 39,
          hazardDamage: '6d8 force',
        });
      } else if ((x === 10 || x === 19) && (y === 21 || y === 22)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Stabilizer Relay Pylon' });
      } else if (x >= 12 && x <= 17 && y >= 17 && y <= 20) {
        tiles.push({ x, y, terrain: 'difficult', label: 'Warping Gravity Fracture' });
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}

/** Fight 4 (36×48 Colossal · Climax · 1 Gargantuan Aolaz): The Ley-Line Conjunction Core */
export function buildAxisConjunctionClimaxColossalMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 36; x++) {
      if (x <= 1 || x >= 34 || y <= 1 || y >= 46) {
        tiles.push({ x, y, terrain: 'wall', label: 'Orbital Ley-Conduit Bulkhead' });
      } else if ((x === 5 || x === 6 || x === 29 || x === 30) && y >= 20 && y <= 28) {
        tiles.push({
          x,
          y,
          terrain: 'hazard',
          label: 'Overloaded Starstone Ley-Beam',
          hazardDC: 40,
          hazardDamage: '7d8 electricity',
        });
      } else if ((x === 10 || x === 25) && (y === 24 || y === 25 || y === 31 || y === 32)) {
        tiles.push({ x, y, terrain: 'cover', label: 'Axiomite Equation Anchor' });
      } else if (x >= 14 && x <= 21 && y >= 22 && y <= 26) {
        tiles.push(openTile(x, y, 5));
      } else {
        tiles.push(openTile(x, y));
      }
    }
  }
  return tiles;
}
