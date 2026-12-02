import {advanceEffects,type DurationEvent,type EffectDuration} from './durations';
/** Canonical ability identity, NOT the condition name or an application ID.
 * Source-specific immunity includes the origin actor; global immunity omits it. */
export interface TemporaryImmunity {
  id:string;
  targetId:string;
  abilityId:string;
  originActorId?:string;
  duration:EffectDuration;
}
export interface EffectApplication {
  targetId:string;
  abilityId:string;
  originActorId?:string;
  phase:'new-application'|'ongoing';
}
export function immunitySources(entries:readonly TemporaryImmunity[], application:EffectApplication):TemporaryImmunity[]{
  if(application.phase==='ongoing')return [];
  return entries.filter(e=>e.targetId===application.targetId&&e.abilityId===application.abilityId&&
    (e.originActorId===undefined||e.originActorId===application.originActorId));
}
export function grantTemporaryImmunity(entries:readonly TemporaryImmunity[],incoming:TemporaryImmunity):TemporaryImmunity[]{
  if(entries.some(e=>e.id===incoming.id))throw new Error('Duplicate immunity ID');
  if(!incoming.id||!incoming.targetId||!incoming.abilityId)throw new Error('Missing immunity identity');
  return [...entries,incoming];
}
export function advanceImmunities(entries:readonly TemporaryImmunity[],event:DurationEvent){
  return advanceEffects(entries,event);
}
