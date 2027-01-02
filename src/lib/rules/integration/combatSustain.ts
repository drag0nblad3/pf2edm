import {raiseRenewableShield} from '../effects/createdArmor';
import {giveGift,sustainGives} from './sustainedGifts';
import type {Combatant,ConditionInstance,ConditionName} from '../../../types/pf2e';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {advanceTurnSustainClock,conditionSustainClock,hasConditionSustainClock,writeConditionSustainClock,type TurnSustainClock} from '../effects/durations';
import {settleEffectAction} from '../effects/effectActions';
import {settleLiveCompiledLifecycle} from './liveCompiledEffects';
import {dismissOnDamageType,isDismissibleCompiledSpell} from '../../compendium/compiledSpells';
import {raiseLayeredShield} from './magicShieldBlock';
import {grantSustainedTemporaryHp,reconcileCombatTemporaryHp,type TemporaryHpSelection} from './combatTemporaryHp';
/** Both compiled and native clocks use the same lifecycle authorization. */
export function renewCombatSustainClock(clock:TurnSustainClock,sourceId:string):TurnSustainClock|null{
 const effect={id:'clock',duration:{...clock,kind:'sustained-turn' as const}};
 const result=settleEffectAction([effect],{effectId:effect.id,actorId:sourceId,action:'sustain',outcome:'completed',duringOwnerTurn:true},{effectId:effect.id,ownerId:clock.ownerId});
 if(!result.ok)return null;
 const {kind,...renewed}=result.active[0].duration;
 return renewed;
}

/** Universal action gateway. Special benefits belong to source adapters. */
export function canSustainCombatEffect(actor:Combatant,turnOwnerId:string,kind:'sustain'|'dismiss'='sustain'):boolean{
 return (actor.id===turnOwnerId||actor.companionKind==='eidolon'&&actor.masterCombatantId===turnOwnerId)&&
  !cannotAct(actor)&&!hasCondition(actor,'Confused')&&!hasCondition(actor,'Fleeing')&&!hasCondition(actor,'Raging')&&
  !combatActionRestrictions(actor,{id:kind,traits:['concentrate'],relatedToFascination:false}).length;
}
export function planSustainDebit(state:readonly Combatant[],actorId:string,turnOwnerId:string){
 const actor=state.find(c=>c.id===actorId);
 return actor&&canSustainCombatEffect(actor,turnOwnerId)?planCombatActionDebit(state,actorId,1,0,'basic:sustain'):null;
}

export function renewConditionSustain(c:ConditionInstance,sourceId:string):ConditionInstance|null{
 const clock=conditionSustainClock(c);
 if(!clock)return null;
 // A battle form that is Sustained gives something on every Sustain, also when it lasts no longer for it.
 if(clock.remainingEnds!==1)return c.name==='Battle Form'&&clock.ownerId===sourceId?c:null;
 const renewed=renewCombatSustainClock(clock,sourceId);
 return renewed?writeConditionSustainClock(c,renewed):null;
}

export interface SustainConditionChoice {
 targetId:string;targetName:string;name:ConditionName;/** What the buttons call it: its spell, or else the condition. */label:string;applicationId:string|null;key:string;patronTrigger:boolean;spell:boolean;
}
type SustainPredicate=(c:ConditionInstance)=>boolean;
export const canRenewSustainCondition:SustainPredicate=c=>!c.auraSustain&&c.repeatCast?.targetId===undefined&&(!c.sustainBenefit||c.sustainBenefit==='refresh-temporary-hp'&&Number.isSafeInteger(c.value)&&c.value!>0||c.sustainBenefit==='raise-shield'||c.sustainBenefit==='renew-created-shield')&&(c.sustainClock!==undefined||c.hexSustainRemaining!==undefined);
const defaultPredicate=canRenewSustainCondition;
export const isSustainedSpellCondition=(c:ConditionInstance):boolean=>c.sustainSourceKind==='spell'||c.hexSustainRemaining!==undefined||c.hymnRoundsRemaining!==undefined;
const selectionKey=(targetId:string,name:ConditionName,applicationId?:string)=>JSON.stringify([targetId,name,applicationId??null]);
const groupedApplication=(c:ConditionInstance):string|undefined=>c.sustainClock&&c.applicationId?c.applicationId:undefined;
const sameSustainApplication=(c:ConditionInstance,sourceId:string,applicationId:string)=>c.sourceId===sourceId&&groupedApplication(c)===applicationId;
/** Exact source + application identity. Anonymous slots are selectable only
 * when unique; same-name independently identified grants are separate choices. */
export function sustainConditionChoices(state:readonly Combatant[],sourceId:string,predicate:SustainPredicate=defaultPredicate):SustainConditionChoice[]{
 const seen=new Set<string>();
 return state.flatMap(target=>{
  if(target.defeated)return [];
  const candidates=target.conditions.filter(c=>predicate(c)&&c.sourceId===sourceId&&renewConditionSustain(c,sourceId)!==null);
  return candidates.filter(c=>candidates.filter(k=>k.name===c.name&&k.applicationId===c.applicationId).length===1).flatMap(c=>{
   const application=groupedApplication(c);
   const key=application?JSON.stringify(['application',sourceId,application]):selectionKey(target.id,c.name,c.applicationId);
   if(seen.has(key))return [];
   seen.add(key);
   const targets=application?state.filter(a=>!a.defeated&&a.conditions.some(k=>sameSustainApplication(k,sourceId,application)&&renewConditionSustain(k,sourceId)!==null)): [target];
   return [{targetId:target.id,targetName:targets.length>1?`${targets.length} targets`:target.name,name:c.name,label:c.sustainedSpell??c.name,applicationId:c.applicationId??null,key,patronTrigger:c.sustainPatronTrigger===true||c.hexSustainRemaining!==undefined,spell:isSustainedSpellCondition(c)}];
  });
 });
}
export function selectedSustainCondition(target:Combatant,sourceId:string,name:ConditionName,applicationId?:string|null,predicate:SustainPredicate=defaultPredicate):ConditionInstance|undefined{
 const candidates=target.conditions.filter(c=>predicate(c)&&c.name===name&&c.sourceId===sourceId&&renewConditionSustain(c,sourceId)!==null);
 const matches=applicationId===undefined?candidates:candidates.filter(c=>(c.applicationId??null)===applicationId);
 return matches.length===1?matches[0]:undefined;
}
export function refreshSelectedSustain(target:Combatant,sourceId:string,name:ConditionName,applicationId?:string|null,predicate:SustainPredicate=defaultPredicate,selection?:TemporaryHpSelection):Combatant|null{
 if(target.defeated)return null;
 const selected=selectedSustainCondition(target,sourceId,name,applicationId,predicate);
 if(!selected)return null;
 const renewed=renewConditionSustain(selected,sourceId);
 return renewed?grantSustainedTemporaryHp({...target,conditions:target.conditions.map(c=>c===selected?renewed:c)},renewed,selection):null;
}
/** The cast an application belongs to, when its identity names one. */
function castRoot(id:string|undefined):string|undefined{
 try{const key:unknown=JSON.parse(id??'');return Array.isArray(key)&&key.length>=2&&typeof key[0]==='string'?key[0]:undefined;}catch{return;}
}
/** What else the same cast left (a weakness beside its condition) is sustained, or lost, with it. */
function settleRestOfCast(state:Combatant[],ownerId:string,application:string,outcome:'completed'|'disrupted'):Combatant[]{
 const root=castRoot(application);
 if(root===undefined)return state;
 return state.flatMap(c=>c.defeated?[]:(c.compiledEffects?.groups??[]).filter(g=>g.ownerId===ownerId&&g.duration.kind==='sustained-turn'&&g.duration.remainingEnds===1&&castRoot(g.id)===root).map(g=>({recipientId:c.id,group:g})))
  .reduce((next,{recipientId,group})=>settleLiveCompiledLifecycle(next,recipientId,group.sourceId,{effectId:group.id,actorId:ownerId,action:'sustain',outcome,duringOwnerTurn:true},{effectId:group.id,ownerId})??next,state);
}
/** One paid or free Sustain renews every live duration grant of the selected
 * cast, not one action per recipient or condition. Anonymous legacy slots
 * remain single-recipient. Independent casts never share a renewal. */
export function refreshSustainApplication(state:readonly Combatant[],sourceId:string,targetId:string,name:ConditionName,applicationId?:string|null,predicate:SustainPredicate=defaultPredicate,selections?:ReadonlyMap<string,TemporaryHpSelection>):Combatant[]|null{
 const target=state.find(c=>c.id===targetId);
 const selected=target&&!target.defeated?selectedSustainCondition(target,sourceId,name,applicationId,predicate):undefined;
 if(!target||!selected)return null;
 const application=groupedApplication(selected);
 // Explicit choices are per recipient, for this exact selected cast.
 // If a cast refreshes multiple pools on one recipient it needs a reviewed
 // ordering policy; never silently reuse one stale observation.
 if(selections){
  const grants=state.filter(c=>!c.defeated).flatMap(c=>c.conditions.filter(k=>(application?sameSustainApplication(k,sourceId,application):c.id===targetId&&k===selected)&&
   k.sustainBenefit==='refresh-temporary-hp'&&renewConditionSustain(k,sourceId)).map(()=>c.id));
  if(new Set(grants).size!==grants.length||selections.size!==grants.length||grants.some(id=>!selections.has(id)))return null;
  for(const [id,choice] of selections){
   const recipient=state.find(c=>c.id===id)!;
   if(choice.expectedAmount!==recipient.tempHp||choice.expectedSource!==recipient.temporaryHpSource||!['keep','replace'].includes(choice.choice))return null;
  }
 }
 if(!application)return state.map(c=>c.id===targetId?refreshSelectedSustain(c,sourceId,name,applicationId,predicate,selections?.get(c.id))??c:c);
 const valid=state.filter(c=>!c.defeated).every(c=>c.conditions.filter(k=>sameSustainApplication(k,sourceId,application)).every(k=>predicate(k)&&!!conditionSustainClock(k)));
 if(!valid)return null;
 return settleRestOfCast(state.map(c=>{
  if(c.defeated)return c;
  const refreshed:ConditionInstance[]=[];
  const conditions=c.conditions.map(k=>{
   if(!sameSustainApplication(k,sourceId,application))return k;
   const next=renewConditionSustain(k,sourceId);
   if(next)refreshed.push(next);
   return next??k;
  });
  return refreshed.length?refreshed.reduce<Combatant>((actor,condition)=>condition.sustainBenefit==='renew-created-shield'?raiseRenewableShield(actor,condition):condition.sustainBenefit==='raise-shield'?raiseLayeredShield(actor,condition,state.find(a=>a.id===sourceId)):grantSustainedTemporaryHp(actor,condition,condition.sustainBenefit==='refresh-temporary-hp'?selections?.get(c.id):undefined),{...c,conditions}):c;
 }),sourceId,application,'completed');
}
/** A dismissible effect with a plain countdown needs no Sustain clock to end. */
const dismissClock=(c:ConditionInstance):boolean=>!hasConditionSustainClock(c)&&Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0&&!!c.expiresOnId;
const endClock=(c:ConditionInstance,kind:'sustain'|'dismiss')=>{const clock=conditionSustainClock(c);return clock?{...clock,kind:'sustained-turn' as const}:kind==='dismiss'&&dismissClock(c)?{kind:'turns' as const,actorId:c.expiresOnId!,boundary:c.expiresAt??'end' as const,remaining:c.durationRounds!}:undefined;};
const sourceMayDismiss=(c:ConditionInstance)=>c.dismissibleBy==='source'||c.dismissibleBy==='source-or-recipient';
const recipientMayDismiss=(c:ConditionInstance)=>c.dismissibleBy==='recipient'||c.dismissibleBy==='source-or-recipient';
/** Collect the exact owned native application. Source-authorized Dismiss
 * ends the whole application; explicit recipient Dismiss removes only
 * that recipient's members. Ambiguous same-name occurrences fail closed. */
function endingMembers(state:readonly Combatant[],actorId:string,targetId:string,name:ConditionName,applicationId:string|null|undefined,kind:'sustain'|'dismiss'){
 const target=state.find(c=>c.id===targetId);
 if(!target||target.defeated)return null;
 const eligible=(c:ConditionInstance)=>c.name===name&&(applicationId===undefined||(c.applicationId??null)===applicationId)&&!!endClock(c,kind)&&
   (kind==='sustain'?c.sourceId===actorId&&!!renewConditionSustain(c,actorId):
     c.sourceId===actorId&&sourceMayDismiss(c)||targetId===actorId&&recipientMayDismiss(c));
 const matches=target.conditions.filter(eligible);
 if(matches.length!==1)return null;
 const selected=matches[0],group=groupedApplication(selected),sourceId=selected.sourceId!;
 const wholeApplication=kind==='sustain'||sourceId===actorId&&sourceMayDismiss(selected);
 const members=state.flatMap(c=>!wholeApplication&&c.id!==targetId?[]:
   c.conditions.filter(k=>group?sameSustainApplication(k,sourceId,group):c.id===targetId&&k===selected).map(k=>({actorId:c.id,condition:k})));
 if(!members.length||members.some(m=>!endClock(m.condition,kind)||kind==='dismiss'&&!(wholeApplication?sourceMayDismiss(m.condition):recipientMayDismiss(m.condition))))return null;
 // The shared lifecycle authority verifies every owned clock before removal.
 for(const m of members){
  const effect={id:'member',duration:endClock(m.condition,kind)!};
  const settled=settleEffectAction([effect],{effectId:effect.id,actorId,action:kind,outcome:kind==='dismiss'?'completed':'disrupted',duringOwnerTurn:actorId===sourceId},{effectId:effect.id,ownerId:sourceId,dismissActors:kind==='dismiss'?[actorId]:undefined});
  if(!settled.ok||settled.removed.length!==1)return null;
 }
 return members;
}
export function endSustainApplication(state:readonly Combatant[],sourceId:string,targetId:string,name:ConditionName,applicationId:string|null|undefined,kind:'sustain'|'dismiss'):Combatant[]|null{
 const members=endingMembers(state,sourceId,targetId,name,applicationId,kind);
 if(!members)return null;
 const application=groupedApplication(members[0].condition),left=kind==='sustain'&&application?settleRestOfCast([...state],sourceId,application,'disrupted'):state;
 return left.map(c=>{
  const removed=new Set(members.filter(m=>m.actorId===c.id).map(m=>m.condition));
  return removed.size?reconcileCombatTemporaryHp({...c,conditions:c.conditions.filter(k=>!removed.has(k))}):c;
 });
}
export function dismissSustainChoices(state:readonly Combatant[],sourceId:string):SustainConditionChoice[]{
 const seen=new Set<string>();
 return state.flatMap(target=>target.defeated?[]:target.conditions.flatMap(c=>{
  if(!(c.sourceId===sourceId&&sourceMayDismiss(c)||target.id===sourceId&&recipientMayDismiss(c))||!endingMembers(state,sourceId,target.id,c.name,c.applicationId??null,'dismiss'))return [];
  const group=groupedApplication(c),whole=c.sourceId===sourceId&&sourceMayDismiss(c);
  const key=group?(whole?JSON.stringify(['dismiss',sourceId,group]):JSON.stringify(['dismiss-recipient',target.id,c.sourceId,group])):selectionKey(target.id,c.name,c.applicationId);
  if(seen.has(key))return [];
  seen.add(key);
  return [{targetId:target.id,targetName:target.name,name:c.name,label:c.sustainedSpell??c.name,applicationId:c.applicationId??null,key,patronTrigger:false,spell:isSustainedSpellCondition(c)}];
 }));
}
/** A battle form its caster Sustains may offer another shape. */
function shapeGift(state:Combatant[]|null,sourceId:string,name:ConditionName):Combatant[]|null{
 const form=name==='Battle Form'?state?.find(c=>c.id===sourceId)?.battleForm?.sourceId:undefined;
 return state&&form?giveGift(state,sourceId,form,'sustain'):state;
}
/** A completed or disrupted paid action spends exactly one action. A
 * disrupted Sustain ends the application; a disrupted Dismiss leaves it. */
export function planNativeEffectLifecycle(state:readonly Combatant[],sourceId:string,turnOwnerId:string,targetId:string,name:ConditionName,applicationId:string|null|undefined,kind:'sustain'|'dismiss',outcome:'completed'|'disrupted'='completed',selections?:ReadonlyMap<string,TemporaryHpSelection>):Combatant[]|null{
 const actor=state.find(c=>c.id===sourceId);
 if(selections&&kind!=='sustain')return null;
 const debit=actor&&canSustainCombatEffect(actor,turnOwnerId,kind)?planCombatActionDebit(state,sourceId,1,0,'basic:'+kind):null;
 if(!debit)return null;
 const paid=applyCombatActionDebit(state,debit);
 if(kind==='sustain')return outcome==='completed'?shapeGift(refreshSustainApplication(paid,sourceId,targetId,name,applicationId,defaultPredicate,selections),sourceId,name):endSustainApplication(paid,sourceId,targetId,name,applicationId,'sustain');
 if(!endingMembers(state,sourceId,targetId,name,applicationId,'dismiss'))return null;
 return outcome==='disrupted'?paid:endSustainApplication(paid,sourceId,targetId,name,applicationId,'dismiss');
}
export function planSustainCondition(state:readonly Combatant[],sourceId:string,turnOwnerId:string,targetId:string,name:ConditionName,applicationId?:string|null):Combatant[]|null{
 return planNativeEffectLifecycle(state,sourceId,turnOwnerId,targetId,name,applicationId,'sustain');
}

/** Summon special benefit: grant two minion actions once per owner turn.
 * The same independent cap and renewal window drive its lifetime. */
export function summonSustainReady(target:Combatant,sourceId:string):boolean{
 const clock=target.summonSustain;
 return target.isSummoned===true&&!target.defeated&&target.masterCombatantId===sourceId&&!target.commandedThisTurn&&
  !!clock&&clock.remainingEnds===1&&renewCombatSustainClock(clock,sourceId)!==null;
}
export function renewSummonSustain(target:Combatant,sourceId:string):Combatant|null{
 if(!summonSustainReady(target,sourceId))return null;
 const clock=renewCombatSustainClock(target.summonSustain!,sourceId)!;
 return {...target,summonSustain:clock,sustainedThisTurn:true,commandedThisTurn:true,actionsRemaining:2,reactionAvailable:false};
}
export function planSustainSummon(state:readonly Combatant[],sourceId:string,turnOwnerId:string,targetId:string):Combatant[]|null{
 const target=state.find(c=>c.id===targetId),debit=planSustainDebit(state,sourceId,turnOwnerId);
 if(!target||!debit||!summonSustainReady(target,sourceId))return null;
 return applyCombatActionDebit(state,debit).map(c=>c.id===targetId?renewSummonSustain(c,sourceId)??c:c);
}
export function advanceSummonSustain(target:Combatant,ownerId:string,phase:'start'|'end'='end'):Combatant{
 if(!target.isSummoned||target.defeated||target.masterCombatantId!==ownerId)return target;
 const clock=target.summonSustain;
 const remaining=clock&&clock.ownerId===ownerId?advanceTurnSustainClock(clock,{kind:'turn',actorId:ownerId,boundary:phase}):null;
 return remaining?{...target,summonSustain:remaining,sustainedThisTurn:remaining.remainingEnds===2}:
  {...target,summonSustain:undefined,sustainedThisTurn:false,currentHp:0,defeated:true,actionsRemaining:0,quickenedAction:false,reactionAvailable:false};
}

export interface CompiledSustainChoice {recipientId:string;recipientName:string;groupId:string;sourceId:string;name:string;key:string}
/** A cast on several creatures gives each its own group; one Sustain renews them all. */
function castOf(groupId:string):string{
 try{const key:unknown=JSON.parse(groupId);if(Array.isArray(key)&&key.length===3)return JSON.stringify(key.slice(0,2));}catch{/* a plain identity */}
 return groupId;
}
/** Only live encounter-bound clocks are exposed here. Absolute elapsed clocks
 * need an authoritative time from their own action transaction. */
export function compiledSustainChoices(state:readonly Combatant[],ownerId:string):CompiledSustainChoice[]{
 const choices=state.flatMap(target=>target.defeated?[]:(target.compiledEffects?.groups??[]).flatMap((group):CompiledSustainChoice[]=>{
  if(group.ownerId!==ownerId||group.duration.kind!=='sustained-turn'||group.duration.remainingEnds!==1&&!(target.id===ownerId&&sustainGives(target,group.sourceId)))return [];
  const member=target.compiledEffects!.modifiers.find(m=>m.groupId===group.id)??target.compiledEffects!.damageDefenses?.find(m=>m.groupId===group.id)??target.compiledEffects!.recurringHealing?.find(m=>m.groupId===group.id);
  if(!member)return [];
  return [{recipientId:target.id,recipientName:target.name,groupId:group.id,sourceId:group.sourceId,name:member.source.name,key:JSON.stringify([target.id,group.id])}];
 }));
 const withCondition=new Set(sustainConditionChoices(state,ownerId).flatMap(c=>castRoot(c.applicationId??undefined)??[]));
 return choices.filter(c=>!withCondition.has(castRoot(c.groupId)??'')).filter((c,i,choices)=>choices.findIndex(o=>castOf(o.groupId)===castOf(c.groupId))===i).map(c=>{
  const others=choices.filter(o=>castOf(o.groupId)===castOf(c.groupId)).length;
  return others>1?{...c,recipientName:others+' targets'}:c;
 });
}
const sustainedAlready=(state:readonly Combatant[],m:{recipientId:string;groupId:string})=>{const d=state.find(c=>c.id===m.recipientId)?.compiledEffects?.groups.find(g=>g.id===m.groupId)?.duration;return d?.kind==='sustained-turn'&&d.remainingEnds===2;};
export function refreshLiveCompiledSustain(state:readonly Combatant[],ownerId:string,choice:CompiledSustainChoice,outcome:'completed'|'disrupted'='completed'):Combatant[]|null{
 if(!compiledSustainChoices(state,ownerId).some(c=>c.recipientId===choice.recipientId&&c.groupId===choice.groupId&&c.sourceId===choice.sourceId))return null;
 const cast=castOf(choice.groupId),members=state.flatMap(c=>c.defeated?[]:(c.compiledEffects?.groups??[]).filter(g=>g.ownerId===ownerId&&g.sourceId===choice.sourceId&&castOf(g.id)===cast).map(g=>({recipientId:c.id,groupId:g.id})));
 // Sustained again in the same turn for what that gives, its time is already as long as it gets.
 const settled=members.reduce<Combatant[]|null>((next,m)=>next&&sustainedAlready(next,m)&&outcome==='completed'?next:next&&settleLiveCompiledLifecycle(next,m.recipientId,choice.sourceId,{effectId:m.groupId,actorId:ownerId,action:'sustain',outcome,duringOwnerTurn:true},{effectId:m.groupId,ownerId}),[...state]);
 return settled&&outcome==='completed'?giveGift(settled,ownerId,choice.sourceId,'sustain'):settled;
}

export function planLiveCompiledSustain(state:readonly Combatant[],ownerId:string,turnOwnerId:string,choice:CompiledSustainChoice,outcome:'completed'|'disrupted'='completed'):Combatant[]|null{
 const debit=planSustainDebit(state,ownerId,turnOwnerId);
 return debit?refreshLiveCompiledSustain(applyCombatActionDebit(state,debit),ownerId,choice,outcome):null;
}

/** Active compiled effects that the owner can spend 1 action (concentrate) to Dismiss. */
export function compiledDismissChoices(state:readonly Combatant[],ownerId:string):CompiledSustainChoice[]{
 const choices=state.flatMap(target=>target.defeated?[]:(target.compiledEffects?.groups??[]).flatMap((group):CompiledSustainChoice[]=>{
  if(group.ownerId!==ownerId||group.auraParent||!isDismissibleCompiledSpell(group.sourceId))return [];
  const member=target.compiledEffects!.modifiers.find(m=>m.groupId===group.id)??target.compiledEffects!.damageDefenses?.find(m=>m.groupId===group.id)??target.compiledEffects!.recurringHealing?.find(m=>m.groupId===group.id);
  if(!member)return [];
  return [{recipientId:target.id,recipientName:target.name,groupId:group.id,sourceId:group.sourceId,name:member.source.name,key:JSON.stringify([target.id,group.id])}];
 }));
 return choices.filter((c,i,all)=>all.findIndex(o=>castOf(o.groupId)===castOf(c.groupId))===i).map(c=>{
  const others=choices.filter(o=>castOf(o.groupId)===castOf(c.groupId)).length;
  return others>1?{...c,recipientName:others+' targets'}:c;
 });
}
export function planLiveCompiledDismiss(state:readonly Combatant[],ownerId:string,turnOwnerId:string,choice:CompiledSustainChoice,outcome:'completed'|'disrupted'='completed'):Combatant[]|null{
 const actor=state.find(c=>c.id===ownerId);
 if(!actor||!canSustainCombatEffect(actor,turnOwnerId,'dismiss'))return null;
 if(!compiledDismissChoices(state,ownerId).some(c=>c.recipientId===choice.recipientId&&c.groupId===choice.groupId&&c.sourceId===choice.sourceId))return null;
 const debit=planCombatActionDebit(state,ownerId,1,0,'basic:dismiss');
 if(!debit)return null;
 const paid=applyCombatActionDebit(state,debit);
 if(outcome==='disrupted')return paid;
 const cast=castOf(choice.groupId),members=paid.flatMap(c=>c.defeated?[]:(c.compiledEffects?.groups??[]).filter(g=>g.ownerId===ownerId&&g.sourceId===choice.sourceId&&castOf(g.id)===cast).map(g=>({recipientId:c.id,groupId:g.id})));
 return members.reduce<Combatant[]|null>((next,m)=>next&&settleLiveCompiledLifecycle(next,m.recipientId,choice.sourceId,{effectId:m.groupId,actorId:ownerId,action:'dismiss',outcome:'completed',duringOwnerTurn:true},{effectId:m.groupId,ownerId,dismissActors:[ownerId]}),paid);
}
/** Compiled effects on `targetId` that can be Dismissed as a free action triggered by taking `damageType` damage (e.g. Oaken Resilience). */
export function freeDamageDismissChoices(state:readonly Combatant[],targetId:string,damageType:string):CompiledSustainChoice[]{
 const target=state.find(c=>c.id===targetId),type=damageType.toLowerCase();
 if(!target||target.defeated||!target.compiledEffects)return [];
 return target.compiledEffects.groups.flatMap((group):CompiledSustainChoice[]=>{
  if(group.auraParent||dismissOnDamageType(group.sourceId)!==type)return [];
  const member=target.compiledEffects!.modifiers.find(m=>m.groupId===group.id)??target.compiledEffects!.damageDefenses?.find(m=>m.groupId===group.id)??target.compiledEffects!.recurringHealing?.find(m=>m.groupId===group.id);
  return member?[{recipientId:target.id,recipientName:target.name,groupId:group.id,sourceId:group.sourceId,name:member.source.name,key:JSON.stringify([target.id,group.id])}]:[];
 });
}
export function planFreeDamageDismiss(state:readonly Combatant[],targetId:string,damageType:string,choice:CompiledSustainChoice):Combatant[]|null{
 const target=state.find(c=>c.id===targetId);
 if(!target||target.defeated||cannotAct(target))return null;
 if(!freeDamageDismissChoices(state,targetId,damageType).some(c=>c.groupId===choice.groupId&&c.sourceId===choice.sourceId))return null;
 const group=target.compiledEffects?.groups.find(g=>g.id===choice.groupId);
 if(!group)return null;
 return settleLiveCompiledLifecycle(state,targetId,choice.sourceId,{effectId:group.id,actorId:targetId,action:'dismiss',outcome:'completed',duringOwnerTurn:false},{effectId:group.id,ownerId:group.ownerId,dismissActors:[targetId]});
}

/** A fixed-duration effect can have a special Sustain benefit without a
 * renewable duration. Authorization uses the same effect lifecycle. */
export function auraSustainBenefitAvailable(c:ConditionInstance,round:number):boolean{
 const benefit=c.auraSustain;
 return !!benefit&&Number.isSafeInteger(round)&&round>=1&&(benefit.frequency==='each-action'||c.sustainedRound===undefined||Number.isSafeInteger(c.sustainedRound)&&round>c.sustainedRound)&&(benefit.maximumRadiusFt===undefined||benefit.maximumRadiusFt>(c.auraRadiusFt??0));
}
export function eligibleAuraSustain(caster:Combatant,name:ConditionName,round:number):ConditionInstance|undefined{
 if(caster.defeated||!Number.isSafeInteger(round))return;
 const choices=caster.conditions.filter(c=>c.name===name&&c.sourceId===caster.id&&c.auraSustain&&
  Number.isSafeInteger(c.auraSustain.expandFt)&&c.auraSustain.expandFt>0&&
  Number.isSafeInteger(c.durationRounds)&&(c.durationRounds??0)>0&&Number.isSafeInteger(c.auraRadiusFt)&&c.auraRadiusFt!>0&&
  (c.auraSustain.frequency===undefined||c.auraSustain.frequency==='once-per-round'||c.auraSustain.frequency==='each-action')&&
  (c.auraSustain.maximumRadiusFt===undefined||Number.isSafeInteger(c.auraSustain.maximumRadiusFt)&&c.auraSustain.maximumRadiusFt>=c.auraRadiusFt!)&&
  (!c.sustainClock||!!conditionSustainClock(c))&&
  (auraSustainBenefitAvailable(c,round)||conditionSustainClock(c)?.remainingEnds===1)&&
  (c.auraSustain.save===undefined||c.auraSustain.save==='will'&&Number.isSafeInteger(c.spellDC)&&c.spellDC!>0));
 return choices.length===1?choices[0]:undefined;
}
export function expandedAuraRadius(effect:ConditionInstance):number{
 return Math.min(effect.auraSustain?.maximumRadiusFt??Infinity,(effect.auraRadiusFt??0)+(effect.auraSustain?.expandFt??0));
}
export function refreshAuraSustain(state:readonly Combatant[],sourceId:string,name:ConditionName,round:number,affectedIds?:string[],outcome:'completed'|'disrupted'='completed'):Combatant[]|null{
 const actor=state.find(c=>c.id===sourceId);
 const selected=actor&&eligibleAuraSustain(actor,name,round);
 if(!actor||!selected)return null;
 const clock=conditionSustainClock(selected);
 if(selected.sustainClock&&!clock)return null;
 const effect={id:'aura',duration:clock?{...clock,kind:'sustained-turn' as const}:{kind:'turns' as const,actorId:sourceId,boundary:'start' as const,remaining:selected.durationRounds!}};
 const result=settleEffectAction([effect],{effectId:effect.id,actorId:sourceId,action:'sustain',outcome,duringOwnerTurn:true},{effectId:effect.id,ownerId:sourceId,specialSustain:true});
 if(!result.ok)return null;
 if(result.removed.length)return state.map(c=>c.id===sourceId?reconcileCombatTemporaryHp({...c,conditions:c.conditions.filter(k=>k!==selected)}):c);
 if(!result.specialSustain)return null;
 const benefitAvailable=auraSustainBenefitAvailable(selected,round);
 if(benefitAvailable&&selected.auraSustain!.save==='will'&&!affectedIds)return null;
 const renewed=result.active[0].duration;
 const base=renewed.kind==='sustained-turn'?writeConditionSustainClock(selected,{ownerId:renewed.ownerId,remainingEnds:renewed.remainingEnds,maximumStartsRemaining:renewed.maximumStartsRemaining}):selected;
 return state.map(c=>c.id===sourceId?{...c,conditions:c.conditions.map(k=>k===selected?{...base,...(benefitAvailable?{auraRadiusFt:expandedAuraRadius(base),sustainedRound:round,affectedIds:affectedIds??k.affectedIds}:{})}:k)}:c);
}
export function planAuraSustain(state:readonly Combatant[],sourceId:string,turnOwnerId:string,name:ConditionName,round:number,affectedIds?:string[],outcome:'completed'|'disrupted'='completed'):Combatant[]|null{
 const debit=planSustainDebit(state,sourceId,turnOwnerId);
 return debit?refreshAuraSustain(applyCombatActionDebit(state,debit),sourceId,name,round,affectedIds,outcome):null;
}
