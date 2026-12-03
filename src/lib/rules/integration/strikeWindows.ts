import type { Combatant } from '../../../types/pf2e';
import type { ActionInstance,EventResolution,Json,RandomSource,ReactionChoice,ReactionDecision,RuleEvent,StateChange } from '../core/contracts';
import type { PreparedAction } from '../core/actionResolver';
import { createReactionDriver } from '../resolution/reactions.mjs';
import { matchReactionTrigger } from '../resolution/reactionTriggers.mjs';
import { applyChanges } from '../core/transactions';
import { getTargetVisibilityState,hasCondition,isShieldBroken,cannotAct } from '../../combatEngine';
import { canOfferReaction } from '../../playerRules';
import { physicalDamage,resolveDamagePackets } from '../../damagePackets';
import { resolveShieldBlock } from '../resolution/damage';
import { STRIKE,strikeSource,resolvePilotStrike,finishStrikeDamage,applyStrikeChange,strikePilotIssues,type StrikeGeometry,type PendingStrikeDamage } from './atomicStrike';

type StrikeInput={instance:ActionInstance;targetId:string;weaponId:string;parentEventId?:string};
type Phase={kind:'targeting';input:StrikeInput;reactionPaid:boolean}|{kind:'damage';input:StrikeInput;plan:PendingStrikeDamage};
type PhaseResult={status:'finished';changes:readonly StateChange[];events:readonly RuleEvent[];trace:readonly []}|{status:'window';event:RuleEvent;continuation:Json;changes:readonly StateChange[];events:readonly RuleEvent[];trace:readonly []};
const target=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id);
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
const event=(input:StrikeInput,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({
 id:input.instance.id+':window:'+type,type,transactionId:input.instance.rootId,actorId:input.instance.actorId,actionId:STRIKE,targetIds:[input.targetId],instance:input.instance,
 ...(input.parentEventId?{parentEventId:input.parentEventId}:{}),data,
});
const apply=(state:readonly Combatant[],changes:readonly StateChange[])=>applyChanges([...state],changes,applyStrikeChange,new Set());
const change=(id:string,type:string,entityId:string,data:StateChange['data']):StateChange=>({id,type,entityId,source:strikeSource,data});
/** Scope defensive responses to one exact targeting or damage event. */
export function defensiveCandidates(state:readonly Combatant[],trigger:RuleEvent,geometry:StrikeGeometry):ReactionChoice[]{
 if(!geometry.defensiveWindows||trigger.actionId!==STRIKE)return [];
 const a=target(state,trigger.actorId),t=target(state,trigger.targetIds[0]);
 if(!a||!t||!canOfferReaction(t)||cannotAct(t)||hasCondition(t,'Confused')||t.side!=='pc')return [];
 const choices:ReactionChoice[]=[];
 const add=(ruleId:string,facts:Record<string,unknown>)=>{
   if(matchReactionTrigger(ruleId,trigger,t.id,{targetId:t.id,...facts}).eligible)
     choices.push({id:JSON.stringify([trigger.id,t.id,ruleId]),eventId:trigger.id,reactorId:t.id,actionId:'reaction:'+ruleId});
 };
 if(trigger.data.window==='targeting'&&t.hasNimbleDodge){
   const vis=getTargetVisibilityState(t,a,geometry.encounter,geometry.tileMap,geometry.lightSources,geometry.darknessZones);
   add('nimble-dodge',{checkKind:'attack',targetedByAttack:true,canSeeAttacker:vis.state!=='hidden',encumbered:hasCondition(t,'Encumbered'),checkId:trigger.id});
 }
 if(trigger.data.window==='damage'&&t.hasShieldBlock&&t.shield){
   add('shield-block',{damageFromAttack:true,shieldRaised:hasCondition(t,'Shield Raised'),shieldUsable:t.shieldHeld!==false&&!isShieldBroken(t.shield),shieldId:t.id+':shield',damageId:trigger.id,damageComponents:trigger.data.packets});
 }
 return choices;
}
export function applyDefensiveReaction(state:readonly Combatant[],choice:ReactionChoice,trigger:RuleEvent,geometry:StrikeGeometry):PhaseResult{
 if(!defensiveCandidates(state,trigger,geometry).some(c=>c.id===choice.id))throw Error('Defensive reaction no longer eligible');
 const t=target(state,choice.reactorId)!;
 const changes=[change(choice.id+':spend','strike.reaction',t.id,{})];
 if(choice.actionId==='reaction:shield-block'){
   const packets=trigger.data.packets as unknown as PendingStrikeDamage['packets'];
   const physical=packets.filter(p=>physicalDamage(p.type)).reduce((n,p)=>n+p.amount,0);
   const shield=t.shield!;
   const block=resolveShieldBlock({blockableDamage:physical,hardness:shield.hardness,shield:{hp:shield.currentHp,brokenThreshold:shield.brokenThreshold??Math.floor(shield.maxHp/2)}});
   changes.push(change(choice.id+':shield','strike.shield',t.id,{hp:block.shieldHP!,broken:block.broken}));
 }
 return {status:'finished',changes,events:[],trace:[]};
}
function rollPhase(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry,random:RandomSource,dodge:boolean,reactionPaid:boolean):PhaseResult{
 const result=resolvePilotStrike(state,input.instance,input.targetId,input.weaponId,geometry,random,{dodge,deferDamage:true,reactionPaid});
 const plan=result.damagePlan;
 const events=result.events.map(e=>input.parentEventId?{...e,parentEventId:input.parentEventId}:e);
 if(!plan)return {status:'finished',changes:result.changes,events,trace:[]};
 const defender=target(result.state,plan.targetId)!;
 const attacker=target(result.state,plan.attackerId);
 const exploit=attacker?.exploitedVulnerability?.targetId===defender.id?attacker.exploitedVulnerability:undefined;
 const mitigated=resolveDamagePackets(defender,plan.packets,exploit);
 const trigger=event(input,'damage.before',{window:'damage',packets:json(mitigated.mitigatedPackets),critical:plan.critical,amount:mitigated.total});
 if(defensiveCandidates(result.state,trigger,geometry).length)return {status:'window',event:trigger,continuation:json({kind:'damage',input,plan}),changes:result.changes,events:events.filter(e=>e.type!=='damage.before'),trace:[]};
 const done=finishStrikeDamage(result.state,input.instance,plan,random);
 return {status:'finished',changes:[...result.changes,...done.changes],events:[...events,...done.events.map(e=>input.parentEventId?{...e,parentEventId:input.parentEventId}:e)],trace:[]};
}
export function beginStrikePhase(state:readonly Combatant[],input:StrikeInput,geometry:StrikeGeometry,random:RandomSource):PhaseResult{
 const reaction=input.instance.mode==='reaction';
 const issues=strikePilotIssues(state,input.instance.actorId,input.targetId,input.weaponId,geometry,reaction?'reaction':'ordinary',0);
 if(issues.length)throw Error(issues.join('; '));
 const trigger=event(input,'check.before',{window:'targeting',weaponId:input.weaponId});
 if(defensiveCandidates(state,trigger,geometry).length){
   const changes=reaction?[change(input.instance.id+':strike.reaction','strike.reaction',input.instance.actorId,{})]:[];
   return {status:'window',event:trigger,continuation:json({kind:'targeting',input,reactionPaid:reaction}),changes,events:[],trace:[]};
 }
 return rollPhase(state,input,geometry,random,false,false);
}
/** On a target-only defensive window, the one legal reaction consumes the
 * target's available reaction. A decline leaves it available. The pending
 * root transaction freezes unrelated changes; no inferred global buffs. */
export function resumeStrikePhase(state:readonly Combatant[],saved:Json,trigger:RuleEvent,geometry:StrikeGeometry,random:RandomSource):PhaseResult{
 const phase=saved as unknown as Phase;
 if(!phase||!phase.input||trigger.instance?.id!==phase.input.instance.id||trigger.targetIds[0]!==phase.input.targetId)throw Error('Invalid Strike continuation');
 const t=target(state,phase.input.targetId);
 if(!t)throw Error('Missing Strike target');
 const accepted=!t.reactionAvailable;
 if(phase.kind==='targeting'&&trigger.data.window==='targeting')return rollPhase(state,phase.input,geometry,random,accepted,phase.reactionPaid);
 if(phase.kind!=='damage'||trigger.data.window!=='damage')throw Error('Invalid damage continuation');
 const plan=phase.plan;
 // Keep the original packets; settlement recomputes deterministic IWR once
 // and applies the approved hardness afterwards. Do not mitigate reduced packets again.
 const done=finishStrikeDamage(state,phase.input.instance,{...plan,...(accepted?{blockHardness:t.shield!.hardness}:{})},random);
 return {status:'finished',changes:done.changes,events:done.events.map(e=>phase.input.parentEventId?{...e,parentEventId:phase.input.parentEventId}:e),trace:[]};
}
/** Ordinary Strike uses the same phase protocol as a nested Reactive Strike.
 * E owns offers and decisions; the phase runner owns only combat effects. */
export function createStrikeWindows(geometry:StrikeGeometry){
 const driver=createReactionDriver({
  candidates:(state:Combatant[],_action:PreparedAction,e:RuleEvent)=>defensiveCandidates(state,e,geometry),
  beginReaction:(state:Combatant[],_action:PreparedAction,c:ReactionChoice,e:RuleEvent)=>applyDefensiveReaction(state,c,e,geometry),
  resumeReaction:()=>{throw Error('Defensive response has no nested effects');},
  mutate:applyStrikeChange,
 });
 function run(state:readonly Combatant[],action:PreparedAction,random:RandomSource,phase:PhaseResult,prior?:ReturnType<typeof driver.open>['schedule']):EventResolution{
   let working=[...state],schedule=prior,current=phase;
   const changes:StateChange[]=[],events:RuleEvent[]=[],trace:import('../core/contracts').RuleTrace[]=[];
   const append=(r:{changes?:readonly StateChange[];events?:readonly RuleEvent[];trace?:readonly import('../core/contracts').RuleTrace[]})=>{working=apply(working,r.changes??[]);changes.push(...r.changes??[]);events.push(...r.events??[]);trace.push(...r.trace??[]);};
   for(let n=0;n<8;n++){
     append(current);
     if(current.status==='finished')return {status:'continue',changes,events,trace};
     events.push(current.event);
     const opened=driver.open(working,action,current.event,random,schedule);
     schedule=opened.schedule;
     const r=opened.resolution as EventResolution;append(r);
     if(r.status==='pending')return {...r,changes,events,trace,continuation:json({kind:'strike-window-v1',phase:current.continuation,event:current.event,driver:r.continuation})};
     if(r.status==='disrupted')return {status:'disrupted',changes,events,trace};
     current=resumeStrikePhase(working,json(current.continuation),current.event,geometry,random);
   }
   throw Error('Strike phase limit');
 }
 return {
   begin(state:readonly Combatant[],action:PreparedAction,input:StrikeInput,random:RandomSource){return run(state,action,random,beginStrikePhase(state,input,geometry,random));},
   resume(state:readonly Combatant[],action:PreparedAction,value:Json,decision:ReactionDecision,random:RandomSource):EventResolution{
     const saved=value as unknown as {kind:string;phase:Phase;event:RuleEvent;driver:Json};
     if(saved?.kind!=='strike-window-v1')throw Error('Invalid Strike window');
     const resumed=driver.resume([...state],action,saved.driver,decision,random);
     const r=resumed.resolution as EventResolution;
     if(r.status==='pending')return {...r,continuation:json({...saved,driver:r.continuation})};
     if(r.status==='disrupted')return r;
     const working=apply(state,r.changes??[]);
     const next=run(working,action,random,resumeStrikePhase(working,json(saved.phase),saved.event,geometry,random),resumed.schedule);
     return {...next,changes:[...(r.changes??[]),...(next.changes??[])],events:[...(r.events??[]),...(next.events??[])],trace:[...(r.trace??[]),...(next.trace??[])]};
   },
 };
}
