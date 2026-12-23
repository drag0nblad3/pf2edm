import {battleFormCheckpointIssue} from './battleForms';
import {beforeBattleForm} from './battleFormState';
import {getBasicCombatRegistry} from './basicCombatRegistry';
import {validateUnattendedItemHistory,withoutUnattendedItemLinks} from './unattendedItems';
import {linkedCombatantCheckpoint} from './linkedCombatants';
import {validateTimberTreeHistory} from './timberSentinelStock';
import {projectEnemyTemplate} from '../../pf2eRules';
import {deathPlacementPendingIssue} from './ownedDeathReaction';
import {stagedEquipmentProfile} from './stagedEquipmentModifiers';
import {checkMedicineExpiry} from './encounterCheckpointIdentity';
export {encounterCheckpointIdentity} from './encounterCheckpointIdentity';
import {springTrapCheckpointIssue} from './gunslingerInitiativeDeeds';
import {pincerCheckpointIssue,commanderTrainingCheckpointIssue} from './commanderTacticAuthority';
import {persistentAfflictionIssue} from './afflictionConditions';
import { carriedItemCheckpointIssue,type CarriedItemAuthority } from '../../combatCarriedItems';
import {weaponParryIssue} from '../traits/weaponParry';
import {validateEffectCheckpointInventory,type EffectComponentState,type EffectComponentCheckpointAuthority} from '../effects/effectComponentState';
import {holdModifiersCheckpointIssue} from './monsterGrab';
import {ancestryAuthorityIssue,type AncestryAuthority} from './ancestryAuthority';
import {battlefieldTerrainReceipt,projectBattlefieldTiles,pendingCrateTerrainIssue} from './battlefieldObjects';
import {validateSnareHistory} from './snares';
import {validateCombatTerrainHistory} from './temporaryBattlefieldTerrain';
import type { CombatEncounterData, Combatant, CombatLogEntry, MapLightSource, DarknessZone, MonsterSaveRoot, WornSaveAcquisition, EidolonWeaponLink } from '../../../types/pf2e';
import type { RuleSnapshot } from '../core/transactions';
import { validateEvents, validateRevision } from '../core/transactions';
import {eidolonWeaponLinkIssue} from '../imports/eidolonWeaponLink';
import {eidolonArmorAuthorityIssue,type EidolonArmorAuthority} from '../imports/eidolonEquipment';
import {sharedEidolonSkillIssue,ordinaryWornSkillIssue,type EncounterWornSkillAuthority} from '../imports/wornItemModifiers';
import {wornSaveOwnershipIssue} from '../imports/wornSaveModifiers';
import {monsterSaveOwnershipIssue} from '../imports/monsterSaveModifiers';
import {validateLiveCompiledEffects} from './liveCompiledEffects';
import {validateReviewedAuraRoster,type ReviewedAuraAuthority} from './reviewedAuraEffects';
import {deriveIntrinsicAuraCheckpointAuthority,type IntrinsicAuraCheckpointAuthority} from './reviewedIntrinsicAuras';
import {derivePaidAuraCheckpointAuthority,type PaidAuraCheckpointAuthority} from './reviewedPaidAuraCheckpoint';
/** A creature in a battle form is compared with its sheet as it was before, once the form itself is proven. */
function ownStatistics(state:Combatant[]):Combatant[]{
 return Array.isArray(state)&&state.every(c=>Array.isArray(c?.conditions))?state.map(c=>{const issue=battleFormCheckpointIssue(c);if(issue)throw Error(issue);return beforeBattleForm(c);}):state;
}
type AuraCheckpointAuthority=ReviewedAuraAuthority|IntrinsicAuraCheckpointAuthority|PaidAuraCheckpointAuthority;
import {regenerationCheckpointIssue,type RegenerationCheckpointAuthority} from './regeneration';
import {ownedResourceCheckpointIssue,type OwnedResourceCheckpointAuthority} from './combatOwnedResources';
import type {EffectGroup} from '../effects/effectGroups';
import {wispVisibilityIssue} from './wispVisibility';
import {validateAbilityResourceState,abilityResourceCheckpointIssue} from './abilityResources';
import {isValidEffectDuration} from '../effects/durations';
import {scopedInventoryIssue} from '../effects/sourceScopedEffects';
import {npcCombatStockIssue} from './npcCombatInventory';
import {publishedReloadCheckpointIssue,publishedReloadHistoryIssue} from './publishedReloadStock';
import {strikeSplashHistoryIssue} from './strikeSplashHistory';
import {restrictedSpellCheckpointIssue,type RestrictedSpellAuthority} from './restrictedSpellAuthority';
import { RecordedRandom,SeededRandom,validEncounterStartEvidence,type EncounterStartEvidence } from '../core/transactionSupport';
import {diehardCheckpointIssue} from './dyingState';
import type {DiehardAcquisition} from '../../../types/pf2e';
import {AID_ASSURANCE_SKILLS,preparedAidAssurance} from './boardCheckActions';

export const ENCOUNTER_CHECKPOINT_VERSION=1;
export const COMBAT_RULESET_VERSION='combatant-pilot-v8';
export interface EncounterCheckpoint {
 version:1; identity:string; snapshot:RuleSnapshot<Combatant[]>;
 /** Reconstruct startup from independent sources, not a second actor copy. */
 startEvidence?:EncounterStartEvidence;
 /** Mode hint; replay authorizes. */
 nativeRegeneration?:true;
 ownerId:string; round:number; sequence:number; presentedReceipts:number;
 lightSources:MapLightSource[];darknessZones:DarknessZone[];
 logs:CombatLogEntry[];consumablesUsedByPc:Record<string,string[]>;adjudicationNotes:string[];
 outcome:'active'|'victory'|'defeat';
 /** Encounter-local objective completion; restores disabled hazard triggers. */
 completedObjectiveIds?:string[];
 objectiveProgress?:Record<string,number>;
 /** Parent membership is committed with the actor snapshot. */
 auraGroups?:EffectGroup[];
 /** Shared mechanical component state keyed by existing native effect group. */
 effectComponents?:readonly EffectComponentState[];
}
export interface CheckpointStorage {getItem(key:string):string|null;setItem(key:string,value:string):void;removeItem(key:string):void}
export type CheckpointLoad={status:'empty'}|{status:'loaded';value:EncounterCheckpoint}|{status:'invalid';reason:string};
const integer=(x:unknown,min=0):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min;
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const string=(x:unknown):x is string=>typeof x==='string'&&x.length>0;
import {checkState} from './encounterCheckpointState';
import {liveThrallCheckpointIssue} from './thrallLifecycle';
/** Versioned, JSON-only checkpoint. Do not initialize a new encounter from an
 * unreadable or mismatched pending action: that silently loses the decision. */
export type RegenerationCheckpointBinding=RegenerationCheckpointAuthority|((checkpoint:EncounterCheckpoint)=>RegenerationCheckpointAuthority|undefined);
export function decodeEncounterCheckpoint(raw:string,identity:string,expectedMonsterRoots?:ReadonlyMap<string,MonsterSaveRoot>,expectedWornAcquisitions?:ReadonlyMap<string,WornSaveAcquisition>,expectedWornSkills?:ReadonlyMap<string,EncounterWornSkillAuthority>,expectedEidolonWeapons?:ReadonlyMap<string,EidolonWeaponLink>,expectedArmor?:ReadonlyMap<string,EidolonArmorAuthority>,expectedRestrictedSpells?:RestrictedSpellAuthority,expectedBattlefield?:CombatEncounterData,expectedAncestries?:AncestryAuthority,expectedDiehard?:ReadonlyMap<string,DiehardAcquisition>,expectedAuras?:AuraCheckpointAuthority,expectedRegeneration?:RegenerationCheckpointBinding,expectedOwnedResources?:OwnedResourceCheckpointAuthority,expectedComposition?:EffectComponentCheckpointAuthority<Combatant[]>,expectedCarried?:CarriedItemAuthority):EncounterCheckpoint{
 const value=JSON.parse(raw) as EncounterCheckpoint;
 if(!object(value)||value.version!==ENCOUNTER_CHECKPOINT_VERSION||value.identity!==identity)throw Error('Encounter checkpoint version or identity differs');
 if(value.nativeRegeneration!==undefined&&(value.nativeRegeneration!==true||typeof expectedRegeneration!=='function'))throw Error('Invalid native regeneration checkpoint mode');
 if(value.startEvidence!==undefined&&!validEncounterStartEvidence(value.startEvidence))throw Error('Malformed encounter start evidence');
 const s=value.snapshot;
 if(!object(s))throw Error('Missing rules snapshot');
 validateRevision(s.revision);
 if(Array.isArray(s.state)&&Array.isArray(s.receipts)){const linked=linkedCombatantCheckpoint(s,expectedBattlefield,expectedMonsterRoots);expectedBattlefield=linked.encounter;expectedMonsterRoots=linked.roots;}
 checkState(ownStatistics(s.state),expectedMonsterRoots,expectedWornAcquisitions,expectedWornSkills,expectedEidolonWeapons,expectedArmor,expectedRestrictedSpells,expectedAncestries,!!expectedAuras);
 const thrallIssue=liveThrallCheckpointIssue(s.state,expectedBattlefield,expectedBattlefield?projectBattlefieldTiles(expectedBattlefield,s.receipts,s.state):undefined);if(thrallIssue)throw Error(thrallIssue);
 if(!expectedCarried&&s.state.some(c=>stagedEquipmentProfile(c.conditions)))throw Error('Equipment AC cap requires authoritative encounter inventory');
 validateUnattendedItemHistory(s,expectedBattlefield,id=>getBasicCombatRegistry().action(id));
 if(expectedCarried){const issue=carriedItemCheckpointIssue(withoutUnattendedItemLinks(ownStatistics(s.state),expectedBattlefield),expectedCarried);if(issue)throw Error(issue);}
 if(s.state.some(c=>c.orcFerocityChoice!==undefined))throw Error('Unexpected committed Ferocity choice');
 if(!string(value.ownerId)||!s.state.some(c=>c.id===value.ownerId)||!integer(value.round,1)||!integer(value.sequence)||!integer(value.presentedReceipts)||
    !Array.isArray(s.receipts)||value.presentedReceipts>s.receipts.length||!Array.isArray(value.lightSources)||!Array.isArray(value.darknessZones)||
    !Array.isArray(value.logs)||!object(value.consumablesUsedByPc)||!Array.isArray(value.adjudicationNotes)||!['active','victory','defeat'].includes(value.outcome))throw Error('Malformed encounter metadata');
 if(value.completedObjectiveIds!==undefined&&(!Array.isArray(value.completedObjectiveIds)||value.completedObjectiveIds.some(id=>!string(id)||expectedBattlefield&&!expectedBattlefield.objectives?.some(o=>o.id===id))||new Set(value.completedObjectiveIds).size!==value.completedObjectiveIds.length))throw Error('Malformed completed objectives');
 if(value.objectiveProgress!==undefined&&(!object(value.objectiveProgress)||Object.entries(value.objectiveProgress).some(([id,n])=>!string(id)||!integer(n)||expectedBattlefield&&!expectedBattlefield.objectives?.some(o=>o.id===id))))throw Error('Malformed objective progress');
 for(const id of expectedDiehard?.keys()??[])if(!s.state.some(c=>c.id===id))throw Error('Missing Diehard owner');
 for(const c of s.state){const diehardIssue=diehardCheckpointIssue(c,expectedDiehard);if(diehardIssue)throw Error(diehardIssue);checkMedicineExpiry(c,value.round);const resourceIssue=abilityResourceCheckpointIssue(c.abilityResources,c.id,value.round,expectedBattlefield?.id);if(resourceIssue)throw Error(resourceIssue);const stockIssue=npcCombatStockIssue(c,expectedBattlefield?.id,value.round)??publishedReloadCheckpointIssue(c);if(stockIssue)throw Error(stockIssue);}
 const ids=new Set<string>();let prior=0;
 for(const r of s.receipts){
   if(!r.request||!string(r.request.id)||ids.has(r.request.id)||!integer(r.revision,1)||r.revision<=prior||r.revision>s.revision||
      !['completed','disrupted'].includes(r.status)||!Array.isArray(r.changes)||!Array.isArray(r.events)||!Array.isArray(r.trace))throw Error('Malformed receipt history');
   validateEvents(r.request,r);ids.add(r.request.id);prior=r.revision;
 }
 if(s.receipts.some(battlefieldTerrainReceipt)){
   if(!expectedBattlefield)throw Error('Crate terrain requires authoritative encounter map');
   projectBattlefieldTiles(expectedBattlefield,s.receipts,s.state);
 }
 validateCombatTerrainHistory(s.state,s.receipts,expectedBattlefield);
 validateSnareHistory(s.state,s.receipts);
 validateTimberTreeHistory(s.state,s.receipts);
 // Require independent aura authority.
 let auraAuthority:ReviewedAuraAuthority|undefined;
 if(value.auraGroups!==undefined||expectedAuras){
   if(!expectedAuras||!expectedBattlefield||!Array.isArray(value.auraGroups))throw Error('Aura checkpoint requires authoritative parent inventory and battlefield');
   const tiles=projectBattlefieldTiles(expectedBattlefield,s.receipts,s.state);
   auraAuthority='kind' in expectedAuras?(expectedAuras.kind==='paid-aura-census'?derivePaidAuraCheckpointAuthority(s,expectedBattlefield,tiles,expectedAuras,value.round):deriveIntrinsicAuraCheckpointAuthority(s.state,expectedBattlefield,tiles,expectedAuras)):expectedAuras;
   const issue=validateReviewedAuraRoster(s.state,expectedBattlefield,tiles,value.auraGroups,auraAuthority);if(issue)throw Error(issue);
 }
 const componentGroups=[...(auraAuthority?.groups??[]),...s.state.flatMap(a=>a.compiledEffects?.groups??[])];
 validateEffectCheckpointInventory(s,componentGroups,value.effectComponents,expectedComposition);
 const regenerationAuthority=typeof expectedRegeneration==='function'?expectedRegeneration(value):expectedRegeneration;
 const regenIssue=regenerationCheckpointIssue(s.state,expectedBattlefield?.id,regenerationAuthority);if(regenIssue)throw Error(regenIssue);
 const ownedIssue=ownedResourceCheckpointIssue(s.state,expectedOwnedResources);if(ownedIssue)throw Error(ownedIssue);
 const p=s.pending;
 if(p){
   if(value.auraGroups?.length||auraAuthority?.applications.length)throw Error('Pending aura transaction requires working parent authority');
   const crateIssue=pendingCrateTerrainIssue(p);if(crateIssue)throw Error(crateIssue);
   const deathIssue=deathPlacementPendingIssue(s);if(deathIssue)throw Error(deathIssue);
   checkState(ownStatistics(p.workingState),expectedMonsterRoots,expectedWornAcquisitions,expectedWornSkills,expectedEidolonWeapons,expectedArmor,expectedRestrictedSpells,expectedAncestries);
   const pendingThrallIssue=liveThrallCheckpointIssue(p.workingState,expectedBattlefield,expectedBattlefield?projectBattlefieldTiles(expectedBattlefield,s.receipts,p.workingState):undefined);if(pendingThrallIssue)throw Error(pendingThrallIssue);
   validateCombatTerrainHistory(s.state,s.receipts,expectedBattlefield,p.workingState);
   validateTimberTreeHistory(p.workingState,s.receipts);
   if(!expectedCarried&&p.workingState.some(c=>stagedEquipmentProfile(c.conditions)))throw Error('Pending equipment AC cap requires authoritative encounter inventory');
   if(expectedCarried){const issue=carriedItemCheckpointIssue(withoutUnattendedItemLinks(ownStatistics(p.workingState),expectedBattlefield),expectedCarried);if(issue)throw Error(issue);}
   const regenIssue=regenerationCheckpointIssue(p.workingState,expectedBattlefield?.id,regenerationAuthority,true);if(regenIssue)throw Error(regenIssue);
   const ownedIssue=ownedResourceCheckpointIssue(p.workingState,expectedOwnedResources,true);if(ownedIssue)throw Error(ownedIssue);
   if(p.workingState.some(c=>c.orcFerocityChoice!==undefined))throw Error('Unexpected pending Ferocity choice');
   for(const id of expectedDiehard?.keys()??[])if(!p.workingState.some(c=>c.id===id))throw Error('Missing Diehard owner');
   for(const c of p.workingState){const diehardIssue=diehardCheckpointIssue(c,expectedDiehard);if(diehardIssue)throw Error(diehardIssue);checkMedicineExpiry(c,value.round);const resourceIssue=abilityResourceCheckpointIssue(c.abilityResources,c.id,value.round,expectedBattlefield?.id);if(resourceIssue)throw Error(resourceIssue);const stockIssue=npcCombatStockIssue(c,expectedBattlefield?.id,value.round)??publishedReloadCheckpointIssue(c);if(stockIssue)throw Error(stockIssue);}
   // Pending actions cannot change creature roots.
   for(const working of p.workingState){
     const committed=s.state.find(c=>c.id===working.id);
     if(working.effectiveCreatureTemplate!==committed?.effectiveCreatureTemplate)throw Error('Creature template changed during pending transaction');
     if((working.monsterSaveRoot||committed?.monsterSaveRoot)&&
       (!committed||Boolean(working.monsterSaveRoot)!==Boolean(committed.monsterSaveRoot)))
       throw Error('Monster save root changed during pending transaction');
     if((working.eidolonWeaponLink||committed?.eidolonWeaponLink)&&
       (!committed||Boolean(working.eidolonWeaponLink)!==Boolean(committed.eidolonWeaponLink)))
       throw Error('Eidolon weapon link changed during pending transaction');
     if((working.wornSkillState?.sharedOwner||committed?.wornSkillState?.sharedOwner)&&
       (!committed||Boolean(working.wornSkillState?.sharedOwner)!==Boolean(committed.wornSkillState?.sharedOwner)))
       throw Error('Shared skill ownership changed during pending transaction');
     if((working.wornSaveAcquisition||committed?.wornSaveAcquisition)&&
       (!committed||Boolean(working.wornSaveAcquisition)!==Boolean(committed.wornSaveAcquisition)))
       throw Error('Worn save acquisition changed during pending transaction');
   }
   if(p.rulesetVersion!==COMBAT_RULESET_VERSION||!p.request||!string(p.request.id)||ids.has(p.request.id)||!string(p.windowId)||
      !Array.isArray(p.choices)||!p.choices.length||!Array.isArray(p.decisions)||p.decisions.some(d=>d.windowId===p.windowId)||
      !p.action||!p.random?.source||value.outcome!=='active'||s.revision<=prior)throw Error('Unsupported or malformed pending transaction');
   if(p.choices.some(c=>!string(c.id)||!p.workingState.some(w=>w.id===c.reactorId)||c.decisionLabel!==undefined&&!string(c.decisionLabel)||c.decisionTargetId!==undefined&&(!string(c.decisionLabel)||!string(c.decisionTargetId)||!p.workingState.some(w=>w.id===c.decisionTargetId)))||new Set(p.choices.map(c=>c.id)).size!==p.choices.length)throw Error('Malformed reaction choices');
   validateEvents(p.request,p);new RecordedRandom(new SeededRandom(0),p.random);
 }
 if(expectedBattlefield)for(const actor of s.state){
  if(actor.effectiveCreatureTemplate!==undefined&&!projectEnemyTemplate(actor,expectedBattlefield))throw Error('Creature template differs from encounter placement');
 }
 const ammoHistoryIssue=publishedReloadHistoryIssue(s,expectedBattlefield,value.round)??strikeSplashHistoryIssue(s,expectedBattlefield,value.round);if(ammoHistoryIssue)throw Error(ammoHistoryIssue);
 return value;
}
export function loadEncounterCheckpoint(storage:CheckpointStorage,key:string,identity:string,expectedMonsterRoots?:ReadonlyMap<string,MonsterSaveRoot>,expectedWornAcquisitions?:ReadonlyMap<string,WornSaveAcquisition>,expectedWornSkills?:ReadonlyMap<string,EncounterWornSkillAuthority>,expectedEidolonWeapons?:ReadonlyMap<string,EidolonWeaponLink>,expectedArmor?:ReadonlyMap<string,EidolonArmorAuthority>,expectedRestrictedSpells?:RestrictedSpellAuthority,expectedBattlefield?:CombatEncounterData,expectedAncestries?:AncestryAuthority,expectedDiehard?:ReadonlyMap<string,DiehardAcquisition>,expectedAuras?:AuraCheckpointAuthority,expectedRegeneration?:RegenerationCheckpointBinding,expectedOwnedResources?:OwnedResourceCheckpointAuthority,expectedComposition?:EffectComponentCheckpointAuthority<Combatant[]>,expectedCarried?:CarriedItemAuthority):CheckpointLoad{
 try{const raw=storage.getItem(key);return raw===null?{status:'empty'}:{status:'loaded',value:decodeEncounterCheckpoint(raw,identity,expectedMonsterRoots,expectedWornAcquisitions,expectedWornSkills,expectedEidolonWeapons,expectedArmor,expectedRestrictedSpells,expectedBattlefield,expectedAncestries,expectedDiehard,expectedAuras,expectedRegeneration,expectedOwnedResources,expectedComposition,expectedCarried)};}
 catch(e){return {status:'invalid',reason:e instanceof Error?e.message:String(e)};}
}
export function saveEncounterCheckpoint(storage:CheckpointStorage,key:string,value:EncounterCheckpoint,expectedMonsterRoots?:ReadonlyMap<string,MonsterSaveRoot>,expectedWornAcquisitions?:ReadonlyMap<string,WornSaveAcquisition>,expectedWornSkills?:ReadonlyMap<string,EncounterWornSkillAuthority>,expectedEidolonWeapons?:ReadonlyMap<string,EidolonWeaponLink>,expectedArmor?:ReadonlyMap<string,EidolonArmorAuthority>,expectedRestrictedSpells?:RestrictedSpellAuthority,expectedBattlefield?:CombatEncounterData,expectedAncestries?:AncestryAuthority,expectedDiehard?:ReadonlyMap<string,DiehardAcquisition>,expectedAuras?:AuraCheckpointAuthority,expectedRegeneration?:RegenerationCheckpointBinding,expectedOwnedResources?:OwnedResourceCheckpointAuthority,expectedComposition?:EffectComponentCheckpointAuthority<Combatant[]>,expectedCarried?:CarriedItemAuthority){
 // Retain complete RNG and receipt history for replay protection.
 const raw=JSON.stringify(value);
 decodeEncounterCheckpoint(raw,value.identity,expectedMonsterRoots,expectedWornAcquisitions,expectedWornSkills,expectedEidolonWeapons,expectedArmor,expectedRestrictedSpells,expectedBattlefield,expectedAncestries,expectedDiehard,expectedAuras,expectedRegeneration,expectedOwnedResources,expectedComposition,expectedCarried);
 storage.setItem(key,raw);
}
