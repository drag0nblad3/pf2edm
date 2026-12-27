import {isHealingBomb} from './alchemistActions';
import {isSpellgun} from '../effects/compiledSpellguns';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {isSpecialAmmunition} from '../effects/compiledAmmunition';
import {isActivityItem} from '../effects/compiledItemActivities';
import {isUtilityOil} from '../effects/compiledUtilityOils';
import {spendItemUse} from '../resolution/itemUses';
import {conditionCounteractDoseSource} from './conditionCounteractDose';
import {externalRemedySource} from './externalRemedyDefinitions';
import {activatesAsAction} from './affixedArmorActivation';
import {activatesWhenAffixed} from './talismanStock';
import { objectItemReview } from '../../compendium/reviewedObjectItems';
import {isVoidHealingOilSource} from './healingConsumableAdmission';
import {isPreventiveDoseSource} from './timedConsumableEffects';
import {compiledLight} from '../effects/compiledLights';
import {TORCH_SOURCE} from './illumination';
import {isCoatingDose} from '../effects/compiledCoatings';
import {isPlayerInjuryPoison} from '../imports/playerInjuryPoisons';
import {settleCombatConditionGrants,clearCombatConditions} from './combatConditionGrants';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import type { Combatant, CombatLogEntry, DegreeOfSuccess, FloatingText, GridTile, PendingHeroReroll, WeaponAttack } from '../../../types/pf2e';
import { burnItSpellBonus } from '../../spellEffects';
import type { CombatResultBanner, CombatVfxEvent } from '../../../components/CombatVfxLayer';
import { vfxColorForDamageType } from '../../../components/CombatVfxLayer';
import { getEffectiveAttackBonus, getEffectiveAC } from '../../combatEngine';
import { rollD20, rollFormula, evaluateDegreeOfSuccess, formatMod, degreeLabel } from '../../pf2eRules';
import { playSfx } from '../../sfx';
import { cellsForCombatant, countFormulaDice, effectiveVfxDiceCount } from '../combat/attackVfx';
import type { RandomSource } from '../core/contracts';
import { planBombStrike, combatResearchField, type BombStrikePlan } from './alchemistActions';

/** Replay random draws so preview and commit agree. */
export function replayableRandom(): () => RandomSource {
  const values: number[] = [];
  return () => { let i = 0; return { next: () => (i < values.length ? values[i++] : (values[i++] = Math.random())) }; };
}

/** Alchemy-created items do not debit purchased stock. */
export const isAlchemistInfusion = (item: { infused?: boolean; quickAlchemyExpiry?: string }) => Boolean(item.infused || item.quickAlchemyExpiry);

type BombPresentationContext = Pick<BoardConsumableContext, 'spawnVfx' | 'applyDamageToCombatant' | 'pushLog' | 'showResultBanner' | 'setCombatants' | 'recordEnemyAcDeduction' | 'focusActionAndReturn'>;

/** Apply a planned bomb Strike's damage, persistent damage, rider and presentation. */
export function presentBombPlan(ctx: BombPresentationContext, actor: Combatant, target: Combatant, itemName: string, plan: BombStrikePlan, actionLabel: string): void {
  const { natural, total, ac, degree } = plan;
  ctx.focusActionAndReturn([{ x: actor.x, y: actor.y }, { x: target.x, y: target.y }], 1050);
  const acNote = ctx.recordEnemyAcDeduction(target, natural, total, degree, ac);
  const primary = plan.damage.find(d => d.targetId === target.id);
  const dType = primary?.type ?? 'acid';
  const col = vfxColorForDamageType(dType);
  if (primary) ctx.spawnVfx({ kind: 'damage_icons', fromX: actor.x, fromY: actor.y, toX: target.x, toY: target.y, color: col.primary, secondaryColor: col.secondary, damageType: dType, affectedCells: cellsForCombatant(target), isCrit: primary.isCrit, diceCount: primary.splash ? 1 : 2 }, primary.isCrit ? 860 : 780);
  else ctx.spawnVfx({ kind: 'arrow', fromX: actor.x, fromY: actor.y, toX: target.x, toY: target.y, color: '#94A3B8' }, 620);
  const notes: string[] = [];
  for (const d of plan.damage) {
    // The board applies mitigation inside its state update, so report the rolled amount.
    ctx.applyDamageToCombatant(d.targetId, d.amount, d.type, d.isCrit, d.splash ? `${itemName} Splash` : itemName,
      { attackerId: actor.id, criticalAttack: d.isCrit, ...(d.persistent||d.additionalPersistent?.length ? { persistent: [...(d.persistent?[d.persistent]:[]),...(d.additionalPersistent??[])] } : {}) });
    notes.push(`${d.targetId === target.id ? target.name : 'splash'} ${d.amount} ${d.type}${d.splash ? ' splash' : ''}${d.persistent ? ` + ${d.persistent.formula} persistent ${d.persistent.type}` : ''}`);
  }
  if (plan.condition) {
    const { targetId, condition } = plan.condition;
    ctx.setCombatants(prev => settleCombatConditionGrants(prev,targetId,[condition],{sourceId:actor.id,applicationId:condition.applicationId??'bomb-rider'}));
    notes.push(`${condition.name}`);
  }
  playSfx(degree === 'criticalSuccess' ? 'crit' : degree === 'success' ? 'hit' : 'miss');
  const hit = degree === 'success' || degree === 'criticalSuccess';
  ctx.showResultBanner({ actorName: actor.name, actionName: itemName, headline: `${itemName}: ${degreeLabel(degree)}`, highlightValue: primary ? `${primary.amount} ${dType}` : `Roll ${total}`,
    detail: `Rolled ${total} (d20=${natural}) vs AC ${ac}. ${notes.join('; ') || 'No damage.'}${acNote}`, tone: degree === 'criticalSuccess' ? 'crit' : hit ? 'hit' : 'miss', degree });
  ctx.pushLog({ actorName: actor.name, side: actor.side, action: actionLabel, degree, rollSummary: `Roll ${total}`, detail: `${notes.join('; ') || `Misses ${target.name}`}.${acNote}` });
}

type CombatantUpdater = (update: (prev: Combatant[]) => Combatant[]) => void;
type PushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => void;
type SpawnFloat = (x: number, y: number, text: string, tone: FloatingText['tone']) => void;
type SpawnVfx = (fx: Omit<CombatVfxEvent, 'id'>, durationMs?: number) => void;
type ShowResultBanner = (banner: Omit<CombatResultBanner, 'id'>, durationMs?: number) => void;
interface BoardConsumableContext {
  pendingHeroReroll: PendingHeroReroll | null;
  tryNativeBomb?:(itemId:string,targetId:string)=>boolean;
  tryNativeHealingItem?:(itemId:string,recipientId?:string,mutagenSkill?:string)=>boolean;
  tryObjectItem?:(itemId:string)=>boolean;
  /** Apply Poison: put a held injury poison on a wielded weapon (native resolver). */
  tryApplyPoison?:(itemId:string)=>string|undefined;
  /** Apply an oil: choose a weapon or armor within reach (native resolver). */
  /** Refusal reason, or undefined when the armor talisman was activated. */
  tryActivateAffixed?:(itemId:string)=>string|undefined;
  tryApplyCoating?:(itemId:string)=>string|undefined;
  /** Activate a piece of ammunition for the next shot of a held weapon. */
  tryActivateAmmunition?:(itemId:string)=>string|undefined;
  /** Throw or break an item whose whole effect is one save against an area. */
  tryItemActivity?:(itemId:string)=>string|undefined;
  tryNativeDamageItem?:(itemId:string,targetId:string)=>boolean;
  /** Says why the spellgun cannot be shot, if it cannot. */
  tryFireSpellgun?:(itemId:string,targetId:string|undefined)=>string|undefined;
  activeCombatant: Combatant | null | undefined;
  activeActionsRemaining: number;
  combatants: Combatant[];
  selectedTarget: Combatant | null | undefined;
  showResultBanner: ShowResultBanner;
  spendActions: (actorId: string, cost: number) => void;
  focusActionAndReturn: (points: { x: number; y: number }[], holdMs?: number) => void;
  spawnVfx: SpawnVfx;
  applyDamageToCombatant: (targetId: string, damage: number, damageType: string, isCrit?: boolean, sourceName?: string, extra?: { attackerId?: string; criticalAttack?: boolean; persistent?: { formula: string; type: string }[] }) => number;
  pushLog: PushLog;
  tileMap: Map<string, GridTile>;
  recordEnemyAcDeduction: (target: Combatant, nat: number, total: number, degree: DegreeOfSuccess, effAc: number) => string;
  setCombatants: CombatantUpdater;
  healCombatant: (targetId: string, amount: number, magical?: boolean) => void;
  spawnFloat: SpawnFloat;
  setConsumablesUsedByPc: (update: (prev: Record<string, string[]>) => Record<string, string[]>) => void;
}

/** Legacy consumable settlement. */
export function executeBoardConsumable({ tryFireSpellgun, tryItemActivity, tryActivateAffixed, tryActivateAmmunition, tryApplyCoating, tryApplyPoison, tryObjectItem, pendingHeroReroll, tryNativeDamageItem, tryNativeHealingItem, tryNativeBomb, activeCombatant, activeActionsRemaining, combatants, selectedTarget, showResultBanner, spendActions, focusActionAndReturn, spawnVfx, applyDamageToCombatant, pushLog, tileMap, recordEnemyAcDeduction, setCombatants, healCombatant, spawnFloat, setConsumablesUsedByPc }: BoardConsumableContext, itemId: string, mutagenSkill?:string): void {
    if(pendingHeroReroll)return;
    if (!activeCombatant || activeCombatant.side !== 'pc' || activeActionsRemaining < 1) return;
    const item = activeCombatant.consumables?.find((i) => i.id === itemId && i.quantity > i.usedThisSession);
    if (!item||activeCombatant.reservedDose===itemId||item.equipmentSourceId===TORCH_SOURCE) return;
    if(compiledLight(item.equipmentSourceId)){showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Prepare light before battle',detail:'Use the expedition Light sources panel to activate this item.',tone:'info'});return;}
    if(activatesAsAction(item.equipmentSourceId)){const reason=tryActivateAffixed?tryActivateAffixed(item.id):'Talismans are unavailable here';if(reason)showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Cannot activate talisman',detail:reason,tone:'info'});return;}
    if(activatesWhenAffixed(item)){showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Offered when it applies',detail:'Affix it in the roster first. Its free activation is then offered as a choice when its trigger happens.',tone:'info'});return;}
    // A malformed reviewed timed drink must never reach a legacy damage route.
    if((isPreventiveDoseSource(item)||isVoidHealingOilSource(item)||externalRemedySource(item.equipmentSourceId)||conditionCounteractDoseSource(item.equipmentSourceId))&&item.damageFormula){showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Activation unavailable',detail:'This timed dose has an unsupported damage payload.',tone:'info'});return;}
    if(item.category==='bomb'&&item.equipmentSourceId&&item.riderManual){showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Activation unavailable',detail:item.riderManual,tone:'info'});return;}
    if(objectItemReview(item.equipmentSourceId)){tryObjectItem?.(item.id);return;}
    if(isUtilityOil(item)){showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Use between battles',detail:'Apply this oil from the Oils panel while exploring.',tone:'info'});return;}
    if(isCoatingDose(item)){const reason=tryApplyCoating?tryApplyCoating(item.id):'Oils are unavailable here';if(reason)showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Cannot apply oil',detail:reason,tone:'info'});return;}
    if(isSpecialAmmunition(item)){const reason=tryActivateAmmunition?tryActivateAmmunition(item.id):'Ammunition is unavailable here';if(reason)showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Cannot activate ammunition',detail:reason,tone:'info'});return;}
    if(isSpellgun(item)){const reason=tryFireSpellgun?tryFireSpellgun(item.id,selectedTarget?.id):'Spellguns are unavailable here';if(reason)showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Cannot fire',detail:reason,tone:'info'});return;}
    if(isActivityItem(item)){const reason=tryItemActivity?tryItemActivity(item.id):'This item is unavailable here';if(reason)showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Cannot use item',detail:reason,tone:'info'});return;}
    if(isPlayerInjuryPoison(item.equipmentSourceId)){const reason=tryApplyPoison?tryApplyPoison(item.id):'Apply Poison is unavailable here';if(reason)showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Cannot apply poison',detail:reason,tone:'info'});return;}
    if(item.category==='scroll'&&item.scrollSpell){showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Cast from scroll',detail:'Draw the scroll and use its entry in the Spells tab.',tone:'info'});return;}

    const distBetween = (a: Combatant, b: Combatant) =>
      creatureDistanceFt(a, b);

    // Alchemical bombs (versatile vials included) Strike through the alchemist rules engine.
    if (item.category === 'bomb' && item.damageFormula && !item.autoHit) {
      const target = selectedTarget && selectedTarget.side !== activeCombatant.side && !selectedTarget.defeated
        ? selectedTarget
        : combatants.filter(c => c.side !== activeCombatant.side && !c.defeated).sort((a, b) => distBetween(activeCombatant, a) - distBetween(activeCombatant, b))[0];
      if (!target) { showResultBanner({ actorName: activeCombatant.name, actionName: item.name, headline: 'No Target', detail: 'Select an enemy to throw at.', tone: 'info' }); return; }
      if(tryNativeBomb?.(item.id,target.id))return;
      if(item.equipmentSourceId&&!item.infused&&!item.quickAlchemyExpiry){showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Cannot Throw',detail:'Draw the owned bomb and use a supported native Strike target.',tone:'info'});return;}
      const rnd = replayableRandom();
      // Burn It!: fire alchemy status bonus, level/4 (min 1).
      const burnIt = burnItSpellBonus(activeCombatant, (item.itemLevel ?? 0) / 2, [{ type: item.damageType ?? 'acid', amount: 1 }]);
      const opts = { extraDamageBonus: burnIt, selectiveSplash: combatResearchField(activeCombatant) === 'Bomber' };
      const run = (state: Combatant[]) => planBombStrike(state, activeCombatant.id, activeCombatant.id, target.id, item.id, rnd(), tileMap, opts);
      const first = run(combatants);
      if (!first.ok) { showResultBanner({ actorName: activeCombatant.name, actionName: item.name, headline: 'Cannot Throw', detail: first.reason, tone: 'info' }); return; }
      setCombatants(prev => { const r = run(prev); return r.ok ? r.state : prev; });
      presentBombPlan({ spawnVfx, applyDamageToCombatant, pushLog, showResultBanner, setCombatants, recordEnemyAcDeduction, focusActionAndReturn }, activeCombatant, target, item.name, first.plan, `Throw ${item.name} (1◆)`);
      if (activeCombatant.sourceCharacterId && !isAlchemistInfusion(item)) {
        setConsumablesUsedByPc(prev => ({ ...prev, [activeCombatant.sourceCharacterId!]: [...(prev[activeCombatant.sourceCharacterId!] ?? []), item.name] }));
      }
      return;
    }

    // Offensive consumable (attack scroll or legacy auto-hit item)
    if (item.damageFormula) {
      const rangeLimit = item.autoHit ? 60 : 25;
      const aliveEnemies = combatants.filter((c) => c.side === 'enemy' && !c.defeated);
      const explicitTarget =
        selectedTarget && selectedTarget.side === 'enemy' && !selectedTarget.defeated
          ? selectedTarget
          : null;
      const target =
        explicitTarget && distBetween(activeCombatant, explicitTarget) <= rangeLimit
          ? explicitTarget
          : aliveEnemies
              .filter((e) => distBetween(activeCombatant, e) <= rangeLimit)
              .sort((a, b) => distBetween(activeCombatant, a) - distBetween(activeCombatant, b))[0] ?? null;

      if (!target) {
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: item.name,
          headline: 'No Target in Range',
          detail: `${item.name} requires an enemy within ${rangeLimit} ft.`,
          tone: 'info',
        });
        return;
      }

      if(tryNativeDamageItem?.(item.id,target.id))return;
      spendActions(activeCombatant.id, 1);
      focusActionAndReturn(
        [
          { x: activeCombatant.x, y: activeCombatant.y },
          { x: target.x, y: target.y },
        ],
        1050
      );

      const dType = item.damageType || 'force';
      const elemCol = vfxColorForDamageType(dType);
      const targetCells = cellsForCombatant(target);
      const baseConsumableDice = Math.max(1, countFormulaDice(item.damageFormula));

      if (item.autoHit) {
        const dmg = rollFormula(item.damageFormula).total;
        spawnVfx(
          {
            kind: 'damage_icons',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: target.x,
            toY: target.y,
            color: elemCol.primary,
            secondaryColor: elemCol.secondary,
            damageType: dType,
            affectedCells: targetCells,
            diceCount: baseConsumableDice,
          },
          780
        );
        applyDamageToCombatant(target.id, dmg, dType, false, item.name);
        playSfx('hit');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: item.name,
          headline: `${item.name} Strikes ${target.name}`,
          highlightValue: `${dmg} ${dType}`,
          detail: `Automatic unerring hit (${item.damageFormula}) on ${target.name}.`,
          tone: 'hit',
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: `Use ${item.name} (1◆)`,
          detail: `Unerring bolts deal ${dmg} ${dType} damage to ${target.name}!`,
        });
      } else {
        const nat = rollD20();
        const baseBombBonus = Math.max(
          activeCombatant.weapons.reduce((m, w) => Math.max(m, w.attackBonus), 5),
          activeCombatant.level + 5
        );
        const bombProfile: WeaponAttack = {
          id: `bomb-${item.id}`,
          name: item.name,
          group: 'other',
          attackBonus: baseBombBonus,
          damageDice: 1,
          damageDie: 6,
          damageBonus: 0,
          damageType: dType,
          propertyRunes: [],
          traits: ['Alchemical', 'Bomb', 'Splash'],
          isRanged: true,
          rangeIncrementFt: 20,
          reachFt: 5,
          reload: 0,
        };
        const atkInfo = getEffectiveAttackBonus(activeCombatant, bombProfile, target);
        const effAcInfo = getEffectiveAC(target, activeCombatant, combatants, tileMap, { ranged: true });
        const total = nat + atkInfo.bonus;
        const deg = evaluateDegreeOfSuccess(nat, total, effAcInfo.ac);
        const bombAcNote = recordEnemyAcDeduction(target, nat, total, deg, effAcInfo.ac);
        const isHit = deg === 'success' || deg === 'criticalSuccess';
        const isCrit = deg === 'criticalSuccess';
        // Burn It!: use minimum +1 for unlevelled stock.
        const burnIt = burnItSpellBonus(activeCombatant, 0, [{ type: dType, amount: 1 }]);
        const baseRoll = rollFormula(item.damageFormula).total + burnIt;
        const splash = item.splashDamage ?? 0;

        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id ? { ...c, attacksThisTurn: c.attacksThisTurn + 1 } : c
          )
        );

        if (isHit) {
          const totalDmg = (isCrit ? baseRoll * 2 : baseRoll) + splash;
          spawnVfx(
            {
              kind: 'damage_icons',
              fromX: activeCombatant.x,
              fromY: activeCombatant.y,
              toX: target.x,
              toY: target.y,
              color: elemCol.primary,
              secondaryColor: elemCol.secondary,
              damageType: dType,
              affectedCells: targetCells,
              isCrit,
              diceCount: effectiveVfxDiceCount(baseConsumableDice, isCrit),
            },
            isCrit ? 860 : 780
          );
          applyDamageToCombatant(target.id, totalDmg, dType, isCrit, item.name,{attackerId:activeCombatant.id,criticalAttack:isCrit});
          const grants:import('../../../types/pf2e').ConditionInstance[]=[];
          if(item.persistentDamage)grants.push({
            name:'Persistent Damage',
            damageFormula:burnIt&&item.persistentDamage.type.toLowerCase()==='fire'?`${item.persistentDamage.formula}+1`:item.persistentDamage.formula,
            damageType:item.persistentDamage.type
          });
          if(item.appliesConditionToTarget)grants.push(item.appliesConditionToTarget);
          setCombatants(prev=>settleCombatConditionGrants(prev,target.id,grants,{sourceId:activeCombatant.id,applicationId:'item:'+item.id+':'+item.usedThisSession}));
          playSfx(isCrit ? 'crit' : 'hit');
          showResultBanner({
            actorName: activeCombatant.name,
            actionName: item.name,
            headline: `${isCrit ? 'Critical ' : ''}${item.name} Hits ${target.name}`,
            highlightValue: `${totalDmg} ${dType}`,
            detail: `Rolled ${total} (d20=${nat} ${formatMod(atkInfo.bonus)}).${
              item.persistentDamage ? ` + ${item.persistentDamage.formula} persistent ${item.persistentDamage.type}.` : ''
            }${item.appliesConditionToTarget ? ` Applied ${item.appliesConditionToTarget.name}.` : ''}${bombAcNote}`,
            tone: isCrit ? 'crit' : 'hit',
            degree: deg,
          });
          pushLog({
            actorName: activeCombatant.name,
            side: 'pc',
            action: `Throw ${item.name} (1◆)`,
            degree: deg,
            rollSummary: `Roll ${total}`,
            detail: `Deals ${totalDmg} ${dType} damage to ${target.name}${
              item.persistentDamage ? ` + ${item.persistentDamage.formula} persistent ${item.persistentDamage.type}` : ''
            }${item.appliesConditionToTarget ? ` & ${item.appliesConditionToTarget.name}` : ''}!${bombAcNote}`,
          });
        } else {
          if (deg === 'failure' && splash > 0) {
            spawnVfx(
              {
                kind: 'damage_icons',
                fromX: activeCombatant.x,
                fromY: activeCombatant.y,
                toX: target.x,
                toY: target.y,
                color: elemCol.primary,
                secondaryColor: elemCol.secondary,
                damageType: dType,
                affectedCells: targetCells,
                diceCount: 1,
              },
              760
            );
            applyDamageToCombatant(target.id, splash, dType, false, `${item.name} Splash`);
          } else {
            spawnVfx(
              {
                kind: 'arrow',
                fromX: activeCombatant.x,
                fromY: activeCombatant.y,
                toX: target.x,
                toY: target.y,
                color: '#94A3B8',
              },
              620
            );
          }
          playSfx('miss');
          showResultBanner({
            actorName: activeCombatant.name,
            actionName: item.name,
            headline: `${item.name}: ${degreeLabel(deg)}`,
            highlightValue: deg === 'failure' && splash > 0 ? `${splash} ${dType} Splash` : `Roll ${total}`,
            detail:
              deg === 'failure' && splash > 0
                ? `Rolled ${total} — Splash still deals ${splash} ${dType} to ${target.name}.${bombAcNote}`
                : `Rolled ${total} — Explodes wide of ${target.name}.${bombAcNote}`,
            tone: 'miss',
            degree: deg,
          });
          pushLog({
            actorName: activeCombatant.name,
            side: 'pc',
            action: `Throw ${item.name} (1◆)`,
            degree: deg,
            rollSummary: `Roll ${total}`,
            detail:
              deg === 'failure' && splash > 0
                ? `Misses direct hit, dealing ${splash} ${dType} splash damage to ${target.name}.${bombAcNote}`
                : `Explodes wide of ${target.name}.${bombAcNote}`,
          });
        }
      }
    } else {
      const recipient=selectedTarget&&(selectedTarget.side!=='enemy'||isHealingBomb(item))?selectedTarget:activeCombatant;
      if(tryNativeHealingItem?.(item.id,recipient.id,mutagenSkill))return;
      if(isPreventiveDoseSource(item)||isVoidHealingOilSource(item)||externalRemedySource(item.equipmentSourceId)||conditionCounteractDoseSource(item.equipmentSourceId)){showResultBanner({actorName:activeCombatant.name,actionName:item.name,headline:'Activation unavailable',detail:'This preventive dose needs its supported native activation and exact payload.',tone:'info'});return;}
      spendActions(activeCombatant.id, 1);
      const effects: string[] = [];

      if (item.healFormula) {
        const amt = rollFormula(item.healFormula).total;
        // Potions are magical (Outpouring Life reduces them); alchemical elixirs are not.
        healCombatant(activeCombatant.id, amt, item.category === 'potion');
        effects.push(`Restored ${amt} HP`);
      }

      if (item.removesConditions && item.removesConditions.length > 0) {
        setCombatants(prev=>clearCombatConditions(prev,activeCombatant.id,item.removesConditions!));
        effects.push(`Cleared ${item.removesConditions.join('/')}`);
      }

      if (item.appliesConditionToSelf) {
        const cond = item.appliesConditionToSelf;
        setCombatants(prev=>{
          const origin={sourceId:activeCombatant.id,applicationId:'item:'+item.id+':'+item.usedThisSession};
          const next=settleCombatConditionGrants(prev,activeCombatant.id,[cond],origin);
          // Preserve the existing authored consumable behavior for this migration.
          return next.map(c=>c.id===activeCombatant.id&&item.category==='talisman'?grantCombatTemporaryHp(c,5,origin.applicationId):c);
        });
        spawnFloat(activeCombatant.x, activeCombatant.y, cond.name, 'condition');
        spawnVfx(
          {
            kind: 'buff_aura',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: activeCombatant.x,
            toY: activeCombatant.y,
            color: '#E5B85C',
            secondaryColor: '#FEF3C7',
          },
          780
        );
        effects.push(`Gained ${cond.name}`);
      }

      if (item.partyBuffCondition) {
        const cond = item.partyBuffCondition;
        setCombatants(prev=>prev.filter(c=>c.side==='pc'&&!c.defeated).reduce((state,c)=>settleCombatConditionGrants(state,c.id,[cond],{sourceId:activeCombatant.id,applicationId:'item:'+item.id+':'+item.usedThisSession}),prev));
        spawnVfx(
          {
            kind: 'buff_aura',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: activeCombatant.x,
            toY: activeCombatant.y,
            color: '#E5B85C',
            secondaryColor: '#FEF3C7',
          },
          900
        );
        effects.push(`Party gained ${cond.name}`);
      }

      playSfx('heal');
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: item.name,
        headline: `${activeCombatant.name} Uses ${item.name}`,
        highlightValue: effects[0] ?? 'Activated',
        detail: effects.length > 0 ? effects.join(' · ') : item.effectNote || 'Consumable activated.',
        tone: item.healFormula ? 'heal' : 'buff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: `Use ${item.name} (1◆)`,
        detail: effects.length > 0 ? `${effects.join('; ')}.` : item.effectNote || 'Consumable activated.',
      });
    }

    setCombatants((prev) =>
      prev.map((c) =>
        c.id === activeCombatant.id
          ? spendItemUse(c, itemId)
          : c
      )
    );
    if (activeCombatant.sourceCharacterId && !isAlchemistInfusion(item)) {
      setConsumablesUsedByPc((prev) => ({
        ...prev,
        [activeCombatant.sourceCharacterId!]: [...(prev[activeCombatant.sourceCharacterId!] ?? []), item.name],
      }));
    }
  }
