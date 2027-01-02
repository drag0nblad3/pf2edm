import {rollSkillDie,spendCheckMisfortune} from '../combat/attackMisfortune';
import {consumeSkillGuidance} from '../../playerRules';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {checkedDie,dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {actionDisruption} from '../effects/conditionChecks';
import {projectCombatConditions} from './combatConditionProjection';
import {combatToolkitCheck,readyCrystals,readyHealingToolkitItem} from './combatToolkits';
import {persistentPoisonChoices,settlePersistentAfflictionTreatment} from './afflictionConditions';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {resolveSkillAssurance,performerTreatmentEligible} from '../exploration/medicineFeats';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import type {StrikeGeometry} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';
export const TREAT_POISON='basic:treat-poison',POISON_TREATMENT='medicine.poison-treatment';
const source={id:'actions:KjoCEEmPGTeFE4hh',kind:'skill' as const,name:'Treat Poison'};
export const treatPoisonDefinition:ActionDefinition={id:TREAT_POISON,source,automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:TREAT_POISON+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},
 effects:[manipulateSequenceEffect(TREAT_POISON+':manipulate',['treat-poison']),{id:TREAT_POISON+':treat',type:POISON_TREATMENT,data:{}}]};
export function treatPoisonRequest(id:string,actorId:string,targetId:string,instanceId:string,assured=false):ActionRequest{
 return {id,actorId,actionId:TREAT_POISON,targetIds:[targetId],choices:{instanceId,assured}};
}
function eligible(state:readonly Combatant[],actorId:string,targetId:string|undefined,instanceId:unknown,assured:unknown,g?:StrikeGeometry){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId),now=g?.nowSeconds;
 if(!g||g.turnOwnerId!==actorId||g.regeneration?.grants.length||!actor||!target||actor.side!=='pc'||target.side!=='pc'||actor.defeated||target.defeated||
   actor.mountedOnId||actor.mountedRiderId||target.mountedOnId||target.mountedRiderId||
   typeof now!=='number'||!Number.isSafeInteger(now)||now<0||typeof assured!=='boolean'||!actor.sourceCharacterId||
   actor.id!==target.id&&(!withinCreatureReach(actor,target,5)||checkCreatureLine(actor,target,g.tileMap,5,true).blocked)||
   typeof instanceId!=='string')return;
 // Occultism with crystals when it is the better check, or the only one allowed.
 const tools=readyHealingToolkitItem(actor),stones=assured?undefined:readyCrystals(actor);
 const medicine=tools?.toolkit&&(effectiveCombatSkillRank(actor,'medicine')??0)>=2?combatToolkitCheck(actor,'medicine',tools.toolkit,[],'treat-poison'):-Infinity;
 const item=stones?.toolkit&&combatToolkitCheck(actor,'occultism',stones.toolkit,[],'treat-poison')>medicine?stones:tools,kit=item?.toolkit,choice=persistentPoisonChoices(target.conditions,target.id,now).find(c=>c.id===instanceId);
 const fixed=assured&&choice?resolveSkillAssurance(actor,'medicine',choice.dc)?.total:undefined;
 if(!item||!kit||!choice||kit.kind!=='crystals'&&kit.bonus!==0&&kit.bonus!==1||assured&&fixed===undefined)return;
 const work=(natural:number,performerNatural?:number)=>({practitionerId:actor.id,startedAt:now,completedAt:now,...(assured?{assuranceTotal:fixed!}:{natural}),toolkit:{sourceId:kit.sourceId,itemId:item.id,ownerId:actor.sourceCharacterId!,bonus:kit.bonus},activityAuthorized:true as const,...(performerNatural===undefined?{}:{performerNatural})});
 const plan=(natural:number,performerNatural?:number)=>settlePersistentAfflictionTreatment(target.conditions,target.id,choice.id,actor,work(natural,performerNatural),target);
 const needsFollowUp=(degree:import('../../../types/pf2e').DegreeOfSuccess)=>kit.kind!=='crystals'&&performerTreatmentEligible(actor,degree,effectiveCombatSkillRank(actor,'medicine')??0,effectiveCombatSkillRank(actor,'performance')??0);
 if(!plan(10))return;
 return {actor,target,choice,assured,plan,needsFollowUp};
}
function fromInvocation(state:readonly Combatant[],i:EffectInvocation,g?:StrikeGeometry){
 const c=i.action.context;
 return i.action.definition.id===TREAT_POISON&&c.targetIds.length===1&&i.targetId===undefined?eligible(state,c.actorId,c.targetIds[0],c.facts['medicine.poisonInstance'],c.facts['medicine.assured'],g):undefined;
}
export function nativePoisonTreatmentEligible(state:readonly Combatant[],i:EffectInvocation,g?:StrikeGeometry){return !!fromInvocation(state,i,g);}
export function createPoisonTreatmentHandler(geometry?:GroundGeometry):EffectHandler<Combatant[]>{
 const g=geometry?.strike;
 return {type:POISON_TREATMENT,validate(state,i){return fromInvocation(state,i,g)?[]:[{code:'poison-treatment-unavailable',ruleId:i.effect.id,message:'Trained Medicine (or Occultism with Crystal Healing), ready tools and untreated active poison required'}];},
 begin(state,i,random){
  const p=fromInvocation(state,i,g),ctx=i.action.context;
  if(!p||!ctx.instance)return {status:'disrupted',changes:[],events:[],trace:[]};
  const roll=dieRollerFromRandom(random),flat=actionDisruption(projectCombatConditions(p.actor),{id:TREAT_POISON,traits:['manipulate']});
  if(flat&&!resolveFlatCheck(flat.dc,roll).success)return {status:'disrupted',changes:[],events:[],trace:[]};
  const natural=p.assured?10:rollSkillDie(p.actor,s=>checkedDie(roll,s)),initial=p.plan(natural);
  if(!initial)throw Error('Invalid poison treatment');
  const performerNatural=p.needsFollowUp(initial.treatment.degree)?checkedDie(roll,20):undefined;
  const result=performerNatural===undefined?initial:p.plan(natural,performerNatural);
  if(!result)throw Error('Invalid poison treatment');
  const t=result.treatment;
  return {status:'continue',trace:[],events:[{id:i.occurrenceId+':check',type:'check.degree',transactionId:ctx.instance.rootId,actorId:p.actor.id,actionId:ctx.actionId,targetIds:[p.target.id],instance:ctx.instance,data:{kind:'poison-treatment',natural,total:t.total,dc:p.choice.dc,degree:t.degree,value:t.value,...(performerNatural===undefined?{}:{performerNatural})}}],
  changes:[{id:i.occurrenceId,type:POISON_TREATMENT,entityId:p.target.id,source,data:{actorId:p.actor.id,instanceId:p.choice.id,assured:p.assured,natural,total:t.total,degree:t.degree,value:t.value,...(performerNatural===undefined?{}:{performerNatural})}}]};
 }};
}
export function applyPoisonTreatmentChange(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const d=change.data,p=typeof d.actorId==='string'?eligible(state,d.actorId,change.entityId,d.instanceId,d.assured,g):undefined;
 if(change.type!==POISON_TREATMENT||JSON.stringify(change.source)!==JSON.stringify(source)||!p||typeof d.natural!=='number'||p.assured&&d.natural!==10)throw Error('Unbound poison treatment');
 const initial=p.plan(d.natural);
 if(!initial||p.needsFollowUp(initial.treatment.degree)!==(d.performerNatural!==undefined)||d.performerNatural!==undefined&&typeof d.performerNatural!=='number')throw Error('Unbound Performance follow-up');
 const result=d.performerNatural===undefined?initial:p.plan(d.natural,d.performerNatural as number);
 if(!result||d.total!==result.treatment.total||d.degree!==result.treatment.degree||d.value!==result.treatment.value)throw Error('Poison treatment replay mismatch');
 return state.map(c=>{
  const conditions=c.id===p.target.id?result.conditions:c.conditions;
  const settled=c.id===p.actor.id&&!p.assured?consumeSkillGuidance(spendCheckMisfortune({conditions}).conditions):conditions;
  return settled===c.conditions?c:{...c,conditions:settled};
 });
}
