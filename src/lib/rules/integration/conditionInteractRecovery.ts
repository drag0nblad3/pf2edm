import {validEquipmentInterference} from './conditionDependencies';
import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {cannotAct,hasCondition,removeLiveConditionSource} from '../combat/conditionState';
import {settleCombatConditionList} from './combatConditionGrants';
import {isElapsedRecoveryLocked} from '../effects/elapsedRecoveryLock';
import {resolveCombatSkillCheck} from '../../combatEngine';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {lodgedProjectileGrantValid,settleLodgedProjectileRemoval} from './lodgedProjectile';

export const RECOVER_CONDITION_INTERACT='basic:recover-condition-interact';
export const CONDITION_INTERACT_EFFECT='condition.recover-interact';
const source={id:RECOVER_CONDITION_INTERACT,kind:'basic' as const,name:'Wipe away condition'};
export const conditionInteractDefinition:ActionDefinition={
 id:RECOVER_CONDITION_INTERACT,source,automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:RECOVER_CONDITION_INTERACT+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[manipulateSequenceEffect(RECOVER_CONDITION_INTERACT+':interact',['recover-penalty']),{id:RECOVER_CONDITION_INTERACT+':recover',type:CONDITION_INTERACT_EFFECT,data:{}}]
};
export function conditionInteractGrantValid(c:ConditionInstance):boolean{
 const unconditional=c.interactRecovery==='self'&&(validEquipmentInterference(c)||c.name==='Persistent Damage'&&c.damageType==='bleed'&&c.persistentRecoveryInteract==='pending'&&c.conditionSpeedPenaltyFt===-5||['Blinded','Dazzled'].includes(c.name)||c.name==='Immobilized'&&!c.escapeBound||c.name==='Clumsy'&&c.value===1&&!!c.sourceId&&c.applicationId==='dirty-trick:'+c.sourceId);
 const checked=c.interactRecovery==='self-athletics'&&Number.isSafeInteger(c.spellDC)&&c.spellDC!>0&&(
 c.name==='Clumsy'&&Number.isSafeInteger(c.value)&&c.value!>0||
 c.name==='Immobilized'&&c.spellDC===10&&['kineticist:wood-roots:','pinned-missile:'].some(p=>c.applicationId?.startsWith(p)));
 return (unconditional||checked||lodgedProjectileGrantValid(c))&&
 typeof c.sourceId==='string'&&!!c.sourceId&&typeof c.applicationId==='string'&&!!c.applicationId&&
 !c.affliction&&!c.afflictionGrant&&!isElapsedRecoveryLocked(c);
}
/** The source's original DC is retained; removal is not an attack and does not use MAP. */
function athleticsRemoval(actor:Combatant,condition:ConditionInstance,natural:number){
 if(condition.interactRecovery!=='self-athletics'||!conditionInteractGrantValid(condition)||!Number.isInteger(natural)||natural<1||natural>20)throw Error('Invalid Athletics recovery check');
 const dc=condition.spellDC!,total=natural+resolveCombatSkillCheck(actor,'athletics',[]).total;
 return {natural,total,dc,degree:evaluateDegreeOfSuccess(natural,total,dc)};
}
export function conditionInteractLabel(c:ConditionInstance):string{
 const action=validEquipmentInterference(c)?'Fix tampered '+c.equipmentInterference!.kind:c.persistentRecoveryInteract==='pending'?'Remove embedded material':c.name==='Lodged Projectile'?'Remove lodged bolt':c.interactRecovery==='self-athletics'?'Remove (Athletics)':c.name==='Immobilized'?'Get free':c.name==='Clumsy'?'Fix clothing':'Wipe eyes';
 return action+': '+c.name+(c.lodgedProjectile?' ('+c.lodgedProjectile.remainingInteracts+' left)':'');
}
export function conditionInteractChoices(actor:Combatant):ConditionInstance[]{
 return actor.conditions.filter(c=>conditionInteractGrantValid(c)&&actor.conditions.filter(k=>k.applicationId===c.applicationId).length===1);
}
export function conditionInteractRequest(id:string,actorId:string,applicationId:string):ActionRequest{
 return {id,actorId,actionId:RECOVER_CONDITION_INTERACT,targetIds:[actorId],choices:{applicationId}};
}
function plan(state:readonly Combatant[],actorId:string,applicationId:unknown,g:StrikeGeometry|undefined){
 if(!g||g.turnOwnerId!==actorId||typeof applicationId!=='string'||!applicationId)return;
 const actor=state.find(c=>c.id===actorId);
 if(!actor||cannotAct(actor)||actor.currentHp<=0||actor.masterCombatantId||actor.companionKind||
 hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||combatActionRestrictions(actor,{id:'interact',traits:['manipulate']}).length)return;
 const condition=conditionInteractChoices(actor).find(c=>c.applicationId===applicationId);
 if(condition)return {actor,condition};
}
export function conditionInteractEligible(state:readonly Combatant[],i:EffectInvocation,g:StrikeGeometry|undefined):boolean{
 const c=i.action.context;
 return i.action.definition.id===RECOVER_CONDITION_INTERACT&&c.targetIds.length===1&&c.targetIds[0]===c.actorId&&i.targetId===undefined&&c.instance?.mode==='ordinary'&&!!plan(state,c.actorId,c.facts['condition.interactApplicationId'],g);
}
export function createConditionInteractHandler(g:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:EffectInvocation)=>conditionInteractEligible(state,i,g?.strike)?plan(state,i.action.context.actorId,i.action.context.facts['condition.interactApplicationId'],g?.strike):undefined;
 return {type:CONDITION_INTERACT_EFFECT,
  validate(state,i){return read(state,i)?[]:[{code:'condition-interact-unavailable',ruleId:i.effect.id,message:'No eligible source-owned self Interact grant'}];},
  begin(state,i,random){
   const p=read(state,i),c=i.action.context;
   if(!p)return {status:'disrupted',changes:[],events:[],trace:[]};
   const disruption=actionDisruption(projectCombatConditions(p.actor),{id:'interact',traits:['manipulate']});
   const check=disruption?resolveFlatCheck(disruption.dc,dieRollerFromRandom(random)):undefined;
   const events=check?[{id:i.occurrenceId+':flat',type:'check.after' as const,transactionId:c.instance!.rootId,actorId:c.actorId,actionId:RECOVER_CONDITION_INTERACT,targetIds:[c.actorId],instance:c.instance,data:{kind:'flat',natural:check.natural,dc:check.dc,success:check.success}}]:[];
   if(check&&!check.success)return {status:'disrupted',changes:[],events,trace:[]};
   const recovery=p.condition.interactRecovery==='self-athletics'?athleticsRemoval(p.actor,p.condition,dieRollerFromRandom(random)(20)):undefined;
   const outcomeEvents=recovery?[...events,{id:i.occurrenceId+':athletics',type:'check.degree' as const,transactionId:c.instance!.rootId,actorId:c.actorId,actionId:RECOVER_CONDITION_INTERACT,targetIds:[c.actorId],data:{...recovery}}]:events;
   return {status:'continue',changes:[{id:i.occurrenceId,type:CONDITION_INTERACT_EFFECT,entityId:c.actorId,source,data:{applicationId:p.condition.applicationId!,sourceId:p.condition.sourceId!,name:p.condition.name,...(p.condition.lodgedProjectile?{remainingInteracts:p.condition.lodgedProjectile.remainingInteracts}:{}),...(recovery??{})}}],events:outcomeEvents,trace:[]};
  }
 };
}
export function applyConditionInteractChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const {applicationId,sourceId,name}=change.data;
 if(change.type!==CONDITION_INTERACT_EFFECT||JSON.stringify(change.source)!==JSON.stringify(source))throw Error('Invalid Interact recovery receipt');
 const p=plan(state,change.entityId,applicationId,g);
 if(!p||p.condition.sourceId!==sourceId||p.condition.name!==name)throw Error('Stale or unbound Interact recovery');
 if(p.condition.interactRecovery==='self-athletics'){
  const {natural,total,dc,degree}=change.data;
  if(Object.keys(change.data).length!==7||typeof natural!=='number')throw Error('Invalid Athletics recovery receipt');
  const expected=athleticsRemoval(p.actor,p.condition,natural);
  if(total!==expected.total||dc!==expected.dc||degree!==expected.degree)throw Error('Athletics recovery outcome differs from live check');
  if(degree!=='success'&&degree!=='criticalSuccess')return [...state];
 }else if(p.condition.lodgedProjectile){
  if(Object.keys(change.data).length!==4||change.data.remainingInteracts!==p.condition.lodgedProjectile.remainingInteracts)throw Error('Stale lodged projectile removal receipt');
 }else if(Object.keys(change.data).length!==3)throw Error('Unexpected Interact check receipt');
 return state.map(a=>a.id===p.actor.id?settleCombatConditionList(a,p.condition.persistentRecoveryInteract==='pending'?a.conditions.map(c=>c===p.condition?{...c,persistentRecoveryInteract:'removed' as const,interactRecovery:undefined}:c):p.condition.name==='Lodged Projectile'?settleLodgedProjectileRemoval(a.conditions,p.condition):removeLiveConditionSource(a.conditions,p.condition.name,p.condition.sourceId!,p.condition.applicationId)):a);
}
