import {timberTreeCheckpointIssue} from './timberSentinelStock';
import {embeddedInjuryIssue} from './embeddedInjury';
import {validCreatureTemplate} from '../core/creatureTemplate';
import {shadowEnfeeblementIssue} from '../effects/cumulativeDecay';
import {extractElementCheckpointIssue} from './kineticistExtractElement';
import {shootingStarCheckpointIssue} from './magusShootingStar';
import {junctionCheckpointIssue} from './kineticistJunctions';
import {validConditionRecoveryRiders} from './conditionDependencies';
import {conditionInteractGrantValid} from './conditionInteractRecovery';
import {lodgedProjectileGrantValid} from './lodgedProjectile';
import {impalementGrantValid,linkedImpalementParent} from './impalement';
import {stagedEquipmentProfile} from './stagedEquipmentModifiers';
import {checkMedicineExpiry} from './encounterCheckpointIdentity';
import {proudCheckpointIssue} from './combatConditionModifiers';
import {springTrapCheckpointIssue} from './gunslingerInitiativeDeeds';
import {pincerCheckpointIssue,commanderTrainingCheckpointIssue} from './commanderTacticAuthority';
import {persistentAfflictionIssue} from './afflictionConditions';
import { carriedItemCheckpointIssue,type CarriedItemAuthority } from '../../combatCarriedItems';
import {weaponParryIssue} from '../traits/weaponParry';
import {validateEffectCheckpointInventory,type EffectComponentState,type EffectComponentCheckpointAuthority} from '../effects/effectComponentState';
import {ownedMonsterBurrowSpeed} from './publishedMonsterSpeeds';
import {containmentCheckpointIssue} from './publishedSwallowWhole';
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
const integer=(x:unknown,min=0):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min;
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const string=(x:unknown):x is string=>typeof x==='string'&&x.length>0;

export function checkState(value:unknown,expectedMonsterRoots?:ReadonlyMap<string,MonsterSaveRoot>,expectedWornAcquisitions?:ReadonlyMap<string,WornSaveAcquisition>,expectedWornSkills?:ReadonlyMap<string,EncounterWornSkillAuthority>,expectedEidolonWeapons?:ReadonlyMap<string,EidolonWeaponLink>,expectedArmor?:ReadonlyMap<string,EidolonArmorAuthority>,expectedRestrictedSpells?:RestrictedSpellAuthority,expectedAncestries?:AncestryAuthority,allowReviewedAuras=false):asserts value is Combatant[]{
 if(!Array.isArray(value)||!value.length)throw Error('Missing combatants');
 const ids=new Set<string>();
 for(const c of value){
   if(!object(c)||!string(c.id)||ids.has(c.id)||!string(c.name)||!['pc','enemy','ally'].includes(String(c.side))||
      ![c.x,c.y,c.zFt,c.currentHp,c.maxHp,c.tempHp,c.actionsRemaining,c.attacksThisTurn].every(n=>typeof n==='number'&&Number.isFinite(n))||
      !Array.isArray(c.conditions)||!Array.isArray(c.weapons)||typeof c.reactionAvailable!=='boolean')throw Error('Malformed combatant');
   if(c.burrowDepthFt!==undefined&&(c.burrowDepthFt!==5||!ownedMonsterBurrowSpeed(c as unknown as Combatant)))throw Error('Invalid source-owned burrow layer');
   if(c.effectiveCreatureTemplate!==undefined&&(c.side!=='enemy'||!string(c.sourceEnemyId)||!validCreatureTemplate(c.effectiveCreatureTemplate)))throw Error('Malformed effective creature template');
   if(c.battleMedicineUntilRound!==undefined&&(!object(c.battleMedicineUntilRound)||Object.entries(c.battleMedicineUntilRound).some(([id,expiry])=>!string(id)||!integer(expiry,2))))throw Error('Malformed Battle Medicine immunity');
   const conditions=c.conditions;
   if(conditions.some(k=>(k.name==='Impaled'||k.impalement!==undefined)&&(!impalementGrantValid(k)||conditions.filter(j=>j.applicationId===k.applicationId).length!==1)))throw Error('Invalid source-owned impalement grant');
   if(conditions.some(k=>k.expiresWithCondition?.name==='Impaled'&&(!linkedImpalementParent(k,conditions)||k.applicationId!==k.expiresWithCondition.applicationId+':grounded'||k.sourceId!==k.expiresWithCondition.sourceId||k.spellDC!==linkedImpalementParent(k,conditions)?.spellDC)))throw Error('Invalid linked impalement restraint');
   if(conditions.some(k=>(k.name==='Lodged Projectile'||k.lodgedProjectile!==undefined)&&(!lodgedProjectileGrantValid(k)||conditions.filter(j=>j.applicationId===k.applicationId).length!==1)))throw Error('Invalid lodged projectile grant');
   if(conditions.some(k=>k.interactRecovery!==undefined&&!conditionInteractGrantValid(k)))throw Error('Invalid source-owned Interact condition grant');
   if(conditions.some(k=>k.conditionValueMode!==undefined&&(k.conditionValueMode!=='additive'||k.name!=='Clumsy'||k.value!==1||k.interactRecovery!=='self-athletics'||!conditionInteractGrantValid(k))))throw Error('Invalid additive condition grant');
   if(conditions.some(k=>!validConditionRecoveryRiders(k)))throw Error('Invalid source-owned condition recovery or Speed rider');
   const shadowIssue=shadowEnfeeblementIssue(conditions);if(shadowIssue)throw Error(shadowIssue);
   const afflictionIssue=persistentAfflictionIssue(conditions,c.id);if(afflictionIssue)throw Error(afflictionIssue);
   const injuryIssue=embeddedInjuryIssue(conditions);if(injuryIssue)throw Error(injuryIssue);
   ids.add(c.id);
 }
 for(const [id,profiles] of expectedRestrictedSpells??[]){
   if(profiles.size&&!ids.has(id))throw Error('Restricted spell acquisition owner missing from encounter');
 }
 if(expectedArmor||value.some(c=>c.eidolonFeatureSourceId!==undefined||c.dragonBreathChoice!==undefined)){const issue=eidolonArmorAuthorityIssue(value as Combatant[],expectedArmor??new Map());if(issue)throw Error(issue);}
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
   if(c.sourceScopedEffects!==undefined){const issue=scopedInventoryIssue(c.sourceScopedEffects,c.id)??weaponParryIssue(c)??pincerCheckpointIssue(value as Combatant[],c)??springTrapCheckpointIssue(c)??commanderTrainingCheckpointIssue(value as Combatant[],c)??proudCheckpointIssue(value as Combatant[],c);if(issue)throw Error(issue);}
   const junctionIssue=timberTreeCheckpointIssue(c)??junctionCheckpointIssue(c)??extractElementCheckpointIssue(value as Combatant[],c)??shootingStarCheckpointIssue(value as Combatant[],c);if(junctionIssue)throw Error(junctionIssue);
   if(c.abilityResources!==undefined){const issue=validateAbilityResourceState(c.abilityResources,c.id);if(issue)throw Error(issue);}
   if(c.compiledEffects!==undefined){
     const state=c.compiledEffects;
     // Only the independently validated aura roster may authorize these children.
     const auraIds=allowReviewedAuras?new Set(state.groups.filter((g:import('../effects/compiledEffects').CompiledEffectGroup)=>g.auraParent).map((g:import('../effects/compiledEffects').CompiledEffectGroup)=>g.id)):new Set<string>();
     const ordinary=auraIds.size?{...state,groups:state.groups.filter((g:import('../effects/compiledEffects').CompiledEffectGroup)=>!auraIds.has(g.id)),modifiers:state.modifiers.filter((m:{groupId:string})=>!auraIds.has(m.groupId))}:state;
     const issue=validateLiveCompiledEffects(ordinary,c.id,ids);if(issue)throw Error(issue);
   }
 }
 const holdIssue=holdModifiersCheckpointIssue(value as Combatant[])??containmentCheckpointIssue(value as Combatant[]);if(holdIssue)throw Error(holdIssue);
}
