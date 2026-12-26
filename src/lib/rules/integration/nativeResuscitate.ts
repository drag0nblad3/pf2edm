import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {checkedDie,dieRollerFromRandom,evaluateCheckDegree,resolveFlatCheck} from '../resolution/checks';
import {effectiveMaxHp} from '../effects/vitality';
import {actionDisruption} from '../effects/conditionChecks';
import {projectCombatConditions,combatActionRestrictions} from './combatConditionProjection';
import {battleMedicineToolkit,combatToolkitCheck} from './combatToolkits';
import {recentOrdinaryDeath,sharedHpPartner} from './dyingState';
import {getConditionValue,hasCondition} from '../combat/conditionState';
import {ownsResuscitate} from '../imports/archetypeRecovery';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {skillGuidanceBonus,consumeSkillGuidance} from '../../playerRules';
import {assuranceResult} from '../exploration/medicineFeats';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {REVIVAL_SOURCE,isRevivalImmunity} from '../effects/elapsedRecoveryLock';
import {revivalResourceIssue,exhaustRevivedResources} from './revivalResources';
import type {StrikeGeometry} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';
export const RESUSCITATE='activity:resuscitate',REVIVAL_TREATMENT='medicine.revive';
const source={id:REVIVAL_SOURCE,kind:'feat' as const,name:'Resuscitate'};
const traits=['healing','manipulate'];
export const resuscitateDefinition:ActionDefinition={id:RESUSCITATE,source,automation:'automated',traits:{action:traits.map(id=>({id}))},
 costs:[{id:RESUSCITATE+':cost',resource:'actions',amount:3}],target:{kind:'creature',min:1,max:1},
 effects:[manipulateSequenceEffect(RESUSCITATE+':manipulate',['resuscitate']),{id:RESUSCITATE+':revive',type:REVIVAL_TREATMENT,data:{}}]};
export function resuscitateRequest(id:string,actorId:string,targetId:string,willing:boolean,assured=false):ActionRequest{
 return {id,actorId,actionId:RESUSCITATE,targetIds:[targetId],choices:{willing,assured}};
}
function eligible(state:readonly Combatant[],actorId:string,targetId:string|undefined,willing:unknown,assured:unknown,g?:StrikeGeometry){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId),now=g?.nowSeconds;
 if(!g||g.turnOwnerId!==actorId||g.regeneration?.grants.length||typeof now!=='number'||!Number.isSafeInteger(now)||now<0||
  !actor||!target||actor.id===target.id||actor.side!=='pc'||target.side!=='pc'||actor.defeated||actor.currentHp<=0||
  !ownsResuscitate(actor)||(actor.skillRanks?.medicine??0)<8||willing!==true||typeof assured!=='boolean'||
  actor.mountedOnId||actor.mountedRiderId||target.mountedOnId||target.mountedRiderId||sharedHpPartner(state,target)||
  hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||combatActionRestrictions(actor,{id:RESUSCITATE,traits}).length||
  !recentOrdinaryDeath(target,now)||target.conditions.some(c=>isRevivalImmunity(c)&&c.expiresAtSeconds!>now)||
  effectiveMaxHp(target.maxHp,Math.max(2,getConditionValue(target,'Drained')),target.level)<1||
  !withinCreatureReach(actor,target,5)||checkCreatureLine(actor,target,g.tileMap,5,true).blocked||revivalResourceIssue(target,state))return;
 const kit=battleMedicineToolkit(actor),fixed=assured?assuranceResult(actor,'medicine',actor.level,actor.skillRanks?.medicine??0):undefined;
 if(!kit||assured&&fixed===undefined)return;
 return {actor,target,kit,now,assured,fixed};
}
type Plan=NonNullable<ReturnType<typeof eligible>>;
function outcome(p:Plan,natural:number){
 const total=p.fixed??checkedDie(()=>natural,20)+combatToolkitCheck(p.actor,'medicine',p.kit,[{source:'guidance',type:'status',value:skillGuidanceBonus(p.actor.conditions)}]);
 const degree=evaluateCheckDegree(natural,total,40);
 return {total,degree,revived:degree==='success'||degree==='criticalSuccess'};
}
function fromInvocation(state:readonly Combatant[],i:EffectInvocation,g?:StrikeGeometry){
 const c=i.action.context;
 return i.action.definition.id===RESUSCITATE&&c.targetIds.length===1&&i.targetId===undefined?eligible(state,c.actorId,c.targetIds[0],c.facts['medicine.willing'],c.facts['medicine.assured'],g):undefined;
}
export function nativeResuscitateEligible(state:readonly Combatant[],i:EffectInvocation,g?:StrikeGeometry){return !!fromInvocation(state,i,g);}
export function createResuscitateHandler(geometry?:GroundGeometry):EffectHandler<Combatant[]>{
 const g=geometry?.strike;
 return {type:REVIVAL_TREATMENT,validate(state,i){return fromInvocation(state,i,g)?[]:[{code:'revival-unavailable',ruleId:i.effect.id,message:'Legendary Medic, willing recent ordinary death, ready toolkit and supported resources required'}];},
 begin(state,i,random){
  const p=fromInvocation(state,i,g),ctx=i.action.context;
  if(!p||!ctx.instance)return {status:'disrupted',changes:[],events:[],trace:[]};
  const roll=dieRollerFromRandom(random),flat=actionDisruption(projectCombatConditions(p.actor),{id:RESUSCITATE,traits});
  if(flat&&!resolveFlatCheck(flat.dc,roll).success)return {status:'disrupted',changes:[],events:[],trace:[]};
  const natural=p.assured?10:checkedDie(roll,20),result=outcome(p,natural);
  return {status:'continue',trace:[],events:[{id:i.occurrenceId+':check',type:'check.degree',transactionId:ctx.instance.rootId,actorId:p.actor.id,actionId:ctx.actionId,targetIds:[p.target.id],instance:ctx.instance,data:{kind:'resuscitate',natural,dc:40,...result}}],
   changes:[{id:i.occurrenceId,type:REVIVAL_TREATMENT,entityId:p.target.id,source,data:{actorId:p.actor.id,willing:true,assured:p.assured,natural,...result}}]};
 }};
}
export function applyResuscitateChange(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const d=change.data,p=typeof d.actorId==='string'?eligible(state,d.actorId,change.entityId,d.willing,d.assured,g):undefined;
 if(change.type!==REVIVAL_TREATMENT||JSON.stringify(change.source)!==JSON.stringify(source)||!p||typeof d.natural!=='number'||p.assured&&d.natural!==10)throw Error('Unbound revival');
 const result=outcome(p,d.natural);
 if(result.total!==d.total||result.degree!==d.degree||result.revived!==d.revived)throw Error('Revival replay mismatch');
 const immunity:ConditionInstance={name:'Resuscitate Immunity',sourceId:REVIVAL_SOURCE,applicationId:change.id,expiresAtSeconds:p.now+86400,persistsAcrossEncounters:true};
 return state.map(c=>{
  if(c.id===p.actor.id&&!p.assured)return {...c,conditions:consumeSkillGuidance(c.conditions)};
  if(c.id!==p.target.id)return c;
  const conditions=c.conditions.filter(k=>!isRevivalImmunity(k));
  if(!result.revived)return {...c,conditions:[...conditions,immunity]};
  const penalties:ConditionInstance[]=(['Clumsy','Drained','Enfeebled'] as const).map(name=>({name,value:2,sourceId:REVIVAL_SOURCE,applicationId:change.id,recoveryLocked:true,expiresAtSeconds:p.now+604800,persistsAcrossEncounters:true}));
  const wounded=getConditionValue(c,'Wounded')+1;
  return {...exhaustRevivedResources(c,p.now),defeated:false,currentHp:1,tempHp:0,temporaryHpSource:undefined,actionsRemaining:0,quickenedAction:false,reactionAvailable:false,
   conditions:[...conditions.filter(k=>!['Dead','Dying','Unconscious','Wounded'].includes(k.name)),{name:'Wounded',value:wounded},...penalties,immunity]};
 });
}
