import type {Combatant,GridTile,ConditionInstance} from '../../../types/pf2e';
import {footprintCells,tileKey} from '../combat/gridGeometry';
import {isAirborne} from '../combat/groundContact';
import {lookupCreature} from '../../bestiary';

const rootId='pathfinder-monster-core:1AZoRkLec47xrTqY';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const source=rootId+'/waterbound';
const text="When not touching water, the living waterfall is Slowed 1 and can't use reactions.";
const published=()=>lookupCreature(rootId)?.abilities.filter(a=>a.name==='Waterbound'&&a.action==='passive'&&a.actions===null&&a.text===text&&a.traits.length===0)??[];
type Owner=Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'>>;
export function ownsWaterbound(a:Owner):boolean{
 const r=a.monsterSaveRoot;
 const rows=a.abilities?.filter(v=>v.name==='Waterbound')??[];
 return a.side==='enemy'&&r?.parentId===rootId&&r.revision===revision&&r.actorId===a.id&&!!r.placementId&&r.placementId===a.sourceEnemyId&&published().length===1&&rows.length===1&&rows[0].type==='passive'&&rows[0].actions==='free'&&rows[0].description==='Published rule (manual unless separately automated): '+text&&rows[0].traits?.length===0;
}
const marker=(c:ConditionInstance)=>c.name==='Slowed'&&c.sourceId===source;
export function waterboundReactionBlocked(a:Owner):boolean{
 return ownsWaterbound(a)&&a.conditions.some(c=>marker(c)&&c.value===1);
}
/** Continuous terrain contact, not a second action pool. Losing water
 * contact applies a separate Slowed source; recovering contact removes only
 * this source. Action recovery reads Slowed at the next turn start.
 * Reaction admission suppresses access without spending the resource. */
export function reconcileWaterbound(a:Combatant,tiles:Map<string,GridTile>|undefined):Combatant{
 if(!ownsWaterbound(a))return a.conditions.some(marker)?{...a,conditions:a.conditions.filter(c=>!marker(c))}:a;
 if(!tiles)return a;
 const touching=!isAirborne(a)&&footprintCells(a).some(p=>{const t=tiles.get(tileKey(p.x,p.y));return t?.terrain==='water'&&(t.elevationFt??0)===(a.zFt??0);});
 const marks=a.conditions.filter(marker);
 if(touching&&!marks.length||!touching&&marks.length===1&&marks[0].value===1)return a;
 const conditions=a.conditions.filter(c=>!marker(c));
 if(!touching)conditions.push({name:'Slowed',value:1,sourceId:source});
 return {...a,conditions};
}
