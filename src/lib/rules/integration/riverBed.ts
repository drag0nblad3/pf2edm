import type {Combatant,CombatEncounterData} from '../../../types/pf2e';
import type {Json,StateChange} from '../core/contracts';
import {occupiedSquareKeys} from '../combat/gridGeometry';
import {ANEMOS,RIVER,UNIMPEDED_STRIDE,giftInUse,spendGift} from './sustainedGifts';
import {grantCombatTerrain,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';

/** Flowering Path: for a minute, each Step or Stride leaves the squares it goes out of in bloom. */
export const FLOWERING_PATH='feats:V6b42u8dNn7K6FwJ';
const leavesFlowers=(actor:Combatant)=>!!actor.compiledEffects?.modifiers.some(m=>m.recipientId===actor.id&&m.member.selectors.includes('leaves-difficult-terrain'));
/** River Carving Mountains: the squares its caster entered during the free
 * movement stay difficult terrain until the start of the caster's next turn. */
export const RIVER_BED='movement.river-bed';
const source={id:RIVER,kind:'spell' as const,name:'River Carving Mountains'};
export function riverBedChange(id:string,actor:Combatant|undefined,points:readonly {readonly x:number;readonly y:number;readonly zFt:number}[],board:Pick<CombatEncounterData,'id'|'gridWidth'|'gridHeight'>,walking=false):StateChange|undefined{
 // The gust that carried a Leap, or the grace that carried a Stride, is simply over.
 if(giftInUse(actor,ANEMOS))return {id:id+':gust-over',type:RIVER_BED,entityId:actor!.id,source:{id:ANEMOS,kind:'spell',name:'Gift of the Anemos'},data:{}};
 if(giftInUse(actor,UNIMPEDED_STRIDE))return {id:id+':stride-over',type:RIVER_BED,entityId:actor!.id,source:{id:UNIMPEDED_STRIDE,kind:'spell',name:'Unimpeded Stride'},data:{}};
 const flowers=actor&&walking&&leavesFlowers(actor);
 if(!actor||!giftInUse(actor,RIVER)&&!flowers)return;
 // A movement cut short leaves the river only as far as it went.
 const end=points.findIndex(p=>p.x===actor.x&&p.y===actor.y),entered=flowers?points.slice(0,Math.max(0,end)):points.slice(1,end+1),cells=new Map<string,{x:number;y:number;elevationFt:number}>();
 for(const p of entered)for(const key of occupiedSquareKeys({...actor,...p})){
  const [x,y]=key.split(',').map(Number);
  if(x>=0&&y>=0&&x<board.gridWidth&&y<board.gridHeight)cells.set(key,{x,y,elevationFt:p.zFt});
 }
 if(flowers){
  const grant:TemporaryTerrainGrant|undefined=cells.size?{id:JSON.stringify([id,'flowers']),sourceId:FLOWERING_PATH,originId:actor.id,encounterId:board.id,cells:[...cells.values()],difficult:true,duration:{kind:'turns',actorId:actor.id,boundary:'start',remaining:600}}:undefined;
  return grant&&{id:id+':flowers',type:RIVER_BED,entityId:actor.id,source:{id:FLOWERING_PATH,kind:'feat',name:'Flowering Path'},data:{laidGround:JSON.parse(JSON.stringify(grant)) as Json}};
 }
 const grant:TemporaryTerrainGrant|undefined=cells.size?{id:JSON.stringify([id,'river']),sourceId:RIVER,originId:actor.id,encounterId:board.id,cells:[...cells.values()],difficult:true,duration:{kind:'turns',actorId:actor.id,boundary:'start',remaining:1}}:undefined;
 return {id:id+':river-bed',type:RIVER_BED,entityId:actor.id,source,data:grant?{laidGround:JSON.parse(JSON.stringify(grant)) as Json}:{}};
}
export function layRiverBed(state:readonly Combatant[],change:StateChange,board:CombatEncounterData|undefined):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),grant=change.data.laidGround as unknown as TemporaryTerrainGrant|undefined;
 if(change.source.id===FLOWERING_PATH){
  if(!actor||!leavesFlowers(actor)||!board||!grant||grant.sourceId!==FLOWERING_PATH)throw Error('Invalid flowering path');
  return grantCombatTerrain(state,board,grant);
 }
 const spell=[RIVER,ANEMOS,UNIMPEDED_STRIDE].find(id=>id===change.source.id);
 if(!spell||!actor||!giftInUse(actor,spell)||!board||grant&&spell!==RIVER)throw Error('Invalid river movement');
 const next=state.map(c=>c.id===actor.id?spendGift(c,spell):c);
 return grant?grantCombatTerrain(next,board,grant):next;
}
