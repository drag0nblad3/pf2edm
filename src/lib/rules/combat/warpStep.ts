import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';

export const WARP_STEP='spells:sX2g6WFSQPNW9jzx';
/** The spell's status bonus to Speed, and the Strides it still owes its caster. */
export const WARPED_SPEED='Warp Step' as const;
export const WARPED_STRIDES='Warped Strides' as const;
type Mover=Partial<Pick<Combatant,'conditions'|'alternateSpeeds'>>;
export function warpStepGrant(casterId:string,speedFt:number):{speed:ConditionInstance;strides:ConditionInstance}{
 const clock={durationRounds:1,expiresOnId:casterId,expiresAt:'end' as const};
 return {speed:{name:WARPED_SPEED,value:speedFt,...clock},strides:{name:WARPED_STRIDES,value:2,...clock}};
}
/** Stride, or the matching move for a creature that has that Speed. */
export function isWarpedMove(actor:Mover,kind:string):boolean{
 if(!actor.conditions?.some(c=>c.name===WARPED_STRIDES&&(c.value??0)>0))return false;
 const mode=kind.startsWith('basic:')?kind.slice(6):kind,speeds=actor.alternateSpeeds as Record<string,number|undefined>|undefined;
 return mode==='stride'||['burrow','climb','fly','swim'].includes(mode)&&(speeds?.[mode]??0)>0;
}
export function spendWarpedStride<T extends Mover>(actor:T):T{
 return {...actor,conditions:actor.conditions?.flatMap(c=>c.name!==WARPED_STRIDES?[c]:(c.value??0)>1?[{...c,value:c.value!-1}]:[])};
}
/** The Strides are part of the casting: any other action gives them up. */
export function endWarpedStrides<T extends Mover>(actor:T):T{
 return actor.conditions?.some(c=>c.name===WARPED_STRIDES)?{...actor,conditions:actor.conditions.filter(c=>c.name!==WARPED_STRIDES)}:actor;
}
export function warpStepSpeed(conditions:readonly ConditionInstance[]|undefined):NumericModifier[]{
 return (conditions??[]).filter(c=>c.name===WARPED_SPEED).map(c=>({source:WARP_STEP,type:'status' as const,value:c.value??0}));
}
