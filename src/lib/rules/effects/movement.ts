import {evaluateCheckDegree} from '../resolution/checks';
import {effectiveConditions,type ConditionEffect} from './conditions';
export type MovementMode='land'|'fly'|'swim'|'climb'|'burrow';
export interface SpeedModifier {source:string;type:'untyped'|'status'|'circumstance'|'item';value:number}
/** Return candidates for C's stacking logic, not another modifier engine. */
export function conditionSpeedModifiers(effects:readonly ConditionEffect[]):SpeedModifier[]{
  return effectiveConditions(effects).has('encumbered')?[{source:'encumbered',type:'untyped',value:-10}]:[];
}
/** Only apply minimum 5 to an existing positive Speed reduced by penalties.
 * Immobilization prohibits actions separately; no new movement mode is granted. */
export function adjustedSpeed(base:number,stackedAdjustment:number):number{
  if(!Number.isFinite(base)||base<0||!Number.isFinite(stackedAdjustment))throw new Error('Invalid Speed');
  return base===0?0:Math.max(5,base+stackedAdjustment);
}
export function conditionTerrain(effects:readonly ConditionEffect[],normalTerrain:boolean){
  return normalTerrain&&effectiveConditions(effects).has('blinded')?'difficult':'unchanged';
}
export function proneApplication(mode:MovementMode):'apply'|'fall'|'immune'{
  return mode==='swim'?'immune':mode==='fly'||mode==='climb'?'fall':'apply';
}
/** An external displacement must overcome physical restraints. The caller
 * supplies DCs for all distinct active holding effects (not every condition).
 * One force check result may be compared against each applicable DC. */
export interface HoldingRestraint {applicationId:string;dc:number}
export function forcedMovementGate(restraints:readonly HoldingRestraint[],checkTotal?:number,natural=10){
  if(restraints.some(r=>!Number.isSafeInteger(r.dc)||r.dc<0))throw new Error('Invalid holding DC');
  if(!restraints.length)return {allowed:true,requiredDC:null};
  const requiredDC=Math.max(...restraints.map(r=>r.dc));
  if(checkTotal!==undefined&&(!Number.isSafeInteger(checkTotal)||!Number.isSafeInteger(natural)||natural<1||natural>20))throw Error('Invalid force check');
  const degree=checkTotal===undefined?undefined:evaluateCheckDegree(natural,checkTotal,requiredDC);
  return {allowed:degree==='success'||degree==='criticalSuccess',requiredDC};
}

/** Player Core falling: calculate damage after declared distance reductions.
 * The maximum effective fall is 1,500 feet. Landing prone is decided after
 * mitigation, not from the raw damage roll. */
export function fallingDamage(dropFt:number,distanceReduction=0):number{
 if(!Number.isFinite(dropFt)||dropFt<0||!Number.isFinite(distanceReduction)||distanceReduction<0)throw RangeError('Invalid fall distance');
 const effective=Math.min(1500,Math.max(0,dropFt-distanceReduction));
 return effective>5?Math.floor(effective/2):0;
}
export function fallRequiresProne(settledDamage:number):boolean{
 if(!Number.isFinite(settledDamage)||settledDamage<0)throw RangeError('Invalid landing damage');
 return settledDamage>0;
}
