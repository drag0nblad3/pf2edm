import type { CharacterSheet, ImportedFeat } from '../../../types/pf2e';
import { stackModifiers, type NumericModifier } from '../resolution/modifiers';
import { collectStampedFeatSources, featSelectionKey, type ReviewedFeatAcquisition } from './persistedFeatSources';
import { projectReviewedRoll, type ReviewedStandaloneRoot } from '../core/reviewedRollProjection';
import { reconcileOwnedStatistic, sourceOccurrenceId, type RuntimeContext } from '../core/runtimeOwnership';

/** Complete native builder land-speed decomposition from the actual
 * construction call. No persisted or imported sheet total is a baseline.
 * This observation covers the builder's ancestry base and reviewed native
 * Fleet/Nimble Elf increments, not later armor, conditions or movement effects. */
export interface NativeBuilderLandSpeedObservation {
 readonly characterId:string;
 readonly ancestry:string;
 readonly unmodified:number;
 readonly total:number;
 readonly candidates:readonly NumericModifier[];
 readonly fleetSelectionKeys:readonly string[];
}
export function nativeBuilderSpeedCandidates(characterId:string,feats:readonly ImportedFeat[]):NumericModifier[]{
 const candidates:NumericModifier[]=[];
 if(feats.some(f=>f.name.toLowerCase()==='fleet'))candidates.push({source:JSON.stringify([characterId,'builder:land-speed','fleet']),type:'untyped',value:5});
 if(feats.some(f=>f.name.toLowerCase()==='nimble elf'&&f.category==='Ancestry'&&!!f.slot))candidates.push({source:JSON.stringify([characterId,'builder:land-speed','nimble elf']),type:'untyped',value:5});
 else if(feats.some(f=>f.name.toLowerCase()==='nimble hooves'&&f.category==='Ancestry'&&!!f.slot))candidates.push({source:JSON.stringify([characterId,'builder:land-speed','nimble hooves']),type:'untyped',value:5});
 else if(feats.some(f=>f.name==='Swift'&&f.category==='Ancestry'&&!!f.slot&&f.publishedFeatSourceId==='feats:l0VBbymCVT1Qz9t9'))candidates.push({source:JSON.stringify([characterId,'builder:land-speed','swift']),type:'untyped',value:5});
 // Call of Elysium gives nothing on top of another ancestry feat's Speed.
 else if(feats.some(f=>f.name==='Call of Elysium'&&f.category==='Ancestry'&&!!f.slot&&f.publishedFeatSourceId==='feats:EVUNTiG34WnamSzF'))candidates.push({source:JSON.stringify([characterId,'builder:land-speed','call of elysium']),type:'untyped',value:5});
 return candidates;
}
export function nativeBuilderSpeedBonus(feats:readonly ImportedFeat[]):number{
 return stackModifiers(nativeBuilderSpeedCandidates('preview',feats)).total;
}
export function observeBuilderLandSpeed(characterId:string,ancestry:string,unmodified:number,
 feats:readonly ImportedFeat[],total:number):NativeBuilderLandSpeedObservation{
 const fleet=feats.filter(f=>f.name.toLowerCase()==='fleet');
 return {characterId,ancestry,unmodified,total,
   fleetSelectionKeys:fleet.map(featSelectionKey),
   candidates:nativeBuilderSpeedCandidates(characterId,feats)};
}
/** Non-activating single-source derived statistic replacement. Caller owns
 * the fresh complete native observation; reviewed roots and acquisitions
 * are independent inputs. Preserve the original total and all non-replaced
 * candidates. A name-only or imported sheet cannot authorize a replacement. */
export function planReviewedDerivedSpeed(sheet:CharacterSheet,observation:NativeBuilderLandSpeedObservation|undefined,
 approved:readonly ReviewedFeatAcquisition[],root:ReviewedStandaloneRoot){
 const fail=(reason:string)=>({ok:false as const,reason});
 if(!observation||sheet.source!=='builder'||sheet.id!==observation.characterId||
   sheet.ancestry!==observation.ancestry||sheet.speedFt!==observation.total||
   !Number.isSafeInteger(observation.unmodified)||observation.unmodified<0||
   !Number.isSafeInteger(observation.total)||observation.total<0)return fail('unknown-or-stale-native-baseline');
 // Verify the complete supported native candidate inventory, not just Fleet.
 const expected=nativeBuilderSpeedCandidates(sheet.id,sheet.feats);
 if(expected.length!==observation.candidates.length||expected.some((e,i)=>{
   const a=observation.candidates[i];return !a||e.source!==a.source||e.type!==a.type||e.value!==a.value||a.applicable===false;
 }))return fail('unsupported-native-inventory');
 const oldId=JSON.stringify([sheet.id,'builder:land-speed','fleet']);
 const old=observation.candidates.find(c=>c.source===oldId);
 if(!old||old.type!=='untyped'||
   old.value!==5||old.applicable===false||observation.fleetSelectionKeys.length!==1)return fail('unsupported-native-inventory');
 const native=reconcileOwnedStatistic({kind:'unmodified',total:observation.unmodified},observation.candidates,{candidates:[],issues:[]});
 if(!native.ok||native.total!==observation.total)return fail('native-baseline-parity');
 if(root.source.id!=='feats:Ux73dmoF8KnavyUD'||root.inventory.length!==1||root.rows.length!==1)return fail('unsupported-root');
 const row=root.rows[0],handoff=row.handoffs[0];
 if(row.disposition!=='disjoint'||row.handoffs.length!==1||!handoff||!('modifier'in handoff)||
   handoff.modifier.selector!=='land-speed'||handoff.modifier.type!=='untyped'||
   handoff.modifier.value!==old.value)return fail('unsupported-replacement-shape');
 const checked=collectStampedFeatSources(sheet,approved);
 if(checked.issues.length)return fail('invalid-acquisition');
 const matches=checked.sources.filter(s=>s.acquisition.documentId===root.source.id&&s.revision===root.revision&&s.fingerprint===root.fingerprint);
 if(matches.length!==1)return fail('missing-or-ambiguous-acquisition');
 const acquisition=matches[0];
 const feats=sheet.feats.filter(f=>f.sourceLink?.acquisitionId===acquisition.acquisition.instanceId);
 if(feats.length!==1||feats[0].name.toLowerCase()!=='fleet'||
   featSelectionKey(feats[0])!==observation.fleetSelectionKeys[0])return fail('native-selection-parity');
 const scope:RuntimeContext={
   context:{actorId:sheet.id,targetIds:[],source:root.source,actionId:'derived:land-speed',traits:{},options:[],facts:{},
     roll:{id:JSON.stringify([sheet.id,'derived:land-speed']),kind:'other',selector:'land-speed',subjectId:sheet.id}},
   selectors:['land-speed'],knownOptions:[],completeTraits:[]
 };
 const projection=projectReviewedRoll(scope,[acquisition],[root],[],[]).projection;
 if(projection.issues.length||projection.candidates.length!==1)return fail('unresolved-compiled-projection');
 const candidate=projection.candidates[0];
 if(candidate.source!==sourceOccurrenceId(handoff.occurrence,acquisition.acquisition)||candidate.source===oldId||
   candidate.value!==old.value||candidate.type!==old.type||candidate.applicable===false)return fail('native-candidate-parity');
 // Decompose only the known complete native builder result; never subtract
 // a named bonus from an arbitrary saved or imported Speed total.
 const retained=observation.candidates.filter(c=>c.source!==oldId);
 const result=reconcileOwnedStatistic({kind:'baked',total:observation.total,candidates:observation.candidates},retained,projection);
 if(!result.ok||result.unmodified!==observation.unmodified||result.total!==observation.total)return fail('replacement-total-parity');
 return {ok:true as const,total:result.total,unmodified:result.unmodified,replacedOccurrence:oldId,
   compiledOccurrence:candidate.source,trace:result.stacked.trace};
}
