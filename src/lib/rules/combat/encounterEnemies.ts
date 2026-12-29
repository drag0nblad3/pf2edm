import {detectMagicExplorationRank} from '../exploration/utilitySpellAccess';
import {isDniMonsterAbility} from '../../monsterSpells';
import {publishedAutomaticShield} from '../integration/automaticShieldBlock';
import {stackModifiers} from '../resolution/modifiers';
import {followExpertItemModifiers,followExpertUntrainedProficiency} from './encounterExplorationSetup';
import {ancestryInitiativeTiePriority} from '../../ancestryFeatEffects';
import {reconcileWaterbound,waterboundReactionBlocked} from '../integration/monsterWaterbound';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {buildTileMap,isNear} from './gridGeometry';
import {impreciseArchetypeSense,preciseSightPossible} from './visibility';
import {detectionFor,seekOutcome,setDetectionFor} from './stealthDetection';
import {getEffectiveSkill,resolveRolledPerceptionCheck,resolveCombatSkillCheck} from './statistics';
import {canLeadExpert,followerCircumstance,quietAlliesGroupModifier} from '../exploration/lowLevelSkillFeats';
import {applyRecallResult} from './recallKnowledge';
import type { Combatant, CombatEncounterData, CharacterSheet, ConditionInstance, ConditionName, EnemyStatblock, GridTile, ShieldProfile } from '../../../types/pf2e';
import {standaloneThrownRecord} from '../integration/standaloneThrownProfiles';
import {DOCKHAND_BOTTLE_ID} from '../integration/dockhandBottle';
import {publishedNpcDoses,npcPocketGrip} from '../integration/publishedNpcDoses';
import {projectPublishedReloadGrip} from '../integration/publishedReloadStock';
import { expectedMonsterSaveRoots, orcScrapperRootId } from '../imports/monsterSaveModifiers';
import {reviewedNpcLanguages} from '../integration/bosunCommand';
import { publishedMonsterFeatures, publishedBravery, publishedStandardReactiveStrike } from '../../monsterRules';
import { applySubtierTemplate, templateForCreature, rollD20 } from '../../pf2eRules';
import { enemyCreatureSize, lookupCreature } from '../../bestiary';
import { getTileElevationFt, nearestLegalAnchor } from './gridGeometry';
import { isLegacyCodeArtUrl, resolveGeneratedTokenUrl } from '../../../data/tokenAssets';
import { createInitialEnemyKnowledge, getRecallSkillOptions, resolveOrganizedPlayRecallKnowledge, updateCombatantsWithEnemyIntel } from '../../enemyIntel';
import { hasCondition } from './conditionState';
import type {RandomSource} from '../core/contracts';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {dieRollerFromRandom} from '../resolution/checks';
import {projectEnemyAttributes} from './actorAttributes';
import {resolveCombatPerceptionCheck,resolveCombatPerceptionDC,resolveStealthPerceptionDC} from './statistics';

/** The shield a published creature holds, undamaged. Its Broken Threshold is
 * half its Hit Points (Player Core, Item Damage). */
function publishedHeldShield(root:string|undefined):ShieldProfile|undefined{
 const s=root?lookupCreature(root)?.shield:undefined;
 return s&&{...s,currentHp:s.maxHp,brokenThreshold:Math.floor(s.maxHp/2)};
}

/** The same authored spawn gate is used by initial encounter-context contributions. */
export function encounterEnemySpawns(enemy:EnemyStatblock,flags:ReadonlySet<string>):boolean{
 return !enemy.conditionalFlag||(enemy.spawnOnlyIfFlag?flags.has(enemy.conditionalFlag):!flags.has(enemy.conditionalFlag));
}

export function spawnEncounterEnemies(
  combatants: Combatant[], encounter: CombatEncounterData, worldFlags: string[],
  flagSet: Set<string>, tileMap: Map<string, GridTile>,
  subtierTemplate: 'none' | 'weak' | 'elite', enemiesOffGuard: boolean | undefined, removeConstructRes: boolean | undefined, d20=rollD20
): void {
  const monsterSaveRoots=expectedMonsterSaveRoots(encounter.enemies,worldFlags,encounter.flagEffects);
  encounter.enemies.forEach((rawEnemy: EnemyStatblock, idx: number) => {
    if (!encounterEnemySpawns(rawEnemy,flagSet)) return;

    const enemy = applySubtierTemplate(rawEnemy, templateForCreature(rawEnemy, encounter.creatureTemplates, subtierTemplate));
    const abilities=enemy.abilities?.filter(a=>!isDniMonsterAbility(rawEnemy.compendiumId,a));
    const features=publishedMonsterFeatures(abilities??[]);
    const conditions: ConditionInstance[] = [...(features.innateSlow?[{name:'Slowed' as const,value:1}]:[]),...(rawEnemy.startingConditions??[]).map(c=>({...c}))];
    if (enemiesOffGuard) {
      conditions.push({ name: 'Off-Guard', durationRounds: 1 });
    }

    const resistances =
      removeConstructRes && enemy.traits.some((t) => t.toLowerCase() === 'construct')
        ? []
        : enemy.resistances;

    const size=enemyCreatureSize(enemy);
    const pos=nearestLegalAnchor({x:enemy.spawnX,y:enemy.spawnY,size,spaceSquares:enemy.spaceSquares},encounter,tileMap,combatants);
    if(!pos)throw new Error('No legal spawn space for '+enemy.name);
    const thrown=standaloneThrownRecord(rawEnemy.compendiumId??'');
    const shield=publishedAutomaticShield(rawEnemy.compendiumId,abilities)??publishedHeldShield(rawEnemy.compendiumId);
    const actor:Combatant={
      size,spaceSquares:enemy.spaceSquares,
      id: `comb-en-${enemy.id}-${idx}`,
      sourceEnemyId: rawEnemy.id,
      effectiveCreatureTemplate: enemy.appliedTemplate??'none',
      ...(rawEnemy.compendiumId&&lookupCreature(rawEnemy.compendiumId)?.spells.length?{hasPublishedSpells:true as const}:{}),
      ...(rawEnemy.compendiumId?{recallCreatureId:rawEnemy.compendiumId}:{}),
      monsterHunterCreatureKey:JSON.stringify(rawEnemy.campaignCreatureId?.trim()?['campaign',rawEnemy.campaignCreatureId.trim()]:['encounter',encounter.id,rawEnemy.id,idx]),
      monsterSaveRoot: monsterSaveRoots.get(`comb-en-${enemy.id}-${idx}`),
      name: enemy.name,
      side: 'enemy',
      level: enemy.level,
      traits: [...enemy.traits],
      languages: [...(enemy.languages ?? (rawEnemy.compendiumId ? lookupCreature(rawEnemy.compendiumId)?.languages : undefined) ?? reviewedNpcLanguages(rawEnemy.compendiumId) ?? [])],
      vision: enemy.vision ?? 'low-light',
      x: pos.x,
      y: pos.y,
      zFt: (pos.x===enemy.spawnX&&pos.y===enemy.spawnY?enemy.spawnElevationFt:undefined) ?? getTileElevationFt(pos.x,pos.y,tileMap),
      maxHp: enemy.maxHp,
      currentHp: enemy.maxHp,
      tempHp: 0,
      ac: enemy.ac,
      speedFt: enemy.speedFt,
      // Published creatures own their other Speeds through their source; an authored statblock is its own source.
      ...(!rawEnemy.compendiumId&&enemy.alternateSpeeds?.length?{alternateSpeeds:Object.fromEntries(enemy.alternateSpeeds.filter(s=>['fly','climb','swim'].includes(s.type)).map(s=>[s.type,s.value]))}:{}),
      perception: enemy.perception,
      // Resolve the one initiative die against the live actor statistics below.
      initiative: d20(),
      initiativeStatistic:(encounter.isAmbush||enemy.startsAmbush)&&typeof enemy.skills?.stealth==='number'?'stealth':'perception',
      saves: { ...enemy.saves },
      skills: { ...enemy.skills },
      weapons: enemy.weapons.map((w) => ({ ...w, loaded: w.id===thrown?.weaponId?thrown.initiallyReady:w.id!==DOCKHAND_BOTTLE_ID })),
      abilities: enemy.abilities, // Source reference rows are retained; admission excludes DNI.
      ...features,
      // The reviewed Scrapper uses exact acquired source at damage settlement,
      // not the legacy name-only feature flag. Other authored profiles are unchanged.
      hasFerocity: rawEnemy.compendiumId===orcScrapperRootId?false:features.hasFerocity,
      manualReview: enemy.manualReview ? [...enemy.manualReview] : undefined,
      weaknesses: enemy.weaknesses,
      ...(enemy.rivalry?{rivalry:{...enemy.rivalry}}:{}),
      ...(enemy.turnEndVolley?{turnEndVolley:structuredClone(enemy.turnEndVolley)}:{}),
      ...(enemy.boundTo?{boundTo:enemy.boundTo}:{}),
      ...(enemy.oldNemesis?{oldNemesis:{...enemy.oldNemesis}}:{}),
      resistances,
      immunities: enemy.immunities ? [...enemy.immunities] : undefined,
      recallKnowledgeDC: enemy.recallKnowledgeDC,
      recallKnowledgeSkills: enemy.recallKnowledgeSkills,
      recallLoreSubjects: enemy.recallLoreSubjects ?? (rawEnemy.compendiumId ? (()=>{const source=lookupCreature(rawEnemy.compendiumId);return source?{specific:[source.name]}:undefined;})():undefined),
      falseRecallFact: enemy.falseRecallFact,
      recalledIntel: [],
      intel: createInitialEnemyKnowledge(),
      hasReactiveStrike: enemy.hasReactiveStrike??publishedStandardReactiveStrike(enemy.abilities??[],rawEnemy.compendiumId?lookupCreature(rawEnemy.compendiumId):undefined),
      ...(shield?{shield,shieldHeld:true}:{}),
      hasShieldBlock: false,
      hasNimbleDodge: false,
      hasChampionsReaction: false,
      hasBattleMedicine: false,
      hasGangUp: false,
      hasCatFall: false,
      hasBravery: publishedBravery(enemy.abilities??[],rawEnemy.compendiumId?lookupCreature(rawEnemy.compendiumId):undefined),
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
        resolveGeneratedTokenUrl({ compendiumId: enemy.compendiumId, id: enemy.id, name: enemy.name, traits: enemy.traits }),
      tactics: enemy.tactics,
      enemyAttributes: projectEnemyAttributes(enemy.attributes),
      intelligenceMod: enemy.intelligenceMod,
      sentience: enemy.sentience,
      subtitle: `Lvl ${enemy.level} ${enemy.traits.slice(0, 2).join(' ')}`,
      defeated: false,
    };
    // Both initiative statistics use the shared modifier owners. Perception
    // initiative-only bonuses must not spill over to Stealth initiative.
    actor.initiative += (encounter.isAmbush||enemy.startsAmbush)&&typeof enemy.skills?.stealth==='number'
      ?resolveCombatSkillCheck(actor,'stealth',[],'rolled-skill','initiative').total
      :resolveCombatPerceptionCheck(actor,{initiative:true}).total;
    const grip=projectPublishedReloadGrip(actor,encounter);
    const doses=publishedNpcDoses(actor);
    const equipped=grip?{...actor,...grip}:actor;
    const placed=reconcileWaterbound(doses?{...equipped,...doses,heldItemHands:{},heldWeaponHands:npcPocketGrip(actor),freeHands:equipped.freeHands??1}:equipped,tileMap);
    combatants.push(waterboundReactionBlocked(placed)?{...placed,actionsRemaining:Math.min(2,placed.actionsRemaining)}:placed);
  });
}

/** Ongoing Investigation (investigator L4, feats:KWXoo738KuddWMOB): Investigate
 * runs alongside whatever other exploration activity is chosen. */
const ownsOngoingInvestigation=(pc:CharacterSheet)=>ownsReviewedClassFeat({...pc,side:'pc'},{source:'feats:KWXoo738KuddWMOB',name:'Ongoing Investigation',className:'investigator',level:4},true);
export function applyPostSpawnExploration(
  combatants: Combatant[], party: CharacterSheet[], encounter: CombatEncounterData,
  avoidNoticeRolls: Array<{ combatantId: string; pcName: string; stealthTotal: number }>,
  explorationLogs: Array<{ actorName: string; summary: string; detail: string }>, random?:RandomSource,
  tiles=buildTileMap(encounter.terrainTiles),lights=encounter.lightSources??[]
): Combatant[] {
  const d20=random?()=>dieRollerFromRandom(random)(20):undefined;
  // Post-spawn Exploration Activity triggers against live enemies!
  const spawnedEnemies = combatants.filter((c) => c.side === 'enemy');

  // 0. Ambush: each ambusher starts undetected by PCs whose Perception DC its Stealth initiative meets.
  const startingAmbushers=new Set(encounter.enemies.filter(e=>encounter.isAmbush||e.startsAmbush).map(e=>e.id));
  if (startingAmbushers.size) {
    const pcs = combatants.filter((c) => c.side === 'pc' && !c.masterCombatantId);
    combatants = combatants.map((c) => {
      if (c.side !== 'enemy' || !c.sourceEnemyId || !startingAmbushers.has(c.sourceEnemyId) || typeof c.skills?.stealth !== 'number') return c;
      const unaware = pcs.filter((p) => c.initiative >= resolveStealthPerceptionDC(p,c).dc);
      if (unaware.length === 0) return c;
      return { ...c, conditions: [...c.conditions, ...unaware.map((p) => ({ name: 'Undetected' as ConditionName, vsId: p.id }))] };
    });
  }

  // A single secret check per eligible observer against nearby ambushers.
  // Use the existing 15-foot Seek area. Search has its own encounter pass.
  if(startingAmbushers.size){
    const observers=combatants.filter(a=>a.side==='pc'&&!a.masterCombatantId&&!a.defeated);
    for(const a of observers){
      if(!ownedArchetypeGrant(a,'observantExplorer')||party.some(pc=>pc.id===a.sourceCharacterId&&pc.explorationActivity==='Search'))continue;
      let natural:number|undefined;
      combatants=combatants.map(t=>{
        if(t.side!=='enemy'||t.defeated||!Number.isFinite(t.skills?.stealth)||!isNear(a,t,15)||
           detectionFor(t.conditions,a.id)!=='undetected')return t;
        const precise=preciseSightPossible(a,t,encounter,tiles,lights,encounter.darknessZones??[]);
        if(!precise&&!impreciseArchetypeSense(a,t,tiles))return t;
        natural??=(d20??rollD20)();
        const check=resolveRolledPerceptionCheck(a,natural,10+getEffectiveSkill(t,'stealth'),{againstActorId:t.id,targetTraits:t.traits,hearingBased:false,visionOnlyPrecise:precise});
        const next=seekOutcome('undetected',check.degree);
        if(next==='undetected')return t;
        return {...t,conditions:setDetectionFor(t.conditions,a.id,precise?next:'hidden',observers.map(o=>o.id))};
      });
    }
  }

  // Quiet Allies uses an independent detection check, never the individual
  // initiative rolls. The same leader selection as encounterScoutFacts
  // determines which Follow the Expert participants are eligible.
  const leader=[...party].filter(p=>p.explorationActivity==='Avoid Notice'&&canLeadExpert(p,p.skills?.stealth?.profRank??0))
    .sort((a,b)=>(b.skills?.stealth?.modifier??0)-(a.skills?.stealth?.modifier??0))[0];
  const leaderActor=leader&&combatants.find(c=>c.id==='comb-pc-'+leader.id&&!c.defeated);
  const groupTotals=new Map<string,number>();
  if(leaderActor&&avoidNoticeRolls.some(r=>r.combatantId===leaderActor.id)){
    const followers=party.filter(p=>p.explorationActivity==='Follow the Expert').flatMap(p=>{
      const actor=combatants.find(c=>c.id==='comb-pc-'+p.id&&!c.defeated);
      return actor&&avoidNoticeRolls.some(r=>r.combatantId===actor.id)?[actor]:[];
    });
    const members=[leaderActor,...followers].map((owner,index)=>{
      const check=resolveCombatSkillCheck(owner,'stealth',index===0?[]:[
        {source:'exploration:follow-the-expert',type:'circumstance',value:followerCircumstance(owner,leaderActor.skillRanks?.stealth??0,leaderActor)},
      ],'rolled-skill','avoid-notice');
      if(index===0)return {owner,modifier:check.total};
      // These contributions come from the actual participant's sheet, not an
      // opaque combat statistic. Preserve every existing exclusion and stack
      // them with the ordinary candidates, rather than adding a flat bonus.
      const sheets=party.filter(pc=>pc.id===owner.sourceCharacterId);
      const sheet=sheets.length===1?sheets[0]:undefined;
      const items=sheet?followExpertItemModifiers(sheet):[];
      const proficiency=sheet&&sheet.skills.stealth.profRank===0&&owner.skillRanks?.stealth===0&&
        check.base===sheet.attributes.dex&&owner.level===sheet.level
        ?[{source:'exploration:follow-the-expert',type:'proficiency' as const,value:followExpertUntrainedProficiency(sheet)}]:[];
      const modifiers=stackModifiers([...check.trace.map(t=>t.modifier),...items,...proficiency]);
      return {owner,modifier:check.base+modifiers.total};
    });
    const modifier=quietAlliesGroupModifier(leaderActor,members);
    if(modifier!==undefined){
      const total=(d20??rollD20)()+modifier;
      for(const m of members)groupTotals.set(m.owner.id,total);
      explorationLogs.push({actorName:leaderActor.name,summary:'Exploration · Quiet Allies',detail:'One group Stealth check for detection ('+total+'); individual initiative is unchanged.'});
    }
  }

  // 1. Avoid Notice (and Follow the Expert): compare the Stealth initiative to each enemy's Perception DC.
  // Enemies it meets or beats start with the PC undetected; it lasts until the PC does something that reveals it.
  for (const entry of avoidNoticeRolls) {
    const stealthTotal=groupTotals.get(entry.combatantId)??entry.stealthTotal;
    const unaware = spawnedEnemies.filter((e) => stealthTotal >= resolveCombatPerceptionDC(e,entry.combatantId).dc);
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
          ? `${entry.pcName} rolled Stealth ${stealthTotal}: undetected by ${unaware.map((e) => e.name).join(', ')} until they act.`
          : `${entry.pcName} rolled Stealth ${stealthTotal}, which didn't beat any foe's Perception DC.`,
    });
  }

  // 2. Investigate: Free Round-0 Organized Play Recall Knowledge check against highest-level enemy!
  const leadEnemy = [...spawnedEnemies].sort((a, b) => b.level - a.level)[0];
  if (leadEnemy) {
    for (const pc of party.filter((p) => p.explorationActivity === 'Investigate' || ownsOngoingInvestigation(p))) {
      const pcComb = combatants.find((c) => c.id === `comb-pc-${pc.id}`);
      const targetComb = combatants.find((c) => c.id === leadEnemy.id);
      if (!pcComb || !targetComb) continue;
      const skillOpts = getRecallSkillOptions(pcComb,targetComb,0,combatants,tiles);
      const bestOpt = skillOpts[0];
      if (!bestOpt) continue;
      const rkResult = resolveOrganizedPlayRecallKnowledge(
        pcComb,
        targetComb,
        'lowest_save',
        'weaknesses',
        bestOpt,false,random&&d20?{roll:d20,next:()=>random.next(),factId:(index)=>JSON.stringify(['encounter-recall',encounter.id,pcComb.id,targetComb.id,index])}:undefined
      );
      combatants = applyRecallResult(combatants,pcComb.id,targetComb,rkResult);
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
    const rank=detectMagicExplorationRank(pc);
    if(!rank)continue;
    const magicalEnemies = combatants.filter(
      (c) =>
        c.side === 'enemy' &&
        ((c.traits ?? []).some((t) => magicTraitKeys.includes(t.toLowerCase())) ||
          (c.abilities ?? []).some((a) => a.type === 'aoe' || a.type === 'debuff'))
    );
    if (magicalEnemies.length > 0) {
      if(rank<3){
        explorationLogs.push({actorName:pc.name,summary:'Exploration · Detect Magic (Magic Sensed)',detail:pc.name+' senses magic nearby, without learning its location or identity.'});
        continue;
      }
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
  return combatants;
}

/** Finish the existing startup initiative order and first-turn flags. */
export function finalizeEncounterInitiative(combatants:Combatant[],pilgrimPriority:ReadonlySet<string>=new Set()):Combatant[]{
  combatants.sort((a, b) => {
    if (b.initiative !== a.initiative) return b.initiative - a.initiative;
    if (Boolean(a.masterCombatantId) !== Boolean(b.masterCombatantId)) {
      return a.masterCombatantId ? 1 : -1;
    }
    // Rank tied groups consistently; stable order within a group avoids
    // comparator cycles with a third tied combatant.
    const priority=(c:Combatant)=>ancestryInitiativeTiePriority(c)||c.side==='pc'&&!c.masterCombatantId&&!!c.sourceCharacterId&&pilgrimPriority.has(c.sourceCharacterId)?0:c.side==='enemy'?1:2;
    return priority(a)-priority(b);
  });

  const first= combatants.find(c=>!c.defeated&&!c.masterCombatantId);
  combatants=combatants.map(c=>({...c,firstRoundActive:true,firstTurnStarted:!!first&&(c.id===first.id||c.masterCombatantId===first.id),witchPuppetWindow:c.id===first?.id&&!!c.focusSpells?.some(s=>s.name.replace(/[’']/g,'').toLowerCase()==='patrons puppet')}));
  return combatants;
}
