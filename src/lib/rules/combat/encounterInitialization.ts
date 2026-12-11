import {ownsScoutDedication,ownedArchetypeGrant} from '../imports/archetypeGrants';
import {grantCombatTemporaryHp} from '../integration/combatTemporaryHp';
import {stagedEquipmentModifiers} from '../integration/stagedEquipmentModifiers';
import {lightHandCount,illuminationGrant} from '../integration/illumination';
import {constructCombatFacts} from '../integration/constructCompanion';
import {nativeArmorCheckProfile,nativeArmorSpeed,armorSkillCandidates} from '../../armorCheckRules';
import {companionHp} from '../../campaigns/companionVitality';
import { familiarOwnerStatistics } from '../../characterCompanionStats';
import { ordinaryCombatItems,initialPackedDoseIds,packedEquipmentLinks,availableEncounterWeapons,availableEncounterShield } from '../../combatCarriedItems';
import {reconcileMutagenWeapons} from '../integration/mutagenWeapons';
import { combatBulkBasis,inventoryEncumbrance,INVENTORY_BULK_SOURCE } from '../../inventoryEncumbrance';
import {harmlesslyCuteInitiativeModifier} from '../../ancestryFeatEffects';
import {resolveVersatileChoices} from '../../versatileHeritageChoices';
import {ancestrySourceFacts} from '../../characterSourceFacts';
import {versatileActorTraits,versatileHeritage,versatileHeritageAllowed} from '../../../data/characterBuilder/versatileHeritages';
import { IMPLEMENT_HAND_ID, selectedImplement, resolveImplementWeapon, esotericLore } from '../integration/thaumaturge';
import { projectHeritageDiehard } from '../integration/ancestryAuthority';
import { characterAncestryResistances } from '../../ancestryHeritageRules';
import {restoreMonsterHunterRewards} from '../integration/monsterHunter';
import { spawnEncounterEnemies, applyPostSpawnExploration, finalizeEncounterInitiative } from './encounterEnemies';
import { resolveChampionCause } from '../progression/champion';
import {expectedDiehardAcquisitions,deathThreshold} from '../integration/dyingState';
import { expectedEidolonWeaponLinks, refreshEidolonWeaponLinks } from '../imports/eidolonWeaponLink';
import { expectedEidolonArmor } from '../imports/eidolonEquipment';

import { projectWornItemStatistics, projectWornSaveState, projectWornSkillState, expectedWornSaveAcquisitions, expectedSharedEidolonSkills } from '../imports/wornItemModifiers';
import { resolveInitiativeModifier, hasImprovedScout, type InitiativeStatistic, type NativeInitiativeObservation } from '../imports/runtimeModifiers';
import { selectReviewedInitiative, type ReviewedInitiativeAuthority, type InitiativeSelection } from '../integration/reviewedInitiativeReplacement';
import { bestialRageWeapons } from '../integration/bestialRage';
import { playerClassFeatures, canQuickTemper } from '../../playerRules';
import { initialHeldEquipmentFromSheet as initHeld } from '../../inventoryState';
import { resolveEquipmentReference } from '../../equipmentCompendium';
import { explicitlyDowned, attackProfRankFor, hasCritSpecializationFor, encounterArmorFacts, encounterPartyDailyResources, encounterPlayerSpecials, encounterImplementFacts, settleClassInitiative, classEquipmentFacts } from './encounterPartyFacts';
import {innovationWeaponTraits} from '../integration/inventorInnovation';
import { classifyNativeClassFeature, acquiredClassFeatureEdges } from '../../compendium/classFeatureIdentity';

import { CharacterSheet, Combatant, CombatEncounterData, ConditionInstance, MapLightSource, WeaponAttack } from '../../../types/pf2e';
import { rollD20 } from '../../pf2eRules';
import {dieRollerFromRandom} from '../resolution/checks';
import type {RandomSource} from '../core/contracts';
import type { ProficiencyRank, SkillKey } from '../../../types/pf2e';

import { isLegacyCodeArtUrl, resolveGeneratedTokenUrl } from '../../../data/tokenAssets';
import { resolveCompanionSpriteUri } from '../../../data/companionSpriteMetadata';
import { buildTileMap, getTileElevationFt, nearestLegalAnchor, defaultAncestrySize } from './gridGeometry';
import { addOrUpdateCondition } from './conditionState';
import { findOpenTileNear } from './areaGeometry';
import { advancedAlchemyConsumables } from '../../alchemistClass';
import { applyOracularWarning } from '../integration/oracleActions';
import { buildChronicleBoonCondition } from '../../../data/campaigns/starstone/chronicleBoon';

export interface EncounterInitResult {
  combatants: Combatant[];
  initiativeObservations: NativeInitiativeObservation[];
  initiativeSettlements: Array<{characterId:string;combatantId:string;selection:InitiativeSelection}>;
  explorationLogs: Array<{ actorName: string; summary: string; detail: string }>;
  extraLightSources: MapLightSource[];
}

export { attackProfRankFor, hasCritSpecializationFor } from './encounterPartyFacts';

export function initializeEncounterWithExploration(
  party: CharacterSheet[],
  encounter: CombatEncounterData,
  worldFlags: string[],
  subtierTemplate: 'none' | 'weak' | 'elite' = 'none',
  reviewedInitiativeAuthority: readonly ReviewedInitiativeAuthority[] = [],
  random?:RandomSource
): EncounterInitResult {
  const d20=random?()=>dieRollerFromRandom(random)(20):rollD20;
  const diehardAcquisitions=expectedDiehardAcquisitions(party);
  const wornSaveStates=new Map(party.map(pc=>[pc.id,projectWornSaveState(pc)]));
  const wornSaveAcquisitions=expectedWornSaveAcquisitions(party);
  const wornSkillStates=new Map(party.map(pc=>[pc.id,projectWornSkillState(pc)]));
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

  const bonusInit = encounter.flagEffects?.some(
    (f) => f.effectType === 'pc_bonus_initiative' && flagSet.has(f.flag)
  );
  const startBlessed = encounter.flagEffects?.some(
    (f) => f.effectType === 'pc_start_blessed' && flagSet.has(f.flag)
  );
  const enemiesOffGuard = encounter.flagEffects?.some(
    (f) => f.effectType === 'enemies_off_guard_round1' && flagSet.has(f.flag)
  );
  const removeConstructRes = encounter.flagEffects?.some(
    (f) => f.effectType === 'remove_construct_resistance' && flagSet.has(f.flag)
  );

  // Scout grants the party a +1 circumstance initiative bonus.
  const mobileParty=party.filter(p=>!explicitlyDowned(p));
  const dedicationScouts=mobileParty.filter(p=>ownsScoutDedication(p)&&(p.explorationActivity==='Scout'||p.explorationActivity==='Avoid Notice'));
  const scoutPc = dedicationScouts[0]??mobileParty.find((p) => p.explorationActivity === 'Scout');
  const hasPartyScout = Boolean(scoutPc);
  const improvedScoutIds = new Set(mobileParty.filter(p=>p.explorationActivity==='Scout'&&hasImprovedScout(p)).map(p=>p.id));
  if (scoutPc) {
    explorationLogs.push({
      actorName: scoutPc.name,
      summary: dedicationScouts.length?'Exploration · Scout Dedication (+2 Party Initiative)':improvedScoutIds.size ? 'Exploration · Scout (Eye of Ozem)' : 'Exploration · Scout (+1 Party Initiative)',
      detail: dedicationScouts.length?'Scout Dedication grants a +2 circumstance bonus to party initiative; Avoid Notice may continue alongside scouting.':improvedScoutIds.size ? 'Scouting grants +1 circumstance to initiative, or +2 to allies of an Eye of Ozem scout.' : `${scoutPc.name} scouts ahead, granting every Pathfinder ally a +1 circumstance bonus to Initiative.`,
    });
  }

  // Find best expert ally for Follow the Expert (prefers Avoid Notice Stealth expert, else highest Perception)
  const avoidNoticeExpert = [...mobileParty]
    .filter((p) => p.explorationActivity === 'Avoid Notice' && (p.skills?.stealth?.profRank ?? 0) >= 4)
    .sort((a, b) => (b.skills?.stealth?.modifier ?? 0) - (a.skills?.stealth?.modifier ?? 0))[0];

  const avoidNoticeRolls: Array<{ combatantId: string; pcName: string; stealthTotal: number }> = [];
  const repeatSpellPartyBuffs: Array<{ name: 'Courageous' | 'Blessed'; casterName: string }> = [];

  party.forEach((pc, idx) => {
    const intended = encounter.pcSpawns[idx] ?? {
      x: Math.min(encounter.gridWidth - 2, 10 + idx),
      y: encounter.gridHeight - 3,
    };

    const size=pc.size??defaultAncestrySize(pc.ancestry);
    const spawn=nearestLegalAnchor({...intended,size},encounter,tileMap,combatants);
    if(!spawn)throw new Error('No legal spawn space for '+pc.name);
    const downed=explicitlyDowned(pc),activity=downed?undefined:pc.explorationActivity;
    const gladiator=encounter.hasSpectators===true&&!downed&&ownedArchetypeGrant({...pc,side:'pc'},'gladiator');
    let conditions: ConditionInstance[] = (pc.persistentConditions ?? []).filter(c=>c.sourceId!==INVENTORY_BULK_SOURCE).map(c=>({...c}));
    const burden=inventoryEncumbrance(pc);if(burden)conditions=addOrUpdateCondition(conditions,burden);
    if(downed)conditions=addOrUpdateCondition(addOrUpdateCondition(conditions,{name:'Unconscious'}),{name:'Prone'});
    const chronicleBoon = buildChronicleBoonCondition(pc, worldFlags);
    if (chronicleBoon) {
      conditions.push(chronicleBoon);
    }
    if (startBlessed) {
      conditions.push({ name: 'Blessed', durationRounds: 3 });
    }

    // Circumstance bonus to initiative (doesn't stack: Scout +1, flag +2, Follow the Expert +2)
    let initCircBonus = dedicationScouts.length||[...improvedScoutIds].some(id=>id!==pc.id) ? 2 : hasPartyScout ? 1 : 0;
    if (bonusInit) initCircBonus = Math.max(initCircBonus, 2);

    const armorCheck=nativeArmorCheckProfile(pc);
    let initiativeStatistic:Combatant['initiativeStatistic']='perception';
    const initiative=(base:number,circ:number,statistic:InitiativeStatistic='perception')=>{
      initiativeStatistic=statistic;
      const die=d20();
      const cute=harmlesslyCuteInitiativeModifier({id:`comb-pc-${pc.id}`,sourceCharacterId:pc.id,side:'pc',playerAncestry:pc.ancestry,playerHeritage:pc.heritage,level:pc.level,feats:pc.feats},statistic);
      const dose=statistic==='perception'?stagedEquipmentModifiers(conditions,'perception'):[];
      const included=dose.length?(wornSkillStates.get(pc.id)?.included.perception??0):0;
      const result=resolveInitiativeModifier(pc,base-included,[...dose,...(included?[{source:'worn:perception',type:'item' as const,value:included}]:[]),{source:'encounter:initiative',type:'circumstance',value:circ},...(cute?[cute]:[]),...(statistic==='stealth'?armorSkillCandidates(armorCheck,pc.attributes.str,'stealth'):[])],statistic);
      const total=die+result.total;
      const observation={characterId:pc.id,combatantId:`comb-pc-${pc.id}`,statistic,die,total,result};
      initiativeObservations.push(observation);
      const selection=selectReviewedInitiative(pc,observation,reviewedInitiativeAuthority);
      initiativeSettlements.push({characterId:pc.id,combatantId:observation.combatantId,selection});
      return selection.total;
    };
    let initBaseMod = pc.perception;
    let rolledInitTotal: number;

    if(activity==='Gladiator Performance Initiative'&&gladiator&&Number.isFinite(pc.skills?.performance?.modifier)){
      rolledInitTotal=initiative(pc.skills.performance.modifier,initCircBonus,'performance');
      explorationLogs.push({actorName:pc.name,summary:'Initiative · Gladiator Performance',detail:'Confirmed spectators allow Performance initiative.'});
    }else if(activity==='Deception Initiative (GM)'&&Number.isFinite(pc.skills?.deception?.modifier)){
      rolledInitTotal=initiative(pc.skills.deception.modifier,initCircBonus,'deception');
      explorationLogs.push({actorName:pc.name,summary:'Initiative · Deception (GM-approved)',detail:'Roll Deception for initiative; no Avoid Notice benefits.'});
    } else if (activity === 'Avoid Notice') {
      initBaseMod = pc.skills?.stealth?.modifier ?? pc.perception;
      rolledInitTotal = initiative(initBaseMod,initCircBonus,typeof pc.skills?.stealth?.modifier==='number'?'stealth':'perception');
      avoidNoticeRolls.push({
        combatantId: `comb-pc-${pc.id}`,
        pcName: pc.name,
        stealthTotal: rolledInitTotal,
      });
    } else if (activity === 'Follow the Expert') {
      if (avoidNoticeExpert && avoidNoticeExpert.id !== pc.id) {
        // Follow the Expert (RAW): the leader must be at least expert. An untrained follower adds their level,
        // and the follower gets a circumstance bonus of +2 (expert), +3 (master) or +4 (legendary).
        const expertRank = avoidNoticeExpert.skills?.stealth?.profRank ?? 4;
        const followCirc = expertRank >= 8 ? 4 : expertRank >= 6 ? 3 : 2;
        const ownStealth = pc.skills?.stealth;
        const effectiveStealth =
          ownStealth && ownStealth.profRank > 0
            ? ownStealth.modifier
            : (ownStealth?.modifier ?? 0) + pc.level;
        const totalCirc = Math.max(initCircBonus, followCirc);
        rolledInitTotal = initiative(effectiveStealth,totalCirc,'stealth');
        avoidNoticeRolls.push({
          combatantId: `comb-pc-${pc.id}`,
          pcName: pc.name,
          stealthTotal: rolledInitTotal,
        });
        explorationLogs.push({
          actorName: pc.name,
          summary: `Exploration · Follow the Expert (${avoidNoticeExpert.name})`,
          detail: `${pc.name} shadows ${avoidNoticeExpert.name}’s lead, rolling Stealth (${rolledInitTotal}, +${totalCirc} circ) for Initiative.`,
        });
      } else {
        // No ally is an expert in Stealth using Avoid Notice: Follow the Expert grants nothing.
        rolledInitTotal = initiative(pc.perception,initCircBonus);
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Follow the Expert (no expert to follow)',
          detail: `${pc.name} had no expert ally using Avoid Notice to follow, so it grants no bonus.`,
        });
      }
    } else {
      rolledInitTotal = initiative(initBaseMod,initCircBonus);
    }

    // Defend: start with Shield Raised (or Taking Cover if adjacent to cover without shield)
    if (activity === 'Defend') {
      if (pc.shield&&availableEncounterShield(pc)) {
        conditions.push({ name: 'Shield Raised', durationRounds: 1, expiresAt: 'start' });
        explorationLogs.push({
          actorName: pc.name,
          summary: `Exploration · Defend (${pc.shield.name} Raised)`,
          detail: `${pc.name} enters combat with ${pc.shield.name} already raised (+${pc.shield.acBonus} circ AC; Shield Block ready).`,
        });
      } else {
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Defend (no shield)',
          detail: `${pc.name} has no shield to hold raised, so Defend has no effect.`,
        });
      }
    }

    // Exploration casting.
    if (activity === 'Repeat a Spell') {
      const allKnownSpells = [
        ...pc.spellcasters.flatMap((sc) => sc.spells),
        ...pc.focusSpells,
      ];
      const hasSpell = (key: string) =>
        allKnownSpells.some((s) => s.rank === 0 && s.name.toLowerCase().trim() === key);

      // Only still-active effects carry into combat.
      if (hasSpell('shield')) {
        conditions.push({ name: 'Shield Raised', durationRounds: 1, expiresAt: 'start' });
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Repeat a Spell (Shield)',
          detail: `${pc.name} keeps casting Shield, so it is up when combat starts (+1 circumstance AC until their first turn).`,
        });
      } else if (hasSpell('light')) {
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
    // The native builder's ancestry + Fleet Speed has no baked class bonus.
    // A Pathbuilder/iconic total may already include it; never add to an opaque baseline.
    const nativeClassLandSpeed=pc.source==='builder'
      ? pc.className==='Monk'&&!armored?'unarmored-monk' as const
        : pc.className==='Barbarian'?'barbarian' as const
        : pc.className==='Swashbuckler'?'swashbuckler' as const:undefined
      :undefined;
    const quickTemperAvailable=pc.className.toLowerCase()==='barbarian'&&canQuickTemper(heavyArmor,conditions);
    const playerWeapons=availableEncounterWeapons(pc).map(base=>{const w=innovationWeaponTraits(pc,base);
      const name=w.name.replace(/^\+\d+\s*/,'').replace(/^(?:major |greater )?striking\s+/i,'').trim();
      const item=resolveEquipmentReference(w.equipmentSourceId,[name],'weapon'),usage=item?.usage??'';
      const hands=usage==='held-in-two-hands'?2:usage==='held-in-one-hand'||usage==='held-in-one-plus-hands'?1:undefined;
      return {...w,handsRequired:w.handsRequired??hands,attackHands:w.attackHands??(usage==='held-in-one-plus-hands'?2:hands),loaded:true} as WeaponAttack;
    });
    const bestial=bestialRageWeapons(pc);
    playerWeapons.push(...bestial);
    const thaumaturgeImplement=pc.className.trim().toLowerCase()==='thaumaturge'?selectedImplement([pc.subclass??'',...(pc.specials??[])]):undefined;
    const thaumaturgeImplementWeaponId=thaumaturgeImplement==='weapon'?resolveImplementWeapon(playerWeapons,pc.thaumaturgeImplementWeaponId):undefined;
    const held=initHeld(pc,playerWeapons);
    const occupied=Object.values(held.heldItemHands??{}).reduce((n,h)=>n+h,0);
    // Reserve implement hands without overwriting explicit nonweapon occupancy.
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
    const carriedItems=ordinaryCombatItems(pc);
    combatants.push({
      id: `comb-pc-${pc.id}`,
      sourceCharacterId: pc.id,
      playerAncestry: pc.ancestry,
      playerHeritage: pc.heritage,
      traits:versatileActorTraits(pc.ancestry,pc.heritage,pc.ancestryTraits??ancestrySourceFacts(pc.ancestry)?.traits??[]),
      voidHealing:versatileHeritage(pc.heritage)?.voidHealing===true&&versatileHeritageAllowed(pc.ancestry,pc.heritage),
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
      resistances: characterAncestryResistances(pc),
      perception: pc.perception,
      initiative: rolledInitTotal,
      initiativeStatistic,
      saves: { ...pc.saves },
      wornSaveState:wornSaveStates.get(pc.id),
      wornSaveAcquisition:wornSaveAcquisitions.get(`comb-pc-${pc.id}`),
      wornSkillState:wornSkillStates.get(pc.id),
      skills: Object.fromEntries(
        Object.entries(pc.skills).map(([k, v]) => [k, v.modifier])
      ) as Partial<Record<keyof CharacterSheet['skills'], number>>,
      lores: [...(pc.lores ?? []).filter(l=>pc.className.trim().toLowerCase()!=='thaumaturge'||!/^esoteric(?: lore)?$/i.test(l.name.trim())),...(pc.className.trim().toLowerCase()==='thaumaturge'?[esotericLore(pc.level,pc.attributes.cha)]:[])].map(l=>({name:l.name,modifier:l.modifier,profRank:l.profRank})),
      weapons: playerWeapons,
      ...held,
      carriedItems,
      unpackedItemIds:initialPackedDoseIds(carriedItems,held.heldItemHands),
      packedEquipmentLinks:packedEquipmentLinks(pc),
      combatBulkBasis:combatBulkBasis(pc),
      ...encounterImplementFacts(pc,thaumaturgeImplement),
      thaumaturgeImplementWeaponId,
      shield: availableEncounterShield(pc)?{...pc.shield!}:undefined,
      spellcasters: pc.spellcasters.map((sc) => ({
        ...sc,
        slotsUsed: { ...sc.slotsUsed },
        spells: [...sc.spells],
      })),
      focusPointsMax: pc.focusPointsMax,
      focusPointsCurrent: pc.focusPointsCurrent,
      focusSpells: [...pc.focusSpells],
      daily: pc.daily ? { ...pc.daily } : undefined,
      ...classEquipmentFacts(pc),
      feats: [...pc.feats,...playerClassFeatures(pc.className).filter(name=>!pc.feats.some(f=>f.name.toLowerCase()===name.toLowerCase())).map(name=>classifyNativeClassFeature(pc.className,pc.level,name))],
      consumables: [...pc.consumables.map((c) => ({ ...c })), ...advancedAlchemyConsumables(pc)],
      formulaBook: pc.formulaBook ? [...pc.formulaBook] : undefined,
      hasReactiveStrike: pc.hasReactiveStrike,
      hasShieldBlock: pc.hasShieldBlock,
      hasNimbleDodge: pc.hasNimbleDodge,
      hasChampionsReaction: pc.hasChampionsReaction,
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
      playerAttributes:{...pc.attributes},playerSpecials:encounterPlayerSpecials(pc),playerSubclass:pc.subclass,...armor,nativeClassLandSpeed,...(pc.source==='builder'?{nativeArchetypeSpeedBaseline:true as const}:{}),quickTemperAvailable,
      languages: pc.languages,
      championBlessing: pc.source==='builder'&&pc.className==='Champion'&&pc.level>=3?pc.championBlessing:undefined,
      championCause: pc.hasChampionsReaction ? resolveChampionCause(pc.subclass, [...pc.specials, ...pc.feats.map(f => f.name)]) : undefined,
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

    // Spawn companions next to their owner.
    if (pc.companions && pc.companions.length > 0) {
      const masterId = `comb-pc-${pc.id}`;
      for (const comp of pc.companions) {
        const pos = findOpenTileNear(spawn.x, spawn.y, encounter, tileMap, combatants, Math.max(encounter.gridWidth,encounter.gridHeight), comp.size);
        const isEidolon = comp.kind === 'eidolon';
        const familiarStats=comp.kind==='familiar'?familiarOwnerStatistics(comp,pc):undefined;
        const sharedSaveProof=wornSaveAcquisitions.get(`comb-comp-${comp.id}`);
        const sharedResilient=sharedSaveProof?.resilient??0;
        const sharedSkills=sharedSkillStates.get(`comb-comp-${comp.id}`);
        combatants.push({
          id: `comb-comp-${comp.id}`,
          name: comp.name,
          side: 'pc',
          level: pc.level,
          vision: comp.vision,
          size: comp.size,
          x: pos.x,
          y: pos.y,
          zFt: getTileElevationFt(pos.x, pos.y, tileMap),
          maxHp: isEidolon ? pc.maxHp : comp.maxHp,
          currentHp: isEidolon ? (downed?0:Math.max(1,pc.currentHp)) : companionHp(comp),
          tempHp: 0,
          // Familiar defenses and skills derive from the owner.
          ac: familiarStats?.ac ?? (eidolonArmor.get(`comb-comp-${comp.id}`)?.ac??comp.ac),
          speedFt: comp.speedFt,
          perception: familiarStats?.perception ?? comp.perception+(sharedSkills?.included.perception??0),
          wornSkillState:sharedSkills,
          eidolonWeaponLink:eidolonWeaponLinks.get(`comb-comp-${comp.id}`),
          initiative: combatants[combatants.length - 1].initiative,
          saves: familiarStats?.saves ?? {fortitude:comp.saves.fortitude+sharedResilient,reflex:comp.saves.reflex+sharedResilient,will:comp.saves.will+sharedResilient},
          wornSaveState:sharedSaveProof?{resilient:sharedResilient,sourceIds:[]}:undefined,
          wornSaveAcquisition:sharedSaveProof,
          skills: familiarStats?.skills ?? Object.fromEntries(Object.entries(comp.skills).map(([key,value])=>[key,value+(sharedSkills?.included[key as SkillKey]??0)])),
          weapons: comp.weapons.map((w) => ({ ...w, loaded: true })),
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
          reactionAvailable: false,
          attacksThisTurn: 0,
          conditions: [],
          heroPoints: 0,
          tokenColor: comp.portraitColor,
          portraitUrl:(comp.portraitUrl&&!isLegacyCodeArtUrl(comp.portraitUrl)?comp.portraitUrl:undefined)??resolveCompanionSpriteUri(comp),
          subtitle:comp.kind==='eidolon'?`${comp.subtype} (Shared HP)`:comp.kind==='familiar'?'Familiar Minion':`${comp.subtype}${comp.constructPrototype?'':' Companion'}${comp.isMature?' · Mature':''}`,
          defeated: isEidolon?downed:comp.constructPrototype?comp.constructDestroyed===true:companionHp(comp)===0,
          ...constructCombatFacts(pc,comp),
          companionKind: comp.kind,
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

  if (repeatSpellPartyBuffs.length > 0) {
    combatants = combatants.map((c) => {
      if (c.side !== 'pc') return c;
      let nextConds = c.conditions;
      for (const buff of repeatSpellPartyBuffs) {
        nextConds = addOrUpdateCondition(nextConds, { name: buff.name, durationRounds: 1 });
      }
      return { ...c, conditions: nextConds };
    });
  }

  spawnEncounterEnemies(combatants, encounter, worldFlags, flagSet, tileMap, subtierTemplate, enemiesOffGuard, removeConstructRes,d20);
  combatants = restoreMonsterHunterRewards(combatants).map(reconcileMutagenWeapons);
  combatants = applyPostSpawnExploration(combatants, mobileParty, encounter, avoidNoticeRolls, explorationLogs,random);

  // Oracular Warning: the oracle chose (at daily preparations) to warn allies whenever initiative is rolled.
  for (const pc of party) {
    if (!pc.daily?.oracularWarning) continue;
    const warned = applyOracularWarning(combatants, `comb-pc-${pc.id}`);
    if (!warned.ok) continue;
    combatants = warned.state;
    explorationLogs.push({ actorName: pc.name, summary: 'Oracular Warning (cursebound)', detail: warned.detail });
  }

  combatants=settleClassInitiative(finalizeEncounterInitiative(combatants),{encounter,tileMap},explorationLogs);
  return { combatants:refreshEidolonWeaponLinks(combatants), explorationLogs, extraLightSources, initiativeObservations, initiativeSettlements };
}

export function initializeCombatants(
  party: CharacterSheet[],
  encounter: CombatEncounterData,
  worldFlags: string[],
  subtierTemplate: 'none' | 'weak' | 'elite' = 'none'
): Combatant[] {
  return initializeEncounterWithExploration(party, encounter, worldFlags, subtierTemplate).combatants;
}
