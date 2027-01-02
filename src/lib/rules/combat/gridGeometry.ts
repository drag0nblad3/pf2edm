import {isAirborne} from './groundContact';
import {mapWallKind} from '../../../data/mapWalls';
import {bodiesOf} from '../effects/mirrorSelf';
import {containedById,type ContainmentCarrier} from '../effects/internalContainment';
import type { GridTile,RaisedSection, Combatant, CombatEncounterData } from '../../../types/pf2e';
import { ancestrySourceFacts } from '../../characterSourceFacts';

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function buildTileMap(tiles: GridTile[]): Map<string, GridTile> {
  const map = new Map<string, GridTile>();
  for (const t of tiles) {
    map.set(tileKey(t.x, t.y), t);
  }
  return map;
}

export function getTileElevationFt(x: number, y: number, tileMap: Map<string, GridTile>): number {
  return tileMap.get(tileKey(x, y))?.elevationFt ?? 0;
}

/**
 * PF2e alternating 5/10/5/10 diagonal distance in feet (horizontal 2D)
 */
export function getPf2eDistanceFt(ax: number, ay: number, bx: number, by: number): number {
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  const diag = Math.min(dx, dy);
  const straight = Math.max(dx, dy) - diag;
  const diagSquares = diag + Math.floor(diag / 2);
  return (straight + diagSquares) * 5;
}

/**
 * PF2e 3D Distance accounting for 2.5-ft granular elevation deltas.
 * Horizontal PF2e distance combined with vertical elevation difference.
 */
export function getPf2eDistanceFt3D(
  ax: number,
  ay: number,
  azFt: number,
  bx: number,
  by: number,
  bzFt: number
): number {
  const horiz = getPf2eDistanceFt(ax, ay, bx, by);
  const dz = Math.abs(azFt - bzFt);
  if (dz <= 2.5) return horiz;
  // In PF2e, elevation counts toward reach/range using max + half min approximation
  const maxD = Math.max(horiz, dz);
  const minD = Math.min(horiz, dz);
  return Math.round((maxD + Math.floor(minD / 10) * 5) / 2.5) * 2.5;
}

/** Creature position is the top-left anchor of its occupied space. */
export type CreatureSize='Tiny'|'Small'|'Medium'|'Large'|'Huge'|'Gargantuan';
export interface Footprint extends ContainmentCarrier { burrowDepthFt?:5; mountedOnId?:string; mountedWidth?:number; mergedFamiliar?:boolean; x:number; y:number; zFt?:number; size?:string; spaceSquares?:number }
export function normalizeCreatureSize(size?:string):CreatureSize|undefined {
  switch((size??'').trim().toLowerCase()){
    case 'tiny':return 'Tiny';case 'small':case 'sm':return 'Small';case 'medium':case 'med':return 'Medium';case 'large':case 'lg':return 'Large';case 'huge':return 'Huge';case 'gargantuan':case 'grg':return 'Gargantuan';default:return undefined;
  }
}
export function sizeSquares(size?:string):number {
  switch(normalizeCreatureSize(size)){case 'Large':return 2;case 'Huge':return 3;case 'Gargantuan':return 4;default:return 1;}
}
export function footprintWidth(c:Footprint):number {
  if(c.mountedOnId&&c.mountedWidth&&Number.isInteger(c.mountedWidth)&&c.mountedWidth<=4&&c.mountedWidth>0)return c.mountedWidth;
  return normalizeCreatureSize(c.size)==='Gargantuan'&&Number.isSafeInteger(c.spaceSquares)&&c.spaceSquares!>=4?c.spaceSquares!:sizeSquares(c.size);
}
export function footprintCells(c:Footprint):{x:number;y:number}[] {
  if(c.mergedFamiliar||c.burrowDepthFt===5||containedById(c))return [];
  const n=footprintWidth(c),out:{x:number;y:number}[]=[];
  for(let dy=0;dy<n;dy++)for(let dx=0;dx<n;dx++)out.push({x:c.x+dx,y:c.y+dy});
  return out;
}
/** The four corners of a creature's space as grid intersections. */
export function footprintCorners(c:Footprint):{x:number;y:number}[]{
 const n=footprintWidth(c);
 return [{x:c.x,y:c.y},{x:c.x+n,y:c.y},{x:c.x,y:c.y+n},{x:c.x+n,y:c.y+n}];
}
export function occupiedSquareKeys(c:Footprint):string[]{return footprintCells(c).map(p=>tileKey(p.x,p.y));}
type Tiles=Map<string,GridTile>;
/** The wall somebody raised on the line between two squares that share a side. */
export function wallBetween(tiles:Tiles,ax:number,ay:number,bx:number,by:number):RaisedSection|undefined{
  const raised=tiles.get(tileKey(Math.max(ax,bx),Math.max(ay,by)))?.raised;
  return raised&&(ax!==bx?raised.west:raised.north);
}
/** Every raised wall a step meets. A diagonal step may not squeeze past the end of one. */
export function wallsCrossed(tiles:Tiles,ax:number,ay:number,bx:number,by:number):RaisedSection[]{
  const met=ax===bx||ay===by?[wallBetween(tiles,ax,ay,bx,by)]
    :[wallBetween(tiles,ax,ay,bx,ay),wallBetween(tiles,bx,ay,bx,by),wallBetween(tiles,ax,ay,ax,by),wallBetween(tiles,ax,by,bx,by)];
  return met.filter(w=>w!==undefined);
}
/** Whoever hovers does so just above anything raised, and so may be over it, as over a map's low and free-standing walls. Its others reach the ceiling.
 * A mound is ground 5 feet up: whoever stands that high may be on it. */
const squareStops=(tile:GridTile|undefined,flies:()=>boolean,standsFt=0)=>tile?.terrain==='wall'?mapWallKind(tile.label).heightFt===undefined||!flies():!!tile?.mound&&standsFt<(tile.elevationFt??0)&&!flies();
/** The ground in a square, whatever mound lies on it. */
export const floorFt=(tile:GridTile|undefined)=>(tile?.mound?tile.mound.over:tile)?.elevationFt??0;
/** Where on a palisade's ladder or ledge a creature is, while it is still there. */
export interface Perch {readonly ownerId:string;readonly x:number;readonly y:number;readonly feet:number;readonly groundFt:number}
export const PERCH='palisade:perch',LEDGE_FT=16;
export function perchOf(c:Footprint):Perch|undefined{
  const mark=(c as Partial<Combatant>).sourceScopedEffects?.find(e=>e.sourceId===PERCH);
  if(!mark)return;
  const p=JSON.parse(mark.option) as Perch;
  return p.x===c.x&&p.y===c.y?p:undefined;
}
/** Whether a raised wall runs through a space of several squares. */
const split=(tiles:Tiles,x:number,y:number,n:number)=>{
  for(let dy=0;dy<n;dy++)for(let dx=0;dx<n;dx++){
    const raised=tiles.get(tileKey(x+dx,y+dy))?.raised;
    if(raised&&(dx&&raised.west||dy&&raised.north))return true;
  }
  return false;
};
/** Whether a space steps clear of raised walls. One that a wall already runs through may get off it either way. */
export const stepClear=(tiles:Tiles,n:number,from:{x:number;y:number},to:{x:number;y:number})=>{
  if(n>1&&split(tiles,from.x,from.y,n))return true;
  for(let dy=0;dy<n;dy++)for(let dx=0;dx<n;dx++)if(wallsCrossed(tiles,from.x+dx,from.y+dy,to.x+dx,to.y+dy).length)return false;
  return true;
};
const hovers=(c:Footprint)=>Array.isArray((c as Partial<Combatant>).conditions)&&isAirborne(c as Combatant);
/** One creature's footprint at any anchor. Its shape does not depend on the
 * anchor, so a path search resolves it once instead of copying the actor. */
export interface MovingFootprint {
  keysAt(x:number,y:number):string[];
  stepFits(from:{x:number;y:number},to:{x:number;y:number},grid:{gridWidth:number;gridHeight:number},tiles:Map<string,GridTile>):boolean;
}
/** `flying`: this move is a flight, whether or not the creature stays in the air afterward. */
export function movingFootprint(c:Footprint,flying=false,climbing=false):MovingFootprint {
  const flies=()=>flying||hovers(c);
  const n=footprintWidth(c),offsets=footprintCells({...c,x:0,y:0});
  const fits=(x:number,y:number,grid:{gridWidth:number;gridHeight:number},tiles:Map<string,GridTile>)=>
    Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x+n<=grid.gridWidth&&y+n<=grid.gridHeight&&offsets.every(o=>!squareStops(tiles.get(tileKey(x+o.x,y+o.y)),flies,climbing?Infinity:c.zFt))&&(n===1||!split(tiles,x,y,n)||flies());
  return {
    keysAt:(x,y)=>offsets.map(o=>tileKey(x+o.x,y+o.y)),
    stepFits(from,to,grid,tiles){
      const dx=to.x-from.x,dy=to.y-from.y;
      if(Math.abs(dx)>1||Math.abs(dy)>1||(!dx&&!dy)||!fits(to.x,to.y,grid,tiles)||!stepClear(tiles,n,from,to)&&!flies())return false;
      return !dx||!dy||(fits(to.x,from.y,grid,tiles)&&fits(from.x,to.y,grid,tiles));
    },
  };
}
export function occupiesSquare(c:Footprint,x:number,y:number):boolean {
  if(c.mergedFamiliar||c.burrowDepthFt===5||containedById(c))return false;
  const n=footprintWidth(c);return x>=c.x&&x<c.x+n&&y>=c.y&&y<c.y+n;
}
export function footprintsOverlap(a:Footprint,b:Footprint):boolean {
  if(a.mergedFamiliar||b.mergedFamiliar||!!a.burrowDepthFt!==!!b.burrowDepthFt||containedById(a)||containedById(b))return false;
  const na=footprintWidth(a),nb=footprintWidth(b);return a.x<b.x+nb&&b.x<a.x+na&&a.y<b.y+nb&&b.y<a.y+na;
}
export function footprintFits(c:Footprint,grid:{gridWidth:number;gridHeight:number},tiles:Map<string,GridTile>,flying=false):boolean {
  const n=footprintWidth(c);
  return Number.isInteger(c.x)&&Number.isInteger(c.y)&&c.x>=0&&c.y>=0&&c.x+n<=grid.gridWidth&&c.y+n<=grid.gridHeight&&footprintCells(c).every(p=>!squareStops(tiles.get(tileKey(p.x,p.y)),()=>flying||hovers(c),c.zFt))&&(n===1||!split(tiles,c.x,c.y,n)||flying||hovers(c));
}
export function canPlaceFootprint(c:OccupancyActor,grid:{gridWidth:number;gridHeight:number},tiles:Map<string,GridTile>,actors:readonly (OccupancyActor&{id:string})[]):boolean {
  return footprintFits(c,grid,tiles)&&canShareFootprint(c,actors);
}
/** Distance between closest squares, not the top-left anchors. */
/** Squares between two spaces along each axis. A creature fills a cube as tall
 * as its space is wide, so height counts from the top of the lower creature. */
function squaresApart(a:Footprint,b:Footprint):{dx:number;dy:number}{
  const na=footprintWidth(a),nb=footprintWidth(b);
  return {dx:Math.max(0,b.x-(a.x+na-1),a.x-(b.x+nb-1)),dy:Math.max(0,b.y-(a.y+na-1),a.y-(b.y+nb-1))};
}
/** Height between two spaces: 0 on a level, 5 for the square directly above. */
export function verticalDistanceFt(a:Footprint,b:Footprint):number{
  const za=a.zFt??0,zb=b.zFt??0;
  return Math.max(0,zb-za-5*(footprintWidth(a)-1),za-zb-5*(footprintWidth(b)-1));
}
export function creatureDistanceFt(a:Footprint,b:Footprint):number {
  const {dx,dy}=squaresApart(a,b);
  return getPf2eDistanceFt3D(0,0,0,dx,dy,verticalDistanceFt(a,b));
}
/** The one melee reach rule, up and down as well as sideways: every Strike,
 * maneuver, touch and hold takes the attacker's reach and asks here. Never add
 * a same-height check beside it. (Not ranged distance or movement: 10 feet
 * also reaches the second square of a diagonal.) */
export function withinCreatureReach(a:Footprint,b:Footprint,reachFt:number):boolean {
  return spacesWithinReach(a,b,reachFt)&&!wallsApart?.(a,b);
}
/** What stands between two creatures on the board in play. `onBoard` in visibility.ts sets it; without a board nothing does. */
let wallsApart:((a:Footprint,b:Footprint)=>boolean)|undefined;
export function setWallsApart(check:typeof wallsApart):typeof wallsApart{const before=wallsApart;wallsApart=check;return before;}
/** Close enough for an effect: beside it, in an aura, within some feet. Nothing reaches through a wall. Effects that
 * ignore walls (senses, tethers, plain measuring) ask creatureDistanceFt instead. */
export function isNear(a:Footprint,b:Footprint,feet:number):boolean{
  return creatureDistanceFt(a,b)<=feet&&!wallsApart?.(a,b);
}
/** Reach by distance alone, for the line checks themselves. */
export function spacesWithinReach(a:Footprint,b:Footprint,reachFt:number):boolean {
  if(a.mountedOnId&&(a.mountedWidth===2||a.mountedWidth===3)&&reachFt>=5)reachFt=Math.max(5,reachFt-5);
  if(creatureDistanceFt(a,b)<=reachFt)return true;
  if(reachFt!==10)return false;
  const {dx,dy}=squaresApart(a,b),height=verticalDistanceFt(a,b),dz=height<=2.5?0:height/5;
  const [near,middle,far]=[dx,dy,dz].sort((x,y)=>x-y);
  return near===0&&middle===2&&far===2;
}
export function footprintCenter(c:Footprint){const half=footprintWidth(c)/2;return {x:c.x+half,y:c.y+half};}
/** Creatures drawn to a point move in this order: the nearer make way first. */
export function nearestFirst<T>(list:readonly T[],point:{readonly x:number;readonly y:number},at:(item:T)=>Footprint):T[]{
 const far=(item:T)=>{const c=footprintCenter(at(item));return Math.hypot(c.x-point.x,c.y-point.y);};
 return [...list].sort((a,b)=>far(a)-far(b));
}
/** Flanking: a line between the flankers' centers must cross opposite sides or
 * corners of the target's space. The line may rise: top and bottom are sides too.
 * A flanker taller than the target counts from the part of its space level with it. */
export function oppositeSides(a:Footprint,b:Footprint,target:Footprint):boolean {
  const n=footprintWidth(target),floor=(target.zFt??0)/5,middle=floor+n/2;
  const center=(c:Footprint)=>{const low=(c.zFt??0)/5+0.5,high=low+footprintWidth(c)-1;return {...footprintCenter(c),z:Math.min(high,Math.max(low,middle))};};
  const p=center(a),q=center(b),from=[p.x,p.y,p.z],to=[q.x,q.y,q.z],low=[target.x,target.y,floor];
  // Up and down, a quarter of a square of leeway: a 5-foot ledge under one flanker does not spoil it.
  const leeway=[1e-9,1e-9,0.25+1e-9],sides:{t:number;axis:number;far:boolean}[]=[];
  for(let axis=0;axis<3;axis++){
    const delta=to[axis]-from[axis];
    if(Math.abs(delta)<1e-9)continue;
    for(const far of [false,true]){
      const t=(low[axis]+(far?n:0)-from[axis])/delta;
      if(t>=0&&t<=1&&[0,1,2].every(o=>{if(o===axis)return true;const at=from[o]+t*(to[o]-from[o]);return at>=low[o]-leeway[o]&&at<=low[o]+n+leeway[o];}))sides.push({t,axis,far});
    }
  }
  return sides.some(s=>!s.far&&sides.some(t=>t.far&&t.axis===s.axis&&Math.abs(s.t-t.t)>1e-9));
}
export function nearestLegalAnchor(c:Footprint&{id?:string},grid:{gridWidth:number;gridHeight:number},tiles:Map<string,GridTile>,actors:Parameters<typeof canPlaceFootprint>[3],maxRadius=Math.max(grid.gridWidth,grid.gridHeight),includeOrigin=true,allow?:(at:Footprint)=>boolean):{x:number;y:number}|undefined {
  for(let r=includeOrigin?0:1;r<=maxRadius;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    const x=c.x+dx,y=c.y+dy,at={...c,x,y};if((!allow||allow(at))&&canPlaceFootprint(at,grid,tiles,actors))return {x,y};
  }
}
export function creatureSizeRank(size?:string):number{return ['Tiny','Small','Medium','Large','Huge','Gargantuan'].indexOf(normalizeCreatureSize(size)??'Medium');}

export type OccupancyActor=Footprint&Partial<Pick<Combatant,'id'|'side'|'defeated'|'mountedOnId'|'traits'|'barrelsThroughIds'|'passesThroughEnemies'|'sourceScopedEffects'>>;
/** Same-faction prone actors are assumed willing; unconscious actors cannot oppose transit.
 * Defeated tokens are removed by the encounter board, not treated as persistent corpses. */
const SWARM_EIDOLON_SOURCE='class-features:RyHp6642poxvehjy';
const isSwarm=(a:OccupancyActor)=>a.traits?.includes('swarm')===true&&(!a.traits.includes('eidolon')||a.sourceScopedEffects?.some(e=>e.sourceId===SWARM_EIDOLON_SOURCE&&e.option.startsWith('dispersed:'))===true);
const isUnconscious=(a:OccupancyActor)=>a.conditions?.some(c=>c.name==='Unconscious')===true;
const isProne=(a:OccupancyActor)=>a.conditions?.some(c=>c.name==='Prone')===true||isUnconscious(a);
const friendly=(a:OccupancyActor,b:OccupancyActor)=>a.side!==undefined&&b.side!==undefined&&(a.side==='enemy')===(b.side==='enemy');
export function sizeAllowsTransit(mover:Footprint,other:Footprint):boolean {
  return normalizeCreatureSize(mover.size)==='Tiny'||Math.abs(creatureSizeRank(mover.size)-creatureSizeRank(other.size))>=3;
}
export function canTransitCreature(mover:OccupancyActor,other:OccupancyActor):boolean{
  return isSwarm(mover)||isSwarm(other)||mover.barrelsThroughIds?.includes(other.id??'')===true||mover.passesThroughEnemies===true||friendly(mover,other)||isUnconscious(other)||sizeAllowsTransit(mover,other);
}
export function canShareFootprint(c:OccupancyActor,actors:readonly (OccupancyActor&{id:string})[]):boolean {
  if(isSwarm(c))return true;
  const overlaps=actors.filter(a=>!a.defeated&&!a.mountedOnId&&!isSwarm(a)&&a.id!==c.id&&bodiesOf(a).some(b=>footprintsOverlap(b,c)));
  if(normalizeCreatureSize(c.size)==='Tiny')return overlaps.filter(a=>normalizeCreatureSize(a.size)==='Tiny').length<4;
  return overlaps.every(a=>normalizeCreatureSize(a.size)==='Tiny'||(isProne(a)&&(friendly(c,a)||isUnconscious(a))&&creatureSizeRank(a.size)<=creatureSizeRank(c.size)));
}
/** A prone creature cannot stand while a larger or ordinary creature occupies its space.
 * Tiny cohabitants use the separate normal shared-space exception. */
export function canStandInFootprint(c:OccupancyActor,actors:readonly (OccupancyActor&{id:string})[]):boolean{
  return isSwarm(c)||normalizeCreatureSize(c.size)==='Tiny'||!actors.some(a=>a.id!==c.id&&!a.defeated&&!a.mountedOnId&&!isSwarm(a)&&normalizeCreatureSize(a.size)!=='Tiny'&&footprintsOverlap(a,c));
}
/** Prevent diagonal movement through the corner of a solid obstacle. The full
 * intermediate footprints must fit, so the swept space of large tokens is checked. */
export function footprintStepFits(from:Footprint,to:Footprint,grid:{gridWidth:number;gridHeight:number},tiles:Map<string,GridTile>,flying=false,climbing=false):boolean{
  const dx=to.x-from.x,dy=to.y-from.y;
  if(Math.abs(dx)>1||Math.abs(dy)>1||(!dx&&!dy)||!footprintFits(to,grid,tiles,flying)||!stepClear(tiles,footprintWidth(from),from,to)&&!flying&&!hovers(from))return false;
  // Nothing is walked or pushed up onto a mound.
  if(climbing)from={...from,zFt:to.zFt};
  else if(!flying&&!hovers(from)&&footprintCells(to).some(p=>squareStops(tiles.get(tileKey(p.x,p.y)),()=>false,from.zFt)))return false;
  return !dx||!dy||(footprintFits({...from,x:to.x},grid,tiles,flying)&&footprintFits({...from,y:to.y},grid,tiles,flying));
}

/** Legacy character sheets lack size. Use only unambiguous published ancestry defaults;
 * explicit imported size always takes precedence. */
export function defaultAncestrySize(ancestry?:string):CreatureSize{
  // Legacy explicit choice, not a general ancestry classification.
  if(ancestry?.trim().toLowerCase()==='awakened animal (tiny)')return 'Tiny';
  const source=ancestrySourceFacts(ancestry??'');
  return normalizeCreatureSize(source?.size)??'Medium';
}

/** Count actual anchor translations, not the number of occupied squares. */
export function countPathDiagonals(path:readonly string[]):number{
  let total=0;
  for(let i=1;i<path.length;i++){
    const [ax,ay]=path[i-1].split(',').map(Number),[bx,by]=path[i].split(',').map(Number);
    if(Math.abs(bx-ax)===1&&Math.abs(by-ay)===1)total++;
  }
  return total;
}
export function diagonalSteps(actor:{diagonalStepsThisTurn?:number}):number{
  return Number.isSafeInteger(actor.diagonalStepsThisTurn)&&actor.diagonalStepsThisTurn!>=0?actor.diagonalStepsThisTurn!:0;
}

/** Merge any active flag-driven terrainModifications into an encounter copy without mutating the source data. */
export function applyEncounterTerrainModifications(
  encounter: CombatEncounterData,
  worldFlags: readonly string[] = [],
): CombatEncounterData {
  if (!encounter.terrainModifications?.length || !worldFlags.length) return encounter;
  const flagSet = new Set(worldFlags);
  const activeMods = encounter.terrainModifications.filter((m) => flagSet.has(m.flag));
  if (!activeMods.length) return encounter;
  const tileMap = buildTileMap(encounter.terrainTiles);
  const extraDarkness = [...(encounter.darknessZones ?? [])];
  for (const mod of activeMods) {
    for (const tile of mod.tiles ?? []) {
      tileMap.set(tileKey(tile.x, tile.y), tile);
    }
    if (mod.darknessZones?.length) {
      extraDarkness.push(...mod.darknessZones);
    }
  }
  return {
    ...encounter,
    terrainTiles: [...tileMap.values()],
    ...(extraDarkness.length ? { darknessZones: extraDarkness } : {}),
  };
}
