import {advanceEffects,isValidEffectDuration,type DurationEvent,type TimedEffect} from './durations';
import {settleEffectAction,type EffectActionRequest,type EffectActionBinding} from './effectActions';

/** Each member is an already-created runtime occurrence, never a condition
 * name, compendium definition ID or a whole actor's statistic. A member can
 * belong to only one group. The transaction adapter owns actual application
 * and exact removal of each occurrence in its subsystem. */
export interface EffectMember {
 kind:'condition'|'modifier'|'roll-option'|'summon'|'aura'|'temporary-hp'|'damage-defense'|'recurring-healing'|'other';
 entityId:string;
 occurrenceId:string;
}
import {validCounteractTarget,type CounteractTarget} from './counteract';
export interface EffectGroup extends TimedEffect {
 counteractTarget?:CounteractTarget;
 ownerId:string;
 sourceId:string;
 members:readonly EffectMember[];
}
export interface GroupCleanup {
 groupId:string;
 ownerId:string;
 sourceId:string;
 reason:'expired'|'dismissed'|'disrupted'|'removed';
 members:readonly EffectMember[];
}
const nonempty=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const kinds=['condition','modifier','roll-option','summon','aura','temporary-hp','damage-defense','recurring-healing','other'];
const memberKey=(m:EffectMember)=>JSON.stringify([m.kind,m.entityId,m.occurrenceId]);
const validMember=(m:EffectMember)=>!!m&&kinds.includes(m.kind)&&nonempty(m.entityId)&&nonempty(m.occurrenceId);
export function validEffectGroup(g:EffectGroup):boolean{
 return !!g&&(g.counteractTarget===undefined||validCounteractTarget(g.counteractTarget))&&nonempty(g.id)&&nonempty(g.ownerId)&&nonempty(g.sourceId)&&isValidEffectDuration(g.duration)&&
   Array.isArray(g.members)&&g.members.every(validMember)&&new Set(g.members.map(memberKey)).size===g.members.length;
}
export function validateEffectGroups(groups:readonly EffectGroup[]):string|undefined{
 if(!groups.every(validEffectGroup))return 'Invalid effect group';
 if(new Set(groups.map(g=>g.id)).size!==groups.length)return 'Duplicate effect group ID';
 const members=groups.flatMap(g=>g.members.map(memberKey));
 if(new Set(members).size!==members.length)return 'Effect member has multiple owning groups';
}
const requireValid=(groups:readonly EffectGroup[])=>{const issue=validateEffectGroups(groups);if(issue)throw Error(issue);};
const cleanup=(g:EffectGroup,reason:GroupCleanup['reason']):GroupCleanup=>({
 groupId:g.id,ownerId:g.ownerId,sourceId:g.sourceId,reason,members:g.members.map(m=>({...m})),
});
/** Register only after the enclosing action has applied its components.
 * The action transaction must commit registration and components together. */
export function registerEffectGroup(groups:readonly EffectGroup[],incoming:EffectGroup):EffectGroup[]{
 const next=[...groups,incoming];
 requireValid(next);
 return [...groups,{...incoming,duration:{...incoming.duration},members:incoming.members.map(m=>({...m}))}];
}
/** Linked effects can expand after initial activation (e.g. an aura or a
 * sustained spell); update membership without resetting the clock. */
export function appendEffectMembers(groups:readonly EffectGroup[],groupId:string,members:readonly EffectMember[]):EffectGroup[]{
 requireValid(groups);
 if(!groups.some(g=>g.id===groupId))throw Error('Missing effect group');
 const next=groups.map(g=>g.id===groupId?{...g,members:[...g.members,...members.map(m=>({...m}))]}:g);
 requireValid(next);
 return next;
}
/** A member may independently end before its parent effect. Remove the exact
 * reference without destroying the rest of the group. */
export function detachEffectMember(groups:readonly EffectGroup[],groupId:string,member:EffectMember):EffectGroup[]{
 requireValid(groups);
 if(!validMember(member))throw Error('Invalid effect member');
 const key=memberKey(member);
 return groups.map(g=>g.id===groupId?{...g,members:g.members.filter(m=>memberKey(m)!==key)}:g);
}
/** Expiration returns cleanup intents, not partially mutated combatants. */
export function advanceEffectGroups(groups:readonly EffectGroup[],event:DurationEvent){
 requireValid(groups);
 const {active,expired}=advanceEffects(groups,event);
 return {active,cleanup:expired.map(g=>cleanup(g,'expired'))};
}
/** Source ID alone is never sufficient authority to remove an application. */
export function removeEffectGroup(groups:readonly EffectGroup[],groupId:string,ownerId:string){
 requireValid(groups);
 const removed=groups.find(g=>g.id===groupId&&g.ownerId===ownerId);
 return removed?{active:groups.filter(g=>g.id!==groupId),cleanup:[cleanup(removed,'removed')]}:{active:groups,cleanup:[]};
}
/** Reuse Sustain/Dismiss settlement. Reject mismatched ownership and only
 * return cleanup for the exact ended application. No action costs or RNG. */
export function settleGroupedEffectAction(groups:readonly EffectGroup[],request:EffectActionRequest,binding:EffectActionBinding){
 requireValid(groups);
 const group=groups.find(g=>g.id===request.effectId);
 if(group&&group.ownerId!==binding.ownerId)return {ok:false as const,reason:'not-authorized' as const,active:groups,cleanup:[]};
 const result=settleEffectAction(groups,request,binding);
 if(!result.ok)return {...result,cleanup:[]};
 const reason=request.action==='dismiss'?'dismissed':'disrupted';
 return {...result,cleanup:result.removed.map(g=>cleanup(g,reason))};
}
