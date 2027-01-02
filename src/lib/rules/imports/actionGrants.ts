import {runningSpellRank} from './liveEffectRules';
import {EMBODIMENT} from '../integration/sustainedGifts';
import {classGrantInventory,classHasGrantedSource} from './classGrantInventory';
import type { Combatant } from '../../../types/pf2e';
import type { RuleSource } from '../core/contracts';
import {sourceRecords} from './runtimeModifiers';
import {ownedArchetypeGrant} from './archetypeGrants';
import type {AbilityFrequency} from '../integration/abilityResources';
import catalog from '../../../data/compendium/runtime-feat-rules.json';

/** Authored bindings connect an acquired feat to an already implemented
 * action. A raw Foundry GrantItem UUID is NOT equivalent to an executable
 * command; it needs a verified target, lifecycle and handler binding. */
const bindings=[
 {id:'activity:sudden-charge',names:['Sudden Charge']},
 {id:'activity:quick-draw',names:['Quick Draw']},
 {id:'activity:quick-shot',names:['Quick Shot']},
 {id:'activity:brandishing-draw',names:['Brandishing Draw']},
 {id:'activity:running-reload',names:['Running Reload']},
 {id:'activity:parting-shot',names:['Parting Shot']},
 {id:'activity:double-slice',names:['Double Slice']},
 {id:'activity:flurry-of-blows',names:['Flurry of Blows']},
 {id:'activity:hunted-shot',names:['Hunted Shot']},
 {id:'activity:twin-takedown',names:['Twin Takedown']},
 {id:'activity:rebounding-toss',names:['Rebounding Toss']},
 {id:'activity:double-shot',names:['Double Shot']},
 {id:'activity:triple-shot',names:['Triple Shot']},
 {id:'activity:swipe',names:['Swipe']},
 {id:'activity:spell-swipe',names:['Spell Swipe']},
 {id:'activity:expanded-spellstrike',names:['Expansive Spellstrike']},
 {id:'activity:impaling-finisher',names:['Impaling Finisher']},
 {id:'activity:paired-shots',names:['Paired Shots']},
 {id:'activity:recharging-flurry',names:['Recharging Flurry']},
 {id:'activity:quick-reversal',names:['Quick Reversal']},
 {id:'activity:twin-feint',names:['Twin Feint']},
 {id:'reaction:reactive-strike',names:['Reactive Strike','Attack of Opportunity'],flag:'hasReactiveStrike'},
 {id:'reaction:stand-still',names:['Stand Still']},
 {id:'reaction:disrupt-prey',names:['Disrupt Prey']},
 {id:'reaction:nimble-dodge',names:['Nimble Dodge'],flag:'hasNimbleDodge'},
 {id:'reaction:shield-block',names:['Shield Block'],flag:'hasShieldBlock'},
 {id:'reaction:reactive-shield',names:['Reactive Shield']},
 {id:'reaction:divine-grace',names:['Divine Grace']},
 {id:'reaction:flashy-dodge',names:['Flashy Dodge']},
 {id:'reaction:deflect-projectile',names:['Deflect Projectile']},
 {id:'reaction:guardians-deflection',names:["Guardian's Deflection (Swashbuckler)","Guardian's Deflection (Fighter)"]},
 {id:'reaction:charmed-life',names:['Charmed Life']},
] as const;
export type GrantedActionId=typeof bindings[number]['id'];
type GrantOwner=Pick<Combatant,'id'|'feats'|'hasReactiveStrike'|'hasNimbleDodge'|'hasShieldBlock'>&Partial<Pick<Combatant,'side'|'className'|'level'>>;
export type ActionGrant={actionId:GrantedActionId;ownerId:string;source:RuleSource;occurrenceId:string;grantedSourceId?:string;
 /** Class progression: every source on the grant path (class, feature, granted feat). */
 grantPath?:string[];recharge?:Extract<AbilityFrequency,{kind:'recharge'}>;provenance:'acquired-feat'|'legacy-capability'|'class-progression'};
const classTargets:Partial<Record<GrantedActionId,string>>={
 'activity:flurry-of-blows':'class-features:NLHHHiAcdnZ5ohc2',
 'reaction:shield-block':'feats:jM72TjJ965jocBV8',
 'reaction:reactive-strike':'actions:KAVf7AmRnbCAHrkT',
};
/** Reactions played from their compiled entry instead of hand-written facts.
 * Every way of owning the action (class, feat, archetype or stat block) shares
 * its one published rule. Order is offer order. */
export const compiledReactions=[
 {actionId:'reaction:reactive-strike',entryId:classTargets['reaction:reactive-strike']!},
 {actionId:'reaction:stand-still',entryId:'feats:Mj1KTiAwwovm7K9f'},
 {actionId:'reaction:disrupt-prey',entryId:'feats:qav9ec9cR4lFcz3C'},
] as const satisfies readonly {actionId:GrantedActionId;entryId:string}[];
/** Defenses against one attack that play from their compiled entry. */
export const compiledDefenseEntries=[
 {actionId:'reaction:nimble-dodge',entryId:'feats:dNH8OHEvx3vI9NBQ'},
 {actionId:'reaction:reactive-shield',entryId:'feats:w8Ycgeq2zfyshtoS'},
 {actionId:'reaction:shield-block',entryId:classTargets['reaction:shield-block']!},
] as const satisfies readonly {actionId:GrantedActionId;entryId:string}[];
export type CompiledDefenseId=typeof compiledDefenseEntries[number]['actionId'];
export function inheritedClassGrants(actor:GrantOwner){
 return classGrantInventory(actor.id,actor.side==='pc'?actor.className:undefined,actor.level);
}
/** Source-backed direct class ownership, independent of worn gear. */
export function classGrantsShieldBlock(className:string,level:number):boolean{
 return classHasGrantedSource(className,level,classTargets['reaction:shield-block']!);
}
const scopedGrantSources:Partial<Record<GrantedActionId,string>>={
 'activity:double-slice':'feats:onde0SxLoxLBTnvm',
 'reaction:nimble-dodge':'feats:dNH8OHEvx3vI9NBQ',
};
const archetypeActions:Partial<Record<GrantedActionId,Parameters<typeof ownedArchetypeGrant>[1]>>={
 'reaction:reactive-strike':'reactiveStrike',
 'activity:double-slice':'doubleSlice',
 'activity:quick-draw':'quickDraw',
 'activity:quick-shot':'quickShot',
 'reaction:reactive-shield':'reactiveShield',
 'reaction:shield-block':'vikingWeapons',
 'activity:flurry-of-blows':'flurryOfBlows',
};
const canonical=(name:string)=>name.trim().toLowerCase().replace(/\s+/g,' ');
export function collectActionGrants(actor:GrantOwner):ActionGrant[]{
 const grants:ActionGrant[]=[];
 const expanded=inheritedClassGrants(actor).grants;
 for(const binding of bindings){
   const scopedId=scopedGrantSources[binding.id];
   const feat=binding.id==='activity:quick-shot'?undefined:scopedId?actor.feats?.find(f=>
     (actor.level===undefined||f.level<=actor.level)&&
     (binding.id==='reaction:nimble-dodge'?f.actions==='reaction':f.actions===2)&&
     sourceRecords(f,catalog,{requireCompendiumId:true}).some(r=>r.id===scopedId)):
     actor.feats?.find(f=>binding.names.some(n=>canonical(n)===canonical(f.name)));
   const archetypeKey=archetypeActions[binding.id];
   const archetype=(archetypeKey?ownedArchetypeGrant(actor,archetypeKey):undefined)??(binding.id==='reaction:reactive-shield'?ownedArchetypeGrant(actor,'lastwall'):undefined);
   const flag=!scopedId&&'flag' in binding&&actor[binding.flag]===true;
   const inherited=expanded.find(g=>g.sourceId===classTargets[binding.id]);
   const lent=binding.id==='reaction:reactive-strike'&&runningSpellRank(actor,EMBODIMENT)!==undefined;
   if(!feat&&!flag&&!inherited&&!archetype&&!lent)continue;
   const record=feat&&catalog.records.find(r=>scopedId?r.id===scopedId:canonical(r.name)===canonical(feat.name)&&(!feat.sourceBook||feat.sourceBook===r.publication.title));
   const source:RuleSource=lent&&!feat&&!flag&&!inherited&&!archetype?{id:EMBODIMENT,kind:'spell',name:'Embodiment of Battle',edition:'remaster'}:inherited?inherited.source:archetype?{id:archetype.sourceId,kind:'feat',name:archetype.feat.name,edition:'remaster'}:record?{id:record.id,kind:'feat',name:record.name,edition:record.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+catalog.revision+':'+record.file}:
    {id:feat?(feat.sourceLink?.documentId??feat.publishedFeatSourceId??feat.id):'legacy:'+binding.id,kind:'feat',name:feat?.name??binding.names[0]};
   grants.push({actionId:binding.id,ownerId:actor.id,source,occurrenceId:JSON.stringify([actor.id,binding.id,source.id]),...(!feat&&archetype&&scopedId?{grantedSourceId:scopedId}:{}),...(inherited?{grantPath:[...new Set(inherited.paths.flat())]}:{}),...(!inherited&&!feat&&archetype?.recharge?{recharge:archetype.recharge}:{}),provenance:inherited?'class-progression':feat||archetype?'acquired-feat':'legacy-capability'});
 }
 return grants;
}
export function hasActionGrant(actor:GrantOwner,id:string){return collectActionGrants(actor).some(g=>g.actionId===id);}
export function inheritedActionOptions(actor:GrantOwner){return collectActionGrants(actor).map(g=>'grant:'+g.actionId);}
