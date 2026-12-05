import type { CharacterSheet, ImportedFeat } from '../../../types/pf2e';
import { applyReviewedFeatAcquisitions, collectStampedFeatSources, type ReviewedFeatAcquisition } from './persistedFeatSources';
import { applyReviewedChoices, collectReviewedChoices, type ReviewedChoiceDecision } from './reviewedChoiceSelections';
import { projectReviewedGrantInventory, type ReviewedGrantDocument, type ReviewedGrantInventory } from '../core/reviewedGrantInventory';
import type { RuleIssue } from '../core/contracts';
import type { RuntimeContext } from '../core/runtimeOwnership';
import { resolveReviewedFeatCatalogChoice } from './reviewedCatalogChoices';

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
 return projectReviewedGrantInventory(owner.id,owner.level,stamped.sources,selected.choices,catalog,scope,resolveReviewedFeatCatalogChoice);
}

export type ReviewedFeatGrantTransaction =
 | {readonly ok:true;readonly sheet:CharacterSheet;readonly inventory:ReviewedGrantInventory}
 | {readonly ok:false;readonly issues:readonly RuleIssue[]};

/** Atomic reviewed acquisition of an already materialized native builder or
 * import sheet. The caller supplies independent, current acquisition and
 * choice evidence plus the pinned reviewed catalog, not save-derived trust.
 * Only commit the returned sheet on success. A missing required selection,
 * stale source, invalid alternative, cycle, or unresolved grant aborts the
 * whole transaction; the original sheet remains untouched.
 *
 * This does not award feats outside legal native slots, materialize granted
 * items, or apply derived statistics/resources. Consumers must reconcile the
 * returned inventory through their existing ownership paths before activation.
 */
export function applyReviewedFeatGrantAcquisitions(sheet:CharacterSheet,
 approved:readonly ReviewedFeatAcquisition[],decisions:readonly ReviewedChoiceDecision[],
 catalog:readonly ReviewedGrantDocument[],scope?:RuntimeContext):ReviewedFeatGrantTransaction{
 const acquired=applyReviewedFeatAcquisitions(sheet,approved);
 if(!acquired.ok)return {ok:false,issues:acquired.issues};
 const selected=applyReviewedChoices(acquired.sheet,approved,decisions);
 if(!selected.ok)return {ok:false,issues:selected.issues};
 const candidate={...acquired.sheet,feats:selected.feats};
 const inventory=collectReviewedFeatGrants(candidate,approved,decisions,catalog,scope);
 return inventory.issues.length?{ok:false,issues:inventory.issues}:{ok:true,sheet:candidate,inventory};
}
