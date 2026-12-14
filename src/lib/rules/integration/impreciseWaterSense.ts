import type {Combatant,GridTile} from '../../../types/pf2e';
import {footprintCells,tileKey,getTileElevationFt,creatureDistanceFt} from '../combat/gridGeometry';
import type {EnemyAbility} from '../../../types/pf2e';
import {publishedSenseSource,ownedSenseSource,publishedSenseRange} from './publishedSenseSource';
import {isAirborne} from '../combat/groundContact';

const glossaryTexts=['[Reference: Wavesense]','@Localize[PF2E.NPC.Abilities.Glossary.Wavesense]'];
/** Source roots are admitted by the structured perception sense entry, not
 * by the creature name. Unsupported acuities remain outside this primitive. */
export const isPublishedWaterSenseRoot=(id:string)=>['imprecise','precise'].some(a=>publishedSenseRange(publishedSenseSource(id),'wavesense',a as 'imprecise'|'precise')!==undefined);
const abilityKey=(a:{name:string;slug?:string})=>a.slug??a.name.trim().toLowerCase().replace(/\s+/g,'-');
const occurrence=(a:EnemyAbility,range:number,acuity:'imprecise'|'precise')=>a.ruleSlug==='wavesense'&&a.name==='Wavesense ('+(acuity==='precise'?'Precise':'Imprecise')+') '+range+' feet'&&
 a.type==='passive'&&a.actions==='free'&&a.traits?.length===0&&glossaryTexts.some(t=>a.description==='Published rule (manual unless separately automated): '+t);
/** Bind the pinned root's actual sense radius. When a glossary occurrence
 * exists, require its owned projection as well. A structured sense with no
 * accompanying action item is itself an authoritative passive declaration.
 * Any custom wavesense action stays out of this ordinary primitive. */
function boundWavesense(actor:Combatant,acuity:'imprecise'|'precise'):number|undefined{
 const source=ownedSenseSource(actor),range=publishedSenseRange(source,'wavesense',acuity);
 if(range===undefined||!source)return;
 const rows=source.abilities?.filter(a=>abilityKey(a)==='wavesense')??[];
 const owned=actor.abilities?.filter(a=>a.ruleSlug==='wavesense')??[];
 if(!rows.length)return owned.length?undefined:range;
 if(rows.length!==1||owned.length!==1||rows[0].action!=='passive'||rows[0].actions!==null||rows[0].traits.length||
    !glossaryTexts.includes(rows[0].text)||owned[0].description!=='Published rule (manual unless separately automated): '+rows[0].text||!occurrence(owned[0],range,acuity))return;
 return range;
}
export const publishedWavesenseRange=(actor:Combatant)=>boundWavesense(actor,'imprecise');
export const publishedPreciseWavesenseRange=(actor:Combatant)=>boundWavesense(actor,'precise');
export function hasReviewedWavesense(actor:Combatant):boolean{return publishedWavesenseRange(actor)!==undefined||publishedPreciseWavesenseRange(actor)!==undefined;}
/** A precise water sense does not reach an airborne or incorporeal creature,
 * and requires the same connected water surface as the imprecise version. */
export function preciseWavesenseReaches(observer:Combatant,target:Combatant,tiles:Map<string,GridTile>):boolean{
 const range=publishedPreciseWavesenseRange(observer);
 return range!==undefined&&!isAirborne(observer)&&!isAirborne(target)&&!observer.traits?.includes('incorporeal')&&!target.traits?.includes('incorporeal')&&waterSenseReaches(observer,target,tiles,range);
}
/** Ordinary water terrain is the board's only water-depth representation.
 * Require both creatures at the same water elevation and connected water
 * within the sense radius. Land or walls cannot transmit the sense.
 * This supplies imprecise detection only; the normal Seek check owns
 * improvement from undetected to hidden. */
export function waterSenseReaches(observer:Combatant,target:Combatant,tiles:Map<string,GridTile>,rangeFt=publishedWavesenseRange(observer)??publishedPreciseWavesenseRange(observer)??30):boolean{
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

/** Compatibility name for the same source-checked precise water sense. */
export const preciseWaterSenseReaches=preciseWavesenseReaches;
