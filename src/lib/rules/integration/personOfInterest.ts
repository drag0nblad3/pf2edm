import type {Combatant,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {cannotAct} from '../combat/conditionState';
import {checkCreatureLine} from '../combat/visibility';
import {conditionTransition} from './conditionTransitionDefinitions';
import {investigationCheckModifier} from './investigatorLead';

/** Person of Interest (PC1 investigator L2, 1 action, once per 10 minutes):
 * choose a creature you can see that isn't tied to your current
 * investigations; for 1 minute you can Devise a Stratagem against it as a
 * free action. The mark is a 1-minute condition on the chosen creature
 * sourced to the investigator; one mark per investigator at a time stands in
 * for the 10-minute frequency within an encounter. */
export const PERSON_OF_INTEREST='feat:person-of-interest';
export const PERSON_OF_INTEREST_MARK='Person of Interest' as const;
const source={id:'feats:csPhQeHWbUXL64p9',kind:'feat' as const,name:'Person of Interest'};
export const personOfInterestDefinition:ActionDefinition={id:PERSON_OF_INTEREST,source,automation:'automated',traits:{action:[{id:'investigator'}]},
 costs:[{id:PERSON_OF_INTEREST+':action',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},
 effects:[conditionTransition(PERSON_OF_INTEREST+':mark',{operation:'grant-target',name:PERSON_OF_INTEREST_MARK,rounds:10,recipient:'selected',sourceTag:'origin',exclusive:'replace',value:1})]};
export function personOfInterestRequest(id:string,actorId:string,targetId:string):ActionRequest{
 return {id,actorId,actionId:PERSON_OF_INTEREST,targetIds:[targetId]};
}
export function personOfInterestReady(state:readonly Combatant[],actor:Combatant|undefined,target:Combatant|undefined,tiles?:Map<string,GridTile>){
 return !!actor&&!!target&&actor.id!==target.id&&!target.defeated&&actor.side==='pc'&&!actor.masterCombatantId&&!cannotAct(actor)&&
  acquiredClassFeat(actor,'investigator','person of interest',2)&&investigationCheckModifier(actor,target.id)===0&&
  (!tiles||!checkCreatureLine(actor,target,tiles).blocked)&&
  !state.some(c=>c.conditions.some(k=>k.name===PERSON_OF_INTEREST_MARK&&k.sourceId===actor.id));
}
/** Devise a Stratagem is free against your marked person of interest. */
export function personOfInterestMarked(actor:Pick<Combatant,'id'>,target:Pick<Combatant,'conditions'>){
 return target.conditions.some(k=>k.name===PERSON_OF_INTEREST_MARK&&k.sourceId===actor.id);
}
