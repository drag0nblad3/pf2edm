import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {settleRetch} from './conditionRecoveryActions';
import {combatActionRestrictions} from './combatConditionProjection';
import {cannotAct} from '../combat/conditionState';
import {dieRollerFromRandom} from '../resolution/checks';
import {evilEyeSickenedFloor} from './witchHexEffects';
import {GAPING_FLESH} from './publishedReactions';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';

export const ENEMY_RETCH='basic:enemy-retch';
const source={id:ENEMY_RETCH,kind:'basic' as const,name:'Retch'};
export const enemyRetchDefinition:ActionDefinition={id:ENEMY_RETCH,source,automation:'automated',traits:{action:[]},costs:[{id:ENEMY_RETCH+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:ENEMY_RETCH+':effect',type:ENEMY_RETCH,data:{}}]};
export function enemyRetchRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:ENEMY_RETCH,targetIds:[]};}

/** Recovery uses current source visibility, not a saved or client-selected floor. */
function ordinaryRetch(a:Combatant){
 return a.side==='enemy'&&!cannotAct(a)&&!a.companionKind&&!a.masterCombatantId&&!a.mountedOnId&&!a.mountedRiderId&&
  !a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))&&!combatActionRestrictions(a,{id:'retch',traits:[]}).length;
}
/** Gaping Flesh: no recovery beside the wound that caused it. */
const gapingFloor=(state:readonly Combatant[],a:Combatant)=>Math.max(0,...a.conditions.filter(c=>c.name==='Sickened'&&c.note===GAPING_FLESH&&state.some(s=>s.id===c.sourceId&&!s.defeated&&creatureDistanceFt(s,a)<=5)).map(c=>c.value??1));
function recoveryFloor(state:readonly Combatant[],a:Combatant,g?:StrikeGeometry):number|undefined{
 const gaping=gapingFloor(state,a);
 if(!a.conditions.some(c=>c.name==='Evil Eye'))return gaping;
 if(!g)return;
 return Math.max(gaping,evilEyeSickenedFloor(state,a.id,(caster,target)=>!checkCreatureLine(caster,target,g.tileMap).blocked&&
  ['observed','concealed'].includes(getTargetVisibilityState(caster,target,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state)));
}
export function canNativeEnemyRetch(a:Combatant,g:StrikeGeometry|undefined,state:readonly Combatant[]){
 const floor=recoveryFloor(state,a,g);
 return !!g&&g.turnOwnerId===a.id&&a.actionsRemaining>=1&&ordinaryRetch(a)&&floor!==undefined&&!!settleRetch(a,20,floor);
}
export function createEnemyRetchHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],id:string)=>{
  const a=state.find(c=>c.id===id);
  if(!a||g.turnOwnerId!==id||!ordinaryRetch(a))return;
  const floor=recoveryFloor(state,a,g);
  return floor!==undefined&&settleRetch(a,20,floor)?{a,floor}:undefined;
 };
 return {type:ENEMY_RETCH,validate(state,i){return read(state,i.action.context.actorId)?[]:[{code:'retch-unavailable',ruleId:ENEMY_RETCH,message:'Requires eligible enemy with a known Sickened recovery DC',source}];},
 begin(state,i,random){
  const row=read(state,i.action.context.actorId);if(!row)throw Error('Retch unavailable');
  const {a,floor}=row,natural=dieRollerFromRandom(random)(20),result=settleRetch(a,natural,floor);if(!result)throw Error('Retch outcome unavailable');
  const {dc,degree,remaining}=result;
  return {status:'continue',changes:[{id:i.occurrenceId,type:'enemy.retch',entityId:a.id,source,data:{natural,dc,degree,remaining,floor,conditions:JSON.stringify(a.conditions)}}],
   events:[{id:i.occurrenceId+':save',type:'check.degree',transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:ENEMY_RETCH,targetIds:[],data:{natural,dc,degree,remaining,save:'fortitude'}}],trace:[]};
 }};
}
export function applyEnemyRetchChange(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),d=change.data;
 if(!a||!ordinaryRetch(a)||change.type!=='enemy.retch'||change.source.id!==source.id||change.source.kind!==source.kind||change.source.name!==source.name||Object.keys(d).length!==6||d.conditions!==JSON.stringify(a.conditions)||typeof d.natural!=='number')throw Error('Invalid Retch receipt');
 const floor=recoveryFloor(state,a,g);
 if(floor===undefined||d.floor!==floor)throw Error('Unbound Retch recovery floor');
 const result=settleRetch(a,d.natural,floor);
 if(!result||d.dc!==result.dc||d.degree!==result.degree||d.remaining!==result.remaining)throw Error('Retch outcome differs from live save');
 return state.map(c=>c.id===a.id?{...c,conditions:result.conditions}:c);
}
