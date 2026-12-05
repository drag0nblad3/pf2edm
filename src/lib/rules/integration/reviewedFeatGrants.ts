import type { CharacterSheet, ImportedFeat, WeaponAttack } from '../../../types/pf2e';
import { applyReviewedFeatAcquisitions, collectStampedFeatSources, type ReviewedFeatAcquisition } from './persistedFeatSources';
import { applyReviewedChoices, collectReviewedChoices, type ReviewedChoiceDecision, type AcquiredChoice } from './reviewedChoiceSelections';
import { projectReviewedGrantInventory, type ReviewedGrantDocument, type ReviewedGrantInventory } from '../core/reviewedGrantInventory';
import type { RuleIssue } from '../core/contracts';
import type { RuntimeContext } from '../core/runtimeOwnership';
import type { StampedRuntimeSource } from '../core/reviewedRollProjection';
import { applyReviewedIntrinsicChoices, collectReviewedIntrinsicChoices, collectReviewedIntrinsicGrantSources, type ReviewedIntrinsicChoiceDecision, type ReviewedIntrinsicAcquisition, type IntrinsicGrantOwner } from './reviewedIntrinsicGrants';
import { resolveReviewedFeatCatalogChoice } from './reviewedCatalogChoices';
import { resolveReviewedOwnedWeaponChoice } from './reviewedOwnedWeaponChoices';
import { projectReviewedSuppression, type ReviewedSuppressionRoot } from '../core/reviewedSuppression';

/** One read-only acquisition adapter for the actual completed sheet or
 * combatant feat snapshot. A missing or stale choice blocks all dependent
 * grants; never infer a grant from a saved document ID or display name. */
type GrantOwner=IntrinsicGrantOwner&{feats?:readonly ImportedFeat[];weapons?:readonly WeaponAttack[]};
function collectWithIntrinsic(owner:GrantOwner,
 approved:readonly ReviewedFeatAcquisition[],decisions:readonly ReviewedChoiceDecision[],
 catalog:readonly ReviewedGrantDocument[],scope:RuntimeContext|undefined,intrinsic:readonly StampedRuntimeSource[],intrinsicChoices:readonly AcquiredChoice[]=[],suppressionCatalog?:readonly ReviewedSuppressionRoot[]):ReviewedGrantInventory{
 const stamped=collectStampedFeatSources(owner,approved);
 if(stamped.issues.length)return {grants:[],issues:stamped.issues};
 const selected=collectReviewedChoices(owner,approved,decisions);
 if(selected.issues.length)return {grants:[],issues:selected.issues};
 const roots=[...stamped.sources,...intrinsic];
 const inventory=projectReviewedGrantInventory(owner.id,owner.level,roots,[...selected.choices,...intrinsicChoices],catalog,scope,(filter,level,revision,id)=>filter?.kind==='owned-weapon-cohort'?
  resolveReviewedOwnedWeaponChoice(owner,filter,revision,id):resolveReviewedFeatCatalogChoice(filter,level,revision,id));
 if(suppressionCatalog===undefined||inventory.issues.length)return inventory;
 const suppressed=projectReviewedSuppression(owner.id,roots,suppressionCatalog,inventory);
 return suppressed.inventory??{grants:[],issues:suppressed.issues};
}

export function collectReviewedFeatGrants(owner:GrantOwner,
 approved:readonly ReviewedFeatAcquisition[],decisions:readonly ReviewedChoiceDecision[],
 catalog:readonly ReviewedGrantDocument[],scope?:RuntimeContext,suppressionCatalog?:readonly ReviewedSuppressionRoot[]):ReviewedGrantInventory{
 return collectWithIntrinsic(owner,approved,decisions,catalog,scope,[],[],suppressionCatalog);
}
/** Combine trusted fixed intrinsic roots with exact persisted feat roots
 * through the same graph and shared-target inventory. This is still a
 * reviewed projection, not a second native class/ancestry progression
 * implementation. Consumers must reconcile existing native mechanics. */
export function collectReviewedCharacterGrants(sheet:CharacterSheet,owner:GrantOwner,
 approved:readonly ReviewedFeatAcquisition[],decisions:readonly ReviewedChoiceDecision[],
 intrinsicApprovals:readonly ReviewedIntrinsicAcquisition[],catalog:readonly ReviewedGrantDocument[],
 scope?:RuntimeContext,intrinsicDecisions:readonly ReviewedIntrinsicChoiceDecision[]=[],suppressionCatalog?:readonly ReviewedSuppressionRoot[]):ReviewedGrantInventory{
 const intrinsic=collectReviewedIntrinsicGrantSources(sheet,owner,intrinsicApprovals);
 if(intrinsic.issues.length)return {grants:[],issues:intrinsic.issues};
 const selected=collectReviewedIntrinsicChoices(sheet,owner,intrinsicApprovals,intrinsicDecisions);
 if(selected.issues.length)return {grants:[],issues:selected.issues};
 return collectWithIntrinsic(owner,approved,decisions,catalog,scope,intrinsic.sources,selected.choices,suppressionCatalog);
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
 catalog:readonly ReviewedGrantDocument[],scope?:RuntimeContext,suppressionCatalog?:readonly ReviewedSuppressionRoot[]):ReviewedFeatGrantTransaction{
 const acquired=applyReviewedFeatAcquisitions(sheet,approved);
 if(!acquired.ok)return {ok:false,issues:acquired.issues};
 const selected=applyReviewedChoices(acquired.sheet,approved,decisions);
 if(!selected.ok)return {ok:false,issues:selected.issues};
 const candidate={...acquired.sheet,feats:selected.feats};
 const inventory=collectReviewedFeatGrants(candidate,approved,decisions,catalog,scope,suppressionCatalog);
 return inventory.issues.length?{ok:false,issues:inventory.issues}:{ok:true,sheet:candidate,inventory};
}

/** One transaction for native feat and fixed intrinsic selections. Both
 * sets of independently reviewed decisions must settle against the complete
 * graph before a candidate sheet is returned. No partial hint publication. */
export function applyReviewedCharacterGrantAcquisitions(sheet:CharacterSheet,
 approved:readonly ReviewedFeatAcquisition[],decisions:readonly ReviewedChoiceDecision[],
 intrinsicApprovals:readonly ReviewedIntrinsicAcquisition[],intrinsicDecisions:readonly ReviewedIntrinsicChoiceDecision[],
 catalog:readonly ReviewedGrantDocument[],scope?:RuntimeContext,suppressionCatalog?:readonly ReviewedSuppressionRoot[]):ReviewedFeatGrantTransaction{
 const acquired=applyReviewedFeatAcquisitions(sheet,approved);
 if(!acquired.ok)return {ok:false,issues:acquired.issues};
 const selected=applyReviewedChoices(acquired.sheet,approved,decisions);
 if(!selected.ok)return {ok:false,issues:selected.issues};
 const fixed=applyReviewedIntrinsicChoices({...acquired.sheet,feats:selected.feats},intrinsicApprovals,intrinsicDecisions);
 if(!fixed.ok)return {ok:false,issues:fixed.issues};
 const inventory=collectReviewedCharacterGrants(fixed.sheet,fixed.sheet,approved,decisions,intrinsicApprovals,catalog,scope,intrinsicDecisions,suppressionCatalog);
 return inventory.issues.length?{ok:false,issues:inventory.issues}:{ok:true,sheet:fixed.sheet,inventory};
}
