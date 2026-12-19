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
/** The safe Stride subset used by triggered movement: no terrain entry, no
 * reactions provoked (the planner without Strike authority refuses those),
 * and the end square must be closer to the ally. Nearest square wins. */
export function rapidResponsePlan(state:readonly Combatant[],reactorId:string,allyId:string,g:Geometry){
 const a=state.find(c=>c.id===reactorId),ally=state.find(c=>c.id===allyId);
 if(!eligible(a,ally)||!ally||hasMovementTerrain(state))return;
 const boosted=state.map(c=>c.id===a.id?{...c,conditions:[...c.conditions,{name:'Movement Speed Bonus' as const,value:10,sourceId:RAPID_RESPONSE_SOURCE}]}:c);
 const mover=boosted.find(c=>c.id===a.id)!;
 // The planner reads only the encounter id and grid size.
 const encounter=g.encounter as CombatEncounterData;
 const start=creatureDistanceFt(a,ally);
 const cells=[...computeReachableCells(mover,encounter,g.tileMap,boosted,'stride',undefined,false,undefined,5,g.nowSeconds).values()]
  .map(c=>{const [x,y]=c.path.at(-1)!.split(',').map(Number);return {x,y,cost:c.cost,d:creatureDistanceFt({...a,x,y},ally)};})
  // A dying ally still occupies its space; only a dead enemy's body does not block.
  .filter(c=>c.d<start&&!state.some(o=>o.id!==a.id&&!(o.side==='enemy'&&o.defeated)&&footprintsOverlap({...a,x:c.x,y:c.y},o))).sort((p,q)=>p.d-q.d||p.cost-q.cost||p.y-q.y||p.x-q.x);
 for(const c of cells){
  const p=planGroundMovement(boosted,a.id,'stride',c.x,c.y,{encounter,tileMap:g.tileMap,nowSeconds:g.nowSeconds},undefined,false,true);
  if(p.route==='resolver'&&p.path.length>1)return {x:p.x,y:p.y,zFt:p.zFt,path:p.path};
 }
}
export function rapidResponseCandidates(state:readonly Combatant[],e:RuleEvent,g:Geometry):ReactionChoice[]{
 if(e.data.window!==RAPID_RESPONSE_WINDOW||e.targetIds.length!==1)return [];
 return state.flatMap(a=>{const p=rapidResponsePlan(state,a.id,e.targetIds[0],g);return p?[{id:JSON.stringify([e.id,a.id,RAPID_RESPONSE,p.x,p.y]),eventId:e.id,reactorId:a.id,actionId:RAPID_RESPONSE}]:[];});
}
export function rapidResponseChange(choice:ReactionChoice,e:RuleEvent):StateChange{
 return {id:choice.id+':stride',type:RAPID_RESPONSE_CHANGE,entityId:choice.reactorId,source,data:{eventId:e.id,allyId:e.targetIds[0]}};
}
/** Pays the reaction and moves along the replanned safe Stride. Replay
 * replans from the same state, so the recorded square must still match. */
export function applyRapidResponse(state:readonly Combatant[],reactorId:string,allyId:string,g:Geometry,expected?:{x:number;y:number}):Combatant[]{
 const p=rapidResponsePlan(state,reactorId,allyId,g);
 if(!p||expected&&(p.x!==expected.x||p.y!==expected.y))throw Error('Rapid Response no longer available');
 return state.map(c=>c.id===reactorId?{...spendCombatReaction(c,action),x:p.x,y:p.y,zFt:p.zFt}:c);
}
export function applyRapidResponseChange(state:readonly Combatant[],change:StateChange,g:Geometry):Combatant[]{
 const {eventId,allyId}=change.data;
 if(change.type!==RAPID_RESPONSE_CHANGE||typeof eventId!=='string'||typeof allyId!=='string')throw Error('Invalid Rapid Response receipt');
 const parts=JSON.parse(change.id.replace(/:stride$/,'')) as [string,string,string,number,number];
 if(parts[0]!==eventId||parts[1]!==change.entityId||parts[2]!==RAPID_RESPONSE)throw Error('Invalid Rapid Response receipt');
 return applyRapidResponse(state,change.entityId,allyId,g,{x:parts[3],y:parts[4]});
}
