import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,StateChange,RuleSource} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson} from '../core/predicates';
import {recordUse,advanceRecharge,rechargeReady,commitRecharge,type UseRecord,type RechargeTimer} from '../resolution/resources';
import type {DieRoller} from '../resolution/checks';

/** Explicit scoped and recharge policies. Daily use requires the game-time
 * clock; no conversion to encounters, rounds or the real-world calendar. */
export type AbilityFrequency='unlimited'|{kind:'scope';scope:'round'|'encounter'|'day';limit:number}|{kind:'recharge';clock?:'round';delay:{kind:'fixed';rounds:number}|{kind:'die';sides:4|6|8|10|12}};
export interface AbilityClock {encounterId:string;round:number;actorTurnIndex?:number;nowSeconds?:number}
export interface AbilityResourceEntry {key:string;policy:Exclude<AbilityFrequency,'unlimited'>;uses:UseRecord[];timers:RechargeTimer[];lastRound:number;lastActorTurn?:number;readyRound?:number;reset?:{round:number;actorTurnIndex?:number}}
export interface AbilityResourceState {ownerId:string;encounterId:string;entries:AbilityResourceEntry[]}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const exact=(v:Record<string,unknown>,keys:readonly string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const positive=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
const nonnegative=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const id=(v:unknown):v is string=>typeof v==='string'&&v.trim()===v&&v.length>0;
export function validAbilityFrequency(v:unknown):v is AbilityFrequency {
 if(v==='unlimited')return true;
 if(!object(v))return false;
 if(v.kind==='scope')return exact(v,['kind','scope','limit'])&&(v.scope==='round'||v.scope==='encounter'||v.scope==='day')&&positive(v.limit)&&v.limit<=100;
 if(v.kind!=='recharge'||!exact(v,v.clock==='round'?['kind','clock','delay']:['kind','delay'])||!object(v.delay))return false;
 return v.delay.kind==='fixed'?exact(v.delay,['kind','rounds'])&&positive(v.delay.rounds)&&v.delay.rounds<=600:
  v.delay.kind==='die'&&exact(v.delay,['kind','sides'])&&[4,6,8,10,12].includes(Number(v.delay.sides))&&typeof v.delay.sides==='number';
}
const scopeId=(encounterId:string,scope:'round'|'encounter',round:number)=>JSON.stringify(scope==='round'?[encounterId,scope,round]:[encounterId,scope]);
const DAY_SECONDS=86400;
/** Reuse the core rolling-period ledger for once-per-day monster abilities.
 * The encounter ledger preserves the same creature across saved/resumed turns. */
const dayPolicy=(limit:number)=>({kind:'period' as const,limit,seconds:DAY_SECONDS});
const samePolicy=(a:AbilityFrequency,b:AbilityFrequency)=>a==='unlimited'||b==='unlimited'?a===b:a.kind==='scope'?b.kind==='scope'&&a.scope===b.scope&&a.limit===b.limit:b.kind==='recharge'&&a.clock===b.clock&&(a.delay.kind==='fixed'?b.delay.kind==='fixed'&&a.delay.rounds===b.delay.rounds:b.delay.kind==='die'&&a.delay.sides===b.delay.sides);
export function validateAbilityResourceState(v:unknown,ownerId:string):string|undefined{
 if(!object(v)||!exact(v,['ownerId','encounterId','entries'])||v.ownerId!==ownerId||!id(ownerId)||!id(v.encounterId)||!Array.isArray(v.entries))return 'Malformed ability resources';
 const seen=new Set<string>();
 for(const e of v.entries){
   if(!object(e)||!id(e.key)||seen.has(e.key)||!positive(e.lastRound)||!validAbilityFrequency(e.policy)||e.policy==='unlimited'||!Array.isArray(e.uses)||!Array.isArray(e.timers))return 'Malformed ability resource entry';
   seen.add(e.key);
   if(e.policy.kind==='scope'){
     if(!exact(e,['key','policy','uses','timers','lastRound'])||e.timers.length||!e.uses.length||e.uses.length>e.policy.limit)return 'Invalid scoped resource state';
     if(e.policy.scope==='day'){
       let previous=-1;
       for(const u of e.uses){if(!object(u)||!exact(u,['key','timeSeconds'])||u.key!==e.key||!nonnegative(u.timeSeconds)||u.timeSeconds<previous)return 'Invalid daily use record';previous=u.timeSeconds;}
       if(e.uses[0].timeSeconds<=previous-DAY_SECONDS)return 'Expired daily use record';
     }else{
       const token=scopeId(v.encounterId,e.policy.scope,e.lastRound);
       if(e.uses.some(u=>!object(u)||!exact(u,['key','timeSeconds','scopeId'])||u.key!==e.key||u.timeSeconds!==0||u.scopeId!==token))return 'Invalid scope use record';
     }
   }else if(e.policy.clock==='round'){
     const reset=e.reset;
     if(reset!==undefined&&(!object(reset)||!exact(reset,['round'])||!positive(reset.round)||reset.round<e.lastRound||!positive(e.readyRound)||reset.round>=e.readyRound))return 'Invalid round recharge reset';
     const max=e.policy.delay.kind==='fixed'?e.policy.delay.rounds:e.policy.delay.sides;
     if(!exact(e,['key','policy','uses','timers','lastRound','readyRound',...(reset===undefined?[]:['reset'])])||e.uses.length||e.timers.length||!positive(e.readyRound)||e.readyRound<=e.lastRound||e.readyRound-e.lastRound>max||e.policy.delay.kind==='fixed'&&e.readyRound-e.lastRound!==max)return 'Invalid round recharge state';
   }else{
     const reset=e.reset;
     if(!exact(e,['key','policy','uses','timers','lastRound','lastActorTurn',...(reset===undefined?[]:['reset'])])||!nonnegative(e.lastActorTurn)||e.uses.length||e.timers.length!==1)return 'Invalid recharge state';
     const timer=e.timers[0],max=e.policy.delay.kind==='fixed'?e.policy.delay.rounds:e.policy.delay.sides;
     if(!object(timer)||!exact(timer,['key','readyTurn'])||timer.key!==e.key||!positive(timer.readyTurn)||timer.readyTurn<=e.lastActorTurn||timer.readyTurn-e.lastActorTurn>max||e.policy.delay.kind==='fixed'&&timer.readyTurn-e.lastActorTurn!==max)return 'Invalid recharge timer';
     if(reset!==undefined&&(!object(reset)||!exact(reset,['round','actorTurnIndex'])||!positive(reset.round)||reset.round<e.lastRound||!nonnegative(reset.actorTurnIndex)||reset.actorTurnIndex<e.lastActorTurn||reset.actorTurnIndex>=timer.readyTurn))return 'Invalid actor-turn recharge reset';
   }
 }
}
function checkedEntry(state:AbilityResourceState|undefined,ownerId:string,key:string,policy:AbilityFrequency,clock:AbilityClock):{entry?:AbilityResourceEntry;issue?:string}{
 if(!id(ownerId)||!id(key)||!validAbilityFrequency(policy)||!id(clock.encounterId)||!positive(clock.round)||clock.actorTurnIndex!==undefined&&!nonnegative(clock.actorTurnIndex))return {issue:'Invalid ability resource binding'};
 if(state){
   const issue=validateAbilityResourceState(state,ownerId);
   if(issue)return {issue};
   if(state.encounterId!==clock.encounterId)return {issue:'Encounter resource clock mismatch'};
   // The same owner/encounter clock governs every resource, not merely the
   // selected entry. A different resource key cannot rewind the ledger.
   if(state.entries.some(e=>e.lastRound>clock.round||(e.reset?.round??0)>clock.round||clock.actorTurnIndex!==undefined&&((e.lastActorTurn??0)>clock.actorTurnIndex||(e.reset?.actorTurnIndex??0)>clock.actorTurnIndex)))return {issue:'Reversed encounter resource clock'};
 }
 const entry=state?.entries.find(e=>e.key===key);
 if(entry&&(!samePolicy(entry.policy,policy)||clock.round<entry.lastRound))return {issue:'Changed policy or reversed encounter clock'};
 if(policy==='unlimited')return {};
 if(policy.kind==='scope'){
   if(policy.scope==='day'){
     if(!nonnegative(clock.nowSeconds)||entry?.uses.some(u=>u.timeSeconds>clock.nowSeconds!))return {issue:'Authoritative non-reversed game-time clock required for daily ability'};
     const result=recordUse(entry?.uses??[],key,dayPolicy(policy.limit),clock.nowSeconds);
     if(!result.ok)return {issue:result.reason};
   }else{
     const token=scopeId(clock.encounterId,policy.scope,clock.round);
     const result=recordUse(entry?.uses??[],key,{kind:'scope',limit:policy.limit,scopeId:token},0);
     if(!result.ok)return {issue:result.reason};
   }
 }else if(policy.clock==='round'){
   if(clock.round>Number.MAX_SAFE_INTEGER-600)return {issue:'Invalid recharge round'};
   if(!entry?.reset&&entry?.readyRound!==undefined&&clock.round<entry.readyRound)return {issue:'Ability is recharging'};
 }else{
   const turn=clock.actorTurnIndex;
   if(!nonnegative(turn)||turn>Number.MAX_SAFE_INTEGER-600||entry?.lastActorTurn!==undefined&&turn<entry.lastActorTurn)return {issue:'Authoritative actor turn index required'};
   if(!entry?.reset&&!rechargeReady(advanceRecharge(entry?.timers??[],turn),key))return {issue:'Ability is recharging'};
 }
 return {entry};
}
export function abilityResourceIssue(state:AbilityResourceState|undefined,ownerId:string,key:string,policy:AbilityFrequency,clock:AbilityClock):string|undefined{
 return checkedEntry(state,ownerId,key,policy,clock).issue;
}
/** Roll delay once after ordinary costs are accepted, even if subsequent
 * start disruption prevents the effect. The mutation replays this exact delay. */
export function rollAbilityRecharge(policy:AbilityFrequency,roll:DieRoller):number|undefined{
 if(policy==='unlimited'||policy.kind!=='recharge')return undefined;
 const n=policy.delay.kind==='fixed'?policy.delay.rounds:roll(policy.delay.sides);
 const maximum=policy.delay.kind==='fixed'?policy.delay.rounds:policy.delay.sides;
 if(!positive(n)||n>maximum||policy.delay.kind==='fixed'&&n!==maximum)throw Error('Invalid recharge roll');
 return n;
}
export function spendAbilityResource(state:AbilityResourceState|undefined,ownerId:string,key:string,policy:AbilityFrequency,clock:AbilityClock,delay?:number):AbilityResourceState|undefined{
 const checked=checkedEntry(state,ownerId,key,policy,clock);
 if(checked.issue)throw Error(checked.issue);
 if(policy==='unlimited'){if(delay!==undefined)throw Error('Unexpected delay');return state;}
 let next:AbilityResourceEntry;
 if(policy.kind==='scope'){
   if(delay!==undefined)throw Error('Unexpected delay');
   if(policy.scope==='day'){
     const now=clock.nowSeconds!;
     const history=(checked.entry?.uses??[]).filter(u=>u.timeSeconds>now-DAY_SECONDS);
     const result=recordUse(history,key,dayPolicy(policy.limit),now);
     if(!result.ok)throw Error(result.reason);
     next={key,policy:structuredClone(policy),uses:result.history,timers:[],lastRound:clock.round};
   }else{
     const token=scopeId(clock.encounterId,policy.scope,clock.round);
     const history=(checked.entry?.uses??[]).filter(u=>u.scopeId===token);
     const result=recordUse(history,key,{kind:'scope',limit:policy.limit,scopeId:token},0);
     if(!result.ok)throw Error(result.reason);
     next={key,policy:structuredClone(policy),uses:result.history,timers:[],lastRound:clock.round};
   }
 }else{
   const max=policy.delay.kind==='fixed'?policy.delay.rounds:policy.delay.sides;
   if(!positive(delay)||delay>max||policy.delay.kind==='fixed'&&delay!==max)throw Error('Invalid recorded recharge delay');
   next=policy.clock==='round'?{key,policy:structuredClone(policy),uses:[],timers:[],lastRound:clock.round,readyRound:clock.round+delay}:
    {key,policy:structuredClone(policy),uses:[],timers:commitRecharge(checked.entry?.reset?[]:checked.entry?.timers??[],key,clock.actorTurnIndex!,delay),lastRound:clock.round,lastActorTurn:clock.actorTurnIndex!};
 }
 return {ownerId,encounterId:clock.encounterId,entries:[...(state?.entries??[]).filter(e=>e.key!==key),next]};
}

/** A verified event can end a still-active recharge early. Keep the original
 * debit and rolled delay plus the exact reset clock: deleting the entry would
 * erase the ledger's anti-rewind evidence. A subsequent spend replaces it. */
export function resetCoolingAbilityResource(state:AbilityResourceState|undefined,ownerId:string,key:string,policy:AbilityFrequency,clock:AbilityClock):AbilityResourceState|undefined{
 if(!state||policy==='unlimited'||policy.kind!=='recharge'||abilityResourceIssue(state,ownerId,key,policy,clock)!=='Ability is recharging')return undefined;
 const reset=policy.clock==='round'?{round:clock.round}:{round:clock.round,actorTurnIndex:clock.actorTurnIndex!};
 return {...state,entries:state.entries.map(e=>e.key===key?{...e,reset}:e)};
}

/** Give back the latest use of a daily resource, such as an expended spell slot. */
export function regainDailyUse(state:AbilityResourceState|undefined,key:string,policy:AbilityFrequency):AbilityResourceState|undefined{
 const entry=state?.entries.find(e=>e.key===key);
 if(!state||!entry?.uses.length||policy==='unlimited'||policy.kind!=='scope'||policy.scope!=='day'||!samePolicy(entry.policy,policy))return undefined;
 const uses=entry.uses.slice(0,-1);
 return {...state,entries:uses.length?state.entries.map(e=>e===entry?{...e,uses}:e):state.entries.filter(e=>e!==entry)};
}

/** Restore against the encounter's trusted round and, when available, exact
 * encounter identity. The shape validator alone cannot detect a future debit
 * or a correctly shaped resource ledger from another encounter. */
export function abilityResourceCheckpointIssue(state:AbilityResourceState|undefined,ownerId:string,round:number,encounterId?:string):string|undefined{
 if(!state)return;
 const issue=validateAbilityResourceState(state,ownerId);
 if(issue)return issue;
 if(!positive(round)||state.entries.some(e=>e.lastRound>round||(e.reset?.round??0)>round))return 'Ability resource debit is after the checkpoint round';
 if(encounterId!==undefined&&state.encounterId!==encounterId)return 'Ability resource encounter differs from authoritative checkpoint';
}


/** Encounter-local resource expenditure is a composable effect, not a
 * second ledger. Bind the policy to the registered action and exact owner. */
export const ABILITY_SPEND_EFFECT='resource.spend-ability';
type ResourceLookup=(actionId:string)=>ActionDefinition|undefined;
type ResourceEligible=(actor:Combatant,source:RuleSource)=>boolean;
export function abilitySpendEffect(id:string,key:string,policy:AbilityFrequency):EffectDefinition{
 if(!id||!key||!validAbilityFrequency(policy)||policy==='unlimited'||(policy.kind!=='scope'||policy.scope==='day'))
  throw Error('Expected a reviewed round or encounter expenditure');
 return {id,type:ABILITY_SPEND_EFFECT,data:{key,policy}};
}
function spendBinding(lookup:ResourceLookup,actionId:string,effectId:string,source:RuleSource){
 const action=lookup(actionId),effect=action?.effects.find(e=>e.id===effectId&&e.type===ABILITY_SPEND_EFFECT);
 if(!action||!effect||!isJson(action.source)||!isJson(source)||!equalJson(action.source,source)||
    effect.scope==='target'||!exact(effect.data,['key','policy'])||!id(effect.data.key)||
    !validAbilityFrequency(effect.data.policy)||effect.data.policy==='unlimited'||(effect.data.policy.kind!=='scope'||effect.data.policy.scope==='day'))
  throw Error('Unbound ability expenditure');
 return {key:effect.data.key,policy:effect.data.policy};
}
export function createAbilitySpendHandler(lookup:ResourceLookup,eligible:ResourceEligible,clock:AbilityClock,turnOwnerId:string|undefined):EffectHandler<Combatant[]>{
 function check(state:readonly Combatant[],v:EffectInvocation){
  const {context,definition}=v.action;
  if(context.actorId!==turnOwnerId||context.instance?.mode!=='ordinary'||v.targetId!==undefined||
     !isJson(definition)||!equalJson(definition,lookup(definition.id) as unknown as import('../core/contracts').Json))
   throw Error('Unbound acting resource owner');
  const actor=state.find(c=>c.id===context.actorId);
  if(!actor||!eligible(actor,definition.source))throw Error('Resource owner unavailable');
  const b=spendBinding(lookup,definition.id,v.effect.id,definition.source);
  const issue=abilityResourceIssue(actor.abilityResources,actor.id,b.key,b.policy,clock);
  if(issue)throw Error(issue);
  return {actor,definition,instance:context.instance!};
 }
 return {type:ABILITY_SPEND_EFFECT,validate(state,v){
  try{check(state,v);return [];}catch(e){return [{code:'ability-resource-unavailable',ruleId:v.effect.id,message:String(e)}];}
 },begin(state,v){
  const {actor,definition,instance}=check(state,v);
  return {status:'continue',changes:[{id:v.occurrenceId,entityId:actor.id,type:ABILITY_SPEND_EFFECT,source:definition.source,
   data:{actionId:definition.id,effectId:v.effect.id,instanceId:instance.id,encounterId:clock.encounterId,round:clock.round}}],events:[],trace:[]};
 }};
}
export function applyAbilitySpendChange(state:readonly Combatant[],change:StateChange,lookup:ResourceLookup,eligible:ResourceEligible):Combatant[]{
 const d=change.data;
 if(change.type!==ABILITY_SPEND_EFFECT||!exact(d,['actionId','effectId','instanceId','encounterId','round'])||
   !id(d.actionId)||!id(d.effectId)||!id(d.instanceId)||!id(d.encounterId)||!positive(d.round)||
   change.id!==JSON.stringify([d.instanceId,d.effectId]))throw Error('Invalid ability expenditure receipt');
 const b=spendBinding(lookup,d.actionId,d.effectId,change.source);
 const actor=state.find(c=>c.id===change.entityId);
 if(!actor||!eligible(actor,change.source))throw Error('Resource owner unavailable');
 const abilityResources=spendAbilityResource(actor.abilityResources,actor.id,b.key,b.policy,{encounterId:d.encounterId,round:d.round});
 return state.map(c=>c.id===actor.id?{...c,abilityResources}:c);
}

/** Frequency and inactivity cooldown consumers share the encounter ledger.
 * Last use is read from the same validated per-round entry, not a new field. */
const oncePerRound:AbilityFrequency={kind:'scope',scope:'round',limit:1};
export function roundUseIssue(actor:Combatant,key:string,clock:AbilityClock){
 return abilityResourceIssue(actor.abilityResources,actor.id,key,oncePerRound,clock);
}
export function spendRoundUse(actor:Combatant,key:string,clock:AbilityClock):Combatant{
 return {...actor,abilityResources:spendAbilityResource(actor.abilityResources,actor.id,key,oncePerRound,clock)};
}
export function lastRoundUse(actor:Pick<Combatant,'id'|'abilityResources'>,key:string):number|undefined{
 const ledger=actor.abilityResources;
 if(!ledger)return;
 const issue=validateAbilityResourceState(ledger,actor.id);
 if(issue)throw Error(issue);
 const entry=ledger.entries.find(e=>e.key===key);
 if(entry&&!samePolicy(entry.policy,oncePerRound))throw Error('Unexpected round use policy');
 return entry?.lastRound;
}

/** Fixed round spacing on an existing frequency entry. No second timer
 * or actor-turn approximation. An unknown owner or invalid clock blocks. */
export function roundCooldownReady(actor:Partial<Pick<Combatant,'id'|'abilityResources'>>,key:string,round:number,delay:number):boolean{
 if(!positive(round)||!positive(delay)||!id(key)||!actor.id)return false;
 try{
  const last=lastRoundUse({id:actor.id,abilityResources:actor.abilityResources},key);
  return last===undefined||round-last>=delay;
 }catch{return false;}
}
