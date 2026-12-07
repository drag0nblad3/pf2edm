import type { GridTile } from '../../../types/pf2e';
import { createTerrainTileBuilder } from './terrainTileBuilder';

/**
 * Act V · Session 18 Terrain Builders
 * The Clockwork Library of Talmandor's Wake (Side Story · Arcane Mystery · Level 15)
 * - 24×32 Standard Flip-Mat (F1: Looping Entry Rotunda)
 * - 30×40 Grand Flip-Mat (F2: Wardens of the Frozen Stacks, F3: The Pendulum Vault)
 * - 36×48 Colossal Battlemat (F4: Heart of the Escapement Climax)
 */

export function buildLoopingRotundaFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer rewinding bronze gear-chasms (24×32 Standard)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x <= 2 || x >= 21 || y <= 1 || y >= 30) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -25,
          hazardDC: 35,
          hazardDamage: '4d10 slashing',
          label: 'Rewinding Bronze Gear-Chasm',
        });
      }
    }
  }

  // Rotating brass reading-desks & marble index alcoves
  for (const [cx, cy, label] of [
    [5, 8, 'Rotating Brass Catalogue Desk'],
    [6, 8, 'Rotating Brass Catalogue Desk'],
    [17, 8, 'Rotating Brass Catalogue Desk'],
    [18, 8, 'Rotating Brass Catalogue Desk'],
    [5, 16, 'Marble Chronology Alcove'],
    [18, 16, 'Marble Chronology Alcove'],
    [11, 15, 'Central Bronze Astrolabe Index'],
    [12, 15, 'Central Bronze Astrolabe Index'],
    [5, 22, 'Fallen Folio Cabinet Barricade'],
    [18, 22, 'Fallen Folio Cabinet Barricade'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Shimmering stasis-dust eddies
  for (const [dx, dy] of [
    [8, 12], [15, 12], [8, 20], [15, 20],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Temporal Stasis-Dust Drift' });
  }

  // Open inlaid marble foyer
  for (let y = 2; y <= 29; y++) {
    for (let x = 3; x <= 20; x++) {
      const raised = x >= 8 && x <= 15 && y >= 5 && y <= 8;
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: raised ? 5 : 0,
        label: raised ? 'Upper Rotunda Gallery Balcony (+5 ft)' : 'Talmandor Entry Rotunda Floor',
      });
    }
  }

  return tiles;
}

export function buildFrozenStacksGrandMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer stasis-cracked floating catwalk drop (30×40 Grand Flip-Mat)
  for (let y = 0; y <= 39; y++) {
    for (let x = 0; x <= 29; x++) {
      if (x <= 2 || x >= 27 || y <= 2 || y >= 37) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -30,
          hazardDC: 35,
          hazardDamage: '4d10 force',
          label: 'Stasis-Cracked Void Catwalk Drop',
        });
      }
    }
  }

  // Concentric brass bookshelf stacks framing wide dragon-clearance lanes
  for (const [cx, cy, label] of [
    [5, 8, 'Suspended Brass Folio Stack'],
    [6, 8, 'Suspended Brass Folio Stack'],
    [23, 8, 'Suspended Brass Folio Stack'],
    [24, 8, 'Suspended Brass Folio Stack'],
    [5, 19, 'Pre-Earthfall Scroll Vault Pillar'],
    [6, 19, 'Pre-Earthfall Scroll Vault Pillar'],
    [23, 19, 'Pre-Earthfall Scroll Vault Pillar'],
    [24, 19, 'Pre-Earthfall Scroll Vault Pillar'],
    [7, 27, 'Crystalline Index Lectern'],
    [8, 27, 'Crystalline Index Lectern'],
    [21, 27, 'Crystalline Index Lectern'],
    [22, 27, 'Crystalline Index Lectern'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Scattered frozen-in-midair parchment drifts
  for (const [dx, dy] of [
    [10, 23], [11, 23], [18, 23], [19, 23],
    [10, 14], [19, 14],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Frozen Midair Folio Cascade' });
  }

  // Open brass stack plaza with central glowing celestial orrery dais
  for (let y = 3; y <= 36; y++) {
    for (let x = 3; x <= 26; x++) {
      const onOrrery = x >= 12 && x <= 17 && y >= 16 && y <= 21;
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: onOrrery ? 5 : 0,
        label: onOrrery ? 'Frozen Celestial Orrery Dais (+5 ft)' : 'Stacks of Frozen Yesterday',
      });
    }
  }

  return tiles;
}

export function buildPendulumVaultGrandMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer swinging brass pendulum chasms (30×40 Grand Flip-Mat)
  for (let y = 0; y <= 39; y++) {
    for (let x = 0; x <= 29; x++) {
      if (x <= 2 || x >= 27 || y <= 2 || y >= 37) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -35,
          hazardDC: 35,
          hazardDamage: '4d10 bludgeoning',
          label: 'Swinging Brass Pendulum Arc & Starry Pit',
        });
      }
    }
  }

  // Massive spinning escapement gear-shields & counterweight piers
  for (const [cx, cy, label] of [
    [5, 10, 'Spinning Escapement Gear-Shield'],
    [6, 10, 'Spinning Escapement Gear-Shield'],
    [23, 10, 'Spinning Escapement Gear-Shield'],
    [24, 10, 'Spinning Escapement Gear-Shield'],
    [5, 20, 'Bronze Counterweight Housing'],
    [6, 20, 'Bronze Counterweight Housing'],
    [23, 20, 'Bronze Counterweight Housing'],
    [24, 20, 'Bronze Counterweight Housing'],
    [6, 28, 'Orichalcum Anchor Bollard'],
    [23, 28, 'Orichalcum Anchor Bollard'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Rattling clockwork floor teeth
  for (const [dx, dy] of [
    [9, 17], [10, 17], [19, 17], [20, 17],
    [11, 25], [18, 25],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Recessed Rotating Floor Cogs' });
  }

  // Wide sweeping gear-bridge with elevated counterweight balconies (+5 ft)
  for (let y = 3; y <= 36; y++) {
    for (let x = 3; x <= 26; x++) {
      const balcony = (x >= 3 && x <= 7 && y >= 13 && y <= 17) || (x >= 22 && x <= 26 && y >= 13 && y <= 17);
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: balcony ? 5 : 0,
        label: balcony ? 'Elevated Counterweight Balcony (+5 ft)' : 'Pendulum Vault Gear-Bridge',
      });
    }
  }

  return tiles;
}

export function buildEscapementClimaxColossalMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer temporal shear wells (36×48 Colossal Battlemat)
  for (let y = 0; y <= 47; y++) {
    for (let x = 0; x <= 35; x++) {
      if (x <= 3 || x >= 32 || y <= 3 || y >= 44) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -30,
          hazardDC: 36,
          hazardDamage: '4d10 spirit',
          label: 'Cardinal Temporal Shear Well',
        });
      }
    }
  }

  // Four monumental bronze clock-pillar shields framing the grand dome
  for (const [cx, cy, label] of [
    [6, 11, 'Monumental Bronze Hour-Pillar'],
    [7, 11, 'Monumental Bronze Hour-Pillar'],
    [28, 11, 'Monumental Bronze Hour-Pillar'],
    [29, 11, 'Monumental Bronze Hour-Pillar'],
    [6, 23, 'Grand Escapement Regulator Spire'],
    [7, 23, 'Grand Escapement Regulator Spire'],
    [28, 23, 'Grand Escapement Regulator Spire'],
    [29, 23, 'Grand Escapement Regulator Spire'],
    [7, 34, 'First Age Chronometer Bulwark'],
    [8, 34, 'First Age Chronometer Bulwark'],
    [27, 34, 'First Age Chronometer Bulwark'],
    [28, 34, 'First Age Chronometer Bulwark'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Shimmering echo-fracture tiles near the inner clock ring
  for (const [dx, dy] of [
    [11, 28], [12, 28], [23, 28], [24, 28],
    [11, 17], [24, 17],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Fractured Time-Slip Floor Ring' });
  }

  // Grand domed clock-face chamber with raised central failsafe lectern dais (+5 ft)
  for (let y = 4; y <= 43; y++) {
    for (let x = 4; x <= 31; x++) {
      const onDais = x >= 13 && x <= 22 && y >= 19 && y <= 25;
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: onDais ? 5 : 0,
        label: onDais
          ? 'Grand Escapement Failsafe Lectern Dais (+5 ft)'
          : 'Heart of the Escapement Clock-Face Floor',
      });
    }
  }

  return tiles;
}
