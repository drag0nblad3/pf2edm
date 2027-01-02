import {cancellationGrant,CANCEL_MISFORTUNE_ACTION,CANCEL_MISFORTUNE_WINDOW,CANCEL_MISFORTUNE_CHANGE,consumeMisfortuneCancellation} from './nativePrimitiveNextAttackFortune';
import {guidedChoices,ampedGuidanceBonus,ampedGuidancePayment} from './ampedGuidance';
import type {NumericModifier} from '../resolution/modifiers';
import {spendEsotericWarden} from './priorityClassDefenses';
import {attackMisfortune,spendAttackMisfortune,nextRollFortune} from '../combat/attackMisfortune';
import {jinxedAttackChange,jinxedAttackEvent} from './jinxedAttack';
import {revealed} from '../combat/stealthDetection';
import {spendFlankingIllusion} from '../combat/defensiveGeometry';
import {spendNextAttackHelp} from '../combat/nextAttack';
import type {Combatant,AttributeKey} from '../../../types/pf2e';
import type {ActionDefinition,Json,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {settleVesselDefense} from './vesselDefenses';
import {checkedDie,dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {resolveSpellAttackRoll,type SpellAttackContext} from './spellChecks';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {consumeFeintAttackEffects,consumeOverextendingFeint} from './feintAttackEffects';
import {consumeMonsterHunterReward} from './monsterHunter';
import {consumeWhispersOfWeakness} from '../../oracleClass';
import {SPELL_MANEUVERS,type SpellManeuver} from '../spellcasting/spellManeuver';
import {hasCondition,removeCondition} from '../combat/conditionState';

const type='primitive.native-spell-attack';
const degrees=['criticalFailure','failure','success','criticalSuccess'] as const;
const json=(x:unknown):Json=>{if(!isJson(x))throw Error('Invalid attack evidence');return x;};
const exact=(x:unknown,keys:string[]):x is Record<string,unknown>=>isRecord(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
/** featSpellAttack: a class feat action that rolls a spell attack with its owner's spell statistic (featSpellProgram.ts). */
export interface NativeSpellAttackReview {ordinarySpellAttack:true;castRank:number;featSpellAttack?:true}
export interface NativeSpellAttackAuthority {
 ordinaryRollAuthorized:true;attackBonus:number;attribute?:AttributeKey;ac:number;circumstanceBonus:number;context?:SpellAttackContext;
}
type Authorize=(state:readonly Combatant[],origin:Combatant,target:Combatant,source:RuleSource,rangeMode:'ranged'|'melee',offGuard:boolean,defense?:SpellManeuver)=>NativeSpellAttackAuthority|undefined;
function policy(x:unknown){
 const volley=isRecord(x)&&x.volley===true;
 if(!exact(x,['rank','traits','rangeMode','reduceCircumstanceAC',...(volley?['volley']:[]),...(isRecord(x)?['offGuard','defense'].filter(k=>Object.hasOwn(x,k)):[])])||x.defense!==undefined&&!SPELL_MANEUVERS.includes(x.defense as SpellManeuver)||x.offGuard!==undefined&&x.offGuard!==true||typeof x.rank!=='number'||!Number.isSafeInteger(x.rank)||x.rank<1||x.rank>10||!Array.isArray(x.traits)||!x.traits.every(t=>typeof t==='string')||(x.rangeMode!=='ranged'&&x.rangeMode!=='melee')||typeof x.reduceCircumstanceAC!=='number'||!Number.isSafeInteger(x.reduceCircumstanceAC)||x.reduceCircumstanceAC<0||x.reduceCircumstanceAC>4)return;
 return {rank:x.rank,traits:x.traits as string[],rangeMode:x.rangeMode as 'ranged'|'melee',reduceCircumstanceAC:x.reduceCircumstanceAC,offGuard:x.offGuard===true,defense:x.defense as SpellManeuver|undefined,...(volley?{volley:true as const}:{})};
}
export const HERO_POINT='fortune:hero-point';
const heroPointAvailable=(a:Combatant)=>a.side==='pc'&&Number.isSafeInteger(a.heroPoints)&&a.heroPoints>0;
function settle(origin:Combatant,target:Combatant,authority:NativeSpellAttackAuthority,data:NonNullable<ReturnType<typeof policy>>,instance:NonNullable<EffectInvocation['action']['context']['instance']>,v:EffectInvocation,natural:number,window?:'hero'|'amped-guidance',suffix='',lift?:NumericModifier){
 const ac=authority.ac-Math.min(authority.circumstanceBonus,data.reduceCircumstanceAC);
 // The attacks of one volley share the multiple attack penalty it began with.
 const previousAttacks=data.volley?origin.attacksThisTurn-Math.max(0,v.action.context.targetIds.indexOf(target.id)):undefined;
 const result=resolveSpellAttackRoll(origin,target,data,authority.attackBonus,natural,ac,{...authority.context,...(previousAttacks===undefined?{}:{previousAttacks}),onOwnTurn:true,...(lift?{extra:[...(authority.context?.extra??[]),lift]}:{}),rangeMode:data.rangeMode,attribute:authority.attribute,...(hasCondition(origin,'Sure Strike')?{ignoreCircumstancePenalties:true}:{})});
 const event:RuleEvent={id:v.occurrenceId+':check'+suffix,type:'check.after',transactionId:instance.rootId,actorId:origin.id,actionId:instance.actionId,instance,targetIds:[target.id],data:{kind:'attack',natural,total:result.rollTotal,dc:ac,degree:result.degree,...(window?{window}:{})}};
 return {result,event};
}
function attemptChange(v:EffectInvocation,instance:NonNullable<EffectInvocation['action']['context']['instance']>,originId:string,targetId:string,heroPoint:boolean,total:number,cancelMisfortune=false):StateChange{
 return {id:v.occurrenceId+':attack',type,entityId:originId,source:v.action.definition.source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,targetId,total,...(heroPoint?{heroPoint:true}:{}),...(cancelMisfortune?{cancelMisfortune:true}:{})}};
}
/** Native check leaf: no spell identities, damage, conditions, or branch
 * execution. EffectRegistry owns outcomes and all dependent leaves. */
export function nativePrimitiveSpellAttack(lookup:(id:string)=>ActionDefinition|undefined,authorize:Authorize,defended?:Parameters<typeof settleVesselDefense>[5]&{outcomeWindows?:boolean},guided:Parameters<typeof guidedChoices>[2]=defended):{contract:PrimitiveNativeContract<Combatant[],NativeSpellAttackReview>;mutate:MutationPort<Combatant[]>}{
 function scope(state:readonly Combatant[],action:ActionDefinition,originId:string,targetId:string,rangeMode:'ranged'|'melee',offGuard:boolean,defense?:SpellManeuver){
  const origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId);
  if(!origin||!target||origin.defeated||target.defeated||origin.id===target.id||new Set(state.map(a=>a.id)).size!==state.length)throw Error('Invalid attack recipient');
  const authority=authorize(state,origin,target,action.source,rangeMode,offGuard,defense);
  if(!authority?.ordinaryRollAuthorized||![authority.attackBonus,authority.ac,authority.circumstanceBonus].every(Number.isSafeInteger)||authority.circumstanceBonus<0||!planCombatActionDebit(state,originId,0,1,'ordinary'))throw Error('Missing native attack authority');
  return {origin,target,authority};
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,instance=v.action.context.instance,registered=lookup(action.id),data=policy(v.effect.data);
  if(!instance||instance.mode!=='ordinary'||!data||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='target'||!v.targetId||!v.action.context.targetIds.includes(v.targetId))throw Error('Unbound attack invocation');
  return {...scope(state,action,v.action.context.actorId,v.targetId,data.rangeMode,data.offGuard,data.defense),data,instance};
 }
 /** The settled roll, after what surrounds the target (Trickster's Mirrors) had its say. */
 function finish(state:readonly Combatant[],v:EffectInvocation,instance:NonNullable<EffectInvocation['action']['context']['instance']>,origin:Combatant,target:Combatant,result:ReturnType<typeof settle>['result'],heroPoint:boolean,events:RuleEvent[],die:DieRoller,cancelMisfortune=false){
  const jinx=attackMisfortune(origin)&&!hasCondition(origin,'Sure Strike')&&!nextRollFortune(origin)&&!cancelMisfortune?jinxedAttackChange(v.occurrenceId+':jinxed',origin,result.degree,die):undefined;
  const defense=defended&&settleVesselDefense(state,{id:v.occurrenceId,rootId:instance.rootId},origin.id,target.id,result.degree,defended,die,false);
  return {status:'continue' as const,outcome:defense?.intercepted?'failure' as const:result.degree,changes:[attemptChange(v,instance,origin.id,target.id,heroPoint,result.rollTotal,cancelMisfortune),...(defense?.changes??[]),...(jinx?[jinx]:[])],trace:[],events:[...events,...(defense?.events??[]),...(jinx?[jinxedAttackEvent(origin,jinx,instance.rootId)]:[])]};
 }
 /** A failed roll may still be lifted by an ally's amped Guidance before it settles. */
 function conclude(state:readonly Combatant[],v:EffectInvocation,call:ReturnType<typeof invoke>,natural:number,heroPoint:boolean,events:RuleEvent[],die:DieRoller,cancelMisfortune=false){
  const {origin,target,authority,data,instance}=call,{result,event}=settle(origin,target,authority,data,instance,v,natural,'amped-guidance',':guidance');
  const choices=guidedChoices(state,origin.id,guided,event.id,result.degree,m=>settle(origin,target,authority,data,instance,v,natural,undefined,'',m).result.degree);
  return choices.length?{status:'pending' as const,windowId:v.occurrenceId+':guidance',choices,continuation:{natural,guided:true,...(heroPoint?{heroPoint:true}:{}),...(cancelMisfortune?{cancelMisfortune:true}:{})},changes:[],events:[...events,event],trace:[]}:
   finish(state,v,instance,origin,target,result,heroPoint,events,die,cancelMisfortune);
 }
 return {contract:{fanout:'independent',maxPlanOccurrences:1,handler:{type,targetScoped:true,outcomes:degrees,
  // The final attack roll total, for a consumer comparing it with another AC (axe critical specialization).
  numericOutputs:['attack-total'],
  readNumericOutputs(v,changes){
   const d=changes.find(c=>c.id===v.occurrenceId+':attack'&&c.type===type)?.data;
   if(typeof d?.total!=='number')throw Error('Missing attack total receipt');
   return {'attack-total':Math.max(0,d.total)};
  },
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'primitive-attack-preflight',ruleId:v.effect.id,message:String(e)}];}},
  begin(state,v,random){
   const call=invoke(state,v),{origin,target,authority,data,instance}=call;
   const grant=cancellationGrant(origin);
   if(grant&&!data.volley&&v.action.definition.source.kind==='spell'){
    const id=v.occurrenceId+':cancel-misfortune',event:RuleEvent={id,type:'check.before',transactionId:instance.rootId,actorId:origin.id,actionId:instance.actionId,instance,targetIds:[target.id],data:{kind:'attack',window:CANCEL_MISFORTUNE_WINDOW}};
    return {status:'pending',windowId:id,choices:[{id:JSON.stringify([id,origin.id,CANCEL_MISFORTUNE_ACTION,grant.sourceId]),eventId:id,reactorId:origin.id,actionId:CANCEL_MISFORTUNE_ACTION}],continuation:json({cancelWindow:true}),changes:[],events:[event],trace:[]};
   }
   const die=dieRollerFromRandom(random),first=checkedDie(die,20);
   // Sure Strike: roll twice and use the better result. It is already a
   // fortune effect, so no Hero Point reroll is offered on top of it.
   const sure=hasCondition(origin,'Sure Strike')||!!nextRollFortune(origin),jinxed=!!attackMisfortune(origin),natural=sure===jinxed?first:(sure?Math.max:Math.min)(first,checkedDie(die,20));
   // A Hero Point reroll is a fortune decision by the caster after seeing the
   // result (Player Core, Hero Points). Offer it before any change commits.
   if(!sure&&!jinxed&&heroPointAvailable(origin)){
    const {event}=settle(origin,target,authority,data,instance,v,natural,'hero');
    const choice={id:JSON.stringify([event.id,origin.id,'hero-point']),eventId:event.id,reactorId:origin.id,actionId:HERO_POINT};
    return {status:'pending',windowId:v.occurrenceId+':hero',choices:[choice],continuation:json({natural}),changes:[],events:[event],trace:[]};
   }
   const {event}=settle(origin,target,authority,data,instance,v,natural);
   return conclude(state,v,call,natural,false,[event],die);
  },
  resume(state,v,continuation,decision,random){
   const call=invoke(state,v),{origin,target,authority,data,instance}=call;
   if(exact(continuation,['cancelWindow'])&&continuation.cancelWindow===true){
    const grant=cancellationGrant(origin),window=v.occurrenceId+':cancel-misfortune',offered=JSON.stringify([window,origin.id,CANCEL_MISFORTUNE_ACTION,grant?.sourceId]);
    if(!grant||data.volley||v.action.definition.source.kind!=='spell'||decision.windowId!==window||decision.choiceId!==null&&decision.choiceId!==offered)throw Error('Stale misfortune cancellation decision');
    const die=dieRollerFromRandom(random),first=checkedDie(die,20),cancel=decision.choiceId!==null,natural=cancel?first:Math.min(first,checkedDie(die,20));
    const {event}=settle(origin,target,authority,data,instance,v,natural);
    return conclude(state,v,call,natural,false,[event],die,cancel);
   }
   const held=isRecord(continuation)&&continuation.guided===true?continuation:undefined;
   if(!exact(continuation,held?['natural','guided',...(held.heroPoint===true?['heroPoint']:[]),...(held.cancelMisfortune===true?['cancelMisfortune']:[])]:['natural'])||typeof continuation.natural!=='number'||!Number.isSafeInteger(continuation.natural)||continuation.natural<1||continuation.natural>20)throw Error('Invalid Hero Point continuation');
   if(held){
    const natural=continuation.natural,heroPoint=held.heroPoint===true,cancel=held.cancelMisfortune===true,id=v.occurrenceId+':check:guidance',{result}=settle(origin,target,authority,data,instance,v,natural);
    const choice=decision.choiceId===null?undefined:guidedChoices(state,origin.id,guided,id,result.degree,m=>settle(origin,target,authority,data,instance,v,natural,undefined,'',m).result.degree).find(c=>c.id===decision.choiceId);
    if(decision.windowId!==v.occurrenceId+':guidance'||decision.choiceId!==null&&!choice)throw Error('Stale amped Guidance decision');
    if(!choice)return finish(state,v,instance,origin,target,result,heroPoint,[],dieRollerFromRandom(random),cancel);
    const lifted=settle(origin,target,authority,data,instance,v,natural,undefined,':guided',ampedGuidanceBonus(state.find(a=>a.id===choice.reactorId)!));
    const settled=finish(state,v,instance,origin,target,lifted.result,heroPoint,[lifted.event],dieRollerFromRandom(random),cancel);
    return {...settled,changes:[...settled.changes,ampedGuidancePayment(v.occurrenceId+':guidance',choice.reactorId,origin.id,id)]};
   }
   const window=v.occurrenceId+':hero',offered=JSON.stringify([v.occurrenceId+':check',origin.id,'hero-point']);
   if(decision.windowId!==window||decision.choiceId!==null&&decision.choiceId!==offered||!heroPointAvailable(origin))throw Error('Stale Hero Point decision');
   if(decision.choiceId===null){
    // The window's check event already records the kept roll.
    return conclude(state,v,call,continuation.natural,false,[],dieRollerFromRandom(random));
   }
   // Reroll and take the second result.
   const die=dieRollerFromRandom(random),natural=checkedDie(die,20);
   const {event}=settle(origin,target,authority,data,instance,v,natural,undefined,':reroll');
   return conclude(state,v,call,natural,true,[event],die);
  }
 },bind(op,review,authority){
  if(!authority.ordinarySpellAttack||review.action.source.kind!=='spell'&&!(review.action.source.kind==='feat'&&authority.featSpellAttack===true)||!exact(op.data,['rangeMode','reduceCircumstanceAC',...['offGuard','defense'].filter(k=>Object.hasOwn(op.data,k)),...(op.data.volley===true?['volley']:[])]))return {ok:false,reason:'Ordinary spell attack authority required'};
  // Several attacks in one cast say when the multiple attack penalty rises.
  if(review.action.target.max>1!==(op.data.volley===true))return {ok:false,reason:'Several attacks need one volley'};
  const data={rank:authority.castRank,traits:(review.action.traits.spell??[]).map(t=>t.id),...op.data};
  return policy(data)?{ok:true,data}:{ok:false,reason:'Invalid attack parameters'};
 }},mutate(state,change){
  const d=change.data;
  const cancel=isRecord(d)&&Object.hasOwn(d,'cancelMisfortune'),heroPoint=isRecord(d)&&Object.hasOwn(d,'heroPoint'),total=isRecord(d)&&Object.hasOwn(d,'total');
  if(change.type!==type||!exact(d,['actionId','effectId','transactionId','targetId',...(heroPoint?['heroPoint']:[]),...(total?['total']:[]),...(cancel?['cancelMisfortune']:[])])||cancel&&(d.cancelMisfortune!==true||heroPoint)||heroPoint&&d.heroPoint!==true||total&&!Number.isSafeInteger(d.total)||![d.actionId,d.effectId,d.transactionId,d.targetId].every(x=>typeof x==='string'&&x.length))throw Error('Invalid attack attempt receipt');
  const action=lookup(String(d.actionId)),effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  const data=effect&&policy(effect.data);
  if(!action||!effect||!data||!equalJson(json(action.source),json(change.source))||change.id!==JSON.stringify([d.transactionId,d.effectId,d.targetId])+':attack')throw Error('Unbound attack receipt');
  scope(state,action,change.entityId,String(d.targetId),data.rangeMode,data.offGuard,data.defense);
  const debit=planCombatActionDebit(state,change.entityId,0,1,'ordinary');
  if(!debit)throw Error('Missing attack MAP debit');
  if(data.rangeMode==='melee')state=spendFlankingIllusion(state,String(d.targetId),change.entityId);
  if(cancel){
   const grant=cancellationGrant(state.find(a=>a.id===change.entityId)!);
   if(!grant||data.volley||action.source.kind!=='spell')throw Error('Missing misfortune cancellation');
   state=consumeMisfortuneCancellation(state,{id:change.id+':cancel',type:CANCEL_MISFORTUNE_CHANGE,entityId:change.entityId,source:{id:grant.sourceId!,kind:'spell',name:'Misfortune Cancellation'},data:{sourceId:grant.sourceId!,eventId:change.id}});
  }
  const attacker=state.find(a=>a.id===change.entityId)!;
  return applyCombatActionDebit(state,debit).map(a=>{
   if(a.id===change.entityId){
    if(heroPoint&&!heroPointAvailable(a))throw Error('Hero Point unavailable');
    const used=spendAttackMisfortune(revealed(consumeFeintAttackEffects(a,String(d.targetId),data.rangeMode==='melee')));
    return {...used,conditions:consumeWhispersOfWeakness(consumeMonsterHunterReward(removeCondition(removeCondition(used.conditions,'Sure Strike'),'Misfortune Cancellation Active'),'Monster Hunter',String(d.targetId)),String(d.targetId)),...(heroPoint?{heroPoints:a.heroPoints-1}:{})};
   }
   if(a.id===d.targetId){const used=spendEsotericWarden(spendNextAttackHelp(consumeOverextendingFeint(a,change.entityId),attacker,state,data.rangeMode==='melee'),change.entityId,'ac');return {...used,conditions:consumeMonsterHunterReward(used.conditions,'Monster Warden',change.entityId)};}
   return a;
  });
 }};
}
