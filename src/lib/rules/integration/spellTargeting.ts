import type {Combatant,CombatEncounterData,GridTile,SpellEntry} from '../../../types/pf2e';
import {getBurstCells,getConeCells,getLineCells,getEmanationCells,getPf2eDistanceFt3D,getTileElevationFt,checkLineAndCover,tileKey,occupiedSquareKeys,sizeSquares} from '../../combatEngine';

type Point={x:number;y:number;zFt?:number;size?:string};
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
 const distance=getPf2eDistanceFt3D(caster.x,caster.y,caster.zFt??getTileElevationFt(caster.x,caster.y,tileMap),point.x,point.y,point.zFt??getTileElevationFt(point.x,point.y,tileMap));
 if(!Number.isFinite(distance))return {ok:false as const,reason:'invalid-point' as const};
 if(distance>rangeFt)return {ok:false as const,reason:'out-of-range' as const,distance};
 if(tileMap.get(tileKey(point.x,point.y))?.terrain==='wall'||checkLineAndCover(caster.x,caster.y,point.x,point.y,tileMap).blocked)return {ok:false as const,reason:'blocked' as const,distance};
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
 if(shape==='emanation')return {shape,sizeFt,origin:caster,aim:caster,cells:getEmanationCells(caster.x,caster.y,sizeFt,encounter,tileMap,includeEmanationOrigin,caster.size)};
 if(!aim||!inBounds(aim,encounter))return;
 if(shape==='burst'){
   if(!validateSpellPoint(caster,aim,rangeFt,encounter,tileMap).ok)return;
   return {shape,sizeFt,origin:aim,aim,cells:getBurstCells(aim.x,aim.y,sizeFt,encounter,tileMap)};
 }
 const n=sizeSquares(caster.size);
 if(aim.x>=caster.x&&aim.x<caster.x+n&&aim.y>=caster.y&&aim.y<caster.y+n)return;
 const cells=shape==='cone'?getConeCells(caster.x,caster.y,aim.x,aim.y,sizeFt,encounter,tileMap,caster.size):getLineCells(caster.x,caster.y,aim.x,aim.y,sizeFt,encounter,tileMap,caster.size);
 return {shape,sizeFt,origin:caster,aim,cells};
}
export function spellAreaTargets<T extends Pick<Combatant,'id'|'x'|'y'|'defeated'>&{size?:string}>(area:SpellArea,actors:readonly T[],casterId:string,includeCaster=false):T[]{
 const seen=new Set<string>();
 return actors.filter(a=>{
   if(a.defeated||seen.has(a.id)||(!includeCaster&&area.shape!=='burst'&&a.id===casterId)||!occupiedSquareKeys(a).some(k=>area.cells.has(k)))return false;
   seen.add(a.id);return true;
 });
}

import { hasCondition, addOrUpdateCondition } from '../combat/conditionState';
import { runicWeaponEligible } from '../../playerRules';
import { vitalSpellMode } from '../../spellEffects';

/** One range calculation for preview and execution, including legacy Reach Spell. */
export function legacyCastRange(spell:Pick<SpellEntry,'name'|'rangeFt'>,cost:number,reach:boolean):number{
 const name=spell.name.toLowerCase();
 const base=['heal','harm','heal animal'].includes(name)?cost===1?5:30:spell.rangeFt>0?spell.rangeFt:30;
 return reach&&spell.rangeFt>0?(base===5?30:base+30):base;
}
export function legacySpellTargetMode(spell:SpellEntry):'enemy'|'ally'|'tile'{
 if(['aoeBurst','aoeCone','aoeLine'].includes(spell.targetType)||spell.lightEffect==='darkness'||spell.summonSubtype)return 'tile';
 return spell.name.toLowerCase()==='heal'||spell.healFormula||spell.targetType==='singleAlly'?'ally':'enemy';
}
export function legacyImmediateCast(spell:SpellEntry,cost:number):boolean{
 const name=spell.name.toLowerCase();
 return !!(spell.manualOnly||spell.targetType==='self'||spell.targetType==='emanation'||
   (['heal','harm'].includes(name)&&cost===3)||(spell.lightEffect&&typeof spell.lightEffect==='object')||name.includes('eidolon'));
}
export function legacyValidSpellTargets(caster:Combatant,spell:SpellEntry,actors:readonly Combatant[],range:number,encounter:CombatEncounterData,tileMap:Map<string,GridTile>):Combatant[]{
 const name=spell.name.toLowerCase(),mode=legacySpellTargetMode(spell);
 return actors.filter(c=>{
  if(c.defeated)return false;
  if(name==='guidance'&&hasCondition(c,'Guidance Immunity'))return false;
  if(name==='heal animal'&&!(c.companionKind==='animal_companion'||c.traits?.includes('animal')))return false;
  if(['runic weapon','magic weapon'].includes(name)&&!c.weapons.some(runicWeaponEligible))return false;
  if(['heal','harm','lay on hands'].includes(name)){
   if(vitalSpellMode(name,c,c.side===caster.side)==='none')return false;
  }else if(mode==='ally'?c.side!=='pc':c.side!=='enemy')return false;
  return validateSpellPoint(caster,c,range,encounter,tileMap).ok;
 });
}
type LegacyAim={ok:true;area?:SpellArea}|{ok:false;reason:'area'|'point'|'missing'|'stale'};
export function planLegacySpellAim(spell:SpellEntry,caster:Combatant,cost:number,chosenTarget:Combatant|null|undefined,chosenTile:Point|null|undefined,actors:readonly Combatant[],range:number,encounter:CombatEncounterData,tileMap:Map<string,GridTile>):LegacyAim{
 const name=spell.name.toLowerCase(),shape=spellAreaShape(spell);
 const ordinaryArea=!!shape&&!spell.manualOnly&&!spell.summonSubtype&&!spell.lightEffect&&
  !['heal','harm','lay on hands','bless','bane'].includes(name)&&
  !(spell.targetType==='emanation'&&!spell.saveType&&!spell.damageFormula);
 if(ordinaryArea){
  const area=resolveSpellArea(spell,caster,chosenTile??chosenTarget??undefined,range,encounter,tileMap);
  return area?{ok:true,area}:{ok:false,reason:'area'};
 }
 if(chosenTarget&&!actors.some(c=>c.id===chosenTarget.id&&!c.defeated&&c.x===chosenTarget.x&&c.y===chosenTarget.y&&c.zFt===chosenTarget.zFt))return {ok:false,reason:'stale'};
 if(!chosenTarget&&!spell.manualOnly&&!spell.lightEffect&&!spell.summonSubtype&&['singleEnemy','multiEnemy'].includes(spell.targetType)&&!(['heal','harm'].includes(name)&&cost===3))return {ok:false,reason:'missing'};
 const directional=shape==='cone'||shape==='line';
 const point=chosenTarget??(!directional?chosenTile:null);
 if(point&&!validateSpellPoint(caster,point,range,encounter,tileMap).ok)return {ok:false,reason:'point'};
 return {ok:true};
}
export function legacyOffensiveSpellTargets(spell:SpellEntry,caster:Combatant,chosenTarget:Combatant|null|undefined,chosenTile:Point|null|undefined,area:SpellArea|undefined,selectedTargets:Combatant[]|undefined,actors:readonly Combatant[],range:number,encounter:CombatEncounterData,tileMap:Map<string,GridTile>){
 const primaryTarget=chosenTarget&&chosenTarget.side==='enemy'&&!chosenTarget.defeated?chosenTarget:undefined;
 const originTile=area?.aim??chosenTile??primaryTarget;
 let targets:Combatant[]=primaryTarget?[primaryTarget]:[];
 if(area)targets=spellAreaTargets(area,actors,caster.id);
 else if(spell.targetType==='multiEnemy'){
  const others=actors.filter(c=>c.side==='enemy'&&!c.defeated&&c.id!==primaryTarget?.id&&validateSpellPoint(caster,c,range,encounter,tileMap).ok);
  targets=selectedTargets??[...targets,...others].slice(0,2);
 }
 return {primaryTarget,originTile,targets};
}
export function legacyBuffTargets(spell:SpellEntry,caster:Combatant,chosenTarget:Combatant|null|undefined,turnOwnerId:string|undefined,actors:readonly Combatant[],range:number,encounter:CombatEncounterData,tileMap:Map<string,GridTile>){
 const isEidolonSpell=spell.name.toLowerCase().includes('eidolon');
 const linkedEidolon=isEidolonSpell?actors.find(c=>c.masterCombatantId===turnOwnerId&&c.companionKind==='eidolon'&&!c.defeated):undefined;
 const cells=spell.targetType==='emanation'?getEmanationCells(caster.x,caster.y,range,encounter,tileMap,true,caster.size):null;
 const targets=linkedEidolon?[linkedEidolon]:cells?actors.filter(c=>c.side==='pc'&&!c.defeated&&occupiedSquareKeys(c).some(k=>cells.has(k))):
  [spell.targetType==='singleAlly'&&chosenTarget?.side==='pc'?chosenTarget:caster];
 return {targets,isEidolonSpell};
}
export function applyLegacySpellBuff(state:Combatant[],casterId:string,spell:SpellEntry,targetIds:ReadonlySet<string>,isEidolonSpell:boolean):Combatant[]{
 if(!spell.conditionApplied)return state;
 const condition=spell.conditionApplied;
 return state.map(c=>targetIds.has(c.id)?{...c,conditions:addOrUpdateCondition(
  isEidolonSpell?c.conditions.filter(k=>k.name!=='Boosted'&&k.name!=='Reinforced'):c.conditions,
  {...condition,...(isEidolonSpell?{expiresOnId:casterId,expiresAt:'start' as const}:{})})}:c);
}
