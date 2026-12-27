import {coatedArmorTier} from '../effects/compiledCoatings';
import type {Combatant,SaveKey,WornSaveAcquisition} from '../../../types/pf2e';
import type {RuleIssue} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import type {DexterityCap} from '../resolution/armorClass';
import {explicitRuneTier} from './equipmentProvenance';
import {guardsWearer,wornItem,wornMatches,wornRevision} from './wornCatalog';
import {flankedFact,movementReactionFact,wornOriginTraits} from './wornRules';

type WornSaveOwner=Pick<Combatant,'id'|'side'|'sourceCharacterId'|'companionKind'|'masterCombatantId'|'wornSaveState'|'wornSaveAcquisition'>&Partial<Pick<Combatant,'conditions'|'armorClassBasis'>>;
function sourceSet(ids:unknown):string[]|undefined{
 if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!guardsWearer(wornItem(id))))return;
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
 if(!proof||actor.side!=='pc'||proof.actorId!==actor.id||!ownerMatches||proof.revision!==wornRevision||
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
export interface WornDefenseContext {/** The maneuver the DC resists. */action?:string;forcedMovement?:boolean;inflictsProne?:boolean;inflictedConditions?:readonly string[];magical?:boolean;defenseDC?:boolean;initialDiseaseExposure?:boolean;spellOrigin?:Partial<Pick<Combatant,'id'|'side'>>}
/** What a save or its DC supplies, in the names compiled item rules use. */
export function saveFacts(traits?:readonly string[],context?:WornDefenseContext,originTraits?:readonly string[]):string[]{
 const lower=(t:string)=>t.trim().toLowerCase().replace(/\s+/g,' '),origin=(originTraits??[]).map(lower);
 return [...(traits??[]).map(t=>'item:trait:'+lower(t)),...wornOriginTraits.filter(t=>origin.includes(t)).map(t=>'origin:trait:'+t),
  ...(context?.inflictedConditions??[]).map(c=>'inflicts:'+lower(c)),
  ...(context?.action?['action:'+context.action]:[]),
  ...([['forced-movement',context?.forcedMovement],['inflicts:prone',context?.inflictsProne],['item:magical',context?.magical],['initial-disease-exposure',context?.initialDiseaseExposure]] as const).flatMap(([name,present])=>present===true?[name]:[])];
}
export function wornSaveModifiers(actor:WornSaveOwner,save:SaveKey,traits?:readonly string[],context?:WornDefenseContext,originTraits?:readonly string[]){
 const state=actor.wornSaveState;
 const candidates:NumericModifier[]=[],issues:RuleIssue[]=[];
 if(!actor.wornSaveAcquisition){
  // The armor alone still says what its resilient rune adds.
  const tier=actor.armorClassBasis?.resilient??0;
  if(tier)candidates.push({source:'armor:resilient',type:'item',value:tier});
  return {included:tier,candidates,issues};
 }
 const ownershipIssue=wornSaveOwnershipIssue(actor);
 if(ownershipIssue){issues.push({code:'worn-save-ownership',ruleId:actor.id,message:ownershipIssue});return {included:0,candidates,issues};}
 const included=explicitRuneTier(state?.resilient);
 if(included===undefined||!Array.isArray(state?.sourceIds))return {included:0,candidates,issues};
 const resilient=Math.max(included,coatedArmorTier(actor));
 if(resilient)candidates.push({source:'armor:resilient',type:'item',value:resilient});
 // Outcome and origin facts are separate from effect traits. Never authorize
 // these predicates from a user-supplied trait label or a damage type.
 const options=saveFacts(traits,context,originTraits);
 for(const id of new Set(state.sourceIds)){
  const item=wornItem(id);
  if(!item){issues.push({code:'unknown-worn-save-source',ruleId:id,message:'Unverified worn save source'});continue;}
  const applies=item.saveModifiers.filter(m=>(m.selector===save||context?.defenseDC===true&&m.selector===save+'-dc')&&wornMatches(m.predicate,options,{}));
  // One published bonus to a save and its DC is one modifier.
  for(const m of applies.filter((m,i)=>applies.findIndex(x=>x.index===m.index)===i))candidates.push({source:item.id+'/rule:'+m.index,type:m.type,value:m.value});
 }
 return {included,candidates,issues};
}

export interface WornArmorContext {flanked?:boolean;movementReaction?:boolean;originTraits?:readonly string[];effectTraits?:readonly string[]}
/** AC from worn items. An item bonus competes with the armor's own, and a cap
 * limits Dexterity, so both need the armor's verified components. */
export function wornArmorClass(actor:WornSaveOwner,context:WornArmorContext={}){
 const candidates:NumericModifier[]=[],competing:NumericModifier[]=[],caps:DexterityCap[]=[];
 if(!actor.wornSaveAcquisition||wornSaveOwnershipIssue(actor))return {candidates,competing,caps};
 const lower=(t:string)=>t.trim().toLowerCase().replace(/\s+/g,' ');
 const options=[...(context.originTraits??[]).map(t=>'origin:trait:'+lower(t)),...(context.effectTraits??[]).map(t=>'item:trait:'+lower(t)),
  ...(context.flanked?[flankedFact]:[]),...(context.movementReaction?[movementReactionFact]:[])];
 for(const id of new Set(actor.wornSaveState!.sourceIds)){
  const item=wornItem(id)!;
  for(const m of item.armorModifiers)if(wornMatches(m.predicate,options,{}))(m.type==='item'?competing:candidates).push({source:id+'/rule:'+m.index,type:m.type,value:m.value});
  if(item.dexterityCap!==undefined)caps.push({source:id,value:item.dexterityCap});
 }
 return {candidates,competing,caps};
}
