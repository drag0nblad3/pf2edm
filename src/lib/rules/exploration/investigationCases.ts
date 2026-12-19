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
/** The character can Pursue a Lead (investigator On the Case or archetype). */
export function sheetPursuesLeads(a:CharacterSheet):boolean{return owns(a);}
function cases(daily:DailyResources|undefined){
 const c=daily?.investigationCases??{active:[],dismissedToday:[]};
 if(!Array.isArray(c.active)||!Array.isArray(c.dismissedToday)||c.active.length>2||!c.active.every(validTopic)||!c.dismissedToday.every(validTopic)||new Set([...c.active,...c.dismissedToday]).size!==c.active.length+c.dismissedToday.length)return;
 if(c.solidLead!==undefined&&!validTopic(c.solidLead)||c.solidLeadDesignated!==undefined&&typeof c.solidLeadDesignated!=='boolean')return;
 return c;
}
const SOLID_LEAD='feats:WZWSaAwuDgne7Z0c';
/** Solid Lead (PC2 investigator 2). */
export function ownsSolidLead(a:CharacterSheet):boolean{
 return owns(a)&&a.className==='Investigator'&&a.level>=2&&a.feats.some(f=>f.name.trim().toLowerCase()==='solid lead'&&f.category==='Class'&&f.level>=2&&f.level<=a.level&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===SOLID_LEAD));
}
/** Once per day, when a new lead replaces one, that lead may become the solid lead. */
export function solidLeadDesignationAvailable(a:CharacterSheet):boolean{
 const c=cases(a.daily);
 return !!c&&ownsSolidLead(a)&&!c.solidLead&&!c.solidLeadDesignated;
}
/** Leads the player must pick from when Pursuing a new lead with both slots full. */
export function investigationReplacementChoices(a:CharacterSheet):readonly string[]{
 const c=cases(a.daily);
 return c&&c.active.length===2?c.active:[];
}
/** Single action (concentrate): switch back to the solid lead. Ending one
 * current lead is required when both slots are full; the player names it. */
export function planReturnToSolidLead(a:CharacterSheet,drop?:string):DailyResources|undefined{
 const c=cases(a.daily);
 if(!c||!ownsSolidLead(a)||!canParticipate(a)||!c.solidLead||c.active.includes(c.solidLead))return;
 if(c.active.length===2&&(!drop||!c.active.includes(drop)))return;
 const ended=c.active.length===2?drop:undefined;
 return {...a.daily!,investigationCases:{...c,active:[...c.active.filter(id=>id!==ended),c.solidLead],dismissedToday:[...c.dismissedToday.filter(id=>id!==c.solidLead),...(ended?[ended]:[])]}};
}
/** Remove the solid lead (offered at daily preparations); a new one can then be designated. */
export function removeSolidLead(a:CharacterSheet):DailyResources|undefined{
 const c=cases(a.daily);
 if(!c?.solidLead)return;
 const {solidLead:_removed,...rest}=c;
 return {...a.daily!,investigationCases:rest};
}
export function authoredInvestigationModifiers(actor:CharacterSheet,topic:string|undefined,skill?:SkillKey):NumericModifier[]{
 // Authored topic IDs establish relevance; Thievery uses the acquired feat's specific permission.
 if(skill==='thievery'&&!ownsInvestigationFeat({...actor,side:'pc'},'underworld'))return [];
 return owns(actor)&&validTopic(topic)&&cases(actor.daily)?.active.includes(topic)?[{source:PURSUE,type:'circumstance',value:actor.className==='Investigator'&&actor.level>=9?2:1}]:[];
}
export function authoredInvestigationRecallAdjustments(actor:CharacterSheet,context:TopicContext){
 return investigationRecallDegreeAdjustments({...actor,side:'pc'},context.checkAction?.startsWith('recall-knowledge-')===true&&authoredInvestigationModifiers(actor,context.investigationTopicId).length>0);
}
/** Explicit authored questions/clues only. With both slots full, the player
 * names the lead to give up (choice.replace); without it nothing happens.
 * choice.solid designates that lead as the Solid Lead. */
export function planAuthoredInvestigation(actor:CharacterSheet,context:TopicContext,now:number,minutes:number,conversation=false,choice?:{replace?:string;solid?:boolean}){
 const topic=context.investigationTopicId,prior=cases(actor.daily);
 if(!owns(actor)||!canParticipate(actor)||context.opensInvestigation!==true||!validTopic(topic)||!prior||prior.active.includes(topic)||prior.dismissedToday.includes(topic)||!Number.isSafeInteger(now)||now<0||!Number.isFinite(minutes)||minutes<0)return;
 const combined=conversation&&actor.className==='Investigator'&&actor.subclass==='Interrogation'&&ownsActionSource(actor,INTERROGATION)&&!isDniFeat('Interrogation Methodology',INTERROGATION)&&['make-impression','make-impression-noble','make-impression-negotiation'].includes(context.checkAction??'');
 const start=combined?now:now+Math.round(minutes*60);
 if(!absoluteActionReady(actor.daily,PURSUE,start,600))return;
 const replaced=prior.active.length===2?prior.active.find(id=>id===choice?.replace):undefined;
 if(prior.active.length===2&&!replaced)return;
 const solid=!!replaced&&choice?.solid===true&&solidLeadDesignationAvailable(actor);
 const daily:DailyResources={...spendAbsoluteAction(actor.daily,PURSUE,start,600),investigationCases:{...prior,active:[...prior.active.filter(id=>id!==replaced),topic],dismissedToday:[...prior.dismissedToday,...(replaced?[replaced]:[])],...(solid?{solidLead:replaced,solidLeadDesignated:true}:{})}};
 return {daily,extraMinutes:combined?0:1,replaced,solid,cooldownKey:PURSUE,readyAt:start+600};
}
