import {brawlingFocusCritical} from '../combat/monkFeatRules';
import {ownsPeerless} from '../imports/exemplarEpithet';
import { blessedArmamentCritical } from '../progression/champion';
import {classCriticalEligibility} from './classCriticalPredicates';
import {archetypeWeaponCritical} from '../imports/archetypeWeaponRules';
import {fixedAncestryWeaponCritical} from '../../ancestryWeaponFamiliarity';
import {ancestryStrikeSuppressesSpecialization} from '../../ancestryRangedStrikes';
import type { Combatant, ConditionInstance, WeaponAttack, DamageComponent } from '../../../types/pf2e';
import { getEffectiveSave,hasCondition } from '../../combatEngine';
import { getCritSpecDescription } from '../../pf2eCompendium';
import { weaponPotency } from '../../playerRules';
import { evaluateCheckDegree,checkedDie,type DieRoller } from '../resolution/checks';

export function criticalSpecializationActive(actor:Combatant,weapon:WeaponAttack,target?:Combatant,offGuard?:boolean){
 if(ancestryStrikeSuppressesSpecialization(actor,weapon))return false;
 if(brawlingFocusCritical(actor,weapon)||blessedArmamentCritical(actor,weapon.id)||ownsPeerless(actor)||archetypeWeaponCritical(actor,weapon)||fixedAncestryWeaponCritical(actor,weapon))return true;
 if(actor.criticalSpecializationFromClass)return classCriticalEligibility(actor,weapon,target,offGuard)===true;
 // Old saves lack the acquisition projection; preserve their historical behavior.
 return !!actor.hasCritSpecialization&&(actor.className?.trim().toLowerCase()!=='barbarian'||(hasCondition(actor,'Raging')&&!weapon.isRanged));
}
/** Push and axe effects settle as Strike follow-ups (criticalSpecializationFollowups.ts);
 * pinning to a surface is not automated. Unknown group is not a grant of a made-up effect. */
export function criticalSpecializationSupported(actor:Combatant,weapon:WeaponAttack,target?:Combatant,offGuard?:boolean){
 if(ancestryStrikeSuppressesSpecialization(actor,weapon))return true;
 // Unknown context cannot certify an atomic Strike as fully automated.
 if(actor.criticalSpecializationFromClass&&!brawlingFocusCritical(actor,weapon)&&!ownsPeerless(actor)&&!blessedArmamentCritical(actor,weapon.id)&&!archetypeWeaponCritical(actor,weapon)&&!fixedAncestryWeaponCritical(actor,weapon)&&classCriticalEligibility(actor,weapon,target,offGuard)===undefined)return false;
 if(!criticalSpecializationActive(actor,weapon,target,offGuard))return true;
 const spec=getCritSpecDescription(weapon.group);
 return !!spec.label&&!spec.needsAdjacentSurface&&(!spec.saveType||Number.isSafeInteger(actor.classDC));
}
/** A source that adds the weapon's critical specialization regardless of the
 * actor's own access (Hand of the Apprentice) still needs a supported effect. */
export function grantedCriticalSpecializationSupported(actor:Pick<Combatant,'classDC'>,weapon:Pick<WeaponAttack,'group'>){
 const spec=getCritSpecDescription(weapon.group);
 // A push is never planned here; the granting source settles it as its own movement.
 return !!spec.label&&!spec.splashToAdjacent&&!spec.needsAdjacentSurface&&(!spec.saveType||Number.isSafeInteger(actor.classDC));
}
export function planCriticalSpecialization(actor:Combatant,target:Combatant,weapon:WeaponAttack,roll:DieRoller,offGuard?:boolean,granted=false){
 const conditions:ConditionInstance[]=[],persistent:DamageComponent[]=[];
 if(!granted&&!criticalSpecializationActive(actor,weapon,target,offGuard))return {conditions,persistent,extraDamage:0};
 if(granted?!grantedCriticalSpecializationSupported(actor,weapon):!criticalSpecializationSupported(actor,weapon,target,offGuard))throw Error('Critical specialization requires unsupported choice or class DC');
 const spec=getCritSpecDescription(weapon.group);
 let save:{type:'fortitude'|'reflex';natural:number;total:number;dc:number;degree:ReturnType<typeof evaluateCheckDegree>}|undefined;
 if(spec.saveType){
   const natural=checkedDie(roll,20),total=natural+getEffectiveSave(target,spec.saveType),dc=actor.classDC!;
   save={type:spec.saveType,natural,total,dc,degree:evaluateCheckDegree(natural,total,dc)};
 }
 if(spec.condition&&(!save||save.degree==='failure'||save.degree==='criticalFailure')){
   const duration=spec.until==='startOfYourNextTurn'?{durationRounds:1,expiresOnId:actor.id,expiresAt:'start' as const}:
     spec.until==='endOfYourNextTurn'?{durationRounds:2,expiresOnId:actor.id,expiresAt:'end' as const}:{};
   conditions.push({name:spec.condition,sourceId:actor.id,...(spec.conditionValue===undefined?{}:{value:spec.conditionValue}),...duration});
 }
 if(spec.bleedDice){
   const potency=weaponPotency(weapon);
   persistent.push({type:'bleed',formula:spec.bleedDice+(potency>0?'+'+potency:''),category:'persistent'});
 }
 return {conditions,persistent,extraDamage:(spec.extraDamagePerDie??0)*weapon.damageDice,save,label:spec.label};
}
