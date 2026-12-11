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
type AuraCheckpointAuthority=ReviewedAuraAuthority|IntrinsicAuraCheckpointAuthority|PaidAuraCheckpointAuthority;
import {regenerationCheckpointIssue,type RegenerationCheckpointAuthority} from './regeneration';
import {ownedResourceCheckpointIssue,type OwnedResourceCheckpointAuthority} from './combatOwnedResources';
import type {EffectGroup} from '../effects/effectGroups';
import {wispVisibilityIssue} from './wispVisibility';
import {validateAbilityResourceState,abilityResourceCheckpointIssue} from './abilityResources';
import {isValidEffectDuration} from '../effects/durations';
import {liveThrallCheckpointIssue} from './thrallLifecycle';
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
function checkState(value:unknown,expectedMonsterRoots?:ReadonlyMap<string,MonsterSaveRoot>,expectedWornAcquisitions?:ReadonlyMap<string,WornSaveAcquisition>,expectedWornSkills?:ReadonlyMap<string,EncounterWornSkillAuthority>,expectedEidolonWeapons?:ReadonlyMap<string,EidolonWeaponLink>,expectedArmor?:ReadonlyMap<string,EidolonArmorAuthority>,expectedRestrictedSpells?:RestrictedSpellAuthority,expectedAncestries?:AncestryAuthority,allowReviewedAuras=false):asserts value is Combatant[]{
 if(!Array.isArray(value)||!value.length)throw Error('Missing combatants');
 const ids=new Set<string>();
 for(const c of value){
   if(!object(c)||!string(c.id)||ids.has(c.id)||!string(c.name)||!['pc','enemy','ally'].includes(String(c.side))||
      ![c.x,c.y,c.zFt,c.currentHp,c.maxHp,c.tempHp,c.actionsRemaining,c.attacksThisTurn].every(n=>typeof n==='number'&&Number.isFinite(n))||
      !Array.isArray(c.conditions)||!Array.isArray(c.weapons)||typeof c.reactionAvailable!=='boolean')throw Error('Malformed combatant');
   if(c.battleMedicineUntilRound!==undefined&&(!object(c.battleMedicineUntilRound)||Object.entries(c.battleMedicineUntilRound).some(([id,expiry])=>!string(id)||!integer(expiry,2))))throw Error('Malformed Battle Medicine immunity');
   const afflictionIssue=persistentAfflictionIssue(c.conditions,c.id);if(afflictionIssue)throw Error(afflictionIssue);
   ids.add(c.id);
 }
 for(const [id,profiles] of expectedRestrictedSpells??[]){
   if(profiles.size&&!ids.has(id))throw Error('Restricted spell acquisition owner missing from encounter');
 }
 if(expectedArmor){const issue=eidolonArmorAuthorityIssue(value as Combatant[],expectedArmor);if(issue)throw Error(issue);}
 // Validate linked inventory in both snapshots.
 for(const [id,proof] of expectedWornAcquisitions??[]){
   if(proof.companionId&&!value.some(c=>c.id===id&&c.wornSaveAcquisition!==undefined))
     throw Error('Missing expected linked save acquisition');
 }
 for(const [id,proof] of expectedWornSkills??[]){
   if(proof.ordinary){
     if(!value.some(c=>c.id===id))throw Error('Missing expected ordinary worn skill owner');
     continue;
   }
   if(!value.some(c=>c.id===id&&c.wornSkillState?.sharedOwner!==undefined))
     throw Error('Missing expected linked skill acquisition');
 }
 for(const [id] of expectedEidolonWeapons??[]){
   if(!value.some(c=>c.id===id&&c.eidolonWeaponLink!==undefined))
     throw Error('Missing expected linked weapon acquisition');
 }
 for(const c of value){
   const ancestryIssue=ancestryAuthorityIssue(c,expectedAncestries);if(ancestryIssue)throw Error(ancestryIssue);
   const sharedOwnerIds=[c.wornSaveAcquisition?.companionId?c.wornSaveAcquisition.characterId:undefined,
     c.wornSkillState?.sharedOwner?.characterId,c.eidolonWeaponLink?.characterId].filter(id=>id!==undefined);
   // Validate linked claims against the actor graph.
   for(const ownerId of sharedOwnerIds){
     if(!string(ownerId)||c.masterCombatantId!=='comb-pc-'+ownerId||
       !value.some(owner=>owner.id===c.masterCombatantId&&owner.side==='pc'&&
         owner.sourceCharacterId===ownerId&&!owner.masterCombatantId))
       throw Error('Missing or invalid linked equipment master');
   }
   if(c.monsterSaveRoot!==undefined){
     if(!expectedMonsterRoots)throw Error('Monster save root requires authoritative encounter placement');
     const issue=monsterSaveOwnershipIssue(c,expectedMonsterRoots);if(issue)throw Error(issue);
   }
   if(c.wornSaveAcquisition!==undefined){
     if(!expectedWornAcquisitions)throw Error('Worn save acquisition requires authoritative character sheet');
     const issue=wornSaveOwnershipIssue(c,expectedWornAcquisitions);if(issue)throw Error(issue);
   }
   const ordinarySkillIssue=ordinaryWornSkillIssue(c,expectedWornSkills);if(ordinarySkillIssue)throw Error(ordinarySkillIssue);
   if(c.wornSkillState?.sharedOwner!==undefined||(c.companionKind==='eidolon'&&c.wornSkillState!==undefined)){
     if(!expectedWornSkills)throw Error('Shared skill ownership requires authoritative character sheet');
     const issue=sharedEidolonSkillIssue(c,expectedWornSkills);if(issue)throw Error(issue);
   }
   if(c.eidolonWeaponLink!==undefined){
     if(!expectedEidolonWeapons)throw Error('Eidolon weapon link requires authoritative character sheet');
     const issue=eidolonWeaponLinkIssue(value as Combatant[],c as Combatant,expectedEidolonWeapons);if(issue)throw Error(issue);
   }
   if(c.preparedAidAssuranceSkill!==undefined&&(!AID_ASSURANCE_SKILLS.some(s=>s===c.preparedAidAssuranceSkill)||!c.preparedAidForId||c.id===c.preparedAidForId||!value.some(t=>t.id===c.preparedAidForId&&t.side===c.side)||!preparedAidAssurance(c,c.preparedAidAssuranceSkill)))throw Error('Invalid prepared Aid Assurance');
   const restrictedIssue=restrictedSpellCheckpointIssue(c,expectedRestrictedSpells);if(restrictedIssue)throw Error(restrictedIssue);
   const wispIssue=wispVisibilityIssue(c as Combatant,ids);if(wispIssue)throw Error(wispIssue);
   if(c.temporaryHpTurnDuration!==undefined&&(!isValidEffectDuration(c.temporaryHpTurnDuration)||
     c.temporaryHpTurnDuration.kind!=='turns'||Object.keys(c.temporaryHpTurnDuration).length!==4||
     !string(c.temporaryHpSource)||c.tempHp<=0))throw Error('Malformed temporary HP duration');
   if(c.sourceScopedEffects!==undefined){const issue=scopedInventoryIssue(c.sourceScopedEffects,c.id)??weaponParryIssue(c)??pincerCheckpointIssue(value as Combatant[],c)??springTrapCheckpointIssue(c)??commanderTrainingCheckpointIssue(value as Combatant[],c);if(issue)throw Error(issue);}
   if(c.abilityResources!==undefined){const issue=validateAbilityResourceState(c.abilityResources,c.id);if(issue)throw Error(issue);}
   if(c.compiledEffects!==undefined){
     const state=c.compiledEffects;
     // Only the independently validated aura roster may authorize these children.
     const auraIds=allowReviewedAuras?new Set(state.groups.filter((g:import('../effects/compiledEffects').CompiledEffectGroup)=>g.auraParent).map((g:import('../effects/compiledEffects').CompiledEffectGroup)=>g.id)):new Set<string>();
     const ordinary=auraIds.size?{...state,groups:state.groups.filter((g:import('../effects/compiledEffects').CompiledEffectGroup)=>!auraIds.has(g.id)),modifiers:state.modifiers.filter((m:{groupId:string})=>!auraIds.has(m.groupId))}:state;
     const issue=validateLiveCompiledEffects(ordinary,c.id,ids);if(issue)throw Error(issue);
   }
 }
 const holdIssue=holdModifiersCheckpointIssue(value as Combatant[]);if(holdIssue)throw Error(holdIssue);
}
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
 validateRevision(s.revision);checkState(s.state,expectedMonsterRoots,expectedWornAcquisitions,expectedWornSkills,expectedEidolonWeapons,expectedArmor,expectedRestrictedSpells,expectedAncestries,!!expectedAuras);
 if(!expectedCarried&&s.state.some(c=>stagedEquipmentProfile(c.conditions)))throw Error('Equipment AC cap requires authoritative encounter inventory');
 if(expectedCarried){const issue=carriedItemCheckpointIssue(s.state,expectedCarried);if(issue)throw Error(issue);}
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
 const thrallIssue=liveThrallCheckpointIssue(s.state,expectedBattlefield,expectedBattlefield?projectBattlefieldTiles(expectedBattlefield,s.receipts,s.state):undefined);if(thrallIssue)throw Error(thrallIssue);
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
   checkState(p.workingState,expectedMonsterRoots,expectedWornAcquisitions,expectedWornSkills,expectedEidolonWeapons,expectedArmor,expectedRestrictedSpells,expectedAncestries);
   validateCombatTerrainHistory(s.state,s.receipts,expectedBattlefield,p.workingState);
   const pendingThrallIssue=liveThrallCheckpointIssue(p.workingState,expectedBattlefield,expectedBattlefield?projectBattlefieldTiles(expectedBattlefield,s.receipts,p.workingState):undefined);if(pendingThrallIssue)throw Error(pendingThrallIssue);
   if(!expectedCarried&&p.workingState.some(c=>stagedEquipmentProfile(c.conditions)))throw Error('Pending equipment AC cap requires authoritative encounter inventory');
   if(expectedCarried){const issue=carriedItemCheckpointIssue(p.workingState,expectedCarried);if(issue)throw Error(issue);}
   const regenIssue=regenerationCheckpointIssue(p.workingState,expectedBattlefield?.id,regenerationAuthority,true);if(regenIssue)throw Error(regenIssue);
   const ownedIssue=ownedResourceCheckpointIssue(p.workingState,expectedOwnedResources,true);if(ownedIssue)throw Error(ownedIssue);
   if(p.workingState.some(c=>c.orcFerocityChoice!==undefined))throw Error('Unexpected pending Ferocity choice');
   for(const id of expectedDiehard?.keys()??[])if(!p.workingState.some(c=>c.id===id))throw Error('Missing Diehard owner');
   for(const c of p.workingState){const diehardIssue=diehardCheckpointIssue(c,expectedDiehard);if(diehardIssue)throw Error(diehardIssue);checkMedicineExpiry(c,value.round);const resourceIssue=abilityResourceCheckpointIssue(c.abilityResources,c.id,value.round,expectedBattlefield?.id);if(resourceIssue)throw Error(resourceIssue);const stockIssue=npcCombatStockIssue(c,expectedBattlefield?.id,value.round)??publishedReloadCheckpointIssue(c);if(stockIssue)throw Error(stockIssue);}
   // Pending actions cannot change creature roots.
   for(const working of p.workingState){
     const committed=s.state.find(c=>c.id===working.id);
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
   if(p.choices.some(c=>!string(c.id)||!p.workingState.some(w=>w.id===c.reactorId))||new Set(p.choices.map(c=>c.id)).size!==p.choices.length)throw Error('Malformed reaction choices');
   validateEvents(p.request,p);new RecordedRandom(new SeededRandom(0),p.random);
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
