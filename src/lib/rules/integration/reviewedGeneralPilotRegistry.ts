import type { ReviewedStandaloneRoot, NativeReviewHandoff } from '../core/reviewedRollProjection';
import type { ReviewedFeatSource } from './persistedFeatSources';

/**
 * Explicitly pinned pilot review material. CI regenerates the offline packet
 * from the licensed archive and compares every handoff/occurrence and source
 * fingerprint. These entries are a coordinator review candidate, NOT a live
 * acquisition registry: no sourceLink, owner, approval or save is accepted as
 * authority here. A changed compiler/source requires a new review.
 */
export const GENERAL_PILOT_REVISION='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
export const GENERAL_PILOT_SOURCES=[
 {documentId:'feats:2kwXTUjYYhoAGySr',revision:GENERAL_PILOT_REVISION,fingerprint:'7fe5be6594871b67078974141100367ff6880b9e27a91986f456ea348012eecb',compactFingerprint:'a69a485fc4c3a449075a1caa3e9eef05697bbe296360fb9fde1507b970939e85'},
 {documentId:'feats:jM72TjJ965jocBV8',revision:GENERAL_PILOT_REVISION,fingerprint:'e1a798966e40f215c5cfaa6b7afd310ef6cd906c41402741ffc3946ef67f8ec7',compactFingerprint:'d787daa33a8b7bf822967674bef6e7010e6daba8f5e998d971a40fdada7381ef'}
] as const satisfies readonly (ReviewedFeatSource & {readonly compactFingerprint:string})[];
const source={id:GENERAL_PILOT_SOURCES[0].documentId,kind:'feat',name:'Incredible Initiative',edition:'remaster',origin:'foundryvtt/pf2e@'+GENERAL_PILOT_REVISION+':feats/general/level-1/incredible-initiative.json'} as const;
const occurrence={id:source.id+'/rule:0',rawFingerprint:'beae53f471494ba221fe901781dc93e762df9b49f43f6a2995ba2ef9503f89a5'};
const handoff:NativeReviewHandoff={
 status:'native-shape-review',
 occurrence:{source,revision:GENERAL_PILOT_REVISION,path:'system.rules.0'},
 modifier:{id:occurrence.id,source,selector:'initiative',type:'circumstance',value:2,predicate:{all:[]}},
 reviewRequired:['scope','ownership','base-stat-provenance','native-stacking','source-prose']
};
/** Scoped candidate replacement; Shield Block is deliberately not included
 * as a modifier root. No automatic activation or whole-entry certification. */
export const INITIATIVE_PILOT_ROOT:ReviewedStandaloneRoot={
 source,revision:GENERAL_PILOT_REVISION,fingerprint:GENERAL_PILOT_SOURCES[0].fingerprint,
 reviewId:'coordinator:initiative-pilot-v1',
 inventory:[occurrence],
 rows:[{...occurrence,disposition:'disjoint',
   evidence:'Scoped exclusive settlement reviewed in #135; verify acquisition and original native candidate before selecting replacement.',
   handoffs:[handoff]}]
};

/** Exact Fleet printing independently reproduced by the archive regression.
 * Separate from the original two-source packet; no automatic activation. */
export const FLEET_PILOT_SOURCE={documentId:'feats:Ux73dmoF8KnavyUD',revision:GENERAL_PILOT_REVISION,
 fingerprint:'980687894f2fbb593ae8cb50a25740fda303a901636bed9247d9278b863ae9d0',
 compactFingerprint:'76028d491ad0341058c7bb0668b9ffeb4b5bcaecde2bb5873059aeedf3c21e6e'} as const;
const fleetSource={id:FLEET_PILOT_SOURCE.documentId,kind:'feat',name:'Fleet',edition:'remaster',
 origin:'foundryvtt/pf2e@'+GENERAL_PILOT_REVISION+':feats/general/level-1/fleet.json'} as const;
const fleetOccurrence={id:fleetSource.id+'/rule:0',rawFingerprint:'946c827f541bd3f58f734d17612e69e8dd431e37c3badf4e7d39d932c71d9428'};
const fleetHandoff:NativeReviewHandoff={status:'native-shape-review',occurrence:{source:fleetSource,revision:GENERAL_PILOT_REVISION,path:'system.rules.0'},
 modifier:{id:fleetOccurrence.id,source:fleetSource,selector:'land-speed',type:'untyped',value:5,predicate:{all:[]}},
 reviewRequired:['scope','ownership','base-stat-provenance','native-stacking','source-prose']};
export const FLEET_PILOT_ROOT:ReviewedStandaloneRoot={source:fleetSource,revision:GENERAL_PILOT_REVISION,fingerprint:FLEET_PILOT_SOURCE.fingerprint,
 reviewId:'coordinator:fleet-speed-shadow-v1',inventory:[fleetOccurrence],rows:[{...fleetOccurrence,disposition:'disjoint',
 evidence:'Exact source and native builder increment replay; shadow-only exclusive replacement.',handoffs:[fleetHandoff]}]};
export const REVIEWED_GENERAL_PILOT_SOURCES=[...GENERAL_PILOT_SOURCES,FLEET_PILOT_SOURCE] as const;
