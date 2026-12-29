import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {preciseStrikeWeaponEligible,swashbucklerPrecision} from '../../playerRules';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {hasCondition} from '../combat/conditionState';
import {explicitConditionImmunity} from './creatureImmunity';
import {reactionStepPlans} from './publishedScuttle';
import {projectGroundMove,type GroundGeometry} from './groundMovement';

/** Swashbuckler finishers as native Strike variants (Player Core 2).
 * Finisher rules (class-features:pyo0vmxUFIFX2GNl): only with panache and a
 * weapon that deals Precise Strike damage; panache is lost immediately after;
 * no further attack actions this turn; Precise Strike becomes dice. */
export const CONFIDENT_FINISHER='class:confident-finisher';
export const UNBALANCING_FINISHER='feat:unbalancing-finisher';
export const RETREATING_FINISHER='feat:retreating-finisher';
/** Twirling Throw (strikeVariants row) is a finisher Strike too. */
export const TWIRLING_THROW='feat:twirling-throw';
/** Perfect Finisher (publishedStrikeVariants row): the attack roll is made twice. */
export const PERFECT_FINISHER='feats:BuaTJxALqxM5EZav';
/** Impaling Finisher is a paired activity: one attack compared to two foes in a line. */
export const IMPALING_FINISHER='activity:impaling-finisher';
export const impalingFinisherSource={id:'feats:Qfn7lmOeXfBtpG4O',kind:'feat' as const,name:'Impaling Finisher'};
export const finisherIds:readonly string[]=[CONFIDENT_FINISHER,UNBALANCING_FINISHER,RETREATING_FINISHER,TWIRLING_THROW,PERFECT_FINISHER];
const anyFinisher=(id:string)=>id===IMPALING_FINISHER||finisherIds.includes(id);
export const confidentFinisherSource={id:'actions:K878asDgf1EF0B9S',kind:'class' as const,name:'Confident Finisher'};
export const unbalancingFinisherSource={id:'feats:VXA50vhIRCBt4vvP',kind:'feat' as const,name:'Unbalancing Finisher'};
export const retreatingFinisherSource={id:'feats:HxMkvkxd8QMXcQ67',kind:'feat' as const,name:'Retreating Finisher'};
const twirlingThrowSource={id:'feats:WGGLlrhV8cKFn1v0',kind:'feat' as const,name:'Twirling Throw'};
const finisherSource=(id:string)=>id===CONFIDENT_FINISHER?confidentFinisherSource:id===UNBALANCING_FINISHER?unbalancingFinisherSource:id===TWIRLING_THROW?twirlingThrowSource:id===IMPALING_FINISHER?impalingFinisherSource:id===PERFECT_FINISHER?{id:PERFECT_FINISHER,kind:'feat' as const,name:'Perfect Finisher'}:retreatingFinisherSource;
export const FINISHER_SPENT='strike.finisher-spent';
export const FINISHER_AFTERMATH='strike.finisher-aftermath';
const isSwashbuckler=(a:Combatant)=>a.side==='pc'&&a.className?.trim().toLowerCase()==='swashbuckler';

export function finisherIssue(a:Combatant,t:Combatant,w:WeaponAttack,actionId:string,mode:string,turnOwnerId:string|undefined):string|undefined{
 if(!anyFinisher(actionId))return;
 // A subordinate finisher only arises from Brandishing Draw (draw, then a finisher).
 if(mode!=='ordinary'&&mode!=='subordinate'||turnOwnerId!==a.id)return 'Finishers are your own actions on your turn';
 if(!isSwashbuckler(a)||!hasCondition(a,'Panache'))return 'Finishers require panache';
 // Twirling Throw reaches the third range increment; Precise Strike dice then
 // apply only where Flying Blade allows them (atomicStrike checks the distance).
 if(!preciseStrikeWeaponEligible(a,w,actionId===TWIRLING_THROW?0:creatureDistanceFt(a,t)))return 'Finishers need a weapon that deals Precise Strike damage';
 if(actionId===UNBALANCING_FINISHER&&(w.isRanged||!acquiredClassFeat(a,'swashbuckler','unbalancing finisher',2)))return 'Unbalancing Finisher requires the feat and a melee Strike';
 if(actionId===RETREATING_FINISHER&&(w.isRanged||!acquiredClassFeat(a,'swashbuckler','retreating finisher',2)))return 'Retreating Finisher requires the feat and a melee Strike';
 return;
}
/** Precise Strike on a finisher: 2d6, +1d6 at 5th, 9th, 13th and 17th. */
export const finisherPrecisionDice=(a:Combatant)=>swashbucklerPrecision(a.level,true);
/** Confident Finisher failure: half the Precise Strike dice (not on a critical failure). */
export const confidentFailureDivisor=(a:Combatant)=>ownsReviewedClassFeat(a,{source:'feats:qeLpqH2cMSmIrILV',name:'Precise Finisher',className:'swashbuckler',level:6},true)?1:2;
export const confidentFailureDice=(a:Combatant,actionId:string,degree:string)=>actionId===CONFIDENT_FINISHER&&degree==='failure'?finisherPrecisionDice(a):0;

export function finisherSpentChange(id:string,actorId:string,actionId:string):StateChange{
 return {id,type:FINISHER_SPENT,entityId:actorId,source:finisherSource(actionId),data:{actionId}};
}
export function applyFinisherSpent(state:readonly Combatant[],change:StateChange):Combatant[]{
 const a=state.find(c=>c.id===change.entityId);
 if(change.type!==FINISHER_SPENT||!a||typeof change.data.actionId!=='string'||!anyFinisher(change.data.actionId)||!isSwashbuckler(a))throw Error('Invalid finisher receipt');
 return state.map(c=>c===a?{...c,finisherUsed:true,conditions:c.conditions.filter(k=>k.name!=='Panache')}:c);
}

/** After the finisher's damage settles: Unbalancing Finisher leaves a
 * damaged target off-guard until the end of your next turn; Finishing
 * Follow-Through (feats:DY6pNO3GzHeKSxmQ) regains panache when the finisher
 * brings the target to 0 HP. */
export function planFinisherAftermath(id:string,actionId:string,before:Combatant|undefined,after:Combatant|undefined,owner:Combatant|undefined,turnOwnerId:string|undefined):StateChange|undefined{
 if(!anyFinisher(actionId)||!before||!after||!owner||before.id!==after.id)return;
 const damaged=after.currentHp+(after.tempHp??0)<before.currentHp+(before.tempHp??0);
 const offGuard=actionId===UNBALANCING_FINISHER&&damaged&&!explicitConditionImmunity(after,{name:'Off-Guard'});
 const panache=before.currentHp>0&&after.currentHp<=0&&acquiredClassFeat(owner,'swashbuckler','finishing follow-through',2);
 if(!offGuard&&!panache)return;
 return {id,type:FINISHER_AFTERMATH,entityId:owner.id,source:offGuard?unbalancingFinisherSource:{id:'feats:DY6pNO3GzHeKSxmQ',kind:'feat',name:'Finishing Follow-Through'},
  data:{actionId,targetId:after.id,...(offGuard?{offGuard:true}:{}),...(panache?{panache:true}:{}),...(turnOwnerId===undefined?{}:{turnOwnerId})}};
}
export function applyFinisherAftermath(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,owner=state.find(c=>c.id===change.entityId),t=state.find(c=>c.id===d.targetId);
 if(change.type!==FINISHER_AFTERMATH||!owner||!t||typeof d.actionId!=='string'||!anyFinisher(d.actionId)||(d.offGuard!==undefined&&(d.offGuard!==true||d.actionId!==UNBALANCING_FINISHER))||(d.panache!==undefined&&(d.panache!==true||!acquiredClassFeat(owner,'swashbuckler','finishing follow-through',2))))throw Error('Invalid finisher aftermath');
 const offGuard:ConditionInstance={name:'Off-Guard',sourceId:owner.id,durationRounds:d.turnOwnerId===owner.id?2:1,expiresOnId:owner.id,expiresAt:'end'};
 return state.map(c=>{
  let next=c;
  if(d.offGuard===true&&c.id===t.id)next={...next,conditions:[...next.conditions,offGuard]};
  if(d.panache===true&&c.id===owner.id)next={...next,conditions:[...next.conditions.filter(k=>k.name!=='Panache'),{name:'Panache'}]};
  return next;
 });
}

/** Retreating Finisher (feats:HxMkvkxd8QMXcQ67) failure effect: you Step as
 * a free action. The destination is chosen with the request (retreatStep);
 * it must be a legal safe Step from the shared triggered-Step planner. No
 * Step on success or critical failure, or when no destination was chosen. */
export const RETREAT_STEP='strike.retreating-step';
export type RetreatStep={x:number;y:number};
export function retreatStepChoice(v:unknown):RetreatStep|undefined{
 if(!v||typeof v!=='object'||Array.isArray(v))return;
 const {x,y}=v as Record<string,unknown>;
 return Object.keys(v).length===2&&Number.isSafeInteger(x)&&Number.isSafeInteger(y)?{x:x as number,y:y as number}:undefined;
}
const stepPlan=(state:readonly Combatant[],actorId:string,step:RetreatStep,g:GroundGeometry)=>{
 const a=state.find(c=>c.id===actorId);
 return a?reactionStepPlans(state,a,g).find(p=>p.x===step.x&&p.y===step.y):undefined;
};
export function planRetreatStep(state:readonly Combatant[],id:string,actorId:string,actionId:string,degree:string,step:RetreatStep|undefined,g:GroundGeometry):StateChange|undefined{
 if(actionId!==RETREATING_FINISHER||degree!=='failure'||!step||!stepPlan(state,actorId,step,g))return;
 return {id,type:RETREAT_STEP,entityId:actorId,source:retreatingFinisherSource,data:{x:step.x,y:step.y}};
}
export function applyRetreatStep(state:readonly Combatant[],change:StateChange,g:GroundGeometry):Combatant[]{
 const step=retreatStepChoice(change.data),a=state.find(c=>c.id===change.entityId);
 const plan=step&&stepPlan(state,change.entityId,step,g);
 if(change.type!==RETREAT_STEP||!a||!plan||!acquiredClassFeat(a,'swashbuckler','retreating finisher',2))throw Error('Invalid Retreating Finisher Step');
 return projectGroundMove(state,a.id,plan,g);
}
