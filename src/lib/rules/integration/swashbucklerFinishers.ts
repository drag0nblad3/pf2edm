import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {preciseStrikeWeaponEligible,swashbucklerPrecision} from '../../playerRules';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {hasCondition} from '../combat/conditionState';
import {explicitConditionImmunity} from './creatureImmunity';

/** Swashbuckler finishers as native Strike variants (Player Core 2).
 * Finisher rules (class-features:pyo0vmxUFIFX2GNl): only with panache and a
 * weapon that deals Precise Strike damage; panache is lost immediately after;
 * no further attack actions this turn; Precise Strike becomes dice. */
export const CONFIDENT_FINISHER='class:confident-finisher';
export const UNBALANCING_FINISHER='feat:unbalancing-finisher';
export const finisherIds:readonly string[]=[CONFIDENT_FINISHER,UNBALANCING_FINISHER];
export const confidentFinisherSource={id:'actions:K878asDgf1EF0B9S',kind:'class' as const,name:'Confident Finisher'};
export const unbalancingFinisherSource={id:'feats:VXA50vhIRCBt4vvP',kind:'feat' as const,name:'Unbalancing Finisher'};
export const FINISHER_SPENT='strike.finisher-spent';
export const FINISHER_AFTERMATH='strike.finisher-aftermath';
const isSwashbuckler=(a:Combatant)=>a.side==='pc'&&a.className?.trim().toLowerCase()==='swashbuckler';

export function finisherIssue(a:Combatant,t:Combatant,w:WeaponAttack,actionId:string,mode:string,turnOwnerId:string|undefined):string|undefined{
 if(!finisherIds.includes(actionId))return;
 if(mode!=='ordinary'||turnOwnerId!==a.id)return 'Finishers are your own actions on your turn';
 if(!isSwashbuckler(a)||!hasCondition(a,'Panache'))return 'Finishers require panache';
 if(!preciseStrikeWeaponEligible(a,w,creatureDistanceFt(a,t)))return 'Finishers need a weapon that deals Precise Strike damage';
 if(actionId===UNBALANCING_FINISHER&&(w.isRanged||!acquiredClassFeat(a,'swashbuckler','unbalancing finisher',2)))return 'Unbalancing Finisher requires the feat and a melee Strike';
 return;
}
/** Precise Strike on a finisher: 2d6, +1d6 at 5th, 9th, 13th and 17th. */
export const finisherPrecisionDice=(a:Combatant)=>swashbucklerPrecision(a.level,true);
/** Confident Finisher failure: half the Precise Strike dice (not on a critical failure). */
export const confidentFailureDice=(a:Combatant,actionId:string,degree:string)=>actionId===CONFIDENT_FINISHER&&degree==='failure'?finisherPrecisionDice(a):0;

export function finisherSpentChange(id:string,actorId:string,actionId:string):StateChange{
 return {id,type:FINISHER_SPENT,entityId:actorId,source:actionId===CONFIDENT_FINISHER?confidentFinisherSource:unbalancingFinisherSource,data:{actionId}};
}
export function applyFinisherSpent(state:readonly Combatant[],change:StateChange):Combatant[]{
 const a=state.find(c=>c.id===change.entityId);
 if(change.type!==FINISHER_SPENT||!a||typeof change.data.actionId!=='string'||!finisherIds.includes(change.data.actionId)||!isSwashbuckler(a))throw Error('Invalid finisher receipt');
 return state.map(c=>c===a?{...c,finisherUsed:true,conditions:c.conditions.filter(k=>k.name!=='Panache')}:c);
}

/** After the finisher's damage settles: Unbalancing Finisher leaves a
 * damaged target off-guard until the end of your next turn; Finishing
 * Follow-Through (feats:DY6pNO3GzHeKSxmQ) regains panache when the finisher
 * brings the target to 0 HP. */
export function planFinisherAftermath(id:string,actionId:string,before:Combatant|undefined,after:Combatant|undefined,owner:Combatant|undefined,turnOwnerId:string|undefined):StateChange|undefined{
 if(!finisherIds.includes(actionId)||!before||!after||!owner||before.id!==after.id)return;
 const damaged=after.currentHp+(after.tempHp??0)<before.currentHp+(before.tempHp??0);
 const offGuard=actionId===UNBALANCING_FINISHER&&damaged&&!explicitConditionImmunity(after,{name:'Off-Guard'});
 const panache=before.currentHp>0&&after.currentHp<=0&&acquiredClassFeat(owner,'swashbuckler','finishing follow-through',2);
 if(!offGuard&&!panache)return;
 return {id,type:FINISHER_AFTERMATH,entityId:owner.id,source:offGuard?unbalancingFinisherSource:{id:'feats:DY6pNO3GzHeKSxmQ',kind:'feat',name:'Finishing Follow-Through'},
  data:{actionId,targetId:after.id,...(offGuard?{offGuard:true}:{}),...(panache?{panache:true}:{}),...(turnOwnerId===undefined?{}:{turnOwnerId})}};
}
export function applyFinisherAftermath(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,owner=state.find(c=>c.id===change.entityId),t=state.find(c=>c.id===d.targetId);
 if(change.type!==FINISHER_AFTERMATH||!owner||!t||typeof d.actionId!=='string'||!finisherIds.includes(d.actionId)||(d.offGuard!==undefined&&(d.offGuard!==true||d.actionId!==UNBALANCING_FINISHER))||(d.panache!==undefined&&(d.panache!==true||!acquiredClassFeat(owner,'swashbuckler','finishing follow-through',2))))throw Error('Invalid finisher aftermath');
 const offGuard:ConditionInstance={name:'Off-Guard',sourceId:owner.id,durationRounds:d.turnOwnerId===owner.id?2:1,expiresOnId:owner.id,expiresAt:'end'};
 return state.map(c=>{
  let next=c;
  if(d.offGuard===true&&c.id===t.id)next={...next,conditions:[...next.conditions,offGuard]};
  if(d.panache===true&&c.id===owner.id)next={...next,conditions:[...next.conditions.filter(k=>k.name!=='Panache'),{name:'Panache'}]};
  return next;
 });
}
