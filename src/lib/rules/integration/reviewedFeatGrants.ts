import type { ImportedFeat } from '../../../types/pf2e';
import { collectStampedFeatSources, type ReviewedFeatAcquisition } from './persistedFeatSources';
import { collectReviewedChoices, type ReviewedChoiceDecision } from './reviewedChoiceSelections';
import { projectReviewedGrantInventory, type ReviewedGrantDocument, type ReviewedGrantInventory } from '../core/reviewedGrantInventory';
import type { RuntimeContext } from '../core/runtimeOwnership';

/** One read-only acquisition adapter for the actual completed sheet or
 * combatant feat snapshot. A missing or stale choice blocks all dependent
 * grants; never infer a grant from a saved document ID or display name. */
export function collectReviewedFeatGrants(owner:{id:string;sourceCharacterId?:string;level:number;feats?:readonly ImportedFeat[]},
 approved:readonly ReviewedFeatAcquisition[],decisions:readonly ReviewedChoiceDecision[],
 catalog:readonly ReviewedGrantDocument[],scope?:RuntimeContext):ReviewedGrantInventory{
 const stamped=collectStampedFeatSources(owner,approved);
 if(stamped.issues.length)return {grants:[],issues:stamped.issues};
 const selected=collectReviewedChoices(owner,approved,decisions);
 if(selected.issues.length)return {grants:[],issues:selected.issues};
 return projectReviewedGrantInventory(owner.id,owner.level,stamped.sources,selected.choices,catalog,scope);
}
