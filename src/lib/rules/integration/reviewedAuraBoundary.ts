import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {advanceEffectGroups,validateEffectGroups,type EffectGroup} from '../effects/effectGroups';
import {isValidDurationEvent,durationActivity,type DurationEvent} from '../effects/durations';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import type {TransactionReceipt} from '../core/transactions';
import {withDedications} from '../../animistPractices';
import {END_TURN} from '../effects/durations';
import {removeReviewedAuraApplication,settleReviewedAuraChildren,validateReviewedAuraRoster,type ReviewedAuraAuthority} from './reviewedAuraEffects';

/** The enclosing native transaction owns boundary identity and replay.
 * Input actors already reflect committed geometry, source activation and
 * vitality changes. No individual child maintains a timer. */
export function settleReviewedAuraBoundary(actors:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,
 authority:ReviewedAuraAuthority,event?:DurationEvent):{actors:Combatant[];authority:ReviewedAuraAuthority}{
 if(authority.nowSeconds!==undefined&&!isValidDurationEvent({kind:'time',nowSeconds:authority.nowSeconds}))throw Error('Invalid aura elapsed clock');
 if(event&&!isValidDurationEvent(event))throw Error('Invalid aura boundary event');
 if(event?.kind==='encounter-end'&&event.encounterId!==encounter.id)throw Error('Foreign aura encounter boundary');
 if(event?.kind==='time'&&authority.nowSeconds!==undefined&&event.nowSeconds<authority.nowSeconds)throw Error('Reversed aura elapsed clock');
 const nowSeconds=event?.kind==='time'?event.nowSeconds:authority.nowSeconds;
 const issue=validateEffectGroups(authority.groups);
 if(issue)throw Error(issue);
 const applications=authority.applications;
 const ids=new Set(applications.map(a=>a.application.groupId));
 if(ids.size!==applications.length||ids.size!==authority.groups.length||authority.groups.some(g=>!ids.has(g.id)))
  throw Error('Incomplete aura application inventory');
 for(const actor of actors){
  if(actor.compiledEffects?.groups.some(g=>g.auraParent&&!ids.has(g.auraParent.groupId)))throw Error('Unknown aura parent');
 }
 // Advance every parent once. Keep expired groups available until their
 // exact children have been removed through the ordinary removal adapter.
 const advanced=event?advanceEffectGroups(authority.groups,event):{active:authority.groups,cleanup:[]};
 const remaining=new Map(advanced.active.map(g=>[g.id,g]));
 let groups:EffectGroup[]=authority.groups.map(g=>remaining.get(g.id)??g),next=[...actors];
 const retained:ReviewedAuraAuthority['applications'][number][]=[];
 for(const entry of applications){
  const {application:app,bindings}=entry;
  const group=groups.find(g=>g.id===app.groupId)!;
  const origin=next.find(a=>a.id===app.originId);
  const activity=durationActivity(group.duration,{encounterId:encounter.id,nowSeconds});
  const inactive=app.source.acquisition.activation==='inactive';
  if(!remaining.has(group.id)||event?.kind==='encounter-end'||!origin||origin.defeated||inactive||activity===false){
   const removed=removeReviewedAuraApplication(next,encounter,tiles,groups,app,bindings);
   next=removed.actors;groups=[...removed.groups];
  }else{
   const settled=settleReviewedAuraChildren(next,encounter,tiles,groups,app,bindings,nowSeconds);
   next=settled.actors;groups=settled.groups;retained.push(entry);
  }
 }
 next=next.map(a=>withDedications(a,retained.flatMap(e=>e.application.originId===a.id&&e.application.dedicated?[e.application.dedicated]:[])));
 const result:ReviewedAuraAuthority={groups,applications:retained,nowSeconds};
 const invalid=validateReviewedAuraRoster(next,encounter,tiles,groups,result);
 if(invalid)throw Error(invalid);
 return {actors:next,authority:result};
}
/** How many of its owner's turns ended since an aura was cast or last Sustained. */
export function auraTurnEnds(receipts:readonly TransactionReceipt[],groupId:string,ownerId:string):number{
 const renewed=Math.max(0,...receipts.filter(r=>r.changes.some(c=>(c.type==='aura.cast'||c.type==='aura.lifecycle')&&c.data.groupId===groupId)).map(r=>r.revision));
 return receipts.filter(r=>r.request.actionId===END_TURN&&r.request.actorId===ownerId&&r.status==='completed'&&r.revision>renewed).length;
}
/** Sustained auras count their caster's turn ends from the committed receipts,
 * so the live board and a restored one agree. A lapsed one gets a past deadline,
 * and the next settlement removes it with its members. */
export function withAuraTurnEnds(authority:ReviewedAuraAuthority,receipts:readonly TransactionReceipt[]):ReviewedAuraAuthority{
 if(!authority.groups.some(g=>g.duration.kind==='sustained'))return authority;
 return {...authority,groups:authority.groups.map(g=>{
  if(g.duration.kind!=='sustained')return g;
  const ends=auraTurnEnds(receipts,g.id,g.ownerId);
  return ends?{...g,duration:{...g.duration,remaining:1 as const,...(ends>1?{expiresAtSeconds:Math.min(g.duration.expiresAtSeconds,authority.nowSeconds??0)}:{})}}:g;
 })};
}
/** A check adapter may consume aura modifiers only after validating the
 * complete current graph, including the exact reviewed child payload. */
export function reviewedAuraCheckClock(actors:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>,
 authority:ReviewedAuraAuthority):CompiledEffectClockContext{
 const issue=validateReviewedAuraRoster(actors,encounter,tiles,authority.groups,authority);
 if(issue)throw Error(issue);
 return {encounterId:encounter.id,nowSeconds:authority.nowSeconds,auraGroups:authority.groups};
}

/** One validated effect clock for all native combat checks. */
export function combatEffectClock(state:readonly Combatant[],g:{encounter:CombatEncounterData;tileMap:Map<string,GridTile>;nowSeconds?:number;reviewedAuras?:ReviewedAuraAuthority}):CompiledEffectClockContext{
 if(g.reviewedAuras){
  if(g.nowSeconds!==g.reviewedAuras.nowSeconds)throw Error('Aura clock differs from encounter clock');
  return reviewedAuraCheckClock(state,g.encounter,g.tileMap,g.reviewedAuras);
 }
 if(state.some(a=>a.compiledEffects?.groups.some(k=>k.auraParent)))throw Error('Missing reviewed aura authority');
 return {encounterId:g.encounter.id,nowSeconds:g.nowSeconds};
}
