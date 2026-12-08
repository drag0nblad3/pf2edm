import type { GridTile } from '../../../types/pf2e';

/**
 * Act V · Session 20 Terrain Builders (The Alghollthu Bargain — Act V Finale)
 *
 * Uses all three battlemat tiers cleanly:
 * - F1: 24×32 Standard Flip-Mat (Abyssal Trench Descent)
 * - F2: 36×48 Colossal Battlemat (Kraken Pressure-Lock)
 * - F3: 30×40 Grand Flip-Mat (Chamber of the Drowned Pact)
 * - F4: 36×48 Colossal Battlemat (Act V Finale: Throne of the Veiled Master)
 */

// 1. FIGHT 1: THE ABYSSAL TRENCH DESCENT (24×32 Standard Flip-Mat)
export function buildAbyssalTrenchApproachFlipMatTiles(): GridTile[] {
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
        label = 'Sheer Abyssal Trench Basalt Wall';
      } else if ((x <= 2 || x >= 21) && y >= 4 && y <= 26) {
        terrain = 'hazard';
        label = 'Superheated Hydrothermal Vent';
        hazardDamage = '4d12 fire';
        hazardDC = 37;
      } else if (
        ((x === 6 || x === 7 || x === 16 || x === 17) && (y === 12 || y === 20))
      ) {
        terrain = 'cover';
        label = 'Toppled First Age Basalt Statue';
      } else if ((x >= 3 && x <= 4) || (x >= 19 && x <= 20)) {
        if (y >= 8 && y <= 22) {
          terrain = 'difficult';
          label = 'Crushing-Depth Silt Drift';
        }
      } else if (x >= 8 && x <= 15 && y >= 5 && y <= 10) {
        elevationFt = 5;
        label = 'Bioluminescent Basalt Overlook (+5 ft)';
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

// 2. FIGHT 2: GUARDIAN OF THE PRESSURE-LOCK (36×48 Colossal Battlemat)
export function buildAbyssalPressureLockColossalMatTiles(): GridTile[] {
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
        label = 'Abyssal Pressure-Dome Bulkhead';
      } else if ((x <= 3 || x >= 32) && y >= 4 && y <= 43) {
        terrain = 'hazard';
        label = 'Abyssal Trench Drop-Off';
        hazardDamage = '4d12 bludgeoning';
        hazardDC = 37;
      } else if (((x >= 4 && x <= 6) || (x >= 29 && x <= 31)) && y >= 6 && y <= 41) {
        terrain = 'difficult';
        label = 'Surging Flooded Airlock Spillway';
      } else if (
        ((x === 11 || x === 12 || x === 23 || x === 24) && (y === 22 || y === 32))
      ) {
        terrain = 'cover';
        label = 'Heavy Orichalcum Mooring Bollard';
      } else if (x >= 13 && x <= 22 && y >= 4 && y <= 8) {
        elevationFt = 5;
        label = 'Upper Pressure-Lock Sluice Valve (+5 ft)';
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

// 3. FIGHT 3: CHAMBER OF THE DROWNED PACT (30×40 Grand Flip-Mat)
export function buildDrownedPactGrandMatTiles(): GridTile[] {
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
        label = 'Carved Alghollthu Sanctum Wall';
      } else if ((x <= 2 || x >= 27) && y >= 5 && y <= 34) {
        terrain = 'hazard';
        label = 'Psychic Backlash Glyph-Trough';
        hazardDamage = '4d10 mental';
        hazardDC = 37;
      } else if (
        ((x === 7 || x === 8 || x === 21 || x === 22) && (y === 15 || y === 25))
      ) {
        terrain = 'cover';
        label = 'Mucus-Warded Sanctum Column';
      } else if (x >= 11 && x <= 18 && (y === 20 || y === 21)) {
        terrain = 'difficult';
        label = 'Flooded Negotiation Amphitheater Steps';
      } else if (x >= 8 && x <= 21 && y >= 6 && y <= 13) {
        elevationFt = 5;
        label = 'Envoy Parley Gallery (+5 ft)';
      }

      tiles.push({
        x,
        y,
        terrain,
        ...(elevationFt ? { elevationFt } : {}),
        ...(label ? { label } : {}),
        ...(hazardDamage ? { hazardDamage, hazardDC, hazardSaveType:'will' as const } : {}),
      });
    }
  }
  return tiles;
}

// 4. FIGHT 4: ACT V FINALE — THRONE OF THE VEILED MASTER (36×48 Colossal Battlemat)
export function buildVeiledMasterClimaxColossalMatTiles(): GridTile[] {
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
        label = 'Drowned Abyssal Dome Wall';
      } else if ((x <= 3 || x >= 32) && y >= 6 && y <= 41) {
        terrain = 'hazard';
        label = 'Starstone-Tether Conduit Trench';
        hazardDamage = '4d12 force';
        hazardDC = 38;
      } else if (
        ((x === 10 || x === 11 || x === 24 || x === 25) && (y === 24 || y === 33))
      ) {
        terrain = 'cover';
        label = 'First Age Resonance Relay Pylon';
      } else if (x >= 12 && x <= 23 && y >= 6 && y <= 15) {
        elevationFt = 5;
        label = 'Veiled Master Throne Dais (+5 ft)';
      } else if (((x >= 5 && x <= 6) || (x >= 29 && x <= 30)) && y >= 14 && y <= 34) {
        terrain = 'difficult';
        label = 'Brine-Flooded Ritual Channel';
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
