import {effectiveShieldHardness,effectiveShieldWeapon,isShieldAttachment} from '../lib/playerRules';
import {sustainedHexCondition,lifeBoostCondition,witchConditionValue,planFreeWitchHex,planCompiledCackle,phaseFamiliarCandidate,planPhaseFamiliar,evilEyeSickenedFloor} from '../lib/rules/integration/witchHexEffects';
import { isSizeSpell, sizeSpellMode, planSizeSpell, applySizeSpellPlan, meleeReachFt } from '../lib/rules/combat/sizeEffects';
import { buildAreaWaveCells, cellsForCombatant, computeVfxDurationMs, countFormulaDice, countSpellDice, defenseOverlayItemsFromEventData, effectiveVfxDiceCount, footprintCenter as vfxFootprintCenter, resolveMainDamageType, type DefenseOverlayItem } from '../lib/rules/combat/attackVfx';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  Gavel,
  Heart,
  Layers,
  LocateFixed,
  Minus,
  Plus,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Wind,
  X,
  Zap,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  addOrUpdateCondition,
  resolveRolledEffectSave,
  buildTileMap,
  cannotAct,
  checkLineAndCover,
  getAreaCoverBonus,
  resolveCombatPerceptionDC,
  getEffectiveSkill,
  resolveCombatSkillCheck,
  isOffGuardAgainst,
  isShieldBroken,
  statusBonus,
  statusPenalty,
  tickConditionDurations,
  unseenStateFor,
  computeReachableCells,
  computeSquareLightLevel,
  decideEnemyAction,
  findOpenTileNear,
  getBurstCells,
  getConeCells,
  getConditionValue,
  getEffectiveAC,
  getEffectiveAttackBonus,
  getEffectiveSave,
  resolveAthleticsDefenseDC,
  getEmanationCells,
  getLineCells,
  getPf2eDistanceFt3D,
  getTargetVisibilityState,
  getTileElevationFt,
  hasCondition,
  initializeEncounterWithExploration,
  isFlankedBy,
  removeCondition,
  tileKey,
  occupiedSquareKeys,
  creatureDistanceFt, withinCreatureReach, checkCreatureLine, occupiesSquare, canPlaceFootprint, creatureSizeRank, nearestLegalAnchor,
} from '../lib/combatEngine';
import {
  computeMAP,
  degreeColorClass,
  degreeLabel,
  evaluateDegreeOfSuccess,
  extractCritTraitDie,
  formatMod,
  getLevelDC,
  rollD20,
  rollDie,
  rollFormula,
  rollSecretCheck,
  formatSecretRollText,
} from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import { groupDamage, physicalDamage, reduceDamagePackets, supportedAdditionalDamage, resolveDamagePackets } from '../lib/damagePackets';
import type { DamagePacket, DamageComponent, DefensiveReactionChoice } from '../types/pf2e';
import { CHAMPION_REACTIONS, championHitTargetEligible, championSelfishResistance, recordChampionSelfReaction, championReprisalDice, ironCommandEligible, ironCommandDecision, grandeurReveal, championDevotionStatistic, championAllyResistance, redemptionDecision } from '../lib/rules/progression/champion';
import {eligibleSpellstrike,devisedForStrike,canDualWield,lowerFrightened,guidanceBonus,consumeGuidance,effectiveRunicWeapon,runicWeaponEligible,playerTurnActions,combineStrikePackets,baneAffected,withinSpellAura,medicineChoices,investigatorWeapon,strategicDice,stratagemAttributeDelta,swashbucklerPrecision,panacheAfterBravado,swashbucklerBravado,rangerPrecisionDice,knownKineticElements,blastElements,blastDamageDice,playerRecoveryDC,stylishBonus,rageDamageProfile,activeSkillStratagem,canOfferReaction,championReactionInRange,weaponHands,weaponHeld,weaponReady,availableHands,equipWeapon,equipShield,canReloadWeapon} from '../lib/playerRules';
import {
  CombatResultBanner,
  CombatResultOverlay,
  CombatVfxEvent,
  CombatVfxLayer,
  PersistentDamageIcon,
  SpellTargetPromptIcon,
  StatModifierIcon,
  vfxColorForDamageType,
} from './CombatVfxLayer';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

type Ports = Pick<TacticalBoardViewContext,"tileMap"|"setCombatants"|"combatants"|"pendingReaction"|"setPendingReaction"|"turnOwner"|"pushLog"|"spawnVfx"|"showResultBanner"|"applyDamageToCombatant"|"executeStrike">;
export function executeLegacyBoardReaction(ports:Ports,accept: boolean,choice?:DefensiveReactionChoice): void {
  const { tileMap, setCombatants, combatants, pendingReaction, setPendingReaction, turnOwner, pushLog, spawnVfx, showResultBanner, applyDamageToCombatant, executeStrike } = ports;
    if (!pendingReaction) return;
    const pr = choice?{...pendingReaction,type:choice.type,reactorId:choice.reactorId}:pendingReaction;
    setPendingReaction(null);
    const reactor = combatants.find((c) => c.id === pr.reactorId);
    if(pr.onDecision){pr.onDecision(accept&&!!reactor&&canOfferReaction(reactor)&&!cannotAct(reactor));return;}
    const targetId = pr.allyProtectedId ?? pr.reactorId;
    let dmg = pr.incomingDamage ?? 0;
    let reactionResistance:number|undefined;
    let reactionDamageIncrease:number|undefined;
    let counterDamage:{amount:number;type:string;targetId:string;name:string;sourceId:string}|undefined;
    let preventTrigger=false;
    let packets=pr.damagePackets??[{amount:dmg,type:pr.damageType??'slashing',precision:pr.precisionDamage}];

    let phaseResistance=0;
    if (accept && reactor&&canOfferReaction(reactor)&&!cannotAct(reactor)) {
      if(pr.type==='phase_familiar'){
        const natural=rollD20(),result=planPhaseFamiliar(combatants,targetId,reactor.id,natural);
        if(result){phaseResistance=result.resistance;setCombatants(prev=>planPhaseFamiliar(prev,targetId,reactor.id,natural)?.state??prev);pushLog({actorName:reactor.name,side:'pc',action:'Phase Familiar',detail:result.disrupted?'Hex disrupted; Focus Point and reaction spent.':'Resistance '+phaseResistance+' to all triggering damage; precision immunity.'});}
      } else if(pr.type==='magic_shield_block'&&reactor.reactionAvailable&&hasCondition(reactor,'Magic Shield')){
        const hard=getConditionValue(reactor,'Magic Shield');packets=reduceDamagePackets(packets,hard,!pr.magicalDamage);dmg=packets.reduce((n,p)=>n+p.amount,0);
        setCombatants(prev=>prev.map(c=>c.id===reactor.id?{...c,reactionAvailable:false,conditions:addOrUpdateCondition(removeCondition(c.conditions,'Magic Shield'),{name:'Shield Spell Immunity',durationRounds:100})}:c));
        pushLog({actorName:reactor.name,side:'pc',action:'Shield spell — Block',detail:'Hardness '+hard+'; '+dmg+' damage remaining. Cannot cast Shield for 10 minutes.'});
      } else if (pr.type === 'shield_block' && reactor.shield&&reactor.shieldHeld!==false&&hasCondition(reactor,'Shield Raised')&&!isShieldBroken(reactor.shield)) {
        const hard = effectiveShieldHardness(reactor);
        packets=reduceDamagePackets(packets,hard,true);
        const shieldDmg=packets.filter(p=>physicalDamage(p.type)).reduce((sum,p)=>sum+p.amount,0);
        dmg=packets.reduce((sum,p)=>sum+p.amount,0);
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === reactor.id && c.shield
              ? {
                  ...c,
                  reactionAvailable: false,
                  shield: { ...c.shield, currentHp: Math.max(0, c.shield.currentHp - shieldDmg) },
                }
              : c
          )
        );
        spawnVfx(
          {
            kind: 'shield_ward',
            fromX: reactor.x,
            fromY: reactor.y,
            toX: reactor.x,
            toY: reactor.y,
            color: '#60A5FA',
            secondaryColor: '#DBEAFE',
          },
          820
        );
        showResultBanner({
          actorName: reactor.name,
          actionName: 'Shield Block ↺',
          headline: `Blocked ${hard} Damage!`,
          highlightValue: `-${dmg} HP`,
          detail: `Hardness ${hard} absorbed blow (${dmg} HP to self & shield).`,
          tone: 'buff',
        });
        pushLog({
          actorName: reactor.name,
          side: 'pc',
          action: 'Shield Block ↺',
          detail: `Hardness ${hard} absorbed damage (${dmg} HP to self & shield).`,
        });
      } else if (pr.type === 'champions_reaction') {
        const cause = reactor.championCause;
        const res = cause==='desecration'?championSelfishResistance(reactor.level):championAllyResistance(reactor.level);
        const protectedUnit = combatants.find(c => c.id === targetId);
        const foe = combatants.find(c => c.id === pr.triggerActorId);
        if (protectedUnit && foe && championHitTargetEligible(reactor,protectedUnit.id) && res>0 && resolveDamagePackets(protectedUnit,packets).total>0 &&
            (cause!=='obedience'||ironCommandEligible(foe)) &&
            championReactionInRange(creatureDistanceFt(reactor,protectedUnit),creatureDistanceFt(reactor,foe),
              checkCreatureLine(reactor,protectedUnit,tileMap).blocked,checkCreatureLine(reactor,foe,tileMap).blocked)) {
        const ordinaryDamage=resolveDamagePackets(protectedUnit,packets).total;
        const protectedDamage=resolveDamagePackets({...protectedUnit,resistances:[...(protectedUnit.resistances??[]),{type:'all',value:res}]},packets).total;
        let detail = '';
        let enfeebleFoe = false;
        let kneelFoe=false;
        if (cause==='redemption' && redemptionDecision(!!foe.traits?.some(t=>t.toLowerCase()==='mindless'),protectedDamage)==='repent') {
          dmg=0;packets=[];preventTrigger=true;
          detail = 'Glimpse of Redemption: '+foe.name+' repents; '+protectedUnit.name+' takes no triggering damage.';
        } else if(cause==='obedience'||cause==='iniquity'){
          const dice=championReprisalDice(reactor.level);
          const name=CHAMPION_REACTIONS[cause];
          if(cause==='obedience'){
            kneelFoe=ironCommandDecision(foe,dice)==='kneel';
            if(!kneelFoe)counterDamage={amount:rollFormula(dice+'d6').total,type:'mental',targetId:foe.id,name,sourceId:reactor.id};
            detail=name+': '+foe.name+(kneelFoe?' kneels (Prone).':' refuses and takes '+counterDamage!.amount+' mental damage.')+' Your Strikes against it gain extra spirit damage through your next turn.';
          }else{
            reactionDamageIncrease=rollFormula(dice+'d6').total;
            counterDamage={amount:rollFormula(dice+'d6').total,type:'spirit',targetId:foe.id,name,sourceId:reactor.id};
            detail=name+': take '+reactionDamageIncrease+' additional triggering damage; '+foe.name+' takes '+counterDamage.amount+' spirit damage. Your Strikes against it gain extra spirit damage through your next turn.';
          }
        } else {
          reactionResistance=res;
          if(cause==='redemption'){
            enfeebleFoe=true;
            detail='Glimpse of Redemption: '+foe.name+' refuses; resistance '+res+' and Enfeebled 2 until the end of its next turn.';
          } else if(cause==='desecration'){
            detail='Selfish Shield: resistance '+res+' against triggering damage; extra spirit damage on Strikes against '+foe.name+' until the end of your next turn.';
          } else if(cause==='grandeur'){
            detail='Flash of Grandeur: resistance '+res+'; revealing light surrounds '+foe.name+' through the end of your next turn.';
          } else if(cause==='liberation'){
            detail='Liberating Step: resistance '+res+'. The ally may attempt a free Escape or new save, then Step for free (manual).';
          } else {
            detail='Retributive Strike: '+protectedUnit.name+' gains resistance '+res+' against the triggering damage.';
          }
        }
        const prevented=preventTrigger?ordinaryDamage:reactionResistance===undefined?0:Math.max(0,ordinaryDamage-protectedDamage);
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === reactor.id
              ? { ...recordChampionSelfReaction(c,foe.id,turnOwner?.id===c.id), reactionAvailable: false }
              : c.id === pr.triggerActorId && cause==='grandeur'
              ? grandeurReveal(c,reactor,turnOwner?.id===reactor.id)
              : c.id === pr.triggerActorId && kneelFoe
              ? {...c,conditions:addOrUpdateCondition(c.conditions,{name:'Prone'})}
              : c.id === pr.triggerActorId && enfeebleFoe
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Enfeebled',
                    value: 2,
                    durationRounds: turnOwner?.id===c.id?2:1,
                    expiresOnId: c.id,
                    expiresAt: 'end',
                  }),
                }
              : c
          )
        );
        spawnVfx(
          {
            kind: 'shield_ward',
            fromX: reactor.x,
            fromY: reactor.y,
            toX: protectedUnit.x,
            toY: protectedUnit.y,
            color: '#F5C563',
            secondaryColor: '#FEF9C3',
          },
          840
        );
        showResultBanner({
          actorName: reactor.name,
          actionName: 'Champion’s Reaction ↺',
          headline: cause==='obedience'||cause==='iniquity'?CHAMPION_REACTIONS[cause]:`Shielded ${protectedUnit.name}!`,
          highlightValue: prevented>0?`-${prevented} DMG`:undefined,
          detail,
          tone: 'buff',
        });
        pushLog({ actorName: reactor.name, side: 'pc', action: 'Champion’s Reaction ↺', detail });
        // Retributive Strike: Strike the foe if it's within reach.
        if (cause==='justice' && !foe.defeated) {
          const melee = reactor.weapons.find((w) => !w.isRanged&&weaponReady(reactor,w));
          if (melee && withinCreatureReach(reactor,foe,meleeReachFt(reactor,melee))) {
            window.setTimeout(() => {
              executeStrike(reactor, foe, melee, { actionCost: 0, mapIncrement: 0, mapOverride: 0, labelOverride: 'Retributive Strike' });
            }, 0);
          }
        }
        }
      }
    }

    const attacker = combatants.find((c) => c.id === pr.triggerActorId);
    if (pr.attackSummary) {
      pushLog({
        actorName: attacker?.name ?? 'Enemy',
        side: attacker?.side ?? 'enemy',
        action: 'Strike',
        detail: pr.attackSummary,
        degree: pr.degree,
      });
    }

    if(pr.type!=='shield_block'&&pr.type!=='magic_shield_block'&&pr.type!=='champions_reaction'&&pr.type!=='phase_familiar') packets=reduceDamagePackets(packets,Math.max(0,(pr.incomingDamage??0)-dmg));
    if (!preventTrigger && (dmg > 0 || pr.persistentOnHit?.length || pr.persistentRecovery?.length)) {
      playSfx(pr.isCrit ? 'crit' : 'hit');
      const targetUnit = combatants.find((c) => c.id === targetId);
      if (targetUnit) {
        const reactDmgType = resolveMainDamageType(pr.damageType ?? 'slashing', packets);
        const reactCols = vfxColorForDamageType(reactDmgType);
        spawnVfx(
          {
            kind: 'damage_icons',
            fromX: attacker?.x ?? targetUnit.x,
            fromY: attacker?.y ?? targetUnit.y,
            toX: targetUnit.x,
            toY: targetUnit.y,
            color: reactCols.primary,
            secondaryColor: reactCols.secondary,
            damageType: reactDmgType,
            affectedCells: cellsForCombatant(targetUnit),
            isCrit: Boolean(pr.isCrit),
            diceCount: pr.diceCount ?? effectiveVfxDiceCount(1, Boolean(pr.isCrit)),
          },
          pr.isCrit ? 860 : 760
        );
      }
      applyDamageToCombatant(targetId, dmg, pr.damageType ?? 'slashing', Boolean(pr.isCrit), attacker?.name ?? 'Enemy Strike', { packets, persistent:pr.persistentOnHit,persistentRecovery:pr.persistentRecovery,falling:pr.fallingDamage,attackerId:pr.persistentRecovery?.length||pr.fallingDamage?undefined:attacker?.id,physicalAttack:!!pr.attackSummary,strike:!!pr.attackSummary,criticalAttack:pr.criticalAttack===true,nonlethal:pr.nonlethalDamage===true,magical:pr.magicalDamage,reactionResistance,reactionDamageIncrease,phaseFamiliarResistance:phaseResistance,defensiveReactionResolved:true });
    } else if (accept) {
      playSfx('shieldBlock');
    }
    if(counterDamage)applyDamageToCombatant(counterDamage.targetId,counterDamage.amount,counterDamage.type,false,counterDamage.name,{attackerId:counterDamage.sourceId});
}
