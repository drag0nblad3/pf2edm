import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MutationPort} from '../core/transactions';
import type {PrimitiveNativeContract,PrimitiveOperation} from '../core/primitiveNativeBinding';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {actionEffectTargeting,explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {validSpellOutcomeCondition} from './spellSaveOutcomes';
import {bindDurationTemplate,durationTemplateIssue,type DurationTemplate,type DurationBindingContext} from '../effects/durationBinding';
import {startTurnSustainClock} from '../effects/durations';
import {metalClad} from './kineticistAuraJunctions';
import {commandedConditionId,isCommandedCondition} from '../effects/commandedTurn';
import {validCounteractTarget,type CounteractTarget} from '../effects/counteract';
import {lowerReviewedDuration,type DurationReviewPolicy} from '../effects/reviewedDurationTranslation';

const type='primitive.native-condition';
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid condition evidence');return v;};
type Eligible=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>boolean;
export interface NativeConditionReview {
 /** Authoritative canonical condition catalog, not a map manufactured
  * from the candidate translation. Unique exact names can resolve links. */
 readonly identities:Readonly<Record<string,ConditionInstance['name']>>;
 /** Independently reviewed native recovery semantics; arbitrary elapsed or
  * effect-owned durations and Sickened recovery DC need other bindings. */
 readonly lifetime?:'native-recovery';
 /** Explicit null duration on independently reviewed permanent grants only. */
 readonly permanentConditions?:readonly string[];
 /** Exact reviewed condition operations which authorize a self Interact removal. */
 readonly interactRecoveryConditions?:readonly string[];
 readonly environmentalCondition?:true;
 /** Actual bound original save DC, when the action owner has it. */
 readonly recoveryDC?:number;
 /** Original effective cast rank or reviewed nonspell source level and DC. */
 readonly counteractTarget?:CounteractTarget;
 /** Optional explicit source-hostile expiration on a condition application. */
 readonly hostilityExpiry?:Readonly<Record<string,'recipient'|'recipient-or-allies'>>;
 /** Reviewed source-specific timing, keyed by normalized operation ID. An
  * inherited duration must be explicitly supplied by the enclosing source. */
 readonly durations?:Readonly<Record<string,{kind:'explicit';policy:DurationReviewPolicy}|{kind:'inherited';template:DurationTemplate}>>;
}
// These conditions have intrinsic recovery in the native engine. Conditions
// such as Off-Guard, Clumsy or Slowed may instead inherit the owning effect's
// lifetime; absent that authority, do not assume they last indefinitely.
// Drained and Doomed are reduced by the shared full-night-rest vitality policy.
const intrinsicRecovery=new Set(['Compelled Wait','Compelled Approach','Compelled Flight','Compelled Release','Compelled Prone','Frightened','Stunned','Prone','Sickened','Fatigued','Drained','Doomed']);
type LinkedLifetime={effectId:string;damageType:string}|{effectId:string;conditionName:ConditionInstance['name'];effective?:true};
const linkedLifetime=(v:unknown):v is LinkedLifetime=>exact(v,['effectId','damageType'])&&isNonemptyString(v.effectId)&&isNonemptyString(v.damageType)||(exact(v,['effectId','conditionName'])||exact(v,['effectId','conditionName','effective'])&&v.effective===true)&&isNonemptyString(v.effectId)&&isNonemptyString(v.conditionName)&&v.conditionName!=='Persistent Damage';
const nonnegative=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const validDC=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
type ClockProvider=(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource)=>DurationBindingContext['clock']|undefined;
const turnTemplate=(v:unknown):v is DurationTemplate=>isRecord(v)&&['origin-start-or-elapsed','actor-boundary','next-turn-boundary','sustained'].includes(String(v.kind))&&!durationTemplateIssue(v);
/** A condition whose recovery DC is the origin's class DC ("recoveryDC":"class-dc",
 * e.g. a feat action's Sickened) reads that DC from the acting creature. */
function withOriginClassDC(v:unknown,state:readonly Combatant[],originId:string):unknown{
 if(!isRecord(v)||v.recoveryDC!=='class-dc')return v;
 const dc=state.find(a=>a.id===originId)?.classDC;
 return validDC(dc)?{...v,recoveryDC:dc}:undefined;
}
/** What a spell can hold a creature with until it Escapes. */
const HOLDS=['Immobilized','Grabbed','Restrained'];
/** Held by the area the same cast leaves, until the Escape or its end. */
const areaHeld=(v:Record<string,unknown>)=>v.heldBy==='cast-area'&&['Grabbed','Restrained'].includes(String(v.name))&&!Object.hasOwn(v,'duration')&&!Object.hasOwn(v,'conditionSpeedPenaltyFt');
/** The actions an extra action can pay for. */
const EXTRA_ACTIONS=['step','stride','strike'];
const quickens=(v:Record<string,unknown>)=>Array.isArray(v.extraActions)&&v.extraActions.length>0&&v.extraActions.every(a=>EXTRA_ACTIONS.includes(a))&&v.recipient==='recipient'&&v.value===null&&!!v.duration;
function policy(v:unknown){
 const escapeSpeed=isRecord(v)&&validDC(v.escapeDC)&&v.recipient==='recipient'&&['Escape-bound Speed Penalty',...HOLDS].includes(String(v.name))&&v.value===null&&(typeof v.conditionSpeedPenaltyFt==='number'&&[-5,-10,-15,-20,-25,-30].includes(v.conditionSpeedPenaltyFt)||HOLDS.includes(String(v.name))&&!Object.hasOwn(v,'conditionSpeedPenaltyFt'))&&(areaHeld(v)||turnTemplate(v.duration))&&v.lifetime===undefined&&v.automaticRetch===undefined;
 const repeatSave=isRecord(v)&&isRecord(v.repeatSave)&&exact(v.repeatSave,['save','on',...(Object.hasOwn(v.repeatSave,'reduceRounds')?['reduceRounds']:[])])&&['fortitude','reflex','will'].includes(String(v.repeatSave.save))&&['origin-start','target-end'].includes(String(v.repeatSave.on))&&(!Object.hasOwn(v.repeatSave,'reduceRounds')||typeof v.repeatSave.reduceRounds==='number'&&Number.isSafeInteger(v.repeatSave.reduceRounds)&&v.repeatSave.reduceRounds>0);
 const strikeBonus=isRecord(v)&&isRecord(v.strikeBonusDamage)&&exact(v.strikeBonusDamage,['damageType','value'])&&isNonemptyString(v.strikeBonusDamage.damageType)&&typeof v.strikeBonusDamage.value==='number'&&Number.isSafeInteger(v.strikeBonusDamage.value)&&v.strikeBonusDamage.value>0;
 if(!isRecord(v)||!exact(v,['recipient','conditionId','name','value',...(Object.hasOwn(v,'ifDamaged')?['ifDamaged']:[]),...(Object.hasOwn(v,'ifMetal')?['ifMetal']:[]),...(Object.hasOwn(v,'recoveryDC')?['recoveryDC']:[]),...(Object.hasOwn(v,'counteractTarget')?['counteractTarget']:[]),...(Object.hasOwn(v,'duration')?['duration']:[]),...(Object.hasOwn(v,'lifetime')?['lifetime']:[]),...(Object.hasOwn(v,'carryHpLoss')?['carryHpLoss']:[]),...(Object.hasOwn(v,'hostileExpiry')?['hostileExpiry']:[]),...(Object.hasOwn(v,'interactRecovery')?['interactRecovery']:[]),...(Object.hasOwn(v,'conditionValueMode')?['conditionValueMode']:[]),...(Object.hasOwn(v,'conditionSpeedPenaltyFt')?['conditionSpeedPenaltyFt']:[]),...(Object.hasOwn(v,'automaticRetch')?['automaticRetch']:[]),...(Object.hasOwn(v,'escapeDC')?['escapeDC']:[]),...(Object.hasOwn(v,'heldBy')?['heldBy']:[]),...(Object.hasOwn(v,'extraActions')?['extraActions']:[]),...(Object.hasOwn(v,'triggersManipulateOnTurnStart')?['triggersManipulateOnTurnStart']:[]),...(Object.hasOwn(v,'repeatSave')?['repeatSave']:[]),...(Object.hasOwn(v,'preserveIfDamagedOrigin')?['preserveIfDamagedOrigin']:[]),...(Object.hasOwn(v,'strikeBonusDamage')?['strikeBonusDamage']:[]),...(Object.hasOwn(v,'wakeAsleepParalyzedRounds')?['wakeAsleepParalyzedRounds']:[])])||
  (v.name==='Quickened')!==Object.hasOwn(v,'extraActions')||Object.hasOwn(v,'extraActions')&&!quickens(v)||
  Object.hasOwn(v,'triggersManipulateOnTurnStart')&&v.triggersManipulateOnTurnStart!==true||
  Object.hasOwn(v,'repeatSave')&&(!repeatSave||!validDC(v.recoveryDC))||
  Object.hasOwn(v,'preserveIfDamagedOrigin')&&(v.preserveIfDamagedOrigin!==true||v.name!=='Frightened')||
  Object.hasOwn(v,'strikeBonusDamage')&&!strikeBonus||
  Object.hasOwn(v,'wakeAsleepParalyzedRounds')&&!(typeof v.wakeAsleepParalyzedRounds==='number'&&Number.isSafeInteger(v.wakeAsleepParalyzedRounds)&&v.wakeAsleepParalyzedRounds>0)||
  Object.hasOwn(v,'heldBy')&&!(escapeSpeed&&areaHeld(v))||
  isCommandedCondition(String(v.name))&&(v.conditionId!==commandedConditionId(String(v.name))||v.recipient!=='recipient'||![1,3].includes(Number(v.value))||v.duration!==undefined||v.lifetime!==undefined||v.carryHpLoss!==undefined)||
  Object.hasOwn(v,'escapeDC')&&!escapeSpeed||v.name==='Escape-bound Speed Penalty'&&!escapeSpeed||
  !escapeSpeed&&Object.hasOwn(v,'conditionSpeedPenaltyFt')&&(v.name!=='Sickened'||v.recipient!=='recipient'||v.conditionSpeedPenaltyFt!==-10||v.value!==1&&v.value!==2||Object.hasOwn(v,'duration')||Object.hasOwn(v,'lifetime'))||
  Object.hasOwn(v,'automaticRetch')&&(v.automaticRetch!==true||v.conditionSpeedPenaltyFt!==-10||v.value!==1)||
  Object.hasOwn(v,'conditionValueMode')&&(v.conditionValueMode!=='additive'||v.interactRecovery!=='self-athletics')||
  Object.hasOwn(v,'interactRecovery')&&(!(v.interactRecovery==='self'&&['Blinded','Dazzled','Immobilized'].includes(String(v.name))&&v.value===null||v.interactRecovery==='self-athletics'&&v.name==='Clumsy'&&v.value===1&&v.conditionValueMode==='additive'&&!!v.duration&&validDC(v.recoveryDC))||v.recipient!=='recipient'||Object.hasOwn(v,'lifetime'))||
  Object.hasOwn(v,'ifDamaged')&&(v.ifDamaged!==true||v.recipient!=='recipient'||Object.hasOwn(v,'lifetime')||Object.hasOwn(v,'carryHpLoss'))||Object.hasOwn(v,'ifMetal')&&(v.ifMetal!==true||v.ifDamaged!==true)||
  Object.hasOwn(v,'carryHpLoss')&&(v.carryHpLoss!==true||v.recipient!=='recipient'||Object.hasOwn(v,'lifetime'))||
  Object.hasOwn(v,'lifetime')&&(!linkedLifetime(v.lifetime)||v.recipient!=='recipient'||Object.hasOwn(v,'duration'))||
  Object.hasOwn(v,'hostileExpiry')&&(!['recipient','recipient-or-allies'].includes(String(v.hostileExpiry))||v.recipient!=='recipient'||v.name!=='Fascinated'||!v.duration)||
  Object.hasOwn(v,'duration')&&!turnTemplate(v.duration)||!['origin','recipient'].includes(String(v.recipient))||
  !isNonemptyString(v.conditionId)||!isNonemptyString(v.name)||
  (v.name==='Sickened'||v.interactRecovery==='self-athletics'||repeatSave?!validDC(v.recoveryDC):Object.hasOwn(v,'recoveryDC'))||
  Object.hasOwn(v,'counteractTarget')&&(!validCounteractTarget(v.counteractTarget)||v.value!==null&&(!nonnegative(v.value)||v.value===0)||v.name==='Sickened'&&v.recoveryDC!==v.counteractTarget.dc)||
  !(v.value===null||typeof v.value==='number'&&Number.isSafeInteger(v.value)&&v.value>0))return;
 const condition={name:v.name,...(v.value===null?{}:{value:v.value}),...(escapeSpeed?{...(v.conditionSpeedPenaltyFt===undefined?{}:{conditionSpeedPenaltyFt:v.conditionSpeedPenaltyFt as number}),escapeBound:true as const,spellDC:v.escapeDC as number,...(v.heldBy?{endsOutsideArea:true as const}:{})}:v.conditionSpeedPenaltyFt===-10?{conditionSpeedPenaltyFt:-10}:{}),...(v.automaticRetch===true?{automaticRetch:true as const}:{}),...(v.triggersManipulateOnTurnStart===true?{triggersManipulateOnTurnStart:true as const}:{}),...(repeatSave?{repeatSave:structuredClone(v.repeatSave) as ConditionInstance['repeatSave'],spellDC:v.recoveryDC as number}:{}),...(v.preserveIfDamagedOrigin===true?{preserveIfDamagedOrigin:true as const}:{}),...(strikeBonus?{strikeBonusDamage:structuredClone(v.strikeBonusDamage) as ConditionInstance['strikeBonusDamage']}:{}),...(v.name==='Quickened'?{extraActions:[...v.extraActions as string[]]}:{})} as ConditionInstance;
 // Reuse the existing explicit-outcome condition validation, including
 // valued/unvalued rules; do not create a separate condition taxonomy.
 // Validate the unvalued Stunned form only when a real, bound finite clock exists.
 // Recovery riders are validated above and are native-only condition metadata,
 // not fields of the public spell save outcome grammar.
 const outcomeCondition={name:condition.name,...(condition.value===undefined?{}:{value:condition.value})};
 if(!(escapeSpeed&&v.name==='Escape-bound Speed Penalty')&&!validSpellOutcomeCondition((v.name==='Stunned'||v.name==='Charmed')&&v.value===null&&turnTemplate(v.duration)?{...outcomeCondition,durationRounds:1,expiresOn:'caster',expiresAt:'start'}:outcomeCondition))return;
 return {recipient:v.recipient as 'origin'|'recipient',conditionId:v.conditionId,carryHpLoss:v.carryHpLoss===true,/** Only if the damage before it got through. */ifDamaged:v.ifDamaged===true,/** Only on a creature of metal or in metal armor. */ifMetal:v.ifMetal===true,heldBy:v.heldBy==='cast-area'?v.heldBy:undefined,wakeAsleepParalyzedRounds:typeof v.wakeAsleepParalyzedRounds==='number'?v.wakeAsleepParalyzedRounds:undefined,duration:v.duration as DurationTemplate|undefined,lifetime:linkedLifetime(v.lifetime)?v.lifetime:undefined,condition:{...condition,...(v.name==='Sickened'?{spellDC:v.recoveryDC as number}:{}),...(validCounteractTarget(v.counteractTarget)?{counteractTarget:structuredClone(v.counteractTarget)}:{}),...(v.hostileExpiry?{sourceHostilityExpiry:v.hostileExpiry as 'recipient'|'recipient-or-allies'}:{}),...(v.interactRecovery==='self'?{interactRecovery:'self' as const}:v.interactRecovery==='self-athletics'?{interactRecovery:'self-athletics' as const,conditionValueMode:'additive' as const,spellDC:v.recoveryDC as number}:{})}};
}
export function bindReviewedConditionOperation(op:PrimitiveOperation,authority:NativeConditionReview,hasClock:boolean,lifetimeProducer?:PrimitiveOperation):ReturnType<PrimitiveNativeContract<Combatant[],NativeConditionReview>['bind']>{
   const d=op.data;
   if(!authority||!isNonemptyString(d.conditionId)||!isNonemptyString(d.name)||!Object.hasOwn(authority.identities,d.conditionId)||
    authority.identities[d.conditionId]!==d.name)
    return {ok:false,reason:'Unknown or mismatched canonical condition identity'};
   if(d.referenceStatus==='name-review'){
    const unique=Object.entries(authority.identities).filter(([,name])=>name===d.name);
    if(unique.length!==1||unique[0][0]!==d.conditionId||d.reference!=='Compendium.pf2e.conditionitems.Item.'+d.name)
     return {ok:false,reason:'Ambiguous or mismatched named condition reference'};
   }else if(d.referenceStatus!==undefined&&d.referenceStatus!=='exact-source')
    return {ok:false,reason:'Unknown condition reference'};
   const gated=d.valueBinding==='prior-damage',carry=d.valueBinding!==undefined&&!gated;
   if(gated&&(d.valueOutput!=='damage'||!isNonemptyString(d.producerId)||d.recipient!=='recipient'||d.lifetimeBinding!==undefined))return {ok:false,reason:'Invalid prior damage gate'};
   if(carry&&(d.valueBinding!=='prior-hp-lost'||d.valueOutput!=='hp-lost'||!isNonemptyString(d.producerId)||d.recipient!=='recipient'||d.lifetimeBinding!==undefined))return {ok:false,reason:'Invalid prior HP-loss binding'};
   const link=d.lifetimeBinding;
   let lifetime:LinkedLifetime|undefined;
   if(link!==undefined){
    if(!lifetimeProducer||lifetimeProducer.id!==d.producerId||lifetimeProducer.scope!=='target')return {ok:false,reason:'Missing exact prior recipient grant'};
    if(exact(link,['kind','damageType'])&&link.kind==='prior-persistent'&&isNonemptyString(link.damageType)&&lifetimeProducer.type==='damage.apply'&&Array.isArray(lifetimeProducer.data.persistent)&&lifetimeProducer.data.persistent.some(p=>isRecord(p)&&p.type===link.damageType))lifetime={effectId:lifetimeProducer.id,damageType:link.damageType};
    else if(exact(link,['kind','conditionId','name'])&&(link.kind==='prior-condition'||link.kind==='effective-condition')&&isNonemptyString(link.conditionId)&&isNonemptyString(link.name)&&link.name!=='Persistent Damage'&&link.name!==d.name&&link.conditionId!==d.conditionId&&authority.identities[link.conditionId]===link.name&&lifetimeProducer.type==='condition.apply'&&lifetimeProducer.data.conditionId===link.conditionId&&lifetimeProducer.data.name===link.name)lifetime={effectId:lifetimeProducer.id,conditionName:authority.identities[link.conditionId],...(link.kind==='effective-condition'?{effective:true as const}:{})};
    else return {ok:false,reason:'Missing exact prior condition or persistent grant'};
   }else if(lifetimeProducer)return {ok:false,reason:'Unexpected lifetime dependency'};
   const timing=authority.durations?.[op.id];
   const explicit=d.duration!==undefined&&d.duration!==null;
   if(d.durationBinding!==undefined&&(d.durationBinding!=='owning-effect'||timing?.kind!=='inherited'))return {ok:false,reason:'Missing independently reviewed owning duration'};
   let duration:DurationTemplate|undefined;
   if(explicit){
    if(timing?.kind!=='explicit')return {ok:false,reason:'Explicit condition duration requires native clock binding'};
    const lowered=lowerReviewedDuration(d.duration,timing.policy);
    if(!lowered.ok||!turnTemplate(lowered.template))return {ok:false,reason:'Condition duration needs supported native turn policy'};
    duration=lowered.template;
   }else if(timing?.kind==='inherited'){
    if(!turnTemplate(timing.template))return {ok:false,reason:'Inherited condition duration needs supported native turn policy'};
    duration=timing.template;
   }else if(timing)return {ok:false,reason:'Unexpected explicit duration review'};
   if(duration&&!hasClock)return {ok:false,reason:'Native condition clock provider not installed'};
   if(lifetime&&(duration||timing))return {ok:false,reason:'Conflicting condition lifetime'};
   const interact=(d.interactRecovery==='self'||d.interactRecovery==='self-athletics')&&authority.interactRecoveryConditions?.includes(op.id)===true;
   const checked=d.interactRecovery==='self-athletics'&&interact;
   if(checked&&(!validDC(authority.recoveryDC)||!duration||d.conditionValueMode!=='additive'))return {ok:false,reason:'Checked condition recovery requires original DC and additive duration'};
   if(d.interactRecovery!==undefined&&!interact)return {ok:false,reason:'Unreviewed self Interact recovery'};
   const permanent=d.duration===null&&(interact||authority.permanentConditions?.includes(op.id)===true);
   if(!duration&&!lifetime&&!permanent&&d.heldBy!=='cast-area'&&!intrinsicRecovery.has(d.name)&&authority.lifetime!=='native-recovery')
    return {ok:false,reason:'Condition requires owning effect lifetime'};
   if(d.name==='Sickened'&&!validDC(authority.recoveryDC))
    return {ok:false,reason:'Sickened requires original save DC'};
   if(authority.counteractTarget!==undefined&&!validCounteractTarget(authority.counteractTarget))return {ok:false,reason:'Malformed original counteract authority'};
   const treatmentOrigin:Record<string,Json>=authority.counteractTarget&&(d.value===null||typeof d.value==='number'&&d.value>0)&&!lifetime?{counteractTarget:json(authority.counteractTarget)}:{};
   const hostileExpiry=authority.hostilityExpiry?.[op.id];
   if(d.escapeDC!==undefined&&(d.escapeDC!=='spell-dc'||!validDC(authority.recoveryDC)||!duration&&d.heldBy!=='cast-area'))return {ok:false,reason:'Escape rider requires exact spell DC and duration'};
   if(d.repeatSave!==undefined&&!validDC(authority.recoveryDC))return {ok:false,reason:'Repeat save requires original save DC'};
   const rawBonus=isRecord(d.strikeBonusDamage)?d.strikeBonusDamage:undefined;
   const resolvedBonus=rawBonus?{damageType:String(rawBonus.damageType),value:rawBonus.value==='cast-rank'?(authority.counteractTarget?.kind==='spell'?authority.counteractTarget.rank:undefined):rawBonus.value}:undefined;
   if(rawBonus&&!(typeof resolvedBonus?.value==='number'&&Number.isSafeInteger(resolvedBonus.value)&&resolvedBonus.value>0))return {ok:false,reason:'Strike bonus damage requires exact cast rank or positive value'};
   const data={...(d.escapeDC!==undefined?{escapeDC:authority.recoveryDC!}:{}),...(d.heldBy!==undefined?{heldBy:d.heldBy}:{}),recipient:d.recipient,conditionId:d.conditionId,name:d.name,value:d.value,...(d.conditionSpeedPenaltyFt!==undefined?{conditionSpeedPenaltyFt:d.conditionSpeedPenaltyFt}:{}),...(d.automaticRetch!==undefined?{automaticRetch:d.automaticRetch}:{}),...(d.triggersManipulateOnTurnStart===true?{triggersManipulateOnTurnStart:true}:{}),...(d.repeatSave!==undefined?{repeatSave:json(d.repeatSave)}:{}),...(d.preserveIfDamagedOrigin===true?{preserveIfDamagedOrigin:true}:{}),...(resolvedBonus?{strikeBonusDamage:json(resolvedBonus)}:{}),...(d.wakeAsleepParalyzedRounds!==undefined?{wakeAsleepParalyzedRounds:d.wakeAsleepParalyzedRounds}:{}),...(d.extraActions!==undefined?{extraActions:d.extraActions}:{}),...(interact?{interactRecovery:d.interactRecovery}:{}),...(checked?{conditionValueMode:'additive'}:{}),...treatmentOrigin,...(hostileExpiry?{hostileExpiry}:{}),...(duration?{duration:json(duration)}:{}),...(lifetime?{lifetime}:{}),...(carry?{carryHpLoss:true}:{}),...(gated?{ifDamaged:true,...(d.recipientMetal===true?{ifMetal:true}:{})}:{}),...(d.name==='Sickened'||checked||d.repeatSave!==undefined?{recoveryDC:authority.recoveryDC!}:{})};
   if(!policy(data))return {ok:false,reason:'Unsupported native condition or value'};
   return {ok:true,data};
  }
export function nativePrimitiveCondition(lookup:(actionId:string)=>ActionDefinition|undefined,eligible:Eligible,clock?:ClockProvider,finishPaidArea=false,environmentalOrigins=false,nowSeconds?:number,projectGrant?:(state:readonly Combatant[],recipient:Combatant,condition:ConditionInstance)=>ConditionInstance):{contract:PrimitiveNativeContract<Combatant[],NativeConditionReview>;mutate:MutationPort<Combatant[]>}{
 function target(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource,settling=false,linked=false){
  const origin=state.find(a=>a.id===originId),recipient=state.find(a=>a.id===recipientId);
  const environmental=source.kind==='hazard';
  if(new Set(state.map(a=>a.id)).size!==state.length||(environmental?!!origin||!environmentalOrigins:!origin)||!recipient||(!settling||!finishPaidArea)&&(origin?.defeated||recipient.defeated&&!(settling&&linked))||
   !eligible(state,originId,recipientId,source))throw Error('Unbound native condition recipient');
  return recipient;
 }
 function materialize(state:readonly Combatant[],originId:string,recipientId:string,source:RuleSource,data:NonNullable<ReturnType<typeof policy>>):ConditionInstance{
  if(!data.duration)return data.condition;
  const current=clock?.(state,originId,recipientId,source);
  if(!current||current.kind!=='combat'||!state.some(a=>a.id===current.turnOwnerId))throw Error('Missing authoritative native condition clock');
  if(data.duration.kind==='sustained'){
   const sustainClock=startTurnSustainClock(originId,data.duration.maximumSeconds/6,current.turnOwnerId===originId);
   return {...data.condition,...(data.condition.name==='Fascinated'?{vsId:originId}:{}),sustainClock,sustainSourceKind:'spell',sustainedSpell:source.name,durationRounds:sustainClock.remainingEnds,expiresOnId:originId,expiresAt:'end'};
  }
  const duration=bindDurationTemplate(data.duration,{originId,recipientId,clock:current});
  if(duration.kind!=='turns')throw Error('Condition duration is not a supported native turn clock');
  // Use the existing live condition fields. tickConditionDurations already
  // delegates these to advanceDuration; no extra group or timer is registered.
  return {...data.condition,...(data.condition.name==='Fascinated'?{vsId:originId}:{}),durationRounds:duration.remaining,expiresOnId:duration.actorId,expiresAt:duration.boundary};
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation,settling=false){
  const context=v.action.context,instance=context.instance,data=policy(withOriginClassDC(v.effect.data,state,context.actorId));
  const registered=lookup(v.action.definition.id);
  if(!data||(data.carryHpLoss||data.ifDamaged)!==!!v.effect.read||data.carryHpLoss&&v.effect.read?.output!=='hp-lost'||data.ifDamaged&&v.effect.read?.output!=='damage'||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(v.action.definition))||
   data.recipient==='recipient'&&(v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId))||data.recipient==='origin'&&(v.effect.scope==='target'||v.targetId!==undefined))throw Error('Invalid condition invocation');
  const recipientId=data.recipient==='origin'?context.actorId:v.targetId!;
  const recipient=target(state,context.actorId,recipientId,context.source,settling,!!data.lifetime||data.carryHpLoss);
  if(!recipient.defeated)materialize(state,context.actorId,recipientId,context.source,data);
  return {data,recipientId,instance};
 }
 function transition(state:readonly Combatant[],action:ActionDefinition,originId:string,recipientId:string,data:NonNullable<ReturnType<typeof policy>>,applicationId:string,transactionId:string,damage?:unknown){
  if(data.ifDamaged&&!nonnegative(damage))throw Error('Missing the damage before it');
  // One Sustain keeps the effect on everyone the casting reached.
  if(data.duration?.kind==='sustained')applicationId=JSON.stringify([transactionId,action.id]);
  // The area of the same cast holds it, under that area's own name (nativePrimitiveTerrain.ts).
  if(data.heldBy){
   const area=action.effects.filter(e=>e.type==='primitive.native-terrain');
   if(area.length!==1)throw Error('Missing the area that holds');
   applicationId=JSON.stringify([transactionId,area[0].id]);
  }
  const recipient=target(state,originId,recipientId,action.source,true,!!data.lifetime||data.carryHpLoss);
  // A paid simultaneous area has already validated its living recipients.
  // If its preceding damage defeats one, skip that rider, not the cast.
  if(recipient.defeated||data.ifDamaged&&!damage||data.ifMetal&&!metalClad(recipient))return {state:[...state],applied:false};
  const traits=[...(action.traits.action??[]),...(action.traits.spell??[]),...(action.traits.effect??[])].map(t=>t.id);
  if(explicitEffectTraitImmunities(recipient,traits,actionEffectTargeting(action),state.find(c=>c.id===originId)).length||explicitConditionImmunity(recipient,data.condition))
   return {state:[...state],applied:false};
  let condition=materialize(state,originId,recipientId,action.source,data);
  // The same registered traits that gate the grant remain attached to the
  // live condition for later effect-based checks. No inference from labels.
  if(traits.length)condition={...condition,effectTraits:[...new Set(traits)].sort()};
  if(projectGrant)condition=projectGrant(state,recipient,condition);
  if(data.lifetime){
   const parentId=JSON.stringify([transactionId,data.lifetime.effectId,recipientId]);
   const link=data.lifetime;
   const name='damageType' in link?'Persistent Damage':link.conditionName;
   const effective='conditionName' in link&&link.effective===true;
   const parent=recipient.conditions.find(c=>c.name===name&&(effective||c.sourceId===originId&&c.applicationId===parentId)&&(!('damageType' in link)||c.damageType?.toLowerCase()===link.damageType)&&(c.value??1)>0);
   if(!parent)return {state:[...state],applied:false};
   condition=effective?{...condition,expiresWhileCondition:name}:{...condition,expiresWithCondition:{name,sourceId:originId,applicationId:parentId,...('damageType' in link?{damageType:link.damageType}:{})}};
  }
  const grants:ConditionInstance[]=[condition];
  let baseState=state;
  if(data.wakeAsleepParalyzedRounds&&recipient.conditions.some(c=>c.name==='Unconscious')){
   baseState=state.map(a=>a.id===recipientId?{...a,conditions:a.conditions.filter(c=>c.name!=='Unconscious')}:a);
   grants.push({name:'Paralyzed',durationRounds:data.wakeAsleepParalyzedRounds,expiresOnId:originId,expiresAt:'start'});
  }
  const next=settleCombatConditionGrants(baseState,recipientId,grants,{sourceId:originId,applicationId},false,nowSeconds);
  const settled=isCommandedCondition(condition.name)?next.map(a=>a.id===recipientId&&a.conditions.some(c=>c.name===condition.name&&c.applicationId===applicationId)?{...a,reactionAvailable:false}:a):next;
  return {state:settled,applied:settled.find(a=>a.id===recipientId)!.conditions.some(c=>c.name===data.condition.name&&c.sourceId===originId&&c.applicationId===applicationId)};
 }
 // This is actual vitality loss, not a second damage packet. Only a reviewed
 // numeric chain records the additional evidence; ordinary condition receipts stay unchanged.
 function loss(before:readonly Combatant[],after:readonly Combatant[],id:string,prior:unknown){
  if(!nonnegative(prior))throw Error('Missing prior HP loss');
  const a=before.find(c=>c.id===id),b=after.find(c=>c.id===id);
  if(!a||!b)throw Error('Missing condition vitality recipient');
  const hpLost=Math.max(0,a.currentHp-b.currentHp),totalHpLost=prior+hpLost;
  if(!nonnegative(totalHpLost))throw Error('Invalid cumulative HP loss');
  return {priorHpLost:prior,hpLost,totalHpLost};
 }
 const handler:PrimitiveNativeContract<Combatant[],NativeConditionReview>['handler']={
  type,targetScoped:true,numericInput:true,numericOutputs:['hp-lost','total-hp-lost'],
  readNumericOutputs(v,changes){
   const matches=changes.filter(c=>c.id===v.occurrenceId+':condition'&&c.type===type&&c.entityId===v.targetId&&c.source.id===v.action.definition.source.id);
   const d=matches[0]?.data;
   if(matches.length!==1||!d||d.effectId!==v.effect.id||!nonnegative(d.hpLost)||!nonnegative(d.totalHpLost))throw Error('Missing exact condition HP-loss receipt');
   return {'hp-lost':d.hpLost,'total-hp-lost':d.totalHpLost};
  },
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-condition-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v){
   const {data,recipientId,instance}=invoke(state,v,true);
   const applicationId=v.occurrenceId;
   const result=transition(state,v.action.definition,v.action.context.actorId,recipientId,data,applicationId,instance.rootId,v.inputValue);
   return {status:'continue',events:[],trace:[],changes:[{id:applicationId+':condition',type,entityId:recipientId,source:v.action.definition.source,
    data:{actionId:v.action.definition.id,effectId:v.effect.id,transactionId:instance.rootId,originId:v.action.context.actorId,applied:result.applied,...(data.carryHpLoss?loss(state,result.state,recipientId,v.inputValue):{}),...(data.ifDamaged?{priorDamage:v.inputValue as number}:{})}}]};
  }
 };
 return {contract:{
  handler,fanout:'independent',lifetimeInput:{producerTypes:['damage.apply','condition.apply']},
  bind(op,review,authority,_prior,lifetimeProducer){
   if(review.action.source.kind==='hazard'&&(!environmentalOrigins||authority?.environmentalCondition!==true||op.data.recipient!=='recipient'||op.data.duration!=null||op.data.durationBinding!==undefined||op.data.lifetimeBinding!==undefined||op.data.valueBinding!==undefined))return {ok:false,reason:'Reviewed ordinary environmental condition authority required'};
   return bindReviewedConditionOperation(op,authority,!!clock,lifetimeProducer);
  }

 },mutate(state,change:StateChange){
  const d=change.data;
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','originId','applied',...(isRecord(d)&&Object.hasOwn(d,'priorHpLost')?['priorHpLost','hpLost','totalHpLost']:[]),...(isRecord(d)&&Object.hasOwn(d,'priorDamage')?['priorDamage']:[])])||
   ![d.actionId,d.effectId,d.transactionId,d.originId].every(isNonemptyString)||typeof d.applied!=='boolean')throw Error('Invalid native condition change');
  const action=lookup(d.actionId as string),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type),data=policy(withOriginClassDC(effect?.data,state,String(d.originId)));
  const applicationId=JSON.stringify(effect?.scope==='target'?[d.transactionId,d.effectId,change.entityId]:[d.transactionId,d.effectId]);
  if(!action||!effect||!data||!equalJson(json(action.source),json(change.source))||change.id!==applicationId+':condition'||
   data.recipient==='origin'&&d.originId!==change.entityId)throw Error('Unbound condition change identity');
  const result=transition(state,action,d.originId as string,change.entityId,data,applicationId,d.transactionId as string,d.priorDamage);
  if(result.applied!==d.applied||data.ifDamaged!==Object.hasOwn(d,'priorDamage')||data.carryHpLoss!==Object.hasOwn(d,'priorHpLost'))throw Error('Condition settlement evidence mismatch');
  if(data.carryHpLoss){const expected=loss(state,result.state,change.entityId,d.priorHpLost);if(expected.hpLost!==d.hpLost||expected.totalHpLost!==d.totalHpLost)throw Error('Condition HP-loss evidence mismatch');}
  return result.state;
 }};
}
