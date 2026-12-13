import type {Combatant,GridTile} from '../../../types/pf2e';
import {footprintCells,tileKey,getTileElevationFt,creatureDistanceFt} from '../combat/gridGeometry';
import type {EnemyAbility} from '../../../types/pf2e';
import {publishedSenseSource,ownedSenseSource} from './publishedSenseSource';

const glossaryTexts=['[Reference: Wavesense]','@Localize[PF2E.NPC.Abilities.Glossary.Wavesense]'];
type WaveAcuity='precise'|'imprecise';
function waterSense(source:ReturnType<typeof publishedSenseSource>){
 const rows=source?.senses?.filter(s=>s.type==='wavesense')??[];
 const sense=rows[0];
 if(rows.length!==1||!sense||!Number.isSafeInteger(sense.range)||sense.range!<=0||(sense.acuity!=='precise'&&sense.acuity!=='imprecise'))return;
 return {range:sense.range!,acuity:sense.acuity as WaveAcuity};
}
/** Source roots are admitted by structured perception, never creature name. */
export const isPublishedWaterSenseRoot=(id:string)=>waterSense(publishedSenseSource(id))!==undefined;
const abilityKey=(a:{name:string;slug?:string})=>a.slug??a.name.trim().toLowerCase().replace(/\s+/g,'-');
const occurrence=(a:EnemyAbility,range:number,acuity:WaveAcuity)=>a.ruleSlug==='wavesense'&&a.name==='Wavesense ('+(acuity==='precise'?'Precise':'Imprecise')+') '+range+' feet'&&
 a.type==='passive'&&a.actions==='free'&&a.traits?.length===0&&glossaryTexts.some(t=>a.description==='Published rule (manual unless separately automated): '+t);
/** Bind the pinned root's actual sense radius. When a glossary occurrence
 * exists, require its owned projection as well. A structured sense with no
 * accompanying action item is itself an authoritative passive declaration.
 * Any custom wavesense action stays out of this ordinary primitive. */
function ownedWavesense(actor:Combatant){
 const source=ownedSenseSource(actor),sense=waterSense(source);
 if(!sense||!source)return;
 const rows=source.abilities?.filter(a=>abilityKey(a)==='wavesense')??[];
 const owned=actor.abilities?.filter(a=>a.ruleSlug==='wavesense')??[];
 if(!rows.length)return owned.length?undefined:sense;
 if(rows.length!==1||owned.length!==1||rows[0].action!=='passive'||rows[0].actions!==null||rows[0].traits.length||
    !glossaryTexts.includes(rows[0].text)||!occurrence(owned[0],sense.range,sense.acuity))return;
 return sense;
}
export function publishedWavesenseRange(actor:Combatant):number|undefined{
 const sense=ownedWavesense(actor);return sense?.acuity==='imprecise'?sense.range:undefined;
}
export function publishedPreciseWavesenseRange(actor:Combatant):number|undefined{
 const sense=ownedWavesense(actor);return sense?.acuity==='precise'?sense.range:undefined;
}
export function hasReviewedWavesense(actor:Combatant):boolean{return ownedWavesense(actor)!==undefined;}
/** Ordinary water terrain is the board's only water-depth representation.
 * Require both creatures at the same water elevation and connected water
 * within the sense radius. Land or walls cannot transmit the sense.
 * Geometry is shared for both acuities; the normal detection/Seek rules
 * own any change in observer-specific detection. */
export function waterSenseReaches(observer:Combatant,target:Combatant,tiles:Map<string,GridTile>,rangeFt=ownedWavesense(observer)?.range??30):boolean{
 if(!Number.isSafeInteger(rangeFt)||rangeFt<=0||observer.zFt!==target.zFt||creatureDistanceFt(observer,target)>rangeFt)return false;
 const water=(x:number,y:number)=>tiles.get(tileKey(x,y))?.terrain==='water'&&getTileElevationFt(x,y,tiles)===(observer.zFt??0);
 const start=footprintCells(observer).filter(p=>water(p.x,p.y));
 const destinations=new Set(footprintCells(target).filter(p=>water(p.x,p.y)).map(p=>tileKey(p.x,p.y)));
 if(!start.length||!destinations.size)return false;
 const queue=start.map(p=>({...p,steps:0})),seen=new Set(start.map(p=>tileKey(p.x,p.y)));
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(destinations.has(tileKey(p.x,p.y)))return true;
  if((p.steps+1)*5>rangeFt)continue;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const x=p.x+dx,y=p.y+dy,k=tileKey(x,y);
   if(!seen.has(k)&&water(x,y)){seen.add(k);queue.push({x,y,steps:p.steps+1});}
  }
 }
 return false;
}

export function preciseWaterSenseReaches(observer:Combatant,target:Combatant,tiles:Map<string,GridTile>):boolean{
 const range=publishedPreciseWavesenseRange(observer);
 return range!==undefined&&waterSenseReaches(observer,target,tiles,range);
}
