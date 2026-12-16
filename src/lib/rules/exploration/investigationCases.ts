import {ownsInvestigationFeat,investigationRecallDegreeAdjustments} from '../integration/investigatorFeatContributions';
import type {CharacterSheet,DailyResources,ExplorationHotspot,SkillKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {ownsActionSource} from './authoredSkillActions';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {isDniFeat} from '../../compendium/contentDni';
import {canParticipate} from '../../campaigns/challengeChecks';
import {absoluteActionReady,spendAbsoluteAction} from '../integration/timedActionCooldown';
const ON_CASE='class-features:6FasgIXUJ1X8ekRn',PURSUE='actions:xTK2zsWFyxSJvYbX',INTERROGATION='class-features:UIHUNNYZyQ3p4Vmo';
type TopicContext=Pick<ExplorationHotspot,'investigationTopicId'|'opensInvestigation'|'checkAction'>;
const validTopic=(id:unknown):id is string=>typeof id==='string'&&id.trim()===id&&id.length>0&&id.length<=160;
function owns(a:CharacterSheet){return !isDniFeat('On the Case',ON_CASE)&&!isDniFeat('Pursue a Lead',PURSUE)&&(a.className==='Investigator'&&ownsActionSource(a,ON_CASE)||!!ownedArchetypeGrant({...a,side:'pc'},'investigator'));}
function cases(daily:DailyResources|undefined){
 const c=daily?.investigationCases??{active:[],dismissedToday:[]};
 if(!Array.isArray(c.active)||!Array.isArray(c.dismissedToday)||c.active.length>2||!c.active.every(validTopic)||!c.dismissedToday.every(validTopic)||new Set([...c.active,...c.dismissedToday]).size!==c.active.length+c.dismissedToday.length)return;
 return c;
}
export function authoredInvestigationModifiers(actor:CharacterSheet,topic:string|undefined,skill?:SkillKey):NumericModifier[]{
 // Authored topic IDs establish relevance; Thievery uses the acquired feat's specific permission.
 if(skill==='thievery'&&!ownsInvestigationFeat({...actor,side:'pc'},'underworld'))return [];
 return owns(actor)&&validTopic(topic)&&cases(actor.daily)?.active.includes(topic)?[{source:PURSUE,type:'circumstance',value:actor.className==='Investigator'&&actor.level>=9?2:1}]:[];
}
export function authoredInvestigationRecallAdjustments(actor:CharacterSheet,context:TopicContext){
 return investigationRecallDegreeAdjustments({...actor,side:'pc'},context.checkAction?.startsWith('recall-knowledge-')===true&&authoredInvestigationModifiers(actor,context.investigationTopicId).length>0);
}
/** Explicit authored questions/clues only. Automatic replacement of the
 * oldest active topic is the provisional UI policy when both slots are full.
 * Combat's separate automatic enemy rule is unchanged. */
export function planAuthoredInvestigation(actor:CharacterSheet,context:TopicContext,now:number,minutes:number,conversation=false){
 const topic=context.investigationTopicId,prior=cases(actor.daily);
 if(!owns(actor)||!canParticipate(actor)||context.opensInvestigation!==true||!validTopic(topic)||!prior||prior.active.includes(topic)||prior.dismissedToday.includes(topic)||!Number.isSafeInteger(now)||now<0||!Number.isFinite(minutes)||minutes<0)return;
 const combined=conversation&&actor.className==='Investigator'&&actor.subclass==='Interrogation'&&ownsActionSource(actor,INTERROGATION)&&!isDniFeat('Interrogation Methodology',INTERROGATION)&&['make-impression','make-impression-noble','make-impression-negotiation'].includes(context.checkAction??'');
 const start=combined?now:now+Math.round(minutes*60);
 if(!absoluteActionReady(actor.daily,PURSUE,start,600))return;
 const replaced=prior.active.length===2?prior.active[0]:undefined;
 const daily:DailyResources={...spendAbsoluteAction(actor.daily,PURSUE,start,600),investigationCases:{active:[...prior.active.filter(id=>id!==replaced),topic],dismissedToday:[...prior.dismissedToday,...(replaced?[replaced]:[])]}};
 return {daily,extraMinutes:combined?0:1,replaced,cooldownKey:PURSUE,readyAt:start+600};
}
