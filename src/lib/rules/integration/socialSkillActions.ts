import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleSource} from '../core/contracts';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {canAttemptSkillAction} from '../exploration/skillActionAccess';
import {defenseEffect,type DefenseBinding,type SkillDefensePolicy} from './skillDefenseEffects';
import links from '../../../data/compendium/feats-source-links.json';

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
export function ownsBonMot(actor:Combatant){
 return actor.side==='pc'&&actor.level>=1&&actor.feats?.some(f=>f.level>=1&&f.level<=actor.level&&
 (f.sourceLink?f.sourceLink.revision===links.revision&&f.sourceLink.documentId===source.id&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source.id):
 (f.publishedFeatSourceId??f.id)===source.id))===true;
}
export const bonMotBinding:DefenseBinding={definition:bonMotDefinition,admit:(state,ctx,geometry)=>{
 const actor=state.find(c=>c.id===ctx.actorId),target=state.find(c=>c.id===ctx.targetIds[0]);
 if(!actor||!ownsBonMot(actor)||geometry.turnOwnerId!==actor.id||!canAttemptSkillAction(actor,actor.skillRanks?.diplomacy,2))return 'Bon Mot requires an owned feat and eligible Diplomacy on your turn';
 if(combatActionRestrictions(actor,{id:BON_MOT,traits}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing')||
 (hasCondition(actor,'Raging')&&!hasCondition(actor,'Moment of Clarity')))return 'Cannot use Bon Mot right now';
 if(!target||target.id===actor.id||target.defeated||creatureDistanceFt(actor,target)>30||checkCreatureLine(actor,target,geometry.tileMap).blocked)return 'Choose a creature within 30 feet and line of effect';
 if(!actor.languages?.some(l=>target.languages?.some(t=>t.trim().toLowerCase()===l.trim().toLowerCase())))return 'Target must understand a shared language';
 return undefined;
}};
