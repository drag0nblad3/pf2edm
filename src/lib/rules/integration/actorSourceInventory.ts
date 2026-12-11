import type { Combatant, CharacterSheet, ImportedFeat } from '../../../types/pf2e';
import type { RuleIssue } from '../core/contracts';
import type { RuntimeSource } from '../core/runtimeOwnership';
import { inheritedClassGrants } from '../imports/actionGrants';
import { wornSaveOwnershipIssue } from '../imports/wornSaveModifiers';
import { lookupEquipment } from '../../equipmentCompendium';
import { activeWornItems } from '../imports/wornItemModifiers';

/** Trusted reviewed link to an actual saved acquisition. The legacy feat ID
 * is name/level-derived, not a Foundry document ID. Do not auto-match names.
 * Slot, category and level must agree with the reviewed acquisition. */
export interface AcquiredFeatBinding {
  readonly acquisitionId:string;
  readonly documentId:string;
  readonly slot?:string;
  readonly category:ImportedFeat['category'];
  readonly level:number;
}
export interface SourceInventory {
  readonly sources:readonly RuntimeSource[];
  readonly issues:readonly RuleIssue[];
}
const validId=(id:unknown):id is string=>typeof id==='string'&&id.trim().length>0;
type FeatOwner={id:string;feats?:readonly ImportedFeat[]};
export function collectAcquiredFeatSources(owner:FeatOwner,bindings:readonly AcquiredFeatBinding[]):SourceInventory{
  const issues:RuleIssue[]=[],sources:RuntimeSource[]=[];
  const seen=new Set<string>();
  for(const binding of bindings){
    const id=binding.acquisitionId;
    const issue=(code:string,message:string)=>issues.push({code,ruleId:id,message});
    if(!validId(owner.id)||!validId(id)||!validId(binding.documentId)||!Number.isSafeInteger(binding.level)||binding.level<0){
      issue('invalid-acquisition-binding','Reviewed feat acquisition identity required');continue;
    }
    const instanceId=JSON.stringify(['feat',id,binding.slot??null]);
    if(seen.has(instanceId)){issue('duplicate-acquisition-binding','Acquisition has multiple source bindings');continue;}
    seen.add(instanceId);
    const matches=owner.feats?.filter(f=>f.id===id&&f.slot===binding.slot);
    let activation:RuntimeSource['activation']='unknown';
    if(matches&&matches.length===0)activation='inactive';
    else if(matches?.length===1&&matches[0].category===binding.category&&matches[0].level===binding.level)activation='active';
    if(activation==='unknown')issue('unresolved-acquisition','Missing or ambiguous saved acquisition identity');
    sources.push({ownerId:owner.id,instanceId,documentId:binding.documentId,kind:'intrinsic',activation});
  }
  return {sources:issues.length?[]:sources,issues};
}

/** Reuse the existing reviewed class grant projection. Its graph deliberately
 * collapses duplicate paths to a single granted feature. Identity is stable
 * while at least one path survives; no new grant or choice is created. */
export function collectInheritedClassSources(actor:Parameters<typeof inheritedClassGrants>[0]):SourceInventory{
  const expanded=inheritedClassGrants(actor);
  return {issues:expanded.issues,sources:expanded.issues.length?[]:expanded.grants.map(grant=>({
    ownerId:actor.id,instanceId:JSON.stringify(['class-grant',grant.sourceId]),documentId:grant.sourceId,
    kind:grant.rootIds.includes(grant.sourceId)?'intrinsic':'grant',activation:'active',
  }))};
}

/** Current worn rules store reviewed source IDs, not physical item instance
 * IDs. Expose only domain-specific document presence. This must NEVER be
 * used as source-item scope or for independent copies, charges or transfer. */
export type WornRuleDomain='skill-perception'|'save';
export function collectWornRuleSources(actor:Pick<Combatant,'id'|'side'|'sourceCharacterId'|'wornSkillState'|'wornSaveState'|'wornSaveAcquisition'>,domain:WornRuleDomain,
  reviewedDocumentIds:readonly string[]):SourceInventory{
  // Align with the merged native save ownership gate. Old unstamped
  // snapshots cannot authorize a worn-save source even in shadow mode.
  const ownership=domain==='save'?wornSaveOwnershipIssue(actor):undefined;
  if(ownership)return {sources:[],issues:[{code:'invalid-worn-acquisition',ruleId:actor.id,message:ownership}]};
  const state=domain==='save'?(actor.wornSaveAcquisition?actor.wornSaveState:undefined):actor.wornSkillState;
  const issues:RuleIssue[]=[];
  if(!validId(actor.id)||!reviewedDocumentIds.every(validId)||new Set(reviewedDocumentIds).size!==reviewedDocumentIds.length||
    (state&&(!Array.isArray(state.sourceIds)||!state.sourceIds.every(validId)||new Set(state.sourceIds).size!==state.sourceIds.length))){
    return {sources:[],issues:[{code:'invalid-worn-inventory',ruleId:actor.id,message:'Invalid or duplicate worn source identity'}]};
  }
  return {issues,sources:reviewedDocumentIds.map(documentId=>({
    ownerId:actor.id,instanceId:JSON.stringify(['worn',domain,documentId]),documentId,kind:'equipment',
    activation:state===undefined?'unknown':state.sourceIds.includes(documentId)?'active':'inactive',
  }))};
}

/** Reuse native ownership, slot, investment and imported-base checks.
 * Sheet confirmation alone is not evidence of valid worn activation. */
export function collectConfirmedSheetItems(sheet:Pick<CharacterSheet,'id'|'equipment'|'wornItemRules'|'passiveItemBase'>,
  reviewedDocumentIds:readonly string[]):SourceInventory{
  if(!validId(sheet.id)||!reviewedDocumentIds.every(validId)||new Set(reviewedDocumentIds).size!==reviewedDocumentIds.length||
    (sheet.wornItemRules&&(!Array.isArray(sheet.wornItemRules)||sheet.wornItemRules.some(w=>!validId(w.sourceId)||typeof w.invested!=='boolean')||
      new Set(sheet.wornItemRules.map(w=>w.sourceId)).size!==sheet.wornItemRules.length))){
    return {sources:[],issues:[{code:'invalid-sheet-worn-inventory',ruleId:sheet.id,message:'Invalid or duplicate worn confirmation'}]};
  }
  const {active,issues}=activeWornItems(sheet);
  if(issues.length)return {sources:[],issues:issues.map(message=>({code:'native-worn-activation',ruleId:sheet.id,message}))};
  return {issues:[],sources:reviewedDocumentIds.map(documentId=>({
    ownerId:sheet.id,instanceId:JSON.stringify(['sheet-worn',documentId]),documentId,kind:'equipment',
    activation:sheet.wornItemRules===undefined?'unknown':active.some(item=>item.id===documentId)?'active':'inactive',
  }))};
}

/** Exact physical weapon occurrence. A name or the presence of a matching
 * document elsewhere in the inventory cannot authorize a source-item rule.
 * The selected grant/item relationship is supplied by the source owner. */
export function bindPhysicalWeaponSource(sheet:CharacterSheet,actor:Combatant,binding:{itemId:string;documentId:string}):RuntimeSource|undefined{
 if(!validId(binding.itemId)||!validId(binding.documentId)||actor.side!=='pc'||actor.masterCombatantId||actor.sourceCharacterId!==sheet.id||actor.id!=='comb-pc-'+sheet.id)return;
 const source=lookupEquipment(binding.documentId);
 if(!source||source.type!=='weapon'||!['ORC','OGL'].includes(source.license))return;
 const entries=sheet.inventory?.filter(i=>i.id===binding.itemId)??[];
 if(entries.length!==1)return;
 const item=entries[0],weaponId=item.linkedWeaponId;
 if(item.quantity!==1||item.category!=='weapon'||item.equipmentSourceId!==source.id||item.carryState==='dropped'||!weaponId||sheet.inventory?.filter(i=>i.linkedWeaponId===weaponId).length!==1)return;
 const owned=sheet.weapons.filter(w=>w.id===weaponId),live=actor.weapons.filter(w=>w.id===weaponId);
 if(owned.length!==1||live.length!==1||owned[0].equipmentSourceId!==source.id||live[0].equipmentSourceId!==source.id)return;
 const hands=actor.heldWeaponHands?.[weaponId],required=live[0].handsRequired;
 const activation:RuntimeSource['activation']=actor.heldWeaponHands===undefined||required===undefined||required===0?'unknown':Number.isSafeInteger(hands??0)&&(hands??0)>=required&&(hands??0)<=2?'active':'inactive';
 return {ownerId:actor.id,instanceId:JSON.stringify(['equipment',item.id]),documentId:source.id,kind:'equipment',itemInstanceId:weaponId,activation};
}
