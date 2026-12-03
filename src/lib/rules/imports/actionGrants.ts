import { expandGrantGraph, type GrantSource } from './grantGraph';
import {resolveAcquiredFeatGrants} from './foundryFeatGrants';
import type {FoundryRiderMode} from './foundryPilotMode';
import classCatalog from '../../../data/compendium/runtime-class-grants.json';
import type { Combatant, ImportedFeat } from '../../../types/pf2e';
import type { RuleSource } from '../core/contracts';
import catalog from '../../../data/compendium/runtime-feat-rules.json';

/** Authored bindings connect an acquired feat to an already implemented
 * action. A raw Foundry GrantItem UUID is NOT equivalent to an executable
 * command; it needs a verified target, lifecycle and handler binding. */
const bindings=[
 {id:'activity:sudden-charge',names:['Sudden Charge']},
 {id:'activity:quick-draw',names:['Quick Draw']},
 {id:'activity:running-reload',names:['Running Reload']},
 {id:'activity:double-slice',names:['Double Slice']},
 {id:'activity:flurry-of-blows',names:['Flurry of Blows']},
 {id:'activity:hunted-shot',names:['Hunted Shot']},
 {id:'activity:twin-takedown',names:['Twin Takedown']},
 {id:'reaction:reactive-strike',names:['Reactive Strike','Attack of Opportunity'],flag:'hasReactiveStrike'},
 {id:'reaction:nimble-dodge',names:['Nimble Dodge'],flag:'hasNimbleDodge'},
 {id:'reaction:shield-block',names:['Shield Block'],flag:'hasShieldBlock'},
 {id:'reaction:reactive-shield',names:['Reactive Shield']},
] as const;
export type GrantedActionId=typeof bindings[number]['id'];
type GrantOwner=Pick<Combatant,'id'|'feats'|'hasReactiveStrike'|'hasNimbleDodge'|'hasShieldBlock'>&Partial<Pick<Combatant,'side'|'className'|'level'>>;
export type ActionGrant={actionId:GrantedActionId;ownerId:string;source:RuleSource;occurrenceId:string;provenance:'acquired-feat'|'legacy-capability'|'class-progression'|'inherited-feat';grantParentIds?:readonly string[];grantRuleId?:string;grantRuleIds?:readonly string[]};
const classTargets:Partial<Record<GrantedActionId,string>>={
 'activity:flurry-of-blows':'class-features:NLHHHiAcdnZ5ohc2',
 'reaction:shield-block':'feats:jM72TjJ965jocBV8',
 'reaction:reactive-strike':'actions:KAVf7AmRnbCAHrkT',
};
// A source action is represented by a basic executable action, not a new
// SourceKind in the engine-neutral contract.
const classNodes:GrantSource[]=classCatalog.nodes.map(n=>({...n,kind:n.kind as GrantSource['kind'],source:{...n.source,kind:n.kind==='action'?'basic':n.kind as 'class'|'feat',edition:n.source.edition as 'remaster'|'legacy'}}));
export function inheritedClassGrants(actor:GrantOwner){
 const root=actor.side==='pc'&&actor.className&&classNodes.find(n=>n.kind==='class'&&canonical(n.name)===canonical(actor.className!));
 return expandGrantGraph(actor.id,root&&typeof actor.level==='number'?[{sourceId:root.id,level:actor.level}]:[],classNodes);
}
const canonical=(name:string)=>name.trim().toLowerCase().replace(/\s+/g,' ');
export function collectActionGrants(actor:GrantOwner,foundryMode?:FoundryRiderMode):ActionGrant[]{
 const grants:ActionGrant[]=[];
 const expanded=inheritedClassGrants(actor).grants;
 const acquired=resolveAcquiredFeatGrants(actor,foundryMode).grants;
 for(const binding of bindings){
   const feat=actor.feats?.find(f=>binding.names.some(n=>canonical(n)===canonical(f.name)));
   const flag='flag' in binding&&actor[binding.flag]===true;
   const inherited=expanded.find(g=>g.sourceId===classTargets[binding.id]);
   if(!feat&&!flag&&!inherited){
     const grant=acquired.find(g=>g.actionId===binding.id);
     if(grant)grants.push({actionId:binding.id,ownerId:actor.id,source:grant.source,occurrenceId:grant.occurrenceId,provenance:'inherited-feat',grantParentIds:grant.parentIds,grantRuleId:grant.ruleId,grantRuleIds:grant.ruleIds});
     continue;
   }
   const record=feat&&catalog.records.find(r=>canonical(r.name)===canonical(feat.name)&&(!feat.sourceBook||feat.sourceBook===r.publication.title));
   const source:RuleSource=inherited?inherited.source:record?{id:record.id,kind:'feat',name:record.name,edition:record.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+catalog.revision+':'+record.file}:
    {id:feat?.id??'legacy:'+binding.id,kind:'feat',name:feat?.name??binding.names[0]};
   grants.push({actionId:binding.id,ownerId:actor.id,source,occurrenceId:JSON.stringify([actor.id,binding.id,source.id]),provenance:inherited?'class-progression':feat?'acquired-feat':'legacy-capability'});
 }
 return grants;
}
export function hasActionGrant(actor:GrantOwner,id:string){return collectActionGrants(actor).some(g=>g.actionId===id);}
export function inheritedActionOptions(actor:GrantOwner){return collectActionGrants(actor).map(g=>'grant:'+g.actionId);}
export function acquiredFeatSource(actor:{feats?:readonly Pick<ImportedFeat,'name'|'sourceBook'>[]},sourceId:string){
 const record=catalog.records.find(r=>r.id===sourceId);
 if(!record||!actor.feats?.some(f=>canonical(f.name)===canonical(record.name)&&(!f.sourceBook||f.sourceBook===record.publication.title)))return undefined;
 return record;
}
