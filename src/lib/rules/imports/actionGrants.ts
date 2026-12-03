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
type GrantOwner=Pick<Combatant,'id'|'feats'|'hasReactiveStrike'|'hasNimbleDodge'|'hasShieldBlock'>;
export type ActionGrant={actionId:GrantedActionId;ownerId:string;source:RuleSource;occurrenceId:string;provenance:'acquired-feat'|'legacy-capability'};
const canonical=(name:string)=>name.trim().toLowerCase().replace(/\s+/g,' ');
export function collectActionGrants(actor:GrantOwner):ActionGrant[]{
 const grants:ActionGrant[]=[];
 for(const binding of bindings){
   const feat=actor.feats?.find(f=>binding.names.some(n=>canonical(n)===canonical(f.name)));
   const flag='flag' in binding&&actor[binding.flag]===true;
   if(!feat&&!flag)continue;
   const record=feat&&catalog.records.find(r=>canonical(r.name)===canonical(feat.name)&&(!feat.sourceBook||feat.sourceBook===r.publication.title));
   const source:RuleSource=record?{id:record.id,kind:'feat',name:record.name,edition:record.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+catalog.revision+':'+record.file}:
    {id:feat?.id??'legacy:'+binding.id,kind:'feat',name:feat?.name??binding.names[0]};
   grants.push({actionId:binding.id,ownerId:actor.id,source,occurrenceId:JSON.stringify([actor.id,binding.id,source.id]),provenance:feat?'acquired-feat':'legacy-capability'});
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
