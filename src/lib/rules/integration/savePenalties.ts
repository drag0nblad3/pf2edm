import type {Combatant} from '../../../types/pf2e';
import type {Json,RuleSource} from '../core/contracts';
import type {SavePenalty} from '../imports/compiledSpellAreas';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';
import {savePenaltySteps} from '../core/savePenaltySteps.mjs';
import {applyLiveCompiledEffect} from './liveCompiledEffects';
import {timedModifierDefinition} from './nativePrimitiveTimedModifier';
import {timedDefenseDefinition} from './nativePrimitiveTimedDefense';

/** The same penalties as the log names them. */
export const savePenaltyNames=(penalties:readonly SavePenalty[],level?:number):string[]=>(savePenaltySteps(penalties,level) as {input:{defenses?:{damageType:string;value:number}[];value?:number;selector?:string|string[]}}[]).map(({input:i})=>
 i.defenses?'weakness '+i.defenses[0].value+' to '+i.defenses[0].damageType:i.value+' to '+[i.selector].flat().join(', '));
/** Penalties and weaknesses of a save asked outside a cast, such as by an area
 * that stays. The steps are the ones a cast runs, so both read the same. */
export function applySavePenalties(state:readonly Combatant[],penalties:readonly SavePenalty[],source:RuleSource,application:{id:string;originId:string;recipientId:string;encounterId:string;turnOwnerId:string;nowSeconds?:number}):Combatant[]{
 const level=state.find(c=>c.id===application.originId)?.level,plan=compilePrimitiveSteps(savePenaltySteps(penalties,level),{namespace:source.id});
 if(plan.issues.length)throw Error('Unsupported penalty of '+source.name);
 return plan.operations.reduce<Combatant[]>((now,op)=>{
  if(now.find(c=>c.id===application.recipientId)?.defeated)return now;
  const effect={id:op.id,type:op.type,data:op.data as Readonly<Record<string,Json>>},definition=op.type==='modifier.timed'?timedModifierDefinition(source,effect):timedDefenseDefinition(source,effect);
  if(!definition)throw Error('Unsupported penalty of '+source.name);
  return applyLiveCompiledEffect(now,definition,{...application,id:JSON.stringify([application.id,op.id,application.recipientId]),independentPenalty:true,allowDefeatedOrigin:true,offTurn:true});
 },[...state]);
}
