import type { GridTile } from '../../../types/pf2e';
import { createTerrainTileBuilder } from './terrainTileBuilder';

/**
 * Act V · Session 17 Terrain Builders
 * Introduces Act V's three-tier battlemat grids (all 3:4 portrait):
 * - 24×32 Standard Flip-Mat (F1: Expedition Caravel Deck)
 * - 30×40 Grand Flip-Mat (F2: Rime-Glass Shoals, F3: 6-Foe Breakwater Picket)
 * - 36×48 Colossal Battlemat (F4: Alghollthu Breakwater Vanguard Climax)
 */

export function buildExpeditionCaravelFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer storm-lashed gunwale drop & deep Arcadian waves
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x <= 2 || x >= 21 || y <= 1 || y >= 30) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -15,
          hazardDC: 33,
          hazardDamage: '3d10 bludgeoning',
          label: 'Storm-Lashed Gunwale & Deep Arcadian Surf',
        });
      }
    }
  }

  // Forward surge-breach water zone where the Sea Serpent coils onto the bow
  for (let y = 2; y <= 7; y++) {
    for (let x = 9; x <= 14; x++) {
      add({
        x,
        y,
        terrain: 'water',
        elevationFt: 0,
        label: 'Wave-Washed Bow Decking (Shallow Surge)',
      });
    }
  }

  // Heavy masts, warded brass capstans, and lash-crate cover
  for (const [cx, cy, label] of [
    [5, 9, 'Warded Foremast & Rigging Stays'],
    [18, 9, 'Warded Foremast & Rigging Stays'],
    [11, 15, 'Mainmast & Starstone Compass Housing'],
    [12, 15, 'Mainmast & Starstone Compass Housing'],
    [5, 20, 'Lashed Expedition Cargo Crates'],
    [6, 20, 'Lashed Expedition Cargo Crates'],
    [17, 20, 'Lashed Expedition Cargo Crates'],
    [18, 20, 'Lashed Expedition Cargo Crates'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Rain-slicked coiled rigging & spray pools
  for (const [dx, dy] of [
    [7, 13], [8, 13], [15, 13], [16, 13],
    [8, 22], [15, 22],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Rain-Slicked Rigging & Storm Wash' });
  }

  // Raised quarterdeck & forecastle planking
  for (let y = 2; y <= 29; y++) {
    for (let x = 3; x <= 20; x++) {
      const elevated = (y >= 2 && y <= 6 && (x <= 8 || x >= 15)) || (y >= 26 && y <= 29 && x >= 6 && x <= 17);
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: elevated ? 5 : 0,
        label: elevated ? 'Raised Expedition Deck (+5 ft)' : 'Warded Caravel Main Deck',
      });
    }
  }

  return tiles;
}

export function buildRimeGlassShoalsGrandMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer razor rime-ice crevasses & freezing undertow channels (30×40)
  for (let y = 0; y <= 39; y++) {
    for (let x = 0; x <= 29; x++) {
      if (x <= 2 || x >= 27 || y <= 2 || y >= 37) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -20,
          hazardDC: 33,
          hazardDamage: '3d10 cold',
          label: 'Razor Rime-Ice Crevasse & Freezing Undertow',
        });
      }
    }
  }

  // Frosted basalt sea-stacks & glacial spires
  for (const [cx, cy, label] of [
    [5, 8, 'Frosted Basalt Sea-Stack'],
    [6, 8, 'Frosted Basalt Sea-Stack'],
    [23, 8, 'Frosted Basalt Sea-Stack'],
    [24, 8, 'Frosted Basalt Sea-Stack'],
    [5, 18, 'Glacial Ice-Shelf Pillar'],
    [6, 18, 'Glacial Ice-Shelf Pillar'],
    [23, 18, 'Glacial Ice-Shelf Pillar'],
    [24, 18, 'Glacial Ice-Shelf Pillar'],
    [6, 27, 'Shipwreck Ribbing Barricade'],
    [7, 27, 'Shipwreck Ribbing Barricade'],
    [22, 27, 'Shipwreck Ribbing Barricade'],
    [23, 27, 'Shipwreck Ribbing Barricade'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Shallow turquoise tide channels across the shoals
  for (let y = 11; y <= 23; y++) {
    for (let x = 12; x <= 17; x++) {
      if (y === 16 || y === 17) continue; // dry ice causeway across center
      add({ x, y, terrain: 'water', label: 'Shallow Freezing Tide-Pool' });
    }
  }

  // Cracked frost rubble
  for (const [dx, dy] of [
    [9, 24], [10, 24], [19, 24], [20, 24],
    [11, 29], [18, 29],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Shattered Rime-Glass Shards' });
  }

  // Remaining shoal shelf with elevated glacier overlook ledges
  for (let y = 3; y <= 36; y++) {
    for (let x = 3; x <= 26; x++) {
      const elevated = (x >= 18 && x <= 22 && y >= 11 && y <= 15) || (x >= 7 && x <= 11 && y >= 25 && y <= 28);
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: elevated ? 5 : 0,
        label: elevated ? 'Elevated Glacier Reef Ledge (+5 ft)' : 'Rime-Glass Shoals Shelf',
      });
    }
  }

  return tiles;
}

export function buildBreakwaterPicketGrandMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer Azlanti rune-surge spillways (30×40 Grand Flip-Mat)
  for (let y = 0; y <= 39; y++) {
    for (let x = 0; x <= 29; x++) {
      if (x <= 2 || x >= 27 || y <= 2 || y >= 37) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -20,
          hazardDC: 33,
          hazardDamage: '3d10 electricity',
          label: 'Shattered Azlanti Rune-Surge Spillway',
        });
      }
    }
  }

  // Coral-encrusted Azlanti obelisks & sea-wall buttresses
  for (const [cx, cy, label] of [
    [5, 9, 'Coral-Encrusted Azlanti Obelisk'],
    [6, 9, 'Coral-Encrusted Azlanti Obelisk'],
    [23, 9, 'Coral-Encrusted Azlanti Obelisk'],
    [24, 9, 'Coral-Encrusted Azlanti Obelisk'],
    [5, 19, 'Glowing Cyan Breakwater Pylon'],
    [6, 19, 'Glowing Cyan Breakwater Pylon'],
    [23, 19, 'Glowing Cyan Breakwater Pylon'],
    [24, 19, 'Glowing Cyan Breakwater Pylon'],
    [13, 24, 'Half-Sunken Marble Gate Pier'],
    [16, 24, 'Half-Sunken Marble Gate Pier'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Waist-deep flanking surge channels
  for (let y = 11; y <= 27; y++) {
    add({ x: 4, y, terrain: 'water', label: 'Flooded Breakwater Surge Channel' });
    add({ x: 25, y, terrain: 'water', label: 'Flooded Breakwater Surge Channel' });
  }

  // Barnacle-crusted fallen masonry
  for (const [dx, dy] of [
    [10, 22], [11, 22], [18, 22], [19, 22],
    [12, 16], [17, 16],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', movementTerrainCause: 'rubble', label: 'Barnacle-Crusted Marble Rubble' });
  }

  // Open marble breakwater causeway (30×40)
  for (let y = 3; y <= 36; y++) {
    for (let x = 3; x <= 26; x++) {
      const raised = x >= 11 && x <= 18 && y >= 5 && y <= 10;
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: raised ? 5 : 0,
        label: raised ? 'Upper Breakwater Watch-Terrace (+5 ft)' : 'Sunken Azlanti Marble Sea-Wall',
      });
    }
  }

  return tiles;
}

export function buildBreakwaterClimaxColossalMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer abyssal tide-drop rim (36×48 Colossal Battlemat)
  for (let y = 0; y <= 47; y++) {
    for (let x = 0; x <= 35; x++) {
      if (x <= 3 || x >= 32 || y <= 3 || y >= 44) {
        add({
          x,
          y,
          terrain: 'hazard',
          elevationFt: -30,
          hazardDC: 34,
          hazardDamage: '3d12 bludgeoning',
          label: 'Abyssal Breakwater Tide-Drop',
        });
      }
    }
  }

  // Four grand Azlanti mooring pylon clusters providing tactical cover
  for (const [cx, cy, label] of [
    [6, 10, 'First Age Rune-Engraved Breakwater Pylon'],
    [7, 10, 'First Age Rune-Engraved Breakwater Pylon'],
    [28, 10, 'First Age Rune-Engraved Breakwater Pylon'],
    [29, 10, 'First Age Rune-Engraved Breakwater Pylon'],
    [6, 22, 'Flooded Spire Signal Arch'],
    [7, 22, 'Flooded Spire Signal Arch'],
    [28, 22, 'Flooded Spire Signal Arch'],
    [29, 22, 'Flooded Spire Signal Arch'],
    [7, 33, 'Shattered Azlanti Harbor Bastion'],
    [8, 33, 'Shattered Azlanti Harbor Bastion'],
    [27, 33, 'Shattered Azlanti Harbor Bastion'],
    [28, 33, 'Shattered Azlanti Harbor Bastion'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  // Flooded outer mooring canals
  for (let y = 12; y <= 35; y++) {
    add({ x: 5, y, terrain: 'water', label: 'Deep Mooring Surge Canal' });
    add({ x: 30, y, terrain: 'water', label: 'Deep Mooring Surge Canal' });
  }

  // Cracked marble slabs around the central dais steps
  for (const [dx, dy] of [
    [11, 27], [12, 27], [23, 27], [24, 27],
    [11, 17], [24, 17],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', label: 'Tide-Cracked Spire Flagstones' });
  }

  // Sweeping open plaza with elevated central Azlanti mooring dais (+5 ft)
  for (let y = 4; y <= 43; y++) {
    for (let x = 4; x <= 31; x++) {
      const onDais = x >= 13 && x <= 22 && y >= 19 && y <= 25;
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: onDais ? 5 : 0,
        label: onDais
          ? 'Azlanti Breakwater Mooring Dais (+5 ft)'
          : 'Drowned Spire Harbor Plaza',
      });
    }
  }

  return tiles;
}
