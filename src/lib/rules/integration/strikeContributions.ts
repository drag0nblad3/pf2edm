import {tileKey} from '../combat/gridGeometry';
import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import type {StrikeDamageOptions} from './strikeDamage';
import type {RuntimeContribution} from '../core/runtimeOwnership';
import type {RuntimeToggle} from '../core/runtimeRollOptions';
import {bindCombatRuntimeContext} from './combatRuntimeContext';
import {projectBeforeRollContributions} from '../core/beforeRollContributions';

const strikeSource={id:'basic:strike',kind:'basic' as const,name:'Strike'};
export type StrikeDamageContributions=Pick<StrikeDamageOptions,'diceOverrides'|'riderAlterations'|'extraDice'|'statusDamageBonus'|'baseDamageAdjustment'|'extraSpellDamage'|'activatedDamage'|'damageModifiers'|'bonusPrecisionDice'>;
export function snapshotStrikeDamageContributions(input?:StrikeDamageContributions):StrikeDamageContributions|undefined{
 if(!input)return;
 for(const n of [input.extraDice,input.statusDamageBonus,input.bonusPrecisionDice])if(n!==undefined&&(!Number.isSafeInteger(n)||n<0||n>20))throw Error('Invalid activity damage contribution');
 if(input.baseDamageAdjustment!==undefined&&(!Number.isSafeInteger(input.baseDamageAdjustment)||Math.abs(input.baseDamageAdjustment)>20))throw Error('Invalid base damage adjustment');
 const extra=input.extraSpellDamage;
 if(extra&&(typeof extra.formula!=='string'||!/^\d{1,2}d(4|6|8|10|12)$/.test(extra.formula)||typeof extra.type!=='string'||extra.persistent!==undefined&&(typeof extra.persistent.formula!=='string'||!/^\d{1,2}d(4|6|8|10|12)$/.test(extra.persistent.formula)||typeof extra.persistent.type!=='string')))throw Error('Invalid activity spell damage contribution');
 return {...(input.bonusPrecisionDice?{bonusPrecisionDice:input.bonusPrecisionDice}:{}),...(extra?{extraSpellDamage:{formula:extra.formula,type:extra.type,...(extra.persistent?{persistent:{...extra.persistent}}:{}),...(extra.label?{label:extra.label}:{})}}:{}),...(input.baseDamageAdjustment===undefined?{}:{baseDamageAdjustment:input.baseDamageAdjustment}),diceOverrides:input.diceOverrides?.map(d=>({...d})),riderAlterations:input.riderAlterations?.map(d=>({...d})),...(input.extraDice===undefined?{}:{extraDice:input.extraDice}),...(input.statusDamageBonus===undefined?{}:{statusDamageBonus:input.statusDamageBonus}),...(input.damageModifiers?.length?{damageModifiers:input.damageModifiers.map(m=>({...m}))}:{})};
}
/** Complete reviewed acquisition census, supplied by the trusted transaction owner. */
export interface StrikeBeforeRollInput {
 rows:readonly RuntimeContribution[];
 completeOutputs:readonly string[];
 toggles:readonly RuntimeToggle[];
}
export function projectStrikeBeforeRoll(state:readonly Combatant[],instance:ActionInstance,targetId:string,weaponId:string,geometry:Pick<StrikeGeometry,'turnOwnerId'|'round'>&Partial<Pick<StrikeGeometry,'tileMap'>>,input:StrikeBeforeRollInput,
 defense?:{flanked:boolean;isOffGuard:boolean;coverBonus:number}){
 const actor=state.find(c=>c.id===instance.actorId);
 const terrain=actor&&geometry.tileMap?.get(tileKey(actor.x,actor.y))?.terrain?.replaceAll('_','-');
 const bound=bindCombatRuntimeContext(state,{
  action:{actorId:instance.actorId,targetIds:[targetId],source:{...strikeSource,id:instance.actionId},actionId:instance.actionId,instance},
  roll:{id:instance.id+':attack:'+targetId,kind:'attack',selector:'attack',subjectId:instance.actorId,opposingId:targetId},
  geometry:{terrain,flanking:defense?.flanked,coverBonus:defense?.coverBonus,targetOffGuard:defense?.isOffGuard},
  weaponId,turn:{ownerId:geometry.turnOwnerId,round:geometry.round},
 });
 if(!bound.ok)throw Error('Cannot bind Strike before-roll context: '+bound.reason);
 const result=projectBeforeRollContributions(bound.scope,input.rows,input.completeOutputs,input.toggles);
 if(result.projection.issues.length)throw Error(result.projection.issues.map(i=>i.code+': '+i.message).join('; '));
 return result.projection.candidates;
}
