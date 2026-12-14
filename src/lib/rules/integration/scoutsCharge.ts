import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,ActionInstance,EventResolution,Json,RandomSource,ReactionDecision,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import {createActivity} from '../resolution/activities.mjs';
import {runSequentialActivity,type SequentialContinuation} from './sequentialActivity';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {planGroundMovement,projectGroundMove,type GroundGeometry,type GroundPlan} from './groundMovement';
import {STRIKE,strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {createStrikeWindows} from './strikeWindows';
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

export const SCOUTS_CHARGE='activity:scouts-charge';
const source={id:'feats:6CE1nVGxt192AUGk',kind:'feat' as const,name:"Scout's Charge",edition:'remaster' as const};
export const SCOUT_FEINT_CHANGE='scout.feint-result';
export const scoutsChargeDefinition:ActionDefinition={id:SCOUTS_CHARGE,source,automation:'automated',traits:{action:[{id:'flourish'}]},
 costs:[{id:SCOUTS_CHARGE+':cost',resource:'actions',amount:2}],target:{kind:'creature',min:1,max:1},
 effects:[{id:SCOUTS_CHARGE+':effect',type:'activity.scouts-charge',data:{}}]};
type Skill='stealth'|'deception';
export type ScoutChargeSelection={actorId:string;targetId:string;weaponId:string;x:number;y:number;skill:Skill};
export function scoutsChargeRequest(id:string,s:ScoutChargeSelection):ActionRequest{
 return {id,actorId:s.actorId,actionId:SCOUTS_CHARGE,targetIds:[s.targetId],choices:{weaponId:s.weaponId,x:s.x,y:s.y,skill:s.skill}};
}
function feintIssue(state:readonly Combatant[],actorId:string,targetId:string,skill:Skill,g:Pick<StrikeGeometry,'turnOwnerId'|'tileMap'>):string|undefined{
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!a||!ownedArchetypeGrant(a,'scoutCharge')||g.turnOwnerId!==a.id||!canAttemptSkillAction(a,effectiveCombatSkillRank(a,skill),2))return 'Owned Scout feat and trained chosen skill required';
 if(combatActionRestrictions(a,{id:'feint',traits:['mental']}).length||hasCondition(a,'Confused')||hasCondition(a,'Fleeing'))return 'Cannot Feint now';
 if(!t||t.side!=='enemy'||t.defeated||!withinCreatureReach(a,t,meleeReachFt(a))||checkCreatureLine(a,t,g.tileMap).blocked)return 'Choose an enemy in melee reach after Stride';
}
function feintBinding(skill:Skill):DefenseBinding{
 const id=SCOUTS_CHARGE+':feint:'+skill;
 return {definition:{id,source,automation:'automated',traits:{action:[{id:'mental'}]},costs:[],target:{kind:'creature',min:1,max:1},effects:[defenseEffect(id,{skill,defense:'perception',shared:false,...(skill==='deception'?{actionScope:'basic:feint' as const}:{}),auditory:false,grants:[],criticalFailureImmunity:false})]},
 admit:(state,c,g)=>c.instance?.mode==='subordinate'&&c.parentActionId===SCOUTS_CHARGE?feintIssue(state,c.actorId,c.targetIds[0],skill,g):'Scout Feint is subordinate only',
 onDegree:(id,a,t,degree)=>({id,type:SCOUT_FEINT_CHANGE,entityId:a.id,source,data:{targetId:t.id,skill,degree}})};
}
export function applyScoutFeintChange(state:readonly Combatant[],change:StateChange,g?:Pick<StrikeGeometry,'turnOwnerId'|'tileMap'>):Combatant[]{
 const {targetId,skill,degree}=change.data;
 if(!g||change.type!==SCOUT_FEINT_CHANGE||Object.keys(change.data).length!==3||change.source.edition!==source.edition||change.source.id!==source.id||change.source.name!==source.name||change.source.kind!==source.kind||typeof targetId!=='string'||(skill!=='stealth'&&skill!=='deception')||!['success','criticalSuccess','failure','criticalFailure'].includes(String(degree))||feintIssue(state,change.entityId,targetId,skill,g))throw Error('Invalid Scout Feint receipt');
 const a=state.find(c=>c.id===change.entityId)!;
 const d=degree as DegreeOfSuccess;
 const scoundrel=d==='success'||d==='criticalSuccess'?recordScoundrelFeint(a,targetId,d):a;
 return state.map(c=>c.id===a.id?(scoundrel!==a?scoundrel:recordBasicFeint(c,targetId,d)):c.id===targetId&&scoundrel!==a?applyDistractingFeint(a,c,d):c);
}
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Plan={ok:false;reason:string}|{ok:true;move:Move};
function followupIssue(state:readonly Combatant[],s:ScoutChargeSelection,g:GroundGeometry):string|undefined{
 const a=state.find(c=>c.id===s.actorId);
 if(!a||a.finisherUsed||!g.strike)return 'Strike unavailable';
 return strikePilotIssues(state,s.actorId,s.targetId,s.weaponId,g.strike,'subordinate',0,false,STRIKE,true)[0];
}
export function planScoutsCharge(state:readonly Combatant[],s:ScoutChargeSelection,g?:GroundGeometry):Plan{
 const a=state.find(c=>c.id===s.actorId);
 if(!g?.strike||!a||!ownedArchetypeGrant(a,'scoutCharge')||a.flourishUsed||g.strike.turnOwnerId!==a.id||(s.skill!=='stealth'&&s.skill!=='deception'))return {ok:false,reason:'Owned Scout feat, skill selection and unused Flourish required'};
 const move=planGroundMovement(state,a.id,'stride',s.x,s.y,g);
 if(move.route!=='resolver')return {ok:false,reason:move.reason};
 if(move.path.length<2)return {ok:false,reason:'Choose a Stride destination'};
 const projected=projectGroundMove(state,a.id,move,g);
 const issue=feintIssue(projected,a.id,s.targetId,s.skill,g.strike)??followupIssue(projected,s,g);
 return issue?{ok:false,reason:issue}:{ok:true,move};
}
type Saved=SequentialContinuation&{kind:'scouts-charge-v1';selection:ScoutChargeSelection;move:Move};
export function createScoutsChargeHandler(g:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,stride:ActionDefinition):EffectHandler<Combatant[]>{
 const windows=g?.strike?createStrikeWindows(g.strike):undefined;
 const select=(i:EffectInvocation):ScoutChargeSelection=>({actorId:i.action.context.actorId,targetId:i.action.context.targetIds[0],weaponId:String(i.action.context.facts['activity.weaponId']??''),x:Number(i.action.context.facts['activity.x']??NaN),y:Number(i.action.context.facts['activity.y']??NaN),skill:i.action.context.facts['activity.skill'] as Skill});
 const plan=(s:ScoutChargeSelection)=>({id:SCOUTS_CHARGE,mapTiming:'sequential' as const,steps:[{actionId:stride.id},{actionId:feintBinding(s.skill).definition.id},{actionId:STRIKE}]});
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{const p=planScoutsCharge(state,select(i),g);return p.ok?[]:[{code:'scouts-charge-unavailable',ruleId:SCOUTS_CHARGE,message:p.reason,source}];};
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
  const parent=i.action.context.instance,s=select(i);
  if(!parent||!g?.strike||!windows||saved.kind!=='scouts-charge-v1'||saved.activity.instanceId!==parent.id||JSON.stringify(saved.activity.plan)!==JSON.stringify(plan(s))||JSON.stringify(s)!==JSON.stringify(saved.selection))throw Error('Invalid Scout charge continuation');
  const strike=g.strike;
  const child=(id:string)=>activityChildInvocation(parent,id,stride,movementChildFacts(saved.move));
  return runSequentialActivity(state,saved,{
   mutate,
   initialize(){return {changes:[{id:parent.id+':flourish',entityId:s.actorId,type:'strike.flourish',source,data:{}}]};},
   prepare(working,_saved,index){
    if(index===0){const move=planGroundMovement(working,s.actorId,'stride',s.x,s.y,g);if(move.route!=='resolver'||move.path.length<2)return 'interrupt';saved.move=move;return 'ready';}
    if(index===1)return feintIssue(working,s.actorId,s.targetId,s.skill,strike)?'interrupt':'ready';
    return followupIssue(working,s,g)?'interrupt':'ready';
   },
   begin(working,_saved,index,id,rng){
    if(index===0)return movement.begin(working,child(id),rng);
    if(index===1)return resolvePaidSkillDefenseChild(working,parent,feintBinding(s.skill),[s.targetId],strike,rng,id);
    const instance:ActionInstance={id,rootId:parent.rootId,parentId:parent.id,actorId:s.actorId,actionId:STRIKE,mode:'subordinate'};
    return windows.begin(working,i.action,{instance,targetId:s.targetId,weaponId:s.weaponId,activity:{map:working.find(c=>c.id===s.actorId)!.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false}},rng);
   },
   resume(working,_saved,index,id,value,decision,rng){
    if(index===0)return movement.resume!(working,child(id),value,decision,rng);
    if(index===2)return windows.resume(working,i.action,value,decision,rng);
    throw Error('Feint has no pending child');
   }
  },random,response);
 }
 return {type:'activity.scouts-charge',validate,begin(state,i,random){const s=select(i),p=planScoutsCharge(state,s,g);if(!p.ok)throw Error(p.reason);return run(state,i,{kind:'scouts-charge-v1',selection:s,move:p.move,activity:createActivity(plan(s),i.action.context.instance!.id)},random);},resume(state,i,value,decision,random){return run(state,i,structuredClone(value) as unknown as Saved,random,decision);}};
}
