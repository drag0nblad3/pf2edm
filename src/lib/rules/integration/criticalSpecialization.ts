import type { Combatant, ConditionInstance, WeaponAttack, DamageComponent, GridTile } from '../../../types/pf2e';
import { getEffectiveSave,hasCondition,getEffectiveAC,getPf2eDistanceFt3D } from '../../combatEngine';
import { getCritSpecDescription } from '../../pf2eCompendium';
import { weaponPotency } from '../../playerRules';
import { evaluateCheckDegree,checkedDie,type DieRoller } from '../resolution/checks';

export function criticalSpecializationActive(actor:Combatant,weapon:WeaponAttack){
 return !!actor.hasCritSpecialization&&(!/barbarian/i.test(actor.className??'')||(hasCondition(actor,'Raging')&&!weapon.isRanged));
}
/** Choice-dependent displacement, secondary targets and pinning are not
 * automated here. Unknown group is not a grant of a made-up effect. */
export function criticalSpecializationSupported(actor:Combatant,weapon:WeaponAttack){
 if(!criticalSpecializationActive(actor,weapon))return true;
 const spec=getCritSpecDescription(weapon.group);
 return !!spec.label&&!spec.pushFt&&!spec.splashToAdjacent&&!spec.needsAdjacentSurface&&(!spec.saveType||Number.isSafeInteger(actor.classDC));
}
function specializationDuration(spec:ReturnType<typeof getCritSpecDescription>,actorId:string){
 return spec.until==='startOfYourNextTurn'?{durationRounds:1,expiresOnId:actorId,expiresAt:'start' as const}:
     spec.until==='endOfYourNextTurn'?{durationRounds:2,expiresOnId:actorId,expiresAt:'end' as const}:{};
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
   const duration=specializationDuration(spec,actor.id);
   conditions.push({name:spec.condition,sourceId:actor.id,...(spec.conditionValue===undefined?{}:{value:spec.conditionValue}),...duration});
 }
 if(spec.bleedDice){
   const potency=weaponPotency(weapon);
   persistent.push({type:'bleed',formula:spec.bleedDice+(potency>0?'+'+potency:''),category:'persistent'});
 }
 return {conditions,persistent,extraDamage:(spec.extraDamagePerDie??0)*weapon.damageDice,save,label:spec.label};
}

/** Legacy specializations include deterministic displacement and adjacent
 * target selection not yet supported by the transaction's choice contract.
 * Preserve its historical class DC fallback and bleed formula; the transaction
 * gate above must not be weakened by this adapter. */
export function planLegacyCriticalSpecialization(actor:Combatant,target:Combatant,weapon:WeaponAttack,total:number,state:Combatant[],tileMap:Map<string,GridTile>,isWallTile:(x:number,y:number)=>boolean,roll:DieRoller){
 if(!criticalSpecializationActive(actor,weapon))return undefined;
 const spec=getCritSpecDescription(weapon.group);
 const dc=actor.classDC??weapon.attackBonus+10;
 let save:{type:'fortitude'|'reflex';natural:number;total:number;dc:number;degree:ReturnType<typeof evaluateCheckDegree>}|undefined;
 if(spec.saveType){
  const modifier=getEffectiveSave(target,spec.saveType),natural=checkedDie(roll,20),total=natural+modifier;
  save={type:spec.saveType,natural,total,dc,degree:evaluateCheckDegree(natural,total,dc)};
 }
 const saved=save?.degree==='success'||save?.degree==='criticalSuccess';
 const nearSurface=!spec.needsAdjacentSurface||[-1,0,1].some(dx=>[-1,0,1].some(dy=>(dx||dy)&&isWallTile(target.x+dx,target.y+dy)));
 const condition:ConditionInstance|undefined=spec.condition&&!saved&&nearSurface?{
  name:spec.condition,value:spec.conditionValue,sourceId:spec.needsAdjacentSurface?'pinned-missile':actor.id,...specializationDuration(spec,actor.id),
 }:undefined;
 const bleed:ConditionInstance|undefined=spec.bleedDice?{name:'Persistent Damage',damageFormula:spec.bleedDice,damageType:'bleed'}:undefined;
 const secondary=spec.splashToAdjacent?state.find(c=>c.id!==target.id&&c.id!==actor.id&&!c.defeated&&
  Math.max(Math.abs(c.x-target.x),Math.abs(c.y-target.y))===1&&
  getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,c.x,c.y,c.zFt)<=weapon.reachFt&&c.side!==actor.side&&getEffectiveAC(c,actor,state,tileMap).ac<total):undefined;
 return {label:spec.label,save,condition,bleed,noSurface:!!spec.needsAdjacentSurface&&!nearSurface,
  extraDamage:(spec.extraDamagePerDie??0)*weapon.damageDice,pushSquares:Math.floor((spec.pushFt??0)/5),secondary};
}
