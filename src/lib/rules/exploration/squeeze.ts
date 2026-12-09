import {conditionModifiers,conditionRestrictions} from '../effects/conditions';
import {projectCombatConditions} from '../integration/combatConditionProjection';
import {stackModifiers} from '../resolution/modifiers';
import type {CharacterSheet,DegreeOfSuccess,SqueezePassage} from '../../../types/pf2e';
import {creatureSizeRank,defaultAncestrySize} from '../combat/gridGeometry';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {assuranceResult,ownsMedicineFeat} from './medicineFeats';
import {canAttemptSkillAction} from './skillActionAccess';
import {explorationSkillModifier} from './untrainedImprovisation';

export type SqueezeProgress={actorId:string;stuck:boolean;message:string};
export type SqueezeEligibility={ok:false;reason:string}|{ok:true;requiresCheck:boolean;modifier:number};
export function squeezeEligibility(actor:CharacterSheet,passage:SqueezePassage):SqueezeEligibility{
  if(!Number.isSafeInteger(passage.distanceFt)||passage.distanceFt<5||passage.distanceFt%5!==0||!Number.isSafeInteger(passage.dc)||passage.dc<0)return {ok:false,reason:'Invalid authored passage'};
  const effects=projectCombatConditions({conditions:actor.persistentConditions??[],side:'pc',className:actor.className,playerSubclass:actor.subclass,playerSpecials:actor.specials});
  if(actor.currentHp<=0||conditionRestrictions(effects,{id:'squeeze',traits:['move']}).length)return {ok:false,reason:'Cannot move in current condition'};
  const rank=creatureSizeRank(actor.size??defaultAncestrySize(actor.ancestry));
  if(passage.largestSqueezableSize&&rank>creatureSizeRank(passage.largestSqueezableSize))return {ok:false,reason:'Too large for this passage'};
  const skill=actor.skills?.acrobatics;
  if(passage.fitsWithoutCheckAtOrBelow&&rank<=creatureSizeRank(passage.fitsWithoutCheckAtOrBelow))return {ok:true,requiresCheck:false,modifier:skill?.modifier??0};
  if(!canAttemptSkillAction(actor,skill?.profRank,passage.minimumRank??2))return {ok:false,reason:passage.minimumRank===6?'Requires master Acrobatics':'Requires trained Acrobatics'};
  return {ok:true,requiresCheck:true,modifier:explorationSkillModifier(actor,'acrobatics')+stackModifiers(conditionModifiers(effects,{kind:'check',selector:'skill',attribute:'dex'})).total};
}
export type SqueezeResolution={ok:false;reason:string}|{ok:true;crossed:boolean;stuck:boolean;minutes:number;degree?:DegreeOfSuccess;total?:number;rounds?:number};
/** One authored exploration attempt, or one one-minute check to get unstuck.
 * Ordinary failure has no movement. The session clock is whole minutes; the
 * initial failed attempt costs one minute as an explicit campaign convention. */
export function resolveSqueeze(actor:CharacterSheet,passage:SqueezePassage,previous:SqueezeProgress|undefined,natural?:number,useAssurance=false):SqueezeResolution{
  if(previous?.stuck&&previous.actorId!==actor.id)return {ok:false,reason:'The stuck creature must attempt to get free'};
  const eligible=squeezeEligibility(actor,passage);
  if(!eligible.ok)return eligible;
  if(!previous?.stuck&&!eligible.requiresCheck)return {ok:true,crossed:true,stuck:false,minutes:0};
  const fixed=useAssurance?assuranceResult(actor,'acrobatics',actor.level,actor.skills?.acrobatics?.profRank??0):undefined;
  if(useAssurance?fixed===undefined:!Number.isInteger(natural)||natural!<1||natural!>20)return {ok:false,reason:useAssurance?'Acrobatics Assurance unavailable':'Invalid Acrobatics die'};
  const total=useAssurance?fixed!:natural!+eligible.modifier,degree=evaluateDegreeOfSuccess(useAssurance?10:natural!,total,passage.dc);
  if(previous?.stuck)return {ok:true,crossed:false,stuck:degree==='criticalFailure',minutes:1,degree,total};
  const crossed=degree==='success'||degree==='criticalSuccess';
  const units=Math.ceil(passage.distanceFt/(degree==='criticalSuccess'?10:5));
  if(crossed&&(actor.skills?.acrobatics?.profRank??0)>=2&&ownsMedicineFeat(actor,'quick squeeze')){
    // Whole-minute exploration clock: retain exact rounds in the result,
    // conservatively round up elapsed session time (never zero).
    return {ok:true,crossed:true,stuck:false,rounds:units,minutes:Math.ceil(units/10),degree,total};
  }
  return {ok:true,crossed,stuck:degree==='criticalFailure',minutes:crossed?units:1,degree,total};
}
