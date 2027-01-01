import {bindDurationTemplate,type DurationTemplate,type DurationBindingContext} from './durationBinding';
import { advanceEffects,isValidEffectDuration,durationActivity,type DurationClockContext,type EffectDuration,type DurationEvent } from './durations';

/** Diverting Vortex (sorcerer level 6), kept here so the Armor Class owner needs no action module. */
export const DIVERTING_VORTEX='feats:PqZZSo06BH5N7x7C';
/** Stored on the effect owner. Source identity, target identity and option
 * are separate: two actors can mark the same creature independently. */
export interface SourceScopedEffect {
 id:string;
 ownerId:string;
 sourceId:string;
 targetId:string;
 option:string;
 duration:EffectDuration;
}
export type ScopedEffectIdentity=Pick<SourceScopedEffect,'ownerId'|'sourceId'|'targetId'|'option'>;
type Scope=ScopedEffectIdentity;
export const scopedEffectId=(scope:Scope)=>JSON.stringify([scope.ownerId,scope.sourceId,scope.targetId,scope.option]);

const nonempty=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
function validScope(scope:Scope):boolean{
 return !!scope&&[scope.ownerId,scope.sourceId,scope.targetId,scope.option].every(nonempty);
}
/** Runtime validation also protects projections from malformed old snapshots. */
export const isValidScopedDuration=isValidEffectDuration;
export function isValidScopedEffect(effect:SourceScopedEffect):boolean{
 return validScope(effect)&&effect.id===scopedEffectId(effect)&&isValidScopedDuration(effect.duration);
}
/** Common checkpoint inventory contract, independent of content family. */
export function scopedInventoryIssue(value:unknown,ownerId:string):string|undefined{
 if(!Array.isArray(value))return 'Malformed source-scoped effect inventory';
 const ids=new Set<string>();
 for(const row of value){
  if(!row||typeof row!=='object'||Array.isArray(row)||
    Object.keys(row).length!==6||!isValidScopedEffect(row)||row.ownerId!==ownerId||ids.has(row.id))
    return 'Malformed or duplicate source-scoped effect';
  ids.add(row.id);
 }
}
export function refreshScopedEffect(effects:readonly SourceScopedEffect[],scope:Scope,duration:EffectDuration):SourceScopedEffect[]{
 if(!validScope(scope))throw Error('Invalid scoped effect identity');
 if(!isValidScopedDuration(duration))throw Error('Invalid scoped effect duration');
 const id=scopedEffectId(scope),next={...scope,id,duration:{...duration}};
 return [...effects.filter(e=>e.id!==id),next];
}
/** Single-selection source state: a reviewed source occurrence owns at most
 * one active selection, independent of target or option identity. */
export function exclusiveScopedEffect(effects:readonly SourceScopedEffect[],ownerId:string,sourceId:string):SourceScopedEffect|undefined{
 if(!nonempty(ownerId)||!nonempty(sourceId)||scopedInventoryIssue(effects,ownerId))throw Error('Invalid exclusive source inventory');
 const rows=effects.filter(e=>e.sourceId===sourceId);
 if(rows.length>1)throw Error('Ambiguous exclusive source selection');
 return rows[0];
}
export function replaceExclusiveScopedEffect(effects:readonly SourceScopedEffect[],ownerId:string,sourceId:string,
 next?:Pick<SourceScopedEffect,'targetId'|'option'|'duration'>):SourceScopedEffect[]{
 exclusiveScopedEffect(effects,ownerId,sourceId);
 const remaining=removeScopedSource(effects,ownerId,sourceId);
 return next?refreshScopedEffect(remaining,{ownerId,sourceId,targetId:next.targetId,option:next.option},next.duration):remaining;
}
export function hasScopedEffect(effects:readonly SourceScopedEffect[],scope:Scope):boolean{
 const id=scopedEffectId(scope);
 return effects.some(e=>isValidScopedEffect(e)&&e.id===id&&e.ownerId===scope.ownerId&&e.sourceId===scope.sourceId&&e.targetId===scope.targetId&&e.option===scope.option);
}
/** Identity alone is not evidence of liveness. A missing absolute clock or
 * ambiguous exact occurrence leaves the option unknown, not known false. */
export function scopedEffectActivity(effects:readonly SourceScopedEffect[],scope:Scope,clock?:DurationClockContext):boolean|undefined{
 if(!validScope(scope))return undefined;
 const matches=effects.filter(e=>e&&e.id===scopedEffectId(scope));
 if(!matches.length)return false;
 if(matches.length!==1||!hasScopedEffect(matches,scope))return undefined;
 return durationActivity(matches[0].duration,clock);
}
export function removeScopedSource(effects:readonly SourceScopedEffect[],ownerId:string,sourceId:string):SourceScopedEffect[]{
 return effects.filter(e=>e.ownerId!==ownerId||e.sourceId!==sourceId);
}
export function advanceScopedEffects(effects:readonly SourceScopedEffect[],event:DurationEvent){
 const valid=effects.filter(isValidScopedEffect);
 return {...advanceEffects(valid,event),invalid:effects.filter(e=>!isValidScopedEffect(e))};
}


/** A consumer declares the exact reviewed option/source pairs it understands
 * and independently establishes source ownership from the current actor.
 * The saved effect supplies a lifetime, never permission or a new rule. */
export interface ScopedOptionBinding {
 sourceId:string;
 option:string;
 sourceActive:boolean|'unknown';
}
export function projectScopedOptions(effects:readonly SourceScopedEffect[],ownerId:string,targetId:string|undefined,bindings:readonly ScopedOptionBinding[],clock?:DurationClockContext){
 const options=new Map<string,string>(),activeOptions=new Set<string>(),unknownOptions=new Set<string>();
 for(const binding of bindings){
  if(!nonempty(binding.sourceId)||!nonempty(binding.option))throw Error('Invalid scoped option binding');
  // Without a target there is no complete target-scoped predicate domain.
  if(!nonempty(ownerId)||!nonempty(targetId))continue;
  options.set(binding.option,binding.option);
  if(binding.sourceActive==='unknown'){unknownOptions.add(binding.option);continue;}
  if(binding.sourceActive!==true){if(binding.sourceActive!==false)unknownOptions.add(binding.option);continue;}
  const active=scopedEffectActivity(effects,{ownerId,targetId,sourceId:binding.sourceId,option:binding.option},clock);
  if(active===true)activeOptions.add(binding.option);
  else if(active===undefined)unknownOptions.add(binding.option);
 }
 // An independently known true producer settles the OR even when another
 // source is unknown. Otherwise omit the option's known-domain mapping.
 for(const option of unknownOptions)if(!activeOptions.has(option))options.delete(option);
 return {options,activeOptions:[...activeOptions].sort()};
}

/** Remove only effects for sources whose absence is known authoritatively.
 * Unknown/unreviewed sources and effects belonging to another owner survive. */
export function reconcileScopedSources(effects:readonly SourceScopedEffect[],ownerId:string,knownSources:ReadonlySet<string>,activeSources:ReadonlySet<string>){
 const active:SourceScopedEffect[]=[],removed:SourceScopedEffect[]=[];
 for(const effect of effects){
  if(effect.ownerId===ownerId&&knownSources.has(effect.sourceId)&&!activeSources.has(effect.sourceId))removed.push(effect);
  else active.push(effect);
 }
 return {active,removed};
}

/** Reviewed primitive adapter. Bind the clock to this exact owner/recipient
 * pair before passing it to the native source-scoped refresh operation.
 * The caller remains responsible for source authority, stacking/refresh
 * policy and the enclosing atomic action transaction. */
export function refreshScopedEffectFromTemplate(effects:readonly SourceScopedEffect[],scope:Scope,template:DurationTemplate,context:DurationBindingContext):SourceScopedEffect[]{
 if(scope.ownerId!==context.originId||scope.targetId!==context.recipientId)throw Error('Scoped duration context mismatch');
 return refreshScopedEffect(effects,scope,bindDurationTemplate(template,context));
}
