import type {Combatant} from '../../../types/pf2e';
import {sourceOccurrenceId,type SourceOccurrence} from '../core/runtimeOwnership';
import type {StampedRuntimeSource} from '../core/reviewedRollProjection';
import {refreshScopedEffect,projectScopedOptions,isValidScopedEffect,type ScopedOptionBinding,type SourceScopedEffect} from '../effects/sourceScopedEffects';
import type {EffectDuration,DurationClockContext} from '../effects/durations';

/** Narrow reviewed TokenMark semantics: one selected encounter token per
 * acquired occurrence. Token resolution and acquisition cancellation are
 * the enclosing effect transaction's responsibility. No UUID or name lookup. */
export interface ReviewedTokenMark{
 occurrence:SourceOccurrence;
 source:StampedRuntimeSource;
 sourceFingerprint:string;
 rawFingerprint:string;
 reviewId:string;
 slug:string;
}
const hash=(s:string)=>/^[a-f0-9]{64}$/.test(s);
const prefix='reviewed-token-mark:';
function binding(mark:ReviewedTokenMark,ownerId:string):ScopedOptionBinding{
 const a=mark.source.acquisition;
 if(a.ownerId!==ownerId||mark.source.revision!==mark.occurrence.revision||mark.source.fingerprint!==mark.sourceFingerprint||
  !hash(mark.sourceFingerprint)||!hash(mark.rawFingerprint)||!mark.reviewId.trim()||
  !/^system\.rules\.(0|[1-9][0-9]*)$/.test(mark.occurrence.path)||!/^[-a-z0-9]+$/.test(mark.slug)||
  !['active','inactive','unknown'].includes(a.activation))throw Error('Invalid reviewed token mark binding');
 return {sourceId:prefix+sourceOccurrenceId(mark.occurrence,a),option:'target:mark:'+mark.slug,
  sourceActive:a.activation==='unknown'?'unknown':a.activation==='active'};
}
function bindings(marks:readonly ReviewedTokenMark[],ownerId:string){
 const rows=marks.filter(m=>m.source.acquisition.ownerId===ownerId).map(m=>binding(m,ownerId));
 if(new Set(rows.map(b=>b.sourceId)).size!==rows.length)throw Error('Duplicate token mark occurrence');
 return rows;
}
function checkedRoster(actors:readonly Combatant[]){
 if(new Set(actors.map(a=>a.id)).size!==actors.length)throw Error('Duplicate token identity');
}
export function applyReviewedTokenMark(actors:readonly Combatant[],mark:ReviewedTokenMark,targetId:string,duration:EffectDuration):Combatant[]{
 checkedRoster(actors);
 const ownerId=mark.source.acquisition.ownerId,owner=actors.find(a=>a.id===ownerId);
 const b=binding(mark,ownerId);
 if(!owner||owner.defeated||!actors.some(a=>a.id===targetId)||ownerId===targetId||b.sourceActive!==true)throw Error('Invalid token mark target or source');
 const old=owner.sourceScopedEffects??[];
 const same=old.filter(e=>e.sourceId===b.sourceId);
 if(same.length>1||same.some(e=>!isValidScopedEffect(e)||e.ownerId!==ownerId||e.option!==b.option))throw Error('Invalid existing mark occurrence');
 const next=refreshScopedEffect(old.filter(e=>e.sourceId!==b.sourceId),{ownerId,targetId,sourceId:b.sourceId,option:b.option},duration);
 return actors.map(a=>a.id===ownerId?{...a,sourceScopedEffects:next}:a);
}
/** Reconcile a complete acquisition and token roster. Defeated tokens
 * remain valid marks while present, matching token rather than HP identity. */
export function reconcileReviewedTokenMarks(actors:readonly Combatant[],marks:readonly ReviewedTokenMark[]):Combatant[]{
 checkedRoster(actors);
 const ids=new Set(actors.map(a=>a.id));
 return actors.map(actor=>{
  const rows=bindings(marks,actor.id),seen=new Set<string>();
  const old=actor.sourceScopedEffects??[];
  const next=old.filter(e=>{
   if(!e.sourceId.startsWith(prefix))return true;
   if(!isValidScopedEffect(e)||e.ownerId!==actor.id||seen.has(e.sourceId))throw Error('Invalid token mark state');
   seen.add(e.sourceId);
   const b=rows.find(b=>b.sourceId===e.sourceId);
   if(b&&b.option!==e.option)throw Error('Token mark slug differs from authority');
   return !!b&&b.sourceActive!==false&&ids.has(e.targetId);
  });
  return next.length===old.length?actor:{...actor,sourceScopedEffects:next};
 });
}
/** Scope-specific options with explicit completeness. Opposing token marks
 * are projected from the opposing actor's store, not the root requester.
 * A supplies the complete producer inventory before admitting knownOptions. */
export function projectReviewedTokenMarks(actors:readonly Combatant[],marks:readonly ReviewedTokenMark[],
 originId:string,targetId:string,which:'origin'|'target',clock?:DurationClockContext){
 checkedRoster(actors);
 const origin=actors.find(a=>a.id===originId),target=actors.find(a=>a.id===targetId);
 if(!origin||!target||originId===targetId)return {activeOptions:[] as string[],knownOptions:[] as string[]};
 const project=(owner:Combatant,other:Combatant,p:string)=>{
  const rows=bindings(marks,owner.id),effects=owner.sourceScopedEffects??[];
  for(const row of rows){
   const matches=effects.filter(e=>e.sourceId===row.sourceId);
   if(matches.length!==1||matches.some(e=>!isValidScopedEffect(e)||e.ownerId!==owner.id||e.option!==row.option))
    row.sourceActive=row.sourceActive===false?false:'unknown';
  }
  const result=projectScopedOptions(effects,owner.id,other.id,rows,clock);
  const rename=(o:string)=>p+o.slice('target'.length);
  return {active:result.activeOptions.map(rename),known:[...result.options.keys()].map(rename)};
 };
 const fromOrigin=project(origin,target,which==='target'?'self':'target');
 const fromTarget=project(target,origin,which==='target'?'origin':'self');
 return {activeOptions:[...new Set([...fromOrigin.active,...fromTarget.active])].sort(),knownOptions:[...new Set([...fromOrigin.known,...fromTarget.known])].sort()};
}
