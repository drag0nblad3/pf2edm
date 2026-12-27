import type {Combatant} from '../../../types/pf2e';
import {footprintCells,tileKey} from '../combat/gridGeometry';
import {boundSpellArea,spellAreaHeight} from '../imports/compiledSpellAreas';

/** "Until it leaves the area": such a hold ends the moment its creature is
 * outside, however it got there, and with the area itself. Coming back does not
 * bring it back. Someone without a height of their own stands on the ground. */
export function releaseLeftAreas(state:Combatant[]):Combatant[]{
 if(!state.some(c=>c.conditions.some(k=>k.endsOutsideArea)))return state;
 return state.map(c=>{
  if(!c.conditions.some(k=>k.endsOutsideArea))return c;
  const occupied=new Set(footprintCells(c).map(p=>tileKey(p.x,p.y)));
  const inside=(ownerId:string|undefined,zoneId:string|undefined)=>{
   const zone=state.find(a=>a.id===ownerId)?.temporaryTerrain?.find(z=>z.id===zoneId),area=zone?.contact&&boundSpellArea(zone.contact),height=area&&spellAreaHeight(area);
   return !!zone&&!!height&&zone.cells.some(p=>occupied.has(tileKey(p.x,p.y))&&(c.zFt===undefined||c.zFt>=p.elevationFt&&c.zFt<p.elevationFt+height));
  };
  const conditions=c.conditions.filter(k=>!k.endsOutsideArea||inside(k.sourceId,k.applicationId));
  return conditions.length===c.conditions.length?c:{...c,conditions};
 });
}
