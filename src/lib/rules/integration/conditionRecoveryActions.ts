import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {cannotAct,hasCondition,resolveRolledEffectSave} from '../../combatEngine';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {sickenedRecovery,resolveRetch,resolveStand} from '../effects/recovery';
import type {ConditionEffect} from '../effects/conditions';

/** Use the same pure recovery operation for the live action, retaining all
 * unrelated condition metadata. Taking Cover ends when the actor stands. */
export function settleStandConditions(conditions:readonly ConditionInstance[]):ConditionInstance[]{
 const projected:ConditionEffect[]=conditions.map((c,index)=>({id:String(index),sourceId:c.sourceId??'unattributed',name:c.name.toLowerCase().replace(/\s+/g,'-'),duration:{kind:'until-removed'}}));
 const remaining=new Set(resolveStand(projected,true).map(c=>c.id));
 return conditions.filter((c,index)=>remaining.has(String(index))&&c.name!=='Taking Cover');
}

export type SickenedRecoveryFloor = (state:readonly Combatant[], actorId:string)=>number;

/** Legacy persistence adapter. Index IDs are scoped to this synchronous plan only.
 * Never retain them across transactions or use them as durable effect identities. */
export function planRetch(state:readonly Combatant[],actorId:string,turnOwnerId:string,natural:number,
  recoveryFloor:SickenedRecoveryFloor=()=>0){
 const actor=state.find(c=>c.id===actorId);
 if(!actor||!(actorId===turnOwnerId||actor.masterCombatantId===turnOwnerId)||cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||combatActionRestrictions(actor,{id:'retch',traits:[]}).length||!Number.isInteger(natural)||natural<1||natural>20)return null;
 const effects:ConditionEffect[]=actor.conditions.flatMap((c,index)=>c.name==='Sickened'?[{
   id:String(index),sourceId:c.sourceId??'legacy',name:'sickened',value:c.value??1,duration:{kind:'until-removed' as const},
   ...(Number.isSafeInteger(c.spellDC)&&c.spellDC!>0?{recoveryDC:c.spellDC}:{})
 }]:[]);
 const plan=sickenedRecovery(effects);
 if(plan.kind!=='save')return null;
 const floor=recoveryFloor(state,actorId),value=Math.max(0,...effects.map(e=>e.value??0));
 if(!Number.isSafeInteger(floor)||floor<0||value<=floor)return null;
 const debit=planCombatActionDebit(state,actorId,1);
 if(!debit)return null;
 const check=resolveRolledEffectSave(actor,'fortitude',natural,plan.dc);
 const recovered=resolveRetch(effects,plan.sourceId,check.degree,floor);
 const byIndex=new Map(recovered.map(e=>[e.id,e.value]));
 const remaining=Math.max(0,...recovered.map(e=>e.value??0));
 const next=applyCombatActionDebit(state,debit).map(c=>c.id!==actorId?c:{...c,conditions:c.conditions.flatMap((k,index)=>{
   if(k.name!=='Sickened')return [k];
   const value=byIndex.get(String(index));
   return value?[{...k,value}]:[];
 })});
 return {state:next,degree:check.degree,remaining,dc:plan.dc};
}
