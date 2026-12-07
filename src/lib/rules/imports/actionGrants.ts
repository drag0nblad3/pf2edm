import { expandGrantGraph, type GrantSource } from './grantGraph';
import classCatalog from '../../../data/compendium/runtime-class-grants.json';
import type { Combatant, ImportedFeat } from '../../../types/pf2e';
import type { RuleSource } from '../core/contracts';
import {sourceRecords} from './runtimeModifiers';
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
 {id:'activity:twin-feint',names:['Twin Feint']},
 {id:'reaction:reactive-strike',names:['Reactive Strike','Attack of Opportunity'],flag:'hasReactiveStrike'},
 {id:'reaction:nimble-dodge',names:['Nimble Dodge'],flag:'hasNimbleDodge'},
 {id:'reaction:shield-block',names:['Shield Block'],flag:'hasShieldBlock'},
 {id:'reaction:reactive-shield',names:['Reactive Shield']},
] as const;
export type GrantedActionId=typeof bindings[number]['id'];
type GrantOwner=Pick<Combatant,'id'|'feats'|'hasReactiveStrike'|'hasNimbleDodge'|'hasShieldBlock'>&Partial<Pick<Combatant,'side'|'className'|'level'>>;
export type ActionGrant={actionId:GrantedActionId;ownerId:string;source:RuleSource;occurrenceId:string;provenance:'acquired-feat'|'legacy-capability'|'class-progression'};
const classTargets:Partial<Record<GrantedActionId,string>>={
 'activity:flurry-of-blows':'class-features:NLHHHiAcdnZ5ohc2',
 'reaction:shield-block':'feats:jM72TjJ965jocBV8',
 'reaction:reactive-strike':'actions:KAVf7AmRnbCAHrkT',
};
// A source action is represented by a basic executable action, not a new
// SourceKind in the engine-neutral contract.
const classNodes:GrantSource[]=classCatalog.nodes.map(n=>({...n,kind:n.kind as GrantSource['kind'],source:{...n.source,kind:n.kind==='action'?'basic':n.kind as 'class'|'feat',edition:n.source.edition as 'remaster'|'legacy'}}));
function classGrantInventory(ownerId:string,className:string|undefined,level:number|undefined){
 const root=className&&classNodes.find(n=>n.kind==='class'&&canonical(n.name)===canonical(className));
 return expandGrantGraph(ownerId,root&&typeof level==='number'?[{sourceId:root.id,level}]:[],classNodes);
}
export function inheritedClassGrants(actor:GrantOwner){
 return classGrantInventory(actor.id,actor.side==='pc'?actor.className:undefined,actor.level);
}
/** Source-backed direct class ownership, independent of worn gear. */
export function classGrantsShieldBlock(className:string,level:number):boolean{
 const result=classGrantInventory('class-progression-preview',className,level);
 return !result.issues.length&&result.grants.some(g=>g.sourceId===classTargets['reaction:shield-block']);
}
const scopedGrantSources:Partial<Record<GrantedActionId,string>>={
 'activity:double-slice':'feats:onde0SxLoxLBTnvm',
 'reaction:nimble-dodge':'feats:dNH8OHEvx3vI9NBQ',
};
const canonical=(name:string)=>name.trim().toLowerCase().replace(/\s+/g,' ');
export function collectActionGrants(actor:GrantOwner):ActionGrant[]{
 const grants:ActionGrant[]=[];
 const expanded=inheritedClassGrants(actor).grants;
 for(const binding of bindings){
   const scopedId=scopedGrantSources[binding.id];
   const feat=scopedId?actor.feats?.find(f=>
     (actor.level===undefined||f.level<=actor.level)&&
     (binding.id==='reaction:nimble-dodge'?f.actions==='reaction':f.actions===2)&&
     sourceRecords(f,catalog,{requireCompendiumId:true}).some(r=>r.id===scopedId)):
     actor.feats?.find(f=>binding.names.some(n=>canonical(n)===canonical(f.name)));
   const flag=!scopedId&&'flag' in binding&&actor[binding.flag]===true;
   const inherited=expanded.find(g=>g.sourceId===classTargets[binding.id]);
   if(!feat&&!flag&&!inherited)continue;
   const record=feat&&catalog.records.find(r=>scopedId?r.id===scopedId:canonical(r.name)===canonical(feat.name)&&(!feat.sourceBook||feat.sourceBook===r.publication.title));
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
