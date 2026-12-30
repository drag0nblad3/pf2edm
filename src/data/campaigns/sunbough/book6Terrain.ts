import type { GridTile } from '../../../types/pf2e';
import { SUNBOUGH_BOOK6_MAPS } from './maps';

type Tile = Omit<GridTile, 'x' | 'y'>;
type Rect = readonly [number, number, number, number];
type Layer = readonly [Tile, readonly Rect[]];
type MapKey = Exclude<keyof typeof SUNBOUGH_BOOK6_MAPS, 'endlessTableOverview'>;

const open = (floorMaterial: Tile['floorMaterial'], elevationFt = 0): Tile => ({ terrain: 'open', floorMaterial, elevationFt });
const stone = open('stone'), wood = open('wood'), earth = open('earth');
const wall = (label = 'Interior Stone Partition'): Tile => ({ terrain: 'wall', label, floorMaterial: 'stone', blocksLight: true });
const timber: Tile = { ...wall('Interior Timber Partition'), floorMaterial: 'wood' };
const cover = (label: string, floorMaterial: Tile['floorMaterial'] = 'stone'): Tile => ({ terrain: 'cover', label, floorMaterial });
const rubble: Tile = { terrain: 'difficult', floorMaterial: 'stone', label: 'Loose masonry and debris', ancestryTerrainCause: 'stone', movementTerrainCause: 'rubble' };
const brush: Tile = { terrain: 'difficult', floorMaterial: 'earth', label: 'Dense garden growth', ancestryTerrainCause: 'foliage', movementTerrainCause: 'underbrush' };
const ash: Tile = { terrain: 'difficult', floorMaterial: 'other', label: 'Deep loose ash' };
const bog: Tile = { terrain: 'greater_difficult', floorMaterial: 'earth', label: 'Slick mold bog', ancestryTerrainCause: 'bog' };
const acid = (label: string, damage = '6d6 acid'): Tile => ({ terrain: 'hazard', floorMaterial: 'stone', label, hazardKind: 'environmental', hazardDamage: damage, hazardSaveType: 'reflex' });
const layer = (tile: Tile, ...rects: Rect[]): Layer => [tile, rects];

// Coordinates on the published map grids. Keep corridors and encounter
// staging areas traversable; terrain describes the art rather than replacing
// the encounter's existing objectives and creature mechanics.
const layouts: Readonly<Record<MapKey, readonly Layer[]>> = {
  theBarb: [
    layer(brush,[0,0,2,5],[0,10,3,15],[4,14,8,15],[18,0,23,2],[21,13,23,15]),
    layer(wall(),[3,1,9,1],[3,2,3,6],[9,2,9,4],[4,6,6,6],[10,4,15,4],[17,4,22,4],[22,5,22,11],[17,12,22,12],[10,13,16,13]),
    layer(acid('Venom pool','4d6 poison'),[6,3,8,5]),
    layer(cover('Laboratory workbenches','wood'),[11,5,14,6]),
    layer({ terrain:'wall', label:'Staple iron bars', floorMaterial:'metal' },[19,6,20,8]),
    layer(cover('Summoning apparatus'),[11,10,11,10],[15,10,15,10],[11,12,11,12]),
  ],
  proteaGrounds: [
    layer(brush,[0,0,3,3],[0,8,2,12],[0,14,8,17],[15,14,17,17],[22,0,23,17],[11,7,14,8],[15,10,16,12]),
    layer(cover('Raised planting beds'),[4,0,5,1],[5,11,7,11],[14,2,15,4],[20,3,21,5]),
    layer(cover('Large tree roots','earth'),[4,8,6,10]),
    layer({ terrain:'water', shallowWater:true, floorMaterial:'stone',label:'Reflecting fountain' },[15,8,16,9]),
    layer(wall(),[18,3,21,3],[21,6,21,11]),
    layer(open('stone',5),[9,0,12,3]),
    layer(open('stone',2.5),[13,0,13,3]),
  ],
  proteaUpper: [
    layer(brush,[0,0,2,5],[0,14,2,15],[8,0,11,2],[8,12,11,15]),
    layer(wall(),[3,0,3,4],[8,0,8,4],[8,11,8,15],[12,1,13,1],[21,3,22,4],[22,12,22,13],[12,14,20,14]),
    layer(cover('Terrace planters'),[3,6,4,6],[4,11,4,12],[6,0,7,1]),
    layer(open('stone',5),[11,5,21,11]),
    layer(open('stone',2.5),[10,6,10,10],[11,4,20,4],[11,12,20,12]),
    layer(cover('Central gallery ornament'),[15,8,16,8]),
  ],
  pottedPlant: [
    layer(wood,[0,0,17,17]),
    layer(brush,[2,1,12,4],[0,4,5,12],[6,5,8,7],[0,13,2,15]),
    layer(cover('Terracotta planter rim'),[0,0,4,1],[0,2,1,3]),
    layer(cover('Cottage roof','stone'),[12,11,15,13]),
    layer(rubble,[9,14,10,16],[15,14,16,15]),
  ],
  theDrum: [
    layer(wood,[0,0,23,15]),
    layer(open('other',5),[3,2,8,10],[4,11,7,12]),
    layer({ terrain:'difficult', floorMaterial:'wood', elevationFt:2.5, label:'Taut drum ropes' },[9,3,12,11],[13,5,13,10]),
    layer(cover('Carved drum frame','wood'),[2,3,2,10],[5,1,8,1],[4,13,10,13],[18,9,21,12]),
    layer(open('wood',2.5),[14,9,17,11]),
  ],
  ashDesert: [
    layer(ash,[0,0,31,17]),
    layer(earth,[9,5,21,12],[3,7,9,9],[18,13,24,14],[22,6,28,12]),
    layer(cover('Caravan crates','wood'),[2,5,3,7],[5,4,6,5],[8,1,9,2]),
    layer(cover('Wrecked brass snuffbox','metal'),[4,9,8,12]),
    layer(cover('Scattered wreckage','wood'),[7,13,10,14]),
    layer(cover('Colossal signet rim','metal'),[21,6,21,11],[23,4,28,4],[30,6,30,12],[23,14,28,14]),
    layer(rubble,[24,6,25,7],[27,11,28,12]),
  ],
  gourdFortress: [
    layer(wood,[0,0,23,17]),
    layer(bog,[19,5,23,17],[16,10,18,17],[12,16,15,17]),
    layer(open('other',2.5),[8,4,17,7],[7,8,16,13],[8,14,14,14]),
    layer(cover('Thick gourd rind','other'),[10,2,15,2],[17,4,18,8],[17,10,17,12],[8,13,10,13]),
    layer(timber,[3,1,7,1],[2,3,2,5],[3,6,5,6]),
    layer(cover('Royal chamber furnishings','wood'),[4,4,5,4]),
  ],
  acidLakeshore: [
    layer(wood,[6,0,10,23]),
    layer(brush,[0,0,5,6],[0,7,2,14],[0,16,5,23]),
    layer(cover('Giant mushroom cluster','earth'),[3,4,4,5],[4,13,5,15],[1,20,2,21]),
    layer(bog,[10,0,11,8],[10,12,11,23]),
    layer(acid('Acid lake'),[12,0,17,8],[15,9,17,12],[11,13,17,15],[12,16,17,23]),
    layer(acid('Acid-lake shallows'),[12,9,14,12]),
  ],
  greenhouseRescue: [
    layer(acid('Advancing acid pool'),[2,2,8,5],[2,6,5,7]),
    layer(wall(),[1,1,22,1],[1,2,1,12],[1,12,6,12],[8,12,12,12],[23,2,23,30],[1,30,22,30]),
    layer(cover('Supply crates','wood'),[14,2,17,2],[20,3,21,5]),
    layer(rubble,[13,7,16,9],[18,8,21,13],[13,18,16,21],[18,23,21,29]),
    layer(brush,[2,18,3,28],[5,18,6,27],[8,18,9,28],[11,18,12,28],[2,13,4,14],[10,13,11,14]),
    layer(cover('Greenhouse supports','metal'),[13,6,13,6],[17,10,17,11],[22,17,22,19],[17,27,17,28]),
  ],
  roofAndSky: [
    layer(open('wood',10),[0,0,10,31]),
    layer(open('earth',-10),[11,0,13,31]),
    layer(open('stone',10),[14,0,23,31]),
    layer(open('wood',10),[9,9,15,10],[9,22,15,23]),
    layer({ ...rubble, floorMaterial:'wood', elevationFt:10 },[1,6,4,9],[2,18,4,20],[1,27,3,29]),
    layer({ ...cover('Roof ridge','wood'), elevationFt:10 },[4,0,4,3],[5,15,9,15],[4,24,4,26]),
    layer(open('stone',15),[19,2,22,5]),
    layer(open('stone',12.5),[19,6,22,6]),
    layer({ ...cover('Terrace palms','earth'), elevationFt:10 },[14,0,16,1],[22,11,23,13],[14,29,17,31]),
  ],
  holdingLine: [
    layer(brush,[6,0,8,5],[5,8,8,14],[6,17,8,25],[5,28,9,31],[14,0,15,5],[15,8,17,14],[14,18,17,25]),
    layer(timber,[0,0,4,3],[0,9,3,18],[0,24,2,28],[0,30,6,31],[19,0,23,3],[21,9,23,13],[20,18,23,21],[19,29,21,31]),
    layer(cover('Garden retaining wall'),[5,7,7,7],[16,7,18,7],[4,22,4,24],[18,22,19,24]),
  ],
  topplingTower: [
    layer(brush,[0,0,8,6],[16,0,22,5],[0,16,3,24],[20,18,23,24],[13,26,23,31]),
    layer(rubble,[5,9,8,12],[15,11,18,13],[4,17,7,19],[9,20,15,22],[16,17,18,19]),
    layer(wall(),[10,8,12,12],[10,16,12,17]),
    layer(cover('Tower masonry and buttress'),[9,7,10,7],[13,7,14,9],[13,16,14,18]),
    layer(timber,[0,25,4,31]),
  ],
  theSunCircle: [
    layer(brush,[0,0,2,23],[3,5,6,18],[5,20,12,23],[7,0,12,2],[25,0,35,2],[30,4,35,7],[31,10,35,15],[30,18,35,23],[23,22,28,23]),
    layer(cover('Ancient trees','earth'),[5,3,6,3],[3,17,4,18],[32,3,33,4],[32,20,33,21]),
    layer(open('stone',2.5),[14,9,21,14],[15,8,20,8],[15,15,20,15]),
  ],
  mindOfSovereign: [
    layer(rubble,[2,2,7,4],[8,9,11,11],[13,2,16,4],[19,8,20,10],[25,5,28,10]),
    layer(cover('Broken temple pillars'),[5,5,7,7],[12,6,13,8],[19,5,21,6],[25,10,26,11]),
    layer(acid('Caustic river'),[0,14,6,16],[7,15,11,17],[12,15,19,18],[20,14,27,17],[28,12,29,15]),
    layer(cover('Exposed roots','earth'),[0,18,4,19],[24,18,29,19]),
  ],
};

function buildTerrain(key: MapKey): GridTile[] {
  const { gridWidth, gridHeight } = SUNBOUGH_BOOK6_MAPS[key];
  const tiles: GridTile[] = [];
  for (let y = 0; y < gridHeight; y++) for (let x = 0; x < gridWidth; x++) tiles.push({ ...stone, x, y });
  for (const [tile, rects] of layouts[key]) for (const [left, top, right, bottom] of rects) {
    if (left < 0 || top < 0 || right >= gridWidth || bottom >= gridHeight || left > right || top > bottom) throw new Error('Invalid Book 6 terrain rectangle: ' + key);
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) tiles[y * gridWidth + x] = { ...tile, x, y };
  }
  return tiles;
}

export const BOOK6_TERRAIN = Object.fromEntries((Object.keys(layouts) as MapKey[]).map(key => [key, buildTerrain(key)])) as Record<MapKey, GridTile[]>;
