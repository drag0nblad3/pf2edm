import type {CharacterSheet,DailyResources,DegreeOfSuccess,SkillKey} from '../../../types/pf2e';
import {absoluteActionReady,spendAbsoluteAction} from '../integration/timedActionCooldown';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {ownsLowLevelSource} from './lowLevelSkillFeats';

/** Courteous Comeback (human 1): a free action that rerolls a critically
 * failed Diplomacy check, once a month in each settlement. The second result
 * can never be worse, so nobody is asked. */
export const COURTEOUS_COMEBACK='feats:DwnnmTNOvpLbp7jJ';
const MONTH=30*86400;
/** Where a session check happens, and when. */
export interface CheckPlace {settlement:string;nowSeconds:number}
const key=(settlement:string)=>MONTHLY_USE+COURTEOUS_COMEBACK+':'+settlement;
/** Cooldowns under this prefix outlast a night's rest (dailyResources.ts). */
export const MONTHLY_USE='month:';
export const checkPlace=(settlement:string|undefined,nowSeconds:number|undefined):CheckPlace|undefined=>
 settlement!==undefined&&nowSeconds!==undefined?{settlement,nowSeconds}:undefined;
export const comebackReady=(actor:CharacterSheet,skill:SkillKey|undefined,degree:DegreeOfSuccess,place:CheckPlace|undefined):place is CheckPlace=>
 !!place&&skill==='diplomacy'&&degree==='criticalFailure'&&ownsLowLevelSource(actor,COURTEOUS_COMEBACK,1,'Ancestry')&&
 matchesAncestryFeat(['human'],actor.ancestry,actor.heritage)&&absoluteActionReady(actor.daily,key(place.settlement),place.nowSeconds,MONTH);
export const spendComeback=(daily:DailyResources|undefined,place:CheckPlace):DailyResources=>spendAbsoluteAction(daily,key(place.settlement),place.nowSeconds,MONTH);
