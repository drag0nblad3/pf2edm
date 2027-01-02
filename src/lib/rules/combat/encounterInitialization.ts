import {fieldedCompanions} from '../../activeCompanion';
import {SWIFT_GUARDIAN,TIMESTREAM,winsInitiativeTies,chosenInitiativeOption} from '../integration/initiativeFreeActions';
import {isShieldBroken} from './armorClass';
import {temporaryTalismanStock} from '../integration/talismanAffix';
import {esotericaScrolls} from '../spellcasting/scrollCasting';
import {borrowedLores} from '../../animistApparitions';
import {withAncestralMind} from '../spellcasting/psychicCantrips';
import {withCombinationForm} from '../../inventoryWeapon';
import {thrallSanctification} from '../integration/thrallLifecycle';
import {pilgrimTokenInitiativePriority} from '../exploration/pilgrimToken';
import {applyAfterYou} from '../integration/swashbucklerReactions';
import {chosenInitiativeCircumstance,applyHappenedBefore,applySwaggeringPanache,applyFavoredPrey,applyQuickTempered,applyOpeningStrides,initiativeRerollLimit,spendInitiativeReroll,settleOpeningInitiativeActions} from '../integration/initiativeFreeActions';
import {ownedArmorSpecializationResistances} from '../progression/armorSpecialization';
import {projectOwnedAncestrySize} from '../../ancestryMovement';
import {withTurnStartTriggers} from '../integration/turnStartTriggers';
import {loreInitiatives} from '../integration/loreInitiative';
import {assignDefaultInvestigation} from '../integration/investigatorLead';
import {bardedProfile} from "../../barding";
import {deployCavalry} from './enemyCavalry';
import {mountedDeployment} from './mountedPair';
import {grantTurnReactions} from '../integration/extraReactions';
import {projectEncounterAquaticPhysiology} from './aquaticPhysiology';
import {highestSlotRank} from '../../dailyResources';
import {encounterFamiliarFacts} from './encounterFamiliarFacts';
import { encounterFlagEffects } from './encounterFlagEffects';
import {nativeEidolonEvolutionStats,faithfulSteedTrait,acclimatedMountTerrain} from '../../pf2eCompanions';
import {applyAurochsOpeningInitiative,followExpertItemModifiers,followExpertStealth,repeatedOpeningCantrip,encounterScoutFacts,applyRepeatSpellPartyBuffs,applyEncounterOracularWarning} from './encounterExplorationSetup';
import {ownedArchetypeGrant,soloDancerAvailable} from '../imports/archetypeGrants';
import {grantCombatTemporaryHp} from '../integration/combatTemporaryHp';
import {timedConsumablePerceptionModifiers,timedConsumableSkillModifiers} from '../integration/timedConsumableEffects';
import {combatConditionCandidates,skillPenaltyTag} from '../integration/combatConditionModifiers';
import {projectCombatConditions} from '../integration/combatConditionProjection';
import {conditionModifiers} from '../effects/conditions';
import {lightHandCount,illuminationGrant} from '../integration/illumination';
import {constructCombatFacts} from '../integration/constructCompanion';
import {nativeArmorCheckProfile,nativeArmorSpeed,armorSkillCandidates,armorInitiativeCandidates} from '../../armorCheckRules';
import {wornArmorPropertyRunes} from '../../inventoryArmor';
import {armorPropertySkillCandidates} from '../integration/propertyRuneCatalog';
import {companionHp} from '../../campaigns/companionVitality';
import { familiarOwnerStatistics } from '../../characterCompanionStats';
import { ordinaryCombatItems,initialPackedDoseIds,packedEquipmentLinks,availableEncounterWeapons,availableEncounterShield } from '../../combatCarriedItems';
import {reconcileMutagenWeapons} from '../integration/mutagenWeapons';
import { combatBulkBasis,inventoryEncumbrance,INVENTORY_BULK_SOURCE } from '../../inventoryEncumbrance';
import {harmlesslyCuteInitiativeModifier} from '../../ancestryFeatEffects';
import {ancestryInitiativeModifiers} from '../../ancestryCombatPassives';
import {resolveVersatileChoices} from '../../versatileHeritageChoices';
import {ancestrySourceFacts} from '../../characterSourceFacts';
import {versatileActorTraits,versatileHeritage,versatileHeritageAllowed} from '../../../data/characterBuilder/versatileHeritages';
import { sheetItemActivators } from '../spellcasting/itemActivators';
import { IMPLEMENT_HAND_ID, selectedImplement, resolveImplementWeapon, esotericLore } from '../integration/thaumaturge';
import { projectHeritageDiehard } from '../integration/ancestryAuthority';
import { characterAncestryResistances } from '../../ancestryHeritageRules';
import { ancestryWeaknesses } from '../../ancestryCombatPassives';
import {restoreMonsterHunterRewards} from '../integration/monsterHunter';
import {wildernessSpotterInitiative,unnaturalWildernessInitiative,lowLevelSkillSources} from '../exploration/lowLevelSkillFeats';
import {projectExplorationTemporarySkill} from '../integration/temporaryMutagenSkills';
import { encounterEnemySpawns, spawnEncounterEnemies, applyPostSpawnExploration, finalizeEncounterInitiative } from './encounterEnemies';
import {settleOpeningDemoralize} from '../integration/openingDemoralize';
import { archetypeChampionCause, ownsArchetypeChampionsReaction, ownsDevotedBlessing, resolveChampionCause } from '../progression/champion';
import {expectedDiehardAcquisitions,deathThreshold} from '../integration/dyingState';
import { expectedEidolonWeaponLinks, refreshEidolonWeaponLinks } from '../imports/eidolonWeaponLink';
import { expectedEidolonArmor } from '../imports/eidolonEquipment';

import { projectWornItemStatistics, projectWornSaveState, projectWornSkillState, wornSkillModifiers, expectedWornSaveAcquisitions, expectedSharedEidolonSkills } from '../imports/wornItemModifiers';
import { resolveInitiativeModifier, type InitiativeStatistic, type NativeInitiativeObservation } from '../imports/runtimeModifiers';
import {alwaysReadyInitiative} from '../imports/archetypeGrants';
import { selectReviewedInitiative, type ReviewedInitiativeAuthority, type InitiativeSelection } from '../integration/reviewedInitiativeReplacement';
import { classFeatAttacks } from '../integration/classFeatAttacks';
import { bestialRageWeapons } from '../integration/bestialRage';
import { playerClassFeatures } from '../../playerRules';
import { initialHeldEquipmentFromSheet as initHeld } from '../../inventoryState';
import { resolveEquipmentReference } from '../../equipmentCompendium';
import { explicitlyDowned, attackProfRankFor, hasCritSpecializationFor, encounterArmorFacts, encounterPartyDailyResources, encounterPlayerSpecials, encounterImplementFacts, settleClassInitiative, classEquipmentFacts } from './encounterPartyFacts';
import {innovationWeaponTraits} from '../integration/inventorInnovation';
import { classifyNativeClassFeature, acquiredClassFeatureEdges } from '../../compendium/classFeatureIdentity';

import { CharacterSheet, Combatant, CombatEncounterData, ConditionInstance, MapLightSource, WeaponAttack } from '../../../types/pf2e';
import { rollD20 } from '../../pf2eRules';
import {dieRollerFromRandom} from '../resolution/checks';
import type {RandomSource} from '../core/contracts';
import type {NumericModifier} from '../resolution/modifiers';
import type { ProficiencyRank, SkillKey } from '../../../types/pf2e';

import { isLegacyCodeArtUrl, resolveGeneratedTokenUrl } from '../../../data/tokenAssets';
import { resolveCompanionSpriteUri } from '../../../data/companionSpriteMetadata';
import { buildTileMap, getTileElevationFt, defaultAncestrySize } from './gridGeometry';
import { addOrUpdateCondition } from './conditionState';
import { safeAnchor, startingAnchor } from './spawnPlacement';
import { advancedAlchemyConsumables, knownAlchemicalFormulas, hasAlchemicalSciences } from '../../alchemistClass';
import { buildChronicleBoonCondition } from '../../../data/campaigns/starstone/chronicleBoon';

import {ownedCheckModifiers} from '../imports/ownedCheckRules';
import type {EncounterInitResult} from './encounterInitResult';
export type {EncounterInitResult} from './encounterInitResult';

export { attackProfRankFor, hasCritSpecializationFor } from './encounterPartyFacts';

/** Sanctification chosen with the class, or granted by The Hallowed Dead or The Unholy Dead. */
const characterSanctification=(pc:CharacterSheet):string[]=>{
 const dead=thrallSanctification({side:'pc',className:pc.className,level:pc.level,feats:pc.feats});
 return pc.sanctification==='Holy'?['holy']:pc.sanctification==='Unholy'?['unholy']:dead?[dead]:[];
};
export function initializeEncounterWithExploration(
  party: CharacterSheet[],
  encounter: CombatEncounterData,
  worldFlags: string[],
  subtierTemplate: 'none' | 'weak' | 'elite' = 'none',
  reviewedInitiativeAuthority: readonly ReviewedInitiativeAuthority[] = [],
  random?:RandomSource,
  /** Characters who chose After You as initiative was about to be rolled. */
  afterYouIds:readonly string[]=[],
  /** Investigators' chosen leads (character id -> authored enemy index, -1 none). */
  leadPicks?:Readonly<Record<string,number>>,
  /** Initiative-trigger free actions chosen before rolling ("key:characterId"). */
  initiativeActions:readonly string[]=[]
): EncounterInitResult {
  const d20=random?()=>dieRollerFromRandom(random)(20):rollD20;
  const diehardAcquisitions=expectedDiehardAcquisitions(party);
  const wornSaveStates=new Map(party.map(pc=>[pc.id,projectWornSaveState(pc)]));
  const wornSaveAcquisitions=expectedWornSaveAcquisitions(party);
  const wornSkillStates=new Map(party.map(pc=>[pc.id,projectWornSkillState(pc)]));
  // A hood that is up helps whoever starts the fight unseen.
  const hoodStealth=(id:string)=>{const wornSkillState=wornSkillStates.get(id);return wornSkillState?.hoodUp?wornSkillModifiers({wornSkillState},'stealth')?.candidates??[]:[];};
  const sharedSkillStates=expectedSharedEidolonSkills(party);
  const eidolonWeaponLinks=expectedEidolonWeaponLinks(party);
  const eidolonArmor=expectedEidolonArmor(party);
  party=party.map(projectWornItemStatistics);
  party=party.map(pc=>encounterPartyDailyResources(pc,party));
  const tileMap = buildTileMap(encounter.terrainTiles);
  const flagSet = new Set(worldFlags);
  let combatants: Combatant[] = [];
  const explorationLogs: Array<{ actorName: string; summary: string; detail: string }> = [];
  const extraLightSources: MapLightSource[] = [];
  const initiativeObservations: NativeInitiativeObservation[] = [];
  const initiativeSettlements: EncounterInitResult['initiativeSettlements'] = [];

  const { bonusInit, startBlessed, enemiesOffGuard, removeConstructRes } = encounterFlagEffects(encounter, flagSet);

  const {mobileParty,partyScoutBonus,avoidNoticeExpert}=encounterScoutFacts(party,explorationLogs);

  const avoidNoticeRolls: Array<{ combatantId: string; pcName: string; stealthTotal: number }> = [];
  const repeatSpellPartyBuffs: Array<{ name: 'Courageous' | 'Blessed'; casterName: string }> = [];

  const openingEnemyTraits=encounter.enemies.filter(e=>encounterEnemySpawns(e,flagSet)).map(e=>e.traits);
  party.forEach((pc, idx) => {
    // Heroes beyond the map's own squares gather beside the first one.
    const intended = encounter.pcSpawns[idx] ?? encounter.pcSpawns[0] ?? {
      x: Math.min(encounter.gridWidth - 2, 10 + idx),
      y: encounter.gridHeight - 3,
    };

    const size=projectOwnedAncestrySize(pc.ancestry,pc.feats,pc.level,pc.size??defaultAncestrySize(pc.ancestry));
    const spawn=startingAnchor({...intended,size},encounter,tileMap,combatants);
    if(!spawn)throw new Error('No legal spawn space for '+pc.name);
    const downed=explicitlyDowned(pc),activity=mobileParty.includes(pc)?pc.explorationActivity:undefined;
    const gladiator=encounter.hasSpectators===true&&!downed&&ownedArchetypeGrant({...pc,side:'pc'},'gladiator');
    let conditions: ConditionInstance[] = (pc.persistentConditions ?? []).filter(c=>c.sourceId!==INVENTORY_BULK_SOURCE).map(c=>({...c}));
    const burden=inventoryEncumbrance(pc);if(burden)conditions=addOrUpdateCondition(conditions,burden);
    if(downed)conditions=addOrUpdateCondition(addOrUpdateCondition(conditions,{name:'Unconscious'}),{name:'Prone'});
    const chronicleBoon = buildChronicleBoonCondition(pc, worldFlags);
    if (chronicleBoon) {
      conditions.push(chronicleBoon);
    }
    const apConditions = encounter.partyStartingConditions?.[pc.id];
    if (apConditions?.length) {
      for (const cond of apConditions) {
        conditions.push({ ...cond });
      }
    }
    if (startBlessed) {
      conditions.push({ name: 'Blessed', durationRounds: 3 });
    }

    // Scout, flag and Follow the Expert don't stack.
    let initCircBonus = partyScoutBonus(pc.id);
    if (bonusInit) initCircBonus = Math.max(initCircBonus, 2);
    if(!downed)initCircBonus=Math.max(initCircBonus,chosenInitiativeCircumstance(mobileParty,initiativeActions,pc));

    const armorCheck=nativeArmorCheckProfile(pc);
    const armorPropertyRunes=wornArmorPropertyRunes(pc);
    let initiativeStatistic:Combatant['initiativeStatistic']='perception';
    const regionBonus=downed?[]:unnaturalWildernessInitiative(pc,encounter.naturalRegion,openingEnemyTraits);
    const lastwallBonus=downed?[]:alwaysReadyInitiative({...pc,side:'pc'},openingEnemyTraits);
    let detectionInitiativeDelta=0,rerolledInitiative=false;
    const initiativeResult=(base:number,circ:number,statistic:InitiativeStatistic,contextualItems:readonly NumericModifier[],region:readonly NumericModifier[])=>{
      const ancestryActor={id:`comb-pc-${pc.id}`,sourceCharacterId:pc.id,side:'pc' as const,playerAncestry:pc.ancestry,playerHeritage:pc.heritage,level:pc.level,feats:pc.feats};
      const cute=harmlesslyCuteInitiativeModifier(ancestryActor,statistic);
      const twitchy=ancestryInitiativeModifiers(ancestryActor,statistic);
      const owner={id:`comb-pc-${pc.id}`,side:'pc' as const,conditions,className:pc.className,playerSubclass:pc.subclass,playerSpecials:pc.specials};
      const skill=statistic==='warfare-lore'?undefined:statistic==='perception'?undefined:statistic;
      const conditionCandidates=statistic==='perception'?conditionModifiers(projectCombatConditions(owner),{kind:'check',selector:'perception',attribute:'wis',initiative:true}):skill?combatConditionCandidates(owner,skillPenaltyTag(skill)):combatConditionCandidates(owner,'skill-mental','int');
      const dose=statistic==='perception'?timedConsumablePerceptionModifiers(conditions,false):timedConsumableSkillModifiers(conditions,skill??'lore','initiative');
      const armorRuneCandidates=statistic==='stealth'?armorPropertySkillCandidates(armorPropertyRunes,'stealth'):[];
      const included=(dose.some(m=>m.type==='item')||contextualItems.some(m=>m.type==='item')||conditionCandidates.some(m=>m.type==='item')||armorRuneCandidates.some(m=>m.type==='item'))&&statistic!=='warfare-lore'?(wornSkillStates.get(pc.id)?.included[statistic]??0):0;
      return resolveInitiativeModifier(pc,base-included,[...region,...lastwallBonus,...conditionCandidates,...dose,...contextualItems,...armorRuneCandidates,...armorInitiativeCandidates(armorCheck,pc.attributes.str),...(included?[{source:'worn:'+statistic,type:'item' as const,value:included}]:[]),{source:'encounter:initiative',type:'circumstance',value:circ},...(cute?[cute]:[]),...twitchy,...ownedCheckModifiers({...pc,side:'pc'},{kind:statistic==='perception'?'perception':'skill',statistic:statistic==='warfare-lore'?'lore':statistic,initiative:true}),...(statistic==='stealth'?armorSkillCandidates(armorCheck,pc.attributes.str,'stealth'):[])],statistic);
    };
    const initiative=(base:number,circ:number,statistic:InitiativeStatistic='perception',contextualItems:readonly NumericModifier[]=[])=>{
      initiativeStatistic=statistic;
      // Chronoskimmer: a stable timestream counts as 10, an unstable one as 19 or 1 (DC 11 flat check).
      const stream=downed?undefined:chosenInitiativeOption(initiativeActions,pc,TIMESTREAM)?.option;
      let die=stream==='stabilize'?10:stream==='destabilize'?d20()>=11?19:1:d20();
      const limit=downed||stream?undefined:initiativeRerollLimit(initiativeActions,pc);
      if(limit!==undefined&&die<=limit){
        const again=d20();
        explorationLogs.push({actorName:pc.name,summary:'Initiative · Sense for Trouble',detail:"Cat's Luck rerolls a "+die+' and gets '+again+': '+Math.max(die,again)+' counts.'});
        die=Math.max(die,again);rerolledInitiative=true;
      }
      if(stream)explorationLogs.push({actorName:pc.name,summary:'Initiative · Chronoskimmer',detail:stream==='stabilize'?'A stable timestream: 10 instead of a roll.':'An unstable timestream: '+die+' instead of a roll.'});
      const result=initiativeResult(base,circ,statistic,contextualItems,regionBonus);
      detectionInitiativeDelta=statistic==='stealth'&&regionBonus.length?result.total-initiativeResult(base,circ,statistic,contextualItems,[]).total:0;
      const total=die+result.total;
      const observation={characterId:pc.id,combatantId:`comb-pc-${pc.id}`,statistic,die,total,result};
      initiativeObservations.push(observation);
      const selection=selectReviewedInitiative(pc,observation,reviewedInitiativeAuthority);
      initiativeSettlements.push({characterId:pc.id,combatantId:observation.combatantId,selection});
      return selection.total;
    };
    let initBaseMod = pc.perception;
    let rolledInitTotal: number;

    if(activity==='Solo Dancer Initiative'&&!downed&&soloDancerAvailable({...pc,side:'pc'},pc.skills?.performance?.profRank)&&Number.isFinite(pc.skills?.performance?.modifier)){
      rolledInitTotal=initiative(pc.skills.performance.modifier,initCircBonus,'performance');
    }else if(activity==='Gladiator Performance Initiative'&&gladiator&&Number.isFinite(pc.skills?.performance?.modifier)){
      rolledInitTotal=initiative(pc.skills.performance.modifier,initCircBonus,'performance');
      explorationLogs.push({actorName:pc.name,summary:'Initiative · Gladiator Performance',detail:'Confirmed spectators allow Performance initiative.'});
    }else if(activity==='Deception Initiative (GM)'&&Number.isFinite(pc.skills?.deception?.modifier)){
      rolledInitTotal=initiative(pc.skills.deception.modifier,initCircBonus,'deception');
      explorationLogs.push({actorName:pc.name,summary:'Initiative · Deception (GM-approved)',detail:'Roll Deception for initiative; no Avoid Notice benefits.'});
    } else if (activity === 'Avoid Notice') {
      initBaseMod = pc.skills?.stealth?.modifier ?? pc.perception;
      rolledInitTotal = initiative(initBaseMod,initCircBonus,typeof pc.skills?.stealth?.modifier==='number'?'stealth':'perception',hoodStealth(pc.id));
      avoidNoticeRolls.push({
        combatantId: `comb-pc-${pc.id}`,
        pcName: pc.name,
        stealthTotal: rolledInitTotal-detectionInitiativeDelta,
      });
    } else if (activity === 'Follow the Expert') {
      if (avoidNoticeExpert && avoidNoticeExpert.id !== pc.id) {
        const {effectiveStealth,totalCirc}=followExpertStealth(pc,avoidNoticeExpert,initCircBonus);
        rolledInitTotal = initiative(effectiveStealth,totalCirc,'stealth',[...followExpertItemModifiers(pc),...hoodStealth(pc.id)]);
        avoidNoticeRolls.push({
          combatantId: `comb-pc-${pc.id}`,
          pcName: pc.name,
          stealthTotal: rolledInitTotal-detectionInitiativeDelta,
        });
        explorationLogs.push({
          actorName: pc.name,
          summary: `Exploration · Follow the Expert (${avoidNoticeExpert.name})`,
          detail: `${pc.name} shadows ${avoidNoticeExpert.name}’s lead, rolling Stealth (${rolledInitTotal}, +${totalCirc} circ) for Initiative.`,
        });
      } else {
        rolledInitTotal = initiative(pc.perception,initCircBonus);
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Follow the Expert (no expert to follow)',
          detail: `${pc.name} had no expert ally using Avoid Notice to follow, so it grants no bonus.`,
        });
      }
    } else {
      const survival=projectExplorationTemporarySkill(pc,'survival')?.base??pc.skills?.survival?.modifier;
      if(!downed&&wildernessSpotterInitiative(pc,encounter.naturalRegion)&&Number.isSafeInteger(survival)&&
       initiativeResult(survival!,initCircBonus,'survival',[],regionBonus).total>initiativeResult(initBaseMod,initCircBonus,'perception',[],regionBonus).total){
        rolledInitTotal=initiative(survival!,initCircBonus,'survival');
        explorationLogs.push({actorName:pc.name,summary:'Initiative · Wilderness Spotter',detail:'Survival replaces Perception in the selected natural terrain.'});
      }else rolledInitTotal = initiative(initBaseMod,initCircBonus);
    }

    if (activity === 'Defend') {
      if (pc.shield&&availableEncounterShield(pc)&&!isShieldBroken(pc.shield)) {
        conditions.push({ name: 'Shield Raised', durationRounds: 1, expiresAt: 'start' });
        explorationLogs.push({
          actorName: pc.name,
          summary: `Exploration · Defend (${pc.shield.name} Raised)`,
          detail: `${pc.name} enters combat with ${pc.shield.name} already raised (+${pc.shield.acBonus} circ AC).`,
        });
      } else {
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Defend (no usable shield)',
          detail: `${pc.name} has no usable shield to hold raised, so Defend has no effect.`,
        });
      }
    }

    if (activity === 'Repeat a Spell') {
      const cantrip=repeatedOpeningCantrip(pc);
      if (cantrip==='shield') {
        conditions.push({ name: 'Shield Raised', durationRounds: 1, expiresAt: 'start' });
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Repeat a Spell (Shield)',
          detail: `${pc.name} keeps casting Shield, so it is up when combat starts (+1 circumstance AC until their first turn).`,
        });
      } else if (cantrip==='light') {
        extraLightSources.push({
          id: `exp-light-${pc.id}`,
          magical: true,
          label: `${pc.name}’s Light`,
          x: spawn.x,
          y: spawn.y,
          brightRadiusFt: 20,
          dimRadiusFt: 40,
          attachedToCombatantId: `comb-pc-${pc.id}`,
        });
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Repeat a Spell (Light)',
          detail: `${pc.name} maintains an active Light cantrip (20-ft bright / 40-ft dim illumination).`,
        });
      } else {
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Repeat a Spell',
          detail: `${pc.name} was repeating a cantrip with no lasting effect, so nothing carries into combat.`,
        });
      }
    }

    const armor=encounterArmorFacts(pc),{heavyArmor,wearingArmor:armored}=armor;
    // Native Speed excludes class bonuses; opaque imported totals may include them.
    const nativeClassLandSpeed=pc.source==='builder'
      ? pc.className==='Monk'&&!armored?'unarmored-monk' as const
        : pc.className==='Barbarian'?'barbarian' as const
        : pc.className==='Swashbuckler'?'swashbuckler' as const:undefined
      :undefined;
    const playerWeapons=availableEncounterWeapons(pc).map(base=>{const w=innovationWeaponTraits(pc,withCombinationForm(pc,base));
      const name=w.name.replace(/^\+\d+\s*/,'').replace(/^(?:major |greater )?striking\s+/i,'').trim();
      const item=resolveEquipmentReference(w.equipmentSourceId,[name],'weapon'),usage=item?.usage??'';
      const hands=usage==='held-in-two-hands'?2:usage==='held-in-one-hand'||usage==='held-in-one-plus-hands'?1:undefined;
      return {...w,handsRequired:w.handsRequired??hands,attackHands:w.attackHands??(usage==='held-in-one-plus-hands'?2:hands),loaded:true} as WeaponAttack;
    });
    const bestial=bestialRageWeapons(pc);
    playerWeapons.push(...bestial,...classFeatAttacks(pc));
    const thaumaturgeImplement=pc.className.trim().toLowerCase()==='thaumaturge'?selectedImplement([pc.subclass??'',...(pc.specials??[])]):undefined;
    const thaumaturgeImplementWeaponId=thaumaturgeImplement==='weapon'?resolveImplementWeapon(playerWeapons,pc.thaumaturgeImplementWeaponId):undefined;
    const held=initHeld(pc,playerWeapons);
    const occupied=Object.values(held.heldItemHands??{}).reduce((n,h)=>n+h,0);
    if(thaumaturgeImplement&&thaumaturgeImplement!=='weapon'){
      held.shieldHeld=false;
      const first=playerWeapons.find(w=>held.heldWeaponHands[w.id]===1);
      held.heldWeaponHands=occupied>=2?{}:first&&occupied===0?{[first.id]:1,[IMPLEMENT_HAND_ID]:1}:{[IMPLEMENT_HAND_ID]:1};
      held.freeHands=Math.max(0,2-occupied-Object.values(held.heldWeaponHands).reduce((n,h)=>n+h,0));
    }
    if(thaumaturgeImplementWeaponId){
      held.heldWeaponHands=occupied<2?{[thaumaturgeImplementWeaponId]:1}:{};held.shieldHeld=false;held.freeHands=Math.max(0,1-occupied);
    }
    const lightHands=lightHandCount(conditions);
    if(downed||held.freeHands<lightHands)conditions=conditions.filter(c=>!illuminationGrant(c)?.heldHands);
    else held.freeHands-=lightHands;
    const carriedItems=ordinaryCombatItems(pc),lentLores=borrowedLores(pc);
    combatants.push({
      id: `comb-pc-${pc.id}`,
      sourceCharacterId: pc.id,
      ...(pc.encounterCompiledEffects?{compiledEffects:structuredClone(pc.encounterCompiledEffects)}:{}),
      ...(pc.encounterScopedEffects?{sourceScopedEffects:structuredClone(pc.encounterScopedEffects)}:{}),
      playerAncestry: pc.ancestry,
      playerHeritage: pc.heritage,
      // A sanctified character gains the holy or unholy trait (Player Core).
      traits:[...versatileActorTraits(pc.ancestry,pc.heritage,pc.ancestryTraits??ancestrySourceFacts(pc.ancestry)?.traits??[]),...characterSanctification(pc)],
      voidHealing: (() => {
        const hasNudge = (pc.feats ?? []).some(f => f.name.trim().toLowerCase() === 'nudge the scales');
        if (hasNudge && pc.daily?.nudgeScalesAlignment === 'death') return true;
        if (hasNudge && pc.daily?.nudgeScalesAlignment === 'life') return false;
        return versatileHeritage(pc.heritage)?.voidHealing === true && versatileHeritageAllowed(pc.ancestry, pc.heritage);
      })(),
      ...(pc.ancestryManualReview?.length?{manualReview:[...pc.ancestryManualReview]}:{}),
      versatileChoices:resolveVersatileChoices(pc.heritage,pc.feats,pc.versatileChoices).choices,
      beastkinForm:versatileHeritage(pc.heritage)?.name==='Beastkin'&&versatileHeritageAllowed(pc.ancestry,pc.heritage)&&pc.versatileChoices?.inherentAnimal?'hybrid':undefined,
      heritageDiehard: projectHeritageDiehard(pc),
      diehardAcquisition: diehardAcquisitions.get(`comb-pc-${pc.id}`),
      name: pc.name,
      side: 'pc',
      level: pc.level,
      vision: pc.vision,
      explorationActivity: activity,
      x: spawn.x,
      y: spawn.y,
      zFt: getTileElevationFt(spawn.x, spawn.y, tileMap),
      maxHp: pc.maxHp,
      currentHp: downed?0:Math.max(1, pc.currentHp),
      tempHp: pc.tempHp,
      ac: pc.ac,
      speedFt: nativeArmorSpeed(pc,armorCheck),
      ...(armorCheck?{armorCheck}:{}),
      ...(armorPropertyRunes.length?{wornArmorPropertyRunes:armorPropertyRunes}:{}),
      ...(ancestryWeaknesses(pc).length?{weaknesses:ancestryWeaknesses(pc)}:{}),
      resistances: [
        ...characterAncestryResistances(pc),
        ...ownedArmorSpecializationResistances(pc),
        ...(encounter.partyStartingResistances?.[pc.id] ?? []),
      ],
      perception: pc.perception,
      initiative: rolledInitTotal,
      initiativeStatistic,
      naturalRegion:encounter.naturalRegion,
      saves: { ...pc.saves },
      wornSaveState:wornSaveStates.get(pc.id),
      wornSaveAcquisition:wornSaveAcquisitions.get(`comb-pc-${pc.id}`),
      wornSkillState:wornSkillStates.get(pc.id),
      skills: Object.fromEntries(
        Object.entries(pc.skills).map(([k, v]) => [k, v.modifier])
      ) as Partial<Record<keyof CharacterSheet['skills'], number>>,
      lores: [...(pc.lores ?? []).filter(l=>pc.className.trim().toLowerCase()!=='thaumaturge'||!/^esoteric(?: lore)?$/i.test(l.name.trim())),...(pc.className.trim().toLowerCase()==='thaumaturge'?[esotericLore(pc.level,pc.attributes.cha)]:[])].map(l=>({name:l.name,modifier:l.modifier,profRank:l.profRank,...(lentLores.includes(l.name)?{fromApparition:true as const}:{})})),
      weapons: playerWeapons,
      ...held,
      carriedItems,
      unpackedItemIds:initialPackedDoseIds(carriedItems,held.heldItemHands),
      packedEquipmentLinks:packedEquipmentLinks(pc),
      combatBulkBasis:combatBulkBasis(pc),
      ...encounterImplementFacts(pc,thaumaturgeImplement),
      thaumaturgeImplementWeaponId,
      shield: availableEncounterShield(pc)?{...pc.shield!}:undefined,
      spellcasters: withAncestralMind(pc,pc.spellcasters).map((sc) => ({
        ...sc,
        slotsUsed: { ...sc.slotsUsed },
        spells: [...sc.spells],
      })).concat(sheetItemActivators(pc)),
      focusPointsMax: pc.focusPointsMax,
      focusPointsCurrent: pc.focusPointsCurrent,
      focusSpells: [...pc.focusSpells],
      ...(pc.daily?.reportedCreatureIds?.length?{priorCreatureReports:[...pc.daily.reportedCreatureIds]}:{}),
      daily: rerolledInitiative ? spendInitiativeReroll(pc.daily) : pc.daily ? { ...pc.daily } : undefined,
      ...classEquipmentFacts(pc),
      feats: [...pc.feats,...playerClassFeatures(pc.className).filter(name=>!pc.feats.some(f=>f.name.toLowerCase()===name.toLowerCase())).map(name=>classifyNativeClassFeature(pc.className,pc.level,name))],
      consumables: [...pc.consumables.map((c) => ({ ...c })), ...advancedAlchemyConsumables(pc), ...esotericaScrolls(pc), ...temporaryTalismanStock(pc).map(t=>t.stock)],
      formulaBook: pc.formulaBook||hasAlchemicalSciences(pc) ? knownAlchemicalFormulas(pc) : undefined,
      hasReactiveStrike: pc.hasReactiveStrike,
      hasShieldBlock: pc.hasShieldBlock,
      hasNimbleDodge: pc.hasNimbleDodge,
      hasChampionsReaction: pc.hasChampionsReaction || ownsArchetypeChampionsReaction(pc),
      hasBattleMedicine: pc.hasBattleMedicine,
      hasGangUp: pc.hasGangUp,
      hasCatFall: pc.hasCatFall,
      hasBravery: pc.hasBravery||acquiredClassFeatureEdges(pc.className,pc.level).some(e=>e.id==='class-features:GJKJafDGuX4BeAeN'),
      battleMedicineUsedOn: party
        .filter((patient) => (patient.battleMedicineImmuneFrom ?? []).includes(pc.id))
        .map((patient) => `comb-pc-${patient.id}`),
      battleMedicineUntilRound: Object.fromEntries(party.flatMap(patient=>{
        const expiry=patient.battleMedicineImmuneUntilRound?.[pc.id];
        return typeof expiry==='number'&&Number.isSafeInteger(expiry)&&expiry>1
          ? [[`comb-pc-${patient.id}`,expiry] as const] : [];
      })),
      demoralizedTargetIds: [],
      skillRanks: Object.fromEntries(
        Object.entries(pc.skills).map(([k, v]) => [k, v.profRank])
      ) as Partial<Record<SkillKey, ProficiencyRank>>,
      attackProfRank: attackProfRankFor(pc.className, pc.level),
      hasCritSpecialization: hasCritSpecializationFor(pc),
      criticalSpecializationFromClass:true,
      playerFighterWeaponGroup:pc.fighterWeaponGroup,
      classDC: pc.classDC,
      conMod: pc.attributes?.con ?? 0,
      className: pc.className,
      playerAttributes:{...pc.attributes},playerSpecials:encounterPlayerSpecials(pc),playerSubclass:pc.subclass,...armor,nativeClassLandSpeed,...(pc.source==='builder'?{nativeArchetypeSpeedBaseline:true as const}:{}),
      languages: pc.languages,
      championBlessing: pc.source==='builder'&&ownsDevotedBlessing(pc)?pc.championBlessing:undefined,
      championCause: (pc.hasChampionsReaction || ownsArchetypeChampionsReaction(pc))
        ? (resolveChampionCause(pc.subclass, [...pc.specials, ...pc.feats.map(f => f.name)]) ?? archetypeChampionCause(pc))
        : undefined,
      sneakAttackDice: pc.sneakAttackDice,
      sneakAttackDie: pc.sneakAttackDie,
      rangerEdge: pc.rangerEdge,
      rangerFavoredTerrain:pc.rangerFavoredTerrain,
      devisedRoll: null,
      actionsRemaining: downed?0:3,
      reactionAvailable: !downed,
      attacksThisTurn: 0,
      conditions:held.shieldHeld?conditions:conditions.filter(c=>c.name!=='Shield Raised'),
      heroPoints: Math.max(0, Math.min(3, pc.heroPoints ?? 0)),
      tokenColor: pc.portraitColor,
      portraitUrl:
        (pc.portraitUrl && !isLegacyCodeArtUrl(pc.portraitUrl) ? pc.portraitUrl : undefined) ??
        resolveGeneratedTokenUrl({ id: pc.id, name: pc.name, className: pc.className }),
      subtitle: `Lvl ${pc.level} ${pc.className}`,
      defeated: false,
      size,
    });

    if(gladiator){
      const actor=combatants[combatants.length-1];
      const next=grantCombatTemporaryHp(actor,actor.level,'feats:Dm0YMEvSY0qg0jA0:'+actor.id,actor.level>actor.tempHp,undefined,undefined,{kind:'turns',actorId:actor.id,boundary:'end',remaining:10});
      combatants[combatants.length-1]=next;
      if(next!==actor)explorationLogs.push({actorName:pc.name,summary:'Gladiator · Spectators',detail:'Gain '+actor.level+' temporary HP for 1 minute (10 rounds).'});
    }
    if(downed){
      const actor=combatants[combatants.length-1];
      actor.defeated=actor.conditions.some(c=>c.name==='Dead'||c.name==='Dying'&&(c.value??0)>=deathThreshold(actor));
    }

    if (pc.companions?.length) {
      const masterId = `comb-pc-${pc.id}`;
      const called=chosenInitiativeOption(initiativeActions,pc,SWIFT_GUARDIAN);
      for (const comp of fieldedCompanions(pc,called?.option).map(bardedProfile)) {
        const isEidolon = comp.kind === 'eidolon';
        const {weapons:evolvedWeapons,...evolution}=nativeEidolonEvolutionStats(pc,comp);
        const pos = safeAnchor({...spawn,size:evolution.size??comp.size},encounter,tileMap,combatants,false);
        if(!pos)throw new Error('No legal spawn space for '+comp.name);
        const familiarStats=comp.kind==='familiar'?familiarOwnerStatistics(comp,pc):undefined;
        const sharedSaveProof=wornSaveAcquisitions.get(`comb-comp-${comp.id}`);
        const sharedResilient=sharedSaveProof?.resilient??0;
        const sharedSkills=sharedSkillStates.get(`comb-comp-${comp.id}`);
        const steedTrait=faithfulSteedTrait(pc,comp);
        combatants.push({
          id: `comb-comp-${comp.id}`,
          ...(pc.encounterCompanionCompiledEffects?.[comp.id]?{compiledEffects:structuredClone(pc.encounterCompanionCompiledEffects[comp.id])}:{}),
          ...(pc.encounterCompanionScopedEffects?.[comp.id]?{sourceScopedEffects:structuredClone(pc.encounterCompanionScopedEffects[comp.id])}:{}),
          name: comp.name,
          side: 'pc',
          level: comp.purchasedMount?.level??pc.level,
          size: comp.size,
          x: pos.x,
          y: pos.y,
          zFt: getTileElevationFt(pos.x, pos.y, tileMap),
          maxHp: isEidolon ? pc.maxHp : comp.maxHp,
          currentHp: isEidolon ? (downed?0:Math.max(1,pc.currentHp)) : companionHp(comp),
          tempHp: 0,
          ac: familiarStats?.ac ?? (eidolonArmor.get(`comb-comp-${comp.id}`)?.ac??comp.ac),
          ...evolution,
          perception: familiarStats?.perception ?? comp.perception+(sharedSkills?.included.perception??0),
          wornSkillState:sharedSkills,
          eidolonWeaponLink:eidolonWeaponLinks.get(`comb-comp-${comp.id}`),
          eidolonFeatureSourceId:eidolonArmor.get(`comb-comp-${comp.id}`)?.featureSourceId,
          dragonBreathChoice:eidolonArmor.get(`comb-comp-${comp.id}`)?.dragonBreathChoice,
          initiative: combatants[combatants.length - 1].initiative,
          saves: familiarStats?.saves ?? {fortitude:comp.saves.fortitude+sharedResilient,reflex:comp.saves.reflex+sharedResilient,will:comp.saves.will+sharedResilient},
          wornSaveState:sharedSaveProof?{resilient:sharedResilient,sourceIds:[]}:undefined,
          wornSaveAcquisition:sharedSaveProof,
          skills: familiarStats?.skills ?? Object.fromEntries(Object.entries(evolution.skills??comp.skills).map(([key,value])=>[key,value+(sharedSkills?.included[key as SkillKey]??0)])),
          weapons: (evolvedWeapons??comp.weapons).map((w) => ({ ...w, loaded: true, ...(steedTrait&&!w.traits.includes(steedTrait)?{traits:[...w.traits,steedTrait]}:{}) })),
          ...(steedTrait?{traits:[steedTrait]}:{}),
          ...acclimatedMountTerrain(pc,comp),
          hasReactiveStrike: false,
          hasShieldBlock: false,
          hasNimbleDodge: false,
          hasChampionsReaction: false,
          hasBattleMedicine: false,
          hasGangUp: false,
          hasCatFall: false,
          hasBravery: false,
          battleMedicineUsedOn: [],
          demoralizedTargetIds: [],
          sneakAttackDice: 0,
          actionsRemaining: 0,
          reactionAvailable: !!comp.purchasedMount || isEidolon && combatants.some((c) => c.id === masterId && c.reactionAvailable),
          attacksThisTurn: 0,
          conditions: [],
          heroPoints: 0,
          tokenColor: comp.portraitColor,
          portraitUrl:(comp.portraitUrl&&!isLegacyCodeArtUrl(comp.portraitUrl)?comp.portraitUrl:undefined)??resolveCompanionSpriteUri(comp),
          subtitle:comp.kind==='eidolon'?`${comp.subtype} (Shared HP)`:comp.kind==='familiar'?'Familiar Minion':`${comp.subtype}${comp.constructPrototype?'':' Companion'}${comp.isMature?' · Mature':''}`,
          defeated: isEidolon?downed:comp.constructPrototype?comp.constructDestroyed===true:companionHp(comp)===0,
          ...constructCombatFacts(pc,comp),
          ...encounterFamiliarFacts(familiarStats,highestSlotRank(pc),comp),
          companionKind: comp.kind,
          companionGrantSourceId:comp.companionGrantSourceId,
          masterCombatantId: masterId,
          isMature: comp.isMature,
          isMount: comp.isMount,
          supportEffectKey: comp.supportEffectKey,
          supportBenefitText: comp.supportBenefit,
          commandedThisTurn: false,
          matureFreeActionUsed: false,
          supportBenefitActive: false,
        });
      }
    }
  });

  combatants=applyRepeatSpellPartyBuffs(combatants,repeatSpellPartyBuffs);

  spawnEncounterEnemies(combatants, encounter, worldFlags, flagSet, tileMap, subtierTemplate, enemiesOffGuard, removeConstructRes,d20);
  combatants = assignDefaultInvestigation(restoreMonsterHunterRewards(combatants).map(reconcileMutagenWeapons),encounter.isAmbush===true,leadPicks);
  combatants = applyPostSpawnExploration(combatants, mobileParty, encounter, avoidNoticeRolls, explorationLogs,random,tileMap,[...(encounter.lightSources??[]),...extraLightSources]);

  // The enemy's detection state is known only after spawn and exploration.
  // Substitute the better eligible statistic on the original d20, before turn ordering.
  // Keep explicit alternate exploration initiative rolls and their detection outcomes.
  const scouted=!encounter.isAmbush&&mobileParty.some(p=>p.explorationActivity==='Scout');
  for(const pc of mobileParty){
    const i=initiativeObservations.findIndex(o=>o.characterId===pc.id);
    const first=initiativeObservations[i],actor=first&&combatants.find(c=>c.id===first.combatantId);
    if(!first||!actor||first.statistic!=='perception')continue;
    const existing=first.result.trace.map(t=>t.modifier).filter(m=>m.source==='encounter:initiative'||m.source===lowLevelSkillSources.thatsNotNatural||m.source==='feats:vUQ3XwCT0i3ydX1U');
    for(const row of loreInitiatives(actor,combatants,encounter,tileMap,[...(encounter.lightSources??[]),...extraLightSources],scouted)){
      const old=initiativeObservations[i];
      const result=resolveInitiativeModifier(pc,row.base,[...existing,...row.modifiers,...combatConditionCandidates(actor,'skill-mental','int')],'warfare-lore');
      // A plan is rolled before the fight and used when it beats an average roll (fortune).
      const die=row.planned?d20():old.die;
      if(row.planned?2*(die+result.total)<=2*old.result.total+21:result.total<=old.result.total)continue;
      const observation:NativeInitiativeObservation={...old,statistic:'warfare-lore',die,result,total:die+result.total};
      const selection=selectReviewedInitiative(pc,observation,reviewedInitiativeAuthority);
      initiativeObservations[i]=observation;
      initiativeSettlements[i]={characterId:pc.id,combatantId:actor.id,selection};
      combatants=combatants.map(c=>c.id===actor.id?{...c,initiative:selection.total,initiativeStatistic:'warfare-lore' as const}:c.masterCombatantId===actor.id?{...c,initiative:selection.total}:c);
      explorationLogs.push({actorName:pc.name,summary:'Initiative · '+row.name,detail:row.planned?'The battle plan holds: the '+row.lore+' result rolled beforehand is the initiative ('+selection.total+', fortune).':'Observed opponent: '+row.lore+' replaces Perception ('+selection.total+').'});
    }
  }

  combatants=applyEncounterOracularWarning(combatants,party,explorationLogs);
  combatants=applyAurochsOpeningInitiative(combatants,encounter,tileMap,[...(encounter.lightSources??[]),...extraLightSources],explorationLogs);

  combatants=applyAfterYou(combatants,mobileParty.filter(pc=>afterYouIds.includes(pc.id)).map(pc=>'comb-pc-'+pc.id),explorationLogs);
  combatants=settleOpeningDemoralize(combatants,tileMap,d20,explorationLogs);
  combatants=settleClassInitiative(finalizeEncounterInitiative(deployCavalry(combatants,encounter,tileMap),new Set(party.filter(pc=>pilgrimTokenInitiativePriority(pc)||winsInitiativeTies(pc)).map(pc=>pc.id))),{encounter,tileMap},explorationLogs,mobileParty,initiativeActions).map((c,_,all)=>c.firstTurnStarted&&!c.masterCombatantId?withTurnStartTriggers(grantTurnReactions(c,encounter.id),1,all):c);
  combatants=applyHappenedBefore(combatants,mobileParty,initiativeActions,explorationLogs);
  combatants=applyQuickTempered(combatants,mobileParty,initiativeActions,explorationLogs);
  combatants=applySwaggeringPanache(combatants,mobileParty,initiativeActions,explorationLogs);
  combatants=applyFavoredPrey(combatants,mobileParty,initiativeActions,encounter,tileMap,[...(encounter.lightSources??[]),...extraLightSources],explorationLogs);
  combatants=settleOpeningInitiativeActions(combatants,mobileParty,initiativeActions,encounter,tileMap,[...(encounter.lightSources??[]),...extraLightSources],d20,()=>random?.next()??Math.random(),explorationLogs,afterYouIds);
  combatants=applyOpeningStrides(mountedDeployment(combatants,party,encounter,tileMap),mobileParty,initiativeActions,encounter,tileMap,[...(encounter.lightSources??[]),...extraLightSources],explorationLogs);
  return { combatants:projectEncounterAquaticPhysiology(refreshEidolonWeaponLinks(combatants),party,tileMap), explorationLogs, extraLightSources, initiativeObservations, initiativeSettlements };
}

export function initializeCombatants(
  party: CharacterSheet[],
  encounter: CombatEncounterData,
  worldFlags: string[],
  subtierTemplate: 'none' | 'weak' | 'elite' = 'none'
): Combatant[] {
  return initializeEncounterWithExploration(party, encounter, worldFlags, subtierTemplate).combatants;
}
