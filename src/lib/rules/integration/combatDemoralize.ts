import {ownsEerieEnvirons} from './rangerTerrain';
import {spendCheckMisfortune} from '../combat/attackMisfortune';
import {ownedSkillDegree} from '../imports/ownedCheckRules';
import {shareCreatureLanguage} from '../combat/creatureContextClassFeats';
import type {Combatant,GridTile} from '../../../types/pf2e';
import {resolveCombatSkillCheck,resolveWillDefenseDC} from '../combat/statistics';
import {enemyUnlistedSkillBase} from '../combat/actorAttributes';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {hasCondition,unseenStateFor} from '../combat/conditionState';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {resolveCheck,checkedDie,type DieRoller} from '../resolution/checks';
import {explicitEffectTraitImmunities,explicitConditionImmunity} from './creatureImmunity';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {canDemoralizeWhileRaging,demoralizeHasIntimidatingGlare,hasRagingIntimidation} from '../../playerRules';
import {temporaryMutagenRolledDegree} from './temporaryMutagenSkills';
import {threatDisplay} from './familiarSupport';
import {applyAntagonize} from './antagonize';

/** Shared ordinary Demoralize mechanics. A parent action or initiative
 * trigger supplies its own acquisition and cost; no class/enemy-specific
 * check, language penalty, Frightened calculation or target-use ledger. */
/** A vocal variant retains auditory restrictions even if the actor knows Intimidating Glare. */
export interface DemoralizePolicy { readonly audible?:true; readonly ignoreLanguage?:true }
export const demoralizeTraits=(actor:Combatant,policy:DemoralizePolicy={})=>['concentrate','emotion','fear','mental',!policy.audible&&demoralizeHasIntimidatingGlare(actor)?'visual':'auditory',...(hasCondition(actor,'Raging')&&hasRagingIntimidation(actor)?['rage']:[])];
export function ordinaryDemoralizeEligible(actor:Combatant,target:Combatant,loses:readonly string[]=[],policy:DemoralizePolicy={}){
 const glare=!policy.audible&&demoralizeHasIntimidatingGlare(actor),traits=demoralizeTraits(actor,policy).filter(t=>!loses.includes(t));
 return actor.id!==target.id&&(actor.side==='enemy')!==(target.side==='enemy')&&!actor.defeated&&!target.defeated&&
  actor.currentHp>0&&target.currentHp>0&&(Number.isFinite(actor.skills?.intimidation)||(actor.skills!==undefined&&enemyUnlistedSkillBase(actor,'intimidation')!==undefined))&&Number.isFinite(target.saves?.will)&&
  !actor.demoralizedTargetIds?.includes(target.id)&&canDemoralizeWhileRaging(actor)&&
  !combatActionRestrictions(actor,{id:'demoralize',traits}).length&&
  !actionDisruption(projectCombatConditions(actor),{id:'demoralize',traits})&&
  !explicitEffectTraitImmunities(target,traits,'limited',actor).length&&
  !target.immunities?.some(i=>[glare?'visual':'auditory'].includes(i.toLowerCase()))&&
  !hasCondition(target,glare?'Blinded':'Deafened');
}
export function ordinaryDemoralizeTarget(actor:Combatant,target:Combatant|undefined,tiles:Map<string,GridTile>,rangeFt=30,loses:readonly string[]=[],policy:DemoralizePolicy={}){
 return !!target&&ordinaryDemoralizeEligible(actor,target,loses,policy)&&unseenStateFor(target,actor)!=='undetected'&&
  creatureDistanceFt(actor,target)<=rangeFt&&!checkCreatureLine(actor,target,tiles,rangeFt).blocked;
}
/** The -4 for a target that does not understand the actor, or 0 where something gets past it. */
export function demoralizeLanguagePenalty(state:readonly Combatant[],actor:Combatant,target:Combatant,policy:DemoralizePolicy={}):0|-4{
 return policy.ignoreLanguage||ownsEerieEnvirons(actor)&&unseenStateFor(actor,target)==='hidden'||(!policy.audible&&demoralizeHasIntimidatingGlare(actor))||shareCreatureLanguage(actor,target)||threatDisplay(state,actor,target)?0:-4;
}
export function resolveDemoralizeCheck(state:readonly Combatant[],actor:Combatant,target:Combatant,roll:DieRoller,circumstanceBonus=0,policy:DemoralizePolicy={}){
 const languagePenalty=demoralizeLanguagePenalty(state,actor,target,policy);
 const check=resolveCheck({baseModifier:resolveCombatSkillCheck(actor,'intimidation',[{source:'No shared language',type:'circumstance',value:languagePenalty},...(circumstanceBonus?[{source:'Demoralize bonus',type:'circumstance' as const,value:circumstanceBonus}]:[])],'rolled-skill','demoralize',{traits:target.traits}).total,dc:resolveWillDefenseDC(target,'demoralize')},roll);
 return {...check,degree:ownedSkillDegree(actor,'intimidation','demoralize',check.degree,temporaryMutagenRolledDegree(actor.conditions,'intimidation','demoralize',check.degree),target)};
}
export function settleDemoralize(state:readonly Combatant[],actorId:string,targetId:string,natural:number,applicationId:string,circumstanceBonus=0,policy:DemoralizePolicy={}){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!actor||!target||!ordinaryDemoralizeEligible(actor,target,[],policy))throw Error('Invalid Demoralize receipt');
 const check=resolveDemoralizeCheck(state,actor,target,()=>checkedDie(()=>natural,20),circumstanceBonus,policy);
 const value=check.degree==='criticalSuccess'?2:check.degree==='success'?1:0;
 const next=state.map(c=>c.id===actor.id?spendCheckMisfortune({...c,demoralizedTargetIds:[...new Set([...(c.demoralizedTargetIds??[]),target.id])]}):c);
 const condition={name:'Frightened' as const,value};
 return {check,state:value&&!explicitConditionImmunity(target,condition)?applyAntagonize(settleCombatConditionGrants(next,target.id,[condition],{sourceId:actor.id,applicationId}),actor.id,target.id):next};
}
