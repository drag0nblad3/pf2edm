import { advanceEffects,type EffectDuration,type DurationEvent } from './durations';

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
export function isValidScopedDuration(duration:unknown):duration is EffectDuration{
 if(!duration||typeof duration!=='object')return false;
 const d=duration as Record<string,unknown>;
 switch(d.kind){
  case 'until-removed':return true;
  case 'turns':return nonempty(d.actorId)&&(d.boundary==='start'||d.boundary==='end')&&typeof d.remaining==='number'&&Number.isSafeInteger(d.remaining)&&d.remaining>0;
  case 'elapsed':return typeof d.expiresAtSeconds==='number'&&Number.isFinite(d.expiresAtSeconds)&&d.expiresAtSeconds>=0;
  case 'encounter':return nonempty(d.encounterId);
  case 'daily-preparations':return nonempty(d.actorId);
  default:return false;
 }
}
export function isValidScopedEffect(effect:SourceScopedEffect):boolean{
 return validScope(effect)&&effect.id===scopedEffectId(effect)&&isValidScopedDuration(effect.duration);
}
export function refreshScopedEffect(effects:readonly SourceScopedEffect[],scope:Scope,duration:EffectDuration):SourceScopedEffect[]{
 if(!validScope(scope))throw Error('Invalid scoped effect identity');
 if(!isValidScopedDuration(duration))throw Error('Invalid scoped effect duration');
 const id=scopedEffectId(scope),next={...scope,id,duration:{...duration}};
 return [...effects.filter(e=>e.id!==id),next];
}
export function hasScopedEffect(effects:readonly SourceScopedEffect[],scope:Scope):boolean{
 const id=scopedEffectId(scope);
 return effects.some(e=>isValidScopedEffect(e)&&e.id===id&&e.ownerId===scope.ownerId&&e.sourceId===scope.sourceId&&e.targetId===scope.targetId&&e.option===scope.option);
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
 sourceActive:boolean;
}
export function projectScopedOptions(effects:readonly SourceScopedEffect[],ownerId:string,targetId:string|undefined,bindings:readonly ScopedOptionBinding[]){
 const options=new Map<string,string>(),activeOptions=new Set<string>();
 for(const binding of bindings){
  if(!nonempty(binding.sourceId)||!nonempty(binding.option))throw Error('Invalid scoped option binding');
  // Without a target there is no complete target-scoped predicate domain.
  if(!nonempty(ownerId)||!nonempty(targetId))continue;
  options.set(binding.option,binding.option);
  if(binding.sourceActive===true&&hasScopedEffect(effects,{ownerId,targetId,sourceId:binding.sourceId,option:binding.option}))activeOptions.add(binding.option);
 }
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
