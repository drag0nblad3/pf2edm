import {phaseFamiliarCandidate,phaseFamiliarReactionChange} from './witchHexEffects';
import {magicShieldHardnessFor} from './magicShieldBlock';
import {unseenStateFor} from '../combat/conditionState';
import {combatLightsForState} from './wispAbilities';
import { hasActionGrant } from '../imports/actionGrants';
import { scopedModifierValue } from '../imports/scopedModifiers';
import type { Combatant } from '../../../types/pf2e';
import type { ActionInstance,EventResolution,Json,RandomSource,ReactionChoice,ReactionDecision,RuleEvent,StateChange } from '../core/contracts';
import type { PreparedAction } from '../core/actionResolver';
import { createReactionDriver } from '../resolution/reactions.mjs';
import { matchReactionTrigger } from '../resolution/reactionTriggers.mjs';
import { applyChanges } from '../core/transactions';
import { getTargetVisibilityState,hasCondition,isShieldBroken,cannotAct,getEffectiveAC } from '../../combatEngine';
import {orcFerocityEligible,cringeEligible,cringeDamagePenalty} from '../../ancestryReactions';
import {CRINGE_IMMUNITY,sourceImmunityChange,combatImmunityClock} from './combatSourceImmunity';
import { canOfferReaction,effectiveShieldHardness } from '../../playerRules';
import { physicalDamage,resolveDamagePackets } from '../../damagePackets';
import { dieRollerFromRandom } from '../resolution/checks';
import { resolveShieldBlock } from '../resolution/damage';
import { STRIKE,HUNTERS_AIM,strikeSource,resolvePilotStrike,settlePendingStrikeRoll,finishStrikeCheck,finishStrikeDamage,applyStrikeChange,strikePilotIssues,hasReactiveShield,type StrikeGeometry,type PendingStrikeDamage,type PendingStrikeCheck } from './atomicStrike';

export type StrikeInput={instance:ActionInstance;targetId:string;weaponId:string;nonlethal?:boolean;parentEventId?:string;activity?:{map:number;deferMap:boolean;penalty:number;collectDamage:boolean;offGuard?:boolean}};
type Phase={kind:'targeting';input:StrikeInput;reactionPaid:boolean}|{kind:'cringe';input:StrikeInput;plan:PendingStrikeDamage}|{kind:'phase-familiar';input:StrikeInput;plan:PendingStrikeDamage;reactorId:string}|{kind:'damage';input:StrikeInput;plan:PendingStrikeDamage;blockHardness?:number;magicShieldHardness?:number}|{kind:'hero'|'reactive-shield';input:StrikeInput;plan:PendingStrikeCheck};
type PhaseResult={status:'finished';changes:readonly StateChange[];events:readonly RuleEvent[];trace:readonly [];collected?:PendingStrikeDamage}|{status:'window';event:RuleEvent;continuation:Json;changes:readonly StateChange[];events:readonly RuleEvent[];trace:readonly []};
const target=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
const event=(input:StrikeInput,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({
 id:input.instance.id+':window:'+type+':'+String(data.window),type,transactionId:input.instance.rootId,actorId:input.instance.actorId,actionId:STRIKE,targetIds:[input.targetId],instance:input.instance,
 ...(input.parentEventId?{parentEventId:input.parentEventId}:{}),data,
});
const apply=(state:readonly Combatant[],changes:readonly StateChange[])=>applyChanges([...state],changes,applyStrikeChange,new Set());
const change=(id:string,type:string,entityId:string,data:StateChange['data']):StateChange=>({id,type,entityId,source:strikeSource,data});
function applyCringePenalty(packets:PendingStrikeDamage['packets'],penalty:number):PendingStrikeDamage['packets']{
 if(penalty<=0||!packets.length)return packets;
 const total=packets.reduce((n,p)=>n+p.amount,0);
 let drop=Math.min(penalty,Math.max(0,total-1));
 return packets.flatMap((p,index)=>{
  const cut=Math.min(drop,index===0?Math.max(0,p.amount-(packets.length===1?1:0)):p.amount);
  drop-=cut;
  const amount=p.amount-cut;
  if(amount<=0)return [];
  return [{...p,amount,...(p.precision!==undefined?{precision:Math.min(p.precision,amount)}:{})}];
 });
}
function settleDamageWindows(state:readonly Combatant[],input:StrikeInput,plan:PendingStrikeDamage,geometry:StrikeGeometry,random:RandomSource,priorChanges:readonly StateChange[],priorEvents:readonly RuleEvent[],skipFamiliar=false):PhaseResult{
 const defender=target(state,plan.targetId)!;
 const attacker=target(state,plan.attackerId);
 const exploit=attacker?.exploitedVulnerability?.targetId===defender.id?attacker.exploitedVulnerability:undefined;
 const mitigated=resolveDamagePackets(defender,plan.packets,exploit,plan.damageSource);
 const fam=skipFamiliar||!geometry.defensiveWindows||input.instance.mode!=='ordinary'&&!(input.instance.mode==='subordinate'&&input.activity&&!input.activity.collectDamage)?undefined:phaseFamiliarCandidate(state,plan.targetId);
 if(fam&&plan.packets.some(p=>p.amount>0)){
  const e=event(input,'damage.before',{window:'phase-familiar',amount:plan.packets.reduce((n,p)=>n+p.amount,0)});
  return {status:'window',event:e,continuation:json({kind:'phase-familiar',input,plan,reactorId:fam.caster.id}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 const trigger=event(input,'damage.before',{window:'damage',packets:json(mitigated.mitigatedPackets),critical:plan.critical,amount:mitigated.total});
 if(defensiveCandidates(state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'damage',input,plan,blockHardness:effectiveShieldHardness(defender),magicShieldHardness:magicShieldHardnessFor(defender)}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 const ferocityTrigger=event(input,'damage.before',{window:'ferocity',amount:mitigated.total,critical:plan.critical,nonlethal:plan.nonlethal===true});
 if(defensiveCandidates(state,ferocityTrigger,geometry).length)return {status:'window',event:ferocityTrigger,continuation:json({kind:'damage',input,plan}),changes:priorChanges,events:priorEvents.filter(e=>e.type!=='damage.before'),trace:[]};
 const done=finishStrikeDamage(state,input.instance,plan,random);
 return {status:'finished',changes:[...priorChanges,...done.changes],events:[...priorEvents,...done.events.map(e=>input.parentEventId?{...e,parentEventId:input.parentEventId}:e)],trace:[]};
}
/** Scope defensive responses to one exact targeting or damage event. */
export function defensiveCandidates(state:readonly Combatant[],trigger:RuleEvent,geometry:StrikeGeometry):ReactionChoice[]{
 if(!geometry.defensiveWindows||trigger.actionId!==STRIKE)return [];
 const a=target(state,trigger.actorId),t=target(state,trigger.targetIds[0]);
 if(!a||!t)return [];
 // A Hero Point is a fortune decision, not a reaction expenditure.
 if(trigger.data.window==='hero'){
   if(!geometry.outcomeWindows||a.side!=='pc'||a.heroPoints<1||trigger.data.fortune===true)return [];
   return [{id:JSON.stringify([trigger.id,a.id,'hero-point']),eventId:trigger.id,reactorId:a.id,actionId:'fortune:hero-point'}];
 }
 if(trigger.data.window==='phase-familiar'){
  const c=phaseFamiliarCandidate(state,t.id);
  return c&&Number(trigger.data.amount)>0?[{id:JSON.stringify([trigger.id,c.caster.id,'phase-familiar']),eventId:trigger.id,reactorId:c.caster.id,actionId:'reaction:phase-familiar'}]:[];
 }
 if(!canOfferReaction(t)||cannotAct(t)||hasCondition(t,'Confused')||t.side!=='pc')return [];
 const choices:ReactionChoice[]=[];
 const add=(ruleId:string,facts:Record<string,unknown>)=>{
   if(matchReactionTrigger(ruleId,trigger,t.id,{targetId:t.id,...facts}).eligible)
     choices.push({id:JSON.stringify([trigger.id,t.id,ruleId]),eventId:trigger.id,reactorId:t.id,actionId:'reaction:'+ruleId});
 };
 if(trigger.data.window==='targeting'&&hasActionGrant(t,'reaction:nimble-dodge')){
   const vis=getTargetVisibilityState(t,a,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones);
   add('nimble-dodge',{checkKind:'attack',targetedByAttack:true,canSeeAttacker:vis.state!=='hidden',encumbered:hasCondition(t,'Encumbered'),checkId:trigger.id});
 }
 if(trigger.data.window==='reactive-shield'&&geometry.outcomeWindows&&hasReactiveShield(t)&&t.shield&&!hasCondition(t,'Shield Raised')){
   add('reactive-shield',{checkKind:'attack',meleeStrike:trigger.data.melee===true,attackerEnemy:a.side==='enemy',degree:trigger.data.degree,shieldWielded:t.shieldHeld!==false,shieldUsable:!isShieldBroken(t.shield),shieldId:t.id+':shield',checkId:trigger.id});
 }
 if(trigger.data.window==='cringe'){
   const lights=combatLightsForState(geometry.lightSources,state);
   const attackerSees=getTargetVisibilityState(a,t,geometry.encounter,geometry.tileMap,lights,geometry.darknessZones);
   const aware=unseenStateFor(a,t)!=='undetected'&&!hasCondition(a,'Blinded')&&attackerSees.state!=='hidden';
   if(cringeEligible(t,a,trigger.data.critical===true,Number(trigger.data.amount),aware,combatImmunityClock(geometry)))
     choices.push({id:JSON.stringify([trigger.id,t.id,'cringe']),eventId:trigger.id,reactorId:t.id,actionId:'reaction:cringe'});
 }
 if(trigger.data.window==='ferocity'&&orcFerocityEligible(t,Number(trigger.data.amount),trigger.data.critical===true,trigger.data.nonlethal===true))choices.push({id:JSON.stringify([trigger.id,t.id,'orc-ferocity']),eventId:trigger.id,reactorId:t.id,actionId:'reaction:orc-ferocity'});
 if(trigger.data.window==='damage'&&magicShieldHardnessFor(t)!==undefined&&Array.isArray(trigger.data.packets)&&
    (trigger.data.packets as unknown as PendingStrikeDamage['packets']).some(p=>physicalDamage(p.type)&&p.amount>0)){
   choices.push({id:JSON.stringify([trigger.id,t.id,'magic-shield-block']),eventId:trigger.id,reactorId:t.id,actionId:'reaction:magic-shield-block'});
 }
 if(trigger.data.window==='damage'&&hasActionGrant(t,'reaction:shield-block')&&t.shield){
   add('shield-block',{damageFromAttack:true,shieldRaised:hasCondition(t,'Shield Raised'),shieldUsable:t.shieldHeld!==false&&!isShieldBroken(t.shield),shieldId:t.id+':shield',damageId:trigger.id,damageComponents:trigger.data.packets});
 }
 return choices;
}
export function applyDefensiveReaction(state:readonly Combatant[],choice:ReactionChoice,trigger:RuleEvent,geometry:StrikeGeometry,random?:RandomSource):PhaseResult{
 if(!defensiveCandidates(state,trigger,geometry).some(c=>c.id===choice.id))throw Error('Defensive reaction no longer eligible');
 const t=target(state,choice.reactorId)!;
 if(choice.actionId==='reaction:phase-familiar'){
  if(!random)throw Error('Missing reaction RNG');
  return {status:'finished',changes:[phaseFamiliarReactionChange(state,trigger.targetIds[0],t.id,dieRollerFromRandom(random)(20),choice.id+':protect')],events:[],trace:[]};
 }
 if(choice.actionId==='reaction:orc-ferocity')return {status:'finished',changes:[change(choice.id+':choice','strike.ferocity-choice',t.id,{})],events:[],trace:[]}; // payment is atomic with damage settlement below
 if(choice.actionId==='fortune:hero-point')return {status:'finished',changes:[change(choice.id+':spend','strike.hero',t.id,{})],events:[],trace:[]};
 if(choice.actionId==='reaction:magic-shield-block')return {status:'finished',changes:[change(choice.id+':block','strike.magic-shield',t.id,{hardness:magicShieldHardnessFor(t)!})],events:[],trace:[]};
 const changes=[change(choice.id+':spend','strike.reaction',t.id,{})];
 if(choice.actionId==='reaction:cringe'){
   changes.push(change(choice.id+':cringe','strike.cringe-choice',t.id,{penalty:cringeDamagePenalty(t)}));
   changes.push(sourceImmunityChange(choice.id+':immune',{id:CRINGE_IMMUNITY,kind:'feat',name:'Cringe'},t.id,trigger.actorId,combatImmunityClock(geometry)));
 }
 if(choice.actionId==='reaction:reactive-shield')changes.push(change(choice.id+':raise','strike.raiseShield',t.id,{}));
 if(choice.actionId==='reaction:shield-block'){
   const packets=trigger.data.packets as unknown as PendingStrikeDamage['packets'];
   const physical=packets.filter(p=>physicalDamage(p.type)).reduce((n,p)=>n+p.amount,0);
   const shield=t.shield!;
   const block=resolveShieldBlock({blockableDamage:physical,hardness:effectiveShieldHardness(t),shield:{hp:shield.currentHp,brokenThreshold:shield.brokenThreshold??Math.floor(shield.maxHp/2)}});
   changes.push(change(choice.id+':shield','strike.shield',t.id,{hp:block.shieldHP!,broken:block.broken}));
 }
 return {status:'finished',changes,events:[],trace:[]};
}
function rollPhase(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry,random:RandomSource,dodge:boolean,reactionPaid:boolean):PhaseResult{
 const result=resolvePilotStrike(state,input.instance,input.targetId,input.weaponId,geometry,random,{dodge,deferCheck:true,reactionPaid,nonlethal:input.nonlethal,individualDamageWindow:!!input.activity&&!input.activity.collectDamage,...(input.activity?{mapOverride:input.activity.map,deferMap:input.activity.deferMap,attackBonusMod:input.activity.penalty,activityOffGuard:input.activity.offGuard===true}:{})});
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
 if(!plan)return {status:'finished',changes:result.changes,events,trace:[]};
 // Paired activities settle damage once under the parent. Child checks,
 // fortune, MAP, and hit riders still execute normally.
 if(input.activity?.collectDamage)return {status:'finished',changes:result.changes,events:events.filter(e=>e.type!=='damage.before'),trace:[],collected:plan};
 const rawTotal=plan.packets.reduce((n,p)=>n+p.amount,0);
 if(plan.critical&&rawTotal>0){
   const cringeTrigger=event(input,'damage.before',{window:'cringe',amount:rawTotal,critical:true});
   if(defensiveCandidates(result.state,cringeTrigger,geometry).length)
     return {status:'window',event:cringeTrigger,continuation:json({kind:'cringe',input,plan}),changes:result.changes,events:events.filter(e=>e.type!=='damage.before'),trace:[]};
 }
 return settleDamageWindows(result.state,input,plan,geometry,random,result.changes,events);
}
export function beginStrikePhase(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry,random:RandomSource):PhaseResult{
 const reaction=input.instance.mode==='reaction';
 const issues=strikePilotIssues(state,input.instance.actorId,input.targetId,input.weaponId,geometry,input.instance.mode,0,false,input.instance.actionId,!!input.activity&&!input.activity.collectDamage);
 if(issues.length)throw Error(issues.join('; '));
 const trigger=event(input,'check.before',{window:'targeting',weaponId:input.weaponId});
 if(defensiveCandidates(state,trigger,geometry).length){
   const changes=reaction?[change(input.instance.id+':strike.reaction','strike.reaction',input.instance.actorId,{})]:[];
   return {status:'window',event:trigger,continuation:json({kind:'targeting',input,reactionPaid:reaction}),changes,events:[],trace:[]};
 }
 return rollPhase(state,input,geometry,random,false,false);
}
/** Resume against the transaction's frozen working state. */
export function resumeStrikePhase(state:readonly Combatant[],saved:Json,trigger:RuleEvent,geometry:StrikeGeometry,random:RandomSource,reactionChanges:readonly StateChange[]=[]):PhaseResult{
 const phase=saved as unknown as Phase;
 if(!phase||!phase.input||trigger.instance?.id!==phase.input.instance.id||trigger.targetIds[0]!==phase.input.targetId)throw Error('Invalid Strike continuation');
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
   const working=clear.length?apply(state,clear):state;
   const nextPlan=penalty>0?{...phase.plan,packets:applyCringePenalty(phase.plan.packets,penalty)}:phase.plan;
   return settleDamageWindows(working,phase.input,nextPlan,geometry,random,clear,[]);
 }
 if(phase.kind==='phase-familiar'&&trigger.data.window==='phase-familiar'){
  const paid=reactionChanges.find(c=>c.type==='strike.phase-familiar'&&c.entityId===phase.reactorId&&c.data.targetId===t.id);
  if(!paid)return settleDamageWindows(state,phase.input,phase.plan,geometry,random,[],[],true);
  const done=finishStrikeDamage(state,phase.input.instance,{...phase.plan,phaseFamiliarResistance:Number(paid.data.resistance)},random);
  return {status:'finished',changes:done.changes,events:done.events.map(e=>phase.input.parentEventId?{...e,parentEventId:phase.input.parentEventId}:e),trace:[]};
 }
 if(phase.kind==='damage'&&trigger.data.window==='ferocity'){
   const done=finishStrikeDamage(state,phase.input.instance,{...phase.plan,orcFerocity:t.orcFerocityChoice===true},random);
   return {status:'finished',changes:done.changes,events:done.events,trace:[]};
 }
 if(phase.kind!=='damage'||trigger.data.window!=='damage')throw Error('Invalid damage continuation');
 const plan=phase.plan;
 // Keep original packets: settle IWR once, then apply hardness.
 if(!accepted){const a=target(state,plan.attackerId);const mitigated=resolveDamagePackets(t,plan.packets,a?.exploitedVulnerability?.targetId===t.id?a.exploitedVulnerability:undefined,plan.damageSource);
   const next=event(phase.input,'damage.before',{window:'ferocity',amount:mitigated.total,critical:plan.critical,nonlethal:plan.nonlethal===true});
   if(defensiveCandidates(state,next,geometry).length)return {status:'window',event:next,continuation:json({kind:'damage',input:phase.input,plan}),changes:[],events:[],trace:[]};
 }
 const magicBlocked=accepted&&phase.magicShieldHardness!==undefined&&!hasCondition(t,'Magic Shield');
 const done=finishStrikeDamage(state,phase.input.instance,{...plan,...(accepted?{blockHardness:magicBlocked?phase.magicShieldHardness:phase.blockHardness??effectiveShieldHardness(t)}:{})},random);
 return {status:'finished',changes:done.changes,events:done.events.map(e=>phase.input.parentEventId?{...e,parentEventId:phase.input.parentEventId}:e),trace:[]};
}
/** Ordinary Strike uses the same phase protocol as a nested Reactive Strike.
 * E owns offers and decisions; the phase runner owns only combat effects. */
export type StrikeWindowResult=EventResolution&{collected?:PendingStrikeDamage};
export function createStrikeWindows(geometry:StrikeGeometry){
 const driver=createReactionDriver({
  candidates:(state:Combatant[],_action:PreparedAction,e:RuleEvent)=>defensiveCandidates(state,e,geometry),
  beginReaction:(state:Combatant[],_action:PreparedAction,c:ReactionChoice,e:RuleEvent,random:RandomSource)=>applyDefensiveReaction(state,c,e,geometry,random),
  resumeReaction:()=>{throw Error('Defensive response has no nested effects');},
  mutate:applyStrikeChange,
 });
 function run(state:readonly Combatant[],action:PreparedAction,random:RandomSource,phase:PhaseResult,prior?:ReturnType<typeof driver.open>['schedule']):StrikeWindowResult{
   let working=[...state],schedule=prior,current=phase;
   const changes:StateChange[]=[],events:RuleEvent[]=[],trace:import('../core/contracts').RuleTrace[]=[];
   const append=(r:{changes?:readonly StateChange[];events?:readonly RuleEvent[];trace?:readonly import('../core/contracts').RuleTrace[]})=>{working=apply(working,r.changes??[]);changes.push(...r.changes??[]);events.push(...r.events??[]);trace.push(...r.trace??[]);};
   for(let n=0;n<8;n++){
     append(current);
     if(current.status==='finished')return {status:'continue',changes,events,trace,...(current.collected?{collected:current.collected}:{})};
     events.push(current.event);
     const opened=driver.open(working,action,current.event,random,schedule);
     schedule=opened.schedule;
     const r=opened.resolution as EventResolution;append(r);
     if(r.status==='pending')return {...r,changes,events,trace,continuation:json({kind:'strike-window-v1',phase:current.continuation,event:current.event,driver:r.continuation})};
     if(r.status==='disrupted')return {status:'disrupted',changes,events,trace};
     current=resumeStrikePhase(working,json(current.continuation),current.event,geometry,random,r.changes);
   }
   throw Error('Strike phase limit');
 }
 return {
   begin(state:readonly Combatant[],action:PreparedAction,input:StrikeInput,random:RandomSource){return run(state,action,random,beginStrikePhase(state,input,geometry,random));},
   resume(state:readonly Combatant[],action:PreparedAction,value:Json,decision:ReactionDecision,random:RandomSource):StrikeWindowResult{
     const saved=value as unknown as {kind:string;phase:Phase;event:RuleEvent;driver:Json};
     if(saved?.kind!=='strike-window-v1')throw Error('Invalid Strike window');
     const resumed=driver.resume([...state],action,saved.driver,decision,random);
     const r=resumed.resolution as EventResolution;
     if(r.status==='pending')return {...r,continuation:json({...saved,driver:r.continuation})};
     if(r.status==='disrupted')return r;
     const working=apply(state,r.changes??[]);
     const next=run(working,action,random,resumeStrikePhase(working,json(saved.phase),saved.event,geometry,random,r.changes),resumed.schedule);
     return {...next,changes:[...(r.changes??[]),...(next.changes??[])],events:[...(r.events??[]),...(next.events??[])],trace:[...(r.trace??[]),...(next.trace??[])]};
   },
 };
}
