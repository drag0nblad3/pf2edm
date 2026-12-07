import {advanceEffectGroups,validateEffectGroups,type EffectGroup,type GroupCleanup} from './effectGroups';
import type {DurationEvent} from './durations';

export interface ElapsedComponentBoundary {readonly id:string;readonly dueAt:number}
export type ElapsedBoundary=
 | {readonly kind:'expiration';readonly id:string;readonly dueAt:number;readonly event:Extract<DurationEvent,{kind:'time'}>;readonly cleanup:readonly GroupCleanup[]}
 | ({readonly kind:'component'}&ElapsedComponentBoundary);
const time=(v:number)=>Number.isSafeInteger(v)&&v>=0;
/** Select one native elapsed boundary. Existing duration settlement owns the
 * expiry intents; component owners supply exact due IDs, never new clocks.
 * All simultaneous expirations settle together before a due check uses
 * statistics at that instant. Ties between components use stable IDs.
 * A caller commits/reprojects before selecting again; no hidden catch-up. */
export function selectNextElapsedBoundary(groups:readonly EffectGroup[],components:readonly ElapsedComponentBoundary[],nowSeconds:number,previousSeconds:number):ElapsedBoundary|null{
 if(!time(nowSeconds)||!time(previousSeconds)||nowSeconds<previousSeconds)throw Error('Invalid elapsed boundary clock');
 const issue=validateEffectGroups(groups);if(issue)throw Error(issue);
 if(components.some(c=>!c.id||!time(c.dueAt))||new Set(components.map(c=>c.id)).size!==components.length)throw Error('Invalid or duplicate elapsed component boundary');
 const expiries=groups.flatMap(g=>g.duration.kind==='elapsed'||g.duration.kind==='sustained'?[g.duration.expiresAtSeconds]:[]);
 if(expiries.some(v=>!time(v)))throw Error('Invalid native elapsed expiry');
 const expiry=expiries.length?Math.min(...expiries):Infinity;
 const component=[...components].sort((a,b)=>a.dueAt-b.dueAt||(a.id<b.id?-1:a.id>b.id?1:0))[0];
 const due=Math.min(expiry,component?.dueAt??Infinity);
 if(due>nowSeconds)return null;
 if(due<previousSeconds)throw Error('Elapsed cursor passed an unsettled boundary');
 if(expiry===due){
  const event={kind:'time' as const,nowSeconds:due};
  const cleanup=advanceEffectGroups(groups,event).cleanup;
  if(!cleanup.length)throw Error('Missing elapsed expiry cleanup');
  return {kind:'expiration',id:JSON.stringify(['elapsed-expiry',due,cleanup.map(c=>c.groupId).sort()]),dueAt:due,event,cleanup};
 }
 return {kind:'component',...component};
}
