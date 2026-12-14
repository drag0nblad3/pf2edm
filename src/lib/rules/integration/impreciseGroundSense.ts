import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {isOwnedConstructInnovation} from './constructCompanion';
import {hasModification} from './constructModificationChoices';
import type {Combatant,GridTile} from '../../../types/pf2e';
import {footprintCells,creatureDistanceFt,tileKey,getTileElevationFt} from '../combat/gridGeometry';
import {isAirborne} from '../combat/groundContact';
import {publishedSenseRange,ownedSenseSource,publishedSenseSource} from './publishedSenseSource';

/** The structured source sense is the grant. A companion glossary item, if
 * present, must be the actual ordinary owned projection, never custom prose. */
export const isPublishedTremorsenseRoot=(id:string)=>publishedSenseRange(publishedSenseSource(id),'tremorsense','imprecise')!==undefined;
export const isPublishedPreciseTremorsenseRoot=(id:string)=>publishedSenseRange(publishedSenseSource(id),'tremorsense','precise')!==undefined;
const slug=(a:{name:string;slug?:string})=>a.slug??a.name.trim().toLowerCase().replace(/[\s_]+/g,'-');
const ordinary=(s:string)=>['[Reference: Tremorsense]','@Localize[PF2E.NPC.Abilities.Glossary.Tremorsense]'].includes(s);
function boundTremorsense(actor:Combatant,acuity:'imprecise'|'precise'):number|undefined{
 const src=ownedSenseSource(actor),range=publishedSenseRange(src,'tremorsense',acuity);
 if(!src||range===undefined)return;
 const rows=(src.abilities??[]).filter(a=>slug(a).startsWith('tremorsense'));
 const owned=(actor.abilities??[]).filter(a=>a.ruleSlug?.startsWith('tremorsense'));
 if(!rows.length)return owned.length?undefined:range;
 if(rows.length!==1||owned.length!==1)return;
 const row=rows[0],a=owned[0];
 return row.action==='passive'&&row.actions===null&&!row.traits.length&&ordinary(row.text)&&
  a.ruleSlug===slug(row)&&a.name===row.name&&a.type==='passive'&&a.actions==='free'&&!a.traits?.length&&
  a.description==='Published rule (manual unless separately automated): '+row.text?range:undefined;
}

export const publishedTremorsenseRange=(actor:Combatant)=>boundTremorsense(actor,'imprecise');
export const publishedPreciseTremorsenseRange=(actor:Combatant)=>boundTremorsense(actor,'precise');
export function preciseTremorsenseReaches(observer:Combatant,target:Combatant,tiles:Map<string,GridTile>):boolean{
 const range=publishedPreciseTremorsenseRange(observer);
 return range!==undefined&&groundSenseReaches(observer,target,tiles,range);
}

/** The source-owned modification provides imprecise tremorsense at 30 ft. */
export function constructTremorsenseRange(actor:Combatant,state:readonly Combatant[]):number|undefined{
 const owner=state.find(c=>c.id===actor.masterCombatantId);
 return owner&&actor.side==='pc'&&hasModification(actor,'sensory-array')&&isOwnedConstructInnovation(state,owner,actor)?30:undefined;
}

/** Ordinary same-surface vibration detection. Sparse tiles are ground;
 * water, walls and elevation breaks are not part of that surface. Flying
 * and incorporeal creatures do not transmit ordinary ground vibration.
 * Acuity is determined by the source and consumed by visibility and Seek.
 * Vertical and burrowing cases are deferred. */
export function groundSenseReaches(observer:Combatant,target:Combatant,tiles:Map<string,GridTile>,range:number):boolean{
 if(ownedArchetypeGrant(target,'petalStep'))return false;
 if(!Number.isSafeInteger(range)||range<=0||observer.zFt!==target.zFt||creatureDistanceFt(observer,target)>range||
    isAirborne(observer)||isAirborne(target)||target.traits?.some(t=>t.toLowerCase()==='incorporeal')||observer.traits?.some(t=>t.toLowerCase()==='incorporeal'))return false;
 const z=observer.zFt??0;
 const ground=(x:number,y:number)=>{const terrain=tiles.get(tileKey(x,y))?.terrain;return terrain!=='wall'&&terrain!=='water'&&getTileElevationFt(x,y,tiles)===z;};
 const starts=footprintCells(observer).filter(p=>ground(p.x,p.y)),ends=new Set(footprintCells(target).filter(p=>ground(p.x,p.y)).map(p=>tileKey(p.x,p.y)));
 if(!starts.length||!ends.size)return false;
 const queue=starts.map(p=>({...p,steps:0})),seen=new Set(starts.map(p=>tileKey(p.x,p.y)));
 for(let i=0;i<queue.length;i++){
  const p=queue[i];if(ends.has(tileKey(p.x,p.y)))return true;
  if((p.steps+1)*5>range)continue;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const x=p.x+dx,y=p.y+dy,k=tileKey(x,y);
   if(!seen.has(k)&&ground(x,y)){seen.add(k);queue.push({x,y,steps:p.steps+1});}
  }
 }
 return false;
}
