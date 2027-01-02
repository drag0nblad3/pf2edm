import {ridingFeat} from './mountedCombat';
import type {Combatant,CombatEncounterData,GridTile,DarknessZone} from '../../../types/pf2e';
import {creatureDistanceFt,getPf2eDistanceFt,getTileElevationFt,footprintWidth,tileKey} from '../combat/gridGeometry';
import {checkCreatureLine,isWall} from '../combat/visibility';
import {withinSpellAura} from '../../playerRules';
import {isMarshal} from './dedicationCombatEffects';
import {marshalAuraRadiusFt} from './marshalFollowups';
import {championAuraActive} from '../progression/champion';
import {boundSpellArea} from '../imports/compiledSpellAreas';
import {stanceTerrain} from './auraStanceTerrain';
import {followsCaster,terrainName} from './temporaryBattlefieldTerrain';

export interface BoardEffectArea {id:string;label:string;kind:'aura'|'darkness'|'zone';origin:{x:number;y:number};cells:string[];radiusFt:number;duration?:string;sourceName?:string}

function auraCells(actor:Combatant,radius:number,encounter:CombatEncounterData,tiles:Map<string,GridTile>):string[]{
 const n=footprintWidth(actor),r=Math.ceil(radius/5)+n,cells:string[]=[];
 for(let y=Math.max(0,actor.y-r);y<=Math.min(encounter.gridHeight-1,actor.y+r);y++){
   for(let x=Math.max(0,actor.x-r);x<=Math.min(encounter.gridWidth-1,actor.x+r);x++){
     if(isWall(x,y,tiles))continue;
     const point={x,y,zFt:getTileElevationFt(x,y,tiles)};
     if(withinSpellAura(radius,creatureDistanceFt(actor,point),checkCreatureLine(actor,point,tiles).blocked))cells.push(tileKey(x,y));
   }
 }
 return cells;
}

/** The areas spells and abilities left on the battlefield. Everyone sees those,
 * whoever made them, and they stay when their caster falls. */
function lastingAreas(actors:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>):BoardEffectArea[]{
 return actors.flatMap(actor=>[...(actor.temporaryTerrain??[]),...stanceTerrain(actor,encounter.id)].flatMap((zone):BoardEffectArea[]=>{
  const area=zone.contact&&boundSpellArea(zone.contact),moves=followsCaster(zone),named=area?.name??terrainName(actor,zone);
  if(!named&&zone.concealment||moves&&actor.defeated)return [];
  const xs=zone.cells.map(c=>c.x),ys=zone.cells.map(c=>c.y),left=Math.min(...xs),top=Math.min(...ys),wide=Math.max(...xs)-left+1,high=Math.max(...ys)-top+1,rounds=zone.duration.kind==='turns'?zone.duration.remaining:0;
  return [{id:'terrain:'+zone.id,label:(named??(zone.difficult?'Difficult ground':'Hazardous ground'))+(zone.sustain?' · Sustain':''),kind:'zone',origin:moves?actor:{x:left+(wide-1)/2,y:top+(high-1)/2},
   cells:moves?auraCells(actor,area!.rank.sizeFt,encounter,tiles):zone.cells.map(c=>tileKey(c.x,c.y)),radiusFt:moves?area!.rank.sizeFt:Math.min(wide,high)*2.5,...(zone.id.startsWith('stance:')?{}:{duration:rounds+' round'+(rounds===1?'':'s')}),sourceName:actor.name}];
 }));
}

/** Project source-owned native auras from their current radius and position.
 * Membership remains the domain of the actual aura rules, not this overlay. */
export function buildBoardEffectAreas(actors:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,darkness:readonly DarknessZone[],showEnemyAuras=false):BoardEffectArea[]{
 const result:BoardEffectArea[]=lastingAreas(actors,encounter,tiles),shown=new Set(result.map(a=>a.id));
 for(const actor of actors){
   if(actor.defeated||actor.side==='enemy'&&!showEnemyAuras)continue;
   // These auras are derived by the engine, not persisted as recipient conditions.
   // Reuse its owner predicates; never create or renew any rule effect here.
   const derived=[
    ...(isMarshal(actor)?[{id:'marshal',label:'Marshal Aura',radius:marshalAuraRadiusFt(actor)}]:[]),
    ...(ridingFeat(actor,"Cavalier's Banner")&&actor.mountedOnId?[{id:'cavalier',label:"Cavalier's Banner",radius:30}]:[]),
    ...(championAuraActive(actor)?[{id:'champion',label:"Champion's Aura",radius:15}]:[]),
   ];
   for(const aura of derived)result.push({id:actor.id+':derived:'+aura.id,label:aura.label,kind:'aura',origin:actor,cells:auraCells(actor,aura.radius,encounter,tiles),radiusFt:aura.radius,sourceName:actor.name});
   for(const [i,c] of actor.conditions.entries()){
     const radius=c.auraRadiusFt??(c.name==='Bless Aura'?15:c.name==='Bane Aura'?10:undefined);
     if(!radius||!Number.isFinite(radius)||radius<=0||(c.durationRounds!==undefined&&c.durationRounds<=0))continue;
     if(c.sourceId&&c.sourceId!==actor.id)continue;
     const cells=auraCells(actor,radius,encounter,tiles);
     const duration=c.durationRounds===undefined?undefined:c.durationRounds+' round'+(c.durationRounds===1?'':'s');
     const label=c.name+(c.auraSustain?' · expand with Sustain':c.sustainClock||c.sustainSourceKind?' · Sustain':'');
     result.push({id:actor.id+':'+(c.applicationId??c.name)+':'+i,label,kind:'aura',origin:actor,cells,radiusFt:radius,duration,sourceName:actor.name});
   }
 }
 for(const zone of darkness){
   if(shown.has(zone.id))continue;
  if(zone.concealCells){result.push({id:zone.id,label:'Smoke (concealment)',kind:'darkness',origin:zone,radiusFt:10,cells:[...zone.concealCells]});continue;}
   const cells:string[]=[],r=Math.ceil(zone.radiusFt/5);
   for(let y=Math.max(0,zone.y-r);y<=Math.min(encounter.gridHeight-1,zone.y+r);y++){
     for(let x=Math.max(0,zone.x-r);x<=Math.min(encounter.gridWidth-1,zone.x+r);x++){
       if(!isWall(x,y,tiles)&&getPf2eDistanceFt(zone.x,zone.y,x,y)<=zone.radiusFt)cells.push(tileKey(x,y));
     }
   }
   result.push({id:zone.id,label:zone.level==='dark'?'Darkness':'Dim light zone',kind:'darkness',origin:zone,radiusFt:zone.radiusFt,cells});
 }
 return result;
}
