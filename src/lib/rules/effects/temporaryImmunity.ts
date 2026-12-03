import {isValidEffectDuration,type EffectDuration} from './durations';
import {hasScopedEffect,refreshScopedEffect,type ScopedEffectIdentity,type SourceScopedEffect} from './sourceScopedEffects';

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
 if(!validBinding(binding,immuneId,casterId))return false;
 const scope=identity(binding,immuneId,casterId);
 return effects.some(e=>{
   if(!hasScopedEffect([e],scope))return false;
   // When an elapsed clock or encounter identity is supplied, expired records
   // cannot grant immunity even if the lifecycle sweep has not yet run.
   const d=e.duration;
   if(d.kind==='elapsed'||d.kind==='sustained')return clock?.nowSeconds!==undefined&&Number.isFinite(clock.nowSeconds)&&clock.nowSeconds>=0&&clock.nowSeconds<d.expiresAtSeconds;
   if(d.kind==='encounter')return clock?.encounterId===d.encounterId;
   return true;
 });
}
/** Do not extend an active immunity on repeat exposure. Call only after
 * confirmed exposure and a source-authorized result. */
export function grantTemporaryImmunity(effects:readonly SourceScopedEffect[],binding:ImmunityBinding,immuneId:string,casterId:string,duration:EffectDuration,clock?:{nowSeconds?:number;encounterId?:string}):SourceScopedEffect[]{
 if(!validBinding(binding,immuneId,casterId)||!isValidEffectDuration(duration)||duration.kind==='sustained'||duration.kind==='until-removed')throw Error('Invalid temporary immunity');
 if(duration.kind==='elapsed'&&(!Number.isFinite(clock?.nowSeconds)||clock!.nowSeconds!<0||duration.expiresAtSeconds<=clock!.nowSeconds!))throw Error('Elapsed immunity requires a current game clock and future expiry');
 if(duration.kind==='encounter'&&duration.encounterId!==clock?.encounterId)throw Error('Immunity encounter mismatch');
 if(hasTemporaryImmunity(effects,binding,immuneId,casterId,clock))return [...effects];
 return refreshScopedEffect(effects,identity(binding,immuneId,casterId),duration);
}
