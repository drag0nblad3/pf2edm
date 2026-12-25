import type {Combatant,ConditionInstance,ConditionName,SpellEntry} from '../../../types/pf2e';
import type {StateChange,RuleSource} from '../core/contracts';
import {isRecord,isNonemptyString} from '../core/predicates';
import {startTurnSustainClock} from '../effects/durations';
import {renewConditionSustain} from './combatSustain';
import {repeatReady} from '../spellcasting/repeatedCast';

/** A spell attack that lasts: each Sustain can repeat it (Spiritual Armament),
 * or one action on each later turn (Camel Spit).
 * The cast leaves this on its caster; the repeat is offered as a one-action
 * cast of the same program (`castOptions.ts`) that pays no slot. */
export const SUSTAINED_REPEAT_CHANGE='primitive.native-sustained-repeat';
type Row={readonly name:string;readonly sourceId:string;readonly castChoice?:unknown;readonly sustainRepeat?:{readonly rounds:number;readonly holdsTarget?:boolean;readonly onceATurn?:boolean;readonly casts?:{readonly count:number;readonly traits:readonly string[]}}};
const held=(actor:Combatant,applicationId:string)=>actor.conditions.filter(c=>c.repeatCast&&c.applicationId===applicationId);
export const canRepeatCast=(actor:Pick<Combatant,'conditions'>,spell:SpellEntry):boolean=>!!spell.sustainedRepeat&&
 actor.conditions.filter(c=>c.repeatCast?.sourceId===spell.publishedSpellSourceId&&c.repeatCast?.rank===spell.rank&&repeatReady(c)&&(c.repeatCast.targetId!==undefined||c.repeatCast.choice===spell.sustainedRepeat!.choice)&&c.applicationId===spell.sustainedRepeat!.applicationId).length===1;
/** The casting a cast or its Sustain belongs to: what the first cast leaves on its caster is named for it. */
export const repeatCastId=(spell:SpellEntry,rootId:string,targetId:string):string=>spell.sustainedRepeat?.applicationId??JSON.stringify([rootId,'sustained-repeat',targetId])+':sustained-repeat';
/** The creature a sustained repeat must affect, when its spell holds one. */
export const heldRepeatTarget=(actor:Pick<Combatant,'conditions'>,spell:SpellEntry):string|undefined=>spell.sustainedRepeat&&
 actor.conditions.find(c=>c.repeatCast&&c.applicationId===spell.sustainedRepeat!.applicationId)?.repeatCast?.targetId;
export function sustainedRepeatChange(caster:Combatant,targetId:string|undefined,row:Row,spell:SpellEntry,rank:number,casterIndex:number,choice:string|undefined,occurrenceId:string,source:RuleSource):StateChange|undefined{
 if(!row.sustainRepeat||!choice&&row.castChoice||spell.itemActivation)return;
 return {id:occurrenceId+':sustained-repeat',type:SUSTAINED_REPEAT_CHANGE,entityId:caster.id,source,
  data:spell.sustainedRepeat?{renews:spell.sustainedRepeat.applicationId}:{rank,casterIndex,...(choice===undefined?{}:{choice}),tradition:spell.tradition,...(row.sustainRepeat.holdsTarget&&targetId?{targetId}:{})}};
}
export function applySustainedRepeat(state:readonly Combatant[],change:StateChange,row:Row):Combatant[]{
 const actor=state.find(c=>c.id===change.entityId),d=change.data;
 if(change.type!==SUSTAINED_REPEAT_CHANGE||!row.sustainRepeat||change.source.id!==row.sourceId||!actor||!isRecord(d))throw Error('Unbound sustained repeat');
 const {casts,onceATurn,holdsTarget,rounds}=row.sustainRepeat;
 let conditions:ConditionInstance[];
 if(d.renews!==undefined&&casts){
  const [prior,...others]=held(actor,String(d.renews)),left=prior?.repeatCast?.casts;
  if(!left||others.length||!repeatReady(prior))throw Error('The repeated spell has ended');
  conditions=actor.conditions.flatMap(c=>c!==prior?[c]:left.left===1?[]:[{...prior,repeatCast:{...prior.repeatCast!,casts:{...left,left:left.left-1,readyBelow:prior.durationRounds!}}}]);
 }else if(d.renews!==undefined){
  const [prior,...others]=held(actor,String(d.renews)),renewed=prior&&!others.length?renewConditionSustain({...prior,durationRounds:1,sustainClock:prior.sustainClock&&{...prior.sustainClock,remainingEnds:1}},actor.id):null;
  if(!renewed)throw Error('The sustained spell has ended');
  conditions=actor.conditions.map(c=>c===prior?renewed:c);
 }else{
  if(!Number.isSafeInteger(d.rank)||!Number.isSafeInteger(d.casterIndex)||!!row.castChoice!==isNonemptyString(d.choice)||!isNonemptyString(d.tradition)||!!holdsTarget!==isNonemptyString(d.targetId))throw Error('Invalid sustained repeat');
  const clock=startTurnSustainClock(actor.id,rounds),lasts:Partial<ConditionInstance>=casts?{durationRounds:rounds,expiresOnId:actor.id,expiresAt:'start'}:{sustainSourceKind:'spell',sustainClock:clock,durationRounds:clock.remainingEnds,expiresOnId:actor.id,expiresAt:'end'};
  conditions=[...actor.conditions,{name:row.name as ConditionName,...(isNonemptyString(d.choice)?{note:d.choice}:{}),sourceId:actor.id,applicationId:change.id,...lasts,dismissibleBy:'source',
   repeatCast:{...(isNonemptyString(d.targetId)?{targetId:d.targetId}:{}),sourceId:row.sourceId,rank:Number(d.rank),casterIndex:Number(d.casterIndex),...(isNonemptyString(d.choice)?{choice:d.choice}:{}),...(onceATurn?{onceATurn:true as const}:{}),...(casts?{casts:{left:casts.count,readyBelow:rounds,traits:casts.traits}}:{}),tradition:d.tradition as SpellEntry['tradition']}}];
 }
 return state.map(c=>c===actor?{...actor,conditions}:c);
}
