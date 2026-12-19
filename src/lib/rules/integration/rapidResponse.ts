import type {CombatEncounterData,Combatant,GridTile} from '../../../types/pf2e';
import type {ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {planGroundMovement} from './groundMovement';
import {hasMovementTerrain} from './temporaryBattlefieldTerrain';
import {computeReachableCells} from '../combat/reachability';
import {creatureDistanceFt,footprintsOverlap} from '../combat/gridGeometry';

/** Rapid Response (Player Core 2 cleric 2, reaction). Trigger: an ally is
 * reduced to 0 Hit Points. Stride toward the triggering ally with a
 * +10-foot circumstance bonus to Speed during this movement. */
export const RAPID_RESPONSE_SOURCE='feats:OcBaEnGdDm6CuSnr';
export const RAPID_RESPONSE='reaction:rapid-response';
export const RAPID_RESPONSE_WINDOW='rapid-response';
export const RAPID_RESPONSE_CHANGE='strike.rapid-response';
const action={id:'stride',traits:['move']};
const source={id:RAPID_RESPONSE_SOURCE,kind:'feat' as const,name:'Rapid Response'};
type Geometry={encounter:Pick<CombatEncounterData,'id'|'gridWidth'|'gridHeight'>;tileMap:Map<string,GridTile>;nowSeconds?:number};

/** The before/after transition of this damage step proves the trigger. */
export function reducedAllyToZero(before:Combatant|undefined,after:Combatant|undefined):boolean{
 return !!before&&!!after&&before.id===after.id&&before.side==='pc'&&before.currentHp>0&&after.currentHp<=0;
}
function eligible(a:Combatant|undefined,ally:Combatant|undefined):a is Combatant{
 return !!a&&!!ally&&a.id!==ally.id&&a.side===ally.side&&a.side==='pc'&&!a.defeated&&a.currentHp>0&&!a.mountedOnId&&!a.mountedRiderId&&
  ownsLowLevelSource(a,RAPID_RESPONSE_SOURCE,2,'Class')&&combatReactionEligible(a,action);
}
/** Every square the reaction's safe Stride can end on: no terrain entry, no
 * path that provokes reactions (the planner without Strike authority refuses
 * those), closer to the ally, and not another creature's space. The player
 * picks one; nearest first. */
export function rapidResponsePlans(state:readonly Combatant[],reactorId:string,allyId:string,g:Geometry){
 const a=state.find(c=>c.id===reactorId),ally=state.find(c=>c.id===allyId);
 if(!eligible(a,ally)||!ally||hasMovementTerrain(state))return [];
 const boosted=state.map(c=>c.id===a.id?{...c,conditions:[...c.conditions,{name:'Movement Speed Bonus' as const,value:10,sourceId:RAPID_RESPONSE_SOURCE}]}:c);
 const mover=boosted.find(c=>c.id===a.id)!;
 // The planner reads only the encounter id and grid size.
 const encounter=g.encounter as CombatEncounterData;
 const start=creatureDistanceFt(a,ally);
 const cells=[...computeReachableCells(mover,encounter,g.tileMap,boosted,'stride',undefined,false,undefined,5,g.nowSeconds).values()]
  .map(c=>{const [x,y]=c.path.at(-1)!.split(',').map(Number);return {x,y,cost:c.cost,d:creatureDistanceFt({...a,x,y},ally)};})
  // A dying ally still occupies its space; only a dead enemy's body does not block.
  .filter(c=>c.d<start&&!state.some(o=>o.id!==a.id&&!(o.side==='enemy'&&o.defeated)&&footprintsOverlap({...a,x:c.x,y:c.y},o)))
  .sort((p,q)=>p.d-q.d||p.cost-q.cost||p.y-q.y||p.x-q.x);
 return cells.flatMap(c=>{
  const p=planGroundMovement(boosted,a.id,'stride',c.x,c.y,{encounter,tileMap:g.tileMap,nowSeconds:g.nowSeconds},undefined,false,true);
  return p.route==='resolver'&&p.path.length>1?[{x:p.x,y:p.y,zFt:p.zFt}]:[];
 });
}
export const rapidResponseActionId=(p:{x:number;y:number})=>RAPID_RESPONSE+':'+p.x+','+p.y;
export function rapidResponseSquare(actionId:string):{x:number;y:number}|undefined{
 const m=/^reaction:rapid-response:(\d+),(\d+)$/.exec(actionId);
 return m?{x:Number(m[1]),y:Number(m[2])}:undefined;
}
export function rapidResponseCandidates(state:readonly Combatant[],e:RuleEvent,g:Geometry):ReactionChoice[]{
 if(e.data.window!==RAPID_RESPONSE_WINDOW||e.targetIds.length!==1)return [];
 return state.flatMap(a=>rapidResponsePlans(state,a.id,e.targetIds[0],g).map(p=>({id:JSON.stringify([e.id,a.id,RAPID_RESPONSE,p.x,p.y]),eventId:e.id,reactorId:a.id,actionId:RAPID_RESPONSE})));
}
export function rapidResponseChange(choice:ReactionChoice,e:RuleEvent):StateChange{
 return {id:choice.id+':stride',type:RAPID_RESPONSE_CHANGE,entityId:choice.reactorId,source,data:{eventId:e.id,allyId:e.targetIds[0]}};
}
/** Pays the reaction and Strides to the chosen square, which must still be
 * one of the replanned safe destinations. */
export function applyRapidResponse(state:readonly Combatant[],reactorId:string,allyId:string,g:Geometry,square:{x:number;y:number}):Combatant[]{
 const p=rapidResponsePlans(state,reactorId,allyId,g).find(p=>p.x===square.x&&p.y===square.y);
 if(!p)throw Error('Rapid Response no longer available');
 return state.map(c=>c.id===reactorId?{...spendCombatReaction(c,action),x:p.x,y:p.y,zFt:p.zFt}:c);
}
export function applyRapidResponseChange(state:readonly Combatant[],change:StateChange,g:Geometry):Combatant[]{
 const {eventId,allyId}=change.data;
 if(change.type!==RAPID_RESPONSE_CHANGE||typeof eventId!=='string'||typeof allyId!=='string')throw Error('Invalid Rapid Response receipt');
 const parts=JSON.parse(change.id.replace(/:stride$/,'')) as [string,string,string,number,number];
 if(parts[0]!==eventId||parts[1]!==change.entityId||parts[2]!==RAPID_RESPONSE)throw Error('Invalid Rapid Response receipt');
 return applyRapidResponse(state,change.entityId,allyId,g,{x:parts[3],y:parts[4]});
}
