import {ownsMortalHealing,unhealedByMagic} from './divineHealing';
import type {Combatant,ConditionName} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {dieRollerFromRandom,checkedDie,resolveFlatCheck} from '../resolution/checks';
import {actionDisruption} from '../effects/conditionChecks';
import {projectCombatConditions} from './combatConditionProjection';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {previewBattleMedicine,planBattleMedicine,settleBattleMedicineUse} from './battleMedicinePlan';
import {consumeSkillGuidance} from '../../playerRules';
import {applyCombatHealing} from './combatHealing';
import {applyCombatDamage} from './combatDamage';
import {shieldedRecoveryActive} from './combatToolkits';
import {settleCombatConditionGrants,settleCombatConditionList} from './combatConditionGrants';
import {hasCondition,reduceLiveCondition,getConditionValue} from '../combat/conditionState';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {isConditionFloor} from './conditionDependencies';
import {persistentAfflictionCondition} from './afflictionConditions';
import {isElapsedRecoveryLocked} from '../effects/elapsedRecoveryLock';
import {isDniFeat} from '../../compendium/contentDni';
import links from '../../../data/compendium/feats-source-links.json';
import type {StrikeGeometry} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';

export const BATTLE_MEDICINE='skill:battle-medicine',MEDICINE_TREATMENT='medicine.treatment';
const source={id:'feats:wYerMk6F1RZb0Fwt',kind:'feat' as const,name:'Battle Medicine'};
export const battleMedicineDefinition:ActionDefinition={
 id:BATTLE_MEDICINE,source,automation:'automated',traits:{action:[{id:'manipulate'},{id:'healing'}]},
 costs:[{id:BATTLE_MEDICINE+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[manipulateSequenceEffect(BATTLE_MEDICINE+':manipulate',['battle-medicine']),{id:BATTLE_MEDICINE+':treat',type:MEDICINE_TREATMENT,data:{}}]
};
/** A selected, actually-reducible condition is an optional rider of Battle Medicine.
 * Affliction stages, duration-based Stunned, ongoing floors and unknown prior
 * healing history are not treated as ordinary condition values. */
export const EVERY_CONDITION='Every condition';
/** With Mortal Healing, all of them at once for a patient no magic has healed in 24 hours. */
export function battleMedicineRemedies(actor:Combatant,target:Combatant,nowSeconds?:number):(ConditionName|typeof EVERY_CONDITION)[]{
 const names=singleRemedies(actor,target);
 return names.length>1||names.length===1&&getConditionValue(target,names[0])>1?ownsMortalHealing(actor)&&unhealedByMagic(target.daily,nowSeconds)?[EVERY_CONDITION,...names]:names:names;
}
function singleRemedies(actor:Combatant,target:Combatant):ConditionName[]{
 const rank=effectiveCombatSkillRank(actor,'medicine')??0,sourceId='feats:xOMwuKCf02aFzyp3';
 if(rank<6||!(ownsLowLevelSource(actor,sourceId,7,'Skill')||ownsLowLevelSource(actor,sourceId,7,'General')))return [];
 const names:ConditionName[]=['Sickened','Enfeebled','Clumsy',...(rank>=8?['Frightened','Stunned'] as const:[]),...(ownsLowLevelSource(actor,'feats:tnzZvaJ97t0N9g6y',2,'Skill')?['Stupefied','Drained'] as const:[])];
 return names.filter(name=>getConditionValue(target,name)>0&&target.conditions.every(c=>c.name!==name||!isConditionFloor(c)&&!isElapsedRecoveryLocked(c)&&!persistentAfflictionCondition(c)&&!(c.recoveryLocked||name==='Stunned'&&c.value===undefined)));
}
export function battleMedicineRequest(id:string,actorId:string,targetId:string,dc:number,assured=false,remedy?:string):ActionRequest{
 return {id,actorId,actionId:BATTLE_MEDICINE,targetIds:[targetId],choices:{dc,assured,...(remedy?{remedy}:{})}};
}
export function ownsNativeBattleMedicine(actor:Combatant){
 return !isDniFeat(source.name,source.id)&&actor.feats?.filter(f=>f.name===source.name&&f.combatActionKey==='battle_medicine'&&Number.isSafeInteger(f.level)&&f.level>=1&&f.level<=actor.level&&
  (f.sourceLink?f.sourceLink.documentId===source.id&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source.id):f.publishedFeatSourceId===source.id)).length===1;
}
/** The existing planner owns the actual numeric rules. Native admission
 * additionally requires exact acquired source, own turn and supported
 * ordinary creature/geometry state. No unjournaled fallback in the resolver. */
function eligible(state:readonly Combatant[],actorId:string,targetId:string|undefined,dc:unknown,assured:unknown,g?:StrikeGeometry,remedy?:unknown){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!g||g.turnOwnerId!==actorId||g.regeneration?.grants.length||!actor||!target||actor.currentHp<=0||
  actor.mountedOnId||actor.mountedRiderId||target.mountedOnId||target.mountedRiderId||
  hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||!ownsNativeBattleMedicine(actor)||typeof dc!=='number'||typeof assured!=='boolean')return;
 const preview=previewBattleMedicine(actor,target,g.tileMap,g.round,g.nowSeconds);
 if(!preview.ok||!preview.tiers.some(t=>t.dc===dc))return;
 if(assured&&!actor.feats?.some(f=>f.name.toLowerCase()==='assurance (medicine)'||f.name.toLowerCase()==='assurance'&&f.extra?.toLowerCase()==='medicine'))return;
 if(remedy!==undefined&&!battleMedicineRemedies(actor,target,g.nowSeconds).includes(remedy as ConditionName))return;
 return {actor,target,dc,assured,remedy:remedy as ConditionName|typeof EVERY_CONDITION|undefined};
}
function fromInvocation(state:readonly Combatant[],i:EffectInvocation,g?:StrikeGeometry){
 const ctx=i.action.context;
 return ctx.targetIds.length===1&&i.targetId===undefined?eligible(state,ctx.actorId,ctx.targetIds[0],ctx.facts['medicine.dc'],ctx.facts['medicine.assured'],g,ctx.facts['medicine.remedy']):undefined;
}
export function nativeBattleMedicineEligible(state:readonly Combatant[],i:EffectInvocation,g?:StrikeGeometry){return !!fromInvocation(state,i,g);}
export function createBattleMedicineHandler(geometry?:GroundGeometry):EffectHandler<Combatant[]>{
 const g=geometry?.strike;
 return {type:MEDICINE_TREATMENT,validate(state,i){return fromInvocation(state,i,g)?[]:[{code:'battle-medicine-unavailable',ruleId:i.effect.id,message:'Owned Battle Medicine, legal DC, adjacent eligible patient, ready toolkit and own turn required'}];},
 begin(state,i,random){
  const p=fromInvocation(state,i,g),ctx=i.action.context;
  if(!p||!g||!ctx.instance)return {status:'disrupted',changes:[],events:[],trace:[]};
  const roll=dieRollerFromRandom(random),events:RuleEvent[]=[];
  const flat=actionDisruption(projectCombatConditions(p.actor),{id:BATTLE_MEDICINE,traits:['manipulate','healing']});
  if(flat){
    const check=resolveFlatCheck(flat.dc,roll);
    events.push({id:i.occurrenceId+':flat',type:'check.after',transactionId:ctx.instance.rootId,actorId:p.actor.id,actionId:ctx.actionId,targetIds:[p.target.id],instance:ctx.instance,data:{kind:'flat',natural:check.natural,dc:flat.dc,success:check.success}});
    if(!check.success)return {status:'disrupted',changes:[],events,trace:[]};
  }
  const dice:{sides:number;value:number}[]=[];
  const plan=planBattleMedicine(p.actor,p.target,g.tileMap,g.round,g.nowSeconds,p.dc,p.assured,sides=>{const value=checkedDie(roll,sides);dice.push({sides,value});return value;});
  if(!plan.ok)return {status:'disrupted',changes:[],events,trace:[]};
  events.push({id:i.occurrenceId+':check',type:'check.degree',transactionId:ctx.instance.rootId,actorId:p.actor.id,actionId:ctx.actionId,targetIds:[p.target.id],instance:ctx.instance,data:{kind:'battle-medicine',skill:'medicine',total:plan.check.total,degree:plan.check.degree,dc:p.dc,assured:p.assured,heal:plan.heal,hurt:plan.hurt,medicOverride:plan.medicOverride,...(p.remedy?{remedy:p.remedy}:{})}});
  return {status:'continue',events,trace:[],changes:[{id:i.occurrenceId,type:MEDICINE_TREATMENT,entityId:p.target.id,source,data:{actorId:p.actor.id,dc:p.dc,assured:p.assured,round:g.round,nowSeconds:g.nowSeconds??null,dice,total:plan.check.total,degree:plan.check.degree,heal:plan.heal,hurt:plan.hurt,medicOverride:plan.medicOverride,...(p.remedy?{remedy:p.remedy}:{})}}]};
 }};
}
/** Recompute the result from the recorded dice and current authority. Do
 * not accept a supplied HP delta, reset the actor, or reroll on replay. */
export function applyBattleMedicineChange(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const d=change.data,p=typeof d.actorId==='string'?eligible(state,d.actorId,change.entityId,d.dc,d.assured,g,d.remedy):undefined;
 if(change.type!==MEDICINE_TREATMENT||JSON.stringify(change.source)!==JSON.stringify(source)||!p||!g||d.round!==g.round||d.nowSeconds!==(g.nowSeconds??null)||!Array.isArray(d.dice))throw Error('Unbound Battle Medicine mutation');
 const dice=d.dice;let index=0;
 const plan=planBattleMedicine(p.actor,p.target,g.tileMap,g.round,g.nowSeconds,p.dc,p.assured,sides=>{
   const v=dice[index++];
   if(!v||typeof v!=='object'||Array.isArray(v)||!('sides' in v)||v.sides!==sides||!('value' in v)||typeof v.value!=='number')throw Error('Malformed Battle Medicine die');
   return checkedDie(()=>v.value as number,sides);
 });
 if(!plan.ok||index!==dice.length||plan.check.total!==d.total||plan.check.degree!==d.degree||plan.heal!==d.heal||plan.hurt!==d.hurt||plan.medicOverride!==d.medicOverride)throw Error('Battle Medicine replay mismatch');
 let next=state.map(c=>c.id===p.actor.id&&!p.assured?{...c,conditions:consumeSkillGuidance(c.conditions)}:c);
 if(plan.heal)next=applyCombatHealing(next,p.target.id,plan.heal).state;
 if(p.remedy&&(plan.check.degree==='success'||plan.check.degree==='criticalSuccess')){
  const every=p.remedy===EVERY_CONDITION,names=every?singleRemedies(p.actor,p.target):[p.remedy as ConditionName],by=every&&plan.check.degree==='criticalSuccess'?2:1;
  next=next.map(c=>c.id===p.target.id?settleCombatConditionList(c,names.reduce((conditions,name)=>reduceLiveCondition(conditions,name,by,c),c.conditions)):c);
 }
 // Non-attack, non-spell untyped treatment damage has no independent
 // damage roll. Reject unexpected nested dice rather than invent them.
 if(plan.hurt)next=applyCombatDamage(next,{targetId:p.target.id,rawDamage:plan.hurt,damageType:'untyped'},g.turnOwnerId,()=>{throw Error('Unexpected treatment damage die');}).state;
 // Shielded Recovery is owned by the treatment, not by a second action
 // or a successful heal. Its defense expires with the source turn or adjacency.
 if(p.actor.id!==p.target.id&&p.target.side!=='enemy'&&shieldedRecoveryActive(p.actor)){
  next=settleCombatConditionGrants(next,p.target.id,[{name:'Shielded Recovery',durationRounds:1,expiresAt:'start',expiresOnId:p.actor.id,endsBeyondFt:5,checkModifiers:[
   {kind:'dc',selector:'ac',type:'circumstance',value:1},{kind:'check',selector:'reflex',type:'circumstance',value:1}
  ]}],{sourceId:p.actor.id,applicationId:change.id+':shielded-recovery'},false,g.nowSeconds);
 }
 return next.map(c=>c.id===p.actor.id?settleBattleMedicineUse(c,p.target,plan,g.round,g.nowSeconds):c);
}
