import type { GridTile } from '../../../types/pf2e';

/**
 * Act VI · Session 21 Terrain Builders
 * Siege of the Vault of Keys (Main · Level 17 → 18)
 *
 * Uses all three battlemat tiers:
 * - F1: 24×32 Standard Flip-Mat (Skyreach Courtyard Breach)
 * - F2: 30×40 Grand Flip-Mat (Subterranean Siphon-Tunnel · Bypassable)
 * - F3: 30×40 Grand Flip-Mat (Siege of the Reliquary Steps · 6-Foe Wave)
 * - F4: 36×48 Colossal Battlemat (Climax: Heart of the Vault of Keys)
 */

// 1. FIGHT 1: SKYREACH COURTYARD BREACH (24×32 Standard Flip-Mat)
export function buildSkyreachCourtyardFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 24; x++) {
      let terrain: GridTile['terrain'] = 'open';
      let elevationFt = 0;
      let label: string | undefined;
      let hazardDamage: string | undefined;
      let hazardDC: number | undefined;

      if (x === 0 || x === 23 || y === 0 || y === 31) {
        terrain = 'wall';
        label = 'Grand Lodge Skyreach Curtain Wall';
      } else if ((x <= 2 || x >= 21) && y >= 5 && y <= 25) {
        terrain = 'hazard';
        label = 'Burning Split-Astrolabe Airship Wreckage';
        hazardDamage = '4d12 fire';
        hazardDC = 38;
      } else if (
        ((x === 6 || x === 7 || x === 16 || x === 17) && (y === 12 || y === 20))
      ) {
        terrain = 'cover';
        label = 'Shattered Lodge Marble Archway';
      } else if (((x >= 3 && x <= 4) || (x >= 19 && x <= 20)) && y >= 10 && y <= 22) {
        terrain = 'difficult';
        label = 'Toppled Courtyard Cobblestones';
      } else if (x >= 7 && x <= 16 && y >= 4 && y <= 9) {
        elevationFt = 5;
        label = 'Skyreach Grand Portico Steps (+5 ft)';
      }

      tiles.push({
        x,
        y,
        terrain,
        ...(elevationFt ? { elevationFt } : {}),
        ...(label ? { label } : {}),
        ...(hazardDamage ? { hazardDamage, hazardDC } : {}),
      });
    }
  }
  return tiles;
}

// 2. FIGHT 2: SUBTERRANEAN SIPHON-TUNNEL (30×40 Grand Flip-Mat · Bypassable)
export function buildSiphonTunnelGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      let terrain: GridTile['terrain'] = 'open';
      let elevationFt = 0;
      let label: string | undefined;
      let hazardDamage: string | undefined;
      let hazardDC: number | undefined;

      if (x === 0 || x === 29 || y === 0 || y === 39) {
        terrain = 'wall';
        label = 'Sub-Absalom Foundation Masonry';
      } else if ((x <= 2 || x >= 27) && y >= 5 && y <= 34) {
        terrain = 'hazard';
        label = 'Overloaded Ley-Siphon Conduit Trench';
        hazardDamage = '4d12 electricity';
        hazardDC = 38;
      } else if (
        ((x === 7 || x === 8 || x === 21 || x === 22) && (y === 19 || y === 26))
      ) {
        terrain = 'cover';
        label = 'Reinforced Vault Foundation Buttress';
      } else if (x >= 11 && x <= 18 && (y === 22 || y === 23)) {
        terrain = 'difficult';
        label = 'Rubble-Choked Sapping Crater';
      } else if (x >= 10 && x <= 19 && y >= 5 && y <= 9) {
        elevationFt = 5;
        label = 'Inner Tunnel Inspection Catwalk (+5 ft)';
      }

      tiles.push({
        x,
        y,
        terrain,
        ...(elevationFt ? { elevationFt } : {}),
        ...(label ? { label } : {}),
        ...(hazardDamage ? { hazardDamage, hazardDC } : {}),
      });
    }
  }
  return tiles;
}

// 3. FIGHT 3: SIEGE OF THE RELIQUARY STEPS (30×40 Grand Flip-Mat · 6-Foe Wave)
export function buildReliquaryStepsGrandMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 30; x++) {
      let terrain: GridTile['terrain'] = 'open';
      let elevationFt = 0;
      let label: string | undefined;
      let hazardDamage: string | undefined;
      let hazardDC: number | undefined;

      if (x === 0 || x === 29 || y === 0 || y === 39) {
        terrain = 'wall';
        label = 'Grand Reliquary Retaining Wall';
      } else if ((x <= 2 || x >= 27) && y >= 5 && y <= 34) {
        terrain = 'hazard';
        label = 'Shattered First Age Ward-Glass Chasm';
        hazardDamage = '4d10 force';
        hazardDC = 38;
      } else if (
        ((x === 7 || x === 8 || x === 21 || x === 22) && (y === 18 || y === 26))
      ) {
        terrain = 'cover';
        label = 'Pathfinder Founder Statue Plinth';
      } else if (x >= 10 && x <= 19 && y === 22) {
        terrain = 'difficult';
        label = 'Cracked Reliquary Stair Landing';
      } else if (x >= 6 && x <= 23 && y >= 5 && y <= 14) {
        elevationFt = 5;
        label = 'Upper Reliquary Vestibule Terrace (+5 ft)';
      }

      tiles.push({
        x,
        y,
        terrain,
        ...(elevationFt ? { elevationFt } : {}),
        ...(label ? { label } : {}),
        ...(hazardDamage ? { hazardDamage, hazardDC } : {}),
      });
    }
  }
  return tiles;
}

// 4. FIGHT 4: CLIMAX — HEART OF THE VAULT OF KEYS (36×48 Colossal Battlemat)
export function buildVaultOfKeysClimaxColossalMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 36; x++) {
      let terrain: GridTile['terrain'] = 'open';
      let elevationFt = 0;
      let label: string | undefined;
      let hazardDamage: string | undefined;
      let hazardDC: number | undefined;

      if (x === 0 || x === 35 || y === 0 || y === 47) {
        terrain = 'wall';
        label = 'Vault of Keys Orichalcum Dome Wall';
      } else if ((x <= 3 || x >= 32) && y >= 6 && y <= 41) {
        terrain = 'hazard';
        label = 'Unstable Starstone Feedback Trench';
        hazardDamage = '4d12 force';
        hazardDC = 39;
      } else if (
        ((x === 10 || x === 11 || x === 24 || x === 25) && (y === 25 || y === 33))
      ) {
        terrain = 'cover';
        label = 'First Age Key-Reliquary Pillar';
      } else if (x >= 12 && x <= 23 && y >= 6 && y <= 15) {
        elevationFt = 5;
        label = 'Grand Reliquary Relay Dais (+5 ft)';
      } else if (((x >= 5 && x <= 6) || (x >= 29 && x <= 30)) && y >= 14 && y <= 34) {
        terrain = 'difficult';
        label = 'Shattered Key-Cabinet Debris';
      }

      tiles.push({
        x,
        y,
        terrain,
        ...(elevationFt ? { elevationFt } : {}),
        ...(label ? { label } : {}),
        ...(hazardDamage ? { hazardDamage, hazardDC } : {}),
      });
    }
  }
  return tiles;
}
