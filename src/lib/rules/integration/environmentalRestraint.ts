import type {Combatant,ConditionInstance,DegreeOfSuccess} from '../../../types/pf2e';
import archive from '../../../data/compendium/source-databases/hazards-001.json';
import {isRecord,isNonemptyString} from '../core/predicates';
import {isReviewedAmountFormula,rollReviewedFormula} from './reviewedPrimitiveValues';
import {settleCombatConditionGrants} from './combatConditionGrants';
import type {DieRoller} from '../resolution/checks';

export interface EnvironmentalRestraintIdentity {sourceId:string;strikeId:string;suspension?:{x:number;y:number;groundZFt:number;heldZFt:number}}
const restraintPattern=/^<p>On a successful strike, the target is @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Grabbed\] and pulled off the ground \(\[\[\/act escape dc=(\d+)\]\]\)\.<\/p>\s*<p>The target takes @Damage\[(\d+d\d+)\[(bludgeoning|piercing|slashing|acid)\]\] damage at the end of each of its turns as long as it's caught in the noose\.<\/p>$/;
const triggerPattern=/^<p><strong>Trigger<\/strong> A creature steps into the square with the web tripwire\.<\/p>\s*<hr \/>\s*<p><strong>Effect<\/strong> The web lurker noose makes a noose Strike against the triggering creature\.<\/p>$/;
export function compileEnvironmentalRestraint(sourceId:string,record:unknown){
 if(!sourceId.startsWith('hazards:')||!isRecord(record)||record.id!==sourceId||record.type!=='hazard'||!isRecord(record.system)||!isRecord(record.system.details)||
    record.system.details.isComplex!==false||record.system.details.reset!==''||record.system.details.routine!==''||!Array.isArray(record.items)||record.items.length!==2)return;
 const action=record.items.find(i=>isRecord(i)&&i.type==='action'),strike=record.items.find(i=>isRecord(i)&&i.type==='melee');
 if(!isRecord(action)||!isRecord(strike)||!isNonemptyString(action.id)||!isNonemptyString(strike.id)||!action.id.startsWith(sourceId+'/item:')||!strike.id.startsWith(sourceId+'/item:')||
    !isRecord(action.system)||!isRecord(strike.system))return;
 const a=action.system,s=strike.system;
 if(!isRecord(a.actionType)||a.actionType.value!=='reaction'||!isRecord(a.description)||typeof a.description.value!=='string'||!triggerPattern.test(a.description.value)||
    !Array.isArray(a.rules)||a.rules.length||!Array.isArray(s.rules)||s.rules.length||!isRecord(s.description)||typeof s.description.value!=='string'||
    !isRecord(s.attackEffects)||!Array.isArray(s.attackEffects.value)||s.attackEffects.value.length||s.attackEffects.custom!=='')return;
 const m=restraintPattern.exec(s.description.value);
 if(!m||!Number.isSafeInteger(Number(m[1]))||Number(m[1])<=0||!isReviewedAmountFormula(m[2]))return;
 return {sourceId,strikeId:strike.id,triggerId:action.id,escapeDC:Number(m[1]),formula:m[2],damageType:m[3],requiresSuspension:true as const};
}
const records=archive.records as Record<string,unknown>;
const profile=(sourceId:string)=>compileEnvironmentalRestraint(sourceId,records[sourceId]);
/** The caller owns the settled hit, suspension and subsequent release/drop.
 * Do not create a creature, duration countdown or persistent recovery check. */
export function grantEnvironmentalRestraint(state:readonly Combatant[],authority:{sourceId:string;strikeId:string;placementId:string;applicationId:string;targetId:string;degree:DegreeOfSuccess;suspensionAuthorized:true}){
 const p=profile(authority.sourceId),target=state.find(a=>a.id===authority.targetId);
 if(!p||p.strikeId!==authority.strikeId||!authority.placementId||!authority.applicationId||authority.suspensionAuthorized!==true||
    !['success','criticalSuccess'].includes(authority.degree)||!target||target.defeated||state.some(a=>a.id===authority.placementId)||
    new Set(state.map(a=>a.id)).size!==state.length||target.conditions.some(c=>c.environmentalRestraint&&c.sourceId===authority.placementId))return;
 const grant:ConditionInstance={name:'Grabbed',spellDC:p.escapeDC,environmentalRestraint:{sourceId:p.sourceId,strikeId:p.strikeId}};
 return settleCombatConditionGrants(state,target.id,[grant],{sourceId:authority.placementId,applicationId:authority.applicationId});
}
/** The existing end-turn owner supplies the actual recipient and die tape.
 * Read the source again; saved metadata cannot supply an arbitrary formula.
 * Removing the exact hold removes its recurring damage. */
export function planEnvironmentalRestraintDamage(actor:Combatant,roll:DieRoller){
 if(actor.defeated)return [];
 const active=actor.conditions.filter(c=>c.environmentalRestraint),seen=new Set<string>();
 return active.flatMap(c=>{
  const identity=c.environmentalRestraint!,p=profile(identity.sourceId);
  if(!p||identity.strikeId!==p.strikeId||c.name!=='Grabbed'||c.spellDC!==p.escapeDC||!c.sourceId||!c.applicationId||seen.has(c.sourceId))return [];
  seen.add(c.sourceId);
  return [{sourceId:c.sourceId,applicationId:c.applicationId,type:p.damageType,amount:rollReviewedFormula(p.formula,roll)}];
 });
}
