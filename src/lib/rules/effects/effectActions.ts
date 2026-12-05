import {isValidEffectDuration,renewSustainedDuration,renewTurnSustainClock,type TimedEffect} from './durations';

/** Trusted definition/ownership adapter, never a player-supplied assertion.
 * The effect ID identifies one application, not the spell or item name.
 * A caller must establish active ownership, action costs, legality and any
 * special Sustain limits before invoking this pure settlement operation. */
export interface EffectActionBinding {
 effectId:string;
 ownerId:string;
 specialSustain?:boolean;
 dismissActors?:readonly string[];
}
export interface EffectActionRequest {
 effectId:string;
 actorId:string;
 action:'sustain'|'dismiss';
 outcome:'completed'|'disrupted';
 nowSeconds?:number;
 duringOwnerTurn:boolean;
}
export type EffectActionResult<T extends TimedEffect> =
 | {ok:false;reason:'invalid-request'|'missing-effect'|'ambiguous-effect'|'invalid-duration'|'expired'|'not-authorized';active:readonly T[]}
 | {ok:true;active:readonly T[];removed:readonly T[];specialSustain:boolean};

/** Settles exactly one effect after the action gateway, without paying actions,
 * rolling dice or applying special benefits twice. A rejected action never
 * mutates the snapshot; a disrupted Sustain ends the selected effect.
 * Dismiss is supported only for explicitly authorized actors. */
export function settleEffectAction<T extends TimedEffect>(effects:readonly T[],request:EffectActionRequest,binding:EffectActionBinding):EffectActionResult<T>{
 const reject=(reason:Extract<EffectActionResult<T>,{ok:false}>['reason']):EffectActionResult<T>=>({ok:false,reason,active:effects});
 if(!request.effectId||!request.actorId||request.effectId!==binding.effectId||!binding.ownerId||
   (request.nowSeconds!==undefined&&(!Number.isFinite(request.nowSeconds)||request.nowSeconds<0))||typeof request.duringOwnerTurn!=='boolean'||
   !['sustain','dismiss'].includes(request.action)||!['completed','disrupted'].includes(request.outcome))return reject('invalid-request');
 const matches=effects.filter(e=>e.id===request.effectId);
 if(!matches.length)return reject('missing-effect');
 if(matches.length!==1)return reject('ambiguous-effect');
 const effect=matches[0],duration=effect.duration;
 if(!isValidEffectDuration(duration))return reject('invalid-duration');
 if(duration.kind==='sustained'||duration.kind==='elapsed'){
   if(request.nowSeconds===undefined)return reject('invalid-request');
   if(request.nowSeconds>=duration.expiresAtSeconds)return reject('expired');
 }
 const remove=():EffectActionResult<T>=>({ok:true,active:effects.filter(e=>e.id!==effect.id),removed:[effect],specialSustain:false});
 if(request.action==='dismiss'){
   if(!binding.dismissActors?.includes(request.actorId))return reject('not-authorized');
   return request.outcome==='completed'?remove():{ok:true,active:effects,removed:[],specialSustain:false};
 }
 if(request.actorId!==binding.ownerId||!request.duringOwnerTurn||
   (duration.kind==='sustained'&&duration.actorId!==request.actorId)||
   (duration.kind==='sustained-turn'&&duration.ownerId!==request.actorId)||
   (duration.kind!=='sustained'&&duration.kind!=='sustained-turn'&&binding.specialSustain!==true))return reject('not-authorized');
 if(request.outcome==='disrupted')return remove();
 if(duration.kind!=='sustained'&&duration.kind!=='sustained-turn')return {ok:true,active:effects,removed:[],specialSustain:true};
 const turn=duration.kind==='sustained-turn'?renewTurnSustainClock(duration,request.actorId):null;
 const renewed=duration.kind==='sustained-turn'?(turn?turn===duration?duration:{...turn,kind:'sustained-turn' as const}:null):renewSustainedDuration(duration,request.actorId,request.nowSeconds!,request.duringOwnerTurn);
 if(!renewed)return reject('not-authorized');
 return {ok:true,active:renewed===duration?effects:effects.map(e=>e.id===effect.id?{...e,duration:renewed}:e),removed:[],specialSustain:binding.specialSustain===true};
}
