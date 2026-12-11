import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleSource} from '../core/contracts';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {canAttemptSkillAction} from '../exploration/skillActionAccess';
import {defenseEffect,type DefenseBinding,type SkillDefensePolicy} from './skillDefenseEffects';
import links from '../../../data/compendium/feats-source-links.json';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';

export const BON_MOT='feat:bon-mot';
const source:RuleSource={id:'feats:0GF2j54roPFIDmXf',kind:'feat',name:'Bon Mot'};
const traits=['auditory','concentrate','emotion','linguistic','mental'];
const debuff=(penalty:number)=>({name:'Bon Mot' as const,value:penalty,refreshValue:'replace' as const,
 checkModifiers:[{kind:'check' as const,selector:'perception' as const,type:'status' as const,value:-penalty},
 {kind:'check' as const,selector:'save' as const,attribute:'wis' as const,type:'status' as const,value:-penalty}]});
const policy:SkillDefensePolicy={skill:'diplomacy',defense:'will',shared:false,auditory:true,criticalFailureImmunity:false,
 actorCriticalFailure:{condition:debuff(2),rounds:10,clearOnSuccess:true},
 grants:[{condition:debuff(2),criticalCondition:debuff(3),successRounds:10,criticalSuccessRounds:10,
 changeSuffix:'bon-mot',eventSuffix:'cond:bon-mot',reportDuration:true}]};
export const bonMotDefinition:ActionDefinition={id:BON_MOT,source,automation:'automated',traits:{action:traits.map(id=>({id}))},
 costs:[{id:BON_MOT+':action',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[defenseEffect(BON_MOT,policy)]};
export function bonMotRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:BON_MOT,targetIds:[targetId]};
}
function ownsSocialFeat(actor:Combatant,sourceId:string){
 return actor.side==='pc'&&actor.level>=1&&actor.feats?.some(f=>f.level>=1&&f.level<=actor.level&&
 (f.sourceLink?f.sourceLink.revision===links.revision&&f.sourceLink.documentId===sourceId&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===sourceId):
 (f.publishedFeatSourceId??f.id)===sourceId))===true;
}
export const ownsBonMot=(actor:Combatant)=>ownsSocialFeat(actor,source.id);
export const bonMotBinding:DefenseBinding={definition:bonMotDefinition,admit:(state,ctx,geometry)=>{
 const actor=state.find(c=>c.id===ctx.actorId),target=state.find(c=>c.id===ctx.targetIds[0]);
 if(!actor||!ownsBonMot(actor)||geometry.turnOwnerId!==actor.id||!canAttemptSkillAction(actor,effectiveCombatSkillRank(actor,'diplomacy'),2))return 'Bon Mot requires an owned feat and eligible Diplomacy on your turn';
 if(combatActionRestrictions(actor,{id:BON_MOT,traits}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||
 (hasCondition(actor,'Raging')&&!hasCondition(actor,'Moment of Clarity')))return 'Cannot use Bon Mot right now';
 if(!target||target.id===actor.id||target.defeated||creatureDistanceFt(actor,target)>30||checkCreatureLine(actor,target,geometry.tileMap).blocked)return 'Choose a creature within 30 feet and line of effect';
 if(!actor.languages?.some(l=>target.languages?.some(t=>t.trim().toLowerCase()===l.trim().toLowerCase())))return 'Target must understand a shared language';
 return undefined;
}};

export const FASCINATING_PERFORMANCE='feat:fascinating-performance';
const performanceSource:RuleSource={id:'feats:7LB00jkh6JaJr3vS',kind:'feat',name:'Fascinating Performance'};
const performanceTraits=['auditory','concentrate','incapacitation','mental'];
const performancePolicy:SkillDefensePolicy={skill:'performance',defense:'will',shared:true,auditory:true,criticalFailureImmunity:false,
 incapacitation:true,singleTargetSuccessSource:'feats:5GqjEM22n78Vmdpe',
 grants:[{condition:{name:'Fascinated'},criticalSuccessRounds:1,changeSuffix:'fascinate',eventSuffix:'cond:fascinated'}]};
export const fascinatingPerformanceDefinition:ActionDefinition={id:FASCINATING_PERFORMANCE,source:performanceSource,automation:'automated',
 traits:{action:performanceTraits.map(id=>({id}))},costs:[{id:FASCINATING_PERFORMANCE+':action',resource:'actions',amount:1}],
 target:{kind:'creature',min:1,max:Number.MAX_SAFE_INTEGER},effects:[defenseEffect(FASCINATING_PERFORMANCE,performancePolicy)]};
export function fascinatingPerformanceRequest(id:string,actorId:string,targetIds:readonly string[]):ActionRequest{
 return {id,actorId,actionId:FASCINATING_PERFORMANCE,targetIds:[...targetIds]};
}
export function fascinatingPerformanceLimit(actor:Combatant){
 const rank=effectiveCombatSkillRank(actor,'performance')??0;
 return rank>=8?Number.MAX_SAFE_INTEGER:rank>=6?10:rank>=4?4:1;
}
export const fascinatingPerformanceBinding:DefenseBinding={definition:fascinatingPerformanceDefinition,admit:(state,ctx,geometry)=>{
 const actor=state.find(c=>c.id===ctx.actorId);
 if(!actor||!ownsSocialFeat(actor,performanceSource.id)||geometry.turnOwnerId!==actor.id||
  !canAttemptSkillAction(actor,effectiveCombatSkillRank(actor,'performance'),2))return 'Fascinating Performance requires the owned feat and eligible Performance on your turn';
 if(combatActionRestrictions(actor,{id:FASCINATING_PERFORMANCE,traits:performanceTraits}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||
  (hasCondition(actor,'Raging')&&!hasCondition(actor,'Moment of Clarity')))return 'Cannot Perform right now';
 if(ctx.targetIds.length>fascinatingPerformanceLimit(actor))return 'Too many observers for Performance proficiency';
 for(const id of ctx.targetIds){const target=state.find(c=>c.id===id);if(!target||target.defeated||target.id===actor.id||checkCreatureLine(actor,target,geometry.tileMap).blocked)return 'Choose observers able to hear the performance';}
 return undefined;
}};
