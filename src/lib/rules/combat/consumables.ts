import type { Combatant, ConsumableItem, GridTile, WeaponAttack, DegreeOfSuccess } from '../../../types/pf2e';
import { getPf2eDistanceFt3D } from './gridGeometry';
import { getEffectiveAttackBonus, getEffectiveAC } from './statistics';
import { addOrUpdateCondition, removeCondition } from './conditionState';
import { evaluateDegreeOfSuccess, rollFormula } from '../../pf2eRules';
import type { DieRoller } from '../resolution/checks';

/** Legacy consumable execution: retain authored item behavior and targeting
 * limits while sharing mechanics between combat and campaign inventory.
 * This is not the published-item transactional action executor. */
export function availableConsumable(actor: Combatant, itemId: string) {
  return actor.consumables?.find(item => item.id === itemId && item.quantity > item.usedThisSession);
}

export function planOffensiveConsumable(actor: Combatant, item: ConsumableItem, selectedTarget: Combatant | null | undefined, combatants: readonly Combatant[]) {
  const rangeLimit = item.autoHit ? 60 : 25;
  const distance = (target: Combatant) => getPf2eDistanceFt3D(actor.x, actor.y, actor.zFt, target.x, target.y, target.zFt);
  const eligible = (target: Combatant) => target.side === 'enemy' && !target.defeated && distance(target) <= rangeLimit;
  const target = selectedTarget && eligible(selectedTarget)
    ? selectedTarget
    : combatants.filter(eligible).sort((a,b) => distance(a)-distance(b))[0] ?? null;
  return { target, rangeLimit, damageType: item.damageType || 'force' };
}

/** Preserve the authored fallback proficiency and range-increment handling. */
export function consumableBombProfile(actor: Combatant, item: ConsumableItem, damageType: string): WeaponAttack {
  const attackBonus = Math.max(
    actor.weapons.reduce((m,w) => Math.max(m,w.attackBonus),5),
    actor.level + 5,
  );
  return {
    id: `bomb-${item.id}`,
    name: item.name,
    group: 'other',
    attackBonus,
    damageDice: 1,
    damageDie: 6,
    damageBonus: 0,
    damageType,
    propertyRunes: [],
    traits: ['Alchemical','Bomb','Splash'],
    isRanged: true,
    rangeIncrementFt: 20,
    reachFt: 5,
    reload: 0,
  };
}

export function resolveConsumableBombCheck(actor: Combatant, item: ConsumableItem, target: Combatant, combatants: Combatant[], tileMap: Map<string,GridTile>, damageType: string, roll: DieRoller) {
  const nat = roll(20);
  const atkInfo = getEffectiveAttackBonus(actor, consumableBombProfile(actor,item,damageType), target);
  const effAcInfo = getEffectiveAC(target,actor,combatants,tileMap);
  const total = nat + atkInfo.bonus;
  const deg = evaluateDegreeOfSuccess(nat,total,effAcInfo.ac);
  return { nat, atkInfo, effAcInfo, total, deg };
}

/** Direct-hit splash is not doubled. A failure retains target-only splash;
 * critical failure does not. Preserve the existing legacy single-target policy. */
export function resolveConsumableBombDamage(item: ConsumableItem, degree: DegreeOfSuccess, roll: DieRoller) {
  const baseRoll = item.damageFormula ? rollFormula(item.damageFormula,roll).total : 0;
  const splash = item.splashDamage ?? 0;
  const isCrit = degree === 'criticalSuccess';
  const isHit = isCrit || degree === 'success';
  const totalDmg = isHit ? (isCrit ? baseRoll * 2 : baseRoll) + splash : degree === 'failure' && splash > 0 ? splash : 0;
  return { isHit, isCrit, splash, totalDmg };
}

export function recordConsumableAttack(combatants: Combatant[], actorId: string): Combatant[] {
  return combatants.map(c => c.id === actorId ? { ...c, attacksThisTurn: c.attacksThisTurn+1 } : c);
}

export function applyConsumableHitConditions(combatants: Combatant[], targetId: string, item: ConsumableItem): Combatant[] {
  return combatants.map(c => {
    if(c.id !== targetId) return c;
    let conditions = c.conditions;
    if(item.persistentDamage) conditions = addOrUpdateCondition(conditions,{
      name:'Persistent Damage',damageFormula:item.persistentDamage.formula,damageType:item.persistentDamage.type,
    });
    if(item.appliesConditionToTarget) conditions = addOrUpdateCondition(conditions,item.appliesConditionToTarget);
    return {...c,conditions};
  });
}

/** Called after the shared healing pipeline, keeping the original removal,
 * self-effect and party-effect order. No action debit is performed here. */
export function applyConsumableSupport(combatants: Combatant[], actorId: string, item: ConsumableItem): Combatant[] {
  let next = combatants;
  if(item.removesConditions?.length) {
    next = next.map(c => {
      if(c.id !== actorId) return c;
      let conditions = c.conditions;
      for(const name of item.removesConditions!) conditions = removeCondition(conditions,name);
      return {...c,conditions};
    });
  }
  if(item.appliesConditionToSelf) {
    const condition = item.appliesConditionToSelf;
    next = next.map(c => c.id === actorId ? {
      ...c,
      tempHp: item.category === 'talisman' ? Math.max(c.tempHp,5) : c.tempHp,
      conditions: addOrUpdateCondition(c.conditions,condition),
    } : c);
  }
  if(item.partyBuffCondition) {
    const condition = item.partyBuffCondition;
    next = next.map(c => c.side === 'pc' && !c.defeated ? {
      ...c,conditions:addOrUpdateCondition(c.conditions,condition),
    } : c);
  }
  return next;
}

export function recordConsumableUse(combatants: Combatant[], actorId: string, itemId: string): Combatant[] {
  return combatants.map(c => c.id === actorId ? {
    ...c,consumables:c.consumables?.map(item => item.id === itemId ? {...item,usedThisSession:item.usedThisSession+1} : item),
  } : c);
}

/** A session's historical name ledger is consumed once, in inventory order.
 * Identically named stacks must not each receive the full expenditure count. */
export function reconcileConsumableUsage(items: readonly ConsumableItem[], used: readonly string[]): ConsumableItem[] {
  const usedNames = [...used];
  return items.map(item => {
    let alreadyUsed = item.usedThisSession;
    for(let u=usedNames.length-1;u>=0;u--) {
      if(usedNames[u]===item.name && alreadyUsed<item.quantity) {
        alreadyUsed++;
        usedNames.splice(u,1);
      }
    }
    return {...item,usedThisSession:alreadyUsed};
  });
}
