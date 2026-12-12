import type {Combatant,GridTile} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import links from '../../../data/compendium/feats-source-links.json';
import {isAirborne} from './groundContact';
import {occupiedSquareKeys,getTileElevationFt} from './gridGeometry';

const source='feats:MTO0spetPKyIa4sT';
export function waterSprintRank(actor:Combatant):number{
 const rank=actor.skillRanks?.athletics??0;
 return actor.side==='pc'&&!actor.masterCombatantId&&!actor.mountedOnId&&!actor.mountedRiderId&&!isAirborne(actor)&&
 actor.level>=7&&[6,8].includes(rank)&&!isDniFeat('Water Sprint',source)&&actor.feats?.some(f=>f.level>=7&&f.level<=actor.level&&
 (f.sourceLink?f.sourceLink.documentId===source&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source):f.publishedFeatSourceId===source))?rank:0;
}
type Point={x:number;y:number};
const point=(key:string):Point=>{const [x,y]=key.split(',').map(Number);return {x,y};};
const direction=(a:Point,b:Point)=>[b.x-a.x,b.y-a.y].join(',');
const diagonal=(a:Point,b:Point)=>a.x!==b.x&&a.y!==b.y;
const dry=(actor:Combatant,p:Point,tiles:Map<string,GridTile>)=>occupiedSquareKeys({...actor,...p}).every(k=>tiles.get(k)?.terrain!=='water'&&tiles.get(k)?.terrain!=='wall');
const wet=(actor:Combatant,p:Point,tiles:Map<string,GridTile>)=>occupiedSquareKeys({...actor,...p}).some(k=>tiles.get(k)?.terrain==='water');

/** Only waive the water terrain surcharge for an eligible Stride step.
 * Use actual distance of the initial dry runup, not difficult terrain cost.
 * The caller still validates walls, occupancy, reactions and live budget.
 * A final water square becomes normal submerged terrain after placement. */
export function waterSprintSurfaceStep(actor:Combatant,tiles:Map<string,GridTile>,route:readonly string[],index:number,speed:number,initialDiagonals:number):boolean{
 const rank=waterSprintRank(actor);
 if(!rank||index<1||index>=route.length||!Number.isFinite(speed)||speed<=0)return false;
 const points=route.map(point);
 if(!points.every(p=>Number.isInteger(p.x)&&Number.isInteger(p.y))||!dry(actor,points[0],tiles)||!wet(actor,points[index],tiles))return false;
 const from=points[index-1],to=points[index],elev=getTileElevationFt(from.x,from.y,tiles);
 if(getTileElevationFt(to.x,to.y,tiles)!==elev||[from,to].some(p=>occupiedSquareKeys({...actor,...p}).some(k=>(tiles.get(k)?.elevationFt??0)!==elev)))return false;
 if(rank===8)return true;
 const heading=direction(points[0],points[1]);
 if(points.slice(1).some((p,i)=>direction(points[i],p)!==heading))return false;
 let distance=0,diag=initialDiagonals;
 for(let i=1;i<points.length&&dry(actor,points[i],tiles);i++){
  distance+=diagonal(points[i-1],points[i])&&++diag%2===0?10:5;
 }
 return distance>=speed/2;
}
/** Reconstruct starting diagonal parity from the current live actor's
 * counter and the already-traversed prefix. */
export function waterSprintLiveStep(actor:Combatant,tiles:Map<string,GridTile>,route:readonly string[],nextKey:string,speed:number,diagonals:number):boolean{
 const index=route.indexOf(nextKey);
 if(index<1)return false;
 let prior=0;
 for(let i=1;i<index;i++)if(diagonal(point(route[i-1]),point(route[i])))prior++;
 return waterSprintSurfaceStep(actor,tiles,route,index,speed,diagonals-prior);
}
