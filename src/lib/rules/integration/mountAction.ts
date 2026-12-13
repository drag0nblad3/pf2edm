import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {canPlaceFootprint,creatureDistanceFt,creatureSizeRank,footprintWidth,getTileElevationFt,footprintsOverlap} from '../combat/gridGeometry';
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
export function mountPlan(state:readonly Combatant[],actor:string,target:string,down:unknown,g?:StrikeGeometry){
 const a=state.find(c=>c.id===actor),m=state.find(c=>c.id===target);
 if(!g||!a||!m||a===m||a.id!==g.turnOwnerId||a.side!=='pc'||m.side!==a.side||a.masterCombatantId||a.companionKind||
    m.masterCombatantId!==actor||m.companionKind!=='animal_companion'||m.sourceCharacterId||m.isSummoned||
    a.mountedRiderId||m.mountedOnId||a.defeated||a.currentHp<=0||cannotAct(a)||hasCondition(a,'Confused')||
    hasCondition(a,'Controlled')||hasCondition(a,'Prone')||combatActionRestrictions(a,{id:MOUNT,traits:['move']}).length)return;
 if(down===true){
  if(a.mountedOnId!==target||m.mountedRiderId!==actor||a.x!==m.x||a.y!==m.y)return;
  const w=footprintWidth(m),r=footprintWidth(a);
  for(let y=m.y-r;y<m.y+w+1;y++)for(let x=m.x-r;x<m.x+w+1;x++){
   const pos={...a,x,y,zFt:getTileElevationFt(x,y,g.tileMap),mountedOnId:undefined};
   if(footprintsOverlap(pos,m)||!canPlaceFootprint(pos,g.encounter,g.tileMap,state)||creatureDistanceFt(pos,m)>5||
    Math.abs(pos.zFt-m.zFt)>5||checkCreatureLine(m,pos,g.tileMap,5,true).blocked)continue;
   return state.map(c=>c===a?pos:c===m?{...m,mountedRiderId:undefined}:c);
  }
  return;
 }
 if(down!==false||a.mountedOnId||m.mountedRiderId||m.defeated||m.currentHp<=0||cannotAct(m)||hasCondition(m,'Prone')||
    !m.isMount||creatureSizeRank(m.size)<=creatureSizeRank(a.size)||creatureDistanceFt(a,m)>5||
    Math.abs(a.zFt-m.zFt)>5||checkCreatureLine(a,m,g.tileMap,5,true).blocked||
    state.some(c=>c.mountedOnId===target||c.mountedRiderId===actor))return;
 const attacksThisTurn=Math.max(a.attacksThisTurn,m.attacksThisTurn);
 return state.map(c=>c===a?{...a,x:m.x,y:m.y,zFt:m.zFt,mountedOnId:target,attacksThisTurn}:
  c===m?{...m,mountedRiderId:actor,attacksThisTurn}:c);
}
export function mountHandler(g?:StrikeGeometry):EffectHandler<Combatant[]>{
 function valid(state:readonly Combatant[],i:EffectInvocation){
  const c=i.action.context;
  return c.instance?.mode==='ordinary'&&c.actionId===MOUNT&&c.targetIds.length===1&&mountPlan(state,c.actorId,c.targetIds[0],c.facts.down,g);
 }
 return {type:MOUNT_EFFECT,validate:(s,i)=>valid(s,i)?[]:[{code:'mount-unavailable',ruleId:MOUNT,message:'Requires an adjacent eligible mount or a legal dismount square.'}],
 begin(s,i){
  if(!valid(s,i))throw Error('Mount unavailable');
  const c=i.action.context;
  return {status:'continue',events:[],trace:[],changes:[{id:i.occurrenceId,type:MOUNT_EFFECT,entityId:c.actorId,source,data:{target:c.targetIds[0],down:c.facts.down,instance:c.instance!.id}}]};
 }};
}
export function applyMount(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry){
 const {target,down,instance}=change.data;
 const next=typeof target==='string'&&typeof instance==='string'&&change.source.id===MOUNT&&change.id===JSON.stringify([instance,MOUNT+':apply'])&&mountPlan(state,change.entityId,target,down,g);
 if(!next)throw Error('Invalid mounted transition');
 return next;
}
