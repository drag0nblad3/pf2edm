import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {activateCompiledAuraChild,emptyCompiledEffects,removeCompiledEffect,type CompiledEffectDefinition} from '../effects/compiledEffects';
import {appendEffectMembers,detachEffectMember,removeEffectGroup,validateEffectGroups,type EffectGroup} from '../effects/effectGroups';
import {durationActivity,isValidDurationEvent} from '../effects/durations';
import {liveCompiledEffectIssue} from './liveCompiledEffects';
import {planReviewedAuraMembership,type AuraMembershipIntent,type ReviewedAuraApplication} from './reviewedAuraMembership';

/** Exact reviewed dependency bindings are supplied by the trusted content
 * adapter, not reconstructed from saved child data or document names. */
export interface ReviewedAuraChildBinding{
 referenceId:string;
 fingerprint:string;
 revision:string;
 definition:CompiledEffectDefinition;
}
const canonical=(v:unknown):string=>{
 if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';
 if(v&&typeof v==='object')return '{'+Object.entries(v).filter(([,x])=>x!==undefined).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>JSON.stringify(k)+':'+canonical(x)).join(',')+'}';
 return JSON.stringify(v)??'null';
};
function reviewedBindings(app:ReviewedAuraApplication,bindings:readonly ReviewedAuraChildBinding[]){
 const expected=app.definition.effects.map(e=>e.target);
 if(bindings.length!==expected.length||new Set(bindings.map(b=>b.referenceId)).size!==bindings.length)
  throw Error('Incomplete reviewed aura child inventory');
 const byId=new Map(bindings.map(b=>[b.referenceId,b]));
 for(const target of expected){
  const binding=byId.get(target.referenceId),def=binding?.definition;
  if(!binding||!def||binding.fingerprint!==target.fingerprint||binding.revision!==app.definition.occurrence.revision||
   def.source.id!==target.documentId||!target.documentId.startsWith('spell-effects:')||def.duration.kind!=='until-removed'||
   liveCompiledEffectIssue({...def,duration:{kind:'origin-start-or-elapsed',seconds:6,rounds:1}}))
   throw Error('Unsupported or stale reviewed aura child definition');
 }
 return byId;
}
function childDefinition(bindings:ReadonlyMap<string,ReviewedAuraChildBinding>,intent:AuraMembershipIntent){
 const b=bindings.get(intent.target.referenceId);
 if(!b)throw Error('Missing reviewed aura child definition');
 return b.definition;
}
function validateChild(actor:Combatant,intent:AuraMembershipIntent,app:ReviewedAuraApplication,definition:CompiledEffectDefinition){
 const state=actor.compiledEffects,id=intent.member.occurrenceId;
 const group=state?.groups.find(g=>g.id===id),parent=group?.auraParent;
 if(!state||!group||!parent||parent.groupId!==app.groupId||parent.sourceId!==app.definition.occurrence.source.id||
   parent.referenceId!==intent.target.referenceId||group.ownerId!==intent.originId||group.sourceId!==definition.source.id||
   group.duration.kind!=='until-removed'||group.members.length!==definition.members.length)
  throw Error('Missing or mismatched aura child application');
 const members=[...state.modifiers.map(row=>({kind:'modifier',row})),...(state.damageDefenses??[]).map(row=>({kind:'damage-defense',row}))].filter(m=>m.row.groupId===id);
 if(members.length!==definition.members.length)throw Error('Incomplete aura child members');
 for(const expected of definition.members){
  const occurrenceId=JSON.stringify([id,actor.id,expected.id]);
  const matches=members.filter(m=>m.kind===expected.kind&&m.row.id===occurrenceId).map(m=>m.row);
  if(matches.length!==1||matches[0].recipientId!==actor.id||canonical(matches[0].source)!==canonical(definition.source)||
   canonical(matches[0].member)!==canonical(expected)||
   !group.members.some(m=>m.kind===expected.kind&&m.entityId===actor.id&&m.occurrenceId===occurrenceId))
   throw Error('Stale or forged aura child member');
 }
}
/** Private atomic transition: actual native compiled modifiers and parent
 * membership change together. The caller must commit both returned stores
 * in its existing geometry/lifecycle transaction. No second aura clock.
 * Spell checkpoint validation remains strict until parent authority is
 * wired into encounter persistence. */
export function settleReviewedAuraChildren(actors:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,
 groups:readonly EffectGroup[],app:ReviewedAuraApplication,bindings:readonly ReviewedAuraChildBinding[],nowSeconds?:number){
 const plan=planReviewedAuraMembership(actors,encounter,tileMap,groups,app,nowSeconds);
 if(plan.issues.length)throw Error(plan.issues.map(i=>i.code).join(', '));
 const byId=reviewedBindings(app,bindings);
 const existing=[...plan.exit,...plan.retained],expectedRecipients=new Map(existing.map(i=>[i.member.occurrenceId,i.recipientId]));
 // A saved child must not exist independently of its exact parent link.
 for(const actor of actors){
  const state=actor.compiledEffects;
  if(!state)continue;
  const issue=validateEffectGroups(state.groups);
  if(issue)throw Error(issue);
  if(state.groups.some(g=>g.auraParent?.groupId===app.groupId&&expectedRecipients.get(g.id)!==actor.id))
   throw Error('Orphan aura child application');
 }
 for(const intent of existing){
  const actor=actors.find(a=>a.id===intent.recipientId);
  if(actor)validateChild(actor,intent,app,childDefinition(byId,intent));
 }
 let next=[...actors],nextGroups=[...groups];
 for(const intent of plan.exit){
  next=next.map(actor=>{
   if(actor.id!==intent.recipientId||!actor.compiledEffects)return actor;
   const result=removeCompiledEffect(actor.compiledEffects,intent.member.occurrenceId,intent.originId);
   if(result.cleanup.length!==1)throw Error('Aura child cleanup mismatch');
   return {...actor,compiledEffects:result.state.groups.length?result.state:undefined};
  });
  nextGroups=detachEffectMember(nextGroups,app.groupId,intent.member);
 }
 for(const intent of plan.enter){
  const def=childDefinition(byId,intent);
  next=next.map(actor=>actor.id!==intent.recipientId?actor:{
   ...actor,compiledEffects:activateCompiledAuraChild(actor.compiledEffects??emptyCompiledEffects(),def,
    {id:intent.member.occurrenceId,originId:intent.originId,recipientId:intent.recipientId},
    {groupId:app.groupId,sourceId:app.definition.occurrence.source.id,referenceId:intent.target.referenceId})
  });
  nextGroups=appendEffectMembers(nextGroups,app.groupId,[intent.member]);
 }
 return {actors:next,groups:nextGroups,plan};
}
/** End an authorized application before discarding its parent membership.
 * The normal native removal function owns the final parent teardown. */
export function removeReviewedAuraApplication(actors:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,
 groups:readonly EffectGroup[],app:ReviewedAuraApplication,bindings:readonly ReviewedAuraChildBinding[]){
 const inactive:ReviewedAuraApplication={...app,source:{...app.source,acquisition:{...app.source.acquisition,activation:'inactive'}}};
 const result=settleReviewedAuraChildren(actors,encounter,tileMap,groups,inactive,bindings);
 const removed=removeEffectGroup(result.groups,app.groupId,app.originId);
 if(removed.cleanup.length!==1)throw Error('Aura parent cleanup mismatch');
 return {...result,groups:removed.active};
}

/** A complete independently authorized active aura application inventory.
 * Parent clocks must come from the authoritative encounter lifecycle, not
 * from the checkpoint being validated. */
export interface ReviewedAuraAuthority {
 groups:readonly EffectGroup[];
 applications:readonly {application:ReviewedAuraApplication;bindings:readonly ReviewedAuraChildBinding[]}[];
 nowSeconds?:number;
}
/** Membership is an identity set; movement can append links in a different
 * order than deterministic reconstruction from current geometry. */
function canonicalAuraGroups(groups:readonly EffectGroup[]):string{
 return canonical([...groups].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(g=>({...g,members:[...g.members].sort((a,b)=>canonical(a)<canonical(b)?-1:canonical(a)>canonical(b)?1:0)})));
}
/** Closed roster validation for restore and pre-check authority. Require
 * settled geometry, the complete exact child inventory and authoritative
 * parent clocks. Do not repair or create effects while validating a save. */
export function validateReviewedAuraRoster(actors:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,
 savedGroups:readonly EffectGroup[],authority:ReviewedAuraAuthority):string|undefined{
 try{
  if(authority.nowSeconds!==undefined&&!isValidDurationEvent({kind:'time',nowSeconds:authority.nowSeconds}))return 'Invalid aura elapsed clock';
  if(!Array.isArray(savedGroups)||validateEffectGroups(savedGroups)||validateEffectGroups(authority.groups)||
   canonicalAuraGroups(savedGroups)!==canonicalAuraGroups(authority.groups))return 'Aura parent groups differ from authoritative lifecycle';
  const apps=authority.applications;
  if(new Set(apps.map(a=>a.application.groupId)).size!==apps.length||
   apps.length!==savedGroups.length||savedGroups.some(g=>!apps.some(a=>a.application.groupId===g.id)))
   return 'Incomplete authoritative aura inventory';
  const parentIds=new Set(savedGroups.map(g=>g.id));
  for(const actor of actors){
   const state=actor.compiledEffects;
   if(!state)continue;
   if(!Array.isArray(state.groups)||!Array.isArray(state.modifiers)||!Array.isArray(state.conditions)||state.conditions.length||
    validateEffectGroups(state.groups))return 'Malformed aura recipient state';
   if(state.groups.some(g=>g.auraParent&&!parentIds.has(g.auraParent.groupId)))return 'Unknown aura parent';
   const links=state.groups.flatMap(g=>g.members);
   const orphan=(kind:string,rows:readonly {id:string}[]=[])=>rows.some(m=>links.filter(l=>l.kind===kind&&l.entityId===actor.id&&l.occurrenceId===m.id).length!==1);
   if(orphan('modifier',state.modifiers)||orphan('damage-defense',state.damageDefenses))return 'Orphan aura recipient modifier';
  }
  for(const {application,bindings} of apps){
   // An anchor-only parent has no child delta to expose a stale lifecycle.
   // Require a live origin/source and active clock independently of membership.
   const group=savedGroups.find(g=>g.id===application.groupId)!;
   const origin=actors.find(a=>a.id===application.originId);
   if(!origin||origin.defeated||application.source.acquisition.activation!=='active')return 'Unsettled aura parent lifecycle';
   const active=durationActivity(group.duration,{encounterId:encounter.id,nowSeconds:authority.nowSeconds});
   if(active===undefined)return 'unknown-aura-clock';
   if(!active)return 'Unsettled aura parent lifecycle';
   const result=settleReviewedAuraChildren(actors,encounter,tileMap,savedGroups,application,bindings,authority.nowSeconds);
   if(result.plan.enter.length||result.plan.exit.length)return 'Aura geometry or source membership is not settled';
  }
 }catch(e){return e instanceof Error?e.message:'Malformed aura roster';}
}
