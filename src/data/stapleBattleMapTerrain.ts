import type { CombatEncounterData, GridTile, MapLightSource } from '../types/pf2e';
import type { StapleBattleMap } from './stapleBattleMaps';

type Tile = Omit<GridTile,'x'|'y'>;
type Point = readonly [number,number];
/** Inclusive [left, top, right, bottom] cell bounds on the 40px source grid. */
type Rect = readonly [number,number,number,number];
type Layer = readonly [Tile, readonly Rect[]];
type Layout = {
  base: Tile;
  layers: readonly Layer[];
  heroes: readonly Point[];
  foes: readonly Point[];
  light?: CombatEncounterData['ambientLight'];
  lamps?: readonly Point[];
  region?: CombatEncounterData['naturalRegion'];
};

const open = (floorMaterial: Tile['floorMaterial'] = 'stone', elevationFt = 0):Tile => ({terrain:'open',floorMaterial,elevationFt});
const stone = open(), earth = open('earth'), wood = open('wood'), ice = open('ice');
const wall = (label='Staple stone wall'):Tile => ({terrain:'wall',label,blocksLight:true,floorMaterial:'stone'});
const rock = {...wall('Rock face'),naturalStone:true} as const;
const timber = {...wall('Staple timber wall'),floorMaterial:'wood'} as const;
const fence:Tile = {terrain:'wall',label:'Staple iron bars',floorMaterial:'metal'};
const cover = (label:string,floorMaterial:Tile['floorMaterial']='stone'):Tile => ({terrain:'cover',label,floorMaterial});
const difficult = (label:string, cause?:Tile['movementTerrainCause'],floorMaterial:Tile['floorMaterial']='earth'):Tile => ({
  terrain:'difficult',label,floorMaterial,...(cause?{movementTerrainCause:cause}:{}),
  ...(cause==='snow'?{ancestryTerrainCause:'snow' as const}:cause==='rubble'?{ancestryTerrainCause:'stone' as const}:cause==='underbrush'?{ancestryTerrainCause:'foliage' as const}:{})
});
const snow = difficult('Deep snow','snow'), rubble = difficult('Loose rubble','rubble','stone'), brush = difficult('Dense undergrowth','underbrush');
const slippery:Tile = difficult('Slippery ice',undefined,'ice');
const water = (shallow=false,elevationFt=0):Tile => ({terrain:'water',label:shallow?'Shallow water':'Deep water',floorMaterial:'stone',elevationFt,...(shallow?{shallowWater:true as const}:{})});
const drop = (label:string,depth:number):Tile => ({terrain:'open',label,floorMaterial:'stone',elevationFt:-depth});
const hazard = (label:string,damage:string,floorMaterial:Tile['floorMaterial']='stone'):Tile => ({terrain:'hazard',hazardKind:'environmental',hazardSaveType:'reflex',hazardDamage:damage,label,floorMaterial});
const layer = (tile:Tile,...rects:Rect[]):Layer => [tile,rects];
const row = (y:number,x0:number,x1:number):Rect => [x0,y,x1,y];
const cells = (tile:Tile,...p:Point[]):Layer => layer(tile,...p.map(([x,y])=>[x,y,x,y] as const));

// Authored from the actual gridless artwork, not the manifest's descriptive
// prose. Last layer wins, including floor material/elevation; no stale tile
// properties survive an overlap. Void/chasms use finite native elevation drops
// rather than an invented death mechanic. Damage DCs scale with encounter level.
const layouts: Readonly<Record<string,Layout>> = {
  'staple2-airship-sky-deck': {
    base:drop('Drop from airship',60), light:'bright',
    layers:[
      layer(wood,[3,8,20,13],[2,9,23,12],[6,7,18,7],row(14,5,19),row(10,24,26),row(11,24,26)),
      layer(open('wood',5),[2,9,6,12]), layer(open('wood',2.5),[7,9,7,12]),
      layer(cover('Deck cargo','wood'),[10,10,13,11],[15,10,16,11],[20,9,20,9],[20,12,20,12]),
      cells(cover('Helm and rigging','wood'),[4,10],[4,11],[22,10],[22,11],[9,8],[17,13]),
    ], heroes:[[8,9],[8,10],[8,11],[8,12]], foes:[[18,9],[18,11],[18,13],[21,10],[21,12],[16,12]],
  },
  'staple2-astral-floating-islands': {
    base:drop('Astral void',60), light:'bright',
    layers:[
      layer(stone,[2,2,8,6],[2,7,6,9],[1,4,1,5],[17,2,27,4],[20,5,27,9],[25,10,27,10],
        [10,7,18,14],[9,8,20,13],[11,6,17,6],[12,15,17,15],
        [2,13,5,19],[4,16,10,20],[1,18,3,19],[23,14,27,20],[20,17,22,20],[19,18,19,19]),
      layer(stone,row(6,7,8),row(7,8,10),row(8,9,11),row(6,21,22),row(7,19,21),row(8,18,19),
        row(14,9,11),row(15,8,10),row(16,7,9),row(14,18,20),row(15,19,21),row(16,20,23)),
      cells(cover('Fallen marble column'),[3,3],[6,4],[24,3],[26,5],[12,7],[16,7],[11,10],[19,11],[12,14],[16,14],[3,16],[7,19],[26,16]),
      cells(rubble,[2,7],[7,3],[21,3],[27,7],[10,13],[5,18],[23,20]),
      layer(open('stone',2.5),[13,10,16,12]),
    ], heroes:[[3,5],[4,5],[3,6],[4,6]], foes:[[12,8],[16,8],[18,10],[12,13],[17,13],[14,11]],
  },
  'staple2-blacksmith-smithy': {
    base:earth,light:'bright',
    layers:[
      layer(stone,[3,3,26,19]), layer(timber,[2,2,15,2],[2,3,2,14],[2,14,9,14],[16,2,16,8]),
      layer(wall('Staple low stone wall'),[17,2,26,2],[26,3,26,9],[26,14,26,19],[2,19,26,19],[2,15,2,18]),
      layer(hazard('Glowing forge','2d6 fire'),[5,4,6,6]),
      layer(cover('Forge anvil'),[10,7,11,7],[8,10,8,10]),
      layer(cover('Quenching trough'),[14,9,15,10],[10,13,11,13],[20,9,22,9]),
      layer(cover('Supply wagon','wood'),[18,15,21,17]),layer(cover('Weapon racks','wood'),[18,3,22,3],[24,18,25,18]),
      cells(cover('Barrels and supplies','wood'),[4,3],[3,12],[16,4],[23,5],[14,18]),
    ],heroes:[[11,17],[12,17],[11,18],[12,18]],foes:[[18,5],[20,6],[22,7],[18,11],[23,12],[17,13]], lamps:[[5,5]],
  },
  'staple2-canopy-treehouse-platforms': {
    base:drop('Forest canopy drop',40), light:'bright',
    layers:[
      layer(wood,[5,3,8,8],[4,5,10,7],[6,8,9,9],[19,3,23,8],[18,5,25,7],
        [5,14,9,19],[4,15,10,18],[21,14,25,19],[20,15,27,18],
        row(5,10,18),row(6,10,18),[7,9,7,14],[22,9,22,14],row(16,10,20),row(17,10,20)),
      layer({...wall('Staple tree trunk'),floorMaterial:'wood'},[6,4,7,6],[21,3,22,5],[6,15,7,17],[24,14,25,16]),
      cells(cover('Platform railing','wood'),[4,6],[9,4],[9,8],[18,7],[23,8],[4,17],[9,19],[20,17],[26,17]),
    ], heroes:[[5,7],[6,7],[7,7],[8,7]],foes:[[19,5],[20,6],[23,6],[24,6],[20,7],[22,7]],
  },
  'staple2-canyon-rope-bridge': {
    base:drop('Gorge floor',40),light:'bright',region:'mountain',
    layers:[
      layer(earth,[0,0,7,17],[0,7,9,11],[28,0,35,17],[26,7,35,11],row(5,7,8),row(6,7,9),row(7,25,27),row(12,27,28)),
      layer(wood,[9,8,26,10]),
      layer(water(false,-40),[15,0,17,7],[17,11,19,17]),
      layer(cover('Sandstone boulders','stone'),[0,4,3,6],[0,13,2,15],[31,3,34,5],[32,13,35,15]),
      layer(rubble,[6,5,7,6],[27,5,29,6],[6,12,7,13],[28,12,29,13]),
    ],heroes:[[4,8],[5,8],[4,10],[5,10]],foes:[[30,7],[32,7],[29,9],[32,9],[30,11],[33,11]],
  },
  'staple2-flooded-temple-ruins': {
    base:water(true), light:'dim',
    layers:[
      layer(stone,[0,0,4,9],[0,10,7,10],[0,11,1,14],[2,14,3,18],[2,18,9,20],[12,18,26,20],
        [4,2,10,4],[14,2,26,4],[26,4,27,17],[10,10,12,17],[14,17,25,18]),
      layer(open('stone',5),[16,2,22,6]),layer(open('stone',2.5),[17,7,20,7]),
      layer(wall('Staple ruined stone wall'),[0,1,1,8],[2,2,2,6],[4,1,9,1],[26,1,27,2],[28,8,28,11],[27,19,28,20],[13,19,13,20]),
      layer(water(false),[17,10,24,16],[5,11,8,16]),
      cells(cover('Broken pillar'),[16,10],[21,10],[16,15],[21,15],[5,14],[16,5],[21,5]),
      layer(rubble,[9,10,10,13],[13,7,15,8],[20,12,21,13],[13,17,14,17]),
      layer(stone,[8,7,9,7],[12,6,13,6],[13,7,14,7],[23,8,24,8]),
    ],heroes:[[14,18],[15,18],[16,19],[17,19]],foes:[[18,3],[19,3],[20,3],[18,4],[19,4],[20,4]],
  },
  'staple2-glacier-ice-cavern': {
    base:rock,light:'dim',region:'arctic',
    layers:[
      layer(slippery,[2,3,20,7],[3,2,18,2],[20,3,28,10],[2,12,12,19],[5,20,23,20],[12,14,28,19],[16,13,21,14]),
      layer(drop('Glacial crevasse',35),[0,8,13,10],[7,11,12,11],[16,11,29,13],[22,14,29,15]),
      layer(ice,[14,8,17,9],[13,10,15,12],[12,13,14,15]),
      layer(open('ice',5),[22,2,27,5]),layer(open('ice',2.5),[22,6,26,7]),
      cells(cover('Ice crystal pillar','ice'),[10,2],[2,4],[9,6],[19,3],[27,8],[7,13],[20,15],[21,20]),
      layer(snow,[4,15,6,16],[10,17,11,18],[25,17,27,18]),
    ],heroes:[[6,16],[8,16],[6,18],[8,18]],foes:[[20,6],[22,6],[24,6],[23,8],[25,9],[27,9]],
  },
  'staple2-haunted-manor-foyer': {
    base:wall(),light:'dim',
    layers:[
      layer(wood,[2,2,8,19],[21,2,28,19]),layer(stone,[10,2,19,19],[9,14,20,19],[13,20,16,21]),
      layer(stone,[9,5,10,5],[19,5,20,5],[8,15,10,15],[19,15,21,15]),
      layer(open('stone',5),[11,3,18,6]),layer(open('wood',2.5),[10,7,12,11],[18,7,19,11]),
      layer(cover('Overturned dining furniture','wood'),[4,8,5,13]),layer(cover('Parlor furniture','wood'),[24,8,25,9],[25,13,27,14],[24,17,26,18]),
      layer(difficult('Shattered glass and debris','rubble','wood'),[4,4,6,6],[23,4,26,5],[2,15,5,16],[26,18,28,19]),
    ],heroes:[[13,18],[14,18],[15,18],[16,18]],foes:[[12,5],[14,5],[16,5],[18,5],[13,8],[16,8]],
  },
  'staple2-lumber-mill-camp': {
    base:earth,light:'bright',region:'forest',
    layers:[
      layer(brush,[0,0,29,1],[0,2,1,8],[0,11,1,18],[27,3,29,13],[12,20,29,21]),
      layer(wood,[12,3,22,8]),layer(timber,[12,3,22,3],[12,4,12,7],[22,4,22,7]),
      layer(cover('Stacked logs','wood'),[6,4,8,4],[4,10,4,12],[9,11,11,12],[19,12,21,13],[10,17,12,18],[24,9,25,10]),
      layer(hazard('Exposed mill saw','2d6 slashing','wood'),[16,5,18,5]),
      layer(difficult('Muddy haul road','mud'),[5,7,7,10],[7,13,9,15],[13,14,15,16]),
      layer(cover('Camp tent','other'),[25,13,26,14],[21,18,22,19]),cells(cover('Crane and timber','wood'),[18,9],[18,10],[14,9],[26,16]),
    ],heroes:[[5,13],[5,15],[7,16],[8,17]],foes:[[14,4],[19,4],[20,6],[14,7],[17,7],[19,8]],
  },
  'staple2-prison-cellblock': {
    base:wall(),light:'dark',
    layers:[
      layer(stone,[2,4,5,12],[2,13,5,17],[7,4,22,17],[23,4,27,18],[0,10,2,11]),
      layer(fence,[7,7,22,7],[7,14,22,14],[9,4,9,6],[12,4,12,6],[15,4,15,6],[18,4,18,6],[21,4,21,6],
        [9,15,9,17],[12,15,12,17],[15,15,15,17],[18,15,18,17],[21,15,21,17]),
      layer(stone,[5,9,7,12],[22,10,23,12],[23,7,27,7],[23,13,27,13]),
      // Open gates at selected cell entrances; bars remain on the other cells.
      cells(stone,[8,7],[11,7],[14,7],[17,7],[20,7],[8,14],[11,14],[14,14],[17,14],[20,14]),
      layer(rubble,[3,3,5,4],[6,4,7,6]),
      cells(cover('Warden furniture','wood'),[25,5],[26,5],[25,10],[26,12],[25,16],[26,17],[3,15]),
    ],heroes:[[3,9],[3,10],[3,11],[3,12]],foes:[[14,9],[16,9],[18,9],[14,12],[16,12],[18,12]],lamps:[[9,8],[19,8],[9,13],[19,13],[3,15],[27,11],[27,16]],
  },
  'staple2-roadside-inn-courtyard': {
    base:earth,light:'dim',
    layers:[
      layer(stone,[3,3,26,15]),
      layer(wall('Staple palisade'),[1,1,28,2],[1,3,2,15],[27,3,28,15],[1,16,12,16],[17,16,28,16]),
      layer(timber,[4,3,11,6],[5,7,9,8]),
      layer(cover('Stable partitions','wood'),[22,3,26,5],[22,7,26,9],[22,11,26,12]),
      layer(cover('Covered wagon','wood'),[3,9,4,10],[3,12,4,12],[9,13,10,14]),
      layer(cover('Stone well'),[14,9,15,11]),cells(cover('Supply crates','wood'),[5,13],[7,14],[20,6],[20,9],[20,11]),
    ],heroes:[[13,18],[14,18],[15,18],[16,18]],foes:[[12,4],[14,4],[16,4],[17,6],[18,8],[20,10]],lamps:[[8,8],[11,5],[16,4],[21,6],[21,9],[13,15],[17,15],[13,17],[17,17]],
  },
  'staple2-snowy-village-square': {
    base:snow,light:'dim',
    layers:[
      layer(earth,[11,0,14,9],[11,13,14,21],[8,6,21,9],[8,13,21,15],[0,10,29,12],[6,17,22,18],[20,8,22,16]),
      layer(timber,[8,1,13,3],[16,1,20,4],[2,6,7,12],[24,4,27,8],[24,13,28,17],[8,18,12,20],[15,18,19,21]),
      layer(cover('Frozen stone well'),[14,10,16,12]),layer(cover('Low garden wall'),[21,6,22,8],[21,14,22,16],[5,15,7,16]),
      cells(cover('Snow-covered crates','wood'),[10,5],[16,6],[19,16],[13,16],[23,18]),
      layer(slippery,[13,9,16,9],[13,13,16,13]),
    ],heroes:[[9,10],[10,10],[9,12],[10,12]],foes:[[19,9],[20,9],[20,11],[19,13],[20,13],[22,11]],lamps:[[8,4],[16,4],[7,10],[8,13],[21,7],[22,13],[10,17],[14,17]],
  },
  'staple-abandoned-ore-mine': {
    base:rock,light:'dark',region:'underground',
    layers:[
      layer(stone,[0,9,18,11],[11,7,17,13],[13,0,16,21],[4,3,7,7],[7,6,10,8],[16,7,21,9],[20,5,26,6],[25,3,29,4],
        [2,16,6,19],[6,13,10,16],[19,12,27,20],[17,11,20,15],[9,18,12,19]),
      layer(rubble,[21,5,24,7],[25,3,27,5],[5,13,6,14],[9,4,11,5]),
      layer(cover('Tipped ore cart','wood'),[16,11,17,12],[24,12,25,12],[7,14,8,14]),
      layer(drop('Open mine shaft',30),[22,14,25,17]),
      cells(cover('Crystal outcrop'),[18,12],[19,13],[15,14]),
    ],heroes:[[2,9],[3,10],[4,9],[4,11]],foes:[[12,8],[14,8],[16,8],[12,12],[14,12],[16,10]],lamps:[[2,10],[6,4],[15,3],[4,19],[11,18]],
  },
  'staple-arcane-tower-sanctum': {
    base:wall(),light:'dim',
    layers:[
      layer(stone,[9,3,14,20],[5,6,18,17],[3,10,20,13],[7,4,16,19],[4,8,19,15]),
      layer(cover('Curved bookshelves','wood'),[8,4,10,4],[14,4,16,4],[4,8,4,10],[19,8,19,10],[4,14,4,15],[8,19,10,19],[14,19,16,19]),
      layer(cover('Alchemical workbench','wood'),[6,5,7,6],[16,6,17,7],[6,17,7,18],[19,13,19,14]),
      layer(open('stone',2.5),[15,15,18,18]),
      cells(cover('Crystal brazier'),[9,6],[14,6],[6,9],[17,9],[6,14],[9,17]),
    ],heroes:[[10,18],[11,18],[12,18],[13,18]],foes:[[10,7],[12,7],[13,7],[10,9],[13,9],[15,10]],lamps:[[9,6],[14,6],[6,9],[17,9],[6,14],[9,17]],
  },
  'staple-city-sewers-junction': {
    base:wall(),light:'dark',
    layers:[
      layer(stone,[0,8,29,13],[10,0,16,21],[7,6,21,15],[2,6,5,7],[21,6,24,7],[2,14,5,19],[1,18,10,20],[19,17,29,19],[22,19,27,20],
        [17,1,24,3],[24,2,27,8],[23,14,29,17],[14,15,20,18]),
      layer(water(false),[0,10,29,11],[12,0,14,21],[10,8,16,14],[9,9,17,13],[17,2,24,2],[25,3,26,7],[24,16,29,17],[20,15,24,16]),
      layer(wood,[3,9,3,12],[22,9,22,12],[12,18,14,18],[25,16,25,17]),
      layer(fence,[12,5,14,5],[8,10,8,11],[27,8,27,9]),
      cells(cover('Sewer debris','wood'),[9,3],[4,6],[23,6],[24,20]),
      layer(difficult('Slick raised walkway',undefined,'stone'),[5,8,7,8],[5,13,7,13],[18,13,20,13]),
    ],heroes:[[1,8],[2,8],[4,8],[5,8]],foes:[[20,8],[21,8],[24,8],[25,8],[20,12],[21,12]],lamps:[[1,8],[1,13],[10,0],[15,0],[17,7],[25,8],[29,8],[4,17],[7,19],[15,20],[19,19],[25,13]],
  },
  'staple-moonlit-graveyard': {
    base:earth,light:'dim',
    layers:[
      layer(fence,[1,1,28,1],[1,2,1,20],[28,2,28,20],[1,20,12,20],[17,20,28,20]),
      layer(wall('Staple mausoleum wall'),[12,2,17,8],[11,3,11,9],[18,3,18,9]),
      layer(stone,[13,9,16,10],[13,19,16,21]),
      layer(cover('Stone tomb'),[9,5,9,6],[8,13,9,13],[24,9,25,9],[26,15,27,16]),
      cells(cover('Gravestone'),[4,3],[7,2],[21,2],[24,3],[26,4],[4,9],[6,9],[21,7],[25,7],[4,14],[6,14],[10,14],[24,13],[26,13],[4,18],[20,18],[24,18]),
      layer(drop('Open grave',5),[20,13,21,14],[22,13,23,14]),
      layer(rubble,[19,12,20,12],[23,15,24,15]),
    ],heroes:[[13,18],[14,18],[15,18],[16,18]],foes:[[10,10],[12,11],[17,11],[19,10],[21,10],[22,11]],lamps:[[12,20],[17,20]],
  },
  'staple-royal-throne-room': {
    base:wall(),light:'bright',
    layers:[
      layer(stone,[2,3,27,18],[4,2,25,19],[13,20,16,21]),
      layer(open('stone',5),[11,2,18,5]),layer(open('stone',2.5),[11,6,18,6]),
      cells(wall('Staple column'),[7,4],[8,5],[22,4],[21,5],[7,8],[8,9],[22,8],[21,9],[7,12],[8,13],[22,12],[21,13],[7,16],[8,15],[22,16],[21,15]),
      cells(cover('Throne and furnishings'),[14,3],[15,3],[3,14],[26,14],[3,18],[26,18],[11,19],[18,19]),
    ],heroes:[[13,17],[14,17],[15,17],[16,17]],foes:[[12,5],[13,5],[16,5],[17,5],[12,8],[17,8]],lamps:[[12,2],[17,2],[3,3],[26,3],[3,9],[26,9],[3,19],[26,19]],
  },
  'staple-ruined-hilltop-keep': {
    base:earth,light:'bright',
    layers:[
      layer(rubble,[4,4,6,15],[7,3,20,4],[7,15,13,16],[17,15,23,16],[24,5,26,16],[13,16,16,18],[11,5,13,6],[17,7,18,9]),
      layer(wall('Staple ruined stone wall'),[6,5,6,8],[6,10,6,14],[7,4,10,4],[15,4,20,4],[22,7,22,15],[7,15,11,15],[18,15,21,15],[12,16,12,17],[16,16,16,17]),
      layer(open('stone',5),[21,3,23,5]),layer(open('stone',2.5),[20,6,22,7]),
      layer(cover('Central well'),[12,11,12,11]),cells(cover('Fallen masonry'),[9,8],[16,8],[20,11],[9,13],[18,13]),
    ],heroes:[[13,19],[14,19],[15,19],[16,19]],foes:[[9,6],[11,7],[13,8],[15,9],[17,10],[19,10]],
  },
  'staple-snowy-alpine-pass': {
    base:snow,light:'bright',region:'mountain',
    layers:[
      layer(earth,[0,12,5,13],[5,10,9,12],[8,8,13,10],[13,7,18,8],[18,6,24,7],[24,3,29,5],[27,1,29,3]),
      layer({...rock},[0,4,4,5],[0,9,4,10],[4,3,7,4],[7,5,10,7],[11,5,16,6],[13,2,23,3],[24,8,28,10],[4,16,9,17]),
      layer(water(false,-5),[0,20,7,21],[5,18,10,19],[9,16,14,17],[12,13,16,15],[16,12,24,13],[23,11,28,12]),
      layer(wood,[16,11,17,14]), layer(open('wood',0),[17,14,18,15]),
      layer(open('stone',5),[18,1,22,1],[20,17,24,18],[25,15,28,16]),
      cells(cover('Pine and boulder','stone'),[1,7],[6,6],[11,11],[25,15],[27,5],[19,4]),
    ],heroes:[[2,12],[3,12],[4,12],[5,11]],foes:[[19,7],[21,7],[23,7],[25,5],[27,4],[28,3]],
  },
  'staple-standing-stones-grove': {
    base:earth,light:'bright',region:'forest',
    layers:[
      layer(brush,[0,0,29,1],[0,2,2,10],[0,13,2,21],[27,2,29,21],[3,19,12,21],[18,19,26,21]),
      layer(water(true),[6,3,10,6],[7,7,9,7]),cells(stone,[6,4],[6,5],[6,6],[6,7]),
      cells(cover('Standing megalith'),[10,9],[11,8],[12,6],[17,6],[18,7],[20,9],[20,13],[18,15],[16,16],[13,15],[10,13],[7,15]),
      layer(cover('Fallen log','wood'),[16,3,18,3],[23,8,23,10],[4,18,6,18]),
      layer(open('stone',2.5),[14,11,15,11]),
    ],heroes:[[13,18],[14,18],[15,18],[16,18]],foes:[[11,7],[13,7],[15,7],[17,8],[19,10],[17,12]],
  },
  'staple-stone-dungeon-vault': {
    base:wall(),light:'dark',
    layers:[
      layer(stone,[3,6,8,13],[0,10,17,10],[9,9,16,11],[11,4,13,8],[12,3,24,4],[24,4,25,8],
        [17,6,19,8],[17,9,19,15],[14,14,22,15],[22,9,28,17],[23,8,26,18],[22,18,27,19],
        [5,14,5,18],[5,17,13,19],[17,17,19,20],[17,15,17,17]),
      layer(rubble,[12,3,15,4],[17,3,21,4],[6,17,8,19]),
      layer({...hazard('Spiked pit','2d6 piercing'),elevationFt:-10},[9,18,10,19]),
      layer(fence,[12,9,12,9]),layer(stone,[12,10,12,11]),
      cells(cover('Pillar'),[23,11],[26,11],[23,15],[26,15]),cells(cover('Guardroom furniture','wood'),[4,7],[7,7],[4,12],[7,13],[24,8],[27,13]),
      layer(water(true),[18,18,19,19]),
    ],heroes:[[5,8],[6,8],[5,10],[6,10]],foes:[[23,9],[25,10],[27,10],[24,12],[26,13],[27,16]],lamps:[[3,9],[3,11],[8,9],[22,11],[26,8],[27,13],[23,18],[26,18]],
  },
  'staple-town-market-square': {
    base:stone,light:'bright',
    layers:[
      layer(timber,[1,0,13,2],[16,0,29,2],[0,4,2,9],[0,13,2,17],[27,4,29,9],[27,14,29,17],[0,19,13,21],[17,19,29,21]),
      layer(cover('Market stall','wood'),[8,4,9,5],[11,4,12,5],[17,4,18,5],[4,5,4,7],[7,8,8,9],[11,7,12,8],[17,7,18,8],[19,9,20,9],[22,8,23,9],[7,13,8,14],[10,13,11,14],[12,14,13,15],[18,15,19,15],[19,13,20,14],[23,13,24,15],[26,13,26,14],[6,18,7,18],[11,18,12,18]),
      layer(water(true),[14,9,15,12]),cells(cover('Fountain rim'),[13,10],[16,10],[13,11],[16,11]),
      cells(cover('Barrels or crates','wood'),[5,9],[9,8],[9,15],[21,7],[22,15],[18,17],[24,12]),
    ],heroes:[[5,10],[6,10],[5,12],[6,12]],foes:[[21,10],[22,10],[24,10],[21,12],[23,12],[24,11]],
  },
  'staple-volcanic-magma-caldera': {
    base:hazard('Molten lava','4d6 fire'),light:'bright',
    layers:[
      layer(stone,[0,0,9,5],[0,6,7,7],[10,5,14,9],[9,7,10,9],[17,7,19,11],[11,11,19,15],[20,10,27,10],[23,8,29,14],
        [25,6,29,7],[25,15,29,17],[0,16,10,21],[0,15,5,15],[5,15,10,16],[10,14,11,16],[19,3,22,4],[20,4,23,5],[21,5,23,6]),
      layer(stone,[8,5,10,6],[14,8,17,9],[19,10,24,11],[18,11,19,13],[10,14,12,15]),
      layer(rubble,[1,2,3,3],[4,5,6,6],[12,8,13,8],[13,13,15,14],[25,11,27,12],[5,19,7,20]),
      cells(cover('Basalt boulder'),[2,5],[6,3],[12,6],[15,12],[18,14],[27,9],[26,15],[7,17]),
    ],heroes:[[3,3],[4,3],[3,5],[4,5]],foes:[[24,9],[26,9],[24,12],[28,12],[25,13],[27,14]],
  },
  'staple-watermill-farmstead': {
    base:earth,light:'bright',
    layers:[
      layer(water(true),[0,0,3,5],[3,4,8,8],[7,8,11,10],[10,10,15,13],[14,13,19,15],[19,14,22,17],[22,17,25,19],[25,19,29,21]),
      layer(water(false),[5,5,7,7],[8,9,10,10],[11,11,14,12],[15,14,18,14],[20,15,21,16],[23,18,24,19],[27,20,28,21]),
      layer(wood,[16,14,17,16],[17,13,18,15],[18,12,19,14]),
      layer(timber,[10,5,14,9],[11,4,13,5],[17,0,18,2],[24,9,26,10]),
      layer(cover('Hay bales','other'),[1,17,2,17],[9,16,11,16],[17,19,18,19]),
      layer(difficult('Cultivated garden','mud'),[19,5,23,8]),
      cells(cover('Fallen log','wood'),[1,8],[2,9],[9,13],[7,21],[27,14]),
    ],heroes:[[5,15],[6,15],[5,17],[6,17]],foes:[[21,10],[22,10],[23,11],[21,12],[23,12],[24,13]],
  },
};

/** Build the actual PF2EDM encounter terrain, using one tile per coordinate. */
export function stapleBattleMapTerrain(map: StapleBattleMap): Pick<CombatEncounterData,'terrainTiles'|'ambientLight'|'pcSpawns'|'lightSources'|'naturalRegion'> & { enemies: {spawnX:number;spawnY:number}[] } {
  const layout = layouts[map.id];
  if (!layout) throw new Error(`Missing staple map terrain: ${map.id}`);
  const tiles = Array.from({length:map.cols*map.rows},(_,i):GridTile => ({...layout.base,x:i%map.cols,y:Math.floor(i/map.cols)}));
  for (const [tile,rects] of layout.layers) for (const [x0,y0,x1,y1] of rects) {
    if (x0<0||y0<0||x1>=map.cols||y1>=map.rows||x1<x0||y1<y0) throw new Error(`Invalid ${map.id} terrain bounds`);
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) tiles[y*map.cols+x]={...tile,x,y};
  }
  // Only natural movement impediments receive favored-terrain classification:
  // e.g. forest undergrowth, mountain snow and rubble, not constructed floors.
  if (layout.region) for (const tile of tiles) {
    if (tile.terrain==='difficult' && (tile.movementTerrainCause==='snow'||tile.movementTerrainCause==='underbrush'
      ||tile.movementTerrainCause==='rubble'&&['mountain','underground'].includes(layout.region)
      ||tile.floorMaterial==='ice')) tile.naturalTerrain=layout.region;
  }
  const lightSources:MapLightSource[] = (layout.lamps??[]).map(([x,y],i)=>({id:`${map.id}-light-${i+1}`,x,y,brightRadiusFt:15,dimRadiusFt:30,label:'Map illumination'}));
  return {terrainTiles:tiles,ambientLight:layout.light??'bright',pcSpawns:layout.heroes.map(([x,y])=>({x,y})),
    enemies:layout.foes.map(([spawnX,spawnY])=>({spawnX,spawnY})),lightSources,naturalRegion:layout.region};
}
