import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import type {Json,StateChange} from '../core/contracts';
import {occupiedSquareKeys} from '../combat/gridGeometry';
import {ANEMOS,RIVER,UNIMPEDED_STRIDE,giftInUse,spendGift} from './sustainedGifts';
import {grantCombatTerrain,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';

/** River Carving Mountains: the squares its caster entered during the free
 * movement stay difficult terrain until the start of the caster's next turn. */
export const RIVER_BED='movement.river-bed';
const source={id:RIVER,kind:'spell' as const,name:'River Carving Mountains'};
export function riverBedChange(id:string,actor:Combatant|undefined,points:readonly {readonly x:number;readonly y:number;readonly zFt:number}[],board:Pick<CombatEncounterData,'id'|'gridWidth'|'gridHeight'>):StateChange|undefined{
 // The gust that carried a Leap, or the grace that carried a Stride, is simply over.
 if(giftInUse(actor,ANEMOS))return {id:id+':gust-over',type:RIVER_BED,entityId:actor!.id,source:{id:ANEMOS,kind:'spell',name:'Gift of the Anemos'},data:{}};
 if(giftInUse(actor,UNIMPEDED_STRIDE))return {id:id+':stride-over',type:RIVER_BED,entityId:actor!.id,source:{id:UNIMPEDED_STRIDE,kind:'spell',name:'Unimpeded Stride'},data:{}};
 if(!actor||!giftInUse(actor,RIVER))return;
 // A movement cut short leaves the river only as far as it went.
 const end=points.findIndex(p=>p.x===actor.x&&p.y===actor.y),entered=points.slice(1,end+1),cells=new Map<string,{x:number;y:number;elevationFt:number}>();
 for(const p of entered)for(const key of occupiedSquareKeys({...actor,...p})){
  const [x,y]=key.split(',').map(Number);
  if(x>=0&&y>=0&&x<board.gridWidth&&y<board.gridHeight)cells.set(key,{x,y,elevationFt:p.zFt});
 }
 const grant:TemporaryTerrainGrant|undefined=cells.size?{id:JSON.stringify([id,'river']),sourceId:RIVER,originId:actor.id,encounterId:board.id,cells:[...cells.values()],difficult:true,duration:{kind:'turns',actorId:actor.id,boundary:'start',remaining:1}}:undefined;
 return {id:id+':river-bed',type:RIVER_BED,entityId:actor.id,source,data:grant?{laidGround:JSON.parse(JSON.stringify(grant)) as Json}:{}};
}
export function layRiverBed(state:readonly Combatant[],change:StateChange,board:CombatEncounterData|undefined):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),grant=change.data.laidGround as unknown as TemporaryTerrainGrant|undefined;
 const spell=[RIVER,ANEMOS,UNIMPEDED_STRIDE].find(id=>id===change.source.id);
 if(!spell||!actor||!giftInUse(actor,spell)||!board||grant&&spell!==RIVER)throw Error('Invalid river movement');
 const next=state.map(c=>c.id===actor.id?spendGift(c,spell):c);
 return grant?grantCombatTerrain(next,board,grant):next;
}
