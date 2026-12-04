import {expectedEidolonWeaponLinks,refreshEidolonWeaponLinks} from '../imports/eidolonWeaponLink';
import {expectedEidolonArmor} from '../imports/eidolonEquipment';
import { expectedMonsterSaveRoots, monsterEffectSaveModifiers } from '../imports/monsterSaveModifiers';
import {projectWornItemStatistics,projectWornSaveState,projectWornSkillState,wornSkillModifiers,expectedWornSaveAcquisitions,expectedSharedEidolonSkills} from '../imports/wornItemModifiers';
import { resolveInitiativeModifier,hasImprovedScout,resolveContextualFeatCheck,type ContextualFeatAction,type InitiativeStatistic,type NativeInitiativeObservation } from '../imports/runtimeModifiers';
import {selectReviewedInitiative,type ReviewedInitiativeAuthority,type InitiativeSelection} from '../integration/reviewedInitiativeReplacement';
import {playerClassFeatures,panacheSpeedBonus,canQuickTemper,initialHeldEquipment} from '../../playerRules';
import {lookupEquipmentByName} from '../../equipmentCompendium';
import {classifyImportedFeat} from '../../pf2eCompendium';
import { publishedMonsterFeatures, followupAbility } from '../../monsterRules';
import {
  CharacterSheet,
  Combatant,
  CombatEncounterData,
  ConditionInstance,
  ConditionName,
  DarknessZone,
  EnemyStatblock,
  GridTile,
  LightLevel,
  MapLightSource,
  WeaponAttack,
} from '../../../types/pf2e';
import { applySubtierTemplate, computeMAP, rollD20, evaluateDegreeOfSuccess, templateForCreature } from '../../pf2eRules';
import type { DegreeOfSuccess, ProficiencyRank, SkillKey } from '../../../types/pf2e';
import {
  createInitialEnemyKnowledge,
  getRecallSkillOptions,
  resolveOrganizedPlayRecallKnowledge,
  updateCombatantsWithEnemyIntel,
} from '../../enemyIntel';
import { isLegacyCodeArtUrl, resolveGeneratedTokenUrl } from '../../../data/tokenAssets';
import { tileKey, buildTileMap, getTileElevationFt, getPf2eDistanceFt, getPf2eDistanceFt3D } from './gridGeometry';
import { hasCondition, unseenStateFor, getConditionValue, addOrUpdateCondition, removeCondition, tickConditionDurations, cannotAct } from './conditionState';
import { sizeSquares, occupiedSquareKeys, getBurstCells, getConeCells, getLineCells, getEmanationCells, findOpenTileNear } from './areaGeometry';

export interface EncounterInitResult {
  combatants: Combatant[];
  initiativeObservations: NativeInitiativeObservation[];
  initiativeSettlements: Array<{characterId:string;combatantId:string;selection:InitiativeSelection}>;
  explorationLogs: Array<{ actorName: string; summary: string; detail: string }>;
  extraLightSources: MapLightSource[];
}

/** Weapon/attack proficiency rank by class progression (remaster class tables). */
export function attackProfRankFor(className: string, level: number): ProficiencyRank {
  const c = (className || '').toLowerCase();
  if (c.includes('fighter') || c.includes('gunslinger')) return level >= 13 ? 8 : level >= 5 ? 6 : 4;
  const martial = ['barbarian', 'champion', 'monk', 'ranger', 'rogue', 'swashbuckler', 'investigator', 'thaumaturge',
    'magus', 'inventor', 'guardian', 'exemplar', 'commander', 'summoner'];
  if (martial.some((m) => c.includes(m))) return level >= 13 ? 6 : level >= 5 ? 4 : 2;
  if (c.includes('alchemist')) return level >= 7 ? 4 : 2;
  if (c.includes('kineticist')) return level >= 5 ? 4 : 2;
  return level >= 11 ? 4 : 2;
}

/**
 * Whether the class grants critical specialization effects at this level
 * (Fighter Weapon Mastery, Ranger/Inventor Weapon Expertise, Weapon Tricks, Expert Strikes, Brutality, ...).
 * Barbarian's Brutality only applies while raging; the strike code checks that.
 */
export function hasCritSpecializationFor(pc: Pick<CharacterSheet, 'className' | 'level' | 'subclass' | 'feats' | 'specials'>): boolean {
  const c = (pc.className || '').toLowerCase();
  const at5 = ['fighter', 'ranger', 'rogue', 'monk', 'swashbuckler', 'gunslinger', 'inventor', 'commander', 'thaumaturge', 'barbarian'];
  if (at5.some((m) => c.includes(m)) && pc.level >= 5) return true;
  if (c.includes('cleric') && /warpriest/i.test(pc.subclass ?? '') && pc.level >= 7) return true;
  if (c.includes('bard') && pc.level >= 11) return true;
  const names = [...(pc.feats ?? []).map((f) => f.name), ...(pc.specials ?? [])].join('|').toLowerCase();
  return /blessed armament|critical specialization|initiate benefit \(weapon\)/.test(names);
}

function championCauseFrom(subclass?: string): string | undefined {
  const s = (subclass ?? '').toLowerCase();
  return ['justice', 'liberation', 'redemption', 'grandeur', 'obedience', 'desecration', 'iniquity'].find((k) => s.includes(k));
}

export function initializeEncounterWithExploration(
  party: CharacterSheet[],
  encounter: CombatEncounterData,
  worldFlags: string[],
  subtierTemplate: 'none' | 'weak' | 'elite' = 'none',
  reviewedInitiativeAuthority: readonly ReviewedInitiativeAuthority[] = []
): EncounterInitResult {
  const wornSaveStates=new Map(party.map(pc=>[pc.id,projectWornSaveState(pc)]));
  const wornSaveAcquisitions=expectedWornSaveAcquisitions(party);
  const wornSkillStates=new Map(party.map(pc=>[pc.id,projectWornSkillState(pc)]));
  const sharedSkillStates=expectedSharedEidolonSkills(party);
  const eidolonWeaponLinks=expectedEidolonWeaponLinks(party);
  const eidolonArmor=expectedEidolonArmor(party);
  party=party.map(projectWornItemStatistics);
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

  // PF2e RAW: ANY ally using Scout grants the ENTIRE party +1 circumstance bonus to initiative!
  const scoutPc = party.find((p) => p.explorationActivity === 'Scout');
  const hasPartyScout = Boolean(scoutPc);
  const improvedScoutIds = new Set(party.filter(p=>p.explorationActivity==='Scout'&&hasImprovedScout(p)).map(p=>p.id));
  if (scoutPc) {
    explorationLogs.push({
      actorName: scoutPc.name,
      summary: improvedScoutIds.size ? 'Exploration · Scout (Eye of Ozem)' : 'Exploration · Scout (+1 Party Initiative)',
      detail: improvedScoutIds.size ? 'Scouting grants +1 circumstance to initiative, or +2 to allies of an Eye of Ozem scout.' : `${scoutPc.name} scouts ahead, granting every Pathfinder ally a +1 circumstance bonus to Initiative.`,
    });
  }

  // Find best expert ally for Follow the Expert (prefers Avoid Notice Stealth expert, else highest Perception)
  const avoidNoticeExpert = [...party]
    .filter((p) => p.explorationActivity === 'Avoid Notice' && (p.skills?.stealth?.profRank ?? 0) >= 4)
    .sort((a, b) => (b.skills?.stealth?.modifier ?? 0) - (a.skills?.stealth?.modifier ?? 0))[0];

  // Track PCs needing post-enemy-spawn exploration triggers (Avoid Notice vs Perception DC, Investigate, Search, Detect Magic)
  const avoidNoticeRolls: Array<{ combatantId: string; pcName: string; stealthTotal: number }> = [];
  const repeatSpellPartyBuffs: Array<{ name: 'Courageous' | 'Blessed'; casterName: string }> = [];

  party.forEach((pc, idx) => {
    const spawn = encounter.pcSpawns[idx] ?? {
      x: Math.min(encounter.gridWidth - 2, 10 + idx),
      y: encounter.gridHeight - 3,
    };

    const activity = pc.explorationActivity;
    const conditions: ConditionInstance[] = (pc.persistentConditions ?? []).map((c) => ({ ...c }));
    if (startBlessed) {
      conditions.push({ name: 'Blessed', durationRounds: 3 });
    }

    // Circumstance bonus to initiative (doesn't stack: Scout +1, flag +2, Follow the Expert +2)
    let initCircBonus = [...improvedScoutIds].some(id=>id!==pc.id) ? 2 : hasPartyScout ? 1 : 0;
    if (bonusInit) initCircBonus = Math.max(initCircBonus, 2);

    // The sheet carries final Perception/skill modifiers, not initiative's
    // separate acquired-feat bonuses. Stack with Scout, flags and Follow the Expert.
    const initiative=(base:number,circ:number,statistic:InitiativeStatistic='perception')=>{
      const die=rollD20();
      const result=resolveInitiativeModifier(pc,base,[{source:'encounter:initiative',type:'circumstance',value:circ}],statistic);
      const total=die+result.total;
      const observation={characterId:pc.id,combatantId:`comb-pc-${pc.id}`,statistic,die,total,result};
      initiativeObservations.push(observation);
      const selection=selectReviewedInitiative(pc,observation,reviewedInitiativeAuthority);
      initiativeSettlements.push({characterId:pc.id,combatantId:observation.combatantId,selection});
      return selection.total;
    };
    let initBaseMod = pc.perception;
    let rolledInitTotal: number;

    if (activity === 'Avoid Notice') {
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
      if (pc.shield) {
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

    // Repeat a Spell: automatically sustain a cantrip/ward entering combat!
    if (activity === 'Repeat a Spell') {
      const allKnownSpells = [
        ...pc.spellcasters.flatMap((sc) => sc.spells),
        ...pc.focusSpells,
      ];
      const hasSpell = (key: string) =>
        allKnownSpells.some((s) => s.rank === 0 && s.name.toLowerCase().trim() === key);

      // RAW: you repeatedly cast one cantrip. Only cantrips whose effect is still running when combat starts matter.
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

    const armorNames=pc.equipment.map(n=>n.replace(/^\+\d+\s+/,'').replace(/\s*\(×\d+\)$/,''));
    const armorRecords=armorNames.map(lookupEquipmentByName).filter(a=>a?.type==='armor');
    const heavyArmor=armorRecords.some(a=>a?.category==='heavy')||/\b(full plate|half plate|splint mail|banded mail)\b/i.test(armorNames.join(' '));
    const quickTemperAvailable=pc.className.toLowerCase()==='barbarian'&&canQuickTemper(heavyArmor,conditions);
    const playerWeapons=pc.weapons.map(w=>{
      const name=w.name.replace(/^\+\d+\s*/,'').replace(/^(?:major |greater )?striking\s+/i,'').trim();
      const item=lookupEquipmentByName(name),usage=item?.usage??'';
      const hands=usage==='held-in-two-hands'?2:usage==='held-in-one-hand'||usage==='held-in-one-plus-hands'?1:undefined;
      return {...w,handsRequired:w.handsRequired??hands,attackHands:w.attackHands??(usage==='held-in-one-plus-hands'?2:hands),loaded:true} as WeaponAttack;
    });
    const held=initialHeldEquipment(playerWeapons,!!pc.shield);
    combatants.push({
      id: `comb-pc-${pc.id}`,
      sourceCharacterId: pc.id,
      name: pc.name,
      side: 'pc',
      level: pc.level,
      vision: pc.vision,
      explorationActivity: activity,
      x: spawn.x,
      y: spawn.y,
      zFt: getTileElevationFt(spawn.x, spawn.y, tileMap),
      maxHp: pc.maxHp,
      currentHp: Math.max(1, pc.currentHp),
      tempHp: pc.tempHp,
      ac: pc.ac,
      speedFt: pc.speedFt,
      perception: pc.perception,
      initiative: rolledInitTotal,
      saves: { ...pc.saves },
      wornSaveState:wornSaveStates.get(pc.id),
      wornSaveAcquisition:wornSaveAcquisitions.get(`comb-pc-${pc.id}`),
      wornSkillState:wornSkillStates.get(pc.id),
      skills: Object.fromEntries(
        Object.entries(pc.skills).map(([k, v]) => [k, v.modifier])
      ) as Partial<Record<keyof CharacterSheet['skills'], number>>,
      lores: (pc.lores ?? []).map((l) => ({ name: l.name, modifier: l.modifier })),
      weapons: playerWeapons,
      ...held,
      shield: pc.shield ? { ...pc.shield } : undefined,
      spellcasters: pc.spellcasters.map((sc) => ({
        ...sc,
        slotsUsed: { ...sc.slotsUsed },
        spells: [...sc.spells],
      })),
      focusPointsMax: pc.focusPointsMax,
      focusPointsCurrent: pc.focusPointsCurrent,
      focusSpells: [...pc.focusSpells],
      daily: pc.daily ? { ...pc.daily } : undefined,
      feats: [...pc.feats,...playerClassFeatures(pc.className).filter(name=>!pc.feats.some(f=>f.name.toLowerCase()===name.toLowerCase())).map(name=>classifyImportedFeat(name,'Feature',1))],
      consumables: pc.consumables.map((c) => ({ ...c })),
      hasReactiveStrike: pc.hasReactiveStrike,
      hasShieldBlock: pc.hasShieldBlock,
      hasNimbleDodge: pc.hasNimbleDodge,
      hasChampionsReaction: pc.hasChampionsReaction,
      hasBattleMedicine: pc.hasBattleMedicine,
      hasGangUp: pc.hasGangUp,
      hasCatFall: pc.hasCatFall,
      hasBravery: pc.hasBravery,
      battleMedicineUsedOn: party
        .filter((patient) => (patient.battleMedicineImmuneFrom ?? []).includes(pc.id))
        .map((patient) => `comb-pc-${patient.id}`),
      demoralizedTargetIds: [],
      skillRanks: Object.fromEntries(
        Object.entries(pc.skills).map(([k, v]) => [k, v.profRank])
      ) as Partial<Record<SkillKey, ProficiencyRank>>,
      attackProfRank: attackProfRankFor(pc.className, pc.level),
      hasCritSpecialization: hasCritSpecializationFor(pc),
      classDC: pc.classDC,
      conMod: pc.attributes?.con ?? 0,
      className: pc.className,
      playerAttributes:{...pc.attributes},playerSpecials:[...(pc.specials??[])],playerSubclass:pc.subclass,heavyArmor,quickTemperAvailable,
      languages: pc.languages,
      championCause: /champion/i.test(pc.className) ? championCauseFrom(pc.subclass) ?? 'justice' : undefined,
      sneakAttackDice: pc.sneakAttackDice,
      sneakAttackDie: pc.sneakAttackDie,
      rangerEdge: pc.rangerEdge,
      devisedRoll: null,
      actionsRemaining: 3,
      reactionAvailable: true,
      attacksThisTurn: 0,
      conditions:held.shieldHeld?conditions:conditions.filter(c=>c.name!=='Shield Raised'),
      heroPoints: Math.max(0, Math.min(3, pc.heroPoints ?? 0)),
      tokenColor: pc.portraitColor,
      portraitUrl:
        (pc.portraitUrl && !isLegacyCodeArtUrl(pc.portraitUrl) ? pc.portraitUrl : undefined) ??
        resolveGeneratedTokenUrl({ id: pc.id, name: pc.name, className: pc.className }),
      subtitle: `Lvl ${pc.level} ${pc.className}`,
      defeated: false,
      size: 'Medium',
    });

    // Spawn any attached Animal Companions, Eidolons, or Familiars adjacent to their Master!
    if (pc.companions && pc.companions.length > 0) {
      const masterId = `comb-pc-${pc.id}`;
      for (const comp of pc.companions) {
        const pos = findOpenTileNear(spawn.x, spawn.y, encounter, tileMap, combatants, 3);
        const isEidolon = comp.kind === 'eidolon';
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
          currentHp: isEidolon ? Math.max(1, pc.currentHp) : comp.maxHp,
          tempHp: 0,
          // Familiars use the master's AC and save modifiers; Perception, Acrobatics and Stealth are level + spellcasting modifier.
          ac: comp.kind === 'familiar' ? pc.ac : (eidolonArmor.get(`comb-comp-${comp.id}`)?.ac??comp.ac),
          speedFt: comp.speedFt,
          perception: comp.kind === 'familiar' ? pc.level + (pc.attributes?.[pc.keyAbility] ?? 3) : comp.perception+(sharedSkills?.included.perception??0),
          wornSkillState:sharedSkills,
          eidolonWeaponLink:eidolonWeaponLinks.get(`comb-comp-${comp.id}`),
          initiative: combatants[combatants.length - 1].initiative,
          saves: comp.kind === 'familiar' ? { ...pc.saves } : {fortitude:comp.saves.fortitude+sharedResilient,reflex:comp.saves.reflex+sharedResilient,will:comp.saves.will+sharedResilient},
          wornSaveState:sharedSaveProof?{resilient:sharedResilient,sourceIds:[]}:undefined,
          wornSaveAcquisition:sharedSaveProof,
          skills:
            comp.kind === 'familiar'
              ? {
                  ...comp.skills,
                  acrobatics: pc.level + (pc.attributes?.[pc.keyAbility] ?? 3),
                  stealth: pc.level + (pc.attributes?.[pc.keyAbility] ?? 3),
                }
              : Object.fromEntries(Object.entries(comp.skills).map(([key,value])=>[key,value+(sharedSkills?.included[key as SkillKey]??0)])),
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
          portraitUrl:
            (comp.portraitUrl && !isLegacyCodeArtUrl(comp.portraitUrl) ? comp.portraitUrl : undefined) ??
            resolveGeneratedTokenUrl({ id: comp.id, name: comp.name }),
          subtitle:
            comp.kind === 'eidolon'
              ? `${comp.subtype} (Shared HP)`
              : comp.kind === 'familiar'
              ? 'Familiar Minion'
              : `${comp.subtype} Companion${comp.isMature ? ' · Mature' : ''}`,
          defeated: false,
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

  // Apply party-wide Repeat a Spell buffs (Courageous Anthem / Bless) to all PCs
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

  const monsterSaveRoots=expectedMonsterSaveRoots(encounter.enemies,worldFlags,encounter.flagEffects);
  encounter.enemies.forEach((rawEnemy: EnemyStatblock, idx: number) => {
    if (rawEnemy.conditionalFlag) {
      const hasFlag = flagSet.has(rawEnemy.conditionalFlag);
      if (rawEnemy.spawnOnlyIfFlag && !hasFlag) return;
      if (!rawEnemy.spawnOnlyIfFlag && hasFlag) return;
    }

    const enemy = applySubtierTemplate(rawEnemy, templateForCreature(rawEnemy, encounter.creatureTemplates, subtierTemplate));
    const features=publishedMonsterFeatures(enemy.abilities??[]);
    const conditions: ConditionInstance[] = features.innateSlow?[{name:'Slowed',value:1}]:[];
    if (enemiesOffGuard) {
      conditions.push({ name: 'Off-Guard', durationRounds: 1 });
    }

    const resistances =
      removeConstructRes && enemy.traits.some((t) => t.toLowerCase() === 'construct')
        ? []
        : enemy.resistances;

    combatants.push({
      id: `comb-en-${enemy.id}-${idx}`,
      sourceEnemyId: rawEnemy.id,
      monsterSaveRoot: monsterSaveRoots.get(`comb-en-${enemy.id}-${idx}`),
      name: enemy.name,
      side: 'enemy',
      level: enemy.level,
      traits: [...enemy.traits],
      vision: enemy.vision ?? 'low-light',
      x: enemy.spawnX,
      y: enemy.spawnY,
      zFt: enemy.spawnElevationFt ?? getTileElevationFt(enemy.spawnX, enemy.spawnY, tileMap),
      maxHp: enemy.maxHp,
      currentHp: enemy.maxHp,
      tempHp: 0,
      ac: enemy.ac,
      speedFt: enemy.speedFt,
      perception: enemy.perception,
      // Ambushers use Stealth for initiative (RAW: the activity you were doing sets the initiative skill).
      initiative: rollD20() + (encounter.isAmbush && typeof enemy.skills?.stealth === 'number' ? enemy.skills.stealth : enemy.perception),
      saves: { ...enemy.saves },
      skills: { ...enemy.skills },
      weapons: enemy.weapons.map((w) => ({ ...w, loaded: true })),
      abilities: enemy.abilities,
      ...features,
      manualReview: enemy.manualReview ? [...enemy.manualReview] : undefined,
      weaknesses: enemy.weaknesses,
      resistances,
      immunities: enemy.immunities ? [...enemy.immunities] : undefined,
      recallKnowledgeDC: enemy.recallKnowledgeDC,
      recallKnowledgeSkills: enemy.recallKnowledgeSkills,
      falseRecallFact: enemy.falseRecallFact,
      recalledIntel: [],
      intel: createInitialEnemyKnowledge(),
      hasReactiveStrike: Boolean(enemy.hasReactiveStrike),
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
      actionsRemaining: features.innateSlow?2:3,
      reactionAvailable: !features.innateSlow,
      attacksThisTurn: 0,
      conditions,
      heroPoints: 0,
      tokenColor: enemy.tokenColor,
      portraitUrl:
        (enemy.portraitUrl && !isLegacyCodeArtUrl(enemy.portraitUrl) ? enemy.portraitUrl : undefined) ??
        resolveGeneratedTokenUrl({ id: enemy.id, name: enemy.name, traits: enemy.traits }),
      tactics: enemy.tactics,
      subtitle: `Lvl ${enemy.level} ${enemy.traits.slice(0, 2).join(' ')}`,
      defeated: false,
    });
  });

  // Post-spawn Exploration Activity triggers against live enemies!
  const spawnedEnemies = combatants.filter((c) => c.side === 'enemy');
  const highestEnemyPerceptionDc = spawnedEnemies.reduce(
    (max, e) => Math.max(max, 10 + e.perception),
    14
  );

  // 0. Ambush: each ambusher starts undetected by PCs whose Perception DC its Stealth initiative meets.
  if (encounter.isAmbush) {
    const pcs = combatants.filter((c) => c.side === 'pc' && !c.masterCombatantId);
    combatants = combatants.map((c) => {
      if (c.side !== 'enemy' || typeof c.skills?.stealth !== 'number') return c;
      const unaware = pcs.filter((p) => c.initiative >= 10 + p.perception);
      if (unaware.length === 0) return c;
      return { ...c, conditions: [...c.conditions, ...unaware.map((p) => ({ name: 'Undetected' as ConditionName, vsId: p.id }))] };
    });
  }

  // 1. Avoid Notice (and Follow the Expert): compare the Stealth initiative to each enemy's Perception DC.
  // Enemies it meets or beats start with the PC undetected; it lasts until the PC does something that reveals it.
  for (const entry of avoidNoticeRolls) {
    const unaware = spawnedEnemies.filter((e) => entry.stealthTotal >= 10 + e.perception);
    if (unaware.length > 0) {
      combatants = combatants.map((c) =>
        c.id === entry.combatantId
          ? {
              ...c,
              conditions: [
                ...c.conditions,
                ...unaware.map((e) => ({ name: 'Undetected' as ConditionName, vsId: e.id })),
              ],
            }
          : c
      );
    }
    explorationLogs.push({
      actorName: entry.pcName,
      summary: unaware.length > 0 ? `Exploration · Avoid Notice (undetected by ${unaware.length})` : 'Exploration · Avoid Notice (Spotted)',
      detail:
        unaware.length > 0
          ? `${entry.pcName} rolled Stealth ${entry.stealthTotal}: undetected by ${unaware.map((e) => e.name).join(', ')} until they act.`
          : `${entry.pcName} rolled Stealth ${entry.stealthTotal}, which didn't beat any foe's Perception DC.`,
    });
  }
  void highestEnemyPerceptionDc;

  // 2. Investigate: Free Round-0 Organized Play Recall Knowledge check against highest-level enemy!
  const leadEnemy = [...spawnedEnemies].sort((a, b) => b.level - a.level)[0];
  if (leadEnemy) {
    for (const pc of party.filter((p) => p.explorationActivity === 'Investigate')) {
      const pcComb = combatants.find((c) => c.id === `comb-pc-${pc.id}`);
      const targetComb = combatants.find((c) => c.id === leadEnemy.id);
      if (!pcComb || !targetComb) continue;
      const skillOpts = getRecallSkillOptions(pcComb, targetComb);
      const bestOpt = skillOpts[0];
      if (!bestOpt) continue;
      const rkResult = resolveOrganizedPlayRecallKnowledge(
        pcComb,
        targetComb,
        'lowest_save',
        'weaknesses',
        bestOpt
      );
      combatants = updateCombatantsWithEnemyIntel(combatants, targetComb.id, rkResult.applyToIntel);
      explorationLogs.push({
        actorName: pc.name,
        summary: `Exploration · Investigate (Free Recall Knowledge · ${bestOpt.label})`,
        detail: rkResult.logText,
      });
    }
  }

  // 3. Search: Reveal Hidden enemies & warn of battlefield hazards!
  const hazardTiles = encounter.terrainTiles.filter((t) => t.terrain === 'hazard');
  for (const pc of party.filter((p) => p.explorationActivity === 'Search')) {
    const isUnseen = (c: Combatant) => hasCondition(c, 'Hidden') || hasCondition(c, 'Undetected');
    const hiddenEnemies = combatants.filter((c) => c.side === 'enemy' && isUnseen(c));
    if (hiddenEnemies.length > 0) {
      combatants = combatants.map((c) =>
        c.side === 'enemy' && isUnseen(c)
          ? { ...c, conditions: c.conditions.filter((k) => k.name !== 'Hidden' && k.name !== 'Undetected') }
          : c
      );
      explorationLogs.push({
        actorName: pc.name,
        summary: `Exploration · Search (Exposed ${hiddenEnemies.length} Hidden Foe${hiddenEnemies.length > 1 ? 's' : ''})`,
        detail: `${pc.name}’s sharp sweep spots hidden ambusher(s) (${hiddenEnemies.map((e) => e.name).join(', ')}) immediately!`,
      });
    } else if (hazardTiles.length > 0) {
      explorationLogs.push({
        actorName: pc.name,
        summary: `Exploration · Search (${hazardTiles.length} Hazard Square${hazardTiles.length > 1 ? 's' : ''} Marked)`,
        detail: `${pc.name} spots ${hazardTiles.length} dangerous terrain hazard square(s) on the Flip-Mat before initiative.`,
      });
    } else {
      // Grant +1 circumstance bonus to Perception / spot enemy starting positions & vision
      if (leadEnemy) {
        combatants = updateCombatantsWithEnemyIntel(combatants, leadEnemy.id, (intel) => ({
          ...intel,
          knownVision: true,
          observedWeapons: Array.from(
            new Set([...intel.observedWeapons, ...leadEnemy.weapons.map((w) => w.name)])
          ),
        }));
      }
      explorationLogs.push({
        actorName: pc.name,
        summary: 'Exploration · Search (Tactical Sweep)',
        detail: `${pc.name} scans the room for ambushes & traps — confirms no hidden snares and sizes up ${leadEnemy?.name ?? 'enemy'} armament.`,
      });
    }
  }

  // 4. Detect Magic: Sense magical auras on magical creatures/constructs & reveal magical traits!
  const magicTraitKeys = ['arcane', 'divine', 'primal', 'occult', 'construct', 'fey', 'fiend', 'undead', 'magical'];
  for (const pc of party.filter((p) => p.explorationActivity === 'Detect Magic')) {
    const magicalEnemies = combatants.filter(
      (c) =>
        c.side === 'enemy' &&
        ((c.traits ?? []).some((t) => magicTraitKeys.includes(t.toLowerCase())) ||
          (c.abilities ?? []).some((a) => a.type === 'aoe' || a.type === 'debuff'))
    );
    if (magicalEnemies.length > 0) {
      for (const me of magicalEnemies) {
        const magTraits = (me.traits ?? []).filter((t) => magicTraitKeys.includes(t.toLowerCase()));
        combatants = updateCombatantsWithEnemyIntel(combatants, me.id, (intel) => ({
          ...intel,
          knownTraits: Array.from(new Set([...(intel.knownTraits ?? []), ...magTraits])),
        }));
      }
      explorationLogs.push({
        actorName: pc.name,
        summary: `Exploration · Detect Magic (${magicalEnemies.length} Aura${magicalEnemies.length > 1 ? 's' : ''} Sensed)`,
        detail: `${pc.name} detects active magical signatures radiating from ${magicalEnemies.map((e) => e.name).join(', ')}.`,
      });
    } else {
      explorationLogs.push({
        actorName: pc.name,
        summary: 'Exploration · Detect Magic (No Active Auras)',
        detail: `${pc.name} sweeps the chamber with Detect Magic — confirms no active magical auras on nearby foes.`,
      });
    }
  }

  combatants.sort((a, b) => {
    if (b.initiative !== a.initiative) return b.initiative - a.initiative;
    if (Boolean(a.masterCombatantId) !== Boolean(b.masterCombatantId)) {
      return a.masterCombatantId ? 1 : -1;
    }
    return a.side === 'enemy' ? -1 : 1;
  });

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
