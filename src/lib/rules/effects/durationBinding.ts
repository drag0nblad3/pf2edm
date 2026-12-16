import {isValidEffectDuration,startSustainedDuration,startTurnSustainClock,type Boundary,type EffectDuration} from './durations';

/** Definition-time scheduling primitives. All clocks are bound to a real
 * application; a definition never contains an actor ID or absolute deadline. */
export type DurationSubject='origin'|'recipient';
export type DurationTemplate=
 | {kind:'until-removed'}
 | {kind:'encounter'}
 | {kind:'origin-start-or-elapsed';seconds:number;rounds:number}
 | {kind:'sustained';maximumSeconds:number}
 | {kind:'elapsed';seconds:number}
 | {kind:'actor-boundary';subject:DurationSubject;boundary:Boundary;occurrences:number}
 | {kind:'daily-preparations';subject:DurationSubject}
 | {kind:'next-turn-boundary';subject:DurationSubject;boundary:Boundary};
export type DurationBindingContext={originId:string;recipientId:string;clock:
 | {kind:'combat';encounterId:string;turnOwnerId:string;phase:'during-turn';nowSeconds?:number;turnCapOnly?:true}
 | {kind:'elapsed';nowSeconds:number}};
const id=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const time=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const subject=(v:unknown):v is DurationSubject=>v==='origin'||v==='recipient';
const fields=(v:object,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));

/** Validate independently of runtime context so a compiler can reject
 * unsupported timing before an action spends resources. */
export function durationTemplateIssue(value:unknown):string|undefined{
 if(!value||typeof value!=='object'||Array.isArray(value))return 'Invalid duration template';
 const t=value as DurationTemplate;
 switch(t.kind){
  case 'until-removed':case 'encounter':
   if(fields(t,['kind']))return;break;
  case 'origin-start-or-elapsed':
   if(fields(t,['kind','seconds','rounds'])&&positive(t.seconds)&&positive(t.rounds)&&t.rounds*6===t.seconds)return;break;
  case 'sustained':
   if(fields(t,['kind','maximumSeconds'])&&positive(t.maximumSeconds))return;break;
  case 'elapsed':
   if(fields(t,['kind','seconds'])&&positive(t.seconds))return;break;
  case 'actor-boundary':
   if(fields(t,['kind','subject','boundary','occurrences'])&&subject(t.subject)&&
      (t.boundary==='start'||t.boundary==='end')&&positive(t.occurrences))return;break;
  case 'next-turn-boundary':
   if(fields(t,['kind','subject','boundary'])&&subject(t.subject)&&(t.boundary==='start'||t.boundary==='end'))return;break;
  case 'daily-preparations':
   if(fields(t,['kind','subject'])&&subject(t.subject))return;break;
 }
 return 'Invalid or unsupported duration template';
}

/** Bind only trusted game time, never wall clock or guessed round timestamps.
 * actor-boundary counts subsequent matching dispatches, including the current
 * turn's end if applicable. The reviewed definition must supply that count.
 * Binding does not register effects, debit actions or dispatch boundaries. */
export function bindDurationTemplate(template:DurationTemplate,context:DurationBindingContext):EffectDuration{
 const issue=durationTemplateIssue(template);
 if(issue)throw Error(issue);
 if(!context||!id(context.originId)||!id(context.recipientId)||!context.clock)throw Error('Invalid duration context');
 const {clock,originId,recipientId}=context;
 if(clock.kind==='combat'){
  if(!id(clock.encounterId)||!id(clock.turnOwnerId)||clock.phase!=='during-turn'||
    (clock.nowSeconds!==undefined&&!time(clock.nowSeconds))||
    (clock.turnCapOnly!==undefined&&clock.turnCapOnly!==true)||
    (clock.turnCapOnly===true&&clock.nowSeconds!==undefined))throw Error('Invalid combat clock');
 }else if(clock.kind!=='elapsed'||!time(clock.nowSeconds))throw Error('Invalid elapsed clock');
 const actor=(s:DurationSubject)=>s==='origin'?originId:recipientId;
 const elapsed=(seconds:number):EffectDuration=>{
  if(!time(clock.nowSeconds))throw Error('Authoritative elapsed clock required');
  const expiresAtSeconds=clock.nowSeconds+seconds;
  if(!time(expiresAtSeconds)||expiresAtSeconds<=clock.nowSeconds)throw Error('Invalid elapsed deadline');
  return {kind:'elapsed',expiresAtSeconds};
 };
 let duration:EffectDuration;
 switch(template.kind){
  case 'until-removed':duration={kind:'until-removed'};break;
  case 'encounter':
   if(clock.kind!=='combat')throw Error('Encounter clock required');
   duration={kind:'encounter',encounterId:clock.encounterId};break;
  case 'daily-preparations':duration={kind:'daily-preparations',actorId:actor(template.subject)};break;
  case 'actor-boundary':
   if(clock.kind!=='combat')throw Error('Turn clock required');
   duration={kind:'turns',actorId:actor(template.subject),boundary:template.boundary,remaining:template.occurrences};break;
  case 'next-turn-boundary': {
   if(clock.kind!=='combat')throw Error('Turn clock required');
   const actorId=actor(template.subject);
   duration={kind:'turns',actorId,boundary:template.boundary,remaining:template.boundary==='end'&&clock.turnOwnerId===actorId?2:1};break;
  }
  case 'elapsed':duration=elapsed(template.seconds);break;
  case 'origin-start-or-elapsed':
   if(clock.kind==='combat'){
    // Retain the real activation deadline without changing owner-start
    // timing in combat. It is used only by an explicit encounter-end event.
    const absolute=clock.nowSeconds===undefined?undefined:elapsed(template.seconds);
    duration={kind:'turns',actorId:originId,boundary:'start',remaining:template.rounds,...(absolute?.kind==='elapsed'?{elapsedExpiresAtSeconds:absolute.expiresAtSeconds}:{})};
   }else duration=elapsed(template.seconds);
   break;
  case 'sustained':
   if(clock.kind!=='combat')throw Error('Combat clock required for Sustain');
   if(clock.nowSeconds!==undefined){
    if(!time(clock.nowSeconds+template.maximumSeconds))throw Error('Invalid sustained deadline');
    duration=startSustainedDuration(originId,clock.nowSeconds,clock.turnOwnerId===originId,template.maximumSeconds);
   }else if(clock.turnCapOnly===true&&clock.turnOwnerId===originId&&positive(template.maximumSeconds/6)){
    duration={kind:'sustained-turn',...startTurnSustainClock(originId,template.maximumSeconds/6)};
   }else throw Error('Authoritative combat time or explicit owner-turn round cap required for Sustain');
   break;
  default:throw Error('Unsupported duration template');
 }
 if(!isValidEffectDuration(duration))throw Error('Invalid bound duration');
 return duration;
}
