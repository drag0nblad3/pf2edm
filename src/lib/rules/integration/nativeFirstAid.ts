import {checkDegreeFor} from '../combat/unhurriedCheck';
import {rollSkillDie,spendCheckMisfortune} from '../combat/attackMisfortune';
import {embeddedToothRemovalDC,embeddedBleedLocked,removeEmbeddedTooth} from './embeddedInjury';
import {heritageAssistedPersistentRecoveryDC} from '../../ancestryHeritageRules';
import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {checkedDie,dieRollerFromRandom,resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {actionDisruption} from '../effects/conditionChecks';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {combatEffectClock} from './reviewedAuraBoundary';
import {battleMedicineToolkit,combatToolkitCheck} from './combatToolkits';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {getConditionValue,hasCondition,reduceLiveCondition} from '../combat/conditionState';
import {ownedRecoveryCheckDC,settleOrdinaryStabilization,settleDyingRecovery,sharedHpPartner} from './dyingState';
import {strongestPersistentConditions,persistentDamageType,persistentRecoveryDC,removePersistentDamageType,planPersistentDamageBatch} from './persistentDamage';
import {settleCombatConditionList} from './combatConditionGrants';
import {applyCombatDamage} from './combatDamage';
import {skillGuidanceBonus,consumeSkillGuidance} from '../../playerRules';
import {assuranceResult,performerTreatmentDegree} from '../exploration/medicineFeats';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {persistentAfflictionCondition} from './afflictionConditions';
import {effectiveCombatSkillRank,untrainedIn} from './temporaryMutagenSkills';
import {resolveCombatSkillCheck,resolveCombatPerceptionDC} from '../combat/statistics';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import type {StrikeGeometry} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';

export const FIRST_AID='basic:administer-first-aid',FIRST_AID_TREATMENT='medicine.first-aid';
const conditionAidRules=[
 {source:'feats:17FAYfreumeKbSGr',level:7,rank:6,condition:'Frightened',mode:'assuage-fear',amount:2},
 {source:'feats:17FAYfreumeKbSGr',level:7,rank:6,condition:'Sickened',mode:'ameliorate-sickness',amount:2},
] as const;
type ConditionAidRule=typeof conditionAidRules[number];
export type AidMode='stabilize'|'stop-bleeding'|'remove-tooth'|ConditionAidRule['mode'];
export const isAidMode=(mode:unknown):mode is AidMode=>mode==='stabilize'||mode==='stop-bleeding'||mode==='remove-tooth'||conditionAidRules.some(r=>r.mode===mode);
export const aidModeLabel=(mode:AidMode)=>mode==='stabilize'?'Stabilize':mode==='remove-tooth'?'Remove embedded tooth':mode==='stop-bleeding'?'Stop Bleeding':mode==='assuage-fear'?'Assuage Fear':'Ameliorate Sickness';
const source={id:'actions:MHLuKy4nQO2Z4Am1',kind:'skill' as const,name:'Administer First Aid'};
const traits=['manipulate'];
export const firstAidDefinition:ActionDefinition={
 id:FIRST_AID,source,automation:'automated',traits:{action:traits.map(id=>({id}))},
 costs:[{id:FIRST_AID+':cost',resource:'actions',amount:2}],target:{kind:'creature',min:1,max:1},
 effects:[manipulateSequenceEffect(FIRST_AID+':manipulate',['first-aid']),{id:FIRST_AID+':treat',type:FIRST_AID_TREATMENT,data:{}}]
};
export function firstAidRequest(id:string,actorId:string,targetId:string,mode:AidMode,assured=false):ActionRequest{
 return {id,actorId,actionId:FIRST_AID,targetIds:[targetId],choices:{mode,assured}};
}
type Choice={mode:AidMode;dc:number;bleed?:ConditionInstance;reduction?:ConditionAidRule};
/** Stop Bleeding requires original source DC evidence; no default level DC.
 * Critical failure damage uses the same selected persistent packet as a tick. */
export function firstAidChoices(target:Combatant,actor?:Combatant):Choice[]{
 if(target.defeated||hasCondition(target,'Dead'))return [];
 const out:Choice[]=[];
 const dying=getConditionValue(target,'Dying');
 if(target.currentHp===0&&dying>0)out.push({mode:'stabilize',dc:5+ownedRecoveryCheckDC(target,dying)});
 const bleed=strongestPersistentConditions(target.conditions).find(c=>persistentDamageType(c)==='bleed');
 const toothDC=target.conditions.map(embeddedToothRemovalDC).find(dc=>dc!==undefined);
 if(toothDC!==undefined)out.push({mode:'remove-tooth',dc:toothDC});
 const dc=bleed?.counteractTarget?.dc??bleed?.spellDC;
 if(bleed&&!embeddedBleedLocked(bleed)&&!bleed.afflictionGrant&&typeof dc==='number'&&Number.isSafeInteger(dc)&&dc>0)out.push({mode:'stop-bleeding',dc,bleed});
 if(actor)for(const r of conditionAidRules){
  if((effectiveCombatSkillRank(actor,'medicine')??0)<r.rank||!ownsLowLevelSource(actor,r.source,r.level,'Skill'))continue;
  const grants=target.conditions.filter(c=>c.name===r.condition);
  // An ordinary valued condition must have a real originating DC; do not invent
  // one or remove conditions held by a stage, sustained effect, or floor.
  if(!grants.length||grants.some(c=>persistentAfflictionCondition(c)||c.conditionFloor||c.recoveryLocked||c.sustainClock))continue;
  const dcs=grants.map(c=>c.counteractTarget?.dc??c.effectSave?.dc??c.spellDC);
  if(dcs.some(d=>!Number.isSafeInteger(d)||d!<=0))continue;
  out.push({mode:r.mode,dc:Math.max(...dcs as number[]),reduction:r});
 }
 return out;
}
/** Stop Bleeding changes only the actual patient's condition list; its critical
 * failure already uses shared vitality damage. Stabilization and tooth removal
 * retain their existing linked-pool restriction. */
function linkedFirstAidBlocked(state:readonly Combatant[],target:Combatant,mode:unknown){
 const peer=sharedHpPartner(state,target);
 if(!peer)return target.companionKind==='eidolon';
 return mode!=='stop-bleeding'||target.currentHp<=0||peer.currentHp<=0||peer.defeated||peer.side!==target.side||
  target.mountedOnId||target.mountedRiderId||peer.mountedOnId||peer.mountedRiderId;
}
function eligible(state:readonly Combatant[],actorId:string,targetId:string|undefined,mode:unknown,assured:unknown,g?:StrikeGeometry){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!g||g.turnOwnerId!==actorId||g.regeneration?.grants.length||!actor||!target||actor.id===target.id||
   actor.side!=='pc'||target.side!=='pc'||actor.currentHp<=0||actor.defeated||target.defeated||
   actor.mountedOnId||actor.mountedRiderId||target.mountedOnId||target.mountedRiderId||
   linkedFirstAidBlocked(state,target,mode)||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||
   combatActionRestrictions(actor,{id:FIRST_AID,traits}).length||
   !withinCreatureReach(actor,target,5)||checkCreatureLine(actor,target,g.tileMap,5,true).blocked||
   typeof assured!=='boolean'||!Number.isSafeInteger(actor.skills?.medicine))return;
 const kit=battleMedicineToolkit(actor),choice=firstAidChoices(target,actor).find(c=>c.mode===mode);
 const fixed=assured?assuranceResult(actor,'medicine',actor.level,actor.skillRanks?.medicine??0):undefined;
 if(!kit||!choice||assured&&fixed===undefined)return;
 return {actor,target,kit,choice,fixed,assured,effectClock:combatEffectClock(state,g)};
}
type Plan=NonNullable<ReturnType<typeof eligible>>;
function resolve(state:readonly Combatant[],p:Plan,g:StrikeGeometry,roll:DieRoller){
 const natural=p.assured?10:rollSkillDie(p.actor,s=>checkedDie(roll,s));
 const total=p.fixed??natural+combatToolkitCheck(p.actor,'medicine',p.kit,[{source:'guidance',type:'status',value:skillGuidanceBonus(p.actor.conditions)}],'administer-first-aid',p.effectClock);
 const rawDegree=checkDegreeFor(p.actor,natural,total,p.choice.dc);
 const degree=p.choice.mode==='remove-tooth'?rawDegree:performerTreatmentDegree(p.actor,rawDegree,effectiveCombatSkillRank(p.actor,'medicine')??0,effectiveCombatSkillRank(p.actor,'performance')??0,()=>({modifier:resolveCombatSkillCheck(p.actor,'performance',[],'rolled-skill','performer-treatment',{traits:p.target.traits},p.effectClock).total,dc:resolveCombatPerceptionDC(p.target,p.actor.id).dc}),roll);
 let next=state.map(c=>c.id===p.actor.id&&!p.assured?{...c,conditions:consumeSkillGuidance(spendCheckMisfortune(c).conditions,untrainedIn(c,'medicine'))}:c);
 let recovery=false,damage=0;
 const success=degree==='success'||degree==='criticalSuccess';
 if(p.choice.mode==='stabilize'){
   next=next.map(c=>c.id!==p.target.id?c:success?settleOrdinaryStabilization(c)??c:
     degree==='criticalFailure'?settleDyingRecovery(c,'failure').actor:c);
 }else if(p.choice.mode==='remove-tooth'){
   if(success)next=next.map(c=>c.id===p.target.id?settleCombatConditionList(c,removeEmbeddedTooth(c.conditions)):c);
   recovery=success;
 }else if(p.choice.reduction){
   if(success){
    const r=p.choice.reduction,amount=degree==='criticalSuccess'?getConditionValue(p.target,r.condition):r.amount;
    next=next.map(c=>c.id===p.target.id?settleCombatConditionList(c,reduceLiveCondition(c.conditions,r.condition,amount)):c);
    recovery=true;
   }
 }else if(success){
   const check=resolveFlatCheck(Math.min(heritageAssistedPersistentRecoveryDC(p.target,'bleed'),persistentRecoveryDC(p.target,'bleed',true)),roll);
   recovery=check.success;
   if(recovery)next=next.map(c=>c.id===p.target.id?settleCombatConditionList(c,removePersistentDamageType(c.conditions,'bleed')):c);
 }else if(degree==='criticalFailure'){
   const packet=planPersistentDamageBatch([p.choice.bleed!],roll)[0];
   if(!packet)throw Error('Missing persistent bleed packet');
   const hit=applyCombatDamage(next,{targetId:p.target.id,rawDamage:packet.rawDamage,damageType:'bleed'},g.turnOwnerId,roll);
   damage=hit.damage;next=hit.state;
 }
 return {state:next,natural,total,degree,recovery,damage};
}
function fromInvocation(state:readonly Combatant[],i:EffectInvocation,g?:StrikeGeometry){
 const c=i.action.context;
 return i.action.definition.id===FIRST_AID&&c.targetIds.length===1&&i.targetId===undefined?
  eligible(state,c.actorId,c.targetIds[0],c.facts['medicine.firstAidMode'],c.facts['medicine.assured'],g):undefined;
}
export function nativeFirstAidEligible(state:readonly Combatant[],i:EffectInvocation,g?:StrikeGeometry){return !!fromInvocation(state,i,g);}
export function createFirstAidHandler(geometry?:GroundGeometry):EffectHandler<Combatant[]>{
 const g=geometry?.strike;
 return {type:FIRST_AID_TREATMENT,validate(state,i){return fromInvocation(state,i,g)?[]:[{code:'first-aid-unavailable',ruleId:i.effect.id,message:'Adjacent eligible patient, ready healer toolkit, and known First Aid DC required'}];},
 begin(state,i,random){
  const p=fromInvocation(state,i,g),ctx=i.action.context;
  if(!p||!g||!ctx.instance)return {status:'disrupted',changes:[],events:[],trace:[]};
  const roll=dieRollerFromRandom(random);
  const flat=actionDisruption(projectCombatConditions(p.actor),{id:FIRST_AID,traits});
  if(flat&&!resolveFlatCheck(flat.dc,roll).success)return {status:'disrupted',changes:[],events:[],trace:[]};
  const dice:{sides:number;value:number}[]=[];
  const {natural,total,degree,recovery,damage}=resolve(state,p,g,sides=>{const value=checkedDie(roll,sides);dice.push({sides,value});return value;});
  return {status:'continue',trace:[],events:[{id:i.occurrenceId+':check',type:'check.degree',transactionId:ctx.instance.rootId,actorId:p.actor.id,actionId:ctx.actionId,targetIds:[p.target.id],instance:ctx.instance,data:{kind:'first-aid',mode:p.choice.mode,dc:p.choice.dc,natural,total,degree,recovery,damage}}],
    changes:[{id:i.occurrenceId,type:FIRST_AID_TREATMENT,entityId:p.target.id,source,data:{actorId:p.actor.id,mode:p.choice.mode,assured:p.assured,dc:p.choice.dc,natural,total,degree,recovery,damage,dice}}]};
 }};
}
export function applyFirstAidChange(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const d=change.data,p=typeof d.actorId==='string'?eligible(state,d.actorId,change.entityId,d.mode,d.assured,g):undefined;
 if(change.type!==FIRST_AID_TREATMENT||JSON.stringify(change.source)!==JSON.stringify(source)||!p||!g||!Array.isArray(d.dice)||d.dc!==p.choice.dc)throw Error('Unbound First Aid receipt');
 const dice=d.dice;let index=0;
 const result=resolve(state,p,g,sides=>{
   const die=dice[index++];
   if(!die||typeof die!=='object'||Array.isArray(die)||!('sides' in die)||die.sides!==sides||!('value' in die)||typeof die.value!=='number')throw Error('Malformed First Aid dice');
   return checkedDie(()=>die.value as number,sides);
 });
 if(index!==dice.length||result.natural!==d.natural||result.total!==d.total||result.degree!==d.degree||result.recovery!==d.recovery||result.damage!==d.damage)throw Error('First Aid replay mismatch');
 return result.state;
}
