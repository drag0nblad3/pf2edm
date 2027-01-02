import {shareCreatureLanguage} from '../combat/creatureContextClassFeats';
import {combatImmunityClock,sourceImmunityBlocks} from './combatSourceImmunity';
import {ALARM_IMMUNITY} from './socialSkillSourceIds';
import type {StrikeGeometry} from './atomicStrike';
import {availableHands} from '../../playerRules';
import {weaponReady,weaponHands} from '../../playerEquipmentRules';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {meleeReachFt} from '../combat/sizeEffects';
import {withinCreatureReach} from '../combat/gridGeometry';
import {cannotAct} from '../combat/conditionState';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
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
 if(!shareCreatureLanguage(actor,target))return 'Target must understand a shared language';
 return undefined;
}};

/** Declarative opposed-check programs for source-owned social/mental activities.
 * Targeting and payment remain on the native resolver; outcomes share skillDefenseEffects. */
export const DISTURBING_KNOWLEDGE='feat:disturbing-knowledge';
export const DISTURBING_SOURCE='feats:hkSuxXOc9qBleJbd';
const disturbingSource:RuleSource={id:DISTURBING_SOURCE,kind:'feat',name:'Disturbing Knowledge'};
const disturbingTraits=['emotion','fear','mental'];
const disturbingPolicy:SkillDefensePolicy={skill:'occultism',defense:'will',shared:true,auditory:false,criticalFailureImmunity:false,immunityOnExposure:true,
 grants:[{condition:{name:'Frightened',value:1},successRounds:null,criticalSuccessRounds:null,changeSuffix:'fear',eventSuffix:'cond:frightened'},
  {condition:{name:'Confused'},criticalSuccessRounds:1,changeSuffix:'confuse',eventSuffix:'cond:confused'}],
 actorCriticalFailure:{condition:{name:'Frightened',value:1},rounds:null,clearOnSuccess:false}};
export const disturbingKnowledgeDefinition:ActionDefinition={id:DISTURBING_KNOWLEDGE,source:disturbingSource,automation:'automated',
 traits:{action:disturbingTraits.map(id=>({id}))},costs:[{id:DISTURBING_KNOWLEDGE+':action',resource:'actions',amount:2}],
 target:{kind:'creature',min:1,max:Number.MAX_SAFE_INTEGER},effects:[defenseEffect(DISTURBING_KNOWLEDGE,disturbingPolicy)]};
export const ownsDisturbingKnowledge=(actor:Combatant)=>actor.side==='pc'&&(effectiveCombatSkillRank(actor,'occultism')??0)>=6&&ownsLowLevelSource(actor,DISTURBING_SOURCE,7,'Skill');
export function disturbingKnowledgeRequest(id:string,actorId:string,targetIds:readonly string[]):ActionRequest{return {id,actorId,actionId:DISTURBING_KNOWLEDGE,targetIds:[...targetIds]};}
export const disturbingKnowledgeBinding:DefenseBinding={definition:disturbingKnowledgeDefinition,admit:(state,ctx,g)=>{
 const a=state.find(c=>c.id===ctx.actorId);
 if(!a||!ownsDisturbingKnowledge(a)||g.turnOwnerId!==a.id||cannotAct(a)||combatActionRestrictions(a,{id:DISTURBING_KNOWLEDGE,traits:disturbingTraits}).length||hasCondition(a,'Confused')||hasCondition(a,'Fleeing'))return 'Disturbing Knowledge requires master Occultism on your turn';
 if(ctx.targetIds.length>1&&(effectiveCombatSkillRank(a,'occultism')??0)<8)return 'Legendary Occultism required for multiple targets';
 const clock=combatImmunityClock(g);
 if(ctx.targetIds.some(id=>{const t=state.find(c=>c.id===id);return !t||t.side===a.side||t.defeated||creatureDistanceFt(a,t)>30||checkCreatureLine(a,t,g.tileMap).blocked||sourceImmunityBlocks(t,DISTURBING_SOURCE,a.id,clock);}))return 'Choose nonimmune enemies within 30 feet and line of effect';
 return undefined;
}};

export const FASCINATING_PERFORMANCE='feat:fascinating-performance';
const performanceSource:RuleSource={id:'feats:7LB00jkh6JaJr3vS',kind:'feat',name:'Fascinating Performance'};
const performanceTraits=['auditory','concentrate','incapacitation','mental'];
const performancePolicy:SkillDefensePolicy={skill:'performance',defense:'will',shared:true,auditory:true,criticalFailureImmunity:false,immunityOnExposure:true,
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
/** The chosen observer, then as many other foes as the performer's rank reaches, nearest first. Focused Fascination wants one alone. */
export function fascinatingPerformanceTargets(state:readonly Combatant[],actor:Combatant,chosenId:string,geometry:Parameters<DefenseBinding['admit']>[2]):string[]{
 if(actor.feats?.some(f=>f.publishedFeatSourceId===performancePolicy.singleTargetSuccessSource))return [chosenId];
 const others=state.filter(c=>c.id!==chosenId&&c.side==='enemy'&&actor.side==='pc'&&!c.defeated&&!checkCreatureLine(actor,c,geometry.tileMap).blocked&&!sourceImmunityBlocks(c,performanceSource.id,actor.id,combatImmunityClock(geometry)))
  .sort((a,b)=>creatureDistanceFt(actor,a)-creatureDistanceFt(actor,b)).map(c=>c.id);
 return [chosenId,...others].slice(0,fascinatingPerformanceLimit(actor));
}
export const fascinatingPerformanceBinding:DefenseBinding={definition:fascinatingPerformanceDefinition,admit:(state,ctx,geometry)=>{
 const actor=state.find(c=>c.id===ctx.actorId);
 if(!actor||!ownsSocialFeat(actor,performanceSource.id)||geometry.turnOwnerId!==actor.id||
  !canAttemptSkillAction(actor,effectiveCombatSkillRank(actor,'performance'),2))return 'Fascinating Performance requires the owned feat and eligible Performance on your turn';
 if(combatActionRestrictions(actor,{id:FASCINATING_PERFORMANCE,traits:performanceTraits}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||
  (hasCondition(actor,'Raging')&&!hasCondition(actor,'Moment of Clarity')))return 'Cannot Perform right now';
 if(ctx.targetIds.length>fascinatingPerformanceLimit(actor))return 'Too many observers for Performance proficiency';
 for(const id of ctx.targetIds){const target=state.find(c=>c.id===id);if(target&&sourceImmunityBlocks(target,performanceSource.id,actor.id,combatImmunityClock(geometry)))return target.name+' is immune to another performance for 1 hour';if(!target||target.defeated||target.id===actor.id||checkCreatureLine(actor,target,geometry.tileMap).blocked)return 'Choose observers able to hear the performance';}
 return undefined;
}};

export const DIRTY_TRICK='feat:dirty-trick';
const dirtySource:RuleSource={id:'feats:5eNKs6738aykAhK2',kind:'feat',name:'Dirty Trick'};
const dirtyTraits=['attack','manipulate'];
const dirtyPolicy:SkillDefensePolicy={skill:'thievery',defense:'reflex',shared:false,auditory:false,attackCheck:true,criticalFailureImmunity:false,
 grants:[{condition:{name:'Clumsy',value:1,interactRecovery:'self'},successRounds:1,criticalSuccessRounds:null,changeSuffix:'dirty-trick',eventSuffix:'cond:clumsy',reportDuration:true}],
 actorCriticalFailure:{condition:{name:'Prone'},rounds:null,clearOnSuccess:false}};
export const dirtyTrickDefinition:ActionDefinition={id:DIRTY_TRICK,source:dirtySource,automation:'automated',traits:{action:dirtyTraits.map(id=>({id}))},
 costs:[{id:DIRTY_TRICK+':action',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[defenseEffect(DIRTY_TRICK,dirtyPolicy)]};
export const ownsDirtyTrick=(actor:Combatant)=>actor.side==='pc'&&ownsLowLevelSource(actor,dirtySource.id,1,'Skill')&&(effectiveCombatSkillRank(actor,'thievery')??0)>=2;
export function dirtyTrickRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:DIRTY_TRICK,targetIds:[targetId]};}
const cheatersAlwaysProsper={source:'feats:a5Rvd3AFoORbewH5',name:'Cheaters Always Prosper',className:'fighter',level:4};
/** The existing Dirty Trick action can use an actually wielded melee
 * weapon instead of a free hand. Its ordinary opposed check, MAP, costs
 * and outcome settlement are unchanged. Optional Release on critical
 * failure requires a separate explicit decision and is not automatic. */
function dirtyTrickReach(actor:Combatant,target:Combatant,geometry:Parameters<DefenseBinding['admit']>[2]):boolean{
 const legal=(reach:number)=>withinCreatureReach(actor,target,reach)&&!checkCreatureLine(actor,target,geometry.tileMap,reach,true).blocked;
 if(availableHands(actor)>=1&&legal(meleeReachFt(actor)))return true;
 if(!ownsReviewedClassFeat(actor,cheatersAlwaysProsper,true))return false;
 return actor.weapons.some(w=>!w.isRanged&&weaponHands(w)>0&&(actor.heldWeaponHands?.[w.id]??0)>0&&weaponReady(actor,w)&&legal(meleeReachFt(actor,w)));
}
export const dirtyTrickBinding:DefenseBinding={definition:dirtyTrickDefinition,admit:(state,ctx,geometry)=>{
 const actor=state.find(c=>c.id===ctx.actorId),target=state.find(c=>c.id===ctx.targetIds[0]);
 if(!actor||!ownsDirtyTrick(actor)||geometry.turnOwnerId!==actor.id||cannotAct(actor)||actor.finisherUsed||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||
 combatActionRestrictions(actor,{id:DIRTY_TRICK,traits:dirtyTraits}).length)return 'Dirty Trick requires trained Thievery and your turn';
 if(!target||target.side!=='enemy'||target.defeated||!dirtyTrickReach(actor,target,geometry))return 'Choose an opponent within reach of a free hand or eligible wielded melee weapon and line of effect';
 return undefined;
}};

/** One shared Diplomacy roll against the complete live frightened cohort. */
export const NO_CAUSE_FOR_ALARM='feat:no-cause-for-alarm';
const alarmSource:RuleSource={id:ALARM_IMMUNITY,kind:'feat',name:'No Cause for Alarm'};
const alarmTraits=['auditory','concentrate','emotion','linguistic','mental'];
const alarmPolicy:SkillDefensePolicy={skill:'diplomacy',defense:'will',shared:true,auditory:true,criticalFailureImmunity:false,grants:[],conditionReduction:{name:'Frightened',success:1,criticalSuccess:2},immunityOnExposure:true};
export const noCauseForAlarmDefinition:ActionDefinition={id:NO_CAUSE_FOR_ALARM,source:alarmSource,automation:'automated',traits:{action:alarmTraits.map(id=>({id}))},costs:[{id:NO_CAUSE_FOR_ALARM+':action',resource:'actions',amount:3}],target:{kind:'creature',min:1,max:Number.MAX_SAFE_INTEGER},effects:[defenseEffect(NO_CAUSE_FOR_ALARM,alarmPolicy)]};
export function noCauseForAlarmTargets(state:readonly Combatant[],actor:Combatant,geometry:StrikeGeometry):string[]{
 const clock=combatImmunityClock(geometry);
 return state.filter(target=>target.id!==actor.id&&!target.defeated&&hasCondition(target,'Frightened')&&creatureDistanceFt(actor,target)<=10&&!checkCreatureLine(actor,target,geometry.tileMap).blocked&&shareCreatureLanguage(actor,target)&&!sourceImmunityBlocks(target,ALARM_IMMUNITY,actor.id,clock)).map(target=>target.id);
}
export function noCauseForAlarmRequest(id:string,actorId:string,targetIds:readonly string[]):ActionRequest{return {id,actorId,actionId:NO_CAUSE_FOR_ALARM,targetIds:[...targetIds]};}
export const noCauseForAlarmBinding:DefenseBinding={definition:noCauseForAlarmDefinition,admit:(state,ctx,geometry)=>{
 const actor=state.find(c=>c.id===ctx.actorId);
 if(!actor||actor.side!=='pc'||!ownsLowLevelSource(actor,alarmSource.id,1,'Skill')||(effectiveCombatSkillRank(actor,'diplomacy')??0)<2||geometry.turnOwnerId!==actor.id||cannotAct(actor)||combatActionRestrictions(actor,{id:NO_CAUSE_FOR_ALARM,traits:alarmTraits}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return 'No Cause for Alarm requires the owned feat, trained Diplomacy and your turn';
 const targets=noCauseForAlarmTargets(state,actor,geometry);
 if(!targets.length||targets.length!==ctx.targetIds.length||targets.some(id=>!ctx.targetIds.includes(id)))return 'Resolve every eligible frightened creature within 10 feet';
 return undefined;
}};
