import {isThaumaturge} from './thaumaturge';
import {ownedCriticalSpecialization} from '../imports/ownedStrikeRules';
import {publishedMonsterCriticalDC} from './publishedWeaponSpecialization';
import {brawlingFocusCritical} from '../combat/monkFeatRules';
import {ownsPeerless} from '../imports/exemplarEpithet';
import { blessedArmamentCritical } from '../progression/champion';
import {classCriticalEligibility} from './classCriticalPredicates';
import {archetypeWeaponCritical} from '../imports/archetypeWeaponRules';
import {fixedAncestryWeaponCritical} from '../../ancestryWeaponFamiliarity';
import {ancestryStrikeSuppressesSpecialization} from '../../ancestryRangedStrikes';
import {footprintWidth} from '../combat/gridGeometry';
import type { Combatant, ConditionInstance, GridTile, WeaponAttack, DamageComponent } from '../../../types/pf2e';
import { getEffectiveSave,hasCondition } from '../../combatEngine';
import { getCritSpecDescription } from '../../pf2eCompendium';
import { weaponPotency } from '../../playerRules';
import { evaluateCheckDegree,checkedDie,type DieRoller } from '../resolution/checks';

export function criticalSpecializationActive(actor:Combatant,weapon:WeaponAttack,target?:Combatant,offGuard?:boolean){
 if(ancestryStrikeSuppressesSpecialization(actor,weapon))return false;
 if(publishedMonsterCriticalDC(actor,weapon)!==undefined)return true;
 // Thaumaturgic weapon expertise: the weapon implement's critical specialization.
 if(isThaumaturge(actor)&&actor.level>=5&&actor.thaumaturgeImplement==='weapon'&&actor.thaumaturgeImplementWeaponId===weapon.id&&grantedCriticalSpecializationSupported(actor,weapon))return true;
 if(brawlingFocusCritical(actor,weapon)||blessedArmamentCritical(actor,weapon.id)||ownsPeerless(actor)||archetypeWeaponCritical(actor,weapon)||ownedCriticalSpecialization(actor,weapon,offGuard)||fixedAncestryWeaponCritical(actor,weapon))return true;
 if(actor.criticalSpecializationFromClass)return classCriticalEligibility(actor,weapon,target,offGuard)===true;
 // Old saves lack the acquisition projection; preserve their historical behavior.
 return !!actor.hasCritSpecialization&&(actor.className?.trim().toLowerCase()!=='barbarian'||(hasCondition(actor,'Raging')&&!weapon.isRanged));
}
/** Bow and crossbow: a missile pins whoever stands beside a wall until an Interact and a DC 10 Athletics check pull it free. */
export const PINNED='pinned-missile:';
export function pinnedToSurface(target:Combatant,tiles:ReadonlyMap<string,GridTile>,sourceId:string):ConditionInstance|undefined{
 if(target.traits?.some(t=>['incorporeal','ooze','liquid','swarm'].includes(t.trim().toLowerCase())))return;
 const width=footprintWidth(target);
 for(let y=target.y-1;y<=target.y+width;y++)for(let x=target.x-1;x<=target.x+width;x++)
  if(tiles.get(x+','+y)?.terrain==='wall')return {name:'Immobilized',interactRecovery:'self-athletics',spellDC:10,sourceId,applicationId:PINNED+sourceId};
}
/** Push and axe effects settle as Strike follow-ups (criticalSpecializationFollowups.ts). Unknown group is not a grant of a made-up effect. */
export function criticalSpecializationSupported(actor:Combatant,weapon:WeaponAttack,target?:Combatant,offGuard?:boolean){
 if(ancestryStrikeSuppressesSpecialization(actor,weapon))return true;
 // Unknown context cannot certify an atomic Strike as fully automated.
 if(actor.criticalSpecializationFromClass&&!brawlingFocusCritical(actor,weapon)&&!ownsPeerless(actor)&&!blessedArmamentCritical(actor,weapon.id)&&!archetypeWeaponCritical(actor,weapon)&&!ownedCriticalSpecialization(actor,weapon,offGuard)&&!fixedAncestryWeaponCritical(actor,weapon)&&classCriticalEligibility(actor,weapon,target,offGuard)===undefined)return false;
 if(!criticalSpecializationActive(actor,weapon,target,offGuard))return true;
 const spec=getCritSpecDescription(weapon.group);
 return !!spec.label&&(!spec.saveType||Number.isSafeInteger(publishedMonsterCriticalDC(actor,weapon)??actor.classDC));
}
/** A source that adds the weapon's critical specialization regardless of the
 * actor's own access (Hand of the Apprentice) still needs a supported effect. */
export function grantedCriticalSpecializationSupported(actor:Pick<Combatant,'classDC'>,weapon:Pick<WeaponAttack,'group'>){
 const spec=getCritSpecDescription(weapon.group);
 // Pushes and the axe splash are settled by the granting source's own leaves.
 return !!spec.label&&(!spec.saveType||Number.isSafeInteger(actor.classDC));
}
export function planCriticalSpecialization(actor:Combatant,target:Combatant,weapon:WeaponAttack,roll:DieRoller,offGuard?:boolean,granted=false,tiles?:ReadonlyMap<string,GridTile>){
 const conditions:ConditionInstance[]=[],persistent:DamageComponent[]=[];
 if(!granted&&!criticalSpecializationActive(actor,weapon,target,offGuard))return {conditions,persistent,extraDamage:0};
 if(granted?!grantedCriticalSpecializationSupported(actor,weapon):!criticalSpecializationSupported(actor,weapon,target,offGuard))throw Error('Critical specialization requires unsupported choice or class DC');
 const spec=getCritSpecDescription(weapon.group);
 let save:{type:'fortitude'|'reflex';natural:number;total:number;dc:number;degree:ReturnType<typeof evaluateCheckDegree>}|undefined;
 if(spec.saveType){
   const natural=checkedDie(roll,20),total=natural+getEffectiveSave(target,spec.saveType),dc=(publishedMonsterCriticalDC(actor,weapon)??actor.classDC)!;
   save={type:spec.saveType,natural,total,dc,degree:evaluateCheckDegree(natural,total,dc)};
 }
 if(spec.needsAdjacentSurface){const pin=tiles&&pinnedToSurface(target,tiles,actor.id);if(pin)conditions.push(pin);}
 else if(spec.condition&&(!save||save.degree==='failure'||save.degree==='criticalFailure')){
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

/** Source-independent finite displacement choices shared by ordinary Strikes
 * and compiled weapon-damage effects. Geometry still owns legal settlement. */
export function criticalDisplacementOptions(group:WeaponAttack['group']):{key:string;label:string;value:{pushFt:number}|{direction:number[]}}[]{
 if(group==='club')return [0,5,10].map(feet=>({key:String(feet),label:feet===0?'Do not push':'Push '+feet+' feet',value:{pushFt:feet}}));
 if(group==='polearm')return [[0,-1,'North'],[1,-1,'Northeast'],[1,0,'East'],[1,1,'Southeast'],[0,1,'South'],[-1,1,'Southwest'],[-1,0,'West'],[-1,-1,'Northwest']].map(([x,y,label])=>({key:String(x)+','+String(y),label:'Move 5 feet '+label,value:{direction:[Number(x),Number(y)]}}));
 return [];
}
