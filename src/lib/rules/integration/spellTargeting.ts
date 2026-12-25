import {bodiesOf} from '../effects/mirrorSelf';
import {containedById,type ContainmentCarrier} from '../effects/internalContainment';
import type {Combatant,CombatEncounterData,GridTile,SpellEntry} from '../../../types/pf2e';
import {getBurstCells,getConeCells,getLineCells,getEmanationCells,getTileElevationFt} from '../../combatEngine';

import {creatureDistanceFt,footprintFits,footprintWidth} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {areaCatches,type AreaVolume} from '../combat/areaGeometry';
type Point={x:number;y:number;zFt?:number;size?:string;spaceSquares?:number}&ContainmentCarrier;
type Shape='burst'|'cone'|'line'|'emanation';
type GeometrySpell=Pick<SpellEntry,'targetType'|'rangeFt'|'areaRadiusFt'|'areaHeightFt'|'areaSquare'>&{/** The side on which a 10-foot-wide line has its second row. */secondRow?:1|-1};
export interface SpellArea extends AreaVolume {origin:Point;aim:Point;cells:Set<string>}
export function spellAreaShape(spell:GeometrySpell):Shape|undefined{
 switch(spell.targetType){
  case 'aoeBurst':return 'burst';
  case 'aoeCone':return 'cone';
  case 'aoeLine':return 'line';
  case 'emanation':return 'emanation';
 }
}
const inBounds=(p:Point,encounter:CombatEncounterData)=>Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<encounter.gridWidth&&p.y<encounter.gridHeight;
export function validateSpellPoint(caster:Point,point:Point,rangeFt:number,encounter:CombatEncounterData,tileMap:Map<string,GridTile>){
 if(!inBounds(point,encounter)||!inBounds(caster,encounter)||!Number.isFinite(rangeFt)||rangeFt<0)return {ok:false as const,reason:'invalid-point' as const};
 const distance=creatureDistanceFt({...caster,zFt:caster.zFt??getTileElevationFt(caster.x,caster.y,tileMap)},{...point,zFt:point.zFt??getTileElevationFt(point.x,point.y,tileMap)});
 if(!Number.isFinite(distance))return {ok:false as const,reason:'invalid-point' as const};
 if(distance>rangeFt)return {ok:false as const,reason:'out-of-range' as const,distance};
 if(!footprintFits(point,encounter,tileMap)||checkCreatureLine({...caster,zFt:caster.zFt??getTileElevationFt(caster.x,caster.y,tileMap)},{...point,zFt:point.zFt??getTileElevationFt(point.x,point.y,tileMap)},tileMap,rangeFt).blocked)return {ok:false as const,reason:'blocked' as const,distance};
 return {ok:true as const,distance};
}
/** Same board geometry for preview and execution. A directional aim point
 * specifies direction only. Bursts start at the aimed square's top-left grid
 * corner; cones, lines and emanations start from the caster's space (size-aware).
 * Creatures are hit if any part of their space is in the area, height included (areaCatches). */
export function resolveSpellArea(spell:GeometrySpell,caster:Point,aim:Point|undefined,rangeFt:number,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,includeEmanationOrigin=false):SpellArea|undefined{
 const shape=spellAreaShape(spell);
 if(!shape||!inBounds(caster,encounter)||containedById(caster))return;
 const sizeFt=shape==='burst'?spell.areaRadiusFt??15:shape==='cone'?spell.areaRadiusFt??rangeFt:rangeFt;
 if(!Number.isFinite(sizeFt)||sizeFt<=0)return;
 const placed=(p:Point):Point=>({...p,zFt:p.zFt??getTileElevationFt(p.x,p.y,tileMap)});
 if(shape==='emanation')return {shape,sizeFt,origin:placed(caster),aim:placed(caster),cells:getEmanationCells(caster.x,caster.y,sizeFt,encounter,tileMap,includeEmanationOrigin,caster.size,caster.spaceSquares)};
 if(!aim||!inBounds(aim,encounter))return;
 const floorFt=getTileElevationFt(aim.x,aim.y,tileMap);
 if(shape==='burst'){
   if(!validateSpellPoint(caster,aim,rangeFt,encounter,tileMap).ok)return;
   return {shape,sizeFt,origin:aim,aim,floorFt,center:{from:placed(caster),rangeFt},...(spell.areaHeightFt?{tallFt:spell.areaHeightFt}:{}),cells:spell.areaSquare?new Set([aim.x+','+aim.y]):getBurstCells(aim.x,aim.y,sizeFt,encounter,tileMap)};
 }
 const n=footprintWidth(caster);
 if(aim.x>=caster.x&&aim.x<caster.x+n&&aim.y>=caster.y&&aim.y<caster.y+n)return;
 const cells=shape==='cone'?getConeCells(caster.x,caster.y,aim.x,aim.y,sizeFt,encounter,tileMap,caster.size,caster.spaceSquares):getLineCells(caster.x,caster.y,aim.x,aim.y,sizeFt,encounter,tileMap,caster.size,caster.spaceSquares,spell.secondRow);
 return {shape,sizeFt,origin:placed(caster),aim,floorFt,cells};
}
export function spellAreaTargets<T extends Pick<Combatant,'id'|'x'|'y'|'defeated'>&{size?:string;zFt?:number}>(area:SpellArea,actors:readonly T[],casterId:string,includeCaster=false):T[]{
 const seen=new Set<string>();
 return actors.filter(a=>{
   if(a.defeated||seen.has(a.id)||(!includeCaster&&area.shape!=='burst'&&a.id===casterId)||!bodiesOf(a).some(b=>areaCatches(area,b,actors)))return false;
   seen.add(a.id);return true;
 });
}
