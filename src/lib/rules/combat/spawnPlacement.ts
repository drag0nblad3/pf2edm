import type { GridTile } from '../../../types/pf2e';
import { canPlaceFootprint, footprintCells, footprintWidth, nearestLegalAnchor, sizeSquares, tileKey, type Footprint, type OccupancyActor } from './gridGeometry';

/**
 * Finds starting squares for a team of any number and size. A map's authored
 * spots say where each side stands; this fits bodies around them on level ground
 * that is free, harmless and joined to that spot on foot.
 */
type Grid={gridWidth:number;gridHeight:number};
type Tiles=Map<string,GridTile>;
type Placed=OccupancyActor&{id:string};
type Spot={readonly x:number;readonly y:number};

const heightOf=(t:GridTile|undefined)=>t?.elevationFt??0;
/** Ground nobody would choose to start on: hazards, deep water, and pits. A spot that is itself under water belongs to an underwater map. */
const calmFrom=(home:GridTile|undefined)=>(t:GridTile|undefined)=>
  t?.terrain!=='hazard'&&t?.terrain!=='wall'&&(t?.terrain!=='water'||t.shallowWater===true||home?.terrain==='water')&&heightOf(t)>=Math.min(0,heightOf(home));

/** Squares joined to a spot by calm ground, without a climb or drop of more than 5 feet. */
function groundFrom(from:Spot,grid:Grid,tiles:Tiles,calm:(t:GridTile|undefined)=>boolean):ReadonlySet<string> {
  const reached=new Set([tileKey(from.x,from.y)]),queue:Spot[]=[from];
  for(let i=0;i<queue.length;i++){
    const p=queue[i],height=heightOf(tiles.get(tileKey(p.x,p.y)));
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=p.x+dx,y=p.y+dy,key=tileKey(x,y),tile=tiles.get(key);
      if(x<0||y<0||x>=grid.gridWidth||y>=grid.gridHeight||reached.has(key)||!calm(tile)||Math.abs(heightOf(tile)-height)>5)continue;
      reached.add(key);queue.push({x,y});
    }
  }
  return reached;
}
const gap=(a:Footprint,b:Footprint)=>Math.max(b.x-(a.x+footprintWidth(a)-1),a.x-(b.x+footprintWidth(b)-1),b.y-(a.y+footprintWidth(a)-1),a.y-(b.y+footprintWidth(b)-1));

/** The nearest good place for a body around `from`; failing that, the nearest place it fits at all. */
export function safeAnchor(body:Footprint&{id?:string},grid:Grid,tiles:Tiles,actors:readonly Placed[],includeOrigin=true,apart:{from:readonly Footprint[];squares:number}={from:[],squares:0},calm=calmFrom(tiles.get(tileKey(body.x,body.y)))):{x:number;y:number}|undefined {
  const ground=groundFrom(body,grid,tiles,calm);
  const level=(at:Footprint)=>{
    const space=footprintCells(at).map(p=>tileKey(p.x,p.y)),height=heightOf(tiles.get(space[0]));
    return space.every(k=>calm(tiles.get(k))&&heightOf(tiles.get(k))===height);
  };
  const good=(at:Footprint)=>level(at)&&footprintCells(at).every(p=>ground.has(tileKey(p.x,p.y)));
  const reach=Math.max(grid.gridWidth,grid.gridHeight),near=(allow:(at:Footprint)=>boolean)=>nearestLegalAnchor(body,grid,tiles,[...actors],reach,includeOrigin,allow);
  return near(at=>good(at)&&apart.from.every(a=>gap(at,a)>=apart.squares))??near(good)??near(level)??near(()=>true);
}
/** An authored starting square stands whenever the body fits it. Anyone else is placed beside it. */
export function startingAnchor(body:Footprint&{id?:string},grid:Grid,tiles:Tiles,actors:readonly Placed[]):{x:number;y:number}|undefined {
  return canPlaceFootprint(body,grid,tiles,actors)?{x:body.x,y:body.y}:safeAnchor(body,grid,tiles,actors);
}

/** Starting squares for these foes: each keeps to one of the map's spots, big ones choosing first, tiny ones in squares of their own, and newcomers stay 20 feet off the heroes. */
export function placeFoes(foes:readonly {size?:string;swims?:boolean}[],map:Grid&{terrainTiles:readonly GridTile[];pcSpawns:readonly Spot[];enemies:readonly {spawnX:number;spawnY:number}[]}):{spawnX:number;spawnY:number}[] {
  const tiles:Tiles=new Map(map.terrainTiles.map(t=>[tileKey(t.x,t.y),t])),spots=map.enemies;
  const heroes:Placed[]=map.pcSpawns.map((p,i)=>({id:'hero-'+i,side:'pc',x:p.x,y:p.y,size:'Medium'})),placed=[...heroes];
  const sizes=foes.map(f=>sizeSquares(f.size)===1?'Medium':f.size),ground=tiles.get(tileKey(map.pcSpawns[0].x,map.pcSpawns[0].y));
  const out:{spawnX:number;spawnY:number}[]=sizes.map((_,i)=>({...spots[i%spots.length]}));
  for(const i of sizes.map((_,n)=>n).sort((a,b)=>sizeSquares(sizes[b])-sizeSquares(sizes[a])||a-b)){
    const body={x:out[i].spawnX,y:out[i].spawnY,size:sizes[i]};
    // An authored spot may be close to the heroes on purpose; only newcomers and bodies that do not fit keep their distance.
    const calm=calmFrom(foes[i].swims?{x:0,y:0,terrain:'water'}:ground);
    const at=i<spots.length&&sizeSquares(sizes[i])===1&&calm(tiles.get(tileKey(body.x,body.y)))&&canPlaceFootprint(body,map,tiles,placed)?body:safeAnchor(body,map,tiles,placed,true,{from:heroes,squares:5},calm)??body;
    out[i]={spawnX:at.x,spawnY:at.y};
    placed.push({...body,x:at.x,y:at.y,id:'foe-'+i,side:'enemy'});
  }
  return out;
}
