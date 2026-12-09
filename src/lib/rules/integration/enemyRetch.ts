import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {settleRetch} from './conditionRecoveryActions';
import {combatActionRestrictions} from './combatConditionProjection';
import {cannotAct} from '../combat/conditionState';
import {dieRollerFromRandom} from '../resolution/checks';

export const ENEMY_RETCH='basic:enemy-retch';
const source={id:ENEMY_RETCH,kind:'basic' as const,name:'Retch'};
export const enemyRetchDefinition:ActionDefinition={id:ENEMY_RETCH,source,automation:'automated',traits:{action:[]},costs:[{id:ENEMY_RETCH+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:ENEMY_RETCH+':effect',type:ENEMY_RETCH,data:{}}]};
export function enemyRetchRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:ENEMY_RETCH,targetIds:[]};}

/** Evil Eye has a visibility-dependent minimum and remains with its current
 * owner until geometry-backed recovery receipts are supported. */
function ordinaryRetch(a:Combatant){
 return a.side==='enemy'&&!cannotAct(a)&&!a.companionKind&&!a.masterCombatantId&&!a.mountedOnId&&!a.mountedRiderId&&
  !a.conditions.some(c=>['Confused','Fleeing','Controlled','Evil Eye'].includes(c.name))&&!combatActionRestrictions(a,{id:'retch',traits:[]}).length;
}
export function canNativeEnemyRetch(a:Combatant,g:StrikeGeometry|undefined){
 return !!g&&g.turnOwnerId===a.id&&!g.regeneration?.grants.length&&a.actionsRemaining>=1&&ordinaryRetch(a)&&!!settleRetch(a,20);
}
export function createEnemyRetchHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],id:string)=>{
  const a=state.find(c=>c.id===id);return a&&g.turnOwnerId===id&&ordinaryRetch(a)&&settleRetch(a,20)?a:undefined;
 };
 return {type:ENEMY_RETCH,validate(state,i){return read(state,i.action.context.actorId)?[]:[{code:'retch-unavailable',ruleId:ENEMY_RETCH,message:'Requires eligible enemy with a known Sickened recovery DC',source}];},
 begin(state,i,random){
  const a=read(state,i.action.context.actorId);if(!a)throw Error('Retch unavailable');
  const natural=dieRollerFromRandom(random)(20),result=settleRetch(a,natural);if(!result)throw Error('Retch outcome unavailable');
  const {dc,degree,remaining}=result;
  return {status:'continue',changes:[{id:i.occurrenceId,type:'enemy.retch',entityId:a.id,source,data:{natural,dc,degree,remaining,conditions:JSON.stringify(a.conditions)}}],
   events:[{id:i.occurrenceId+':save',type:'check.degree',transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:ENEMY_RETCH,targetIds:[],data:{natural,dc,degree,remaining,save:'fortitude'}}],trace:[]};
 }};
}
export function applyEnemyRetchChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),d=change.data;
 if(!a||!ordinaryRetch(a)||change.type!=='enemy.retch'||change.source.id!==source.id||change.source.kind!==source.kind||change.source.name!==source.name||Object.keys(d).length!==5||d.conditions!==JSON.stringify(a.conditions)||typeof d.natural!=='number')throw Error('Invalid Retch receipt');
 const result=settleRetch(a,d.natural);
 if(!result||d.dc!==result.dc||d.degree!==result.degree||d.remaining!==result.remaining)throw Error('Retch outcome differs from live save');
 return state.map(c=>c.id===a.id?{...c,conditions:result.conditions}:c);
}
