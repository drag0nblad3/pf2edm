import type {DamageComponent,DegreeOfSuccess,SaveKey,SpellSaveOutcomeCondition,SpellSaveOutcomes} from '../../../types/pf2e';
import type {EffectOutcomeGate} from '../core/contracts';
import type {PrimitiveActionReview,PrimitiveOperation} from '../core/primitiveNativeBinding';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {validEffectOutcomeGate} from '../core/definitionValidation';
import {bindDurationTemplate,type DurationTemplate} from '../effects/durationBinding';
import {basicSaveMultiplier} from '../resolution/damage';
import {bindReviewedConditionOperation,type NativeConditionReview} from './nativePrimitiveCondition';
import {isReviewedAmountFormula} from './reviewedPrimitiveValues';
import {validateExplicitSaveOutcomes,validSpellOutcomeCondition} from './spellSaveOutcomes';

const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
const types=['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit'];
export interface PrimitiveSaveProfile {
 readonly saveType:SaveKey;
 readonly damageComponents:DamageComponent[];
 readonly saveOutcomes:SpellSaveOutcomes;
}
export interface PrimitiveSaveProfileAuthority {
 /** Independent source review must pin the entire native payload. No
  * profile inferred from an unreviewed candidate may approve itself. */
 readonly expected:PrimitiveSaveProfile;
 readonly rollPolicy:'shared';
 readonly castOnOriginTurn:true;
 readonly recipientsExcludeOrigin:boolean;
 readonly conditions:NativeConditionReview;
 /** Exact independently reviewed owning-action packet list, only for a
  * non-basic table that explicitly references those packets. */
 readonly owningDamage?:readonly DamageComponent[];
}
type Result={ok:true;profile:PrimitiveSaveProfile}|{ok:false;reason:string};
const reject=(reason:string):Result=>({ok:false,reason});
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
function activeDegrees(op:PrimitiveOperation,producer:string):readonly DegreeOfSuccess[]|undefined{
 if(!op.when)return degrees;
 if(!validEffectOutcomeGate(op.when))return;
 const gate=op.when as EffectOutcomeGate;
 if(gate.and)return;
 if(gate.effectId!==producer||gate.outcomes.some(d=>!degrees.includes(d as DegreeOfSuccess)))return;
 return gate.outcomes as readonly DegreeOfSuccess[];
}
/** Lower a complete bounded save composition into the EXISTING spell save
 * profile, not a new effect executor. Existing atomicSpellSave owns
 * acquisition, targeting, action/slot debit, immunity, reactions, shared
 * packet rolls, per-recipient saves, IWR, lifecycle and replay.
 * This pure handoff cannot approve a production route. The caller must
 * supply independently reviewed full source and exact canonical payload. */
export function bindReviewedPrimitiveSaveProfile(candidate:{sourceId:string;sourceFingerprint:string;steps:unknown},review:PrimitiveActionReview,authority:PrimitiveSaveProfileAuthority):Result{
 if(!authority||authority.rollPolicy!=='shared'||authority.castOnOriginTurn!==true||typeof authority.recipientsExcludeOrigin!=='boolean'||
  !review||review.fullActionReview!=='approved'||review.action.source.kind!=='spell'||review.sourceId!==review.action.source.id||
  !/^[a-f0-9]{64}$/.test(review.sourceFingerprint)||candidate.sourceId!==review.sourceId||candidate.sourceFingerprint!==review.sourceFingerprint||!same(candidate.steps,review.steps))return reject('Independent reviewed source and shared-roll policy required');
 const plan=compilePrimitiveSteps(review.steps,{namespace:review.action.id});
 if(plan.status!=='compiled-unbound'||plan.schedules.length||plan.declarations.length)return reject('Unsupported schedule, declaration or composition');
 const operations=plan.operations as PrimitiveOperation[];
 const first=operations[0];
 if(!first||first.type!=='check.save'||first.scope!=='target'||first.when||first.data.optional||!['recipient','each-recipient'].includes(String(first.data.actor))||
  !['fortitude','reflex','will'].includes(String(first.data.statistic))||typeof first.data.basic!=='boolean'||
  !isRecord(first.data.dc)||first.data.dc.kind!=='reviewed-dc')return reject('Expected exactly one native owning-action DC save');
 const basic=first.data.basic;
 const damageComponents:DamageComponent[]=[];
 const outcome=():SpellSaveOutcomes[DegreeOfSuccess]=>({damageMultiplier:0,conditions:[],persistent:[]});
 const saveOutcomes:SpellSaveOutcomes={criticalFailure:outcome(),failure:outcome(),success:outcome(),criticalSuccess:outcome()};
 const covered=new Set<DegreeOfSuccess>(),markers=new Set<DegreeOfSuccess>(),scales=new Set<DegreeOfSuccess>();
 let usesOwningDamage=false;
 for(const op of operations.slice(1)){
  const active=activeDegrees(op,first.id),d=op.data;
  if(!active||op.scope!=='target'||!['recipient','each-recipient'].includes(String(d.recipient)))return reject('Unsupported recipient or gate');
  if(op.type==='damage.apply'){
   // Multiple distinct packets share one roll group. Native settlement
   // applies IWR once to the complete scaled damage packet list.
   if(!basic||op.when||d.scale!=='basic-save-degree'||d.producerId!==first.id||!isReviewedAmountFormula(d.formula)||!types.includes(String(d.type))||
    damageComponents.some(p=>p.type===d.type))return reject('Unsupported or overlapping initial damage packet');
   damageComponents.push({formula:d.formula,type:d.type as string});continue;
  }
  if(op.type==='damage.scale-owning'){
   if(basic||!op.when||d.producerId!==first.id||typeof d.multiplier!=='number'||![0,.5,1,2].includes(d.multiplier))return reject('Unbound or conflicting owning damage scale');
   for(const degree of active){
    if(scales.has(degree))return reject('Overlapping owning damage scale');
    scales.add(degree);covered.add(degree);
    saveOutcomes[degree].damageMultiplier=d.multiplier as 0|0.5|1|2;
   }
   usesOwningDamage=true;continue;
  }
  if(op.type==='damage.persistent'){
   if(!op.when||!isReviewedAmountFormula(d.formula)||!types.includes(String(d.type))&&d.type!=='bleed')return reject('Unsupported persistent packet');
   for(const degree of active){
    const p=saveOutcomes[degree].persistent!;
    if(p.some(x=>x.type===d.type))return reject('Overlapping persistent packet');
    p.push({formula:d.formula,type:d.type as string});covered.add(degree);
   }
   continue;
  }
  if(op.type==='condition.apply'){
   if(!op.when)return reject('Condition requires explicit degree');
   const bound=bindReviewedConditionOperation({...op,data:{...d,recipient:'recipient'}},authority.conditions,true);
   if(!bound.ok)return reject(bound.reason);
   const v=bound.data;
   let condition:SpellSaveOutcomeCondition={name:v.name as SpellSaveOutcomeCondition['name'],...(typeof v.value==='number'?{value:v.value}:{})};
   if(v.duration){
    const t=v.duration as unknown as DurationTemplate;
    // Relative profile is origin-turn only. Target end may mean either
    // current or future end if the caster can also be a recipient.
    if(t.kind==='next-turn-boundary'&&t.subject==='recipient'&&t.boundary==='end'&&!authority.recipientsExcludeOrigin)return reject('Recipient end timing depends on self targeting');
    const duration=bindDurationTemplate(t,{originId:'origin',recipientId:'recipient',clock:{kind:'combat',encounterId:'profile',turnOwnerId:'origin',phase:'during-turn',turnCapOnly:true}});
    if(duration.kind!=='turns')return reject('Unsupported native turn clock');
    condition={...condition,durationRounds:duration.remaining,expiresOn:duration.actorId==='origin'?'caster':'target',expiresAt:duration.boundary};
   }
   if(!validSpellOutcomeCondition(condition))return reject('Invalid native outcome condition');
   for(const degree of active){
    if(saveOutcomes[degree].conditions.some(c=>c.name===condition.name))return reject('Overlapping condition');
    saveOutcomes[degree].conditions.push({...condition});covered.add(degree);
   }
   continue;
  }
  return reject('Unsupported native save-profile operation: '+op.type);
 }
 if(usesOwningDamage){
  const packets=authority.owningDamage;
  if(!Array.isArray(packets)||!packets.length||packets.length>16||packets.some(p=>!isRecord(p)||Object.keys(p).length!==2||!isReviewedAmountFormula(p.formula)||!types.includes(String(p.type)))||new Set(packets.map(p=>p.type)).size!==packets.length)return reject('Missing independently reviewed owning damage packets');
  damageComponents.push(...packets.map(p=>({formula:p.formula,type:p.type})));
 }else if(authority.owningDamage!==undefined)return reject('Unexpected owning damage authority');
 if(basic&&!damageComponents.length)return reject('Basic save requires initial damage');
 if(basic)for(const degree of degrees)saveOutcomes[degree].damageMultiplier=basicSaveMultiplier(degree);
 for(const marker of plan.outcomeMarkers){
  if(!validEffectOutcomeGate(marker.when)||marker.when.and||marker.when.effectId!==first.id)return reject('Unbound outcome marker');
  for(const degree of marker.when.outcomes as DegreeOfSuccess[]){
   if(!degrees.includes(degree)||markers.has(degree)||saveOutcomes[degree].damageMultiplier!==0||marker.outcome!=='no-damage'&&covered.has(degree))return reject('Conflicting explicit empty outcome');
   // A no-damage statement is not an unaffected statement. Other explicitly
   // listed non-damage consequences remain intact.
   markers.add(degree);
  }
 }
 if(!basic&&!degrees.every(d=>covered.has(d)||markers.has(d)))return reject('Incomplete non-basic outcome table');
 if(usesOwningDamage&&!degrees.every(d=>scales.has(d)||markers.has(d)))return reject('Owning packet scale missing for explicit degree');
 // Normalize absent empty persistent arrays to the existing profile shape.
 for(const degree of degrees)if(!saveOutcomes[degree].persistent!.length)delete saveOutcomes[degree].persistent;
 const profile={saveType:first.data.statistic as SaveKey,damageComponents,saveOutcomes};
 const issue=validateExplicitSaveOutcomes(saveOutcomes);
 if(issue)return reject(issue);
 if(!same(profile,authority.expected))return reject('Translated composition differs from independent native profile');
 return {ok:true,profile};
}
