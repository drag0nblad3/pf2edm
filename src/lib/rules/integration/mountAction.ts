import {mountedInPassing} from './ridingOrders';
import {jumpCells} from '../combat/jumping';
import {buck} from './buck';
import {commandAnimal,trainedRider} from './mountCommand';
import {dieRollerFromRandom} from '../resolution/checks';
import {landingSquare,ridingFeat} from './mountedCombat';
import {bodyToRide,characterPair,joinPair,rideable,compelledRideable,independentRidePair} from '../combat/mountedPair';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {creatureDistanceFt,creatureSizeRank,isNear} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {combatActionRestrictions} from './combatConditionProjection';

export const MOUNT='basic:mount',MOUNT_EFFECT='mount.transition';
const source={id:MOUNT,name:'Mount / Dismount',kind:'basic' as const};
export const mountDefinition:ActionDefinition={id:MOUNT,source,automation:'automated',traits:{action:[{id:'move'}]},
 costs:[{id:MOUNT+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},
 effects:[{id:MOUNT+':apply',type:MOUNT_EFFECT,data:{}}]};
export function mountRequest(id:string,actorId:string,mount:string,down:boolean):ActionRequest{
 return {id,actorId,actionId:MOUNT,targetIds:[mount],choices:{down}};
}
function withinMountRange(a:Combatant,m:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 const distance=creatureDistanceFt(a,m);
 if(distance<=5)return true;
 if(distance>10||!ridingFeat(a,'Mounting Leap'))return false;
 for(const key of jumpCells(a,'leap',g.encounter,g.tileMap,state).keys()){
  const [x,y]=key.split(',').map(Number);
  if(isNear({...a,x,y},m,5)&&g.tileMap.get(key)?.terrain!=='hazard')return true;
 }
 return false;
}
export function mountPlan(state:readonly Combatant[],actor:string,target:string,down:unknown,g?:StrikeGeometry){
 const a=state.find(c=>c.id===actor),m=state.find(c=>c.id===target);
 if(!g||!a||!m||a===m||a.id!==g.turnOwnerId||a.side!=='pc'||a.masterCombatantId||a.companionKind||
    m.sourceCharacterId&&!characterPair(a,m)||m.isSummoned||(!independentRidePair(a,m)&&(m.side!==a.side||m.masterCombatantId!==actor||!bodyToRide(a,m)))||
    a.mountedRiderId||m.mountedOnId||a.defeated||a.currentHp<=0||cannotAct(a)||hasCondition(a,'Confused')||
    hasCondition(a,'Controlled')||hasCondition(a,'Prone')||combatActionRestrictions(a,{id:MOUNT,traits:['move']}).length)return;
 if(down===true){
  if(a.conditions.some(c=>c.compelledApproach&&c.sourceId===m.id)||a.mountedOnId!==target||m.mountedRiderId!==actor||a.x!==m.x||a.y!==m.y)return;
  const pos=landingSquare(a,m,state,g.encounter,g.tileMap);
  return pos?state.map(c=>c===a?pos:c===m?{...m,mountedRiderId:undefined}:c):undefined;
 }
 if(down!==false||a.mountedOnId||m.mountedRiderId||m.defeated||m.currentHp<=0||cannotAct(m)||hasCondition(m,'Prone')||
    !(rideable(a,m)||compelledRideable(a,m))||creatureSizeRank(m.size)<=creatureSizeRank(a.size)||!withinMountRange(a,m,state,g)||
    Math.abs(a.zFt-m.zFt)>5||checkCreatureLine(a,m,g.tileMap,10,true).blocked||
    state.some(c=>c.mountedOnId===target||c.mountedRiderId===actor))return;
 const ready=mountedInPassing(a);
 return ready===a?joinPair(state,a,m):joinPair(state.map(c=>c===a?ready:c),ready,m);
}
export function quickMount(a:Combatant,m:Combatant){
 return a.side===m.side&&!characterPair(a,m)&&ridingFeat(a,'Quick Mount')&&a.level>=4&&m.actionsRemaining===0&&!m.matureFreeActionUsed&&
  (!m.commandedThisTurn||!!m.purchasedMount)&&!hasCondition(a,'Fleeing')&&!combatActionRestrictions(a,{id:'basic:command-minion',traits:['concentrate']}).length;
}
export function mountHandler(g?:StrikeGeometry):EffectHandler<Combatant[]>{
 function valid(state:readonly Combatant[],i:EffectInvocation){
  const c=i.action.context;
  return c.instance?.mode==='ordinary'&&c.actionId===MOUNT&&c.targetIds.length===1&&mountPlan(state,c.actorId,c.targetIds[0],c.facts.down,g);
 }
 return {type:MOUNT_EFFECT,validate:(s,i)=>valid(s,i)?[]:[{code:'mount-unavailable',ruleId:MOUNT,message:'Requires an adjacent eligible mount or a legal dismount square.'}],
 begin(s,i,random){
  const pair=valid(s,i);
  if(!pair)throw Error('Mount unavailable');
  const c=i.action.context;
  const r=pair.find(a=>a.id===c.actorId)!,m=pair.find(a=>a.id===c.targetIds[0])!;
  const reaction=buck(pair,i,random);
  const die=!c.facts.down&&isNear(s.find(a=>a.id===r.id)!,m,5)&&quickMount(r,m)&&m.purchasedMount&&!trainedRider(r,m)?dieRollerFromRandom(random)(20):0;
  return {status:'continue',events:reaction.events,trace:[],changes:[{id:i.occurrenceId,type:MOUNT_EFFECT,entityId:c.actorId,source,data:{target:m.id,down:c.facts.down,instance:c.instance!.id,die}},...reaction.changes]};
 }};
}
export function applyMount(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry){
 const {target,down,instance}=change.data;
 const next=typeof target==='string'&&typeof instance==='string'&&change.source.id===MOUNT&&change.id===JSON.stringify([instance,MOUNT+':apply'])&&mountPlan(state,change.entityId,target,down,g);
 if(!next)throw Error('Invalid mounted transition');
 const r=next.find(c=>c.id===change.entityId)!,m=next.find(c=>c.id===target)!;
 if(!down&&isNear(state.find(a=>a.id===r.id)!,m,5)&&quickMount(r,m))return next.map(c=>c!==m?c:m.purchasedMount?commandAnimal(r,m,change.data.die):{...m,commandedThisTurn:true,actionsRemaining:2});
 return next;
}
