import type { GridTile } from '../../../types/pf2e';
import { createTerrainTileBuilder } from './terrainTileBuilder';

/**
 * 24x32 (3:4 portrait) Aroden's Arch Inner Beacon Gearworks Landing & Iris-Doors Flip-Mat.
 * Aligned to sluice_gate_gearworks artwork (24 columns x 32 rows).
 */
export function buildSluiceGateGearworksFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Central octagonal carved marble deck (+2.5 ft, x=4..19, y=8..22)
  const isOctagonDeck = (x: number, y: number) =>
    x >= 4 && x <= 19 && y >= 8 && y <= 22 && Math.abs(x - 11.5) + Math.abs(y - 15.5) <= 10.5;
  // East stone causeway bridge entering the chamber (x=18..23, y=14..17)
  const isEastBridge = (x: number, y: number) => x >= 18 && x <= 23 && y >= 14 && y <= 17;
  // Southern gearworks marble floor apron (x=9..23, y=22..31)
  const isSouthGearworksDeck = (x: number, y: number) => x >= 9 && x <= 23 && y >= 22 && y <= 31;

  // Curved northern & western subterranean bulkhead walls with twin bronze iris-doors
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (isEastBridge(x, y) || isSouthGearworksDeck(x, y) || isOctagonDeck(x, y)) continue;
      const dx = x - 11.5;
      const dy = y - 14.5;
      const dist = Math.hypot(dx, dy);
      if ((y <= 14 && dist > 11.2) || (y > 14 && x <= 8 && dist > 11.8)) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Submerged Azlanti Bulkhead Wall' });
      }
    }
  }

  // Central glowing Azlanti cyan crystal conduit core (x=10..13, y=14..17)
  for (const [cx, cy] of [
    [11, 15], [12, 15], [11, 16], [12, 16],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', elevationFt: 2.5, blocksLight: false, label: 'Glowing Azlanti Beacon Crystal Core' });
  }

  // Exposed interlocking bronze clockwork gears beneath open floor grating (Difficult Terrain, x=12..19, y=18..28)
  for (let x = 12; x <= 19; x++) {
    for (let y = 18; y <= 28; y++) {
      if (x === 19 && y <= 20) continue;
      add({ x, y, terrain: 'difficult', elevationFt: 2.5, label: 'Grinding Bronze Clockwork Gears (+2.5 ft)' });
    }
  }

  // Pressurized brass steam-manifold vents along the lower-left and lower-right gear pit (Hazard)
  for (const [hx, hy] of [
    [11, 24], [11, 26], [21, 23],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 22,
      hazardDamage: '2d6 bludgeoning',
      label: 'Pressurized Steam-Manifold Vent',
    });
  }

  // Walkable raised central octagonal deck (+2.5 ft), east causeway bridge, and southern gearworks deck
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (isEastBridge(x, y)) {
        add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'East Stone Causeway Landing (+2.5 ft)' });
      } else if (isOctagonDeck(x, y) || isSouthGearworksDeck(x, y)) {
        add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Azlanti Gearworks Marble Deck (+2.5 ft)' });
      }
    }
  }

  // Surrounding circular recessed seawater sluice channel (Water)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Recessed Seawater Sluice Channel' });
    }
  }

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Sunken Beacon of Aroden's Arch Outer Ring Flip-Mat.
 * Aligned to aroden_beacon_battlemap artwork (24 columns x 32 rows).
 */
export function buildArodenBeaconFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  const isCentralOctagon = (x: number, y: number) =>
    x >= 7 &&
    x <= 16 &&
    y >= 11 &&
    y <= 20 &&
    Math.abs(x - 11.5) + Math.abs(y - 15.5) <= 7.5;

  const isStoneStructure = (x: number, y: number) => {
    if (isCentralOctagon(x, y)) return true;
    // Cardinal & diagonal stone bridges
    if (x >= 11 && x <= 12 && y >= 8 && y <= 10) return true; // North stub
    if (x >= 15 && x <= 17 && y >= 9 && y <= 12) return true; // NE intact bridge
    if (x >= 17 && x <= 23 && y >= 15 && y <= 17) return true; // East intact causeway
    if (x >= 11 && x <= 12 && y >= 21 && y <= 27) return true; // South bridge
    // Outer broken ring bastions
    if (x >= 10 && x <= 13 && y >= 1 && y <= 7) return true; // North shrine pier
    if (x >= 3 && x <= 7 && y >= 6 && y <= 11) return true; // NW tidal pool bastion
    if (x >= 17 && x <= 21 && y >= 6 && y <= 11) return true; // NE rubble bastion
    if (x >= 1 && x <= 3 && y >= 13 && y <= 18) return true; // West broken arch
    if (x >= 3 && x <= 7 && y >= 20 && y <= 25) return true; // SW tidal pool bastion
    if (x >= 9 && x <= 14 && y >= 23 && y <= 27) return true; // South landing platform
    if (x >= 16 && x <= 21 && y >= 20 && y <= 25) return true; // SE ruined bastion
    return false;
  };

  // Central glowing beacon core housing (Cover)
  for (const [cx, cy] of [
    [11, 15], [12, 15], [11, 16], [12, 16],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Glowing Azlanti Beacon Lantern' });
  }

  // Exposed bronze clockwork gear-train on SE central platform (Difficult Terrain)
  for (const [gx, gy] of [
    [13, 17], [14, 17], [13, 18], [14, 18],
  ] as Array<[number, number]>) {
    add({ x: gx, y: gy, terrain: 'difficult', elevationFt: 2.5, label: 'Grinding Bronze Clockwork Gears (+2.5 ft)' });
  }

  // Pressurized ballast surge vents (Hazard)
  for (const [hx, hy] of [
    [9, 13], [14, 13], [9, 18],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 22,
      hazardDamage: '2d6 bludgeoning',
      label: 'Pressurized Ballast Surge Vent',
    });
  }

  // Fallen Azlanti columns & masonry rubble (Cover)
  for (const [cx, cy, label] of [
    [6, 12, 'Toppled Azlanti Column'],
    [18, 9, 'Crumbled NE Bastion Parapet'],
    [19, 9, 'Crumbled NE Bastion Parapet'],
    [8, 25, 'Mossy Causeway Pillar'],
    [18, 22, 'Broken Signal Finial'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Raised central octagonal deck (+2.5 ft)
  for (let y = 11; y <= 20; y++) {
    for (let x = 7; x <= 16; x++) {
      if (isCentralOctagon(x, y)) {
        add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Azlanti Beacon Core Deck (+2.5 ft)' });
      }
    }
  }

  // Surrounding swirling Inner Sea tide channels (Water)
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (!isStoneStructure(x, y)) {
        add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Swirling Inner Sea Surge Channel' });
      }
    }
  }

  return tiles;
}

/**
 * 24x32 (3:4 portrait) Submerged Azlanti Relay Vault Flip-Mat.
 * Aligned to aroden_vault_battlemap artwork (24 columns x 32 rows).
 */
export function buildArodenVaultFlipMatTiles(): GridTile[] {
  const { tiles, add } = createTerrainTileBuilder();

  // Outer curved colonnade walls
  for (let y = 0; y <= 31; y++) {
    add({ x: 0, y, terrain: 'wall', blocksLight: true, label: 'Submerged Vault Colonnade Wall' });
    add({ x: 23, y, terrain: 'wall', blocksLight: true, label: 'Submerged Vault Colonnade Wall' });
  }
  for (let x = 1; x <= 22; x++) {
    if (x < 9 || x > 14) {
      add({ x, y: 0, terrain: 'wall', blocksLight: true, label: 'North Submerged Colonnade Arch' });
      add({ x, y: 1, terrain: 'wall', blocksLight: true, label: 'North Submerged Colonnade Arch' });
    }
    add({ x, y: 29, terrain: 'wall', blocksLight: true, label: 'South Submerged Colonnade Wall' });
    add({ x, y: 30, terrain: 'wall', blocksLight: true, label: 'South Submerged Colonnade Wall' });
    add({ x, y: 31, terrain: 'wall', blocksLight: true, label: 'South Submerged Colonnade Wall' });
  }

  // Central cyan Azlanti Resonance Crystal (Cover)
  for (const [cx, cy] of [
    [11, 15], [12, 15], [11, 16], [12, 16],
  ] as Array<[number, number]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label: 'Aroden’s Arch Resonance Crystal' });
  }

  // Raised central octagonal crystal dais (+2.5 ft)
  for (let y = 13; y <= 18; y++) {
    for (let x = 9; x <= 14; x++) {
      add({ x, y, terrain: 'open', elevationFt: 2.5, label: 'Octagonal Resonance Pedestal (+2.5 ft)' });
    }
  }

  // Arcing harmonic floor conduits near the north sunbeam bridge (Hazard)
  for (const [hx, hy] of [
    [10, 10], [13, 10],
  ] as Array<[number, number]>) {
    add({
      x: hx,
      y: hy,
      terrain: 'hazard',
      hazardDC: 22,
      hazardDamage: '2d6 electricity',
      label: 'Overloaded Astrolabe Arc-Conduit',
    });
  }

  // Coral-encrusted astrolabe pillars (Cover)
  for (const [cx, cy, label] of [
    [5, 11, 'Coral-Draped Zodiac Pillar'],
    [18, 11, 'Coral-Draped Zodiac Pillar'],
    [5, 20, 'Shattered Astrolabe Spur'],
    [18, 20, 'Shattered Astrolabe Spur'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', blocksLight: false, label });
  }

  // Cracked golden zodiac masonry & ankle-deep wash (Difficult Terrain)
  for (const [dx, dy] of [
    [7, 13], [16, 13], [7, 18], [16, 18],
  ] as Array<[number, number]>) {
    add({ x: dx, y: dy, terrain: 'difficult', elevationFt: 0, label: 'Cracked Zodiac Inlay & Slippery Coral' });
  }

  // Circular astrolabe stone ring + four cardinal bridges
  const isVaultStone = (x: number, y: number) => {
    const dx = x - 11.5;
    const dy = y - 15.5;
    if (dx * dx + dy * dy <= 64) return true; // Circular golden astrolabe floor
    if (x >= 11 && x <= 12 && y >= 6 && y <= 25) return true; // North & South bridges
    if (y >= 15 && y <= 16 && x >= 2 && x <= 21) return true; // West & East bridges
    return false;
  };

  for (let y = 2; y <= 28; y++) {
    for (let x = 1; x <= 22; x++) {
      if (!isVaultStone(x, y)) {
        add({ x, y, terrain: 'water', elevationFt: -2.5, label: 'Deep Swirling Relay Vault Moat' });
      }
    }
  }

  return tiles;
}

