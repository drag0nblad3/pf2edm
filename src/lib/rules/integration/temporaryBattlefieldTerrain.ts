import type {CombatEncounterData,GridTile,SaveKey} from '../../../types/pf2e';
import {footprintCells,getTileElevationFt,tileKey,type Footprint} from '../combat/gridGeometry';
import {bindDurationTemplate,type DurationBindingContext} from '../effects/durationBinding';
import {advanceDuration,isValidDurationEvent,isValidEffectDuration,type DurationEvent,type EffectDuration} from '../effects/durations';
import {lowerReviewedDuration} from '../effects/reviewedDurationTranslation';
import {isReviewedAmountFormula} from './reviewedPrimitiveValues';

export type TerrainDamageTrigger='enter-square'|'enter-area'|'end-turn';
export interface TerrainDamagePolicy {
 readonly formula:string;
 readonly type:string;
 readonly trigger:TerrainDamageTrigger;
 readonly save?:{readonly statistic:SaveKey;readonly basic:true};
}
export interface TemporaryTerrainPolicy {
 readonly anchor:'target-space'|'cast-area';
 readonly difficult:boolean;
 readonly damage?:TerrainDamagePolicy;
 readonly duration:{readonly boundary:'start'|'end';readonly owner:'origin'|'recipient';readonly turn:'next'}|{readonly value:number;readonly unit:'round'};
}
type TurnDuration=Extract<EffectDuration,{kind:'turns'}>;
export interface TemporaryTerrainCell {readonly x:number;readonly y:number;readonly elevationFt:number}
export interface TemporaryTerrainGrant {
 readonly id:string;
 readonly sourceId:string;
 readonly originId:string;
 readonly encounterId:string;
 readonly cells:readonly TemporaryTerrainCell[];
 readonly difficult:boolean;
 readonly damage?:TerrainDamagePolicy;
 readonly saveDC?:number;
 readonly duration:TurnDuration;
}
type Board=Pick<CombatEncounterData,'id'|'gridWidth'|'gridHeight'>;
const validId=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const int=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v);
const types=['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void'];
const validDamage=(d:TerrainDamagePolicy|undefined)=>!d||isReviewedAmountFormula(d.formula)&&types.includes(d.type)&&['enter-square','enter-area','end-turn'].includes(d.trigger)&&(!d.save||d.save.basic===true&&['fortitude','reflex','will'].includes(d.save.statistic));
const inside=(c:{x:number;y:number},b:Board)=>int(c.x)&&int(c.y)&&c.x>=0&&c.y>=0&&c.x<b.gridWidth&&c.y<b.gridHeight;
const validDC=(dc:unknown):dc is number=>int(dc)&&dc>0;
/** Capture the independently selected cast cells, not a moving creature.
 * A successful root transaction supplies the occurrence ID, reviewed policy,
 * original save DC, geometry and combat clock. No mutation or resource payment. */
export function bindTemporaryTerrain(policy:TemporaryTerrainPolicy,owner:{id:string;sourceId:string;saveDC?:number},
 board:Board,tiles:Map<string,GridTile>,cells:readonly {x:number;y:number}[],context:DurationBindingContext):TemporaryTerrainGrant{
 if(!validId(owner.id)||!validId(owner.sourceId)||!validId(board.id)||!int(board.gridWidth)||!int(board.gridHeight)||board.gridWidth<1||board.gridHeight<1||
  context.clock.kind!=='combat'||context.clock.encounterId!==board.id||!validId(context.originId)||!['target-space','cast-area'].includes(policy.anchor)||typeof policy.difficult!=='boolean'||
  !policy.difficult&&!policy.damage||!validDamage(policy.damage)||(policy.damage?.save?!validDC(owner.saveDC):owner.saveDC!==undefined)||
  !cells.length||cells.length>512||cells.some(c=>!inside(c,board)||tiles.get(tileKey(c.x,c.y))?.terrain==='wall')||
  new Set(cells.map(c=>tileKey(c.x,c.y))).size!==cells.length)throw Error('Invalid temporary terrain authority or geometry');
 if(policy.anchor==='cast-area'&&'owner' in policy.duration&&policy.duration.owner!=='origin')throw Error('Area clock requires origin or separately reviewed recipient');
 const lowered=lowerReviewedDuration(policy.duration,{roundPolicy:'origin-start-or-elapsed'});
 if(!lowered.ok)throw Error(lowered.reason);
 const duration=bindDurationTemplate(lowered.template,context);
 if(duration.kind!=='turns'||duration.remaining>600)throw Error('Temporary terrain requires finite combat turns');
 const ground=cells.map(c=>({x:c.x,y:c.y,elevationFt:getTileElevationFt(c.x,c.y,tiles)})).sort((a,b)=>a.y-b.y||a.x-b.x);
 if(ground.some(c=>!Number.isFinite(c.elevationFt)))throw Error('Unknown terrain floor');
 return {id:owner.id,sourceId:owner.sourceId,originId:context.originId,encounterId:board.id,cells:ground,difficult:policy.difficult,
  ...(policy.damage?{damage:policy.damage}:{}),...(owner.saveDC!==undefined?{saveDC:owner.saveDC}:{}),duration};
}
function validateRoster(grants:readonly TemporaryTerrainGrant[],board:Board){
 if(new Set(grants.map(g=>g.id)).size!==grants.length||grants.some(g=>!validId(g.id)||!validId(g.sourceId)||!validId(g.originId)||g.encounterId!==board.id||
   !isValidEffectDuration(g.duration)||g.duration.kind!=='turns'||g.duration.remaining>600||typeof g.difficult!=='boolean'||!g.difficult&&!g.damage||
   !validDamage(g.damage)||(g.damage?.save?!validDC(g.saveDC):g.saveDC!==undefined)||!g.cells.length||g.cells.length>512||
   g.cells.some(c=>!inside(c,board)||!Number.isFinite(c.elevationFt))||new Set(g.cells.map(c=>tileKey(c.x,c.y))).size!==g.cells.length))
  throw Error('Invalid temporary terrain roster');
}
function contacts(grant:TemporaryTerrainGrant,actor:Footprint,tiles:Map<string,GridTile>):TemporaryTerrainCell[]{
 const occupied=new Set(footprintCells(actor).map(c=>tileKey(c.x,c.y)));
 const elevation=actor.zFt??getTileElevationFt(actor.x,actor.y,tiles);
 return grant.cells.filter(c=>occupied.has(tileKey(c.x,c.y))&&c.elevationFt===elevation&&getTileElevationFt(c.x,c.y,tiles)===c.elevationFt&&tiles.get(tileKey(c.x,c.y))?.terrain!=='wall');
}
export type TerrainContactEvent={readonly kind:'turn-end';readonly actor:Footprint&{id:string}}|
 {readonly kind:'movement-entry';readonly actor:Footprint&{id:string};readonly previous:Footprint};
export interface TerrainDamageContact {
 readonly grantId:string;
 readonly sourceId:string;
 readonly originId:string;
 readonly recipientId:string;
 readonly formula:string;
 readonly damageType:string;
 readonly cells:readonly string[];
 readonly save?:{readonly statistic:SaveKey;readonly basic:true;readonly dc:number};
}
/** Plan one contact per zone for turn end/area entry, or per newly entered
 * square for square entry. A large footprint does not multiply area damage.
 * Existing damage/check kernels must settle each contact before continuing. */
export function planTemporaryTerrainDamage(grants:readonly TemporaryTerrainGrant[],board:Board,tiles:Map<string,GridTile>,event:TerrainContactEvent):TerrainDamageContact[]{
 validateRoster(grants,board);
 if(!validId(event.actor.id)||!inside(event.actor,board)||event.kind==='movement-entry'&&!inside(event.previous,board))throw Error('Invalid terrain contact actor');
 const result:TerrainDamageContact[]=[];
 for(const grant of grants){
  const d=grant.damage;if(!d)continue;
  const now=contacts(grant,event.actor,tiles).map(c=>tileKey(c.x,c.y));
  if(!now.length)continue;
  let hits:string[][]=[];
  if(event.kind==='turn-end'&&d.trigger==='end-turn')hits=[now];
  if(event.kind==='movement-entry'&&d.trigger!=='end-turn'){
   const before=new Set(contacts(grant,event.previous,tiles).map(c=>tileKey(c.x,c.y)));
   if(d.trigger==='enter-area'&&!before.size)hits=[now];
   if(d.trigger==='enter-square')hits=now.filter(k=>!before.has(k)).map(k=>[k]);
  }
  for(const cells of hits)result.push({grantId:grant.id,sourceId:grant.sourceId,originId:grant.originId,recipientId:event.actor.id,
   formula:d.formula,damageType:d.type,cells,...(d.save?{save:{...d.save,dc:grant.saveDC!}}:{})});
 }
 return result;
}
/** Independent overlay; never overwrite authored hazards, objects or water. */
export function temporaryDifficultTerrainCells(grants:readonly TemporaryTerrainGrant[],board:Board,tiles:Map<string,GridTile>):TemporaryTerrainCell[]{
 validateRoster(grants,board);
 const cells=new Map<string,TemporaryTerrainCell>();
 for(const grant of grants)if(grant.difficult)for(const c of grant.cells){
  const k=tileKey(c.x,c.y);
  if(getTileElevationFt(c.x,c.y,tiles)===c.elevationFt&&tiles.get(k)?.terrain!=='wall')cells.set(k,c);
 }
 return [...cells.values()];
}
/** Dispatch after the relevant boundary damage; expiry cannot erase the last
 * eligible end-turn contact. Encounter-end clears even turn-bound zones. */
export function advanceTemporaryTerrain(grants:readonly TemporaryTerrainGrant[],board:Board,event:DurationEvent){
 validateRoster(grants,board);
 if(!isValidDurationEvent(event))throw Error('Invalid terrain boundary event');
 const active:TemporaryTerrainGrant[]=[],expired:TemporaryTerrainGrant[]=[];
 for(const grant of grants){
  const duration=event.kind==='encounter-end'&&event.encounterId===board.id?null:advanceDuration(grant.duration,event);
  if(!duration){expired.push(grant);continue;}
  if(duration.kind!=='turns')throw Error('Invalid terrain clock transition');
  active.push(duration===grant.duration?grant:{...grant,duration});
 }
 return {active,expired};
}
