import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type {ReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import type {DegreeAdjustment} from '../resolution/checks';

type Owner=Partial<Pick<Combatant,'side'|'className'|'level'|'masterCombatantId'>>&{feats?:readonly ImportedFeat[]};
const investigator=(source:string,name:string,level:number):ReviewedClassFeat=>({source,name,level,className:'investigator'});
export const investigationFeatBindings={
 underworld:investigator('feats:pgIrr8xrlCXbRAeo','Underworld Investigator',1),
 redHerrings:investigator('feats:wNr02jsG5nRF23YO','Eliminate Red Herrings',1),
 readiness:investigator('feats:5cYFHKQK6OZCwavI',"Detective's Readiness",4),
};
export function ownsInvestigationFeat(owner:Owner,key:keyof typeof investigationFeatBindings){
 return ownsReviewedClassFeat(owner,investigationFeatBindings[key],true);
}
/** A relevant active case is established by the executing check, not by feat ownership. */
export function investigationRecallDegreeAdjustments(owner:Owner,activeCase:boolean):DegreeAdjustment[]{
 return activeCase&&ownsInvestigationFeat(owner,'redHerrings')?[{source:investigationFeatBindings.redHerrings.source,from:'criticalFailure',to:'failure'}]:[];
}
