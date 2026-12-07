import type { GridTile } from '../../../types/pf2e';
import { createTerrainTileBuilder } from './terrainTileBuilder';

/**
 * Act V · Session 19 Terrain Builders
 * Citadel of the Glass Choir (Main · Level 15.5 → 16)
 * - 24×32 Standard Flip-Mat (F1: Crystalline Nave & Sunken Choir-Bells)
 * - 30×40 Grand Flip-Mat (F2: Choir of the Six Elements, F3: 6-Foe Cabal Apse Siphon-Team)
 * - 36×48 Colossal Battlemat (F4: Sanctum of the Prime Harmonic Cipher Climax)
 */

export function buildGlassChoirNaveFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer resonant shattered-glass nave trenches (24×32 Standard)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x <= 2 || x >= 21 || y <= 1 || y >= 30) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -20,
          hazardDC: 35,
          hazardDamage: '4d10 sonic',
          label: 'Resonant Shattered-Glass Nave Trench',
        });
      }
    }
  }

  // Stained-glass acoustic pillars & suspended bronze choir-bells
  for (const [cx, cy, label] of [
    [5, 8, 'Stained-Glass Acoustic Pillar'],
    [6, 8, 'Stained-Glass Acoustic Pillar'],
    [17, 8, 'Stained-Glass Acoustic Pillar'],
    [18, 8, 'Stained-Glass Acoustic Pillar'],
    [5, 16, 'Suspended Azlanti Choir-Bell Pier'],
    [18, 16, 'Suspended Azlanti Choir-Bell Pier'],
    [5, 22, 'Crystal Reliquary Balustrade'],
    [18, 22, 'Crystal Reliquary Balustrade'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Fallen crystal chime-shards
  for (const [dx, dy] of [
    [8, 15], [15, 15], [8, 21], [15, 21],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Shattered Prism Chime-Shards' });
  }

  // Open air-domed cathedral nave with elevated choir-loft steps
  for (let y = 2; y <= 29; y++) {
    for (let x = 3; x <= 20; x++) {
      const choirSteps = x >= 8 && x <= 15 && y >= 4 && y <= 7;
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: choirSteps ? 5 : 0,
        label: choirSteps ? 'Elevated Choir-Loft Steps (+5 ft)' : 'Crystalline Cathedral Nave',
      });
    }
  }

  return tiles;
}

export function buildGlassChoirGalleryGrandMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer harmonic standing-wave grates (30×40 Grand Flip-Mat)
  for (let y = 0; y <= 39; y++) {
    for (let x = 0; x <= 29; x++) {
      if (x <= 2 || x >= 27 || y <= 2 || y >= 37) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -20,
          hazardDC: 35,
          hazardDamage: '4d10 sonic',
          label: 'Harmonic Standing-Wave Floor Grate',
        });
      }
    }
  }

  // Six hexagonal prismatic elemental tuning-columns
  for (const [cx, cy, label] of [
    [6, 10, 'Elemental Tuning-Column (Air & Fire)'],
    [7, 10, 'Elemental Tuning-Column (Air & Fire)'],
    [22, 10, 'Elemental Tuning-Column (Water & Earth)'],
    [23, 10, 'Elemental Tuning-Column (Water & Earth)'],
    [5, 19, 'Elemental Tuning-Column (Metal)'],
    [6, 19, 'Elemental Tuning-Column (Metal)'],
    [23, 19, 'Elemental Tuning-Column (Wood)'],
    [24, 19, 'Elemental Tuning-Column (Wood)'],
    [6, 28, 'Prismatic Resonance Buttress'],
    [7, 28, 'Prismatic Resonance Buttress'],
    [22, 28, 'Prismatic Resonance Buttress'],
    [23, 28, 'Prismatic Resonance Buttress'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Shallow flooded sapphire resonance ring (center dry mosaic)
  for (let y = 16; y <= 22; y++) {
    for (let x = 11; x <= 18; x++) {
      const innerDry = x >= 13 && x <= 16 && y >= 18 && y <= 20;
      if (!innerDry) {
        add({ x, y, terrain: 'water', label: 'Flooded Sapphire Resonance Basin' });
      }
    }
  }

  // Harmonic crystal lattice ridges
  for (const [dx, dy] of [
    [9, 25], [10, 25], [19, 25], [20, 25],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Crystallized Acoustic Lattice' });
  }

  // Open sapphire mosaic plaza
  for (let y = 3; y <= 36; y++) {
    for (let x = 3; x <= 26; x++) {
      add({
        x,
        y,
        terrain: 'open',
        label: 'Gallery of Resonant Pillars Mosaic',
      });
    }
  }

  return tiles;
}

export function buildGlassChoirApseGrandMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer overloaded Cabal siphon-conduit trenches (30×40 Grand Flip-Mat)
  for (let y = 0; y <= 39; y++) {
    for (let x = 0; x <= 29; x++) {
      if (x <= 2 || x >= 27 || y <= 2 || y >= 37) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -20,
          hazardDC: 35,
          hazardDamage: '4d10 electricity',
          label: 'Overloaded Cabal Siphon-Conduit Trench',
        });
      }
    }
  }

  // Crystal organ pipes & portable Split-Astrolabe blast barricades
  for (const [cx, cy, label] of [
    [5, 10, 'Towering Crystal Organ Pipe Cluster'],
    [6, 10, 'Towering Crystal Organ Pipe Cluster'],
    [23, 10, 'Towering Crystal Organ Pipe Cluster'],
    [24, 10, 'Towering Crystal Organ Pipe Cluster'],
    [5, 20, 'Chancel Acoustic Buttress'],
    [6, 20, 'Chancel Acoustic Buttress'],
    [23, 20, 'Chancel Acoustic Buttress'],
    [24, 20, 'Chancel Acoustic Buttress'],
    [9, 24, 'Split-Astrolabe Portable Blast Barricade'],
    [20, 24, 'Split-Astrolabe Portable Blast Barricade'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Tangled brass siphon-cables
  for (const [dx, dy] of [
    [12, 22], [13, 22], [16, 22], [17, 22],
    [10, 16], [19, 16],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Tangled Siphon-Conduit Cabling' });
  }

  // Open apse floor with flanking choir balconies (+5 ft)
  for (let y = 3; y <= 36; y++) {
    for (let x = 3; x <= 26; x++) {
      const balcony = (x >= 3 && x <= 7 && y >= 13 && y <= 18) || (x >= 22 && x <= 26 && y >= 13 && y <= 18);
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: balcony ? 5 : 0,
        label: balcony ? 'Flanking Choir-Loft Balcony (+5 ft)' : 'Glass Choir Lower Apse',
      });
    }
  }

  return tiles;
}

export function buildGlassChoirClimaxColossalMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer shattering resonant crystal dome rim (36×48 Colossal Battlemat)
  for (let y = 0; y <= 47; y++) {
    for (let x = 0; x <= 35; x++) {
      if (x <= 3 || x >= 32 || y <= 3 || y >= 44) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -30,
          hazardDC: 36,
          hazardDamage: '4d10 sonic',
          label: 'Shattering Resonant Crystal Dome Rim',
        });
      }
    }
  }

  // Colossal glass organ towers framing the cathedral sanctum
  for (const [cx, cy, label] of [
    [6, 11, 'Colossal Glass Organ Tower'],
    [7, 11, 'Colossal Glass Organ Tower'],
    [28, 11, 'Colossal Glass Organ Tower'],
    [29, 11, 'Colossal Glass Organ Tower'],
    [6, 23, 'Prismatic Choir-Arch Pylon'],
    [7, 23, 'Prismatic Choir-Arch Pylon'],
    [28, 23, 'Prismatic Choir-Arch Pylon'],
    [29, 23, 'Prismatic Choir-Arch Pylon'],
    [7, 34, 'First Age Crystal Choir Bulwark'],
    [8, 34, 'First Age Crystal Choir Bulwark'],
    [27, 34, 'First Age Crystal Choir Bulwark'],
    [28, 34, 'First Age Crystal Choir Bulwark'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Prismatic refraction ridges near the plinth steps
  for (const [dx, dy] of [
    [11, 28], [12, 28], [23, 28], [24, 28],
    [11, 17], [24, 17],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Shattered Quartz Refraction Ridge' });
  }

  // Towering cathedral sanctum floor with elevated +5 ft Prime Cipher crystal plinth
  for (let y = 4; y <= 43; y++) {
    for (let x = 4; x <= 31; x++) {
      const onPlinth = x >= 13 && x <= 22 && y >= 19 && y <= 25;
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: onPlinth ? 5 : 0,
        label: onPlinth
          ? 'Prime Harmonic Cipher Crystal Plinth (+5 ft)'
          : 'Sanctum of the Glass Choir Floor',
      });
    }
  }

  return tiles;
}
