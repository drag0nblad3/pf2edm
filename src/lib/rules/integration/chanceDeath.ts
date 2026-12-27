import type {CharacterSheet,Combatant,DailyResources,DegreeOfSuccess} from '../../../types/pf2e';
import {evaluateCheckDegree,type DieRoller} from '../resolution/checks';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {settleDyingRecovery} from './dyingState';

/** Chance Death (duskwalker, once a day): a recovery check that would kill you is rolled again,
 * and the new result stands. Nothing is worse than dying, so it is used without asking.
 * Your reaction comes back at the start of the turn that calls for the check. */
export const CHANCE_DEATH='feats:uiNRrdnJe0GOzy6Q';
type Owner=Parameters<typeof ownsPublishedFeat>[0]&{daily?:DailyResources};
const ready=(owner:Owner,daily=owner.daily)=>ownsPublishedFeat(owner,CHANCE_DEATH,['Ancestry'])&&!daily?.classFeatureDailyUses?.includes(CHANCE_DEATH);
const spend=(daily:DailyResources|undefined):DailyResources=>({...daily,classFeatureDailyUses:[...daily?.classFeatureDailyUses??[],CHANCE_DEATH]});
export interface RecoveryRoll {natural:number;degree:DegreeOfSuccess;/** The fatal d20 that Chance Death replaced. */fatal?:number}
/** One recovery check in combat, with everything that may change its result. */
export function rollDyingRecovery(actor:Combatant,dc:number,roll:DieRoller,regenerating=false):ReturnType<typeof settleDyingRecovery>&RecoveryRoll{
 const attempt=(a:Combatant)=>{const natural=roll(20),degree=evaluateCheckDegree(natural,natural,dc);return {natural,degree,...settleDyingRecovery(a,degree,regenerating)};};
 const first=attempt(actor);
 return first.actor.defeated&&ready(actor)?{...attempt({...actor,reactionAvailable:false,daily:spend(actor.daily)}),fatal:first.natural}:first;
}
/** The same between fights: undefined when it cannot help. */
export function sheetChanceDeath(pc:CharacterSheet,daily:DailyResources|undefined):DailyResources|undefined{
 return ready({...pc,side:'pc',playerAncestry:pc.ancestry,playerHeritage:pc.heritage} as unknown as Owner,daily)?spend(daily):undefined;
}
export const recoveryRollText=(r:RecoveryRoll)=>r.fatal===undefined?'':'Chance Death rerolled a fatal '+r.fatal+'. ';
