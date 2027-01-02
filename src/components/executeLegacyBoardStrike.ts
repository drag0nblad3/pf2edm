import {pinnedToSurface} from '../lib/rules/integration/criticalSpecialization';
import {packStrikeIssue} from '../lib/rules/integration/beastmasterFeats';
import {visualOriginVisible} from '../lib/rules/integration/visualAreaRecipients';
import {attackMisfortune,spendAttackMisfortune,nextRollFortune} from '../lib/rules/combat/attackMisfortune';
import {applyJinxedAttack,jinxedAttackChange,jinxedAttackLine} from '../lib/rules/integration/jinxedAttack';
import {magicShieldBlocks} from '../lib/rules/integration/magicShieldBlock';
import {applyCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import {propertyRuneCriticalConditions,propertyRuneDamageSource} from '../lib/rules/integration/propertyRuneRiders';
import {certainStratagemDice} from '../lib/rules/combat/classFeatPassives';
import {getStrikeVisibilityState} from '../lib/rules/combat/visibility';
import {isPrototypeConstruct} from '../lib/rules/integration/constructCompanion';
import {guardianTauntContributions,settleTauntedHostileAction} from '../lib/rules/integration/guardianActions';
import {scopedIncomingAttackModifiers} from '../lib/rules/imports/scopedClassRules';
import {effectiveShieldHardness} from '../lib/playerRules';
import {criticalSpecializationActive} from '../lib/rules/integration/criticalSpecialization';
import {classCriticalEligibility} from '../lib/rules/integration/classCriticalPredicates';
import {maneuverDefenseDC,strikeLethality} from '../lib/rules/combat/statistics';
import {phaseFamiliarCandidate} from '../lib/rules/integration/witchHexEffects';
import {meleeReachFt} from '../lib/rules/combat/sizeEffects';
import {cellsForCombatant,resolveMainDamageType} from '../lib/rules/combat/attackVfx';
import {spiritRageGhostTouch} from '../lib/playerRules';
import {consumeMonsterHunterReward} from '../lib/rules/integration/monsterHunter';
import {recordWeaponAttempt,weaponTurnId,countsAsWeaponStrike} from '../lib/rules/integration/weaponHistory';
import type {TurnWeaponAttempt} from '../types/pf2e';
import {GUARD_CROSSBOW_ID} from '../lib/rules/integration/guardWeapons';
import {isPublishedReloadWeaponId} from '../lib/rules/integration/publishedReloadStock';
import {isReviewedThrownWeaponId} from '../lib/rules/integration/dockhandBottle';
import {isReviewedWispShock} from '../lib/rules/integration/wispAbilities';
import {revealWispShock} from '../lib/rules/integration/wispVisibility';
import {strikeDamageSource,shadowStrikeLight} from '../lib/rules/integration/strikeDamageSource';
import {strikeRequest} from '../lib/rules/integration/basicCombatActions';
import {strikePilotIssues} from '../lib/rules/integration/atomicStrike';
import {validateStrike,rollStrikeCheck} from '../lib/rules/integration/strikeCheck';
import {spiritCompanionBlessed} from '../lib/rules/integration/spiritCompanion';
import {planStrikeDamage} from '../lib/rules/integration/strikeDamage';
import {consumeSuccessfulStrikeRiders} from '../lib/rules/imports/strikeDamageRiders';
import {consumeFeintAttackEffects,consumeOverextendingFeint} from '../lib/rules/integration/feintAttackEffects';
import {
  Combatant,
  WeaponAttack,
} from '../types/pf2e';
import {
  cannotAct,
  getEffectiveSkill,
  isShieldBroken,
  unseenStateFor,
  getConditionValue,
  getEffectiveAC,
  getEffectiveAttackBonus,
  getEffectiveSave,
  hasCondition,
  removeCondition,
  creatureDistanceFt, withinCreatureReach, checkCreatureLine,
} from '../lib/combatEngine';
import {
  updateCombatantsWithEnemyIntel,
} from '../lib/enemyIntel';
import {getCritSpecDescription} from '../lib/pf2eCompendium';
import {
  computeMAP,
  degreeLabel,
  evaluateDegreeOfSuccess,
  formatMod,
  rollD20,
  rollDie,
  rollFormula,
} from '../lib/pf2eRules';
import {playSfx} from '../lib/sfx';
import {planDimensionalAssault} from '../lib/rules/integration/magusDimensionalAssault';
import {applyNonTraversalPlacement} from '../lib/rules/combat/legacyBoardMovement';
import {planShieldingStrike,settleShieldingStrikeDefense} from '../lib/rules/integration/magusShieldingStrike';
import type {CastSelection} from '../lib/rules/integration/spellCastResources';
import {rollSpellDisruption} from '../lib/rules/integration/spellDisruption';
import {shootingStarWeapon,shootingStarIgnoresConcealment,grantShootingStarTrail} from '../lib/rules/integration/magusShootingStar';
import {volatileSparkSpellstrike,volatileSparkSpellDefense,volatileSparkLoadedFirearm,volatileSparkFirearmDefense,starlitSpanSpellstrike,starlitSpanWeaponDefense,concussiveWeaponDefense} from '../lib/rules/integration/magusVolatileSpark';
import {ammunitionTracked,playerAmmunitionIssue,playerAmmunitionReceipt,applyPlayerAmmunitionChange,PLAYER_AMMUNITION_CHANGE} from '../lib/rules/integration/playerAmmunition';
import {groupDamage,physicalDamage,resolveDamagePackets} from '../lib/damagePackets';
import type {DamagePacket,DamageComponent,DefensiveReactionChoice} from '../types/pf2e';
import {championDamageChoices} from '../lib/rules/integration/championDamageChoices';
import {blessedSwiftnessReactionDefense} from '../lib/rules/progression/champion';
import {devisedForStrike,consumeGuidance,investigatorWeapon,stratagemAttributeDelta,canOfferReaction} from '../lib/playerRules';
import {
  vfxColorForDamageType,
} from './CombatVfxLayer';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
type Ports = Pick<TacticalBoardViewContext,"encounter"|"storedCombatants"|"tileMap"|"setCombatants"|"pilotSequence"|"pilotBusyRef"|"pilotOwnerRef"|"resolverPending"|"combatants"|"round"|"lightSources"|"darknessZones"|"focusActionAndReturn"|"pendingReaction"|"setPendingReaction"|"pendingHeroReroll"|"setPendingHeroReroll"|"turnOwner"|"pushLog"|"boardStrikeGeometry"|"dispatchBoardTransaction"|"spawnFloat"|"spawnVfx"|"showResultBanner"|"recordEnemyAcDeduction"|"recordEnemySaveOrPercDeduction"|"forcedMoveAway"|"applyDamageToCombatant"|"spendActions"|"resolvePreparedAid"|"triggerReactiveStrikes"|"executeStrike">;
export function executeLegacyBoardStrike(ports:Ports,
    attacker: Combatant,
    target: Combatant,
    weapon: WeaponAttack,
    options?: {
      actionCost?: number;
      extraDice?: number;
      furiousFinish?:boolean;
      mapOverride?: number;
      mapIncrement?: number;
      bonusPrecisionDice?: number;
      halfPrecisionOnFail?: boolean;
      frightenOnHit?: boolean;
      firearmSpellstrike?:boolean;
      rangedSpellstrike?:boolean;
      boomingBlast?:boolean;
      shootingStar?:boolean;
      shieldingStrike?:CastSelection;
      dimensionalAssault?:CastSelection;
      extraSpellDamage?: { formula: string; type: string; persistent?:DamageComponent };
      /** Flat modifier to this attack roll (e.g. Double Slice's -2 on a non-agile second weapon). */
      attackBonusMod?: number;
      skipHeroPrompt?: boolean;
      labelOverride?: string;
      collectDamage?: (packets:DamagePacket[],persistent:DamageComponent[],crit:boolean)=>void;
      basicStrike?: boolean;
      dodgeDecision?:boolean;
      movementReactionFrom?:{x:number;y:number;zFt:number};
      historyAttemptId?:string;
      onWeaponAttempt?:(attempt:TurnWeaponAttempt)=>void;
      onAttackRoll?:()=>void;
      /** Explicit lethality choice; differs from the weapon's own at -2 (Player Core). */
      nonlethal?: boolean;
    }
  ): boolean {
  const { encounter, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, resolverPending, combatants:initialCombatants, round, lightSources, darknessZones, focusActionAndReturn, pendingReaction, setPendingReaction, pendingHeroReroll, setPendingHeroReroll, turnOwner, pushLog:writeLog, boardStrikeGeometry, dispatchBoardTransaction, spawnFloat, spawnVfx, showResultBanner, recordEnemyAcDeduction, recordEnemySaveOrPercDeduction, forcedMoveAway, applyDamageToCombatant, spendActions, resolvePreparedAid, triggerReactiveStrikes, executeStrike } = ports;
    // Tell the board who is attacking whom.
    const pushLog:typeof writeLog=entry=>writeLog(entry.actorName===attacker.name?{actorId:attacker.id,targetIds:[target.id],...entry}:entry);
    if(resolverPending||pilotBusyRef.current)return false;
    let combatants=initialCombatants;
    const actionCost = options?.actionCost ?? 1;
    const mapInc = options?.mapIncrement ?? 1;
    const lethalityOnly=!!options&&Object.keys(options).every(k=>k==='nonlethal');
    const basic=options?.basicStrike??(!options||lethalityOnly);
    const firearmSpellstrike=options?.firearmSpellstrike===true;
    if(firearmSpellstrike&&(!volatileSparkSpellstrike(attacker,target,weapon,tileMap)||actionCost!==2&&!(actionCost===0&&options?.historyAttemptId)))return false;
    const rangedSpellstrike=options?.rangedSpellstrike===true;
    if(rangedSpellstrike&&(firearmSpellstrike||!starlitSpanSpellstrike(attacker,target,weapon,tileMap)||actionCost!==2&&!(actionCost===0&&options?.historyAttemptId)))return false;
    const boomingBlast=options?.boomingBlast===true;
    if(boomingBlast&&(!volatileSparkLoadedFirearm(attacker,weapon)||firearmSpellstrike||rangedSpellstrike))return false;
    const shootingStar=options?.shootingStar===true;
    if(shootingStar&&(boomingBlast||firearmSpellstrike||rangedSpellstrike||!shootingStarWeapon(attacker,weapon)||actionCost!==1&&!(actionCost===0&&options?.historyAttemptId)))return false;
    const shielding=options?.shieldingStrike;
    const shieldPlan=shielding&&actionCost===1?planShieldingStrike(attacker,target,shielding,combatants,tileMap,weapon.id):undefined;
    if(shielding&&(weapon.isRanged||firearmSpellstrike||rangedSpellstrike||boomingBlast||shootingStar||actionCost===1&&!shieldPlan||actionCost!==1&&!(actionCost===0&&options?.historyAttemptId)))return false;
    const dimensional=options?.dimensionalAssault;
    const origin=attacker;
    const geometry=dimensional&&actionCost===1?boardStrikeGeometry().strike:undefined;
    const assault=dimensional&&geometry?planDimensionalAssault(origin,target,dimensional,combatants,geometry,weapon.id):undefined;
    if(dimensional&&(weapon.isRanged||shielding||firearmSpellstrike||rangedSpellstrike||boomingBlast||shootingStar||actionCost===1&&!assault||actionCost!==1&&!(actionCost===0&&options?.historyAttemptId)))return false;
    if(assault){attacker=assault.actor;weapon=assault.weapon;combatants=assault.moved;}
    const ammoTracking=ammunitionTracked(encounter);
    if((firearmSpellstrike||boomingBlast||rangedSpellstrike||shootingStar)&&actionCost>0){const issue=playerAmmunitionIssue(attacker,weapon,ammoTracking);if(issue){pushLog({actorName:attacker.name,side:'pc',action:'Spellstrike',detail:issue});return false;}}
    const legality=validateStrike(attacker,target,weapon,combatants,tileMap,actionCost,basic,0,undefined,boardStrikeGeometry().strike?.nowSeconds);
    if(!legality.allowed){
      if(legality.message)pushLog({actorName:attacker.name,side:attacker.side,action:weapon.name,detail:legality.message});
      return false;
    }
    const dist=legality.distance;
    const historyTurn=weaponTurnId(attacker,pilotOwnerRef.current??turnOwner?.id,round);
    if((!options||lethalityOnly)&&!pendingReaction&&!pendingHeroReroll){
      const geometry=boardStrikeGeometry();
      if(geometry.strike&&!strikePilotIssues(storedCombatants,attacker.id,target.id,weapon.id,geometry.strike,'ordinary',1).length){
        return dispatchBoardTransaction(strikeRequest('board:strike:'+(++pilotSequence.current),attacker.id,target.id,weapon.id,options?.nonlethal),geometry);
      }
    }
    {const pack=packStrikeIssue(storedCombatants,attacker,target.id,weapon);if(pack){pushLog({actorName:attacker.name,side:attacker.side,action:'Strike unavailable',detail:pack});return false;}}
    if(spiritCompanionBlessed(storedCombatants,attacker)){pushLog({actorName:attacker.name,side:attacker.side,action:'Strike unavailable',detail:'Spirit Companion blessing requires native Strike settlement.'});return false;}
    if(isPrototypeConstruct(attacker)){pushLog({actorName:attacker.name,side:attacker.side,action:'Strike unavailable',detail:'Construct Strike requires native settlement.'});return false;}
    if(boardStrikeGeometry().strike?.regeneration?.grants.length){pushLog({actorName:attacker.name,side:attacker.side,action:'Strike unavailable',detail:'Legacy Strike is disabled in a native regeneration encounter.'});return false;}
    if(isReviewedThrownWeaponId(weapon.id)||weapon.id===GUARD_CROSSBOW_ID||attacker.side==='enemy'&&isPublishedReloadWeaponId(weapon.id))return false;
    if(attacker.side==='enemy'&&target.side==='pc'&&actionCost>0&&options?.dodgeDecision===undefined&&target.hasNimbleDodge&&canOfferReaction(target)&&!cannotAct(target)&&!unseenStateFor(attacker,target)){
      const currentAC=getEffectiveAC(target,attacker,combatants,tileMap,{ranged:weapon.isRanged,shootingStar});
      if(currentAC.circumstanceBonus<2){
        setPendingReaction({type:'nimble_dodge',reactorId:target.id,triggerActorId:attacker.id,triggerActionLabel:attacker.name+' targets '+target.name+' with '+weapon.name+'. Use Nimble Dodge before the attack roll?',onDecision:accept=>{executeStrike(attacker,target,weapon,{...options,dodgeDecision:accept});}});
        return true;
      }
    }
    const attemptId=options?.historyAttemptId??'legacy:strike:'+(++pilotSequence.current);
    const recordAttempt=(outcome:TurnWeaponAttempt['outcome'])=>{
      if(!historyTurn)return;
      const entry={id:attemptId,turnId:historyTurn,weaponId:weapon.id,targetId:target.id,outcome};
      options?.onWeaponAttempt?.(entry);
      setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,weaponAttemptsThisTurn:recordWeaponAttempt(c,entry)}:c));
    };
    if(assault){
      if(!rollSpellDisruption(origin,assault.spell,()=>rollD20()).success){
        spendActions(origin.id,1,0,'ordinary');
        setCombatants(prev=>prev.map(c=>c.id===origin.id?{...c,...assault.resources,spellstrikeSpent:origin.spellstrikeSpent}:c));
        pushLog({actorName:origin.name,side:'pc',action:'Dimensional Assault',detail:'Cast disrupted.'});return true;
      }
      setCombatants(prev=>applyNonTraversalPlacement(prev,origin.id,assault.point).map(c=>c.id===origin.id?{...c,...assault.resources}:c));
      pushLog({actorName:origin.name,side:'pc',action:'Dimensional Assault',detail:'Teleported to square '+assault.point.x+', '+assault.point.y+'.'});
    }
    if(shieldPlan){
      const disruption=rollSpellDisruption(attacker,shieldPlan.spell,()=>rollD20());
      if(!disruption.success){
        spendActions(attacker.id,1,0,'ordinary');
        setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,...shieldPlan.resources,spellstrikeSpent:attacker.spellstrikeSpent}:c));
        pushLog({actorName:attacker.name,side:'pc',action:'Shielding Strike',detail:'Cast disrupted.'});return true;
      }
      const childSuccess=!shieldPlan.magic||rollSpellDisruption(attacker,shieldPlan.magic.spell,()=>rollD20()).success;
      setCombatants(prev=>{
        const paid=prev.map(c=>c.id===attacker.id?{...c,...shieldPlan.resources}:c);
        return childSuccess?settleShieldingStrikeDefense(paid,attacker.id,shieldPlan,attemptId+':shield'):paid;
      });
      if(!childSuccess)pushLog({actorName:attacker.name,side:'pc',action:'Shielding Strike',detail:'Shield cantrip disrupted; melee Strike continues.'});
    }
    const taunt=guardianTauntContributions(assault?combatants:storedCombatants,attacker.id,[target.id],true);
    const ammo=(firearmSpellstrike||boomingBlast||rangedSpellstrike||shootingStar)&&actionCost>0?playerAmmunitionReceipt(attacker,weapon,ammoTracking):undefined;
    spendActions(attacker.id, actionCost, mapInc,basic?'strike':'ordinary');
    if(ammo)setCombatants(prev=>applyPlayerAmmunitionChange(prev,{id:attemptId+':ammunition',type:PLAYER_AMMUNITION_CHANGE,entityId:attacker.id,source:{id:'basic:strike',kind:'basic',name:'Strike'},data:ammo}));
    if(taunt.guardians.length)setCombatants(prev=>settleTauntedHostileAction(prev,attacker.id,[target.id],true,attemptId)??prev);
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id !== attacker.id) return c;
        let nextConds = removeCondition(removeCondition(c.conditions, 'Sure Strike'), 'Aided');
        nextConds = nextConds.filter((k) => k.name !== 'Hidden' && k.name !== 'Undetected');
        if(isReviewedWispShock(c,weapon))nextConds=revealWispShock(c,nextConds);
        return {
          ...consumeFeintAttackEffects(c,target.id,!weapon.isRanged),
          lastWeaponStrikeRound:countsAsWeaponStrike(weapon)?round:c.lastWeaponStrikeRound,
          devisedRoll: devisedForStrike(attacker,target.id,weapon)!==undefined?null:c.devisedRoll,
          devisedTargetId:devisedForStrike(attacker,target.id,weapon)!==undefined?undefined:c.devisedTargetId,
          aidBonus: undefined,
          conditions: nextConds,
          weapons:
            weapon.reload > 0
              ? c.weapons.map((w) => (w.id === weapon.id ? { ...w, loaded: false } : w))
              : c.weapons,
        };
      })
    );
    focusActionAndReturn([{ x: attacker.x, y: attacker.y }, { x: target.x, y: target.y }], 900);
    const wpnVfxColors = vfxColorForDamageType(weapon.damageType);
    const hasSureStrike = hasCondition(attacker, 'Sure Strike');
    const vis = getStrikeVisibilityState(attacker, target, encounter, tileMap, lightSources, darknessZones,weapon.isRanged,false,boardStrikeGeometry().strike?.nowSeconds);
    if (vis.flatCheckDC > 0 && !hasSureStrike&&!shootingStarIgnoresConcealment(combatants,target.id,vis,shootingStar)) {
      const flatRoll = rollD20();
      if (flatRoll < vis.flatCheckDC) {
        recordAttempt('failure');
        playSfx('miss');
        spawnVfx(
          {
            kind: weapon.isRanged ? 'arrow' : 'miss_slash',
            fromX: attacker.x,
            fromY: attacker.y,
            toX: target.x,
            toY: target.y,
            color: '#94A3B8',
          },
          620
        );
        spawnFloat(target.x, target.y, 'MISSED (LIGHT)', 'miss');
        showResultBanner({
          actorName: attacker.name,
          actionName: options?.labelOverride ?? weapon.name,
          headline: `Missed in Shadow vs ${target.name}`,
          highlightValue: `Flat ${flatRoll}/${vis.flatCheckDC}`,
          detail: `${vis.reason} — flat check missed!`,
          tone: 'miss',
          degree: 'failure',
        });
        pushLog({
          actorName: attacker.name,
          side: attacker.side,
          action: options?.labelOverride ?? weapon.name,
          detail: `${vis.reason} — Flat check rolled ${flatRoll} vs DC ${vis.flatCheckDC} and missed!`,
          degree: 'failure',
        });
        return true;
      }
    }
    const usesDevised=attacker.stratagemMode!=='skill'&&devisedForStrike(attacker,target.id,weapon)!==undefined;
    const useInt=usesDevised&&attacker.className?.toLowerCase()==='investigator'&&!!attacker.playerAttributes&&attacker.stratagemUseInt!==false&&investigatorWeapon(weapon,attacker);
    if(attacker.side==='pc'){
      setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,conditions:consumeGuidance(c.conditions)}:c));
    }
    const traitsLower = weapon.traits.map((t) => t.toLowerCase());
    const extraAtkNotes: string[] = [];
    // A ranged attack provokes Reactive Strike from foes that have the attacker in reach.
    if (weapon.isRanged && (options?.actionCost ?? 1) > 0) {
      triggerReactiveStrikes(attacker, attacker, 'ranged attack','ranged');
    }
    const aidRes=resolvePreparedAid(attacker,undefined,{targetId:target.id,action:'strike'});
    const atkRes=getEffectiveAttackBonus(attacker,weapon,target,options?.mapOverride,{
      tileMap,combatants,
      ignoreCircumstancePenalties:hasSureStrike,includeGuidance:true,weaponHistoryTurnId:historyTurn,nonlethal:options?.nonlethal,
      ...(useInt?{attackAttributeOverride:'int' as const}:{}),
      extraModifiers:[...scopedIncomingAttackModifiers(attacker,target,weapon.isRanged,vis.state!=='hidden'),...taunt.modifiers,{source:'Prepared Aid',type:'circumstance',value:aidRes.value},{source:'Activity attack modifier',type:'untyped',value:options?.attackBonusMod??0}],
    });
    let bonus=atkRes.bonus;
    if(useInt)bonus+=stratagemAttributeDelta(attacker,weapon);
    for(const t of atkRes.modifierTrace){
      if(t.applied&&['Sweep','Backswing','Prepared Aid','Volley','Guidance','Activity attack modifier'].includes(t.modifier.source))
        extraAtkNotes.push(`${t.modifier.value>0?'+':''}${t.modifier.value} ${t.modifier.source}`);
    }
    const nimbleDodgeUsed=options?.dodgeDecision===true&&target.side==='pc'&&target.hasNimbleDodge&&canOfferReaction(target)&&!cannotAct(target);
    if(nimbleDodgeUsed){
      setCombatants(prev=>prev.map(c=>c.id===target.id?{...c,reactionAvailable:false}:c));
      extraAtkNotes.push(target.name+' Nimble Dodge (+2 circumstance AC)');
    }
    const movementDefense=options?.movementReactionFrom?blessedSwiftnessReactionDefense({...target,...options.movementReactionFrom},attacker,combatants,true,encounter,tileMap):[];
    const baseAcRes = getEffectiveAC(target, attacker, combatants, tileMap, { ranged: weapon.isRanged,shootingStar,extraCircumstanceAC:nimbleDodgeUsed?2:0,extraModifiers:movementDefense });
    const isOffGuard = baseAcRes.isOffGuard;
    const ac = baseAcRes.ac;
    const devised=devisedForStrike(attacker,target.id,weapon);
    const {nat,rollNote,total,degree,mode}=rollStrikeCheck(attacker,target.id,weapon,bonus,ac,rollDie);
    recordAttempt(degree);
    const jinxed=attackMisfortune(attacker);
    if(jinxed||nextRollFortune(attacker)){
      const harm=jinxed&&mode==='lower'?jinxedAttackChange(attemptId+':jinxed',attacker,degree,rollDie):undefined;
      setCombatants(prev=>{const spent=prev.map(c=>c.id===attacker.id?spendAttackMisfortune(c):c);return harm?applyJinxedAttack(spent,harm,turnOwner?.id):spent;});
      if(harm)pushLog({actorName:attacker.name,side:attacker.side,action:harm.source.name,detail:jinxedAttackLine(attacker,harm)});
    }
    if(shootingStar&&(degree==='success'||degree==='criticalSuccess'))setCombatants(prev=>grantShootingStarTrail(prev,attacker.id,target.id));
    options?.onAttackRoll?.();
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id === attacker.id) {
          return {
            ...c,
            conditions: consumeMonsterHunterReward(removeCondition(c.conditions, 'Taking Cover'),'Monster Hunter',target.id),
            targetsAttackedThisTurn: Array.from(new Set([...(c.targetsAttackedThisTurn ?? []), target.id])),
          };
        }
        if (c.id === target.id) {
          const next=consumeOverextendingFeint(c,attacker.id);
          return { ...next, conditions: consumeMonsterHunterReward(weapon.isRanged?next.conditions:next.conditions.filter((k) => !(k.consumeOnAttack && k.vsId === attacker.id)),'Monster Warden',attacker.id) };
        }
        return c;
      })
    );
    // Record observed enemy weapon or tighten enemy AC deduction bounds
    if (attacker.side === 'enemy') {
      setCombatants((prev) =>
        updateCombatantsWithEnemyIntel(prev, attacker.id, (intel) => ({
          ...intel,
          observedWeapons: Array.from(new Set([...intel.observedWeapons, weapon.name])),
        }))
      );
    }
    const acDeducedNote =
      target.side === 'enemy' ? recordEnemyAcDeduction(target, nat, total, degree, ac) : '';
    const vsAcDisplay = target.side === 'enemy' ? '' : ` vs AC ${ac}`;
    const rollBreakdown =
      attacker.side === 'enemy'
        ? `Rolled ${total}${vsAcDisplay}${isOffGuard ? ' (Off-Guard)' : ''}`
        : `Rolled ${total} (${rollNote} ${formatMod(bonus)}${vsAcDisplay}${isOffGuard ? ', Off-Guard' : ''}${extraAtkNotes.length ? `; ${extraAtkNotes.join(', ')}` : ''})`;
    // Hero Point Reroll offer for failed non-secret PC Strikes!
    if (
      attacker.side === 'pc' &&
      !options?.skipHeroPrompt && devised===undefined && !hasSureStrike &&
      (degree === 'failure' || degree === 'criticalFailure') &&
      attacker.heroPoints > 0
    ) {
      setPendingHeroReroll({
        pcId: attacker.id,
        pcName: attacker.name,
        label: `${options?.labelOverride ?? weapon.name} vs ${target.name}`,
        previousTotal: total,
        previousNat: nat,
        dc: ac,
        onReroll: () => {
          setCombatants((prev) =>
            prev.map((c) => (c.id === attacker.id ? { ...c, heroPoints: Math.max(0, c.heroPoints - 1) } : c))
          );
          executeStrike(attacker, target, weapon, {
            ...options,
            actionCost: 0,
            mapIncrement: 0,
            mapOverride: attacker.attacksThisTurn,
            historyAttemptId:attemptId,
            skipHeroPrompt: true,
          });
        },
      });
    }
    if(attacker.side==='enemy'&&actionCost>0)setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,lastStrikeHit:degree==='success'||degree==='criticalSuccess'?{targetId:target.id,weaponId:weapon.id}:undefined}:c));
    if (degree === 'failure' || degree === 'criticalFailure') {
      const certainDice=certainStratagemDice(attacker,useInt,degree);
      if(certainDice){
        const amount=Math.floor(rollFormula(certainDice+'d6').total/2);
        if(amount>0){
          if(options?.collectDamage)options.collectDamage([{type:weapon.damageType,amount,precision:amount}],[],false);
          else applyDamageToCombatant(target.id,amount,weapon.damageType,false,attacker.name,{precision:amount,attackerId:attacker.id,strike:true,nonlethal:strikeLethality(weapon,options?.nonlethal,attacker).nonlethal});
        }
        pushLog({actorName:attacker.name,side:attacker.side,action:'Certain Stratagem',detail:rollBreakdown+' — '+amount+' precision damage on miss.',degree});
        return true;
      }
      if (degree==='failure' && options?.halfPrecisionOnFail && options.bonusPrecisionDice) {
        const halfDmg = Math.max(1, Math.floor(rollFormula(`${options.bonusPrecisionDice}d6`).total / 2));
        spawnVfx(
          {
            kind: 'slash',
            fromX: attacker.x,
            fromY: attacker.y,
            toX: target.x,
            toY: target.y,
            color: '#F5C563',
          },
          680
        );
        applyDamageToCombatant(target.id, halfDmg, weapon.damageType, false, attacker.name,{precision:halfDmg,attackerId:attacker.id,strike:true});
        showResultBanner({
          actorName: attacker.name,
          actionName: options.labelOverride ?? weapon.name,
          headline: `Glancing Finisher on ${target.name}`,
          highlightValue: `-${halfDmg} HP`,
          detail: `${rollBreakdown} — Confident Finisher still deals ${halfDmg} precision damage!${acDeducedNote}`,
          tone: 'hit',
          degree,
        });
        pushLog({
          actorName: attacker.name,
          side: attacker.side,
          action: options.labelOverride ?? weapon.name,
          detail: `${rollBreakdown} — Confident Finisher still deals ${halfDmg} precision damage!${acDeducedNote}`,
          degree,
        });
        return true;
      }
      playSfx('miss');
      spawnVfx(
        {
          kind: weapon.isRanged ? 'arrow' : 'miss_slash',
          fromX: attacker.x,
          fromY: attacker.y,
          toX: target.x,
          toY: target.y,
          color: '#94A3B8',
        },
        620
      );
      spawnFloat(target.x, target.y, degree === 'criticalFailure' ? 'CRIT MISS' : 'MISS', 'miss');
      showResultBanner({
        actorName: attacker.name,
        actionName: options?.labelOverride ?? weapon.name,
        headline: `${degreeLabel(degree)} vs ${target.name}`,
        highlightValue: target.side === 'enemy' ? `Roll ${total}` : `${total} vs AC ${ac}`,
        detail: `${rollBreakdown}.${acDeducedNote}`,
        tone: 'miss',
        degree,
      });
      pushLog({
        actorName: attacker.name,
        side: attacker.side,
        action: options?.labelOverride ?? weapon.name,
        detail: `${rollBreakdown} — ${degreeLabel(degree)}.${acDeducedNote}`,
        degree,
      });
      return true;
    }
    // Calculate damage.
    const isCrit = degree === 'criticalSuccess';
    const sight=boardStrikeGeometry().strike;
    const damagePlan=planStrikeDamage(attacker,target,weapon,combatants,round,isCrit,isOffGuard,useInt,{...options,nonlethal:strikeLethality(weapon,options?.nonlethal,attacker).nonlethal,weaponHistoryTurnId:historyTurn,tileMap,
      attackerUnseen:!!sight&&!visualOriginVisible(target,attacker,combatants,sight)},rollDie);
    setCombatants(prev=>prev.map(c=>c.id===attacker.id?consumeSuccessfulStrikeRiders(c,target,weapon):c));
    let {baseDmg}=damagePlan;
    const {precisionDmg,diceRolled,rolledDiceCount,runeBonus,extraPackets,persistentOnHit,runeNotes,supportConditionsToApply,hunterUpdate}=damagePlan;
    if(hunterUpdate)setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,...hunterUpdate}:c));
    // Critical specialization (only for creatures with the feature)
    let critSpecText = '';
    const critSpecActive = criticalSpecializationActive(attacker,weapon,target,isOffGuard);
    if (isCrit && !critSpecActive && attacker.criticalSpecializationFromClass && classCriticalEligibility(attacker,weapon,target,isOffGuard)===undefined) critSpecText = ' (Critical specialization: manual eligibility review.)';
    if (isCrit && critSpecActive) {
      const spec = getCritSpecDescription(weapon.group);
      if (spec.label) critSpecText = ` ${spec.label}`;
      const classDc = attacker.classDC ?? weapon.attackBonus + 10;
      const saved = (() => {
        if (!spec.saveType) return false;
        const sm = getEffectiveSave(target, spec.saveType);
        const sn = rollD20();
        const sd = evaluateDegreeOfSuccess(sn, sn + sm, classDc);
        critSpecText += ` (${spec.saveType === 'fortitude' ? 'Fort' : 'Reflex'} ${sn + sm} vs DC ${classDc}: ${degreeLabel(sd)})`;
        return sd === 'success' || sd === 'criticalSuccess';
      })();
      if (spec.extraDamagePerDie) {
        baseDmg += spec.extraDamagePerDie * weapon.damageDice;
      }
      const nearSurface =
        !spec.needsAdjacentSurface || !!pinnedToSurface(target, tileMap, attacker.id);
      if (spec.condition && !saved && nearSurface) {
        const timing =
          spec.until === 'startOfYourNextTurn'
            ? { durationRounds: 1, expiresOnId: attacker.id, expiresAt: 'start' as const }
            : spec.until === 'endOfYourNextTurn'
            ? { durationRounds: 2, expiresOnId: attacker.id, expiresAt: 'end' as const }
            : {};
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? applyCombatConditionGrants(c,[spec.needsAdjacentSurface?pinnedToSurface(target,tileMap,attacker.id)!:{name:spec.condition!,value:spec.conditionValue,sourceId:attacker.id,...timing}])
              : c
          )
        );
      } else if (spec.needsAdjacentSurface && !nearSurface) {
        critSpecText += ' (no surface to pin to)';
      }
      if (spec.bleedDice) {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? applyCombatConditionGrants(c,[{name:'Persistent Damage',damageFormula:spec.bleedDice,damageType:'bleed'}])
              : c
          )
        );
      }
      if (spec.pushFt) {
        forcedMoveAway(target.id,attacker.id,spec.pushFt,'Weapon forced movement');
      }
      if (spec.splashToAdjacent) {
        const reach = meleeReachFt(attacker,weapon);
        const second = combatants.find(
          (c) =>
            c.id !== target.id &&
            c.id !== attacker.id &&
            !c.defeated &&
            creatureDistanceFt(c,target) === 5 &&
            withinCreatureReach(attacker,c,reach) &&
            c.side !== attacker.side &&
            getEffectiveAC(c, attacker, combatants, tileMap, { ranged: false }).ac < total
        );
        if (second) {
          applyDamageToCombatant(second.id, diceRolled, weapon.damageType, false, `${weapon.name} (axe)`);
          critSpecText += ` ${second.name} takes ${diceRolled}.`;
        }
      }
    }
    const runeConditions=propertyRuneCriticalConditions(attacker,weapon,target,isCrit,turnOwner?.id);
    if(runeConditions.length)setCombatants(prev=>prev.map(c=>c.id===target.id?applyCombatConditionGrants(c,runeConditions):c));
    const primaryDamage=Math.max(1,baseDmg+runeBonus);
    const weaponAlternative=firearmSpellstrike?volatileSparkSpellDefense(attacker,target,weapon,tileMap):boomingBlast?volatileSparkFirearmDefense(attacker,weapon):rangedSpellstrike?starlitSpanWeaponDefense(attacker,target,weapon,tileMap):shootingStar?concussiveWeaponDefense(weapon):undefined;
    const damagePackets=groupDamage([{amount:primaryDamage,type:weapon.damageType,precision:Math.min(primaryDamage,precisionDmg),...(weaponAlternative?{defenseAlternative:{...weaponAlternative,includesImmunity:true as const}}:{})},...extraPackets]);
    const totalRawDmg=damagePackets.reduce((sum,p)=>sum+p.amount,0);
    const precisionPart=damagePackets.reduce((sum,p)=>sum+(p.precision??0),0);
    const nonlethal=strikeLethality(weapon,options?.nonlethal,attacker).nonlethal&&(!extraPackets.length||damagePlan.hallowedOnly||damagePlan.cascadeOnly)&&!runeBonus&&!persistentOnHit.length&&!options?.extraSpellDamage;
    if(options?.nonlethal&&!nonlethal)pushLog({actorName:attacker.name,side:attacker.side,action:weapon.name,detail:'Mixed or added damage cannot be made nonlethal here; this hit deals lethal damage.'});
    if(weapon.attackEffects?.length) pushLog({actorName:attacker.name,side:attacker.side,action:weapon.name,detail:'Published on-hit effects: '+weapon.attackEffects.join(', ')+' (review unautomated effects).'});
    const damageSource=propertyRuneDamageSource(weapon,strikeDamageSource(attacker,weapon,{targetId:target.id,targetTraits:target.traits,mixed:(extraPackets.length>0&&!damagePlan.hallowedOnly&&!damagePlan.cascadeOnly&&!(extraPackets.length===1&&extraPackets[0].type==='spirit'&&spiritRageGhostTouch(attacker,weapon)))||runeBonus>0||supportConditionsToApply.length>0||Boolean(options?.extraSpellDamage),magicalLight:shadowStrikeLight(attacker,target,combatants,encounter,tileMap,lightSources,darknessZones)}));
    // Check PC Defensive Reactions (Shield Block / Nimble Dodge / Champion's Reaction) when an enemy hits a PC!
    if (attacker.side === 'enemy' && target.side === 'pc') {
      const attackSummary = `${attacker.name}’s ${weapon.name} rolled ${total} vs AC ${ac}${isOffGuard ? ' (Off-Guard)' : ''} → ${degreeLabel(degree)} for ${totalRawDmg} ${weapon.damageType}!`;
      const choices:DefensiveReactionChoice[]=[];
      const spellBlock=!nimbleDodgeUsed&&damagePackets.some(p=>physicalDamage(p.type))?magicShieldBlocks(combatants,target)[0]:undefined;
      if(spellBlock)choices.push({type:'magic_shield_block',reactorId:spellBlock.reactorId,label:target.name+' — magic Shield ('+spellBlock.hardness+' Hardness)'});
      if(!nimbleDodgeUsed&&canOfferReaction(target)&&!cannotAct(target)&&damagePackets.some(p=>physicalDamage(p.type))){
        if(target.hasShieldBlock&&target.shield&&target.shieldHeld!==false&&hasCondition(target,'Shield Raised')&&!isShieldBroken(target.shield))choices.push({type:'shield_block',reactorId:target.id,label:target.name+' — Shield Block ('+effectiveShieldHardness(target)+' Hardness)'});
      }
      choices.push(...championDamageChoices(combatants,target,attacker,damagePackets,tileMap,{nowSeconds:boardStrikeGeometry().strike?.nowSeconds,physicalAttack:true,strike:true,criticalAttack:isCrit,damageSource},isCrit));
      const phase=phaseFamiliarCandidate(combatants,target.id);
      if(phase&&totalRawDmg>0)choices.push({type:'phase_familiar',reactorId:phase.caster.id,label:phase.caster.name+' — Phase Familiar ('+phase.resistance+' resistance)'});
      if(choices.length){
        setPendingReaction({type:choices[0].type,reactorId:choices[0].reactorId,allyProtectedId:target.id,triggerActorId:attacker.id,triggerActionLabel:attackSummary,incomingDamage:totalRawDmg,damagePackets,persistentOnHit,precisionDamage:precisionPart,damageType:weapon.damageType,isCrit,diceCount:rolledDiceCount,degree,attackSummary,choices,criticalAttack:isCrit,nonlethalDamage:nonlethal,originalDamageContext:{physicalAttack:true,strike:true,damageSource}});
        return true;
      }
    }
    playSfx(isCrit ? 'crit' : 'hit');
    const strikeMainType = resolveMainDamageType(weapon.damageType, damagePackets);
    const strikeMainColors = vfxColorForDamageType(strikeMainType);
    spawnVfx(
      {
        kind: 'damage_icons',
        fromX: attacker.x,
        fromY: attacker.y,
        toX: target.x,
        toY: target.y,
        color: strikeMainColors.primary,
        secondaryColor: strikeMainColors.secondary,
        damageType: strikeMainType,
        affectedCells: cellsForCombatant(target),
        isCrit,
        diceCount: rolledDiceCount,
      },
      isCrit ? 860 : 760
    );
    if(options?.collectDamage)options.collectDamage(damagePackets,persistentOnHit,isCrit);
    else applyDamageToCombatant(target.id, totalRawDmg, weapon.damageType, isCrit, attacker.name, {
      precision: precisionPart,
      packets: damagePackets,
      persistent: persistentOnHit,
      attackerId: attacker.id,
      physicalAttack:true,
      strike:true,
      criticalAttack:isCrit,
      nonlethal,
      damageSource,
    });
    // Extra feat & Companion Support follow-ups (Slam Down / Intimidating Strike / Wolf / Cat / Bird Support)
    let extraNote = '';
    if (supportConditionsToApply.length > 0) {
      setCombatants((prev) =>
        prev.map((c) => {
          if (c.id !== target.id) return c;
          return applyCombatConditionGrants(c,supportConditionsToApply.map(sc=>({name:sc.name,durationRounds:sc.durationRounds,damageFormula:sc.damageFormula,damageType:sc.damageType})));
        })
      );
      extraNote += ` (${supportConditionsToApply.map((s) => s.label).join(', ')})!`;
    }
    if (options?.frightenOnHit) {
      const fVal = isCrit ? 2 : 1;
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === target.id
            ? applyCombatConditionGrants(c,[{name:'Frightened',value:fVal}])
            : c
        )
      );
      extraNote += ` Target is Frightened ${fVal}!`;
    }
    const detailLine = `${rollBreakdown} → ${degreeLabel(degree)} for ${totalRawDmg} ${weapon.damageType}${runeNotes.length ? ` (${runeNotes.join(', ')})` : ''}!${critSpecText}${extraNote}${acDeducedNote}`;
    showResultBanner({
      actorName: attacker.name,
      actionName: options?.labelOverride ?? weapon.name,
      headline: isCrit ? `CRITICAL HIT on ${target.name}!` : `Hit ${target.name}`,
      highlightValue: `-${totalRawDmg} ${weapon.damageType.slice(0, 4).toUpperCase()}`,
      detail: detailLine,
      tone: isCrit ? 'crit' : 'hit',
      degree,
    });
    pushLog({
      actorName: attacker.name,
      side: attacker.side,
      action: options?.labelOverride ?? weapon.name,
      detail: detailLine,
      degree,
    });
    return true;
}
