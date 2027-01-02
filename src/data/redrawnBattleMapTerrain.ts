import {
  brush, buildBattleMapTerrain, cells, cover, difficult, disc, drop, earth, hazard, layer, open, rock, row, rubble, stone, wall, water, wood,
  type BattleMapTerrain, type Layout, type Rect, type Tile,
} from './battleMapLayout';

/**
 * Terrain, starting squares and lamps read off the repainted campaign maps, by
 * battlemap index id. Fights that use one of these paintings take their tiles
 * and starting squares from here, so the rules match the picture; a map with no
 * fight of its own goes to the live DM with the same terrain.
 */
type RedrawnMap = Layout & { cols: number; rows: number };

const crumbled = wall('Crumbled Cairnlands Wall'), tower = wall('Ruined Watch-Tower Wall'), fort = wall('Crumbled Watch-Fort Wall');
const desertWall = wall('Ruined Curtain Wall'), obelisk = wall('Carved ceremonial obelisk');
const prop = (label: string): Tile => cover(label, 'wood');
const block = (label: string): Tile => cover(label);
/** A danger the fight itself explains; the map adds no damage of its own. */
const marked = (label: string): Tile => ({ terrain: 'hazard', label, floorMaterial: 'stone' });
/** Cells inside the outer ellipse and outside the inner one. */
const ring = (cx: number, cy: number, rx: number, ry: number, thick = 1): Rect[] => {
  const inner = new Set(disc(cx, cy, rx - thick, ry - thick).flatMap(([x0, y, x1]) => Array.from({ length: x1 - x0 + 1 }, (_, i) => `${x0 + i},${y}`)));
  return disc(cx, cy, rx, ry).flatMap(([x0, y, x1]) => Array.from({ length: x1 - x0 + 1 }, (_, i): Rect => [x0 + i, y, x0 + i, y]).filter(([x]) => !inner.has(`${x},${y}`)));
};

const MAPS: Readonly<Record<string, RedrawnMap>> = {
  'cairnlands-watchroad': {
    cols: 24, rows: 32, base: earth,
    layers: [
      layer(stone, [8, 0, 10, 31], [7, 9, 9, 13], [9, 15, 14, 18], [19, 11, 20, 12]),
      layer(brush, [4, 10, 6, 12], [4, 21, 6, 23], [10, 9, 11, 12]),
      layer(rubble, [0, 15, 4, 18], [0, 11, 2, 12], [4, 7, 7, 9], [10, 7, 12, 8], [14, 7, 17, 11], [20, 13, 23, 14], [15, 21, 19, 22], [14, 26, 19, 29], [3, 25, 5, 29]),
      layer(crumbled, [0, 6, 2, 10], [0, 13, 2, 13], [0, 19, 3, 19], [0, 20, 2, 24]),
      layer(rock, [12, 8, 12, 13], [12, 19, 12, 25], [0, 25, 2, 29], [6, 28, 6, 29], [5, 29, 5, 30]),
      layer(tower, [13, 6, 13, 14], [14, 6, 19, 6], [19, 4, 23, 9], [18, 8, 18, 10], [19, 10, 20, 10], [14, 12, 17, 12], [21, 11, 23, 13]),
      layer(fort, [13, 18, 13, 24], [14, 20, 15, 20], [16, 21, 17, 21], [15, 23, 19, 25], [20, 23, 23, 28], [23, 17, 23, 17], [22, 18, 22, 19], [19, 20, 21, 20]),
      layer(prop('Fallen trunk'), [11, 14, 12, 14]),
      cells(prop('Dead tree'), [2, 2], [22, 1], [17, 4]),
      cells(block('Standing Survey Stone'), [16, 14], [19, 14], [15, 15], [15, 17], [16, 18], [19, 18]),
      layer({ ...hazard('First Age Brass Survey Stake', '2d6 sonic'), hazardDC: 20 }, [17, 16, 18, 17]),
      layer(prop('Overturned Pilgrim Wagon'), [5, 14, 8, 18]),
      layer(prop('Spilled Barrels & Crates'), [5, 13, 7, 13], [5, 19, 7, 19], [6, 20, 6, 20], [9, 19, 9, 19], [17, 27, 17, 27], [3, 30, 4, 30], [6, 30, 6, 30]),
      layer(difficult('Scattered cargo', undefined, 'stone'), [9, 15, 9, 17], [4, 17, 4, 17]),
    ],
    heroes: [[8, 27], [9, 27], [10, 27], [11, 27]], foes: [[11, 16]],
  },
  'drowned-spire-breakwater': {
    cols: 30, rows: 40, base: water(false), light: 'dim',
    layers: [
      layer(stone, ...disc(15, 11, 9.4)),
      layer(wall('Crenellated Sea-Tower Parapet'), ...ring(15, 11, 9.4, 9.4).filter(([, y]) => y <= 15 && y !== 10 && y !== 11)),
      layer(water(false), [5, 10, 7, 11], [22, 10, 24, 11], [9, 17, 11, 17], [9, 18, 10, 18]),
      layer(drop('Flooded Spire Shaft', 20), ...disc(15, 11, 2.6)),
      cells(block('Broken Azlanti Column'), [8, 5], [21, 5], [12, 3], [17, 3], [6, 8], [23, 8], [6, 13], [23, 13], [8, 16], [21, 16], [12, 18], [17, 18]),
      layer(stone, [13, 19, 16, 39]),
      layer(block('Causeway parapet'), ...[13, 16].flatMap((x): Rect[] => [[x, 20, x, 23], [x, 25, x, 25], [x, 30, x, 30], [x, 36, x, 37]])),
      layer(difficult('Breakwater boulders', 'rubble', 'stone'), [12, 20, 12, 38], [17, 20, 17, 38], [9, 25, 11, 27], [20, 27, 23, 29]),
      layer(difficult('Wrecked longboat', undefined, 'wood'), [3, 24, 7, 25], [20, 21, 22, 23], [5, 32, 8, 34], [21, 32, 25, 34]),
    ],
    heroes: [[14, 31], [15, 31], [14, 33], [15, 33], [14, 35], [15, 35]], foes: [[13, 4], [9, 13], [15, 15], [21, 13], [10, 15], [18, 15]], lamps: [[10, 14], [19, 14]],
  },
  'pharaoh-observatory': {
    cols: 24, rows: 32, base: earth,
    layers: [
      layer(stone, ...disc(11.9, 15.8, 10.4, 10.6), [11, 3, 12, 29], [0, 15, 23, 16]),
      layer(desertWall, ...ring(11.9, 15.8, 10.4, 10.6)),
      layer(desertWall, [10, 3, 10, 6], [13, 3, 13, 6], [10, 26, 10, 29], [13, 26, 13, 29], [0, 14, 2, 14], [0, 17, 2, 17], [21, 14, 23, 14], [21, 17, 23, 17]),
      layer(desertWall, [1, 2, 8, 2], [1, 3, 1, 7], [15, 2, 21, 2], [22, 2, 22, 8], [1, 23, 1, 28], [4, 29, 8, 29], [15, 29, 20, 29], [22, 24, 22, 29]),
      layer(stone, [11, 3, 12, 6], [10, 25, 13, 25], [11, 26, 12, 29], [0, 15, 3, 16], [20, 15, 23, 16]),
      layer(rock, [17, 0, 23, 1], [22, 3, 23, 5], [0, 29, 3, 31], [20, 29, 23, 31]),
      cells(block('Lens gallery column'), [9, 8], [14, 8], [8, 8], [15, 8], [6, 10], [17, 10], [5, 11], [18, 11], [4, 13], [19, 13], [4, 18], [19, 18], [5, 20], [18, 20], [6, 21], [17, 21], [8, 23], [15, 22], [9, 23], [14, 23]),
      layer(block('Fallen Azlanti masonry'), [9, 11, 10, 11], [7, 11, 8, 12], [6, 13, 7, 13], [14, 11, 15, 12], [16, 12, 16, 12], [7, 18, 7, 19], [8, 20, 10, 21], [16, 18, 17, 19], [14, 20, 15, 20]),
    ],
    heroes: [[10, 24], [11, 24], [12, 24], [13, 24], [11, 26], [12, 26]], foes: [[11, 8], [6, 15], [16, 15], [11, 14]],
  },
  'pillars-sun': {
    cols: 24, rows: 32, base: earth,
    layers: [
      layer(stone, [11, 5, 12, 27], [3, 15, 20, 16], ...disc(12, 16, 3.4)),
      layer(rock, [0, 0, 3, 3], [2, 0, 8, 2], [17, 0, 23, 1], [7, 5, 10, 6], [13, 4, 15, 6], [4, 7, 6, 7], [3, 8, 4, 9], [3, 10, 4, 10], [18, 7, 20, 8], [19, 9, 20, 11], [0, 11, 2, 14], [2, 19, 4, 21], [3, 22, 4, 24], [4, 25, 7, 26], [8, 26, 10, 27], [13, 26, 16, 27], [17, 24, 19, 25], [19, 21, 20, 23], [1, 17, 2, 18], [21, 12, 22, 14], [21, 17, 22, 20], [16, 6, 19, 7], [21, 2, 23, 6], [0, 27, 1, 31], [2, 29, 6, 31]),
      layer(obelisk, [8, 7, 9, 8], [17, 9, 18, 10], [4, 12, 5, 13], [19, 18, 20, 19], [5, 22, 6, 23], [14, 24, 15, 25]),
    ],
    heroes: [[11, 24], [12, 24], [10, 23], [13, 23], [11, 26], [12, 26]], foes: [[8, 10], [14, 10]],
  },
  'salvage-brig-deck': {
    cols: 24, rows: 32, base: { ...water(false, -5), label: 'Midnight Inner Sea Swell' }, light: 'dim',
    layers: [
      layer(wood, [11, 2, 12, 3], [10, 4, 13, 5], [9, 6, 14, 7], [8, 8, 15, 28], [9, 29, 14, 30]),
      layer({ ...open('wood', 5), label: 'Raised Bow Forecastle' }, [11, 3, 12, 3], [10, 4, 13, 5], [9, 6, 14, 7], [8, 8, 15, 9]),
      layer({ ...open('wood', 5), label: 'Raised Stern Quarterdeck' }, [8, 25, 15, 28], [9, 29, 14, 30]),
      layer({ ...open('wood', 2.5), label: 'Deck stairs' }, [8, 10, 9, 10], [14, 10, 15, 10], [8, 24, 9, 24], [14, 24, 15, 24]),
      layer({ ...hazard('Cracked Azlanti Tuning Prism (Sonic Discharge)', '2d6 sonic', 'wood'), hazardDC: 21 }, [11, 15, 12, 17]),
      layer(prop('Mast & Belaying Pins'), [11, 10, 12, 10], [11, 11, 12, 11], [11, 20, 12, 21]),
      layer(prop('Gunwale Ballista Mount'), [8, 14, 8, 18], [15, 14, 15, 14], [14, 15, 14, 16], [15, 18, 15, 18]),
      layer({ ...prop('Quarterdeck rail'), elevationFt: 5 }, [10, 25, 13, 25], [10, 29, 10, 29], [13, 29, 13, 29]),
      layer({ ...prop('Bow capstan'), elevationFt: 5 }, [11, 7, 12, 7]),
      layer(difficult('Snagged Rigging & Sea-Spray Slick', undefined, 'wood'), [8, 11, 9, 12], [14, 11, 15, 12], [8, 21, 9, 22], [14, 21, 15, 22]),
    ],
    heroes: [[10, 5], [13, 5], [10, 8], [13, 8]], foes: [[11, 27], [13, 27], [10, 18]], lamps: [[11, 15], [11, 29], [11, 5]],
  },
  'silent-sun-mesa': {
    cols: 24, rows: 32, base: earth,
    layers: [
      layer(stone, [9, 3, 14, 8]),
      layer(rock, [3, 12, 9, 14], [3, 16, 9, 18], [14, 12, 18, 14], [14, 16, 17, 17], [18, 14, 20, 15], [19, 10, 20, 12], [0, 0, 2, 2], [0, 12, 2, 15], [21, 10, 23, 14]),
      layer(wall('Azlanti resonator obelisk'), [11, 5, 12, 6]),
      cells(block('Bronze resonator brazier'), [9, 3], [14, 3], [9, 8], [14, 8]),
      layer(block('Mesa boulder'), [4, 2, 5, 3], [3, 10, 4, 11], [18, 10, 19, 10], [19, 2, 20, 3]),
      layer({ ...hazard('Torn primal rift', '2d10 force', 'earth'), hazardDC: 27 }, [0, 27, 3, 28], [3, 26, 6, 26], [6, 25, 8, 26], [8, 24, 11, 25], [12, 23, 13, 24], [13, 22, 15, 23], [15, 22, 18, 22], [18, 21, 19, 22], [20, 20, 23, 21], [20, 18, 20, 19], [3, 23, 3, 24], [4, 25, 4, 25]),
    ],
    heroes: [[8, 20], [10, 20], [12, 20], [7, 21], [9, 21], [11, 21]], foes: [[12, 8], [15, 9]], lamps: [[11, 7]],
  },
  'convergence-heralds-climax': {
    cols: 36, rows: 48, base: stone,
    layers: [
      layer({ ...hazard('Starstone Chasm Fire', '8d8 force'), hazardDC: 42 }, [0, 30, 35, 47]),
      layer(stone, [3, 30, 32, 31], [5, 32, 7, 32], [9, 32, 27, 33], [11, 34, 25, 34], [12, 35, 23, 36], [15, 37, 20, 37], [5, 39, 9, 41], [24, 40, 29, 42], [13, 46, 22, 47]),
      layer(rubble, [0, 13, 1, 18], [34, 13, 35, 18]),
      layer(wall('Starlit Chasm Balustrade'), [2, 13, 2, 18], [33, 13, 33, 18]),
      layer(wall('Starstone Ring Ward Wall'), [3, 1, 5, 3], [30, 1, 32, 3], [3, 5, 5, 7], [30, 5, 32, 7], [3, 9, 5, 11], [30, 9, 32, 11], [0, 0, 0, 12], [35, 0, 35, 12]),
      cells(block('Starstone brazier'), [8, 2], [27, 2], [8, 10], [27, 10]),
      cells(difficult('Fractured star mosaic', 'rubble', 'stone'), [12, 23], [13, 24], [22, 24], [23, 23], [10, 28], [25, 28]),
    ],
    heroes: [[15, 32], [17, 32], [20, 32], [15, 34], [17, 34], [20, 34]], foes: [[17, 7], [15, 11], [22, 12]],
  },
  'sunbough-map-b5-cathedral-upper-towers': {
    cols: 24, rows: 16, base: drop('Open air outside the towers', 60), light: 'dim',
    layers: [
      layer(wall(), [1, 3, 10, 12], [10, 6, 14, 6], [10, 9, 14, 9], ...disc(18, 8, 5.3), [16, 2, 19, 3]),
      layer(wood, [2, 4, 9, 11]), layer(stone, ...disc(18, 8, 4.2), [11, 7, 14, 8]),
      layer(marked('Deathly Dream Door Ward (Hazard 15 to A8)'), [10, 7, 10, 8]),
      layer(marked('Darkside Mirror (Spawns twisted reflections)'), [17, 3, 18, 3]),
      layer(prop('Sanctum shelves and tables'), [2, 4, 6, 4], [8, 4, 9, 4], [9, 5, 9, 6], [2, 5, 2, 6], [7, 9, 7, 10], [9, 10, 9, 11], [2, 8, 3, 8]),
      layer(difficult('Shattered sanctum tables & bone balustrade', undefined, 'wood'), [3, 5, 4, 6], [7, 5, 8, 6]),
      layer(wall(), [5, 11, 5, 11]),
      cells(prop('Arcanum shelves and lecterns'), [15, 5], [14, 6], [20, 5], [21, 5], [21, 7], [21, 8], [20, 10], [21, 10], [19, 11], [18, 11]),
    ],
    heroes: [[15, 9], [16, 10], [17, 10], [15, 8]], foes: [[18, 6], [19, 8]], lamps: [[6, 7], [18, 8]],
  },
  'cairnlands-wagon-camp': {
    cols: 24, rows: 32, base: earth, light: 'dim',
    layers: [
      layer(brush, [0, 8, 1, 10], [6, 3, 7, 4], [22, 20, 23, 23], [5, 26, 7, 28]),
      layer(rock, [0, 3, 1, 7], [20, 6, 23, 9], [21, 10, 21, 10], [0, 26, 4, 31], [5, 30, 8, 31], [0, 22, 2, 24]),
      layer(block('Burial cairn'), [4, 5, 6, 7]),
      layer(block('Moorland boulder'), [12, 7, 12, 7], [18, 8, 19, 8], [19, 2, 21, 2], [20, 26, 20, 27], [21, 27, 21, 27]),
      layer(prop('Circled wagon'), [9, 10, 12, 11], [15, 10, 18, 11], [6, 13, 7, 16], [20, 13, 21, 16], [7, 18, 9, 20], [18, 19, 20, 20], [17, 20, 18, 21], [11, 21, 14, 22]),
      cells(wall('Staple palisade'), [13, 10], [14, 10], [8, 11], [8, 12], [19, 12], [6, 17], [10, 21], [15, 21], [16, 21]),
      layer(prop('Camp stores'), [14, 13, 16, 13], [17, 14, 17, 14], [18, 15, 18, 15], [19, 17, 19, 17], [13, 20, 14, 20], [12, 20, 12, 20]),
      layer(difficult('Bedrolls and blankets'), [10, 13, 12, 13], [8, 15, 9, 16], [10, 18, 11, 19]),
      layer(prop('Log seat'), [12, 15, 12, 15], [15, 15, 15, 15], [12, 17, 12, 17], [15, 17, 15, 17]),
      layer(hazard('Campfire', '1d6 fire', 'earth'), [13, 16, 14, 16]),
    ],
    heroes: [[10, 26], [12, 26], [11, 28], [13, 28]], foes: [[11, 15], [16, 16], [13, 18], [15, 18], [12, 14], [17, 16]], lamps: [[13, 16]],
  },
  'pillars-sun-bridge-classic': {
    cols: 30, rows: 17, base: drop('Desert gorge', 60),
    layers: [
      layer(earth, [0, 0, 5, 16], [24, 0, 29, 16]), layer(stone, [0, 6, 29, 10]),
      layer(wall('Staple low stone wall'), [6, 5, 23, 5], [6, 11, 23, 11]),
      cells(block('Sphinx statue'), [8, 6], [12, 6], [17, 6], [21, 6], [8, 10], [12, 10], [17, 10], [21, 10]),
      layer(open('stone', 5), [2, 4, 4, 6], [2, 10, 4, 12], [25, 4, 27, 6], [25, 10, 27, 12]),
      cells({ ...block('Gate tower battlement'), elevationFt: 5 }, [2, 4], [4, 4], [2, 12], [4, 12], [25, 4], [27, 4], [25, 12], [27, 12]),
      cells(open('stone', 2.5), [3, 7], [1, 5], [3, 9], [1, 11], [26, 7], [28, 5], [26, 9], [28, 11]),
    ],
    heroes: [[1, 8], [2, 8], [1, 9], [2, 9]], foes: [[20, 8], [22, 7], [22, 9], [24, 8], [26, 8], [27, 8]],
  },
  'sphinx-river-docks-classic': {
    cols: 30, rows: 17, base: water(false),
    layers: [
      layer(water(true), [0, 14, 4, 16], [26, 14, 29, 16]), layer(earth, [0, 15, 3, 16], [27, 15, 29, 16]),
      layer(stone, [0, 4, 29, 8]), layer(open('stone', 5), [0, 0, 29, 3]),
      cells(open('stone', 2.5), [4, 4], [5, 4], [14, 4], [15, 4], [24, 4], [25, 4]),
      cells({ ...block('Temple column'), elevationFt: 5 }, ...[2, 3].flatMap((y) => [0, 2, 7, 9, 11, 13, 16, 18, 20, 22, 27, 29].map((x) => [x, y] as const))),
      layer({ ...prop('Terrace market stall'), elevationFt: 5 }, [6, 1, 13, 1], [16, 1, 23, 1]),
      layer(prop('Quayside market stall'), [0, 5, 3, 5], [6, 5, 13, 5], [17, 5, 18, 5], [20, 5, 23, 5], [26, 5, 29, 5]),
      cells(prop('Crates and amphorae'), ...[0, 5, 8, 9, 10, 13, 17, 20, 23, 25, 29].map((x) => [x, 7] as const)),
      layer(wood, [7, 9, 7, 13], [14, 9, 15, 13], [22, 9, 23, 13], [8, 10, 9, 13], [16, 10, 17, 13], [24, 10, 24, 13]),
      cells(prop('River barge mast'), [9, 11], [17, 11], [24, 11]),
    ],
    heroes: [[2, 6], [3, 6], [2, 7], [3, 7]], foes: [[14, 6], [16, 6], [19, 6], [22, 6], [24, 6], [15, 9]],
  },
  'oasis-terraces-classic': {
    cols: 30, rows: 17, base: earth, region: 'desert',
    layers: [
      layer(stone, ...disc(15, 3.2, 2.6), [12, 7, 16, 7]),
      layer(rock, [5, 1, 9, 1], [20, 1, 22, 1], [6, 4, 10, 4], [12, 5, 12, 5], [13, 6, 14, 6], [17, 5, 17, 5], [18, 4, 18, 4]),
      layer(water(false), [6, 5, 7, 7], [7, 8, 8, 10], [10, 6, 11, 8], [12, 8, 16, 10], [18, 6, 21, 8], [20, 9, 21, 9], [9, 11, 12, 12], [13, 12, 18, 13], [13, 14, 16, 14], [20, 10, 23, 12], [21, 13, 22, 13], [5, 12, 8, 13], [6, 14, 8, 14]),
      layer(earth, [13, 11, 15, 11]),
      cells(stone, [6, 8], [7, 7], [8, 7], [9, 8], [12, 8], [11, 9], [8, 12], [9, 12], [9, 13], [13, 12], [12, 13], [19, 11], [19, 12], [19, 13], [16, 5], [16, 6], [22, 4], [22, 5], [24, 8], [24, 12]),
      cells(wood, [10, 9], [9, 9], [9, 10], [8, 11], [17, 7], [17, 8], [17, 9], [18, 9], [18, 10]),
      cells(brush, [4, 5], [5, 6], [5, 10], [4, 13], [23, 8], [24, 10], [23, 14], [18, 15], [10, 14], [3, 9]),
      cells(block('Garden pillar'), [8, 2], [9, 2], [19, 2], [20, 2], [21, 2], [22, 2], [20, 4], [7, 3], [12, 3], [13, 4], [14, 5], [15, 5], [16, 4], [17, 3], [13, 1], [16, 1]),
    ],
    heroes: [[14, 15], [15, 15], [16, 15], [13, 16]], foes: [[14, 2], [16, 2], [14, 3], [16, 3], [13, 7], [18, 11]],
  },
  'grand-lodge-courtyard': {
    cols: 30, rows: 17, base: stone,
    layers: [
      layer(brush, [0, 0, 4, 2], [0, 12, 3, 16], [24, 0, 29, 5], [27, 11, 29, 16]),
      layer(wall('Living Evergreen Hedge Wall'), [23, 2, 23, 2], [24, 3, 24, 4], [25, 5, 25, 5], [25, 6, 29, 6], [26, 10, 29, 10], [26, 11, 26, 11], [25, 12, 25, 12], [24, 13, 24, 13], [23, 14, 23, 14], [24, 15, 24, 15], [25, 16, 25, 16], [8, 16, 13, 16], [9, 15, 9, 15], [17, 16, 21, 16], [20, 15, 20, 15]),
      layer(wall('Staple low stone wall'), [4, 3, 6, 3], [6, 2, 6, 2], [3, 4, 3, 4], [2, 5, 3, 5], [2, 6, 2, 11], [3, 11, 3, 12], [4, 13, 6, 13], [6, 14, 6, 14]),
      layer(open('stone', 5), [9, 0, 20, 0]), layer(open('stone', 2.5), [12, 1, 17, 2]),
      layer(wall('Staple low stone wall'), [9, 1, 10, 1], [19, 1, 20, 1]),
      layer(block('Stone lion'), [11, 1, 11, 2], [18, 1, 18, 2]),
      layer(water(true), ...disc(15, 8.5, 2.5)), layer(block('Armillary fountain sculpture'), [14, 8, 15, 8]),
      layer(prop('Supply cart and crates'), [22, 11, 24, 12], [22, 14, 22, 14], [23, 13, 23, 13]),
      layer(block('Garden bench'), [23, 4, 23, 5], [10, 15, 12, 15], [18, 15, 19, 15]),
      cells(block('Stone planter'), [22, 3], [24, 6], [7, 3], [7, 13], [13, 15], [17, 15]),
    ],
    heroes: [[14, 15], [15, 15], [14, 13], [15, 13]], foes: [[12, 4], [14, 3], [15, 3], [17, 4], [10, 5], [19, 5]],
  },
  'cairnlands-tower-seven': {
    cols: 30, rows: 17, base: earth, light: 'dim',
    layers: [
      layer(stone, [14, 9, 15, 16]),
      layer(wall('Bastion Curtain Wall'), [0, 3, 4, 4], [8, 3, 10, 4], [19, 3, 22, 4], [25, 3, 29, 4]),
      layer(wall('Staple iron bars'), [5, 4, 7, 4]),
      layer(tower, ...ring(15, 5, 3.9, 3.9)), layer(stone, ...disc(15, 5, 2.9), [14, 8, 15, 8], [15, 1, 15, 1]),
      layer(drop('Open cellar hatch', 10), [14, 3, 15, 3]),
      layer(rubble, [22, 5, 26, 6], [23, 3, 24, 4]),
      layer(crumbled, [2, 5, 2, 10], [3, 10, 6, 10], [9, 5, 9, 8], [12, 9, 12, 10], [17, 9, 17, 10], [12, 13, 12, 16], [17, 13, 17, 16]),
      layer(block('Burial cairn'), [2, 13, 3, 14], [5, 15, 5, 15]),
      layer(block('Moorland boulder'), [7, 12, 8, 12], [8, 16, 8, 16], [20, 8, 20, 8]),
      layer(prop('Camp logs and crates'), [23, 10, 24, 10], [22, 12, 22, 13], [23, 14, 24, 14], [22, 15, 23, 15], [27, 10, 27, 11], [28, 13, 28, 13], [26, 9, 26, 9], [25, 15, 27, 15]),
      cells(hazard('Campfire', '1d6 fire', 'earth'), [24, 12]),
    ],
    heroes: [[14, 14], [15, 14], [14, 16], [15, 16]], foes: [[13, 5], [16, 5], [14, 6], [16, 6], [15, 10], [6, 7]], lamps: [[24, 12], [15, 4]],
  },
  'amber-mortar-apothecary': {
    cols: 30, rows: 17, base: wall(), light: 'dim',
    layers: [
      layer(wood, [2, 1, 21, 15], [21, 9, 27, 15]), layer(stone, [22, 1, 27, 7]),
      layer({ ...wall('Staple timber wall'), floorMaterial: 'wood' }, [22, 0, 22, 5], [20, 8, 28, 8], [20, 8, 20, 10], [20, 12, 20, 15]),
      layer(wall(), [24, 1, 27, 2]),
      layer(prop('Apothecary counter and shelves'), [2, 5, 9, 6], [9, 2, 10, 4], [4, 1, 8, 2], [3, 2, 3, 2], [11, 2, 11, 3], [12, 1, 16, 2], [18, 1, 20, 2], [18, 3, 21, 4], [2, 7, 3, 10], [9, 8, 12, 10], [16, 8, 17, 11], [7, 14, 12, 15], [14, 14, 18, 15], [19, 13, 19, 13], [2, 12, 6, 15], [23, 9, 23, 9], [25, 10, 27, 13], [26, 14, 27, 15], [23, 3, 23, 3]),
      layer(difficult('Spilled bottles and broken crates', undefined, 'wood'), [13, 3, 17, 5], [18, 5, 19, 5], [21, 13, 24, 15], [24, 10, 24, 12]),
      layer(hazard('Burning reagents', '2d6 fire', 'wood'), [14, 4, 17, 5]),
    ],
    heroes: [[5, 8], [6, 8], [5, 10], [6, 10]], foes: [[14, 7], [18, 7], [14, 12], [18, 12], [24, 6], [23, 11]], lamps: [[15, 4], [6, 5], [25, 4]],
  },
  'sunbough-map-b5-mandibles-top-deck': {
    cols: 24, rows: 36, base: drop('Open sky', 60),
    layers: [
      layer(open('metal'), row(8, 10, 13), row(9, 9, 14), [8, 10, 15, 13], [7, 14, 16, 25], [3, 15, 5, 24], [18, 15, 20, 24], [6, 17, 6, 20], [17, 17, 17, 20]),
      layer(open('wood', 5), [7, 26, 16, 30], [8, 31, 15, 31], [10, 32, 13, 32]),
      layer(open('metal', 5), row(8, 10, 13), row(9, 9, 14)),
      layer(open('metal', 2.5), [8, 10, 9, 11], [14, 10, 15, 11]), layer(open('wood', 2.5), [7, 26, 8, 27], [15, 26, 16, 27]),
      layer(drop('Deck stairwell', 10), [8, 14, 9, 16], [14, 14, 15, 16], [8, 21, 9, 23], [14, 21, 15, 23]),
      layer(block('Airship mast and machinery'), [11, 17, 12, 18]),
      layer({ ...block('Airship mast and machinery'), elevationFt: 5 }, [11, 9, 12, 9], [11, 27, 12, 29]),
    ],
    heroes: [[9, 28], [10, 28], [13, 28], [14, 28]], foes: [[10, 12], [13, 12], [10, 19], [13, 19], [9, 12], [14, 13]],
  },
  'sunbough-map-b6-endless-table-overview': {
    cols: 24, rows: 16, base: wood,
    layers: [
      layer(block('Terracotta dish rim'), ...ring(5.3, 5, 3.6, 3.6)), layer(earth, ...disc(5.3, 5, 2.6)),
      layer(water(true), [3, 6, 4, 6]), layer(block('Giant snuffbox'), [6, 3, 7, 3]),
      layer(wall('Dried gourd wall'), [10, 3, 11, 6], [12, 3, 14, 6], [14, 2, 17, 4], [15, 5, 15, 5]),
      layer(wall('Terracotta pot wall'), [8, 12, 10, 14]),
      layer(block('Giant skull'), [15, 6, 16, 8]),
      layer(hazard('Spilled alchemical acid', '4d6 acid', 'wood'), [19, 3, 20, 3], [18, 4, 21, 4], [17, 5, 21, 6], [18, 7, 20, 7], [17, 8, 19, 8], [17, 9, 20, 11], [16, 11, 20, 12], [17, 13, 18, 13]),
      layer(brush, [7, 9, 14, 11], [7, 12, 7, 14], [11, 12, 12, 14]),
      layer(prop('Tabletop clutter'), [13, 11, 14, 12], [1, 12, 3, 15], [3, 9, 6, 11], [3, 12, 4, 13]),
    ],
    heroes: [[9, 2], [9, 3], [9, 4], [9, 5]], foes: [[15, 9], [15, 10], [15, 11], [16, 10], [15, 13], [14, 8]],
  },
};

export const REDRAWN_BATTLE_MAP_IDS: readonly string[] = Object.keys(MAPS);

const built = new Map<string, BattleMapTerrain>();
/** The terrain, starting squares and lamps of a redrawn campaign map, or nothing when the map keeps its authored fight. */
export function redrawnBattleMapTerrain(id: string): BattleMapTerrain | undefined {
  const map = MAPS[id];
  if (!map) return undefined;
  const ready = built.get(id) ?? buildBattleMapTerrain(id, map.cols, map.rows, map);
  built.set(id, ready);
  return ready;
}
/** The same terrain for a fight that is written around the map, which must exist. */
export const redrawnMap = (id: string): BattleMapTerrain => redrawnBattleMapTerrain(id) ?? (() => { throw new Error(`No redrawn terrain for ${id}`); })();
