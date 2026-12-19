import type {EffectDefinition} from '../core/contracts';

export const MANIPULATE_SEQUENCE='activity.manipulate-sequence';
export type Step='cast-heal'|'interact'|'draw-carried-consumable'|'consume-carried-consumable'|'pickup-loose-consumable'|'consume-loose-consumable'|'recover-penalty'|'repair-item'|'battle-medicine'|'treat-condition'|'first-aid'|'treat-poison'|'resuscitate';
export const supported=new Set<Step>(['cast-heal','interact','draw-carried-consumable','consume-carried-consumable','pickup-loose-consumable','consume-loose-consumable','recover-penalty','repair-item','battle-medicine','treat-condition','first-aid','treat-poison','resuscitate']);
/** A pre-effect sequence for activities whose intermediate interactions
 * have no independently modelled persistent mutation. The subsequent
 * registered effects own the actual resource expenditure and outcome.
 * Do not use for activities that must commit a separate equipment move. */
export function manipulateSequenceEffect(id:string,steps:readonly Step[]):EffectDefinition{
 if(!id||!steps.length||steps.length>3||steps.some(s=>!supported.has(s)))throw Error('Unsupported Manipulate sequence');
 return {id,type:MANIPULATE_SEQUENCE,data:{steps:[...steps]}};
}

/** Authored mundane consumable: transfer the selected copy then remove it.
 * The parent definition composes any actual benefit after this sequence. */
export function looseConsumableSequenceEffect(id:string,tag:string):EffectDefinition{
 return {...manipulateSequenceEffect(id,['pickup-loose-consumable','consume-loose-consumable']),data:{steps:['pickup-loose-consumable','consume-loose-consumable'],consumableTag:tag}};
}
