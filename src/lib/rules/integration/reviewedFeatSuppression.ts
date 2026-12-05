import type {ImportedFeat} from '../../../types/pf2e';
import {collectStampedFeatSources,type ReviewedFeatAcquisition} from './persistedFeatSources';
import {projectReviewedSuppression,type ReviewedSuppressionRoot,type SuppressionProjection} from '../core/reviewedSuppression';

/** Source inventory only. Native action availability, granted children and
 * existing baked statistics are not modified by this reviewed projection. */
export function collectReviewedFeatSuppression(owner:{id:string;sourceCharacterId?:string;feats?:readonly ImportedFeat[]},
 approved:readonly ReviewedFeatAcquisition[],catalog:readonly ReviewedSuppressionRoot[]):SuppressionProjection{
 const inventory=collectStampedFeatSources(owner,approved);
 if(inventory.issues.length)return {sources:[],suppressed:[],issues:inventory.issues};
 return projectReviewedSuppression(owner.id,inventory.sources,catalog);
}
