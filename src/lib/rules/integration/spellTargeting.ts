import type {Combatant,CombatEncounterData,GridTile,SpellEntry} from '../../../types/pf2e';
import {getBurstCells,getConeCells,getLineCells,getEmanationCells,getTileElevationFt,occupiedSquareKeys} from '../../combatEngine';

import {creatureDistanceFt,footprintFits,footprintWidth} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {primitiveSpellPrograms} from '../../compendium/primitiveSpellPrograms';
/** Source-derived recipient predicates, independent of geometry and choices.
 * No spell-name lookup or guessed damage-type targeting. */
export function spellAreaRecipientPolicy(spell:Pick<SpellEntry,'publishedSpellSourceId'|'name'|'sourceBook'|'ruleStatus'>):'enemy'|'undead'|undefined{
 if(spell.ruleStatus==='custom'||!spell.publishedSpellSourceId)return;
 const row=primitiveSpellPrograms.records.find(r=>r.sourceId===spell.publishedSpellSourceId&&r.name===spell.name&&r.publication===spell.sourceBook&&r.target==='area');
 const policy=row&&'areaRecipients' in row?row.areaRecipients:undefined;
 return policy==='enemy'||policy==='undead'?policy:undefined;
}
export function spellAreaRecipientMatches(policy:ReturnType<typeof spellAreaRecipientPolicy>,caster:Pick<Combatant,'side'>,target:Pick<Combatant,'side'|'traits'>):boolean{
 return policy==='enemy'?(target.side==='enemy')!==(caster.side==='enemy'):policy==='undead'?!!target.traits?.includes('undead'):true;
}
type Point={x:number;y:number;zFt?:number;size?:string;spaceSquares?:number};
type Shape='burst'|'cone'|'line'|'emanation';
type GeometrySpell=Pick<SpellEntry,'targetType'|'rangeFt'|'areaRadiusFt'>;
export interface SpellArea {shape:Shape;sizeFt:number;origin:Point;aim:Point;cells:Set<string>}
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
 * Creatures are hit if any square of their space is in the area. No 3D volumes. */
export function resolveSpellArea(spell:GeometrySpell,caster:Point,aim:Point|undefined,rangeFt:number,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,includeEmanationOrigin=false):SpellArea|undefined{
 const shape=spellAreaShape(spell);
 if(!shape||!inBounds(caster,encounter))return;
 const sizeFt=shape==='burst'?spell.areaRadiusFt??15:shape==='cone'?spell.areaRadiusFt??rangeFt:rangeFt;
 if(!Number.isFinite(sizeFt)||sizeFt<=0)return;
 if(shape==='emanation')return {shape,sizeFt,origin:caster,aim:caster,cells:getEmanationCells(caster.x,caster.y,sizeFt,encounter,tileMap,includeEmanationOrigin,caster.size,caster.spaceSquares)};
 if(!aim||!inBounds(aim,encounter))return;
 if(shape==='burst'){
   if(!validateSpellPoint(caster,aim,rangeFt,encounter,tileMap).ok)return;
   return {shape,sizeFt,origin:aim,aim,cells:getBurstCells(aim.x,aim.y,sizeFt,encounter,tileMap)};
 }
 const n=footprintWidth(caster);
 if(aim.x>=caster.x&&aim.x<caster.x+n&&aim.y>=caster.y&&aim.y<caster.y+n)return;
 const cells=shape==='cone'?getConeCells(caster.x,caster.y,aim.x,aim.y,sizeFt,encounter,tileMap,caster.size,caster.spaceSquares):getLineCells(caster.x,caster.y,aim.x,aim.y,sizeFt,encounter,tileMap,caster.size,caster.spaceSquares);
 return {shape,sizeFt,origin:caster,aim,cells};
}
export function spellAreaTargets<T extends Pick<Combatant,'id'|'x'|'y'|'defeated'>&{size?:string}>(area:SpellArea,actors:readonly T[],casterId:string,includeCaster=false):T[]{
 const seen=new Set<string>();
 return actors.filter(a=>{
   if(a.defeated||seen.has(a.id)||(!includeCaster&&area.shape!=='burst'&&a.id===casterId)||!occupiedSquareKeys(a).some(k=>area.cells.has(k)))return false;
   seen.add(a.id);return true;
 });
}
