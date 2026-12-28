import {effectiveConditions,conditionValue,removeCondition,type ConditionEffect,type ConditionAction} from './conditions';

export interface FlatCheckRequirement {dc:number; sources:readonly string[]; secret:boolean}
function combine(checks:readonly {dc:number;source:string}[],secret=false):FlatCheckRequirement|null {
  return checks.length ? {dc:Math.max(...checks.map(c=>c.dc)),sources:checks.map(c=>c.source),secret}:null;
}
/** Roll after action/resource debit and before applying effects. One check for
 * a shared consequence; targeting a creature is a separate consequence. */
export function actionDisruption(effects:readonly ConditionEffect[],action:ConditionAction & {castsSpell?:boolean}):FlatCheckRequirement|null {
  const names=effectiveConditions(effects);
  const traits=new Set(action.traits.map(t=>t.trim().toLowerCase()));
  const checks:{dc:number;source:string}[]=[];
  if(names.has('grabbed')&&traits.has('manipulate'))checks.push({dc:5,source:'grabbed'});
  if(names.has('deafened')&&traits.has('auditory'))checks.push({dc:5,source:'deafened'});
  // Barely able to speak: spoken actions, and casting, which in this ruleset is spoken unless the spell is subtle.
  if(names.has('strangled')&&(traits.has('auditory')||traits.has('linguistic')||action.castsSpell&&traits.has('concentrate')&&!traits.has('subtle')))checks.push({dc:10,source:'strangled'});
  const stupefied=conditionValue(effects,'stupefied');
  if(action.castsSpell&&stupefied)checks.push({dc:5+stupefied,source:'stupefied'});
  return combine(checks);
}
export type Detection='observed'|'hidden'|'undetected'|'unnoticed';
export interface TargetingContext {
  detection:Detection;
  concealed:boolean;
  area:boolean;
  /** For undetected targets the caller supplies a guessed space, never an ID selected from hidden state. */
  guessedSpace?:boolean;
}
export function targetingRequirement(c:TargetingContext):{allowed:boolean;check:FlatCheckRequirement|null;secret:boolean;offGuardAgainstTarget:boolean}{
  const unobserved=c.detection!=='observed';
  const unknown=c.detection==='undetected'||c.detection==='unnoticed';
  const secret=unknown&&!c.area;
  if(c.area)return {allowed:true,check:null,secret:false,offGuardAgainstTarget:unobserved};
  if(unknown&&!c.guessedSpace)return {allowed:false,check:null,secret:true,offGuardAgainstTarget:true};
  const checks:{dc:number;source:string}[]=[];
  if(unobserved)checks.push({dc:11,source:c.detection});
  if(c.concealed)checks.push({dc:5,source:'concealed'});
  return {allowed:true,check:combine(checks,secret),secret,offGuardAgainstTarget:unobserved};
}
/** Caller computes detection from actual available senses, geometry and stealth.
 * Blinded/dazzled do not negate alternative precise senses. */
export function sensoryConsequences(effects:readonly ConditionEffect[],context:{visionOnlyPrecise:boolean;requiresVision?:boolean;requiresHearing?:boolean;incomingTraits?:readonly string[]}) {
  const n=effectiveConditions(effects);
  return {automaticCriticalFailure:(n.has('blinded')&&!!context.requiresVision)||(n.has('deafened')&&!!context.requiresHearing),
    auditoryImmune:n.has('deafened')&&!!context.incomingTraits?.includes('auditory'),
    visualImmune:n.has('blinded')&&!!context.incomingTraits?.includes('visual'),
    concealAll:n.has('dazzled')&&context.visionOnlyPrecise,
    visionUnavailable:n.has('blinded')};
}
export function resolveConfusionRecovery(effects:readonly ConditionEffect[],damageFromAttackOrSpell:boolean,roll?:number){
  if(!damageFromAttackOrSpell||!effectiveConditions(effects).has('confused'))return {effects:[...effects],requiredDC:null};
  if(roll===undefined)return {effects:[...effects],requiredDC:11};
  if(!Number.isInteger(roll)||roll<1||roll>20)throw new Error('Invalid flat check roll');
  return {effects:roll>=11?removeCondition(effects,'confused'):[...effects],requiredDC:null};
}
/** Hostility is determined by the action resolver, not by damage or faction alone. */
export function breakFascination(effects:readonly ConditionEffect[],hostileActionAgainstSelfOrAlly:boolean){
  return hostileActionAgainstSelfOrAlly?removeCondition(effects,'fascinated'):[...effects];
}
