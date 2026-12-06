import {isValidEffectDuration,type EffectDuration,type DurationClockContext} from './durations';
import {bindDurationTemplate,type DurationTemplate,type DurationBindingContext} from './durationBinding';
import {scopedEffectActivity,refreshScopedEffect,type ScopedEffectIdentity,type SourceScopedEffect} from './sourceScopedEffects';

/** Identity of the effect family is supplied by a reviewed definition, not
 * the cast rank, actor's spell-list ID, display name, or user input. */
export interface ImmunityBinding {
 sourceId:string;
 scope:'all-casters'|'same-caster';
}
const identity=(binding:ImmunityBinding,immuneId:string,casterId:string):ScopedEffectIdentity=>({
 ownerId:immuneId,sourceId:binding.sourceId,
 targetId:binding.scope==='all-casters'?immuneId:casterId,
 option:'temporary-immunity:'+binding.scope,
});
const nonempty=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
function validBinding(binding:ImmunityBinding,immuneId:string,casterId:string){
 return nonempty(binding.sourceId)&&nonempty(immuneId)&&nonempty(casterId)&&
   (binding.scope==='all-casters'||binding.scope==='same-caster');
}
/** The owner of immunity is the protected creature, not the casting creature.
 * In particular, losing the originating spell does not remove immunity. */
export function hasTemporaryImmunity(effects:readonly SourceScopedEffect[],binding:ImmunityBinding,immuneId:string,casterId:string,clock?:{nowSeconds?:number;encounterId?:string}):boolean{
 return temporaryImmunityActivity(effects,binding,immuneId,casterId,clock)===true;
}
/** Do not extend an active immunity on repeat exposure. Call only after
 * confirmed exposure and a source-authorized result. */
export function grantTemporaryImmunity(effects:readonly SourceScopedEffect[],binding:ImmunityBinding,immuneId:string,casterId:string,duration:EffectDuration,clock?:{nowSeconds?:number;encounterId?:string}):SourceScopedEffect[]{
 if(!validBinding(binding,immuneId,casterId)||!isValidEffectDuration(duration)||duration.kind==='sustained'||duration.kind==='until-removed')throw Error('Invalid temporary immunity');
 if(duration.kind==='elapsed'&&(!Number.isFinite(clock?.nowSeconds)||clock!.nowSeconds!<0||duration.expiresAtSeconds<=clock!.nowSeconds!))throw Error('Elapsed immunity requires a current game clock and future expiry');
 if(duration.kind==='encounter'&&duration.encounterId!==clock?.encounterId)throw Error('Immunity encounter mismatch');
 const scope=identity(binding,immuneId,casterId),active=scopedEffectActivity(effects,scope,clock);
 if(active===undefined)throw Error('Unknown existing immunity lifetime');
 if(active)return [...effects];
 return refreshScopedEffect(effects,scope,duration);
}

/** Unlike the legacy boolean convenience helper, unknown is not permission
 * to affect a target. Composed actions must resolve unknown liveness. */
export function temporaryImmunityActivity(effects:readonly SourceScopedEffect[],binding:ImmunityBinding,immuneId:string,casterId:string,clock?:DurationClockContext):boolean|undefined{
 if(!validBinding(binding,immuneId,casterId))return undefined;
 return scopedEffectActivity(effects,identity(binding,immuneId,casterId),clock);
}
/** Reuse the existing immunity identity and no-refresh semantics. The
 * origin/recipient binding is deliberately different from storage ownership:
 * the protected target owns immunity even when its caster goes away. */
export function grantTemporaryImmunityFromTemplate(effects:readonly SourceScopedEffect[],binding:ImmunityBinding,template:DurationTemplate,context:DurationBindingContext):SourceScopedEffect[]{
 if(!context||!validBinding(binding,context.recipientId,context.originId))throw Error('Invalid immunity context');
 if(template.kind==='sustained'||template.kind==='until-removed')throw Error('Unsupported immunity lifetime');
 const duration=bindDurationTemplate(template,context);
 const clock:DurationClockContext=context.clock.kind==='combat'?{encounterId:context.clock.encounterId,nowSeconds:context.clock.nowSeconds}:{nowSeconds:context.clock.nowSeconds};
 return grantTemporaryImmunity(effects,binding,context.recipientId,context.originId,duration,clock);
}
