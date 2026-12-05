import { blessedArmamentCritical } from '../progression/champion';
import type { Combatant, ConditionInstance, WeaponAttack, DamageComponent } from '../../../types/pf2e';
import { getEffectiveSave,hasCondition } from '../../combatEngine';
import { getCritSpecDescription } from '../../pf2eCompendium';
import { weaponPotency } from '../../playerRules';
import { evaluateCheckDegree,checkedDie,type DieRoller } from '../resolution/checks';

export function criticalSpecializationActive(actor:Combatant,weapon:WeaponAttack){
 return blessedArmamentCritical(actor,weapon.id)||!!actor.hasCritSpecialization&&(!/barbarian/i.test(actor.className??'')||(hasCondition(actor,'Raging')&&!weapon.isRanged));
}
/** Choice-dependent displacement, secondary targets and pinning are not
 * automated here. Unknown group is not a grant of a made-up effect. */
export function criticalSpecializationSupported(actor:Combatant,weapon:WeaponAttack){
 if(!criticalSpecializationActive(actor,weapon))return true;
 const spec=getCritSpecDescription(weapon.group);
 return !!spec.label&&!spec.pushFt&&!spec.splashToAdjacent&&!spec.needsAdjacentSurface&&(!spec.saveType||Number.isSafeInteger(actor.classDC));
}
export function planCriticalSpecialization(actor:Combatant,target:Combatant,weapon:WeaponAttack,roll:DieRoller){
 const conditions:ConditionInstance[]=[],persistent:DamageComponent[]=[];
 if(!criticalSpecializationActive(actor,weapon))return {conditions,persistent,extraDamage:0};
 if(!criticalSpecializationSupported(actor,weapon))throw Error('Critical specialization requires unsupported choice or class DC');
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
