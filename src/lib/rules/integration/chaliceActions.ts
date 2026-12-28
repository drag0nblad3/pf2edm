import {chaliceAmounts} from './implementAdept';
import {staticRegenerationAuthorityKey,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleEvent,EventResolution,Json,RandomSource,ReactionDecision} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {applyChanges,type MutationPort} from '../core/transactions';
import type {GroundGeometry} from './groundMovement';
import {createManipulateReactionDriver,manipulateThreats} from './equipmentActions';
import {strikePilotIssues} from './atomicStrike';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {dieRollerFromRandom,resolveFlatCheck} from '../resolution/checks';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {hasCondition} from '../combat/conditionState';
import {isThaumaturge,implementHeld} from './thaumaturge';
import {implementForActivity,applyImplementActivitySwap} from './implementActivitySwap';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {applyCombatHealing} from './combatHealing';
import {roundUseIssue,spendRoundUse,lastRoundUse} from './abilityResources';
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;

export const DRINK_CHALICE='class:drink-from-the-chalice';
const chaliceSource={id:DRINK_CHALICE,kind:'class' as const,name:'Drink from the Chalice'};
const chaliceTraits=['magical','manipulate','thaumaturge'];
const refillKey=DRINK_CHALICE+':refill';
export const drinkChaliceDefinition:ActionDefinition={id:DRINK_CHALICE,source:chaliceSource,automation:'automated',traits:{action:chaliceTraits.map(id=>({id}))},
 costs:[{id:DRINK_CHALICE+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:DRINK_CHALICE+':effect',type:DRINK_CHALICE,data:{}}]};
export function drinkChaliceRequest(id:string,actorId:string,targetId:string,mode:'sip'|'drain'):ActionRequest{
 return {id,actorId,actionId:DRINK_CHALICE,targetIds:[targetId],choices:{mode}};
}
export function chaliceCanDrain(actor:Combatant,round:number):boolean{
 const last=lastRoundUse(actor,refillKey);
 return last===undefined||round-last>=100;
}
function chaliceIssue(state:readonly Combatant[],i:EffectInvocation,geometry?:GroundGeometry):string|undefined{
 const ctx=i.action.context,original=state.find(c=>c.id===ctx.actorId),target=state.find(c=>c.id===ctx.targetIds[0]);
 const actor=original&&implementForActivity(original,'chalice');
 if(!actor)return 'Held or swappable chalice required';
 if(actor!==original&&(!geometry||manipulateThreats(state,original!,geometry).length))return 'Free implement swap reaction requires manual settlement';
 if(!geometry?.strike||geometry.strike.turnOwnerId!==actor.id)return 'Acting turn required';
 const round=geometry.strike.round,mode=ctx.facts['chalice.mode'];
 const issue=roundUseIssue(actor,DRINK_CHALICE,{encounterId:geometry.strike.encounter.id,round});
 if(issue)return 'Chalice frequency: '+issue;
 if(mode!=='sip'&&mode!=='drain')return 'Choose sip or drain';
 if(mode==='drain'&&!chaliceCanDrain(actor,round))return 'Chalice has not refilled';
 if(!target||target.side!==actor.side||target.defeated||target.id!==actor.id&&(creatureDistanceFt(actor,target)>5||checkCreatureLine(actor,target,geometry.tileMap).blocked))return 'Choose yourself or an adjacent ally';
 if(hasCondition(target,'Sickened'))return 'The drinker cannot willingly ingest while sickened';
 if(combatActionRestrictions(actor,{id:DRINK_CHALICE,traits:chaliceTraits,willinglyIngests:actor.id===target.id}).length||actor.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return 'Cannot voluntarily Drink from the Chalice';
 if(manipulateThreats(state,actor,geometry).some(({reactor,weapon})=>strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length))return 'Unsupported Manipulate reaction; manual adjudication required';
}
export function applyChaliceChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 if(change.data.mode==='swap')return applyImplementActivitySwap(state,change,'chalice',DRINK_CHALICE);
 const actor=state.find(c=>c.id===change.entityId),d=change.data,round=d.round;
 if(!actor||change.source.id!==DRINK_CHALICE||!isThaumaturge(actor)||actor.thaumaturgeImplement!=='chalice'||typeof round!=='number'||!Number.isSafeInteger(round)||round<1||typeof d.encounterId!=='string')throw Error('Invalid chalice use');
 const clock={encounterId:d.encounterId,round},used=spendRoundUse(actor,DRINK_CHALICE,clock);
 if(d.mode==='disrupted')return state.map(c=>c.id===actor.id?used:c);
 const target=state.find(c=>c.id===d.targetId);
 if(!implementHeld(actor)||!target||target.side!==actor.side||target.defeated||hasCondition(target,'Sickened')||d.mode!=='sip'&&d.mode!=='drain'||d.mode==='drain'&&!chaliceCanDrain(actor,round))throw Error('Invalid chalice drink');
 const drained=d.mode==='drain'||!chaliceCanDrain(actor,round);
 const next=state.map(c=>c.id===actor.id?(drained?spendRoundUse(used,refillKey,clock):used):c);
 if(d.mode==='drain')return applyCombatHealing(next,target.id,chaliceAmounts(actor,target.id).drainHeal).state;
 const amount=chaliceAmounts(actor,target.id).sipTempHp;
 return next.map(c=>c.id===target.id&&amount>=c.tempHp?grantCombatTemporaryHp(c,amount,DRINK_CHALICE+':'+actor.id,true,undefined,undefined,{kind:'turns',actorId:actor.id,boundary:'end',remaining:2}):c);
}
export function createChaliceHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>):EffectHandler<Combatant[]>{
 const driver=createManipulateReactionDriver(geometry,mutate);
 const issue=(state:readonly Combatant[],i:EffectInvocation)=>chaliceIssue(state,i,geometry);
 const settle=(state:readonly Combatant[],i:EffectInvocation,random:RandomSource,resolution:EventResolution,trigger?:RuleEvent):EventResolution=>{
  const changes=[...resolution.changes??[]],events=[...(trigger?[trigger]:[]),...resolution.events??[]],trace=[...resolution.trace??[]];
  if(resolution.status==='pending')return {...resolution,changes,events,trace,continuation:json({kind:'chalice-window-v1',occurrenceId:i.occurrenceId,inner:resolution.continuation,regenerationKey:staticRegenerationAuthorityKey(geometry?.strike?.regeneration)})};
  const working=applyChanges([...state],changes,mutate,new Set()),ctx=i.action.context,instance=ctx.instance!;
  const actor=working.find(c=>c.id===ctx.actorId)!,target=working.find(c=>c.id===ctx.targetIds[0])!,round=geometry!.strike!.round;
  const change=(mode:Json):StateChange=>({id:i.occurrenceId,type:'thaumaturge.chalice',entityId:actor.id,source:chaliceSource,data:{round,encounterId:geometry!.strike!.encounter.id,mode,targetId:target.id}});
  if(resolution.status==='disrupted'||issue(working,i)){changes.push(change('disrupted'));return {status:'disrupted',changes,events,trace};}
  const flat=actionDisruption(projectCombatConditions(actor),{id:DRINK_CHALICE,traits:chaliceTraits});
  if(flat){
   const result=resolveFlatCheck(flat.dc,dieRollerFromRandom(random));
   events.push({id:i.occurrenceId+':flat',type:'check.after',transactionId:instance.rootId,actorId:actor.id,actionId:DRINK_CHALICE,targetIds:[target.id],instance,data:{kind:'flat',natural:result.natural,dc:flat.dc,success:result.success}});
   if(!result.success){changes.push(change('disrupted'));return {status:'disrupted',changes,events,trace};}
  }
  changes.push(change(ctx.facts['chalice.mode']));
  return {status:'continue',changes,events,trace};
 };
 return {type:DRINK_CHALICE,validate(state,i){const reason=issue(state,i);return reason?[{code:'chalice-unavailable',ruleId:DRINK_CHALICE,message:reason,source:chaliceSource}]:[];},
  begin(state,i,random){
   const ctx=i.action.context,instance=ctx.instance;
   if(!instance||issue(state,i))throw Error('Drink from the Chalice unavailable');
   const actor=state.find(c=>c.id===ctx.actorId)!;
   const projected=implementForActivity(actor,'chalice')!;
   const swap:StateChange[]=projected===actor?[]:[{id:i.occurrenceId+':swap',type:'thaumaturge.chalice',entityId:actor.id,source:chaliceSource,data:{mode:'swap',implement:'chalice',from:actor.thaumaturgeImplement!}}];
   const trigger:RuleEvent={id:i.occurrenceId+':manipulate',type:'action.started',transactionId:instance.rootId,actorId:ctx.actorId,actionId:DRINK_CHALICE,targetIds:ctx.targetIds,instance,data:{window:'equipment-manipulate'}};
   const working=applyChanges([...state],swap,mutate,new Set());
   const opened=driver.open(working,i.action,trigger,random).resolution as EventResolution;
   return settle(state,i,random,{...opened,changes:[...swap,...opened.changes??[]]},trigger);
  },
  resume(state,i,value,decision:ReactionDecision,random){
   const saved=value as unknown as {kind:string;occurrenceId:string;inner:Json;regenerationKey?:string};
   if(nativeRegenerationIssue(state,geometry?.encounter.id,geometry?.strike?.regeneration)||saved?.regenerationKey!==staticRegenerationAuthorityKey(geometry?.strike?.regeneration)||saved?.kind!=='chalice-window-v1'||saved.occurrenceId!==i.occurrenceId)throw Error('Invalid chalice continuation');
   return settle(state,i,random,driver.resume(state,i.action,saved.inner,decision,random).resolution as EventResolution);
  }};
}
