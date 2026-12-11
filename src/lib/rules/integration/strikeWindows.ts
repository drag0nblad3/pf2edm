import {INTERCEPT_CHANGE,INTERCEPT_CLEAR,applyInterceptChange,interceptRecipient,interceptClearChange,rawPhysicalInterceptPackets} from './guardianIntercept';
import {planHostileConditionExpiry} from './hostileConditionExpiry';
import {redirectDamageRecipient,rawPhysicalRedirectPackets} from './damageRedirection';
import {defensiveCandidates,applyDefensiveReaction,applyCringePenalty} from './strikeDefensiveReactions';
import {STRIKE_SPLASH,applyStrikeSplashChange,type StrikeSplashFollowup} from './strikeSplashSettlement';
import {AUTHORED_NPC_STOCK,applyAuthoredNpcStockChange} from './npcAttackStock';
export {defensiveCandidates,applyDefensiveReaction} from './strikeDefensiveReactions';
import {settleSplashQueue} from './strikeSplashWindows';
import {nativeRegenerationIssue,staticRegenerationAuthorityKey} from './nativeRegenerationAuthority';
import {phaseFamiliarCandidate} from './witchHexEffects';
import {magicShieldHardnessFor} from './magicShieldBlock';
import { scopedModifierValue } from '../imports/scopedModifiers';
import type { Combatant } from '../../../types/pf2e';
import type { ActionInstance,EventResolution,Json,RandomSource,ReactionChoice,ReactionDecision,RuleEvent,StateChange } from '../core/contracts';
import type { PreparedAction } from '../core/actionResolver';
import { createReactionDriver } from '../resolution/reactions.mjs';
import { applyChanges } from '../core/transactions';
import { hasCondition,getEffectiveAC } from '../../combatEngine';
import { effectiveShieldHardness } from '../../playerRules';
import {resolveCombatDamageMitigation} from './combatDamage';
import { dieRollerFromRandom } from '../resolution/checks';
import { STRIKE,HUNTERS_AIM,strikeSource,resolvePilotStrike,settlePendingStrikeRoll,finishStrikeCheck,finishStrikeDamage,applyStrikeChange,strikePilotIssues,type StrikeGeometry,type PendingStrikeDamage,type PendingStrikeCheck } from './atomicStrike';

export type StrikeInput={instance:ActionInstance;targetId:string;weaponId:string;nonlethal?:boolean;damageTypeChoice?:string;parentEventId?:string;activity?:{map:number;deferMap:boolean;penalty:number;collectDamage:boolean;combinedDamageWindow?:boolean;offGuard?:boolean;damageContributions?:import('./strikeContributions').StrikeDamageContributions}};
type SplashPhase={input:StrikeInput;followup:StrikeSplashFollowup;reactorId:string};
type Phase=(SplashPhase&{kind:'splash-familiar'})|(SplashPhase&{kind:'splash-ferocity'})|{kind:'targeting';input:StrikeInput;reactionPaid:boolean}|{kind:'intercept'|'redirect'|'cringe';input:StrikeInput;plan:PendingStrikeDamage}|{kind:'phase-familiar';input:StrikeInput;plan:PendingStrikeDamage;reactorId:string}|{kind:'damage';input:StrikeInput;plan:PendingStrikeDamage;blockHardness?:number;magicShieldHardness?:number}|{kind:'hero'|'reactive-shield';input:StrikeInput;plan:PendingStrikeCheck};
export type PhaseResult={status:'finished';changes:readonly StateChange[];events:readonly RuleEvent[];trace:readonly [];collected?:PendingStrikeDamage}|{status:'window';event:RuleEvent;continuation:Json;changes:readonly StateChange[];events:readonly RuleEvent[];trace:readonly []};
const target=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
const event=(input:StrikeInput,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({
 id:input.instance.id+':window:'+type+':'+String(data.window),type,transactionId:input.instance.rootId,actorId:input.instance.actorId,actionId:STRIKE,targetIds:[input.targetId],instance:input.instance,
 ...(input.parentEventId?{parentEventId:input.parentEventId}:{}),data,
});
const mutateStrike=(s:readonly Combatant[],c:StateChange,geometry?:StrikeGeometry)=>{
 if(c.type===INTERCEPT_CHANGE||c.type===INTERCEPT_CLEAR){if(!geometry)throw Error('Missing intercept geometry');return applyInterceptChange(s,c,geometry);}
 if(c.type===STRIKE_SPLASH){if(!geometry)throw Error('Missing splash geometry');return applyStrikeSplashChange(s,c,geometry);}
 if(c.type===AUTHORED_NPC_STOCK){if(!geometry)throw Error('Missing authored stock geometry');return applyAuthoredNpcStockChange(s,c,geometry);}
 return applyStrikeChange(s,c,geometry?.regeneration,geometry?.encounter.id,geometry);
};
const apply=(state:readonly Combatant[],changes:readonly StateChange[],geometry?:StrikeGeometry)=>applyChanges([...state],changes,(s,c)=>mutateStrike(s,c,geometry),new Set());
const change=(id:string,type:string,entityId:string,data:StateChange['data']):StateChange=>({id,type,entityId,source:strikeSource,data});
function finishDamageAndSplash(state:readonly Combatant[],input:StrikeInput,plan:PendingStrikeDamage,geometry:StrikeGeometry,random:RandomSource,priorChanges:readonly StateChange[]=[],priorEvents:readonly RuleEvent[]=[]):PhaseResult{
 const done=finishStrikeDamage(state,input.instance,plan,random,geometry.regeneration);
 const changes=[...priorChanges,...done.changes],events=[...priorEvents,...done.events.map(e=>input.parentEventId?{...e,parentEventId:input.parentEventId}:e)];
 return plan.splashFollowup?settleSplashQueue(done.state,input,plan.splashFollowup,geometry,random,changes,events):{status:'finished',changes,events,trace:[]};
}
function settleDamageWindows(state:readonly Combatant[],input:StrikeInput,plan:PendingStrikeDamage,geometry:StrikeGeometry,random:RandomSource,priorChanges:readonly StateChange[],priorEvents:readonly RuleEvent[],skipFamiliar=false,skipIntercept=false):PhaseResult{
 if(!skipIntercept&&geometry.defensiveWindows&&!geometry.regeneration?.grants.length&&!geometry.reviewedAuras&&!geometry.reviewedStrikeRiders&&!geometry.legacyDynamicStrike&&input.instance.mode==='ordinary'&&input.instance.actionId===STRIKE&&!input.activity&&!plan.persistent.length&&!plan.boneArmor&&!plan.splashFollowup&&!plan.damageSource?.physicalDefenseAlternative&&rawPhysicalRedirectPackets(plan.packets)){
  const trigger=event(input,'damage.before',{window:'redirect',responsePolicy:'first-accepted',packets:json(plan.packets),amount:plan.packets.reduce((n,p)=>n+p.amount,0)});
  if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'redirect',input,plan}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 const defender=target(state,plan.targetId)!;
 const mitigated=resolveCombatDamageMitigation(state,defender,{targetId:plan.targetId,rawDamage:0,damageType:plan.damageType,isCrit:plan.critical,extra:{packets:plan.packets,attackerId:plan.attackerId,physicalAttack:true,strike:true,criticalAttack:plan.criticalAttack??plan.critical,damageSource:plan.damageSource}});
 // Ordinary direct damage is redirected before the original target's IWR/hardness is spent.
 if(!skipIntercept&&input.instance.mode==='ordinary'&&input.instance.actionId===STRIKE&&!input.activity&&!plan.splashFollowup&&!plan.persistent.length&&!plan.boneArmor&&!plan.affliction&&!plan.damageSource?.physicalDefenseAlternative&&rawPhysicalInterceptPackets(plan.packets)){
  const trigger=event(input,'damage.before',{window:'intercept',packets:json(plan.packets),amount:plan.packets.reduce((n,p)=>n+p.amount,0)});
  if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'intercept',input,plan}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 const fam=skipFamiliar||!geometry.defensiveWindows||input.instance.mode!=='ordinary'&&!(input.instance.mode==='subordinate'&&input.activity&&!input.activity.collectDamage)?undefined:phaseFamiliarCandidate(state,plan.targetId);
 if(fam&&plan.packets.some(p=>p.amount>0)){
  const e=event(input,'damage.before',{window:'phase-familiar',amount:plan.packets.reduce((n,p)=>n+p.amount,0)});
  return {status:'window',event:e,continuation:json({kind:'phase-familiar',input,plan,reactorId:fam.caster.id}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 const trigger=event(input,'damage.before',{window:'damage',packets:json(mitigated.mitigatedPackets),critical:plan.critical,amount:mitigated.total,...(plan.damageSource?.magical===true?{magical:true}:{})});
 if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'damage',input,plan,blockHardness:effectiveShieldHardness(defender),magicShieldHardness:magicShieldHardnessFor(defender)}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 const ferocityTrigger=event(input,'damage.before',{window:'ferocity',amount:mitigated.total,critical:plan.critical,nonlethal:plan.nonlethal===true});
 if(defensiveCandidates(state,ferocityTrigger,geometry).length)return {status:'window',event:ferocityTrigger,continuation:json({kind:'damage',input,plan}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 return finishDamageAndSplash(state,input,plan,geometry,random,priorChanges,priorEvents);
}
function rollPhase(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry,random:RandomSource,dodge:boolean,reactionPaid:boolean):PhaseResult{
 const result=resolvePilotStrike(state,input.instance,input.targetId,input.weaponId,geometry,random,{dodge,deferCheck:true,reactionPaid,nonlethal:input.nonlethal,damageTypeChoice:input.damageTypeChoice,individualDamageWindow:!!input.activity&&(!input.activity.collectDamage||input.activity.combinedDamageWindow===true),...(input.activity?{mapOverride:input.activity.map,deferMap:input.activity.deferMap,attackBonusMod:input.activity.penalty,activityOffGuard:input.activity.offGuard===true,damageContributions:input.activity.damageContributions}:{})});
 const events=result.events.map(e=>input.parentEventId?{...e,parentEventId:input.parentEventId}:e);
 if(!result.checkPlan)return {status:'finished',changes:result.changes,events,trace:[]};
 const next=outcomePhase(result.state,input,result.checkPlan,geometry,random,true);
 return {...next,changes:[...result.changes,...next.changes],events:[...events,...next.events]};
}
function outcomePhase(state:readonly Combatant[],input:StrikeInput,plan:PendingStrikeCheck,geometry:StrikeGeometry,random:RandomSource,allowHero:boolean):PhaseResult{
 const degree=settlePendingStrikeRoll(plan).degree;
 if(allowHero&&!plan.fortune&&(degree==='failure'||degree==='criticalFailure')){
   const trigger=event(input,'check.degree',{window:'hero',natural:plan.natural,total:plan.natural+plan.bonus,fortune:plan.fortune,degree});
   if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'hero',input,plan}),changes:[],events:[],trace:[]};
 }
 if(degree==='success'||degree==='criticalSuccess'){
   const weapon=plan.attacker.weapons.find(w=>w.id===plan.weaponId)!;
   const trigger=event(input,'check.degree',{window:'reactive-shield',degree:degree==='criticalSuccess'?'critical-success':degree,melee:!weapon.isRanged});
   if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'reactive-shield',input,plan}),changes:[],events:[],trace:[]};
 }
 return settleCheck(state,input,plan,geometry,random);
}
function settleCheck(state:readonly Combatant[],input:StrikeInput,check:PendingStrikeCheck,geometry:StrikeGeometry,random:RandomSource):PhaseResult{
 const result=finishStrikeCheck(state,input.instance,check,geometry,random,true);
 const plan=result.damagePlan;
 const events=result.events.map(e=>input.parentEventId?{...e,parentEventId:input.parentEventId}:e);
 if(!plan)return result.splashFollowup?settleSplashQueue(result.state,input,result.splashFollowup,geometry,random,result.changes,events):{status:'finished',changes:result.changes,events,trace:[]};
 // Paired activities settle damage once under the parent. Child checks,
 // fortune, MAP, and hit riders still execute normally.
 const rawTotal=plan.packets.reduce((n,p)=>n+p.amount,0);
 if(plan.critical&&rawTotal>0){
   const cringeTrigger=event(input,'damage.before',{window:'cringe',amount:rawTotal,critical:true});
   if(defensiveCandidates(result.state,cringeTrigger,geometry).length)
     return {status:'window',event:cringeTrigger,continuation:json({kind:'cringe',input,plan}),changes:result.changes,events:events.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 if(input.activity?.collectDamage)return {status:'finished',changes:result.changes,events:events.filter(e=>e.type!=='damage.before'),trace:[],collected:plan};
 return settleDamageWindows(result.state,input,plan,geometry,random,result.changes,events);
}
export function beginStrikePhase(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry,random:RandomSource,alreadyPaidReaction=false):PhaseResult{
 const reaction=input.instance.mode==='reaction';
 if(alreadyPaidReaction&&!reaction)throw Error('Prepaid reaction requires a reaction child');
 const issues=strikePilotIssues(state,input.instance.actorId,input.targetId,input.weaponId,geometry,input.instance.mode,0,alreadyPaidReaction,input.instance.actionId,!!input.activity&&(!input.activity.collectDamage||input.activity.combinedDamageWindow===true));
 if(issues.length)throw Error(issues.join('; '));
 // Every admitted Strike is a hostile action, even when its check misses.
 const expiry=planHostileConditionExpiry(state,input.instance.id,input.instance.actorId,[input.targetId],strikeSource);
 const working=expiry.length?apply(state,expiry,geometry):state;
 const trigger=event(input,'check.before',{window:'targeting',weaponId:input.weaponId});
 if(defensiveCandidates(working,trigger,geometry).length){
   const changes=[...expiry,...(reaction&&!alreadyPaidReaction?[change(input.instance.id+':strike.reaction','strike.reaction',input.instance.actorId,{})]:[])];
   return {status:'window',event:trigger,continuation:json({kind:'targeting',input,reactionPaid:reaction}),changes,events:[],trace:[]};
 }
 const result=rollPhase(working,input,geometry,random,false,alreadyPaidReaction);
 return {...result,changes:[...expiry,...result.changes]};
}
/** Resume against the transaction's frozen working state. */
export function resumeStrikePhase(state:readonly Combatant[],saved:Json,trigger:RuleEvent,geometry:StrikeGeometry,random:RandomSource,reactionChanges:readonly StateChange[]=[]):PhaseResult{
 const phase=saved as unknown as Phase;
 if(!phase||!phase.input||trigger.instance?.id!==phase.input.instance.id||trigger.targetIds[0]!==((phase.kind==='splash-familiar'||phase.kind==='splash-ferocity')?phase.followup.recipientIds[0]:phase.input.targetId))throw Error('Invalid Strike continuation');
 const issue=nativeRegenerationIssue(state,geometry.encounter.id,geometry.regeneration);
 if(issue)throw Error(issue);
 if(phase.kind==='splash-ferocity'){
  const id=phase.followup.recipientIds[0];
  if(trigger.data.window!=='ferocity'||trigger.data.splash!==true||trigger.id!==phase.input.instance.id+':splash-ferocity:'+id||phase.reactorId!==id)throw Error('Invalid splash Ferocity response');
  return settleSplashQueue(state,phase.input,phase.followup,geometry,random,[],[],-1,true);
 }
 if(phase.kind==='splash-familiar'){
  if(trigger.data.window!=='phase-familiar'||trigger.data.splash!==true||trigger.id!==phase.input.instance.id+':splash-window:'+phase.followup.recipientIds[0])throw Error('Invalid splash response');
  const paid=reactionChanges.find(c=>c.type==='strike.phase-familiar'&&c.entityId===phase.reactorId&&c.data.targetId===trigger.targetIds[0]);
  // A declined response skips this recipient's window but supplies no resistance.
  return settleSplashQueue(state,phase.input,phase.followup,geometry,random,[],[],paid?Number(paid.data.resistance):-1);
 }
 if(phase.kind==='redirect'&&trigger.data.window==='redirect'){
  const paid=reactionChanges.filter(c=>c.type==='strike.redirect-recipient');
  if(paid.length>1)throw Error('Multiple redirection recipients');
  const receipt=paid[0];
  const plan=receipt?redirectDamageRecipient(state,phase.plan,receipt.entityId):phase.plan;
  if(!plan||receipt&&(receipt.data.eventId!==trigger.id||receipt.data.originalTargetId!==phase.plan.targetId||receipt.data.mode!==undefined&&receipt.data.attackerId!==trigger.actorId))throw Error('Invalid redirection response');
  return settleDamageWindows(state,{...phase.input,targetId:plan.targetId},plan,geometry,random,[],[],false,true);
 }
 const t=target(state,phase.input.targetId);
 if(!t)throw Error('Missing Strike target');
 const accepted=!t.reactionAvailable;
 if(phase.kind==='hero'&&trigger.data.window==='hero'){
   const actor=target(state,phase.input.instance.actorId);
   if(!actor)throw Error('Missing Hero Point actor');
   const spent=actor.heroPoints===phase.plan.heroPoints-1;
   if(!spent&&actor.heroPoints!==phase.plan.heroPoints)throw Error('Hero Point count changed unexpectedly');
   const plan=spent?{...phase.plan,natural:dieRollerFromRandom(random)(20),fortune:true}:phase.plan;
   return outcomePhase(state,phase.input,plan,geometry,random,false);
 }
 if(phase.kind==='reactive-shield'&&trigger.data.window==='reactive-shield'){
   const plan=phase.plan;
   const weapon=plan.attacker.weapons.find(w=>w.id===plan.weaponId)!;
   const options={ranged:weapon.isRanged,activityOffGuard:phase.input.activity?.offGuard===true,ignoreLesserCover:phase.input.instance.actionId===HUNTERS_AIM,extraCircumstanceAC:plan.dodge?scopedModifierValue(plan.target,'nimble-dodge'):0};
   const before=getEffectiveAC(plan.target,plan.attacker,[...state],geometry.tileMap,options).ac;
   const after=getEffectiveAC(t,plan.attacker,[...state],geometry.tileMap,options).ac;
   return settleCheck(state,phase.input,{...plan,ac:plan.ac+(accepted?after-before:0)},geometry,random);
 }
 if(phase.kind==='targeting'&&trigger.data.window==='targeting')return rollPhase(state,phase.input,geometry,random,accepted,phase.reactionPaid);
 if(phase.kind==='cringe'&&trigger.data.window==='cringe'){
   const penalty=t.cringePenaltyAmount??0;
   const clear=penalty>0?[change(phase.input.instance.id+':cringe-clear','strike.cringe-clear',t.id,{})]:[];
   const working=clear.length?apply(state,clear,geometry):state;
   const nextPlan=penalty>0?{...phase.plan,packets:applyCringePenalty(phase.plan.packets,penalty)}:phase.plan;
   if(phase.input.activity?.collectDamage)return {status:'finished',changes:clear,events:[],trace:[],collected:nextPlan};
   return settleDamageWindows(working,phase.input,nextPlan,geometry,random,clear,[]);
 }
 if(phase.kind==='intercept'&&trigger.data.window==='intercept'){
  const recipient=interceptRecipient(state,t.id,trigger.id);
  if(!recipient)return settleDamageWindows(state,phase.input,phase.plan,geometry,random,[],[],false,true);
  const clear=interceptClearChange(recipient,t.id,trigger.id),working=apply(state,[clear],geometry);
  return finishDamageAndSplash(working,phase.input,{...phase.plan,targetId:recipient,criticalAttack:false},geometry,random,[clear]);
 }
 if(phase.kind==='phase-familiar'&&trigger.data.window==='phase-familiar'){
  const paid=reactionChanges.find(c=>c.type==='strike.phase-familiar'&&c.entityId===phase.reactorId&&c.data.targetId===t.id);
  if(!paid)return settleDamageWindows(state,phase.input,phase.plan,geometry,random,[],[],true,true);
  return finishDamageAndSplash(state,phase.input,{...phase.plan,phaseFamiliarResistance:Number(paid.data.resistance)},geometry,random);
 }
 if(phase.kind==='damage'&&trigger.data.window==='ferocity'){
   return finishDamageAndSplash(state,phase.input,{...phase.plan,orcFerocity:t.orcFerocityChoice===true},geometry,random);
 }
 if(phase.kind!=='damage'||trigger.data.window!=='damage')throw Error('Invalid damage continuation');
 const plan=phase.plan;
 // An already-spent ordinary reaction is not proof of accepting a new shield window.
 const damageAccepted=reactionChanges.some(c=>c.entityId===t.id&&(c.type==='strike.shield'||c.type==='strike.magic-shield'));
 // Keep original packets: settle IWR once, then apply hardness.
 if(!damageAccepted){const mitigated=resolveCombatDamageMitigation(state,t,{targetId:plan.targetId,rawDamage:0,damageType:plan.damageType,isCrit:plan.critical,extra:{packets:plan.packets,attackerId:plan.attackerId,physicalAttack:true,strike:true,criticalAttack:plan.criticalAttack??plan.critical,damageSource:plan.damageSource}});
   const next=event(phase.input,'damage.before',{window:'ferocity',amount:mitigated.total,critical:plan.critical,nonlethal:plan.nonlethal===true});
   if(defensiveCandidates(state,next,geometry).length)return {status:'window',event:next,continuation:json({kind:'damage',input:phase.input,plan}),changes:[],events:[],trace:[]};
 }
 const magicPaid=reactionChanges.find(c=>c.type==='strike.magic-shield'&&c.entityId===t.id);
 const magicBlocked=damageAccepted&&phase.magicShieldHardness!==undefined&&magicPaid?.data.hardness===phase.magicShieldHardness&&!hasCondition(t,'Magic Shield');
 if(magicPaid&&!magicBlocked)throw Error('Invalid magical Shield Block response');
 const hardness=damageAccepted?(magicBlocked?phase.magicShieldHardness:phase.blockHardness??effectiveShieldHardness(t)):undefined;
 const block=magicBlocked&&plan.damageSource?.magical===true?{magicShieldHardness:hardness}:{blockHardness:hardness};
 return finishDamageAndSplash(state,phase.input,{...plan,...block},geometry,random);
}
/** Ordinary Strike uses the same phase protocol as a nested Reactive Strike.
 * E owns offers and decisions; the phase runner owns only combat effects. */
export type StrikeWindowResult=EventResolution&{collected?:PendingStrikeDamage};
export function createStrikeWindows(geometry:StrikeGeometry){
 const regenerationKey=staticRegenerationAuthorityKey(geometry.regeneration);
 const driver=createReactionDriver({
  candidates:(state:Combatant[],_action:PreparedAction,e:RuleEvent)=>defensiveCandidates(state,e,geometry),
  beginReaction:(state:Combatant[],_action:PreparedAction,c:ReactionChoice,e:RuleEvent,random:RandomSource)=>applyDefensiveReaction(state,c,e,geometry,random),
  resumeReaction:()=>{throw Error('Defensive response has no nested effects');},
  mutate:(s:Combatant[],c:StateChange)=>mutateStrike(s,c,geometry),
 });
 function run(state:readonly Combatant[],action:PreparedAction,random:RandomSource,phase:PhaseResult,prior?:ReturnType<typeof driver.open>['schedule']):StrikeWindowResult{
   let working=[...state],schedule=prior,current=phase;
   const changes:StateChange[]=[],events:RuleEvent[]=[],trace:import('../core/contracts').RuleTrace[]=[];
   const append=(r:{changes?:readonly StateChange[];events?:readonly RuleEvent[];trace?:readonly import('../core/contracts').RuleTrace[]})=>{working=apply(working,r.changes??[],geometry);changes.push(...r.changes??[]);events.push(...r.events??[]);trace.push(...r.trace??[]);};
   for(let n=0;n<8;n++){
     append(current);
     if(current.status==='finished')return {status:'continue',changes,events,trace,...(current.collected?{collected:current.collected}:{})};
     events.push(current.event);
     const opened=driver.open(working,action,current.event,random,schedule);
     schedule=opened.schedule;
     const r=opened.resolution as EventResolution;append(r);
     if(r.status==='pending')return {...r,changes,events,trace,continuation:json({kind:'strike-window-v1',phase:current.continuation,event:current.event,driver:r.continuation,...(regenerationKey?{regenerationKey}:{})})};
     if(r.status==='disrupted')return {status:'disrupted',changes,events,trace};
     current=resumeStrikePhase(working,json(current.continuation),current.event,geometry,random,r.changes);
   }
   throw Error('Strike phase limit');
 }
 return {
   begin(state:readonly Combatant[],action:PreparedAction,input:StrikeInput,random:RandomSource,alreadyPaidReaction=false){return run(state,action,random,beginStrikePhase(state,input,geometry,random,alreadyPaidReaction));},
   /** Parent-owned combined damage: never re-enter attack checks or payment. */
   combinedDamage(state:readonly Combatant[],action:PreparedAction,instance:ActionInstance,plan:PendingStrikeDamage,random:RandomSource){
     if(instance.mode!=='ordinary'||instance.actorId!==plan.attackerId||instance.id!==action.context.instance?.id)throw Error('Invalid combined Strike damage owner');
     return run(state,action,random,settleDamageWindows(state,{instance,targetId:plan.targetId,weaponId:''},plan,geometry,random,[],[]));
   },
   resume(state:readonly Combatant[],action:PreparedAction,value:Json,decision:ReactionDecision,random:RandomSource):StrikeWindowResult{
     const saved=value as unknown as {kind:string;phase:Phase;event:RuleEvent;driver:Json;regenerationKey?:string};
     if(saved?.kind!=='strike-window-v1'||saved.regenerationKey!==regenerationKey)throw Error('Invalid Strike window or regeneration authority changed');
     const resumed=driver.resume([...state],action,saved.driver,decision,random);
     const r=resumed.resolution as EventResolution;
     if(r.status==='pending')return {...r,continuation:json({...saved,driver:r.continuation})};
     if(r.status==='disrupted')return r;
     const working=apply(state,r.changes??[],geometry);
     const next=run(working,action,random,resumeStrikePhase(working,json(saved.phase),saved.event,geometry,random,r.changes),resumed.schedule);
     return {...next,changes:[...(r.changes??[]),...(next.changes??[])],events:[...(r.events??[]),...(next.events??[])],trace:[...(r.trace??[]),...(next.trace??[])]};
   },
 };
}
