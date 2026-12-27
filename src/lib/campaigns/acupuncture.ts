import type {CharacterSheet,DegreeOfSuccess} from '../../types/pf2e';
import {ownsLowLevelSource} from '../rules/exploration/lowLevelSkillFeats';
import {evaluateCheckDegree} from '../rules/resolution/checks';
import type {NumericModifier} from '../rules/resolution/modifiers';
import {ownedToolkit,toolkitCheckModifier} from '../equipmentToolkits';
import {getLevelDC} from '../pf2eRules';

/** Acupuncturist (skill 1): a day of downtime improves an ally's qi. The bonus
 * waits on the ally's own downtime record for their next skill check there. */
export const ACUPUNCTURIST='feats:SC95hfEEHQs7E9cG';
const WEEK=7;
const VALUE:Readonly<Record<DegreeOfSuccess,number>>={criticalSuccess:2,success:1,failure:0,criticalFailure:-1};
type Usage=NonNullable<CharacterSheet['downtimeUsage']>;
export const ownsAcupuncturist=(pc:CharacterSheet)=>ownsLowLevelSource(pc,ACUPUNCTURIST,1,'Skill')&&!!ownedToolkit([pc],'healing');
const live=(usage:Usage|undefined,sessionNumber:number,day:number)=>usage?.sessionNumber===sessionNumber&&usage.qi!==undefined&&day<usage.qi.untilDay?usage.qi:undefined;
/** Studied within the last week, whatever came of it. */
export const acupunctureImmune=(ally:CharacterSheet,sessionNumber:number,day:number)=>!!live(ally.downtimeUsage,sessionNumber,day);
export function acupunctureModifiers(pc:CharacterSheet):NumericModifier[]{
 const usage=pc.downtimeUsage,qi=usage&&live(usage,usage.sessionNumber,usage.days);
 return qi?.value?[{source:ACUPUNCTURIST,type:'circumstance',value:qi.value}]:[];
}
export function studyAlly(actor:CharacterSheet,ally:CharacterSheet,sessionNumber:number,day:number,allyDays:number,natural:number){
 const total=natural+toolkitCheckModifier(actor,'medicine',ownedToolkit([actor],'healing')),dc=getLevelDC(ally.level),degree=evaluateCheckDegree(natural,total,dc);
 const usage:Usage={sessionNumber,days:allyDays,qi:{value:VALUE[degree],untilDay:Math.max(day,allyDays)+WEEK}};
 return {usage,total,dc,degree};
}
/** The days a character has now spent. A bonus is good for one skill check; a penalty stays for the week. */
export function spendDowntime(pc:CharacterSheet,sessionNumber:number,days:number,checked:boolean):Usage{
 const qi=pc.downtimeUsage?.sessionNumber===sessionNumber?pc.downtimeUsage.qi:undefined;
 return {sessionNumber,days,...(qi?{qi:checked&&qi.value>0?{...qi,value:0}:qi}:{})};
}
