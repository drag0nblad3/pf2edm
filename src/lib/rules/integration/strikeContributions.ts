import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import type {StrikeDamageOptions} from './strikeDamage';
import type {RuntimeContribution} from '../core/runtimeOwnership';
import type {RuntimeToggle} from '../core/runtimeRollOptions';
import {bindCombatRuntimeContext} from './combatRuntimeContext';
import {projectBeforeRollContributions} from '../core/beforeRollContributions';

const strikeSource={id:'basic:strike',kind:'basic' as const,name:'Strike'};
export type StrikeDamageContributions=Pick<StrikeDamageOptions,'diceOverrides'|'riderAlterations'>;
export function snapshotStrikeDamageContributions(input?:StrikeDamageContributions):StrikeDamageContributions|undefined{
 if(!input)return;
 return {diceOverrides:input.diceOverrides?.map(d=>({...d})),riderAlterations:input.riderAlterations?.map(d=>({...d}))};
}
/** Complete reviewed acquisition census, supplied by the trusted transaction owner. */
export interface StrikeBeforeRollInput {
 rows:readonly RuntimeContribution[];
 completeOutputs:readonly string[];
 toggles:readonly RuntimeToggle[];
}
export function projectStrikeBeforeRoll(state:readonly Combatant[],instance:ActionInstance,targetId:string,weaponId:string,geometry:Pick<StrikeGeometry,'turnOwnerId'|'round'>,input:StrikeBeforeRollInput){
 const bound=bindCombatRuntimeContext(state,{
  action:{actorId:instance.actorId,targetIds:[targetId],source:{...strikeSource,id:instance.actionId},actionId:instance.actionId,instance},
  roll:{id:instance.id+':attack:'+targetId,kind:'attack',selector:'attack',subjectId:instance.actorId,opposingId:targetId},
  weaponId,turn:{ownerId:geometry.turnOwnerId,round:geometry.round},
 });
 if(!bound.ok)throw Error('Cannot bind Strike before-roll context: '+bound.reason);
 const result=projectBeforeRollContributions(bound.scope,input.rows,input.completeOutputs,input.toggles);
 if(result.projection.issues.length)throw Error(result.projection.issues.map(i=>i.code+': '+i.message).join('; '));
 return result.projection.candidates;
}
