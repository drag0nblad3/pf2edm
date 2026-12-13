import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,EventResolution,RandomSource,ReactionDecision,StateChange} from '../core/contracts';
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
import {weaponEquipmentSource} from '../../weaponEquipmentFacts';

export const FAN_FEINT='activity:fan-dancer-feint';
export const FAN_FEINT_CHANGE='fan-dancer.feint-result';
const source={id:'feats:KXPPwGmoKsMa6Ytg',kind:'feat' as const,name:'Fan Dancer Dedication',edition:'remaster' as const};
const fanWeapons=new Set(['equipment:76AqNZB5xuFWxgJI','equipment:SNF8g7u8JYzqvsU1']);
export function holdsReviewedFan(a:Combatant){
 return a.weapons.some(w=>a.heldWeaponHands?.[w.id]===1&&fanWeapons.has(weaponEquipmentSource(w)?.id??''))||
  !!a.carriedItems?.some(i=>!i.borrowed&&i.hands===1&&a.heldItemHands?.[i.id]===1&&(!i.initialContainerId||a.unpackedItemIds?.includes(i.id))&&
   a.carriedItems?.filter(j=>j.id===i.id).length===1&&['equipment:Rn0Mk8dB3AjdK1Lt','equipment:KekfZ6eRzoZVRemw','equipment:MoXTxoH7IHgDGtXM'].includes(i.fanSourceId??''));
}
export const fanFeintDefinition:ActionDefinition={id:FAN_FEINT,source,automation:'automated',traits:{action:[{id:'air'},{id:'mental'}]},costs:[{id:FAN_FEINT+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[{id:FAN_FEINT+':effect',type:'activity.fan-dancer-feint',data:{}}]};
export type FanFeintSelection={actorId:string;targetId:string;order:'before'|'after'|'none';x:number;y:number};
export function fanFeintRequest(id:string,s:FanFeintSelection):ActionRequest{return {id,actorId:s.actorId,actionId:FAN_FEINT,targetIds:[s.targetId],choices:{order:s.order,x:s.x,y:s.y}};}
function ownerIssue(a:Combatant|undefined,g:Pick<StrikeGeometry,'turnOwnerId'>){
 return !a||!ownedArchetypeGrant(a,'fanDancer')||!holdsReviewedFan(a)||g.turnOwnerId!==a.id||!canAttemptSkillAction(a,effectiveCombatSkillRank(a,'deception'),2)||hasCondition(a,'Confused')||hasCondition(a,'Fleeing')||combatActionRestrictions(a,{id:'feint',traits:['mental','air']}).length?'Requires owned Fan Dancer, a held fan, and an available Feint':undefined;
}
function feintIssue(state:readonly Combatant[],s:Pick<FanFeintSelection,'actorId'|'targetId'>,g:Pick<StrikeGeometry,'turnOwnerId'|'tileMap'>){
 const a=state.find(c=>c.id===s.actorId),t=state.find(c=>c.id===s.targetId),issue=ownerIssue(a,g);
 if(issue)return issue;
 if(!a||!t||t.side!=='enemy'||t.defeated||!withinCreatureReach(a,t,meleeReachFt(a))||checkCreatureLine(a,t,g.tileMap).blocked)return 'Enemy must be in melee reach at the Feint';
}
const childId=FAN_FEINT+':feint';
const binding:DefenseBinding={
 definition:{id:childId,source,automation:'automated',traits:{action:[{id:'air'},{id:'mental'}]},costs:[],target:{kind:'creature',min:1,max:1},effects:[defenseEffect(childId,{skill:'deception',defense:'perception',shared:false,actionScope:'basic:feint',auditory:false,grants:[],criticalFailureImmunity:false})]},
 admit:(state,c,g)=>c.instance?.mode==='subordinate'&&c.parentActionId===FAN_FEINT?feintIssue(state,{actorId:c.actorId,targetId:c.targetIds[0]},g):'Fan Feint is subordinate only',
 onDegree:(id,a,t,degree)=>({id,type:FAN_FEINT_CHANGE,entityId:a.id,source,data:{targetId:t.id,degree}})
};
export function applyFanFeintChange(state:readonly Combatant[],change:StateChange,g?:Pick<StrikeGeometry,'turnOwnerId'|'tileMap'>):Combatant[]{
 const {targetId,degree}=change.data;
 if(!g||change.type!==FAN_FEINT_CHANGE||Object.keys(change.data).length!==2||change.source.id!==source.id||change.source.name!==source.name||change.source.kind!==source.kind||change.source.edition!==source.edition||typeof targetId!=='string'||!['success','criticalSuccess','failure','criticalFailure'].includes(String(degree))||feintIssue(state,{actorId:change.entityId,targetId},g))throw Error('Invalid Fan Feint receipt');
 const a=state.find(c=>c.id===change.entityId)!,d=degree as DegreeOfSuccess;
 const scoundrel=d==='success'||d==='criticalSuccess'?recordScoundrelFeint(a,targetId,d):a;
 return state.map(c=>c.id===a.id?(scoundrel!==a?scoundrel:recordBasicFeint(c,targetId,d)):c.id===targetId&&scoundrel!==a?applyDistractingFeint(a,c,d):c);
}
type Move=Extract<GroundPlan,{route:'resolver'}>;
function boundedMove(state:readonly Combatant[],s:FanFeintSelection,g:GroundGeometry):Move|undefined{
 const p=planGroundMovement(state,s.actorId,'stride',s.x,s.y,g);
 return p.route==='resolver'&&p.path.length>1&&p.cost<=10?p:undefined;
}
export function planFanFeint(state:readonly Combatant[],s:FanFeintSelection,g?:GroundGeometry):{ok:true;move?:Move}|{ok:false;reason:string}{
 if(!g?.strike||!['before','after','none'].includes(s.order))return {ok:false,reason:'Choose movement order and encounter authority'};
 const a=state.find(c=>c.id===s.actorId),issue=ownerIssue(a,g.strike);
 if(issue)return {ok:false,reason:issue};
 if(s.order==='none'){const check=feintIssue(state,s,g.strike);return check?{ok:false,reason:check}:{ok:true};}
 const move=boundedMove(state,s,g);
 if(!move)return {ok:false,reason:'Choose a legal Stride costing at most 10 feet'};
 const check=feintIssue(s.order==='before'?projectGroundMove(state,s.actorId,move,g):state,s,g.strike);
 return check?{ok:false,reason:check}:{ok:true,move};
}
type Saved=SequentialContinuation&{kind:'fan-feint-v1';selection:FanFeintSelection;move?:Move};
export function createFanFeintHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,stride:ActionDefinition):EffectHandler<Combatant[]>{
 const select=(i:EffectInvocation):FanFeintSelection=>({actorId:i.action.context.actorId,targetId:i.action.context.targetIds[0],order:i.action.context.facts['activity.order'] as FanFeintSelection['order'],x:Number(i.action.context.facts['activity.x']??NaN),y:Number(i.action.context.facts['activity.y']??NaN)});
 const program=(s:FanFeintSelection)=>({id:FAN_FEINT,mapTiming:'sequential' as const,steps:s.order==='none'?[{actionId:childId}]:s.order==='before'?[{actionId:stride.id},{actionId:childId}]:[{actionId:childId},{actionId:stride.id,optional:true}]});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{const p=planFanFeint(state,select(i),g);return p.ok?[]:[{code:'fan-feint-unavailable',ruleId:FAN_FEINT,message:p.reason,source}];};
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,s=select(i);
  if(!parent||!g?.strike||saved.kind!=='fan-feint-v1'||saved.activity.instanceId!==parent.id||JSON.stringify(saved.activity.plan)!==JSON.stringify(program(s))||JSON.stringify(saved.selection)!==JSON.stringify(s))throw Error('Invalid Fan Feint continuation');
  const strike=g.strike,moveIndex=s.order==='none'?-1:s.order==='before'?0:1;
  const child=(id:string)=>{if(!saved.move)throw Error('Missing planned Stride');return activityChildInvocation(parent,id,stride,movementChildFacts(saved.move));};
  return runSequentialActivity(state,saved,{
   mutate,
   prepare(working,_saved,index){
    if(index!==moveIndex)return feintIssue(working,s,strike)?'interrupt':'ready';
    const a=working.find(c=>c.id===s.actorId),move=!ownerIssue(a,strike)&&boundedMove(working,s,g);
    if(!move)return s.order==='after'?'skip':'interrupt';
    saved.move=move;return 'ready';
   },
   begin(working,_saved,index,id,rng){return index===moveIndex?movement.begin(working,child(id),rng):resolvePaidSkillDefenseChild(working,parent,binding,[s.targetId],strike,rng,id);},
   resume(working,_saved,index,id,value,decision,rng){if(index!==moveIndex)throw Error('Feint has no pending child');return movement.resume!(working,child(id),value,decision,rng);}
  },random,response);
 }
 return {type:'activity.fan-dancer-feint',validate,begin(state,i,random){const s=select(i),p=planFanFeint(state,s,g);if(!p.ok)throw Error(p.reason);return run(state,i,{kind:'fan-feint-v1',selection:s,...(p.move?{move:p.move}:{}),activity:createActivity(program(s),i.action.context.instance!.id)},random);},resume(state,i,value,decision,random){return run(state,i,structuredClone(value) as unknown as Saved,random,decision);}};
}
