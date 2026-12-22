import {coatedArmorTier} from '../effects/compiledCoatings';
import type {Combatant,SaveKey,WornSaveAcquisition} from '../../../types/pf2e';
import type {RuleContext,RuleIssue,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import type {NumericModifier} from '../resolution/modifiers';
import {effectTraitScope} from './effectTraitScope';
import {translatePredicate} from './foundryTranslation.mjs';
import {explicitRuneTier} from './equipmentProvenance';
import type {WornSaveModifier} from './wornItemModifiers';
import raw from '../../../data/compendium/runtime-worn-save-rules.json';

const domain=['unholy','fear','emotion','mental','light','visual','detection','revelation','scrying','illusion','auditory','olfactory','inhaled','disease','poison'];
const byId=new Map(raw.records.map(r=>[r.id,r]));

type WornSaveOwner=Pick<Combatant,'id'|'side'|'sourceCharacterId'|'companionKind'|'masterCombatantId'|'wornSaveState'|'wornSaveAcquisition'>&Partial<Pick<Combatant,'conditions'>>;
function sourceSet(ids:unknown):string[]|undefined{
 if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!byId.has(id)))return;
 return [...new Set(ids as string[])].sort();
}
const same=(a:readonly string[],b:readonly string[])=>a.length===b.length&&a.every((v,i)=>v===b[i]);
/** Claims in a checkpoint are not authority; the expected map is derived
 * from the actual character sheet. Runtime checks also reject projections
 * whose source set or resilient tier differs from their acquisition stamp. */
export function wornSaveOwnershipIssue(actor:WornSaveOwner,expected?:ReadonlyMap<string,WornSaveAcquisition>):string|undefined{
 const proof=actor.wornSaveAcquisition,state=actor.wornSaveState;
 if(proof===undefined)return;
 const ids=sourceSet(proof?.sourceIds),projected=sourceSet(state?.sourceIds);
 const linked=proof?.companionId!==undefined;
 const ownerMatches=linked
   ? typeof proof.companionId==='string'&&!!proof.companionId&&!!proof.characterId&&actor.companionKind==='eidolon'&&
     actor.id==='comb-comp-'+proof.companionId&&actor.masterCombatantId==='comb-pc-'+proof.characterId&&ids?.length===0
   : !!actor.sourceCharacterId&&proof?.characterId===actor.sourceCharacterId&&!actor.masterCombatantId;
 if(!proof||actor.side!=='pc'||proof.actorId!==actor.id||!ownerMatches||proof.revision!==raw.revision||
   explicitRuneTier(proof.resilient)===undefined||proof.resilient!==state?.resilient||
   !ids||ids.length!==proof.sourceIds.length||!projected||!same(ids,projected))return 'Invalid or stale worn save acquisition';
 if(expected){
  const trusted=expected.get(actor.id),trustedIds=sourceSet(trusted?.sourceIds);
  if(!trusted||trusted.actorId!==proof.actorId||trusted.characterId!==proof.characterId||
    trusted.companionId!==proof.companionId||trusted.revision!==proof.revision||trusted.resilient!==proof.resilient||!trustedIds||!same(ids,trustedIds))
   return 'Worn save acquisition differs from character sheet';
 }
}
/** Reintroduce an explicitly included resilient bonus as a typed candidate,
 * so worn items and situational modifiers compete rather than double-count.
 * Old encounter saves without proven provenance retain their existing total. */
export interface WornDefenseContext {forcedMovement?:boolean;inflictsProne?:boolean;inflictedConditions?:readonly string[];magical?:boolean;defenseDC?:boolean;initialDiseaseExposure?:boolean;spellOrigin?:Partial<Pick<Combatant,'id'|'side'>>}
export function wornSaveModifiers(actor:WornSaveOwner,save:SaveKey,traits?:readonly string[],context?:WornDefenseContext,originTraits?:readonly string[]){
 const state=actor.wornSaveState;
 const candidates:NumericModifier[]=[],issues:RuleIssue[]=[];
 if(!actor.wornSaveAcquisition)return {included:0,candidates,issues};
 const ownershipIssue=wornSaveOwnershipIssue(actor);
 if(ownershipIssue){issues.push({code:'worn-save-ownership',ruleId:actor.id,message:ownershipIssue});return {included:0,candidates,issues};}
 const included=explicitRuneTier(state?.resilient);
 if(included===undefined||!Array.isArray(state?.sourceIds))return {included:0,candidates,issues};
 const resilient=Math.max(included,coatedArmorTier(actor));
 if(resilient)candidates.push({source:'armor:resilient',type:'item',value:resilient});
 const scope=effectTraitScope(context||originTraits!==undefined?traits??[]:traits,domain);
 // The source trait is independent of the effect's traits. Missing source
 // context never enables an origin predicate.
 for(const trait of ['unholy','fiend']){
  const option='defense:origin:'+trait;
  scope.options.set('origin:trait:'+trait,option);
  if(originTraits?.some(t=>t.trim().toLowerCase()===trait))scope.activeOptions.push(option);
 }
 // Outcome and origin facts are separate from effect traits. Never authorize
 // these predicates from a user-supplied trait label or a damage type.
 for(const [key,present] of [['forced-movement',context?.forcedMovement],['inflicts:prone',context?.inflictsProne],['item:magical',context?.magical],['inflicts:dazzled',context?.inflictedConditions?.includes('Dazzled')],['initial-disease-exposure',context?.initialDiseaseExposure]] as const){
  const option='defense:context:'+key;scope.options.set(key,option);
  if(present===true)scope.activeOptions.push(option);
 }
 for(const condition of ['Confused','Controlled','Frightened','Stupefied']){
  const key='inflicts:'+condition.toLowerCase(),option='defense:context:'+key;
  scope.options.set(key,option);
  if(context?.inflictedConditions?.includes(condition))scope.activeOptions.push(option);
 }
 for(const id of new Set(state.sourceIds)){
  const record=byId.get(id);
  if(!record){issues.push({code:'unknown-worn-save-source',ruleId:id,message:'Unverified worn save source'});continue;}
  const source:RuleSource={id:record.id,kind:'item',name:record.name,origin:'foundryvtt/pf2e@'+raw.revision+':'+record.file};
  for(const modifier of record.saveModifiers as WornSaveModifier[]){
   if(!modifier.selectors.includes(save)&&!modifier.selectors.includes('saving-throw')&&!(context?.defenseDC===true&&modifier.selectors.includes(save+'-dc')))continue;
   const occurrence=record.id+'/rule:'+modifier.index+(modifier.variant?'/'+modifier.variant:'');
   if(modifier.predicate.length){
    if(traits===undefined&&!context&&originTraits===undefined)continue; // static DC or unbound effect context
    const translated=translatePredicate(modifier.predicate,scope.options);
    if(translated.status!=='candidate'||!isPredicate(translated.predicate)){
     issues.push({code:'unbound-worn-save-predicate',ruleId:occurrence,message:'Unsupported effect trait predicate'});continue;
    }
    const ctx:RuleContext={actorId:actor.id,targetIds:[],source,actionId:'check:save',traits:{},facts:{},options:scope.activeOptions};
    if(!matchesPredicate(translated.predicate,ctx))continue;
   }
   candidates.push({source:occurrence,type:modifier.type,value:modifier.value});
  }
 }
 return {included,candidates,issues};
}
