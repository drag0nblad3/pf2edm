import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {createActivity} from '../resolution/activities.mjs';
import {runSequentialActivity,type SequentialContinuation} from './sequentialActivity';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {planGroundMovement,projectGroundMove,type GroundGeometry,type GroundPlan} from './groundMovement';
import type {StrikeGeometry} from './atomicStrike';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {defenseEffect,resolvePaidSkillDefenseChild,type DefenseBinding} from './skillDefenseEffects';
import {recordBasicFeint} from './feintAttackEffects';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {canAttemptSkillAction} from '../exploration/skillActionAccess';
import {combatActionRestrictions} from './combatConditionProjection';
import {hasCondition} from '../combat/conditionState';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {checkCreatureLine} from '../combat/visibility';
import {recordScoundrelFeint,applyDistractingFeint} from '../../playerRules';

export const FAN_FEINT='activity:fan-dancer-feint';
export const FAN_FEINT_CHANGE='fan-dancer.feint-result';
const source={id:'feats:KXPPwGmoKsMa6Ytg',kind:'feat' as const,name:'Fan Dancer Dedication'};
const traits=['mental','air'];
export const fanFeintDefinition:ActionDefinition={id:FAN_FEINT,source,automation:'automated',traits:{action:traits.map(id=>({id}))},
 costs:[{id:FAN_FEINT+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},
 effects:[{id:FAN_FEINT+':effect',type:'activity.fan-dancer-feint',data:{}}]};
type Timing='before'|'after'|'none';
export type FanFeintSelection={actorId:string;targetId:string;timing:Timing;x:number;y:number};
export function fanFeintRequest(id:string,s:FanFeintSelection):ActionRequest{
 return {id,actorId:s.actorId,actionId:FAN_FEINT,targetIds:[s.targetId],choices:{timing:s.timing,x:s.x,y:s.y}};
}
/** Explicit held published weapon, never an inferred fan from display text.
 * Other fan-shaped equipment requires a reviewed held-item binding. */
export function hasHeldDancerFan(a:Combatant):boolean{
 return a.weapons.some(w=>w.equipmentSourceId==='equipment:76AqNZB5xuFWxgJI'&&a.weapons.filter(v=>v.id===w.id).length===1&&(a.heldWeaponHands?.[w.id]??0)===1);
}
function actorEligible(a:Combatant|undefined,g:Pick<StrikeGeometry,'turnOwnerId'>):a is Combatant{
 return !!a&&!a.defeated&&a.currentHp>0&&!a.masterCombatantId&&g.turnOwnerId===a.id&&!!ownedArchetypeGrant(a,'fanDancer')&&hasHeldDancerFan(a)&&
  !combatActionRestrictions(a,{id:'feint',traits}).length&&!hasCondition(a,'Confused')&&!hasCondition(a,'Fleeing');
}
function feintIssue(state:readonly Combatant[],actorId:string,targetId:string,g:Pick<StrikeGeometry,'turnOwnerId'|'tileMap'>):string|undefined{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!actorEligible(a,g)||!canAttemptSkillAction(a,effectiveCombatSkillRank(a,'deception'),2))return 'Requires Fan Dancer, a held Fighting Fan and trained Deception';
 if(!t||t.side!=='enemy'||t.defeated||!withinCreatureReach(a,t,meleeReachFt(a))||checkCreatureLine(a,t,g.tileMap).blocked)return 'Choose an enemy in melee reach at the Feint step';
}
const feintBinding:DefenseBinding={
 definition:{id:'basic:feint',source,automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[],target:{kind:'creature',min:1,max:1},
 effects:[defenseEffect('basic:feint',{skill:'deception',defense:'perception',shared:false,auditory:false,grants:[],criticalFailureImmunity:false})]},
 admit:(state,c,g)=>c.instance?.mode==='subordinate'&&c.parentActionId===FAN_FEINT?feintIssue(state,c.actorId,c.targetIds[0],g):'Fan Feint is subordinate only',
 onDegree:(id,a,t,degree)=>({id,type:FAN_FEINT_CHANGE,entityId:a.id,source,data:{targetId:t.id,degree}})
};
export function applyFanFeintChange(state:readonly Combatant[],change:StateChange,g?:Pick<StrikeGeometry,'turnOwnerId'|'tileMap'>):Combatant[]{
 const {targetId,degree}=change.data;
 if(!g||change.type!==FAN_FEINT_CHANGE||Object.keys(change.data).length!==2||JSON.stringify(change.source)!==JSON.stringify(source)||typeof targetId!=='string'||!['success','criticalSuccess','failure','criticalFailure'].includes(String(degree))||feintIssue(state,change.entityId,targetId,g))throw Error('Invalid Fan Dancer Feint receipt');
 const a=state.find(c=>c.id===change.entityId)!,d=degree as DegreeOfSuccess;
 const scoundrel=d==='success'||d==='criticalSuccess'?recordScoundrelFeint(a,targetId,d):a;
 return state.map(c=>c.id===a.id?(scoundrel!==a?scoundrel:recordBasicFeint(c,targetId,d)):c.id===targetId&&scoundrel!==a?applyDistractingFeint(a,c,d):c);
}
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Plan={ok:false;reason:string}|{ok:true;move?:Move};
function shortStride(state:readonly Combatant[],s:FanFeintSelection,g:GroundGeometry):Move|undefined{
 const move=planGroundMovement(state,s.actorId,'stride',s.x,s.y,g);
 return move.route==='resolver'&&move.path.length>=2&&move.cost<=10?move:undefined;
}
export function planFanFeint(state:readonly Combatant[],s:FanFeintSelection,g?:GroundGeometry):Plan{
 if(!g?.strike||!actorEligible(state.find(c=>c.id===s.actorId),g.strike)||!['before','after','none'].includes(s.timing))return {ok:false,reason:'Owned Fan Dancer and held Fighting Fan required'};
 if(s.timing==='none'){
  const actor=state.find(c=>c.id===s.actorId)!;
  const issue=feintIssue(state,s.actorId,s.targetId,g.strike);
  return issue||s.x!==actor.x||s.y!==actor.y?{ok:false,reason:issue??'Air-only Feint must remain in the current square'}:{ok:true};
 }
 const move=shortStride(state,s,g);
 if(!move)return {ok:false,reason:'Choose a native Stride route of at most 10 feet'};
 const atFeint=s.timing==='before'?projectGroundMove(state,s.actorId,move,g):state;
 const issue=feintIssue(atFeint,s.actorId,s.targetId,g.strike);
 return issue?{ok:false,reason:issue}:{ok:true,move};
}
type Saved=SequentialContinuation&{kind:'fan-feint-v1';selection:FanFeintSelection;move?:Move};
export function createFanFeintHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,stride:ActionDefinition):EffectHandler<Combatant[]>{
 const select=(i:EffectInvocation):FanFeintSelection=>({actorId:i.action.context.actorId,targetId:i.action.context.targetIds[0],timing:i.action.context.facts['activity.timing'] as Timing,x:Number(i.action.context.facts['activity.x']??NaN),y:Number(i.action.context.facts['activity.y']??NaN)});
 const moving=(s:FanFeintSelection,index:number)=>s.timing!=='none'&&index===(s.timing==='before'?0:1);
 const plan=(s:FanFeintSelection)=>({id:FAN_FEINT,mapTiming:'sequential' as const,steps:(s.timing==='none'?[0]:[0,1]).map(i=>({actionId:moving(s,i)?stride.id:feintBinding.definition.id}))});
 const canonical=(i:EffectInvocation)=>i.action.context.instance?.mode==='ordinary'&&i.action.context.targetIds.length===1&&i.targetId===undefined&&JSON.stringify(i.action.definition)===JSON.stringify(fanFeintDefinition)&&JSON.stringify(i.effect)===JSON.stringify(fanFeintDefinition.effects[0]);
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,s=select(i);
  if(!canonical(i)||!parent||!g?.strike||saved.kind!=='fan-feint-v1'||saved.activity.instanceId!==parent.id||JSON.stringify(saved.activity.plan)!==JSON.stringify(plan(s))||JSON.stringify(saved.selection)!==JSON.stringify(s))throw Error('Invalid Fan Dancer continuation');
  const strike=g.strike,child=(id:string)=>activityChildInvocation(parent,id,stride,movementChildFacts(saved.move!));
  return runSequentialActivity(state,saved,{
   mutate,
   prepare(working,_saved,index){
    if(moving(s,index)){
     if(!actorEligible(working.find(c=>c.id===s.actorId),strike))return 'interrupt';
     const move=shortStride(working,s,g);if(!move)return 'interrupt';saved.move=move;return 'ready';
    }
    return feintIssue(working,s.actorId,s.targetId,strike)?'interrupt':'ready';
   },
   begin(working,_saved,index,id,rng){return moving(s,index)?(movement.validate(working,child(id)).length?{status:'disrupted',changes:[],events:[],trace:[]}:movement.begin(working,child(id),rng)):resolvePaidSkillDefenseChild(working,parent,feintBinding,[s.targetId],strike,rng,id);},
   resume(working,_saved,index,id,value,decision,rng){
    if(!moving(s,index)||!saved.move||!movement.resume)throw Error('No pending Fan Dancer movement');
    return movement.resume(working,child(id),value,decision,rng);
   }
  },random,response);
 }
 return {type:'activity.fan-dancer-feint',validate(state,i){const p=planFanFeint(state,select(i),g);return canonical(i)&&p.ok?[]:[{code:'fan-feint-unavailable',ruleId:FAN_FEINT,message:p.ok?'Invalid Feint activity':p.reason,source}];},
 begin(state,i,random){const s=select(i),p=planFanFeint(state,s,g);if(!canonical(i)||!p.ok)throw Error('Fan Dancer Feint unavailable');return run(state,i,{kind:'fan-feint-v1',selection:s,...(p.move?{move:p.move}:{}),activity:createActivity(plan(s),i.action.context.instance!.id)},random);},
 resume(state,i,value:Json,decision,random){return run(state,i,structuredClone(value) as unknown as Saved,random,decision);}};
}
