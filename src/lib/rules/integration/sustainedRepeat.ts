import type {Combatant,ConditionInstance,ConditionName,SpellEntry} from '../../../types/pf2e';
import type {StateChange,RuleSource} from '../core/contracts';
import {isRecord,isNonemptyString} from '../core/predicates';
import {startTurnSustainClock} from '../effects/durations';
import {renewConditionSustain} from './combatSustain';

/** A sustained spell attack: each Sustain can repeat it (Spiritual Armament).
 * The cast leaves this on its caster; the repeat is offered as a one-action
 * cast of the same program (`castOptions.ts`) that pays no slot. */
export const SUSTAINED_REPEAT_CHANGE='primitive.native-sustained-repeat';
type Row={readonly name:string;readonly sourceId:string;readonly castChoice?:unknown;readonly sustainRepeat?:{readonly rounds:number;readonly holdsTarget?:boolean;readonly maxRepeats?:number;readonly sustained?:boolean}};
const held=(actor:Combatant,applicationId:string)=>actor.conditions.filter(c=>c.repeatCast&&c.applicationId===applicationId);
export const canRepeatCast=(actor:Pick<Combatant,'conditions'>,spell:SpellEntry):boolean=>!!spell.sustainedRepeat&&
 actor.conditions.filter(c=>c.repeatCast?.sourceId===spell.publishedSpellSourceId&&c.repeatCast?.rank===spell.rank&&(c.repeatCast.targetId!==undefined?c.sustainClock?.remainingEnds===1:(c.repeatCast.choice??undefined)===(spell.sustainedRepeat!.choice??undefined))&&c.applicationId===spell.sustainedRepeat!.applicationId&&(c.repeatCast.remainingRepeats===undefined||c.repeatCast.remainingRepeats>0)).length===1;
/** The casting a cast or its Sustain belongs to: what the first cast leaves on its caster is named for it. */
export const repeatCastId=(spell:SpellEntry,rootId:string,targetId:string):string=>spell.sustainedRepeat?.applicationId??JSON.stringify([rootId,'sustained-repeat',targetId])+':sustained-repeat';
/** The creature a sustained repeat must affect, when its spell holds one. */
export const heldRepeatTarget=(actor:Pick<Combatant,'conditions'>,spell:SpellEntry):string|undefined=>spell.sustainedRepeat&&
 actor.conditions.find(c=>c.repeatCast&&c.applicationId===spell.sustainedRepeat!.applicationId)?.repeatCast?.targetId;
export function sustainedRepeatChange(caster:Combatant,targetId:string|undefined,row:Row,spell:SpellEntry,rank:number,casterIndex:number,choice:string|undefined,occurrenceId:string,source:RuleSource):StateChange|undefined{
 if(!row.sustainRepeat||!choice&&row.castChoice||spell.itemActivation)return;
 return {id:occurrenceId+':sustained-repeat',type:SUSTAINED_REPEAT_CHANGE,entityId:caster.id,source,
  data:spell.sustainedRepeat?{renews:spell.sustainedRepeat.applicationId}:{rank,casterIndex,...(choice?{choice}:{}),tradition:spell.tradition,...(row.sustainRepeat.holdsTarget&&targetId?{targetId}:{})}};
}
export function applySustainedRepeat(state:readonly Combatant[],change:StateChange,row:Row):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),d=change.data;
 if(change.type!==SUSTAINED_REPEAT_CHANGE||!row.sustainRepeat||change.source.id!==row.sourceId||!actor||!isRecord(d))throw Error('Unbound sustained repeat');
 const sustained=row.sustainRepeat.sustained!==false;
 let conditions:ConditionInstance[];
 if(d.renews!==undefined){
  const [prior,...others]=held(actor,String(d.renews));
  if(!prior||others.length)throw Error('The sustained spell has ended');
  if(!sustained){
   const left=prior.repeatCast?.remainingRepeats;
   if(left!==undefined&&left<=1)conditions=actor.conditions.filter(c=>c!==prior);
   else conditions=actor.conditions.map(c=>c===prior?{...prior,repeatCast:{...prior.repeatCast!,...(left===undefined?{}:{remainingRepeats:left-1})}}:c);
  }else{
   const renewed=renewConditionSustain({...prior,durationRounds:1,sustainClock:prior.sustainClock&&{...prior.sustainClock,remainingEnds:1}},actor.id);
   if(!renewed)throw Error('The sustained spell has ended');
   conditions=actor.conditions.map(c=>c===prior?renewed:c);
  }
 }else{
  if(!Number.isSafeInteger(d.rank)||!Number.isSafeInteger(d.casterIndex)||!!row.castChoice!==isNonemptyString(d.choice)||!isNonemptyString(d.tradition)||!!row.sustainRepeat.holdsTarget!==isNonemptyString(d.targetId))throw Error('Invalid sustained repeat');
  const repeatCast={...(isNonemptyString(d.targetId)?{targetId:d.targetId}:{}),sourceId:row.sourceId,rank:Number(d.rank),casterIndex:Number(d.casterIndex),...(isNonemptyString(d.choice)?{choice:d.choice}:{}),...(row.sustainRepeat.maxRepeats===undefined?{}:{remainingRepeats:row.sustainRepeat.maxRepeats}),tradition:d.tradition as SpellEntry['tradition']};
  if(!sustained){
   conditions=[...actor.conditions,{name:row.name as ConditionName,...(isNonemptyString(d.choice)?{note:d.choice}:{}),sourceId:actor.id,applicationId:change.id,durationRounds:row.sustainRepeat.rounds,expiresOnId:actor.id,expiresAt:'start',repeatCast}];
  }else{
   const clock=startTurnSustainClock(actor.id,row.sustainRepeat.rounds);
   conditions=[...actor.conditions,{name:row.name as ConditionName,...(isNonemptyString(d.choice)?{note:d.choice}:{}),sourceId:actor.id,applicationId:change.id,sustainSourceKind:'spell',sustainClock:clock,durationRounds:clock.remainingEnds,expiresOnId:actor.id,expiresAt:'end',dismissibleBy:'source',repeatCast}];
  }
 }
 return state.map(c=>c===actor?{...actor,conditions}:c);
}
