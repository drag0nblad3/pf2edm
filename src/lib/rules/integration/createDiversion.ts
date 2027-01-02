import {SILO_CROP,inCrop,ownsTillerFeat} from './bellflowerCrop';
import {shareCreatureLanguage} from '../combat/creatureContextClassFeats';
import {feyTrackerModifiers} from '../combat/creatureContextClassFeats';
import {familiarAid} from './familiarAid';
import type {Combatant,GridTile} from '../../../types/pf2e';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {resolveCombatPerceptionDC,resolveCombatSkillCheck} from '../combat/statistics';
import {ancestryOpposedSkillDefenseModifiers} from '../../ancestrySaveRules';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {actionDisruption} from '../effects/conditionChecks';
import {resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {hasCondition} from '../combat/conditionState';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {defenseEffect,interactionHistoryModifiers,interactionHistoryCondition,type DefenseBinding,type SkillDefensePolicy,type SkillInteractionHistory,ownsRankedSkillSource} from './skillDefenseEffects';
const diversionHistory:SkillInteractionHistory={condition:'Diversion Alert',rounds:10,dcBonus:4,
 rankedAdjustment:{sourceId:'feats:6Z4e3B9vePYpibcy',skill:'deception',minimumLevel:2,rankValues:[{rank:4,bonus:2},{rank:6,bonus:1},{rank:8,bonus:0}]}};
export const diversionHistoryCondition=(actorId:string)=>interactionHistoryCondition(actorId,diversionHistory);
const spokenTraits=['mental','auditory','linguistic'];
/** A chosen line-of-effect opponent known to understand distracting words.
 * Gesture/trick variants require a separate Manipulate window. */
export function spokenDiversionEligible(actor:Combatant,target:Combatant|undefined,tileMap:Map<string,GridTile>):target is Combatant{
 return !!target&&!actor.defeated&&!target.defeated&&target.side!==actor.side&&
   !hasCondition(target,'Deafened')&&!hasCondition(target,'Unconscious')&&
   !explicitEffectTraitImmunities(target,spokenTraits).length&&
   !combatActionRestrictions(actor,{id:'create-a-diversion',traits:spokenTraits}).length&&
   shareCreatureLanguage(actor,target)&&
   Number.isFinite(target.perception)&&!checkCreatureLine(actor,target,tileMap).blocked;
}
export function diversionAlertDC(target:Combatant,actorId:string,actor?:Combatant):number{
 return resolveCombatPerceptionDC(target,actorId,[...ancestryOpposedSkillDefenseModifiers(target,'deception'),...interactionHistoryModifiers(target,actorId,diversionHistory,'create-a-diversion:alert',actor),...feyTrackerModifiers(target,actor?.id===actorId?actor.traits:undefined,'diversion')],'deception').dc;
}
export function rollSpokenDiversion(actor:Combatant,target:Combatant,die:DieRoller,state:readonly Combatant[]=[]){
 const requirement=actionDisruption(projectCombatConditions(actor),{id:'create-a-diversion',traits:spokenTraits});
 if(requirement&&!resolveFlatCheck(requirement.dc,die).success)return {disrupted:true as const};
 const aid=familiarAid(state,actor,'deception');
 const natural=die(20),total=natural+resolveCombatSkillCheck(actor,'deception',aid?[aid.modifier]:[],'rolled-skill','create-a-diversion',{traits:target.traits}).total,dc=diversionAlertDC(target,actor.id,actor);
 return {disrupted:false as const,natural,total,dc,success:total>=dc};
}

/** Pinned Player Core action, distracting-words variant. */
export const CREATE_DIVERSION='basic:create-a-diversion';
const diversionPolicy:SkillDefensePolicy={skill:'deception',defense:'perception',shared:true,auditory:true,
 criticalFailureImmunity:false,grants:[],totalThreshold:true,
 interactionHistory:diversionHistory,observerGrant:{state:'hidden',rounds:1,criticalExtension:{sourceId:'feats:HEBXaS656MZTiWFu',minimumLevel:1,skill:'deception',minimumRank:2,extraRounds:1}}};
export const createDiversionDefinition:ActionDefinition={id:CREATE_DIVERSION,
 source:{id:'actions:GkmbTGfg8KcgynOA',kind:'basic',name:'Create a Diversion (Distracting Words)'},automation:'automated',
 traits:{action:spokenTraits.map(id=>({id}))},costs:[{id:CREATE_DIVERSION+':action',resource:'actions',amount:1}],
 target:{kind:'creature',min:1,max:Number.MAX_SAFE_INTEGER},effects:[defenseEffect(CREATE_DIVERSION,diversionPolicy)]};
export const createDiversionBinding:DefenseBinding={definition:createDiversionDefinition,admit:(state,c,g)=>{
 const actor=state.find(x=>x.id===c.actorId);
 if(!actor||g.turnOwnerId!==actor.id||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return 'Create a Diversion requires your own turn';
 if(c.targetIds.some(id=>!spokenDiversionEligible(actor,state.find(x=>x.id===id),g.tileMap)))return 'Choose opponents able to hear and understand the distracting words';
 return undefined;
}};
export function createDiversionRequest(id:string,actorId:string,targetIds:readonly string[]):ActionRequest{
 return {id,actorId,actionId:CREATE_DIVERSION,targetIds:[...targetIds]};
}

export const DISTRACTING_PERFORMANCE='feat:distracting-performance';
const distractingSource={sourceId:'feats:4UXyMtXLaOxuH6Js',minimumLevel:2,skill:'performance' as const,minimumRank:4};
export const ownsDistractingPerformance=(actor:Combatant)=>ownsRankedSkillSource(actor,distractingSource);
const distractingPolicy:SkillDefensePolicy={...diversionPolicy,skill:'performance',observerGrant:{state:'hidden',rounds:1,recipient:'chosen-ally'}};
export const distractingPerformanceDefinition:ActionDefinition={...createDiversionDefinition,id:DISTRACTING_PERFORMANCE,
 source:{id:distractingSource.sourceId,kind:'feat',name:'Distracting Performance (Distracting Words)'},
 costs:[{id:DISTRACTING_PERFORMANCE+':action',resource:'actions',amount:1}],effects:[defenseEffect(DISTRACTING_PERFORMANCE,distractingPolicy)]};
export const distractingPerformanceBinding:DefenseBinding={definition:distractingPerformanceDefinition,admit:(state,c,g)=>{
 const actor=state.find(x=>x.id===c.actorId);
 if(!actor||!ownsDistractingPerformance(actor))return 'Distracting Performance requires the owned feat and expert Performance';
 return createDiversionBinding.admit(state,c,g);
}};
export function distractingPerformanceRequest(id:string,actorId:string,allyId:string,observerIds:readonly string[]):ActionRequest{
 return {id,actorId,actionId:DISTRACTING_PERFORMANCE,targetIds:[...observerIds],choices:{observerRecipientId:allyId}};
}

/** Silo Crop (Bellflower Tiller 6): the same diversion, and one or two of the crop are hidden instead. */
const siloPolicy:SkillDefensePolicy={...diversionPolicy,observerGrant:{state:'hidden',rounds:1,recipient:'chosen-ally'}};
const siloDefinition:ActionDefinition={...createDiversionDefinition,id:SILO_CROP,source:{id:SILO_CROP,kind:'feat',name:'Silo Crop (Distracting Words)'},
 costs:[{id:SILO_CROP+':action',resource:'actions',amount:1}],effects:[defenseEffect(SILO_CROP,siloPolicy)]};
export const siloCropBinding:DefenseBinding={definition:siloDefinition,admit:(state,c,g)=>{
 const actor=state.find(x=>x.id===c.actorId),chosen=[c.facts['observerGrant.recipientId'],c.facts['observerGrant.alsoId']].filter(id=>id!==undefined).map(id=>state.find(x=>x.id===id));
 if(!actor||!ownsTillerFeat(actor,SILO_CROP)||actor.level<6)return 'Silo Crop is not acquired';
 if(!chosen.length||chosen.some(x=>!x||!inCrop(actor,x))||chosen[0]===chosen[1])return 'Choose one or two of your crop within 60 feet';
 return createDiversionBinding.admit(state,c,g);
}};
export function siloCropRequest(id:string,actorId:string,cropIds:readonly string[],observerIds:readonly string[]):ActionRequest{
 return {id,actorId,actionId:SILO_CROP,targetIds:[...observerIds],choices:{observerRecipientId:cropIds[0],...(cropIds[1]===undefined?{}:{observerAlsoId:cropIds[1]})}};
}

/** A paid magical illusion can supply the visual Create a Diversion child. */
export function visualDiversionBinding(bonus:number,rangeFt:number,onDegree?:DefenseBinding['onDegree']):DefenseBinding{
 const id='activity:visual-diversion',policy={...diversionPolicy,auditory:false,skillCircumstanceBonus:bonus};
 return {...(onDegree?{onDegree}:{}),definition:{...createDiversionDefinition,id,traits:{action:['mental','visual'].map(id=>({id}))},costs:[],effects:[defenseEffect(id,policy)]},admit:(state,c,g)=>{
   const actor=state.find(a=>a.id===c.actorId);
   if(!actor||g.turnOwnerId!==actor.id)return 'Diversion requires your own turn';
   if(c.targetIds.some(id=>{const target=state.find(a=>a.id===id);return !target||target.side===actor.side||target.defeated||hasCondition(target,'Blinded')||hasCondition(target,'Unconscious')||creatureDistanceFt(actor,target)>rangeFt||checkCreatureLine(actor,target,g.tileMap).blocked;}))return 'Choose opponents able to see the illusion';
 }};
}
