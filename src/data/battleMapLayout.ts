import type { CombatEncounterData, GridTile, MapLightSource } from '../types/pf2e';

/**
 * Shared vocabulary for writing down what a painted battlemap shows: layers of
 * tiles over a base, starting squares and lamps. Used by the staple maps and by
 * the redrawn campaign maps.
 */
export type Tile = Omit<GridTile,'x'|'y'>;
export type Point = readonly [number,number];
/** Inclusive [left, top, right, bottom] cell bounds on the 40px source grid. */
export type Rect = readonly [number,number,number,number];
export type Layer = readonly [Tile, readonly Rect[]];
export type Layout = {
  base: Tile;
  layers: readonly Layer[];
  heroes: readonly Point[];
  foes: readonly Point[];
  light?: CombatEncounterData['ambientLight'];
  lamps?: readonly Point[];
  region?: CombatEncounterData['naturalRegion'];
};

export const open = (floorMaterial: Tile['floorMaterial'] = 'stone', elevationFt = 0):Tile => ({terrain:'open',floorMaterial,elevationFt});
export const stone = open(), earth = open('earth'), wood = open('wood'), ice = open('ice');
export const wall = (label='Staple stone wall'):Tile => ({terrain:'wall',label,blocksLight:true,floorMaterial:'stone'});
export const rock = {...wall('Rock face'),naturalStone:true} as const;
export const timber = {...wall('Staple timber wall'),floorMaterial:'wood'} as const;
export const fence:Tile = {terrain:'wall',label:'Staple iron bars',floorMaterial:'metal'};
export const cover = (label:string,floorMaterial:Tile['floorMaterial']='stone'):Tile => ({terrain:'cover',label,floorMaterial});
export const difficult = (label:string, cause?:Tile['movementTerrainCause'],floorMaterial:Tile['floorMaterial']='earth'):Tile => ({
  terrain:'difficult',label,floorMaterial,...(cause?{movementTerrainCause:cause}:{}),
  ...(cause==='snow'?{ancestryTerrainCause:'snow' as const}:cause==='rubble'?{ancestryTerrainCause:'stone' as const}:cause==='underbrush'?{ancestryTerrainCause:'foliage' as const}:{})
});
export const snow = difficult('Deep snow','snow'), rubble = difficult('Loose rubble','rubble','stone'), brush = difficult('Dense undergrowth','underbrush');
export const slippery:Tile = difficult('Slippery ice',undefined,'ice');
export const water = (shallow=false,elevationFt=0):Tile => ({terrain:'water',label:shallow?'Shallow water':'Deep water',floorMaterial:'stone',elevationFt,...(shallow?{shallowWater:true as const}:{})});
export const drop = (label:string,depth:number):Tile => ({terrain:'open',label,floorMaterial:'stone',elevationFt:-depth});
export const hazard = (label:string,damage:string,floorMaterial:Tile['floorMaterial']='stone'):Tile => ({terrain:'hazard',hazardKind:'environmental',hazardSaveType:'reflex',hazardDamage:damage,label,floorMaterial});
/** A danger the scene explains; the map adds no damage of its own. */
export const marked = (label:string):Tile => ({terrain:'hazard',label,floorMaterial:'stone'});
export const layer = (tile:Tile,...rects:Rect[]):Layer => [tile,rects];
export const row = (y:number,x0:number,x1:number):Rect => [x0,y,x1,y];
export const cells = (tile:Tile,...p:Point[]):Layer => layer(tile,...p.map(([x,y])=>[x,y,x,y] as const));

/** Every cell whose centre lies in the ellipse, as one rectangle per row. Centres and radii are in squares from the map's corner. */
export const disc = (cx:number,cy:number,rx:number,ry=rx):Rect[] => {
  const rects:Rect[]=[];
  for(let y=Math.ceil(cy-ry-0.5);y<=cy+ry-0.5;y++) {
    const half=rx*Math.sqrt(Math.max(0,1-((y+0.5-cy)/ry)**2)),x0=Math.ceil(cx-half-0.5),x1=Math.floor(cx+half-0.5);
    if(x1>=x0)rects.push([x0,y,x1,y]);
  }
  return rects;
};

/** Cells inside the outer ellipse and outside the one `thick` squares smaller. */
export const ring = (cx:number,cy:number,rx:number,ry=rx,thick=1):Rect[] => {
  const each=(rects:Rect[]) => rects.flatMap(([x0,y,x1]) => Array.from({length:x1-x0+1},(_,i):Rect => [x0+i,y,x0+i,y]));
  const inner=new Set(each(disc(cx,cy,rx-thick,ry-thick)).map(([x,y]) => `${x},${y}`));
  return each(disc(cx,cy,rx,ry)).filter(([x,y]) => !inner.has(`${x},${y}`));
};

/** A layout read off a picture, with the grid that fits the picture. */
export type PaintedMap = Layout & {cols:number;rows:number};
/** The ground alone, for a map whose fights place their own creatures. */
export type PaintedGround = Pick<PaintedMap,'cols'|'rows'|'base'|'layers'>;

export type BattleMapTerrain = Pick<CombatEncounterData,'terrainTiles'|'ambientLight'|'pcSpawns'|'lightSources'|'naturalRegion'> & { enemies: {spawnX:number;spawnY:number}[] };

/** Build the actual PF2EDM encounter terrain, using one tile per coordinate. */
export function buildBattleMapTerrain(id:string,cols:number,rows:number,layout:Layout):BattleMapTerrain {
  const tiles = Array.from({length:cols*rows},(_,i):GridTile => ({...layout.base,x:i%cols,y:Math.floor(i/cols)}));
  for (const [tile,rects] of layout.layers) for (const [x0,y0,x1,y1] of rects) {
    if (x0<0||y0<0||x1>=cols||y1>=rows||x1<x0||y1<y0) throw new Error(`Invalid ${id} terrain bounds`);
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) tiles[y*cols+x]={...tile,x,y};
  }
  // Only natural movement impediments receive favored-terrain classification:
  // e.g. forest undergrowth, mountain snow and rubble, not constructed floors.
  if (layout.region) for (const tile of tiles) {
    if (tile.terrain==='difficult' && (tile.movementTerrainCause==='snow'||tile.movementTerrainCause==='underbrush'
      ||tile.movementTerrainCause==='rubble'&&['mountain','underground'].includes(layout.region)
      ||tile.floorMaterial==='ice')) tile.naturalTerrain=layout.region;
  }
  const lightSources:MapLightSource[] = (layout.lamps??[]).map(([x,y],i)=>({id:`${id}-light-${i+1}`,x,y,brightRadiusFt:15,dimRadiusFt:30,label:'Map illumination'}));
  return {terrainTiles:tiles,ambientLight:layout.light??'bright',pcSpawns:layout.heroes.map(([x,y])=>({x,y})),
    enemies:layout.foes.map(([spawnX,spawnY])=>({spawnX,spawnY})),lightSources,naturalRegion:layout.region};
}
