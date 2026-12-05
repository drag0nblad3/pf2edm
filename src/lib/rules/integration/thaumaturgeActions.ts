import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleEvent,EventResolution,Json,RandomSource,ReactionDecision} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {applyChanges,type MutationPort} from '../core/transactions';
import {createManipulateReactionDriver,manipulateThreats} from './equipmentActions';
import {strikePilotIssues} from './atomicStrike';
import type {GroundGeometry} from './groundMovement';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {dieRollerFromRandom,evaluateCheckDegree,resolveFlatCheck} from '../resolution/checks';
import {stackModifiers} from '../resolution/modifiers';
import {combatConditionCandidates} from './combatConditionModifiers';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {addOrUpdateCondition,hasCondition} from '../combat/conditionState';
import {combatLightsForState} from './wispAbilities';
import {getLevelDC} from '../../pf2eRules';
import {consumeGuidance,guidanceBonus} from '../../playerRules';
import {isThaumaturge,implementHeld,exploitChoices,exploitCreatureKey,chooseExploit} from './thaumaturge';

export const EXPLOIT_VULNERABILITY='class:exploit-vulnerability';
const source={id:EXPLOIT_VULNERABILITY,kind:'class' as const,name:'Exploit Vulnerability'};
const traits=['manipulate','esoterica','thaumaturge'];
export const exploitDefinition:ActionDefinition={id:EXPLOIT_VULNERABILITY,source,automation:'automated',traits:{action:traits.map(id=>({id}))},
 costs:[{id:EXPLOIT_VULNERABILITY+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[{id:EXPLOIT_VULNERABILITY+':check',type:EXPLOIT_VULNERABILITY,data:{}}]};
export function exploitRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:EXPLOIT_VULNERABILITY,targetIds:[targetId]};
}
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
function validateExploit(state:readonly Combatant[],actorId:string,targetId:string,geometry?:GroundGeometry):string|undefined{
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!actor||!isThaumaturge(actor)||!implementHeld(actor))return 'Thaumaturge with a held implement required';
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actorId)return 'Acting turn and encounter geometry required';
 if(!target||target.side!=='enemy'||target.defeated)return 'Choose a living hostile creature';
 if(actor.exploitRound===geometry.strike.round)return 'Exploit Vulnerability already used this round';
 if(combatActionRestrictions(actor,{id:EXPLOIT_VULNERABILITY,traits}).length||['Confused','Fleeing','Controlled'].some(c=>hasCondition(actor,c as 'Confused'|'Fleeing'|'Controlled')))return 'Cannot voluntarily Exploit Vulnerability';
 if(!actor.lores?.some(l=>/^esoteric lore$/i.test(l.name.trim())))return 'Esoteric Lore missing';
 const vis=getTargetVisibilityState(actor,target,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.strike.lightSources,state),geometry.strike.darknessZones);
 if(vis.state==='hidden'||checkCreatureLine(actor,target,geometry.tileMap).blocked)return 'You must see the creature';
 if(manipulateThreats(state,actor,geometry).some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actorId,weapon.id,geometry.strike!,'reaction',0).length))return 'Unsupported Manipulate reaction; manual adjudication required';
}
export function applyExploitChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),target=state.find(c=>c.id===change.data.targetId);
 const degree=change.data.degree as DegreeOfSuccess|undefined,round=change.data.round;
 if(!actor||!target||!isThaumaturge(actor)||typeof round!=='number'||actor.exploitRound===round)throw Error('Invalid vulnerability mutation');
 if(degree!==undefined&&!['criticalSuccess','success','failure','criticalFailure'].includes(degree))throw Error('Invalid vulnerability degree');
 let next:Combatant={...actor,exploitRound:round};
 // A disrupted attempt consumes the frequency but does not settle a new vulnerability.
 if(degree!==undefined){
  const choices=exploitChoices(actor.level,degree,target.weaknesses??[]);
  next={...next,exploitedVulnerability:undefined,exploitPending:choices.length?{targetId:target.id,creatureKey:exploitCreatureKey(target),choices}:undefined,
    conditions:degree==='criticalFailure'?addOrUpdateCondition(consumeGuidance(actor.conditions),{name:'Off-Guard',durationRounds:1,expiresAt:'start',expiresOnId:actor.id}):consumeGuidance(actor.conditions)};
  if(choices.length===1)next=chooseExploit(next,choices[0]);
 }
 return state.map(c=>c.id===actor.id?next:c);
}
export function createExploitHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const driver=createManipulateReactionDriver(geometry,mutate);
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>validateExploit(state,i.action.context.actorId,i.action.context.targetIds[0],geometry);
 const settle=(state:readonly Combatant[],i:EffectInvocation,random:RandomSource,resolution:EventResolution,trigger?:RuleEvent):EventResolution=>{
  const changes=[...resolution.changes??[]],events=[...(trigger?[trigger]:[]),...resolution.events??[]],trace=[...resolution.trace??[]];
  if(resolution.status==='pending')return {...resolution,changes,events,trace,continuation:json({kind:'exploit-window-v1',occurrenceId:i.occurrenceId,inner:resolution.continuation})};
  const context=i.action.context,instance=context.instance!;
  const working=applyChanges([...state],changes,mutate,new Set());
  const actor=working.find(c=>c.id===context.actorId)!,target=working.find(c=>c.id===context.targetIds[0])!;
  const append=(degree?:DegreeOfSuccess)=>changes.push({id:i.occurrenceId,type:'thaumaturge.exploit',entityId:actor.id,source,data:{targetId:target.id,round:geometry!.strike!.round,...(degree?{degree}:{})}});
  if(resolution.status==='disrupted'||issue(working,i)){append();return {status:'disrupted',changes,events,trace};}
  const roll=dieRollerFromRandom(random);
  const flat=actionDisruption(projectCombatConditions(actor),{id:EXPLOIT_VULNERABILITY,traits});
  const vis=getTargetVisibilityState(actor,target,geometry!.encounter,geometry!.tileMap,combatLightsForState(geometry!.strike!.lightSources,working),geometry!.strike!.darknessZones);
  for(const dc of [flat?.dc??0,vis.flatCheckDC]){
   if(!dc)continue;
   const result=resolveFlatCheck(dc,roll);
   events.push({id:i.occurrenceId+':flat:'+events.length,type:'check.after',transactionId:instance.rootId,actorId:actor.id,actionId:EXPLOIT_VULNERABILITY,targetIds:[target.id],instance,data:{kind:'flat',natural:result.natural,dc,success:result.success}});
   if(!result.success){append();return {status:'disrupted',changes,events,trace};}
  }
  const lore=actor.lores!.find(l=>/^esoteric lore$/i.test(l.name.trim()))!;
  const modifier=lore.modifier+stackModifiers([...combatConditionCandidates(actor,'skill-mental','cha'),{source:'Guidance',type:'status',value:guidanceBonus(actor.conditions)}]).total;
  const natural=roll(20),total=natural+modifier,dc=getLevelDC(target.level),degree=evaluateCheckDegree(natural,total,dc);
  append(degree);
  const choices=exploitChoices(actor.level,degree,target.weaknesses??[]);
  const discovery=degree==='criticalSuccess'?'Weaknesses: '+(target.weaknesses?.map(w=>w.type+' '+w.value).join(', ')||'none')+'; Resistances: '+(target.resistances?.map(w=>w.type+' '+w.value).join(', ')||'none')+'; Immunities: '+(target.immunities?.join(', ')||'none'):degree==='success'?'Highest weakness: '+(choices.find(c=>c.mode==='mortal')?.type??'none'):'';
  events.push({id:i.occurrenceId+':result',type:'check.after',transactionId:instance.rootId,actorId:actor.id,actionId:EXPLOIT_VULNERABILITY,targetIds:[target.id],instance,data:{kind:'skill',natural,total,dc,degree,discovery}});
  return {status:'continue',changes,events,trace};
 };
 return {type:EXPLOIT_VULNERABILITY,validate(state,i){const reason=issue(state,i);return reason?[{code:'exploit-unavailable',ruleId:EXPLOIT_VULNERABILITY,message:reason,source}]:[];},
  begin(state,i,random){
   const context=i.action.context,instance=context.instance;
   if(!instance||issue(state,i))throw Error('Exploit Vulnerability unavailable');
   const trigger:RuleEvent={id:i.occurrenceId+':manipulate',type:'action.started',transactionId:instance.rootId,actorId:context.actorId,actionId:EXPLOIT_VULNERABILITY,targetIds:context.targetIds,instance,data:{window:'equipment-manipulate'}};
   return settle(state,i,random,driver.open(state,i.action,trigger,random).resolution as EventResolution,trigger);
  },
  resume(state,i,value,decision:ReactionDecision,random){
   const saved=value as unknown as {kind:string;occurrenceId:string;inner:Json};
   if(saved?.kind!=='exploit-window-v1'||saved.occurrenceId!==i.occurrenceId)throw Error('Invalid Exploit Vulnerability continuation');
   return settle(state,i,random,driver.resume(state,i.action,saved.inner,decision,random).resolution as EventResolution);
  }};
}
