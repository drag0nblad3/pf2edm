import type {Combatant,GridTile} from '../../../types/pf2e';
import {hasCondition} from '../combat/conditionState';
import {getTileElevationFt} from '../combat/gridGeometry';
import type {StrikeGeometry} from './atomicStrike';
import {validateSpellPoint} from './spellTargeting';

/** Warp Space (feats:eJPu2Sj7XYCM0h0R): an amp for a cantrip with a range. The psychic picks a
 * square within 30 feet; range, line of effect, line of sight and cover are measured from it. */
export const WARP_SPACE_FT=30;
export interface WarpPoint {readonly x:number;readonly y:number}
export function warpPoint(v:unknown):WarpPoint|undefined{
 const p=v as {x?:unknown;y?:unknown}|null|undefined;
 return p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===2&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)?{x:Number(p.x),y:Number(p.y)}:undefined;
}
/** The caster as the spell sees them: standing in the chosen square. For geometry only. */
export const warpedCaster=<T extends Combatant>(caster:T,from:WarpPoint|undefined,tileMap:Map<string,GridTile>):T=>
 from?{...caster,x:from.x,y:from.y,zFt:getTileElevationFt(from.x,from.y,tileMap),size:'Medium',spaceSquares:undefined}:caster;
export const warpedState=<T extends Combatant>(state:readonly T[],casterId:string,from:WarpPoint|undefined,tileMap:Map<string,GridTile>):readonly T[]=>
 from?state.map(c=>c.id===casterId?warpedCaster(c,from,tileMap):c):state;
type Ground=Pick<StrikeGeometry,'encounter'|'tileMap'>;
export const warpSquareOk=(caster:Combatant,p:WarpPoint,g:Ground):boolean=>!hasCondition(caster,'Blinded')&&validateSpellPoint(caster,p,WARP_SPACE_FT,g.encounter,g.tileMap).ok;
/** Every square the player may pick. */
export function warpSquares(caster:Combatant,g:Ground):WarpPoint[]{
 const out:WarpPoint[]=[];
 for(let y=0;y<g.encounter.gridHeight;y++)for(let x=0;x<g.encounter.gridWidth;x++)if((x!==caster.x||y!==caster.y)&&warpSquareOk(caster,{x,y},g))out.push({x,y});
 return out;
}
