import {classFeatSpatialSaveModifiers} from '../combat/classFeatPassives';
import {checkCreatureLine} from '../combat/visibility';
import {relinquishedSaveModifiers} from '../../animistPractices';
import {esotericWardenBonusLeaf} from './priorityClassDefenses';
import {originScopedCheckModifiers} from './combatConditionModifiers';
import {auraSaveModifiers,type BannerGeometry} from './commanderBannerAura';
import type {Combatant,SaveKey,SpellEntry} from '../../../types/pf2e';
import type {ActionDefinition,Json,RandomSource,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import {createDamageWindows,damagePhase,type DamageDecision} from './nativeDamageWindows';
import {resolveNativeSaveResponses,saveResponseData,applyNativeSaveResponses,type SaveResponseContext} from './nativeSaveResponses';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import {equalJson,isJson,isRecord,isNonemptyString} from '../core/predicates';
import {applyIncapacitation,checkedDie,dieRollerFromRandom,evaluateCheckDegree} from '../resolution/checks';
import {getEffectiveSkill} from '../combat/statistics';
import {resolveSpellSave,type ScopedSpellCheckAdjustments} from './spellChecks';
import type {NumericModifier} from '../resolution/modifiers';
import {actionEffectTargeting,explicitEffectTraitImmunities} from './creatureImmunity';
import {resolveRolledEffectSave} from '../combat/statistics';
import {nextSaveModifiers} from './monsterHunter';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';

const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid save evidence');return v;};
const exact=(v:unknown,keys:string[]):v is Record<string,unknown>=>isRecord(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const stats=['fortitude','reflex','will'];
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
/** Distinct source domains share the native defender check, not spell rank
 * or spell-only adjustments. Class actions explicitly bind the actor's DC. */
export type NativeSaveReview=
 | {readonly castRank:number;readonly normalSpellSave:true;readonly normalClassSave?:never}
 | {readonly normalClassSave:true;readonly damaging:boolean;readonly normalSpellSave?:never;readonly castRank?:never};
export interface NativeSaveAuthority{
 /** This callback represents the native action owner's preflight of
  * targeting, immunity, fortune, roll consumption, and reaction windows.
  * Only a normal single d20 with no additional transitions is admitted. */
 readonly ordinaryRollAuthorized:true;
 readonly dc:number;
 /** When a delegated actor uses its controller's class statistic, the
  * source owner must be explicitly authorized by the action-specific port. */
 readonly classDcOwnerId?:string;
 /** Reviewed cast profile, supplied by the spell action owner after source/rank validation.
  * The compiled check's bound rank and traits remain authoritative. */
 readonly spellProfile?:Pick<SpellEntry,'publishedSpellSourceId'|'saveModifiers'|'damageFormula'|'damageComponents'|'persistentDamage'|'saveOutcomes'>;
 readonly adjustments?:ScopedSpellCheckAdjustments;
 readonly extra?:readonly NumericModifier[];
 /** The action owner offers save-response windows (Hero Points, save reactions, fortune). */
 readonly responseWindows?:boolean;
}
type Authorize=(state:readonly Combatant[],origin:Combatant,recipient:Combatant,source:RuleSource,statistic:SaveKey,invocation:EffectInvocation)=>NativeSaveAuthority|undefined;
export interface NativeEnvironmentalSaveReview {ordinaryEnvironmentalSave:true;damaging:boolean}
export interface EnvironmentalSaveAuthority {ordinaryRollAuthorized:true;dc:number;extra?:readonly NumericModifier[];effectClock?:CompiledEffectClockContext;responseWindows?:boolean}
type AuthorizeEnvironment=(state:readonly Combatant[],originId:string,recipient:Combatant,source:RuleSource,statistic:SaveKey)=>EnvironmentalSaveAuthority|undefined;
type SaveReview=NativeSaveReview|NativeEnvironmentalSaveReview;
type SourceAuthority={kind:'actor';authorize:Authorize;bannerGeometry?:BannerGeometry}|{kind:'environment';authorize:AuthorizeEnvironment};
const type='primitive.native-save';
/** A save response (Hero Point reroll, ancestry reaction or fortune) the recipient chose in the save window. */
export const NATIVE_SAVE_RESPONSE='primitive.native-save-response';
/** Every condition some result of this action gives. */
function conditionsGiven(definition:ActionDefinition):string[]{
 return [...new Set(definition.effects.flatMap(e=>(e.type==='primitive.native-condition'||e.type==='primitive.native-linked-condition')&&typeof e.data.name==='string'?[e.data.name]:[]))].sort();
}
const RESPONSE=NATIVE_SAVE_RESPONSE,PHASE='primitive-save-v1';
const validDC=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>0;
/** "A -2 circumstance penalty to this save", for a save the same action already made worse. */
const validPenalty=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=1&&x<=4;
function policy(v:unknown,environment=false){
 if(!isRecord(v)||!stats.includes(String(v.statistic))||!Array.isArray(v.traits)||!v.traits.every(isNonemptyString))return;
 const traits=[...v.traits] as string[],statistic=v.statistic as SaveKey;
 if(environment)return exact(v,['statistic','dc','traits','damaging'])&&validDC(v.dc)&&typeof v.damaging==='boolean'?{kind:'environment' as const,statistic,traits,dc:v.dc,damaging:v.damaging}:undefined;
 if(exact(v,['statistic','dc','traits','damaging'])&&v.dc==='class-dc'&&typeof v.damaging==='boolean')
  return {kind:'class' as const,statistic,traits,damaging:v.damaging};
 const alt=isRecord(v)&&Object.hasOwn(v,'alternativeSkill'),worse=isRecord(v)&&Object.hasOwn(v,'circumstancePenalty');
 if(!exact(v,['statistic','dc','rank','traits',...(alt?['alternativeSkill']:[]),...(worse?['circumstancePenalty']:[])])||worse&&!validPenalty(v.circumstancePenalty)||!(v.dc===null||validDC(v.dc))||
  typeof v.rank!=='number'||!Number.isSafeInteger(v.rank)||v.rank<1||v.rank>10||alt&&(v.alternativeSkill!=='acrobatics'||statistic!=='reflex'))return;
 return {kind:'spell' as const,statistic,traits,dc:v.dc,spell:{rank:v.rank,traits},...(alt?{alternativeSkill:'acrobatics' as const}:{}),...(worse?{circumstancePenalty:v.circumstancePenalty as number}:{})};
}
/** Produces native defender-oriented outcome events. The existing registry
 * owns dependent effect selection, target occurrence identity and replay.
 * No independent branch interpreter or extra save mutation. */
export function nativePrimitiveSave(lookup:(actionId:string)=>ActionDefinition|undefined,authorize:Authorize,bannerGeometry?:BannerGeometry):PrimitiveNativeContract<Combatant[],NativeSaveReview>{
 return nativeSaveContract(lookup,{kind:'actor',authorize,bannerGeometry});
}
export function nativePrimitiveEnvironmentalSave(lookup:(actionId:string)=>ActionDefinition|undefined,authorize:AuthorizeEnvironment):PrimitiveNativeContract<Combatant[],NativeEnvironmentalSaveReview>{
 return nativeSaveContract(lookup,{kind:'environment',authorize});
}
function nativeSaveContract(lookup:(actionId:string)=>ActionDefinition|undefined,sourceAuthority:SourceAuthority):PrimitiveNativeContract<Combatant[],SaveReview>{
 const environmental=sourceAuthority.kind==='environment';
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const data=policy(v.effect.data,environmental),context=v.action.context,instance=context.instance;
  const registered=lookup(v.action.definition.id);
  const origin=state.find(a=>a.id===context.actorId),recipient=state.find(a=>a.id===v.targetId);
  if(!data||!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(v.action.definition))||
   new Set(state.map(a=>a.id)).size!==state.length||v.effect.scope!=='target'||!v.targetId||!context.targetIds.includes(v.targetId)||
   !recipient||recipient.defeated||!Number.isSafeInteger(recipient.saves?.[data.statistic])||
   (environmental?(!!origin||registered.source.kind!=='hazard'||!!explicitEffectTraitImmunities(recipient,data.traits,actionEffectTargeting(v.action.definition),origin).length):
     (!origin||origin.defeated||!Number.isSafeInteger(origin.level)||!Number.isSafeInteger(recipient.level)||(!v.effect.when||!registered.effects.some(e=>e.type==='recipient.eligibility'))&&!!explicitEffectTraitImmunities(recipient,data.traits,actionEffectTargeting(v.action.definition),origin).length)))
   throw Error('Unbound or unsupported native save scope');
  if(sourceAuthority.kind==='environment'){
   const authority=sourceAuthority.authorize(state,context.actorId,recipient,registered.source,data.statistic);
   if(data.kind!=='environment'||authority?.ordinaryRollAuthorized!==true||authority.dc!==data.dc)throw Error('Missing authoritative environmental save DC');
   return {data,origin:undefined,recipient,instance,authority,originId:context.actorId} as const;
  }
  if(!origin||data.kind==='environment')throw Error('Missing native save origin');
  const authority=sourceAuthority.authorize(state,origin,recipient,context.source,data.statistic,v);
  const dcOwner=authority?.classDcOwnerId?state.find(a=>a.id===authority.classDcOwnerId&&a.id===origin.masterCombatantId):origin;
  if(!authority||authority.ordinaryRollAuthorized!==true||!validDC(authority.dc)||
   (data.kind==='spell'?(context.source.kind!=='spell'||data.dc!==null&&data.dc!==authority.dc):(!['class','feat'].includes(context.source.kind)||origin.side!=='pc'||dcOwner?.side!=='pc'||dcOwner.classDC!==authority.dc||authority.adjustments?.beforeRoll!==undefined||authority.adjustments?.ephemeral!==undefined)))
   throw Error('Missing native save authority or conflicting DC');
  return {data,origin,recipient,instance,authority,originId:origin.id} as const;
 }
 function run(state:readonly Combatant[],v:EffectInvocation,rng:RandomSource,decisions:readonly DamageDecision[]):{resolution:{status:'continue';outcome:typeof degrees[number];changes:StateChange[];trace:[];events:RuleEvent[]}}{
   const {data,origin,recipient,instance,authority,originId}=invoke(state,v);
   if(explicitEffectTraitImmunities(recipient,data.traits,actionEffectTargeting(v.action.definition),origin).length)throw Error('Immune recipient reached native save');
   const geometry=sourceAuthority.kind==='actor'?sourceAuthority.bannerGeometry:undefined;
   const baseExtra=[...(authority.extra??[]),...('circumstancePenalty' in data&&data.circumstancePenalty?[{source:v.action.definition.source.id,value:-data.circumstancePenalty,type:'circumstance' as const}]:[]),...relinquishedSaveModifiers(recipient,v.action.definition.effects),...(sourceAuthority.kind==='actor'?auraSaveModifiers(state,recipient,data.statistic,data.traits,sourceAuthority.bannerGeometry):[]),...(geometry?classFeatSpatialSaveModifiers(state,recipient,data.statistic,data.traits,actionEffectTargeting(v.action.definition)==='area',(a,b)=>!checkCreatureLine(a,b,geometry.tileMap).blocked):[])];
   const roll=dieRollerFromRandom(rng),enabled=authority.responseWindows===true;
   const windows=enabled?createDamageWindows({id:instance.rootId,actorId:originId,actionId:instance.actionId,targetIds:[recipient.id]},decisions,0,undefined,v.occurrenceId):undefined;
   const inflicts=conditionsGiven(v.action.definition),responseContext:SaveResponseContext={save:data.statistic,traits:data.traits,originId,...(inflicts.length?{inflicts}:{}),magical:data.kind==='spell'||data.traits.includes('magical'),...(data.kind==='spell'?{spell:true,harmful:v.action.definition.effects.some(e=>e.type.includes('damage')),turnOwnerId:originId}:data.kind==='environment'&&data.traits.includes('haunt')?{sourceKind:'haunt' as const}:{}),
    ...(v.action.definition.effects.every(e=>e===v.effect||e.id===v.effect.id||e.type==='primitive.native-condition')?{putOff:{castId:instance.rootId}}:{})};
   const resolve=(recipient:Combatant,natural:number,responseExtra:readonly NumericModifier[])=>{const extra=[...baseExtra,...responseExtra];const r=data.kind==='environment'?resolveRolledEffectSave(recipient,data.statistic,natural,authority.dc,data.traits,extra,undefined,{damaging:data.damaging,effectClock:'effectClock' in authority?authority.effectClock:undefined,magical:data.traits.includes('magical')}):(()=>{
    if(!origin)throw Error('Missing native save origin');
    const adjustments='adjustments' in authority?authority.adjustments:undefined;
    if(data.kind==='spell'){
     const profile='spellProfile' in authority?authority.spellProfile:undefined;
     if(profile&&profile.publishedSpellSourceId!==v.action.definition.source.id)throw Error('Unbound spell save profile');
     const save=resolveSpellSave(origin,recipient,{...profile,...data.spell},data.statistic,natural,authority.dc,extra,adjustments);
     if(!('alternativeSkill' in data)||!data.alternativeSkill)return save;
     // "A Reflex save or an Acrobatics check": the creature uses the better statistic.
     const skill=getEffectiveSkill(recipient,data.alternativeSkill,adjustments?.effectClock),total=natural+skill;
     return total>save.rollTotal?{...save,rollTotal:total,degree:evaluateCheckDegree(natural,total,authority.dc),statistic:data.alternativeSkill}:save;
    }
    const check=resolveRolledEffectSave(recipient,data.statistic,natural,authority.dc,data.traits,[...extra,...nextSaveModifiers(recipient,origin.id),...originScopedCheckModifiers(recipient,data.statistic,origin.id,data.traits,data.traits.includes('magical'))],origin.traits,{...adjustments,originId:origin.id,damaging:data.damaging,magical:data.traits.includes('magical')});
    // Nonspell incapacitation uses the generating creature's level, not a
    // synthetic spell rank. Only the explicit trait governs this step.
    const adjusted=applyIncapacitation({traits:data.traits.includes('incapacitation')?['incapacitation']:[],source:{kind:'non-spell',generatingLevel:origin.level},targetLevel:recipient.level,checkRole:'target-resisting'},check.degree);
    if(adjusted.eligibility==='unknown')throw Error('Unresolved class ability incapacitation');
    return {...check,...adjusted};
   })();return {...r,natural,dc:authority.dc};};
   const result=resolveNativeSaveResponses(recipient,responseContext,(subject,natural,extra)=>resolve(subject,natural,extra),roll,windows,enabled,state,sourceAuthority.kind==='actor'?sourceAuthority.bannerGeometry?.tileMap:undefined);
   windows?.finish();
   const natural=result.natural,responses:Record<string,Json>={...saveResponseData(result),...(!environmental&&(nextSaveModifiers(recipient,originId).length||esotericWardenBonusLeaf(recipient,originId,'save'))?{nextSaveSpentAgainst:originId}:{})};
   if(!Number.isSafeInteger(result.rollTotal)||!degrees.includes(result.degree))throw Error('Unresolved native save');
   const changes:StateChange[]=Object.keys(responses).length?[{id:v.occurrenceId+':save-response',type:RESPONSE,entityId:recipient.id,source:v.action.definition.source,data:{statistic:data.statistic,traits:data.traits,magical:responseContext.magical,...(responseContext.spell?{spell:true}:{}),...(responses.rootMagicSpent&&responseContext.sourceKind?{sourceKind:responseContext.sourceKind}:{}),...(responses.saveReroll||responses.spellRetaliationDegree||responses.captureMagicDegree?{originId,inflicts}:{}),...(responses.captureMagicDegree?{harmful:responseContext.harmful===true}:{}),responses}}]:[];
   return {resolution:{status:'continue' as const,outcome:result.degree,changes,trace:[],events:[{
    id:v.occurrenceId+':check',type:'check.degree' as const,transactionId:instance.rootId,actorId:originId,actionId:instance.actionId,instance,targetIds:[recipient.id],
    data:{subjectId:recipient.id,statistic:'statistic' in result&&typeof result.statistic==='string'?result.statistic:data.statistic,natural,dc:authority.dc,total:result.rollTotal,degree:result.degree,...responses}
   }]}};
 }
 return {fanout:'independent',handler:{
  type:environmental?'primitive.native-environment-save':type,targetScoped:true,repeatedTargetScoped:true,outcomes:degrees,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:environmental?'environment-save-preflight':'primitive-save-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,rng){
   const {authority}=invoke(state,v);
   if(authority.responseWindows!==true)return run(state,v,rng,[]).resolution;
   return damagePhase(PHASE,rng,(r,decisions)=>{const out=run(state,v,r,decisions);return {...out.resolution,changes:out.resolution.changes};},[],[],false);
  },
  resume(state,v,value,decision,rng){
   const saved=value as unknown as {kind:string;tape:number[];decisions:DamageDecision[]};
   if(saved?.kind!==PHASE||!Array.isArray(saved.tape)||!Array.isArray(saved.decisions))throw Error('Invalid save response continuation');
   return damagePhase(PHASE,rng,(r,decisions)=>run(state,v,r,decisions).resolution,saved.tape,[...saved.decisions,{windowId:decision.windowId,choiceId:decision.choiceId}],false);
  }
 },bind(op,review,authority){
  const d=op.data;
  const altSkill=isRecord(d)&&Object.hasOwn(d,'alternativeSkill'),worse=isRecord(d)&&Object.hasOwn(d,'circumstancePenalty');
  if(!authority||!exact(d,['actor','statistic','basic','dc',...(altSkill?['alternativeSkill']:[]),...(worse?['circumstancePenalty']:[])])||worse&&(!validPenalty(d.circumstancePenalty)||!('normalSpellSave' in authority))||altSkill&&(d.alternativeSkill!=='acrobatics'||environmental||'normalClassSave' in authority&&authority.normalClassSave===true)||d.actor!=='recipient'||typeof d.basic!=='boolean'||!stats.includes(String(d.statistic))||!isRecord(d.dc))
   return {ok:false,reason:'Only independently reviewed ordinary saves supported'};
  if(environmental){
   const traits=[...(review.action.traits.action??[]),...(review.action.traits.effect??[])];
   if(!('ordinaryEnvironmentalSave' in authority)||authority.ordinaryEnvironmentalSave!==true||review.action.source.kind!=='hazard'||!exact(d.dc,['kind','value'])||d.dc.kind!=='literal'||!validDC(d.dc.value)||traits.some(t=>t.parameter!==undefined))
    return {ok:false,reason:'Reviewed fixed-DC environmental save required'};
   const data={statistic:d.statistic,dc:d.dc.value,traits:[...new Set(traits.map(t=>t.id))],damaging:authority.damaging};
   return policy(data,true)?{ok:true,data}:{ok:false,reason:'Invalid environmental save profile'};
  }
  if('ordinaryEnvironmentalSave' in authority)return {ok:false,reason:'Environmental authority cannot bind actor save'};
  if(authority.normalClassSave===true){
   if(!['class','feat'].includes(review.action.source.kind)||!exact(d.dc,['kind'])||d.dc.kind!=='class-dc'||review.action.traits.spell?.length)
    return {ok:false,reason:'Class save requires explicit source-owned class DC'};
   const traits=[...(review.action.traits.action??[]),...(review.action.traits.effect??[])];
   if(traits.some(t=>t.parameter!==undefined))return {ok:false,reason:'Parameterized class traits require native binding'};
   const data={statistic:d.statistic,dc:'class-dc',traits:[...new Set(traits.map(t=>t.id))],damaging:authority.damaging};
   return policy(data)?{ok:true,data}:{ok:false,reason:'Invalid class save profile'};
  }
  if(authority.normalSpellSave!==true||review.action.source.kind!=='spell'||
   !(exact(d.dc,['kind'])&&d.dc.kind==='reviewed-dc'||exact(d.dc,['kind','value'])&&d.dc.kind==='literal'&&validDC(d.dc.value)))
   return {ok:false,reason:'Spell save requires spell rank and reviewed spell DC'};
  const traits=review.action.traits.spell??[];
  if(traits.some(t=>t.parameter!==undefined))return {ok:false,reason:'Parameterized spell traits require native binding'};
  const data={statistic:d.statistic,dc:d.dc.kind==='literal'?d.dc.value as number:null,rank:authority.castRank,traits:traits.map(t=>t.id),...(altSkill?{alternativeSkill:d.alternativeSkill}:{}),...(worse?{circumstancePenalty:d.circumstancePenalty}:{})};
  if(!policy(data))return {ok:false,reason:'Invalid spell save profile'};
  return {ok:true,data};
 }};
}

/** Replay a recorded save response against the recipient. */
export function applyNativeSaveResponseChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data;
 const spell=d.spell===true,capture=isRecord(d.responses)&&d.responses.captureMagicDegree!==undefined,rerolled=isRecord(d.responses)&&(d.responses.saveReroll!==undefined||d.responses.spellRetaliationDegree!==undefined||capture);
 if(change.type!==RESPONSE||!exact(d,['statistic','traits','magical','responses',...(spell?['spell']:[]),...(d.sourceKind===undefined?[]:['sourceKind']),...(rerolled?['originId','inflicts']:[]),...(capture?['harmful']:[])])||capture&&(!spell||typeof d.harmful!=='boolean')||rerolled&&(!isNonemptyString(d.originId)||!Array.isArray(d.inflicts)||!d.inflicts.every(isNonemptyString))||d.sourceKind!==undefined&&(d.sourceKind!=='haunt'||change.source.kind!=='hazard')||!stats.includes(String(d.statistic))||!Array.isArray(d.traits)||!d.traits.every(isNonemptyString)||typeof d.magical!=='boolean'||!isRecord(d.responses))throw Error('Invalid save response receipt');
 return [...applyNativeSaveResponses(state,change.entityId,{save:d.statistic as SaveKey,traits:d.traits as string[],magical:d.magical,...(spell?{spell:true}:{}),...(d.sourceKind==='haunt'?{sourceKind:'haunt' as const}:{}),...(rerolled?{originId:d.originId as string,inflicts:d.inflicts as string[]}:{}),...(capture?{harmful:d.harmful===true,turnOwnerId:d.originId as string}:{})},d.responses as Record<string,Json>,true)];
}
