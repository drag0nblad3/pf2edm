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
type Scope=Pick<SourceScopedEffect,'ownerId'|'sourceId'|'targetId'|'option'>;
export const scopedEffectId=(scope:Scope)=>JSON.stringify([scope.ownerId,scope.sourceId,scope.targetId,scope.option]);

export function refreshScopedEffect(effects:readonly SourceScopedEffect[],scope:Scope,duration:EffectDuration):SourceScopedEffect[]{
 if(![scope.ownerId,scope.sourceId,scope.targetId,scope.option].every(v=>typeof v==='string'&&v.trim().length>0))throw Error('Invalid scoped effect identity');
 if(duration.kind==='turns'&&(!Number.isSafeInteger(duration.remaining)||duration.remaining<1||!duration.actorId))throw Error('Invalid scoped effect duration');
 if(duration.kind==='elapsed'&&(!Number.isFinite(duration.expiresAtSeconds)||duration.expiresAtSeconds<0))throw Error('Invalid scoped effect expiry');
 const id=scopedEffectId(scope),next={...scope,id,duration};
 return [...effects.filter(e=>e.id!==id),next];
}
export function hasScopedEffect(effects:readonly SourceScopedEffect[],scope:Scope):boolean{
 const id=scopedEffectId(scope);
 return effects.some(e=>e.id===id&&e.ownerId===scope.ownerId&&e.sourceId===scope.sourceId&&e.targetId===scope.targetId&&e.option===scope.option&&(e.duration.kind!=='turns'||e.duration.remaining>0));
}
export function removeScopedSource(effects:readonly SourceScopedEffect[],ownerId:string,sourceId:string):SourceScopedEffect[]{
 return effects.filter(e=>e.ownerId!==ownerId||e.sourceId!==sourceId);
}
export function advanceScopedEffects(effects:readonly SourceScopedEffect[],event:DurationEvent){
 return advanceEffects(effects,event);
}
